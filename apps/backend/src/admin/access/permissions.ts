/** Разрешения админки: `раздел.действие`. Проверяются только на сервере (AdminGuard); интерфейс по ним лишь прячет недоступное. */
export const PERMISSIONS = [
  'panel.access',
  'dashboard.view',
  'analytics.view',
  'users.view',
  'users.moderate',
  'users.premium',
  'users.delete',
  'economy.view',
  'economy.manage',
  'roles.view',
  'roles.manage',
  'promo.view',
  'promo.manage',
  'notifications.view',
  'notifications.send',
  'content.manage',
  'chat.moderate',
  'games.view',
  'games.manage',
  'system.view',
  'system.manage',
  'audit.view',
  'settings.manage',
  'feedback.view',
  'feedback.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ADMIN_ROLES = ['super_admin', 'admin', 'moderator', 'game_master', 'support', 'developer', 'analyst', 'tester'] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

const withAccess = (...list: Permission[]): readonly Permission[] => ['panel.access', ...list];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  /** Всё, кроме назначения ролей и удаления аккаунтов. */
  admin: PERMISSIONS.filter((p) => p !== 'roles.manage' && p !== 'users.delete'),
  moderator: withAccess('dashboard.view', 'users.view', 'users.moderate', 'content.manage', 'chat.moderate'),
  game_master: withAccess('dashboard.view', 'users.view', 'economy.view', 'economy.manage', 'games.view', 'games.manage', 'promo.view', 'promo.manage'),
  support: withAccess('dashboard.view', 'users.view', 'users.moderate', 'economy.view', 'feedback.view', 'feedback.manage'),
  developer: withAccess('dashboard.view', 'system.view', 'system.manage', 'games.view', 'audit.view'),
  analyst: withAccess('dashboard.view', 'analytics.view', 'games.view', 'economy.view'),
  tester: withAccess('games.view'),
};

export const isAdminRole = (v: unknown): v is AdminRole => ADMIN_ROLES.includes(v as AdminRole);

export const roleAllows = (role: AdminRole | null, permission: Permission): boolean => Boolean(role && ROLE_PERMISSIONS[role].includes(permission));
