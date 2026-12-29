import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ADMIN_DASHBOARD_USERNAMES, isAdminDashboardUsername } from 'src/config/admin-dashboard';
import { PrismaService } from 'src/prisma/prisma.service';
import { isAdminRole, ROLE_PERMISSIONS, type AdminRole } from './permissions';

export type Actor = { id?: string; username?: string };

const CACHE_MS = 30_000;

/**
 * Роль пользователя в админке. Super Admin из конфига (ADMIN_DASHBOARD_USERNAMES) не хранится в БД и не снимается
 * из интерфейса - так нельзя остаться без администратора. Остальные роли - строка AdminRoleAssignment.
 */
@Injectable()
export class AdminAccessService {
  private readonly cache = new Map<string, { role: AdminRole | null; until: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async roleOf(actor: Actor | undefined): Promise<AdminRole | null> {
    if (!actor?.id) return null;
    if (isAdminDashboardUsername(actor.username)) return 'super_admin';
    const hit = this.cache.get(actor.id);
    if (hit && hit.until > Date.now()) return hit.role;
    const row = await this.prisma.adminRoleAssignment.findUnique({ where: { userId: actor.id }, select: { role: true } });
    const role = isAdminRole(row?.role) ? row.role : null;
    if (this.cache.size > 1000) this.cache.clear();
    this.cache.set(actor.id, { role, until: Date.now() + CACHE_MS });
    return role;
  }

  async me(actor: Actor | undefined) {
    const role = await this.roleOf(actor);
    return { role, permissions: role ? ROLE_PERMISSIONS[role] : [] };
  }

  /** Все сотрудники: заданные конфигом и назначенные в БД. */
  async staff() {
    const [rows, fromConfig] = await Promise.all([
      this.prisma.adminRoleAssignment.findMany({
        orderBy: { updatedAt: 'desc' },
        include: { user: { select: { id: true, username: true, nickname: true, avatarUrl: true } } },
      }),
      this.prisma.user.findMany({
        where: { username: { in: [...ADMIN_DASHBOARD_USERNAMES] } },
        select: { id: true, username: true, nickname: true, avatarUrl: true },
      }),
    ]);
    const locked = new Set(fromConfig.map((u) => u.id));
    return [
      ...fromConfig.map((user) => ({ user, role: 'super_admin' as AdminRole, locked: true, updatedAt: null as Date | null })),
      ...rows.filter((r) => !locked.has(r.userId) && isAdminRole(r.role)).map((r) => ({ user: r.user, role: r.role as AdminRole, locked: false, updatedAt: r.updatedAt })),
    ];
  }

  /** Назначить (role) или снять (null) роль. Свою и заданную конфигом изменить нельзя. */
  async setRole(actorId: string, userId: string, role: AdminRole | null) {
    if (role !== null && !isAdminRole(role)) throw new BadRequestException('invalid_role');
    if (actorId === userId) throw new ForbiddenException('own_role');
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
    if (!user) throw new NotFoundException('member_not_found');
    if (isAdminDashboardUsername(user.username)) throw new ForbiddenException('role_locked');
    const prev = await this.prisma.adminRoleAssignment.findUnique({ where: { userId }, select: { role: true } });
    if (role === null) await this.prisma.adminRoleAssignment.deleteMany({ where: { userId } });
    else {
      await this.prisma.adminRoleAssignment.upsert({
        where: { userId },
        create: { userId, role, grantedById: actorId },
        update: { role, grantedById: actorId },
      });
    }
    this.cache.delete(userId);
    return { before: prev?.role ?? null, after: role };
  }

  /**
   * Действия над аккаунтом сотрудника (удаление, сброс пароля, мут) - только Super Admin:
   * иначе роль пониже могла бы захватить или отключить роль повыше.
   */
  async assertMayTouch(actor: Actor, targetId: string) {
    const actorRole = await this.roleOf(actor);
    if (actorRole === 'super_admin') return;
    const target = await this.prisma.user.findUnique({ where: { id: targetId }, select: { username: true } });
    if (target && (await this.roleOf({ id: targetId, username: target.username }))) throw new ForbiddenException('staff_account');
  }
}
