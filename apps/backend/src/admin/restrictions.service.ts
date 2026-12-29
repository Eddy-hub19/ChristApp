import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Server } from 'socket.io';
import { authUserCache } from 'src/auth/auth-user-cache';
import { ChatGateway } from 'src/chat/chat.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { isRestrictionKind, restrictions, type RestrictionKind } from 'src/restrictions/restriction-registry';
import { AdminAccessService, type Actor } from './access/admin-access.service';
import { isSuperAdmin } from './access/role-registry';

const RELOAD_MS = 30_000;
const MAX_HOURS = 24 * 365;

/** Блокировки и временные ограничения аккаунтов: кто, кому, почему, до когда. Записи не удаляются - только отзываются. */
@Injectable()
export class RestrictionsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Restrictions');
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AdminAccessService,
    private readonly chat: ChatGateway,
  ) {}

  async onModuleInit() {
    try {
      await this.reload();
    } catch (e) {
      this.log.warn(`not loaded: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.reload().catch(() => undefined), RELOAD_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private activeWhere(now = new Date()) {
    return { revokedAt: null, OR: [{ until: null }, { until: { gt: now } }] };
  }

  async reload() {
    restrictions.replace(await this.prisma.userRestriction.findMany({ where: this.activeWhere(), select: { userId: true, kind: true, until: true } }));
  }

  async history(userId: string) {
    const rows = await this.prisma.userRestriction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 });
    const ids = [...new Set(rows.flatMap((r) => [r.createdById, r.revokedById]).filter((v): v is string => !!v))];
    const names = new Map(
      (ids.length ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } }) : []).map((u) => [u.id, u.username]),
    );
    const now = Date.now();
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      reason: r.reason,
      createdAt: r.createdAt,
      until: r.until,
      revokedAt: r.revokedAt,
      createdBy: names.get(r.createdById) ?? null,
      revokedBy: r.revokedById ? (names.get(r.revokedById) ?? null) : null,
      active: !r.revokedAt && (!r.until || r.until.getTime() > now),
    }));
  }

  /** Наложить ограничение (hours = null - бессрочно). Прежнее действующее того же вида отзывается. */
  async add(actor: Actor & { id: string }, userId: string, input: { kind?: unknown; hours?: unknown; reason: string }) {
    const { kind, reason } = input;
    if (!isRestrictionKind(kind)) throw new BadRequestException('invalid_kind');
    const hours = input.hours === null || input.hours === undefined ? null : Number(input.hours);
    if (hours !== null && !(Number.isFinite(hours) && hours > 0 && hours <= MAX_HOURS)) throw new BadRequestException('invalid_hours');
    if (reason.length < 3) throw new BadRequestException('reason_required');
    await this.assertMayRestrict(actor, userId);
    const until = hours === null ? null : new Date(Date.now() + Math.round(hours * 3_600_000));
    await this.prisma.$transaction([
      this.prisma.userRestriction.updateMany({ where: { userId, kind, ...this.activeWhere() }, data: { revokedAt: new Date(), revokedById: actor.id } }),
      this.prisma.userRestriction.create({ data: { userId, kind, reason: reason.slice(0, 300), until, createdById: actor.id } }),
    ]);
    await this.apply(userId, kind);
    return { kind, until };
  }

  async revoke(actor: Actor & { id: string }, userId: string, id: string) {
    await this.access.assertMayTouch(actor, userId);
    const res = await this.prisma.userRestriction.updateMany({ where: { id, userId, ...this.activeWhere() }, data: { revokedAt: new Date(), revokedById: actor.id } });
    if (res.count === 0) throw new NotFoundException('restriction_not_found');
    await this.reload();
    return { revoked: true };
  }

  /** Себя и Super Admin ограничить нельзя никому; сотрудника - только Super Admin. */
  private async assertMayRestrict(actor: Actor & { id: string }, userId: string) {
    if (actor.id === userId) throw new ForbiddenException('own_account');
    if (isSuperAdmin(userId)) throw new ForbiddenException('super_admin_protected');
    await this.access.assertMayTouch(actor, userId);
    if (!(await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) throw new NotFoundException('member_not_found');
  }

  private async apply(userId: string, kind: RestrictionKind) {
    await this.reload();
    authUserCache.invalidate(userId);
    if (kind === 'chat_mute') return;
    const root = this.chat.server as (Server & { _nsps?: Server['_nsps'] }) | undefined;
    // разрываем уже открытые соединения: проверка при подключении их не коснётся
    for (const nsp of root?._nsps?.values() ?? []) {
      if (kind === 'games' && !['/flock', '/kingdom', '/bethlehem'].includes(nsp.name)) continue;
      for (const socket of nsp.sockets.values()) {
        const data = socket.data as { userId?: string; watchUserId?: string; user?: { id?: string } };
        if ((data.userId ?? data.user?.id ?? data.watchUserId) === userId) socket.disconnect(true);
      }
    }
  }
}
