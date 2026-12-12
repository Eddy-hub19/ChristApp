import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { MEMORIZE_CONFIG as C, MEMORIZE_TASKS, type MemorizeTask } from './memorize.config';
import { applyAnswer, dayKey, isValidTimeZone, nextStreak, rangesOverlap, validateRef, type VerseRef } from './memorize.logic';

type Tx = Prisma.TransactionClient;

const fail = (code: string) => new BadRequestException({ code });

const ROW = {
  id: true, translation: true, bookId: true, chapter: true, verseStart: true, verseEnd: true,
  level: true, dueAt: true, successes: true, failures: true, lastAnswerAt: true, learnedAt: true, createdAt: true,
} as const;

type Row = {
  id: string; translation: string; bookId: string; chapter: number; verseStart: number; verseEnd: number;
  level: number; dueAt: Date | null; successes: number; failures: number; lastAnswerAt: Date | null; learnedAt: Date | null; createdAt: Date;
};

export function toView(r: Row) {
  return {
    id: r.id, translation: r.translation, bookId: r.bookId, chapter: r.chapter, verseStart: r.verseStart, verseEnd: r.verseEnd,
    level: r.level, status: r.learnedAt ? 'learned' : r.level === 0 ? 'new' : 'learning',
    dueAt: r.dueAt?.toISOString() ?? null, successes: r.successes, failures: r.failures,
    lastAnswerAt: r.lastAnswerAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString(),
  };
}

