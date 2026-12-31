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
import { AdminFeedbackController } from '../admin-feedback.controller';
import { AdminNewYearController } from '../admin-new-year.controller';
import { AdminAccessService } from './admin-access.service';
import { adminRoles } from './role-registry';
import { ADMIN_ROLES, PERMISSIONS, ROLE_PERMISSIONS } from './permissions';
import { PERMISSION_KEY } from './require-permission.decorator';

const WHOLE = [AdminController, AdminHubController, AdminKingdomBugsController, AdminKingdomEconomyController, AdminKingdomTestersController, BethlehemAdminController, LopukhinParserController, AdminFeedbackController, AdminNewYearController];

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
  const create = jest.fn(async () => ({}));
  const prisma = {
    adminAuditLog: { create },
    user: { findUnique: async () => ({ id: 'x' }) },
    adminRoleAssignment: { findUnique: async ({ where }: { where: { userId: string } }) => (where.userId === 'boss' ? { role: 'super_admin' } : null), count: async () => 1 },
  };
  const access = new AdminAccessService(prisma as never);
  const guard = new AdminGuard(new Reflector(), access);
  const route = (name: string) => (AdminController.prototype as unknown as Record<string, () => void>)[name];
  const can = (user: object, name: string, method = 'GET') => guard.canActivate(context(method, user, route(name), AdminController));
  const support = { id: 'sup', username: 'sup' };

  beforeAll(() => adminRoles.replace([['an', 'analyst'], ['sup', 'support'], ['boss', 'super_admin']]));
  afterAll(() => adminRoles.replace([]));

  it('обычный пользователь не проходит, даже с бывшим админским логином', async () => {
    await expect(can({ id: 'x', username: 'neskai' }, 'overview')).rejects.toThrow(ForbiddenException);
  });

  it('права идут за userId: смена логина их не отнимает', async () => {
    await expect(can({ id: 'boss', username: 'renamed' }, 'overview')).resolves.toBe(true);
  });

  it('аналитик видит статистику, но не начисляет рубины', async () => {
    await expect(can({ id: 'an', username: 'an' }, 'getStats')).resolves.toBe(true);
    await expect(can({ id: 'an', username: 'an' }, 'adjustRubies', 'POST')).rejects.toThrow(ForbiddenException);
  });

  it('эндпоинт без пометки доступен только Super Admin', async () => {
    const bare = () => undefined;
    await expect(guard.canActivate(context('GET', support, bare, class {}))).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(context('GET', { id: 'boss' }, bare, class {}))).resolves.toBe(true);
  });

  it('повторные отказы не раздувают журнал', async () => {
    create.mockClear();
    for (let i = 0; i < 20; i++) await can({ id: 'spam' }, 'overview').catch(() => undefined);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('поддержка не может действовать над аккаунтом сотрудника', async () => {
    await expect(access.assertMayTouch(support, 'boss')).rejects.toThrow('staff_account');
    await expect(access.assertMayTouch(support, 'an')).rejects.toThrow('staff_account');
    await expect(access.assertMayTouch(support, 'someone')).resolves.toBeUndefined();
  });

  it('свою роль изменить нельзя, последнего Super Admin - не понизить', async () => {
    await expect(access.setRole('sup', 'sup', 'admin')).rejects.toThrow('own_role');
    await expect(access.setRole('sup', 'boss', null)).rejects.toThrow('last_super_admin');
  });
});
