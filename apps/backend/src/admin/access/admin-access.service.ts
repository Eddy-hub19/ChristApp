import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ADMIN_DASHBOARD_USERNAMES } from 'src/config/admin-dashboard';
import { PrismaService } from 'src/prisma/prisma.service';
import { isAdminRole, ROLE_PERMISSIONS, type AdminRole } from './permissions';
import { adminRoles } from './role-registry';
import { DenialThrottle } from './security-log';

export type Actor = { id?: string; username?: string };

const RELOAD_MS = 30_000;

/**
 * Роли админки. Единственный источник - таблица AdminRoleAssignment (по userId): смена логина прав не меняет.
 * Последнего Super Admin нельзя ни понизить, ни удалить - это держит триггер в БД.
 */
@Injectable()
export class AdminAccessService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('AdminAccess');
  private readonly denials = new DenialThrottle();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.bootstrap();
      await this.reload();
    } catch (e) {
      // таблиц может ещё не быть: приложение поднимается, админка недоступна до миграции
      this.log.warn(`roles not loaded: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.reload().catch(() => undefined), RELOAD_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Только пока в системе нет ни одного Super Admin: назначить его по ADMIN_BOOTSTRAP_USER_ID или списку из конфига. */
  async bootstrap(): Promise<void> {
    if ((await this.prisma.adminRoleAssignment.count({ where: { role: 'super_admin' } })) > 0) return;
    const id = process.env.ADMIN_BOOTSTRAP_USER_ID?.trim();
    const users = await this.prisma.user.findMany({
      where: id ? { id } : { username: { in: [...ADMIN_DASHBOARD_USERNAMES] } },
      select: { id: true },
    });
    for (const u of users) {
      await this.prisma.adminRoleAssignment.upsert({
        where: { userId: u.id },
        create: { userId: u.id, role: 'super_admin', grantedById: 'bootstrap' },
        update: { role: 'super_admin', grantedById: 'bootstrap' },
      });
      this.log.log(`super admin assigned to ${u.id}`);
    }
  }

  async reload(): Promise<void> {
    const rows = await this.prisma.adminRoleAssignment.findMany({ select: { userId: true, role: true } });
    adminRoles.replace(rows.filter((r) => isAdminRole(r.role)).map((r) => [r.userId, r.role as AdminRole] as const));
  }

  async roleOf(actor: Actor | undefined): Promise<AdminRole | null> {
    return adminRoles.roleOf(actor?.id);
  }

  async me(actor: Actor | undefined) {
    const role = await this.roleOf(actor);
    return { role, permissions: role ? ROLE_PERMISSIONS[role] : [] };
  }

  /** Отказ в административном действии: в журнал безопасности, не чаще раза в 10 минут на пару «кто + что». */
  recordDenied(actor: Actor | undefined, what: { method: string; path: string; action: string; permission?: string }) {
    if (!actor?.id || !this.denials.allow(`${actor.id}:${what.action}`)) return;
    void this.prisma.adminAuditLog
      .create({
        data: {
          actorId: actor.id,
          actorName: (actor.username ?? 'unknown').slice(0, 64),
          method: what.method.slice(0, 8),
          path: what.path.split('?')[0].slice(0, 200),
          status: 403,
          action: 'security.denied',
          targetType: 'endpoint',
          targetId: what.action.slice(0, 64),
          after: { permission: what.permission ?? 'super_admin', role: adminRoles.roleOf(actor.id) },
        },
      })
      .catch((e: unknown) => this.log.warn(`security log failed: ${e instanceof Error ? e.message : String(e)}`));
  }

  async staff() {
    const rows = await this.prisma.adminRoleAssignment.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { user: { select: { id: true, username: true, nickname: true, avatarUrl: true } } },
    });
    const supers = rows.filter((r) => r.role === 'super_admin').length;
    return rows
      .filter((r) => isAdminRole(r.role))
      .map((r) => ({ user: r.user, role: r.role as AdminRole, locked: r.role === 'super_admin' && supers === 1, updatedAt: r.updatedAt }));
  }

  /** Назначить (role) или снять (null) роль. Свою изменить нельзя; последнего Super Admin - тоже. */
  async setRole(actorId: string, userId: string, role: AdminRole | null) {
    if (role !== null && !isAdminRole(role)) throw new BadRequestException('invalid_role');
    if (actorId === userId) throw new ForbiddenException('own_role');
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('member_not_found');
    const prev = await this.prisma.adminRoleAssignment.findUnique({ where: { userId }, select: { role: true } });
    if (prev?.role === 'super_admin' && role !== 'super_admin') await this.assertNotLastSuper();
    if (role === null) await this.prisma.adminRoleAssignment.deleteMany({ where: { userId } });
    else {
      await this.prisma.adminRoleAssignment.upsert({
        where: { userId },
        create: { userId, role, grantedById: actorId },
        update: { role, grantedById: actorId },
      });
    }
    adminRoles.set(userId, role);
    return { before: prev?.role ?? null, after: role };
  }

  private async assertNotLastSuper() {
    if ((await this.prisma.adminRoleAssignment.count({ where: { role: 'super_admin' } })) <= 1) {
      throw new ConflictException('last_super_admin');
    }
  }

  /**
   * Действия над аккаунтом сотрудника (удаление, блокировка, сброс пароля, мут) - только Super Admin:
   * иначе роль пониже могла бы захватить или отключить роль повыше.
   */
  async assertMayTouch(actor: Actor, targetId: string) {
    if ((await this.roleOf(actor)) === 'super_admin') return;
    if (adminRoles.roleOf(targetId)) throw new ForbiddenException('staff_account');
  }
}
