import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { userMayAccessRoomByTitle } from 'src/chat/room-access.util';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatDay, FREQUENT, rankFeatures, rankPeople, SharedDay, VisitDay } from './frequent-rank';
import { sharedActivity } from './shared-activity.registry';

const TICK_MS = 60_000;
const GLOBAL_ROOM = '00000000-0000-0000-0000-000000000001';
/** Ключ функции приходит от клиента: новые функции сервер менять не требуют. */
const FEATURE_RE = /^[a-z][a-z0-9-]{1,31}$/;
/** Больше разных ключей на человека за сутки не храним - защита от мусора. */
const MAX_FEATURES_PER_DAY = 40;
/** Больше людей в одной группе по парам не разбираем. */
const MAX_GROUP = 12;

type Pair = { userId: string; peerId: string; kind: string };

@Injectable()
export class ActivityService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ActivityService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    sharedActivity.onInvite((a, b) => {
      void this.recordInvite(a, b).catch((e) => this.logger.warn(`invite: ${String(e)}`));
    });
    this.timer = setInterval(() => {
      void this.sample().catch((e) => this.logger.warn(`shared activity: ${String(e)}`));
    }, TICK_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async recordVisit(userId: string, feature: unknown) {
    if (typeof feature !== 'string' || !FEATURE_RE.test(feature)) return;
    const day = today();
    const known = await this.prisma.featureUsage.findMany({ where: { userId, day }, select: { feature: true } });
    if (known.length >= MAX_FEATURES_PER_DAY && !known.some((k) => k.feature === feature)) return;
    await this.prisma.featureUsage.upsert({
      where: { userId_day_feature: { userId, day, feature } },
      create: { userId, day, feature, visits: 1 },
      update: { visits: { increment: 1 } },
    });
  }

  /** Минута совместных занятий: по строке на каждое направление пары. */
  private async sample() {
    const pairs = new Map<string, Pair & { open: boolean }>();
    for (const { kind, group } of sharedActivity.collect()) {
      const users = [...new Set(group.users)].slice(0, MAX_GROUP);
      for (const userId of users) {
        for (const peerId of users) {
          if (userId === peerId) continue;
          const key = `${userId}|${peerId}|${kind}`;
          const open = Boolean(group.open) && (pairs.get(key)?.open ?? true);
          pairs.set(key, { userId, peerId, kind, open });
        }
      }
    }
    if (!pairs.size) return;
    const list = [...pairs.values()];
    const known = await this.acquaintances(list.filter((p) => p.open));
    await this.add(list.filter((p) => !p.open || known.has(`${p.userId}|${p.peerId}`)), 1);
  }

  /** Принятое приглашение: засчитывается обоим. */
  async recordInvite(a: string, b: string) {
    if (!a || !b || a === b) return;
    await this.add(
      [
        { userId: a, peerId: b, kind: 'invite' },
        { userId: b, peerId: a, kind: 'invite' },
      ],
      0,
    );
  }

  private async add(pairs: Pair[], minutes: number) {
    if (!pairs.length) return;
    const rows = pairs.map(
      (p) => Prisma.sql`(${p.userId}, ${p.peerId}, ${p.kind}, ${today()}::date, ${minutes}::int)`,
    );
    // боты и удалённые пользователи отсекаются соединением с User
    await this.prisma.$executeRaw`
      INSERT INTO "SharedActivity" ("userId", "peerId", "kind", "day", "minutes")
      SELECT v.* FROM (VALUES ${Prisma.join(rows)}) AS v("userId", "peerId", "kind", "day", "minutes")
      JOIN "User" u ON u."id" = v."userId"
      JOIN "User" p ON p."id" = v."peerId"
      ON CONFLICT ("userId", "peerId", "kind", "day")
      DO UPDATE SET "minutes" = "SharedActivity"."minutes" + EXCLUDED."minutes"
    `;
  }

  /** Друзья или собеседники личного чата. */
  private async acquaintances(pairs: Pair[]): Promise<Set<string>> {
    if (!pairs.length) return new Set();
    const ids = [...new Set(pairs.map((p) => p.userId))];
    const [friends, rooms] = await Promise.all([
      this.prisma.friendship.findMany({
        where: { accepted: true, OR: [{ requesterId: { in: ids } }, { addresseeId: { in: ids } }] },
        select: { requesterId: true, addresseeId: true },
      }),
      this.prisma.room.findMany({
        where: {
          title: {
            in: pairs.map((p) => `dm:${[p.userId, p.peerId].sort().join(':')}`),
          },
        },
        select: { title: true },
      }),
    ]);
    const known = new Set<string>();
    const link = (a: string, b: string) => known.add(`${a}|${b}`).add(`${b}|${a}`);
    for (const f of friends) link(f.requesterId, f.addresseeId);
    for (const r of rooms) {
      const [, a, b] = r.title.split(':');
      link(a, b);
    }
    return known;
  }

  async frequent(userId: string) {
    const since = new Date(Date.now() - FREQUENT.windowDays * 86_400_000);
    const [visits, shared, chats, me] = await Promise.all([
      this.prisma.featureUsage.findMany({ where: { userId, day: { gte: since } } }),
      this.prisma.sharedActivity.findMany({ where: { userId, day: { gte: since } } }),
      this.chatDays(userId),
      this.prisma.user.findUnique({ where: { id: userId }, select: { hiddenChatIds: true } }),
    ]);
    const visitDays: VisitDay[] = visits.map((v) => ({ feature: v.feature, visits: v.visits, ageDays: ageDays(v.day) }));
    const sharedDays: SharedDay[] = shared.map((s) => ({
      userId: s.peerId,
      kind: s.kind,
      minutes: s.minutes,
      ageDays: ageDays(s.day),
    }));
    // скрытые собеседники в «Частые» не попадают: на их место встают следующие по рейтингу
    const hidden = new Set(me?.hiddenChatIds ?? []);
    const ids = rankPeople(
      chats.filter((c) => !hidden.has(c.userId)),
      sharedDays.filter((s) => !hidden.has(s.userId)),
    );
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true, nickname: true, avatarUrl: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return { features: rankFeatures(visitDays), people: ids.flatMap((id) => byId.get(id) ?? []) };
  }

  /** Сообщения личных чатов по дням. Доступ проверяется так же, как при чтении комнаты. */
  private async chatDays(userId: string): Promise<ChatDay[]> {
    const memberRows = await this.prisma.roomMember.findMany({
      where: { userId },
      select: { roomId: true, room: { select: { title: true } } },
    });
    const peers = new Map<string, string>();
    for (const row of memberRows) {
      const title = row.room.title;
      if (row.roomId === GLOBAL_ROOM || !title.startsWith('dm:') || !userMayAccessRoomByTitle(userId, title)) continue;
      const peer = title.split(':').slice(1).find((id) => id !== userId);
      if (peer) peers.set(row.roomId, peer);
    }
    if (!peers.size) return [];
    const rows = await this.prisma.$queryRaw<{ roomId: string; ageDays: number; mine: number; theirs: number }[]>`
      SELECT
        m."roomId"::text AS "roomId",
        FLOOR(EXTRACT(EPOCH FROM (NOW() - m."createdAt")) / 86400)::int AS "ageDays",
        COUNT(*) FILTER (WHERE m."senderId" = ${userId})::int AS "mine",
        COUNT(*) FILTER (WHERE m."senderId" <> ${userId})::int AS "theirs"
      FROM "Message" m
      WHERE m."roomId" IN (${Prisma.join([...peers.keys()].map((id) => Prisma.sql`${id}::uuid`))})
        AND m."type" <> 'SYSTEM'::"MessageType"
        AND m."createdAt" > NOW() - ${FREQUENT.windowDays}::int * INTERVAL '1 day'
      GROUP BY 1, 2
    `;
    return rows.map((r) => ({ userId: peers.get(r.roomId)!, ageDays: r.ageDays, mine: r.mine, theirs: r.theirs }));
  }
}

function today() {
  return new Date(new Date().toISOString().slice(0, 10));
}

function ageDays(day: Date) {
  return Math.floor((today().getTime() - day.getTime()) / 86_400_000);
}
