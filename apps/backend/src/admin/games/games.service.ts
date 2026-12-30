import { Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Server } from 'socket.io';
import { MAX_PER_USER, NOTE_MAX } from 'src/bethlehem/bethlehem.geometry';
import { userActivity } from 'src/chat/activity.registry';
import { ChatGateway } from 'src/chat/chat.gateway';
import { TtlCache } from 'src/common/ttl-cache';
import { FlockGateway } from 'src/flock/flock.gateway';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { kyivDay } from '../activity-days.service';
import { GameSessions } from './sessions';

const DAY = 86_400_000;
const n = (v: unknown) => Number(v ?? 0);
const person = { select: { id: true, username: true, nickname: true, avatarUrl: true } } as const;

/** Сводки по играм для админ-панели. Только чтение: ни одна игра и ни одно сохранение здесь не меняются. */
@Injectable()
export class AdminGamesService implements OnModuleInit, OnModuleDestroy {
  private readonly cache = new TtlCache<unknown>(30_000, 20);
  private readonly flockSessions = new GameSessions();
  private readonly kingdomSessions = new GameSessions();
  private timer: ReturnType<typeof setInterval> | null = null;
  private off: (() => void) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly flockGateway: FlockGateway,
    private readonly kingdomGateway: KingdomGateway,
    private readonly chat: ChatGateway,
  ) {}

  onModuleInit() {
    this.off = userActivity.onChange(({ userId, activity }) => {
      if (activity?.kind === 'game' && activity.game === 'flock') this.flockSessions.start(userId);
      else this.flockSessions.stop(userId);
    });
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => this.kingdomSessions.sync(this.kingdomGateway.manager.playerIds()), 15_000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    this.off?.();
    if (this.timer) clearInterval(this.timer);
  }

  private memo<T>(key: string, fn: () => Promise<T>) {
    return this.cache.get(key, fn) as Promise<T>;
  }

  private bethlehemSockets(): number {
    const root = this.chat.server as (Server & { _nsps?: Server['_nsps'] }) | undefined;
    return root?._nsps?.get('/bethlehem')?.sockets.size ?? 0;
  }

  /** Сколько разных людей заходило в раздел за последние дни. */
  private async reach(days: number) {
    const since = new Date(`${kyivDay(Date.now() - (days - 1) * DAY)}T00:00:00Z`);
    const rows = await this.prisma.$queryRaw<Array<{ section: string; users: number }>>(Prisma.sql`
      SELECT "section", count(DISTINCT "userId")::int users FROM "ActivityDay" WHERE "day" >= ${since} GROUP BY 1`);
    return new Map(rows.map((r) => [r.section, r.users]));
  }

  async overview() {
    const stored = await this.memo('overview', async () => {
      const [week, month, flockPlayers, kingdoms, quiz, gifts, images, memorize] = await Promise.all([
        this.reach(7),
        this.reach(30),
        this.prisma.flockProfile.count({ where: { games: { gt: 0 } } }),
        this.prisma.kingdomRoom.count(),
        this.prisma.user.aggregate({ _sum: { quizGames: true, quizWins: true }, where: { quizGames: { gt: 0 } }, _count: { _all: true } }),
        this.prisma.bethlehemGift.count(),
        this.prisma.userPuzzleImage.count(),
        this.prisma.memorizeStats.count(),
      ]);
      const r = (s: string) => ({ week: week.get(s) ?? 0, month: month.get(s) ?? 0 });
      return {
        reach: { flock: r('flock'), kingdom: r('kingdom') },
        flockPlayers, kingdoms,
        quiz: { players: quiz._count._all, games: quiz._sum.quizGames ?? 0, wins: quiz._sum.quizWins ?? 0 },
        bethlehemGifts: gifts, puzzleImages: images, memorizePlayers: memorize,
      };
    });
    const arenas = this.flockGateway.getAdminStats();
    return {
      ...stored,
      now: { flock: arenas.reduce((a, x) => a + x.humans, 0), kingdom: this.kingdomGateway.getStats().players, bethlehem: this.bethlehemSockets() },
    };
  }

  async flock() {
    const stored = await this.memo('flock', async () => {
      const now = Date.now();
      const day = kyivDay(now);
      const week = new Date(now - 7 * DAY);
      const [quests, claimed, achievements, teamRewards, records, byTop, byMass, streaks, coliseum, players] = await Promise.all([
        this.prisma.flockDailyQuest.groupBy({ by: ['questId'], where: { day }, _count: { _all: true } }),
        this.prisma.flockDailyQuest.groupBy({ by: ['questId'], where: { day, claimedAt: { not: null } }, _count: { _all: true } }),
        this.prisma.flockAchievementClaim.groupBy({ by: ['key'], _count: { _all: true }, _sum: { amount: true } }),
        this.prisma.flockTeamReward.aggregate({ where: { createdAt: { gte: week } }, _count: { _all: true }, _sum: { amount: true } }),
        this.prisma.flockDailyRecord.findMany({ where: { day }, orderBy: { maxMass: 'desc' }, take: 10, select: { maxMass: true, user: person } }),
        this.prisma.flockProfile.findMany({ where: { topMs: { gt: 0 } }, orderBy: { topMs: 'desc' }, take: 10, select: { topMs: true, user: person } }),
        this.prisma.flockProfile.findMany({ where: { bestMass: { gt: 0 } }, orderBy: { bestMass: 'desc' }, take: 10, select: { bestMass: true, user: person } }),
        this.prisma.flockStreak.count(),
        this.prisma.flockColiseumWin.count({ where: { createdAt: { gte: week }, counted: true } }),
        this.prisma.flockProfile.aggregate({ where: { games: { gt: 0 } }, _count: { _all: true }, _sum: { games: true } }),
      ]);
      const done = new Map(claimed.map((q) => [q.questId, q._count._all]));
      return {
        day,
        quests: quests.map((q) => ({ id: q.questId, assigned: q._count._all, claimed: done.get(q.questId) ?? 0 })).sort((a, b) => b.assigned - a.assigned),
        achievements: achievements.map((a) => ({ key: a.key, players: a._count._all, rubies: a._sum.amount ?? 0 })).sort((a, b) => b.players - a.players),
        teamRewards7d: { count: teamRewards._count._all, rubies: teamRewards._sum.amount ?? 0 },
        records: records.map((r) => ({ user: r.user, value: r.maxMass })),
        topTime: byTop.map((r) => ({ user: r.user, value: Math.round(Number(r.topMs) / 1000) })),
        topMass: byMass.map((r) => ({ user: r.user, value: r.bestMass })),
        streaks, coliseumWins7d: coliseum,
        players: players._count._all, games: players._sum.games ?? 0,
      };
    });
    return {
      ...stored,
      arenas: this.flockGateway.getAdminStats().map((a) => ({ id: a.id, mode: a.mode, mapId: a.mapId, humans: a.humans, bots: a.bots, hz: a.hz, lateMs: a.load?.lateMs ?? null, startedAt: a.startedAt, mapChangesAt: a.mapChangesAt ?? null })),
      maps: this.flockGateway.mapAdmin(),
      sessions: this.flockSessions.summary(),
    };
  }

  async kingdom() {
    const stored = await this.memo('kingdom', async () => {
      const now = Date.now();
      const [totals, chapters, times, rewards] = await Promise.all([
        this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
          SELECT count(*)::int AS total,
            count(*) FILTER (WHERE "mode" = 'solo')::int AS solo,
            count(*) FILTER (WHERE "updatedAt" >= ${new Date(now - 7 * DAY)})::int AS active,
            coalesce(sum(CASE WHEN jsonb_typeof("state"->'residents') = 'array' THEN jsonb_array_length("state"->'residents') END), 0)::int AS population,
            coalesce(sum((SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof("state"->'sites') = 'array' THEN "state"->'sites' ELSE '[]'::jsonb END) s WHERE s->>'built' = 'true')), 0)::int AS buildings,
            coalesce(sum((SELECT coalesce(sum(length(replace(((z->>0)::bigint)::bit(64)::text, '0', ''))), 0) FROM jsonb_array_elements(CASE WHEN jsonb_typeof("state"->'zn') = 'array' THEN "state"->'zn' ELSE '[]'::jsonb END) z)), 0)::int AS zones,
            coalesce(sum((SELECT coalesce(sum((s->>'stock')::numeric), 0) FROM jsonb_array_elements(CASE WHEN jsonb_typeof("state"->'sites') = 'array' THEN "state"->'sites' ELSE '[]'::jsonb END) s)), 0)::int AS stock,
            coalesce(avg(pg_column_size("state")), 0)::int AS "stateBytes",
            max("updatedAt") AS "lastSavedAt"
          FROM "KingdomRoom"`),
        this.prisma.$queryRaw<Array<{ chapter: number; current: number; completed: number }>>(Prisma.sql`
          WITH cur AS (SELECT "chapter", count(*)::int c FROM "KingdomRoom" GROUP BY 1),
               done AS (SELECT d::int AS "chapter", count(*)::int c FROM "KingdomRoom",
                          jsonb_array_elements_text(CASE WHEN jsonb_typeof("state"->'done') = 'array' THEN "state"->'done' ELSE '[]'::jsonb END) d GROUP BY 1)
          SELECT coalesce(cur."chapter", done."chapter") AS chapter, coalesce(cur.c, 0) AS current, coalesce(done.c, 0) AS completed
          FROM cur FULL JOIN done ON cur."chapter" = done."chapter" ORDER BY 1`),
        this.prisma.$queryRaw<Array<{ chapter: number; avgms: number; samples: number }>>(Prisma.sql`
          SELECT k.key::int AS chapter, avg((k.value->'f'->>0)::numeric)::float AS avgms, count(*)::int AS samples
          FROM "KingdomRoom", jsonb_each(CASE WHEN jsonb_typeof("state"->'cf') = 'object' THEN "state"->'cf' ELSE '{}'::jsonb END) k
          WHERE k.key ~ '^[0-9]+$' AND (k.value->'f'->>0)::numeric > 0 GROUP BY 1`),
        this.prisma.kingdomReward.aggregate({ _sum: { amount: true }, _count: { _all: true } }),
      ]);
      const t = totals[0] ?? {};
      const avg = new Map(times.map((x) => [x.chapter, x]));
      return {
        total: n(t.total), solo: n(t.solo), coop: n(t.total) - n(t.solo), active7d: n(t.active), inactive: n(t.total) - n(t.active),
        population: n(t.population), buildings: n(t.buildings), zonesOpened: n(t.zones), stock: n(t.stock),
        stateBytes: n(t.stateBytes), lastSavedAt: (t.lastSavedAt as Date | null) ?? null,
        rewards: { count: rewards._count._all, rubies: rewards._sum.amount ?? 0 },
        chapters: chapters.map((c) => ({ chapter: c.chapter, current: c.current, completed: c.completed, avgMinutes: avg.has(c.chapter) ? Math.round(avg.get(c.chapter)!.avgms / 60_000) : null, samples: avg.get(c.chapter)?.samples ?? 0 })),
      };
    });
    const manager = this.kingdomGateway.manager;
    const root = this.chat.server as (Server & { _nsps?: Server['_nsps'] }) | undefined;
    return {
      ...stored,
      server: { ...manager.diag.summary(), ...manager.stats(), sockets: root?._nsps?.get('/kingdom')?.sockets.size ?? 0 },
      loaded: manager.loadedRooms(),
      sessions: this.kingdomSessions.summary(),
    };
  }

  /** Диагностика одного королевства: сохранение из БД и то, что сейчас в памяти сервера. */
  async kingdomRoom(code: string) {
    const row = await this.prisma.kingdomRoom.findUnique({
      where: { id: code.toUpperCase().slice(0, 12) },
      include: { owner: person, guest: person },
    });
    if (!row) throw new NotFoundException('kingdom_not_found');
    const state = (row.state ?? {}) as Record<string, any>;
    const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
    const sites = list(state.sites);
    const runs = (state.cf && typeof state.cf === 'object' ? state.cf : {}) as Record<string, { f?: number[] }>;
    const live = this.kingdomGateway.manager.loadedRooms().find((r) => r.code === row.id) ?? null;
    return {
      code: row.id, name: row.name, mode: row.mode, chapter: row.chapter, createdAt: row.createdAt, savedAt: row.updatedAt,
      owner: row.owner, guest: row.guest,
      save: {
        bytes: Buffer.byteLength(JSON.stringify(state)),
        version: typeof state.v === 'number' ? state.v : null,
        done: list(state.done).filter((x) => typeof x === 'number').sort((a, b) => a - b),
        playMinutes: typeof state.tt === 'number' ? Math.round(state.tt / 60_000) : null,
        players: list(state.players).map((p) => ({ uid: String(p?.uid ?? ''), name: String(p?.name ?? ''), x: n(p?.x), y: n(p?.y) })),
        residents: list(state.residents).length,
        guards: list(state.guards).length,
        sites: sites.length,
        built: sites.filter((s) => s?.built).length,
        stock: sites.reduce((a, s) => a + n(s?.stock), 0),
        chapterTimes: Object.entries(runs).flatMap(([chapter, r]) => (r?.f?.[0] ? [{ chapter: Number(chapter), minutes: Math.round(r.f[0] / 60_000) }] : [])).sort((a, b) => a.chapter - b.chapter),
      },
      live,
    };
  }

  async observeKingdom(userId: string, code: string) {
    const id = code.toUpperCase().slice(0, 12);
    const row = await this.prisma.kingdomRoom.findUnique({ where: { id }, select: { id: true } });
    if (!row) throw new NotFoundException('kingdom_not_found');
    return this.kingdomGateway.issueObserverTicket(userId, row.id);
  }

  async bethlehem() {
    const stored = await this.memo('bethlehem', async () => {
      const [total, hidden, participants, byKind, perDay] = await Promise.all([
        this.prisma.bethlehemGift.count(),
        this.prisma.bethlehemGift.count({ where: { hidden: true } }),
        this.prisma.$queryRaw<Array<{ c: number }>>(Prisma.sql`SELECT count(DISTINCT "userId")::int c FROM "BethlehemGift"`),
        this.prisma.bethlehemGift.groupBy({ by: ['kind'], _count: { _all: true } }),
        this.prisma.$queryRaw<Array<{ day: string; c: number }>>(Prisma.sql`
          SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Kyiv')::date, 'YYYY-MM-DD') AS day, count(*)::int c
          FROM "BethlehemGift" WHERE "createdAt" >= ${new Date(Date.now() - 14 * DAY)} GROUP BY 1 ORDER BY 1`),
      ]);
      return { total, hidden, participants: participants[0]?.c ?? 0, byKind: byKind.map((k) => ({ kind: k.kind, count: k._count._all })).sort((a, b) => b.count - a.count), perDay };
    });
    return { ...stored, connected: this.bethlehemSockets(), limits: { perUser: MAX_PER_USER, noteLength: NOTE_MAX } };
  }
}