@Injectable()
export class MemorizeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
  ) {}

  /** Список, число карточек к повторению сегодня и статистика. Клиент только показывает. */
  async overview(userId: string, now = new Date()) {
    const [rows, stats] = await Promise.all([
      this.prisma.memorizeVerse.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, select: ROW }),
      this.prisma.memorizeStats.findUnique({ where: { userId } }),
    ]);
    const due = rows.filter((r) => !r.learnedAt && r.dueAt && r.dueAt <= now).length;
    const learnedVerses = rows.filter((r) => r.learnedAt).reduce((n, r) => n + (r.verseEnd - r.verseStart + 1), 0);
    return {
      config: {
        maxActive: C.maxActive, maxRangeVerses: C.maxRangeVerses, intervalsDays: C.intervalsDays,
        accuracyThreshold: C.accuracyThreshold, nearThreshold: C.nearThreshold, tasksByLevel: C.tasksByLevel,
        rewards: C.rewards,
      },
      items: rows.map(toView),
      dueCount: due,
      stats: {
        streak: stats?.streak ?? 0, bestStreak: stats?.bestStreak ?? 0, lastDay: stats?.lastDay ?? null,
        learnedVerses, active: rows.filter((r) => !r.learnedAt).length,
      },
    };
  }

  async add(userId: string, ref: Partial<VerseRef>, now = new Date()) {
    const bad = validateRef(ref);
    if (bad) throw fail(bad);
    const r = ref as VerseRef;
    return this.prisma.$transaction(async (tx) => {
      // блокируем строку пользователя: два одновременных «Заучивать» не обойдут лимит и не создадут пересекающиеся карточки
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const same = await tx.memorizeVerse.findMany({
        where: { userId, translation: r.translation, bookId: r.bookId, chapter: r.chapter },
        select: { verseStart: true, verseEnd: true, learnedAt: true },
      });
      if (same.some((x) => rangesOverlap(x, r))) throw new ConflictException({ code: 'duplicate' });
      const active = await tx.memorizeVerse.count({ where: { userId, learnedAt: null } });
      if (active >= C.maxActive) throw new ConflictException({ code: 'limit_reached' });
      const row = await tx.memorizeVerse.create({
        data: { userId, translation: r.translation, bookId: r.bookId, chapter: r.chapter, verseStart: r.verseStart, verseEnd: r.verseEnd, dueAt: now },
        select: ROW,
      });
      return toView(row);
    });
  }

  async remove(userId: string, id: string) {
    const res = await this.prisma.memorizeVerse.deleteMany({ where: { id, userId } });
    if (res.count === 0) throw new NotFoundException({ code: 'not_found' });
  }

  /** Очередь на сегодня: срок наступил, самые давние первыми. */
  async queue(userId: string, now = new Date()) {
    const rows = await this.prisma.memorizeVerse.findMany({
      where: { userId, learnedAt: null, dueAt: { lte: now } },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
      take: C.queueLimit,
      select: ROW,
    });
    return { items: rows.map(toView) };
  }

  /**
   * Результат ответа по карточке. Идемпотентно: тот же answerId возвращает уже посчитанное состояние и ничего не двигает.
   * Строка стиха блокируется (FOR UPDATE), так что два одновременных запроса не поднимут уровень дважды.
   */
  async answer(userId: string, id: string, input: { answerId?: unknown; correct?: unknown; task?: unknown; tz?: unknown }, now = new Date()) {
    const answerId = typeof input.answerId === 'string' ? input.answerId.trim() : '';
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(answerId)) throw fail('invalid_answer_id');
    if (typeof input.correct !== 'boolean') throw fail('invalid_correct');
    const task = MEMORIZE_TASKS.includes(input.task as MemorizeTask) ? (input.task as MemorizeTask) : null;
    if (!task) throw fail('invalid_task');
    const tz = isValidTimeZone(input.tz) ? input.tz : 'UTC';
    const correct = input.correct;
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "MemorizeVerse" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
      if (locked.length === 0) throw new NotFoundException({ code: 'not_found' });
      const seen = await tx.memorizeAnswer.findUnique({ where: { userId_answerId: { userId, answerId } }, select: { verseId: true } });
      const current = await tx.memorizeVerse.findUniqueOrThrow({ where: { id }, select: { ...ROW, rewardGrantedAt: true } });
      if (seen) return { item: toView(current), replayed: true, reward: 0 };
      const next = applyAnswer(current, correct, now, tz);
      const updated = await tx.memorizeVerse.update({
        where: { id },
        data: { level: next.level, successes: next.successes, failures: next.failures, learnedAt: next.learnedAt, dueAt: next.dueAt, lastAnswerAt: now },
        select: ROW,
      });
      await tx.memorizeAnswer.create({ data: { userId, answerId, verseId: id, correct, task } });
      await this.bumpStreak(tx, userId, dayKey(now, tz));
      const reward = next.becameLearned && !current.rewardGrantedAt ? await this.grantLearnedReward(tx, userId, id, now, tz) : 0;
      return { item: toView(updated), replayed: false, reward };
    });
  }

  private async bumpStreak(tx: Tx, userId: string, today: string) {
    const prev = await tx.memorizeStats.findUnique({ where: { userId } });
    const base = { streak: prev?.streak ?? 0, bestStreak: prev?.bestStreak ?? 0, lastDay: prev?.lastDay ?? null };
    const next = nextStreak(base, today);
    if (next === base && prev) return;
    await tx.memorizeStats.upsert({ where: { userId }, create: { userId, ...next }, update: next });
  }

  /** Награда за выученный стих: пока отключена (нули в конфиге). Один раз на стих (rewardGrantedAt), в пределах суточного потолка. */
  private async grantLearnedReward(tx: Tx, userId: string, verseId: string, now: Date, tz: string): Promise<number> {
    const per = C.rewards.rubiesPerLearnedVerse;
    if (per <= 0) return 0;
    let amount: number = per;
    const cap = C.rewards.dailyCapRubies;
    if (cap > 0) {
      const dayStart = new Date(now.getTime() - 24 * 3600_000);
      const granted = await tx.memorizeVerse.count({ where: { userId, rewardGrantedAt: { gte: dayStart } } });
      amount = Math.max(0, Math.min(per, cap - granted * per));
    }
    await tx.memorizeVerse.update({ where: { id: verseId }, data: { rewardGrantedAt: now } });
    if (amount <= 0) return 0;
    await this.rubies.grantQuestRubiesInTx(tx, userId, amount, `memorize:${verseId}`);
    void tz;
    return amount;
  }

  /** Число выученных стихов для профиля. */
  async learnedVerses(userId: string): Promise<number> {
    const rows = await this.prisma.memorizeVerse.findMany({ where: { userId, learnedAt: { not: null } }, select: { verseStart: true, verseEnd: true } });
    return rows.reduce((n, r) => n + (r.verseEnd - r.verseStart + 1), 0);
  }
}
