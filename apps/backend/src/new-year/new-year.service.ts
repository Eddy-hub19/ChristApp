import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NewYearItem, Prisma } from '@prisma/client';
import { ChatGateway } from 'src/chat/chat.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { restrictions } from 'src/restrictions/restriction-registry';
import { DEFAULT_SCHEDULE, DESIGNS, EVENT_ID, freeSpot, KINDS, Kind, LAYOUT, REPORTS_TO_HIDE, SLOTS, WISH_MAX } from './new-year.rules';

type Body = Record<string, unknown>;
const PERSON = { username: true, nickname: true, avatarUrl: true } as const;
const WISH_PAGE = 30;
const STATS_TTL_MS = 10_000;

const compact = (i: NewYearItem) => ({ id: i.id, kind: i.kind, design: i.design, zone: i.zone, spot: i.spot, wish: Boolean(i.wish) && !i.wishHidden });
export type TreeItem = ReturnType<typeof compact>;

@Injectable()
export class NewYearService {
  private statsCache: { at: number; value: Promise<Stats> } | null = null;
  private treeCache: Promise<TreeItem[]> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatGateway,
  ) {}

  async schedule() {
    const row = await this.prisma.newYearConfig.findUnique({ where: { id: EVENT_ID } });
    return row ? { enabled: row.enabled, startsAt: row.startsAt, greetingAt: row.greetingAt, endsAt: row.endsAt } : DEFAULT_SCHEDULE;
  }

  private phase(s: typeof DEFAULT_SCHEDULE, now = Date.now()) {
    if (!s.enabled) return 'off';
    if (now < s.startsAt.getTime()) return 'upcoming';
    return now < s.endsAt.getTime() ? 'live' : 'ended';
  }

  private async live() {
    if (this.phase(await this.schedule()) !== 'live') throw new ForbiddenException('event_closed');
  }

  private stats(): Promise<Stats> {
    if (!this.statsCache || Date.now() - this.statsCache.at > STATS_TTL_MS) {
      const value = this.countStats();
      this.statsCache = { at: Date.now(), value };
      value.catch(() => (this.statsCache = null));
    }
    return this.statsCache.value;
  }

  private async countStats() {
    const [byKind, people, wishes] = await Promise.all([
      this.prisma.newYearItem.groupBy({ by: ['kind'], _count: { _all: true } }),
      this.prisma.newYearItem.groupBy({ by: ['userId'] }),
      this.prisma.newYearItem.count({ where: { kind: 'gift', wish: { not: '' } } }),
    ]);
    const of = (kind: Kind) => byKind.find((r) => r.kind === kind)?._count._all ?? 0;
    return { participants: people.length, toys: of('toy'), gifts: of('gift'), garlands: of('garland'), wishes };
  }

  async state(userId: string) {
    const schedule = await this.schedule();
    const phase = this.phase(schedule);
    const base = { serverNow: new Date(), phase, startsAt: schedule.startsAt, greetingAt: schedule.greetingAt, endsAt: schedule.endsAt };
    if (phase !== 'live') return { ...base, me: null, stats: null, layout: null };
    const [participant, items, stats] = await Promise.all([
      this.prisma.newYearParticipant.findUnique({ where: { userId } }),
      this.prisma.newYearItem.findMany({ where: { userId } }),
      this.stats(),
    ]);
    return {
      ...base,
      stats,
      layout: LAYOUT,
      me: {
        showName: participant?.showName ?? false,
        seenIntro: Boolean(participant?.seenIntroAt),
        seenGreeting: Boolean(participant?.seenGreetingAt),
        items: items.map((i) => ({ ...compact(i), slot: i.slot, text: i.wish, hidden: i.wishHidden })),
      },
    };
  }

  async tree() {
    await this.live();
    this.treeCache ??= this.prisma.newYearItem.findMany({ orderBy: { createdAt: 'asc' } }).then((rows) => rows.map(compact));
    this.treeCache.catch(() => (this.treeCache = null));
    return this.treeCache;
  }

  /** Чьё украшение. Имя и аватар - только с разрешения владельца. */
  async item(userId: string, id: string) {
    await this.live();
    const item = await this.prisma.newYearItem.findUnique({ where: { id }, include: { user: { select: { ...PERSON, id: true } } } });
    if (!item) throw new NotFoundException('item_not_found');
    const participant = await this.prisma.newYearParticipant.findUnique({ where: { userId: item.userId } });
    const mine = item.userId === userId;
    return {
      mine,
      slot: mine ? item.slot : null,
      wish: item.wishHidden && !mine ? '' : item.wish,
      owner: mine || participant?.showName ? { name: item.user.nickname || item.user.username, avatarUrl: item.user.avatarUrl } : null,
    };
  }

  private changed(item: NewYearItem) {
    this.treeCache = null;
    this.chat.broadcast('newyear:item', compact(item));
  }

  /** Повесить, переместить или заменить своё украшение. Повторный запрос ничего не задваивает. */
  async place(userId: string, body: Body) {
    await this.live();
    if (restrictions.has(userId, 'ban')) throw new ForbiddenException('restricted');
    const kind = KINDS.find((k) => k === body.kind);
    const design = kind && DESIGNS[kind].find((d) => d === body.design);
    const slot = Number(body.slot ?? 0);
    if (!kind || !design || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS[kind]) throw new BadRequestException('item_invalid');
    let wish: string | undefined;
    if (kind === 'gift' && typeof body.wish === 'string') {
      wish = body.wish.trim();
      if (wish.length > WISH_MAX) throw new BadRequestException('wish_too_long');
      if (wish && restrictions.has(userId, 'chat_mute')) throw new ForbiddenException('restricted');
    }
    const at = [body.zone, body.x, body.y].map(Number);
    const wanted = body.x !== undefined && at.every(Number.isFinite) ? { zone: Math.max(0, Math.min(999, Math.floor(at[0]))), x: at[1], y: at[2] } : undefined;
    const key = { userId_kind_slot: { userId, kind, slot } };

    // два человека могли выбрать одно место в один миг: повторяем со следующим свободным
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await this.prisma.newYearItem.findUnique({ where: key });
      let position = current ? { zone: current.zone, spot: current.spot } : null;
      if (!position || wanted) {
        const others = await this.prisma.newYearItem.findMany({ where: { kind, ...(current ? { id: { not: current.id } } : {}) }, select: { zone: true, spot: true } });
        position = freeSpot(kind, new Set(others.map((o) => `${o.zone}:${o.spot}`)), wanted);
      }
      try {
        const data = { design, ...position, ...(wish === undefined ? {} : { wish }) };
        const item = await this.prisma.newYearItem.upsert({ where: key, create: { userId, kind, slot, ...data }, update: data });
        await this.prisma.newYearParticipant.createMany({ data: [{ userId }], skipDuplicates: true });
        this.changed(item);
        return { ...compact(item), slot, text: item.wish, hidden: item.wishHidden };
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      }
    }
    throw new BadRequestException('spot_taken');
  }

  async updateMe(userId: string, body: Body) {
    const data: { showName?: boolean; seenIntroAt?: Date; seenGreetingAt?: Date } = {};
    if (typeof body.showName === 'boolean') data.showName = body.showName;
    if (body.seenIntro === true) data.seenIntroAt = new Date();
    if (body.seenGreeting === true) data.seenGreetingAt = new Date();
    await this.prisma.newYearParticipant.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return { ok: true };
  }

  async wishes(userId: string, cursor?: string) {
    await this.live();
    const rows = await this.prisma.newYearItem.findMany({
      where: { kind: 'gift', wish: { not: '' }, wishHidden: false },
      include: { user: { select: PERSON } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: WISH_PAGE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, WISH_PAGE);
    const open = new Set((await this.prisma.newYearParticipant.findMany({ where: { userId: { in: page.map((r) => r.userId) }, showName: true }, select: { userId: true } })).map((p) => p.userId));
    return {
      nextCursor: rows.length > WISH_PAGE ? page[page.length - 1].id : null,
      wishes: page.map((r) => ({
        id: r.id,
        design: r.design,
        wish: r.wish,
        mine: r.userId === userId,
        author: r.userId === userId || open.has(r.userId) ? { name: r.user.nickname || r.user.username, avatarUrl: r.user.avatarUrl } : null,
      })),
    };
  }

  async report(userId: string, id: string) {
    await this.live();
    const item = await this.prisma.newYearItem.findUnique({ where: { id } });
    if (!item?.wish || item.userId === userId) throw new NotFoundException('item_not_found');
    await this.prisma.newYearWishReport.createMany({ data: [{ itemId: id, reporterId: userId }], skipDuplicates: true });
    if (!item.wishHidden && (await this.prisma.newYearWishReport.count({ where: { itemId: id } })) >= REPORTS_TO_HIDE) {
      this.changed(await this.prisma.newYearItem.update({ where: { id }, data: { wishHidden: true } }));
    }
    return { ok: true };
  }

  // ─── админка ───

  async adminOverview() {
    const [schedule, stats, wishes] = await Promise.all([
      this.schedule(),
      this.countStats(),
      this.prisma.newYearItem.findMany({
        where: { kind: 'gift', wish: { not: '' } },
        include: { user: { select: { ...PERSON, id: true } }, _count: { select: { reports: true } } },
        orderBy: [{ reports: { _count: 'desc' } }, { createdAt: 'desc' }],
        take: 100,
      }),
    ]);
    return { ...schedule, phase: this.phase(schedule), layout: LAYOUT, stats, wishes: wishes.map((w) => ({ id: w.id, wish: w.wish, hidden: w.wishHidden, reports: w._count.reports, user: w.user })) };
  }

  async saveSchedule(body: Body) {
    const current = await this.schedule();
    const date = (v: unknown, fallback: Date) => {
      if (v === undefined) return fallback;
      const next = new Date(typeof v === 'string' ? v : NaN);
      if (!Number.isFinite(next.getTime())) throw new BadRequestException('schedule_invalid');
      return next;
    };
    const next = {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
      startsAt: date(body.startsAt, current.startsAt),
      greetingAt: date(body.greetingAt, current.greetingAt),
      endsAt: date(body.endsAt, current.endsAt),
    };
    if (!(next.startsAt < next.endsAt && next.startsAt <= next.greetingAt && next.greetingAt < next.endsAt)) throw new BadRequestException('schedule_invalid');
    await this.prisma.newYearConfig.upsert({ where: { id: EVENT_ID }, create: { id: EVENT_ID, ...next }, update: next });
    this.chat.broadcast('newyear:schedule', {});
    return { ok: true };
  }

  async setWishHidden(id: string, hidden: boolean) {
    const item = await this.prisma.newYearItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('item_not_found');
    if (!hidden) await this.prisma.newYearWishReport.deleteMany({ where: { itemId: id } });
    this.changed(await this.prisma.newYearItem.update({ where: { id }, data: { wishHidden: hidden } }));
    return { ok: true };
  }

  async remove(id: string) {
    const done = await this.prisma.newYearItem.deleteMany({ where: { id } });
    if (!done.count) throw new NotFoundException('item_not_found');
    this.treeCache = null;
    this.statsCache = null;
    this.chat.broadcast('newyear:removed', { id });
    return { ok: true };
  }
}

type Stats = { participants: number; toys: number; gifts: number; garlands: number; wishes: number };
