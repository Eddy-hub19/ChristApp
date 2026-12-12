import { ConflictException, NotFoundException } from '@nestjs/common';
import { MEMORIZE_CONFIG as C } from './memorize.config';
import { MemorizeService } from './memorize.service';
import { WriteLimiter } from './memorize.controller';

type V = { id: string; userId: string; translation: string; bookId: string; chapter: number; verseStart: number; verseEnd: number; level: number; dueAt: Date | null; successes: number; failures: number; lastAnswerAt: Date | null; learnedAt: Date | null; rewardGrantedAt: Date | null; createdAt: Date };

function make() {
  const verses: V[] = [];
  const answers = new Set<string>();
  const stats = new Map<string, { userId: string; streak: number; bestStreak: number; lastDay: string | null }>();
  let seq = 0;
  const tx = {
    $queryRaw: async (strings: TemplateStringsArray, ...vals: unknown[]) => {
      if (strings.join('').includes('"MemorizeVerse"')) return verses.filter((v) => v.id === vals[0] && v.userId === vals[1]).map((v) => ({ id: v.id }));
      return [{ id: vals[0] }];
    },
    memorizeVerse: {
      findMany: async ({ where }: { where: Partial<V> }) => verses.filter((v) => Object.entries(where).every(([k, val]) => (v as unknown as Record<string, unknown>)[k] === val)),
      count: async ({ where }: { where: { userId: string } }) => verses.filter((v) => v.userId === where.userId && !v.learnedAt).length,
      create: async ({ data }: { data: Partial<V> }) => {
        const v = { id: `v${++seq}`, level: 0, successes: 0, failures: 0, lastAnswerAt: null, learnedAt: null, rewardGrantedAt: null, createdAt: new Date(), ...data } as V;
        verses.push(v);
        return v;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => verses.find((v) => v.id === where.id) as V,
      update: async ({ where, data }: { where: { id: string }; data: Partial<V> }) => Object.assign(verses.find((v) => v.id === where.id) as V, data),
      deleteMany: async ({ where }: { where: { id: string; userId: string } }) => {
        const i = verses.findIndex((v) => v.id === where.id && v.userId === where.userId);
        if (i >= 0) verses.splice(i, 1);
        return { count: i >= 0 ? 1 : 0 };
      },
    },
    memorizeAnswer: {
      findUnique: async ({ where }: { where: { userId_answerId: { userId: string; answerId: string } } }) => (answers.has(where.userId_answerId.answerId) ? { verseId: 'x' } : null),
      create: async ({ data }: { data: { answerId: string } }) => void answers.add(data.answerId),
    },
    memorizeStats: {
      findUnique: async ({ where }: { where: { userId: string } }) => stats.get(where.userId) ?? null,
      upsert: async ({ create }: { create: { userId: string; streak: number; bestStreak: number; lastDay: string | null } }) => void stats.set(create.userId, create),
    },
  };
  const prisma = { $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx), ...tx };
  const rubies = { grantQuestRubiesInTx: jest.fn() };
  return { svc: new MemorizeService(prisma as never, rubies as never), verses, rubies, stats };
}

const REF = { translation: 'SYNOD', bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 16 };
const NOW = new Date('2026-12-13T10:00:00Z');
const aid = (n: number) => `answer-id-${n}0000`;

