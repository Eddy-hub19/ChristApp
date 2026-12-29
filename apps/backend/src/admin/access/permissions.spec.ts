import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { BethlehemAdminController } from 'src/bethlehem/bethlehem.admin.controller';
import { LopukhinParserController } from 'src/parser/lopukhin/lopukhin-parser.controller';
import { RadioController } from 'src/radio/radio.controller';
import { AdminController } from '../admin.controller';
import { AdminGuard } from '../admin.guard';
import { AdminHubController } from '../admin-hub.controller';
import { AdminKingdomBugsController } from '../admin-kingdom-bugs.controller';
import { AdminKingdomEconomyController } from '../admin-kingdom-economy.controller';
import { AdminKingdomTestersController } from '../admin-kingdom-testers.controller';
import { AdminAccessService } from './admin-access.service';
import { ADMIN_ROLES, PERMISSIONS, ROLE_PERMISSIONS, type AdminRole } from './permissions';
import { PERMISSION_KEY } from './require-permission.decorator';

const WHOLE = [AdminController, AdminHubController, AdminKingdomBugsController, AdminKingdomEconomyController, AdminKingdomTestersController, BethlehemAdminController, LopukhinParserController];

function handlers(c: { prototype: object }) {
  return Object.getOwnPropertyNames(c.prototype)
    .map((name) => ({ name, fn: (c.prototype as Record<string, unknown>)[name] }))
    .filter((h): h is { name: string; fn: () => void } => typeof h.fn === 'function' && Reflect.getMetadata(METHOD_METADATA, h.fn) !== undefined);
}

describe('разрешения эндпоинтов', () => {
  it('у каждого админского эндпоинта названо разрешение', () => {
    const reflector = new Reflector();
    const missing: string[] = [];
    for (const c of WHOLE) {
      for (const h of handlers(c)) if (!reflector.getAllAndOverride(PERMISSION_KEY, [h.fn, c])) missing.push(`${c.name}.${h.name}`);
    }
    for (const h of handlers(RadioController)) {
      const guards = (Reflect.getMetadata(GUARDS_METADATA, h.fn) ?? []) as unknown[];
      if (guards.includes(AdminGuard) && !Reflect.getMetadata(PERMISSION_KEY, h.fn)) missing.push(`RadioController.${h.name}`);
    }
    expect(missing).toEqual([]);
  });

  it('роли: всё - только Super Admin; роли и удаление аккаунтов не выдаются ниже', () => {
    expect(ROLE_PERMISSIONS.super_admin).toEqual(PERMISSIONS);
    for (const role of ADMIN_ROLES.filter((r) => r !== 'super_admin')) {
      expect(ROLE_PERMISSIONS[role]).toContain('panel.access');
      expect(ROLE_PERMISSIONS[role]).not.toContain('roles.manage');
      expect(ROLE_PERMISSIONS[role]).not.toContain('users.delete');
    }
  });
});

function context(method: string, user: object, handler: () => void, cls: object) {
  return { getHandler: () => handler, getClass: () => cls, switchToHttp: () => ({ getRequest: () => ({ method, user }) }) } as never;
}

describe('AdminGuard по ролям', () => {
  const roles: Record<string, AdminRole> = { an: 'analyst', sup: 'support' };
  const prisma = {
    adminRoleAssignment: { findUnique: async ({ where }: { where: { userId: string } }) => (roles[where.userId] ? { role: roles[where.userId] } : null) },
    user: { findUnique: async ({ where }: { where: { id: string } }) => ({ username: where.id === 'boss' ? 'neskai' : where.id }) },
  };
  const access = new AdminAccessService(prisma as never);
  const guard = new AdminGuard(new Reflector(), access);
  const route = (name: string) => (AdminController.prototype as unknown as Record<string, () => void>)[name];
  const can = (user: object, name: string, method = 'GET') => guard.canActivate(context(method, user, route(name), AdminController));

  it('обычный пользователь не проходит', async () => {
    await expect(can({ id: 'x', username: 'x' }, 'overview')).rejects.toThrow(ForbiddenException);
  });

  it('аналитик видит статистику, но не начисляет рубины', async () => {
    await expect(can({ id: 'an', username: 'an' }, 'getStats')).resolves.toBe(true);
    await expect(can({ id: 'an', username: 'an' }, 'adjustRubies', 'POST')).rejects.toThrow(ForbiddenException);
  });

  it('эндпоинт без пометки доступен только Super Admin', async () => {
    const bare = () => undefined;
    await expect(guard.canActivate(context('GET', { id: 'sup', username: 'sup' }, bare, class {}))).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(context('GET', { id: 'boss', username: 'neskai' }, bare, class {}))).resolves.toBe(true);
  });

  it('поддержка не может действовать над аккаунтом сотрудника', async () => {
    const support = { id: 'sup', username: 'sup' };
    await expect(access.assertMayTouch(support, 'boss')).rejects.toThrow('staff_account');
    await expect(access.assertMayTouch(support, 'an')).rejects.toThrow('staff_account');
    await expect(access.assertMayTouch(support, 'someone')).resolves.toBeUndefined();
  });

  it('свою роль и роль из конфига изменить нельзя', async () => {
    await expect(access.setRole('sup', 'sup', 'admin')).rejects.toThrow('own_role');
    await expect(access.setRole('sup', 'boss', null)).rejects.toThrow('role_locked');
  });
});
