import { ForbiddenException } from '@nestjs/common';
import { restrictions } from 'src/restrictions/restriction-registry';
import { restrictionMiddleware } from 'src/restrictions/restriction-io.adapter';
import { adminRoles } from './access/role-registry';
import { RestrictionsService } from './restrictions.service';

describe('ограничения аккаунтов', () => {
  beforeEach(() => {
    restrictions.replace([]);
    adminRoles.replace([['boss', 'super_admin'], ['mod', 'moderator']]);
  });

  const service = () => {
    const rows: Array<{ userId: string; kind: string; until: Date | null }> = [];
    const prisma = {
      user: { findUnique: jest.fn(async () => ({ id: 'u1' })) },
      userRestriction: {
        findMany: jest.fn(async () => rows),
        updateMany: jest.fn(async () => ({ count: 0 })),
        create: jest.fn(async ({ data }) => rows.push(data)),
      },
      $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    const socket = { data: { user: { id: 'u1' } }, disconnect: jest.fn() };
    const chat = { server: { _nsps: new Map([['/', { name: '/', sockets: new Map([['s', socket]]) }]]) } };
    const access = { assertMayTouch: jest.fn(async () => undefined) };
    return { svc: new RestrictionsService(prisma as never, access as never, chat as never), socket, prisma };
  };

  it('блокировка действует сразу и разрывает открытые соединения', async () => {
    const { svc, socket } = service();
    await svc.add({ id: 'mod' }, 'u1', { kind: 'ban', hours: 1, reason: 'спам' });
    expect(restrictions.has('u1', 'ban')).toBe(true);
    expect(restrictions.has('u1', 'ban', Date.now() + 2 * 3_600_000)).toBe(false);
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('Super Admin и себя ограничить нельзя', async () => {
    const { svc, prisma } = service();
    await expect(svc.add({ id: 'mod' }, 'boss', { kind: 'ban', reason: 'abc' })).rejects.toThrow(ForbiddenException);
    await expect(svc.add({ id: 'mod' }, 'mod', { kind: 'ban', reason: 'abc' })).rejects.toThrow(ForbiddenException);
    expect(prisma.userRestriction.create).not.toHaveBeenCalled();
  });

  it('без причины и с неверным сроком не накладывается', async () => {
    const { svc } = service();
    await expect(svc.add({ id: 'mod' }, 'u1', { kind: 'ban', reason: '' })).rejects.toThrow('reason_required');
    await expect(svc.add({ id: 'mod' }, 'u1', { kind: 'ban', hours: -1, reason: 'abc' })).rejects.toThrow('invalid_hours');
    await expect(svc.add({ id: 'mod' }, 'u1', { kind: 'root', reason: 'abc' })).rejects.toThrow('invalid_kind');
  });

  it('подключение сокета: бан закрывает всё, «игры» - только игровые пространства', () => {
    const jwt = { verify: () => ({ sub: 'u1' }) } as never;
    const connect = (ns: string) => {
      const next = jest.fn();
      restrictionMiddleware(jwt, ns)({ handshake: { auth: { token: 't' }, headers: {} } } as never, next);
      return (next.mock.calls[0][0] as Error | undefined)?.message;
    };
    restrictions.replace([{ userId: 'u1', kind: 'games', until: null }]);
    expect([connect('/'), connect('/flock'), connect('/kingdom')]).toEqual([undefined, 'games_restricted', 'games_restricted']);
    restrictions.replace([{ userId: 'u1', kind: 'ban', until: null }]);
    expect(connect('/radio')).toBe('account_blocked');
  });
});
