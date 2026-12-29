import { isAdminRole } from './access/permissions';
import { restrictions } from 'src/restrictions/restriction-registry';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { presence } from 'src/chat/presence.registry';
import { PrismaService } from 'src/prisma/prisma.service';
import { TtlCache } from 'src/common/ttl-cache';
import { activeMemberWhere } from './member-activity';

const TZ = 'Europe/Kyiv';
const DAY = 24 * 60 * 60 * 1000;
export const MAX_PAGE_SIZE = 50;

/** Целое из query с границами. */
export function clampInt(v: unknown, def: number, min: number, max: number): number {
  const n = typeof v === 'string' ? parseInt(v, 10) : typeof v === 'number' ? Math.trunc(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

/** Период аналитики: либо `days` (1/7/30/90), либо произвольные from/to (YYYY-MM-DD, не более 365 дней). */
export function resolvePeriod(q: { days?: string; from?: string; to?: string }, now = Date.now()): { from: Date; to: Date; days: number } {
  const ymd = /^\d{4}-\d{2}-\d{2}$/;
  if (q.from && q.to && ymd.test(q.from) && ymd.test(q.to)) {
    const from = new Date(`${q.from}T00:00:00Z`);
    const to = new Date(`${q.to}T00:00:00Z`);
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to >= from) {
      const days = Math.min(365, Math.round((to.getTime() - from.getTime()) / DAY) + 1);
      return { from, to: new Date(from.getTime() + days * DAY), days };
    }
  }
  const days = clampInt(q.days, 30, 1, 365);
  return { from: new Date(now - days * DAY), to: new Date(now), days };
}

@Injectable()
export class AdminInsightsService {
  /** TTL у каждого ключа свой, поэтому кэши по TTL; single-flight: несколько вкладок админки не повторяют тяжёлый подсчёт. */
  private readonly caches = new Map<number, TtlCache<unknown>>();
  constructor(private readonly prisma: PrismaService) {}

  private memo<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    let cache = this.caches.get(ttlMs);
    if (!cache) {
      cache = new TtlCache<unknown>(ttlMs, 60);
      this.caches.set(ttlMs, cache);
    }
    return cache.get(key, fn) as Promise<T>;
  }

  /** Сводка для «Обзора»: только счётчики (дешёвые count / один raw), кэш 30 с. */
  dashboard() {
    return this.memo('dashboard', 30_000, async () => {
      const now = Date.now();
      const d = (n: number) => new Date(now - n * DAY);
      // $transaction([...]) выполняет запросы последовательно на ОДНОМ соединении: 16 параллельных count больше не занимают весь пул (max 10).
      const latest = await this.prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, username: true, nickname: true, avatarUrl: true, createdAt: true } });
      const new30d = await this.prisma.user.count({ where: { createdAt: { gte: d(30) } } });
      const [users, new24h, new7d, vip, active, dau, wau, mau, messages, kingdoms, kingdomsActive, watchRooms, promoUses, announcements, subs, audit] = await this.prisma.$transaction([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { createdAt: { gte: d(1) } } }),
        this.prisma.user.count({ where: { createdAt: { gte: d(7) } } }),
        this.prisma.user.count({ where: { isVip: true } }),
        this.prisma.user.count({ where: activeMemberWhere(now) }),
        this.prisma.user.count({ where: { lastSeenAt: { gte: d(1) } } }),
        this.prisma.user.count({ where: { lastSeenAt: { gte: d(7) } } }),
        this.prisma.user.count({ where: { lastSeenAt: { gte: d(30) } } }),
        this.prisma.message.count(),
        this.prisma.kingdomRoom.count(),
        this.prisma.kingdomRoom.count({ where: { updatedAt: { gte: new Date(now - 15 * 60_000) } } }),
        this.prisma.watchRoom.count(),
        this.prisma.promoRedemption.count(),
        this.prisma.announcement.count(),
        this.prisma.pushSubscription.count(),
        this.prisma.adminAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
      ]);
      return {
        generatedAt: new Date(now).toISOString(),
        online: presence.onlineCount(),
        users, new24h, new7d, vip, active, dau, wau, mau, messages,
        kingdoms, kingdomsActive, watchRooms, promoUses, announcements, pushSubscriptions: subs,
        recentAudit: audit,
        new30d,
        latestUsers: latest,
      };
    });
  }

  async users(q: { search?: string; filter?: string; sort?: string; page?: string; pageSize?: string; role?: string; from?: string; to?: string }) {
    const page = clampInt(q.page, 1, 1, 100_000);
    const pageSize = clampInt(q.pageSize, 25, 5, MAX_PAGE_SIZE);
    const now = Date.now();
    const where: Prisma.UserWhereInput = {};
    const search = q.search?.trim().slice(0, 80);
    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { nickname: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        ...(/^[0-9a-f-]{8,36}$/i.test(search) ? [{ id: { startsWith: search.toLowerCase() } }] : []),
      ];
    }
    if (q.filter === 'new') where.createdAt = { gte: new Date(now - 7 * DAY) };
    else if (q.filter === 'vip') where.isVip = true;
    else if (q.filter === 'active') Object.assign(where, activeMemberWhere(now));
    else if (q.filter === 'disabled') where.isActive = false;
    else if (q.filter === 'online') where.id = { in: presence.onlineUserIds().slice(0, 1000) };
    else if (q.filter === 'inactive') where.AND = [{ OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: new Date(now - 30 * DAY) } }] }];
    else if (q.filter === 'restricted') where.id = { in: restrictions.userIds(now).slice(0, 1000) };
    if (q.role === 'staff') where.adminRole = { isNot: null };
    else if (q.role === 'none') where.adminRole = { is: null };
    else if (isAdminRole(q.role)) where.adminRole = { is: { role: q.role } };
    // даты регистрации (YYYY-MM-DD, UTC), обе границы включительно
    const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : null);
    const from = day(q.from);
    const to = day(q.to);
    if (from !== null || to !== null) {
      where.createdAt = {
        ...(where.createdAt as Prisma.DateTimeFilter | undefined),
        ...(from !== null ? { gte: new Date(from) } : {}),
        ...(to !== null ? { lt: new Date(to + DAY) } : {}),
      };
    }
    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      q.sort === 'seen' ? [{ lastSeenAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }] : q.sort === 'name' ? [{ username: 'asc' }] : [{ createdAt: 'desc' }];
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, email: true, username: true, nickname: true, avatarUrl: true, createdAt: true, lastSeenAt: true, isVip: true, isActive: true, adminRole: { select: { role: true } } },
      }),
    ]);
    const online = new Set(presence.onlineUserIds());
    return {
      total, page, pageSize,
      items: rows.map(({ adminRole, ...u }) => ({ ...u, online: online.has(u.id), role: adminRole?.role ?? 'user', restrictions: restrictions.kindsOf(u.id) })),
    };
  }

  async userDetail(id: string) {
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, username: true, nickname: true, avatarUrl: true, bio: true, createdAt: true, lastSeenAt: true, isVip: true, isActive: true, bibleChaptersRead: true, streakCount: true, quizGames: true, quizWins: true, adminRole: { select: { role: true } } },
    });
    if (!u) return null;
    const [messages, kingdoms, pushDevices, promos, flock, achievements, kingdomRewards] = await Promise.all([
      this.prisma.message.count({ where: { senderId: id } }),
      this.prisma.kingdomRoom.count({ where: { OR: [{ ownerId: id }, { guestId: id }] } }),
      this.prisma.pushSubscription.count({ where: { userId: id } }),
      this.prisma.promoRedemption.count({ where: { userId: id } }),
      this.prisma.flockProfile.findUnique({ where: { userId: id }, select: { rubies: true, emeralds: true, games: true, bestMass: true, eaten: true, topMs: true, coliseumWins: true } }),
      this.prisma.flockAchievementClaim.findMany({ where: { userId: id }, select: { key: true, amount: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.kingdomReward.findMany({ where: { userId: id }, select: { key: true, amount: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const { adminRole, ...user } = u;
    return {
      ...user,
      online: presence.isOnline(id),
      role: adminRole?.role ?? 'user',
      counts: { messages, kingdoms, pushDevices, promos },
      wallet: { rubies: flock?.rubies ?? 0, emeralds: flock?.emeralds ?? 0 },
      flock: flock ? { games: flock.games, bestMass: flock.bestMass, eaten: flock.eaten, topSeconds: Math.round(Number(flock.topMs) / 1000), coliseumWins: flock.coliseumWins } : null,
      achievements: [
        ...achievements.map((a) => ({ ...a, game: 'flock' as const })),
        ...kingdomRewards.map((a) => ({ ...a, game: 'kingdom' as const })),
      ],
      restrictions: restrictions.kindsOf(id),
    };
  }

  /** Что администраторы делали с этим аккаунтом (из журнала действий). */
  userAdminHistory(id: string) {
    return this.prisma.adminAuditLog.findMany({
      where: { targetType: 'user', targetId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, actorName: true, action: true, reason: true, status: true, createdAt: true },
    });
  }

  latestErrors() {
    return this.prisma.errorGroup.findMany({ where: { level: { in: ['ERROR', 'FATAL'] } }, orderBy: { lastSeenAt: 'desc' }, take: 5, select: { id: true, source: true, level: true, message: true, count: true, lastSeenAt: true } });
  }

  /** Королевства: страница из БД. Жителей/здания/«кампания пройдена» берём из JSON-состояния средствами Postgres, без выгрузки самого JSON. */
  async kingdoms(q: { search?: string; chapter?: string; mode?: string; activity?: string; page?: string; pageSize?: string }) {
    const page = clampInt(q.page, 1, 1, 100_000);
    const pageSize = clampInt(q.pageSize, 20, 5, MAX_PAGE_SIZE);
    const where: Prisma.KingdomRoomWhereInput = {};
    const search = q.search?.trim().slice(0, 60);
    if (search) {
      where.OR = [
        { id: { startsWith: search.toUpperCase() } },
        { name: { contains: search, mode: 'insensitive' } },
        { owner: { username: { contains: search, mode: 'insensitive' } } },
        { owner: { nickname: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (q.chapter && /^\d{1,2}$/.test(q.chapter)) where.chapter = parseInt(q.chapter, 10);
    if (q.mode === 'solo' || q.mode === 'coop') where.mode = q.mode;
    const now = Date.now();
    if (q.activity === 'live') where.updatedAt = { gte: new Date(now - 15 * 60_000) };
    else if (q.activity === 'week') where.updatedAt = { gte: new Date(now - 7 * DAY) };
    else if (q.activity === 'stale') where.updatedAt = { lt: new Date(now - 30 * DAY) };
    const [total, rows] = await Promise.all([
      this.prisma.kingdomRoom.count({ where }),
      this.prisma.kingdomRoom.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true, name: true, mode: true, chapter: true, createdAt: true, updatedAt: true,
          owner: { select: { id: true, username: true, nickname: true, avatarUrl: true } },
          guest: { select: { id: true, username: true, nickname: true, avatarUrl: true } },
        },
      }),
    ]);
    const ids = rows.map((r) => r.id);
    const metrics = ids.length
      ? await this.prisma.$queryRaw<Array<{ id: string; residents: number; buildings: number; done: boolean; players: number }>>(Prisma.sql`
          SELECT "id",
                 CASE WHEN jsonb_typeof("state"->'residents') = 'array' THEN jsonb_array_length("state"->'residents') ELSE 0 END AS residents,
                 CASE WHEN jsonb_typeof("state"->'sites') = 'array'
                      THEN (SELECT count(*)::int FROM jsonb_array_elements("state"->'sites') s WHERE s->>'built' = 'true') ELSE 0 END AS buildings,
                 COALESCE(("state"->'done') @> '[30]'::jsonb, false) AS done,
                 CASE WHEN jsonb_typeof("state"->'players') = 'array' THEN jsonb_array_length("state"->'players') ELSE 0 END AS players
          FROM "KingdomRoom" WHERE "id" IN (${Prisma.join(ids)})`)
      : [];
    const byId = new Map(metrics.map((m) => [m.id, m]));
    return {
      total, page, pageSize,
      items: rows.map((r) => {
        const m = byId.get(r.id);
        return {
          ...r,
          residents: Number(m?.residents ?? 0),
          buildings: Number(m?.buildings ?? 0),
          players: Number(m?.players ?? 0),
          campaignDone: m?.done ?? false,
          live: now - r.updatedAt.getTime() < 15 * 60_000,
        };
      }),
    };
  }

  kingdomStats() {
    return this.memo('kingdomStats', 60_000, async () => {
      const now = Date.now();
      const [total, solo, live, week, byChapter, done] = await Promise.all([
        this.prisma.kingdomRoom.count(),
        this.prisma.kingdomRoom.count({ where: { mode: 'solo' } }),
        this.prisma.kingdomRoom.count({ where: { updatedAt: { gte: new Date(now - 15 * 60_000) } } }),
        this.prisma.kingdomRoom.count({ where: { updatedAt: { gte: new Date(now - 7 * DAY) } } }),
        this.prisma.kingdomRoom.groupBy({ by: ['chapter'], _count: { _all: true }, orderBy: { chapter: 'asc' } }),
        this.prisma.$queryRaw<Array<{ c: number }>>(Prisma.sql`SELECT count(*)::int AS c FROM "KingdomRoom" WHERE ("state"->'done') @> '[30]'::jsonb`),
      ]);
      return {
        total, solo, coop: total - solo, live, activeWeek: week,
        campaignDone: done[0]?.c ?? 0,
        byChapter: byChapter.map((c) => ({ chapter: c.chapter, count: c._count._all })),
      };
    });
  }

  analytics(q: { days?: string; from?: string; to?: string }) {
    const p = resolvePeriod(q);
    const key = `an:${p.from.toISOString().slice(0, 10)}:${p.to.toISOString().slice(0, 10)}:${p.days}`;
    return this.memo(key, 60_000, async () => {
      const now = Date.now();
      const { from, to } = p;
      const key = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
      // те же дни, что и в рядах графиков (по Киеву)
      const dayKeys = Array.from({ length: p.days }, (_, i) => key(new Date(from.getTime() + i * DAY + 12 * 3600_000)));
      const fromDay = new Date(`${dayKeys[0]}T00:00:00Z`);
      const toDay = new Date(Date.parse(`${dayKeys[dayKeys.length - 1]}T00:00:00Z`) + DAY);
      const [reg, msg, kingdoms, watch, cohort, dau, wau, mau] = await this.prisma.$transaction([
        this.prisma.$queryRaw<Array<{ d: string; c: number }>>(Prisma.sql`
          SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date,'YYYY-MM-DD') d, count(*)::int c FROM "User"
          WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1`),
        this.prisma.$queryRaw<Array<{ d: string; m: number; s: number }>>(Prisma.sql`
          SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date,'YYYY-MM-DD') d, count(*)::int m, count(DISTINCT "senderId")::int s FROM "Message"
          WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1`),
        this.prisma.$queryRaw<Array<{ d: string; c: number }>>(Prisma.sql`
          SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date,'YYYY-MM-DD') d, count(*)::int c FROM "KingdomRoom"
          WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1`),
        this.prisma.$queryRaw<Array<{ d: string; c: number }>>(Prisma.sql`
          SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date,'YYYY-MM-DD') d, count(*)::int c FROM "WatchRoom"
          WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1`),
        // Удержание по lastSeenAt: вернулся ли хоть раз спустя N дней после регистрации (только для когорты, у которой N дней уже прошло).
        this.prisma.$queryRaw<Array<{ n: number; d1: number; d7: number; d30: number; e1: number; e7: number; e30: number }>>(Prisma.sql`
          SELECT count(*)::int n,
            count(*) FILTER (WHERE "createdAt" < now() - interval '1 day' AND "lastSeenAt" >= "createdAt" + interval '1 day')::int d1,
            count(*) FILTER (WHERE "createdAt" < now() - interval '7 day' AND "lastSeenAt" >= "createdAt" + interval '7 day')::int d7,
            count(*) FILTER (WHERE "createdAt" < now() - interval '30 day' AND "lastSeenAt" >= "createdAt" + interval '30 day')::int d30,
            count(*) FILTER (WHERE "createdAt" < now() - interval '1 day')::int e1,
            count(*) FILTER (WHERE "createdAt" < now() - interval '7 day')::int e7,
            count(*) FILTER (WHERE "createdAt" < now() - interval '30 day')::int e30
          FROM "User" WHERE "createdAt" >= ${from} AND "createdAt" < ${to}`),
        this.prisma.user.count({ where: { lastSeenAt: { gte: new Date(now - DAY) } } }),
        this.prisma.user.count({ where: { lastSeenAt: { gte: new Date(now - 7 * DAY) } } }),
        this.prisma.user.count({ where: { lastSeenAt: { gte: new Date(now - 30 * DAY) } } }),
      ]);
      const [active, sections, first] = await Promise.all([
        this.prisma.activityDay.groupBy({ by: ['day'], where: { section: 'app', day: { gte: fromDay, lt: toDay } }, _count: { _all: true } }),
        this.prisma.$queryRaw<Array<{ section: string; users: number }>>(Prisma.sql`
          SELECT "section", count(DISTINCT "userId")::int users FROM "ActivityDay" WHERE "day" >= ${fromDay} AND "day" < ${toDay} GROUP BY 1 ORDER BY 2 DESC`),
        this.prisma.activityDay.aggregate({ _min: { day: true } }),
      ]);
      const activeByDay = new Map(active.map((a) => [a.day.toISOString().slice(0, 10), a._count._all]));
      const collectedSince = first._min.day?.toISOString().slice(0, 10) ?? null;
      const mapOf = <T extends { d: string }>(rows: T[]) => new Map(rows.map((r) => [r.d, r]));
      const rm = mapOf(reg), mm = mapOf(msg), km = mapOf(kingdoms), wm = mapOf(watch);
      const series: Array<{ day: string; registrations: number; messages: number; senders: number; kingdoms: number; watchRooms: number; active: number | null }> = [];
      for (const day of dayKeys) {
        series.push({ day, registrations: rm.get(day)?.c ?? 0, messages: mm.get(day)?.m ?? 0, senders: mm.get(day)?.s ?? 0, kingdoms: km.get(day)?.c ?? 0, watchRooms: wm.get(day)?.c ?? 0, active: collectedSince && day >= collectedSince ? (activeByDay.get(day) ?? 0) : null });
      }
      const c = cohort[0];
      const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
      return {
        from: from.toISOString(), to: to.toISOString(), days: p.days, tz: TZ,
        current: { dau, wau, mau },
        series,
        retention: { cohort: c?.n ?? 0, d1: pct(c?.d1 ?? 0, c?.e1 ?? 0), d7: pct(c?.d7 ?? 0, c?.e7 ?? 0), d30: pct(c?.d30 ?? 0, c?.e30 ?? 0) },
        sections: sections.filter((x) => x.section !== 'app'),
        activeSince: collectedSince,
        unavailable: ['gameSessions', 'sessionDuration', 'gameModes'],
      };
    });
  }

  async audit(q: { page?: string; pageSize?: string; path?: string; actor?: string; target?: string }) {
    const page = clampInt(q.page, 1, 1, 10_000);
    const pageSize = clampInt(q.pageSize, 25, 5, MAX_PAGE_SIZE);
    const where: Prisma.AdminAuditLogWhereInput = {};
    if (q.path) where.OR = [{ path: { contains: q.path.slice(0, 60) } }, { action: { contains: q.path.slice(0, 60), mode: 'insensitive' } }];
    if (q.actor) where.actorName = { contains: q.actor.slice(0, 64), mode: 'insensitive' };
    if (q.target) where.targetId = q.target.slice(0, 64);
    const [total, items] = await Promise.all([
      this.prisma.adminAuditLog.count({ where }),
      this.prisma.adminAuditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { total, page, pageSize, items };
  }
}