describe('MemorizeService', () => {
  it('добавление: дубликат и пересечение диапазона, лимит активных, валидация', async () => {
    const { svc } = make();
    await svc.add('u1', REF, NOW);
    await expect(svc.add('u1', REF, NOW)).rejects.toMatchObject({ response: { code: 'duplicate' } });
    await expect(svc.add('u1', { ...REF, verseStart: 14, verseEnd: 16 }, NOW)).rejects.toBeInstanceOf(ConflictException);
    await expect(svc.add('u1', { ...REF, verseEnd: 30 }, NOW)).rejects.toMatchObject({ response: { code: 'range_too_long' } });
    for (let i = 1; i < C.maxActive; i++) await svc.add('u1', { ...REF, chapter: 4, verseStart: i, verseEnd: i }, NOW);
    await expect(svc.add('u1', { ...REF, chapter: 5 }, NOW)).rejects.toMatchObject({ response: { code: 'limit_reached' } });
    // чужой пользователь лимит не делит
    await expect(svc.add('u2', REF, NOW)).resolves.toMatchObject({ level: 0 });
  });

  it('ответ идемпотентен: повтор того же answerId не двигает ступень дважды', async () => {
    const { svc, verses } = make();
    const item = await svc.add('u1', REF, NOW);
    const first = await svc.answer('u1', item.id, { answerId: aid(1), correct: true, task: 'cloze' }, NOW);
    expect(first.item.level).toBe(1);
    expect(first.replayed).toBe(false);
    const dup = await svc.answer('u1', item.id, { answerId: aid(1), correct: true, task: 'cloze' }, NOW);
    expect(dup.replayed).toBe(true);
    expect(dup.item.level).toBe(1);
    expect(verses[0].successes).toBe(1);
    const second = await svc.answer('u1', item.id, { answerId: aid(2), correct: true, task: 'write' }, NOW);
    expect(second.item.level).toBe(2);
  });

  it('ошибка понижает и возвращает в очередь; серия дней растёт один раз в день', async () => {
    const { svc, stats } = make();
    const item = await svc.add('u1', REF, NOW);
    await svc.answer('u1', item.id, { answerId: aid(1), correct: true, task: 'cloze' }, NOW);
    const bad = await svc.answer('u1', item.id, { answerId: aid(2), correct: false, task: 'write' }, NOW);
    expect(bad.item.level).toBe(0);
    expect(bad.item.dueAt).toBe(NOW.toISOString());
    expect(stats.get('u1')?.streak).toBe(1);
    await svc.answer('u1', item.id, { answerId: aid(3), correct: true, task: 'cloze' }, new Date('2026-12-14T09:00:00Z'));
    expect(stats.get('u1')?.streak).toBe(2);
  });

  it('чужую карточку ответить нельзя; плохие входные данные отклоняются', async () => {
    const { svc } = make();
    const item = await svc.add('u1', REF, NOW);
    await expect(svc.answer('u2', item.id, { answerId: aid(1), correct: true, task: 'cloze' }, NOW)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.answer('u1', item.id, { answerId: 'x', correct: true, task: 'cloze' }, NOW)).rejects.toMatchObject({ response: { code: 'invalid_answer_id' } });
    await expect(svc.answer('u1', item.id, { answerId: aid(1), correct: 'yes', task: 'cloze' }, NOW)).rejects.toMatchObject({ response: { code: 'invalid_correct' } });
    await expect(svc.answer('u1', item.id, { answerId: aid(1), correct: true, task: 'fly' }, NOW)).rejects.toMatchObject({ response: { code: 'invalid_task' } });
    await expect(svc.remove('u2', item.id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('награды отключены: выученный стих ничего не начисляет', async () => {
    const { svc, verses, rubies } = make();
    const item = await svc.add('u1', REF, NOW);
    Object.assign(verses[0], { level: C.intervalsDays.length });
    const r = await svc.answer('u1', item.id, { answerId: aid(1), correct: true, task: 'write' }, NOW);
    expect(r.item.status).toBe('learned');
    expect(r.reward).toBe(0);
    expect(rubies.grantQuestRubiesInTx).not.toHaveBeenCalled();
  });
});

describe('WriteLimiter', () => {
  it('пропускает max запросов в окно и снова пускает после него', () => {
    const l = new WriteLimiter(1000, 3);
    expect([l.allow('a', 0), l.allow('a', 1), l.allow('a', 2), l.allow('a', 3)]).toEqual([true, true, true, false]);
    expect(l.allow('b', 3)).toBe(true);
    expect(l.allow('a', 1500)).toBe(true);
  });
});
