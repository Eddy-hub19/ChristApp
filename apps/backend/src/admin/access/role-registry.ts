import { roleAllows, type AdminRole, type Permission } from './permissions';

/**
 * Роли сотрудников в памяти процесса: чтобы проверять право синхронно там, где идёт игра и чат.
 * Заполняет AdminAccessService из БД (при старте, после изменения роли и по расписанию). Ключ - неизменяемый userId.
 */
class RoleRegistry {
  private roles = new Map<string, AdminRole>();

  replace(entries: Iterable<readonly [string, AdminRole]>) {
    this.roles = new Map(entries);
  }

  set(userId: string, role: AdminRole | null) {
    if (role) this.roles.set(userId, role);
    else this.roles.delete(userId);
  }

  /** Все сотрудники (id). */
  staff(): string[] {
    return [...this.roles.keys()];
  }

  roleOf(userId: string | undefined | null): AdminRole | null {
    return (userId && this.roles.get(userId)) || null;
  }
}

export const adminRoles = new RoleRegistry();

export const adminCan = (userId: string | undefined | null, permission: Permission): boolean => roleAllows(adminRoles.roleOf(userId), permission);

export const isSuperAdmin = (userId: string | undefined | null): boolean => adminRoles.roleOf(userId) === 'super_admin';
