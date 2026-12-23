import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { UsersService } from './users.service';
import { FriendsService } from 'src/friends/friends.service';

describe('UsersService', () => {
  let service: UsersService;
  let module: TestingModule;
  let prisma: {
    user: {
      findFirst: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
    };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ username: 'viewer' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };

    module = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: FriendsService,
          useValue: {
            friendIds: jest
              .fn()
              .mockResolvedValue(new Set(['a', 'b', 'c', 'd'])),
            areFriends: jest.fn().mockResolvedValue(false),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAllUsers lastSeenAt', () => {
    const d = (iso: string) => new Date(iso);

    it('restores a missing lastSeenAt from the latest message or login, keeps the freshest value', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 'a', lastSeenAt: null },
        { id: 'b', lastSeenAt: d('2026-01-05T00:00:00Z') },
        { id: 'c', lastSeenAt: d('2026-01-01T00:00:00Z') },
        { id: 'd', lastSeenAt: null },
      ]);
      // SQL берёт GREATEST(последнее сообщение, последний вход) по каждому видимому пользователю
      prisma.$queryRaw.mockResolvedValue([
        { id: 'a', last: d('2026-01-04T00:00:00Z') },
        { id: 'b', last: d('2026-01-02T00:00:00Z') },
        { id: 'c', last: d('2026-01-03T00:00:00Z') },
        { id: 'd', last: null },
      ]);

      const result = await service.getAllUsers('viewer');
      const byId = Object.fromEntries(result.map((u) => [u.id, u.lastSeenAt]));

      expect(byId.a).toEqual(d('2026-01-04T00:00:00Z'));
      expect(byId.b).toEqual(d('2026-01-05T00:00:00Z'));
      expect(byId.c).toEqual(d('2026-01-03T00:00:00Z'));
      expect(byId.d).toBeNull();
    });

    it('hides lastSeenAt from people who are not friends', async () => {
      const friends = module.get(FriendsService);
      (friends.friendIds as jest.Mock).mockResolvedValue(new Set(['a']));
      prisma.user.findMany.mockResolvedValue([
        { id: 'a', lastSeenAt: d('2026-01-05T00:00:00Z') },
        { id: 'b', lastSeenAt: d('2026-01-05T00:00:00Z') },
        { id: 'viewer', lastSeenAt: d('2026-01-05T00:00:00Z') },
      ]);
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getAllUsers('viewer');
      const byId = Object.fromEntries(result.map((u) => [u.id, u.lastSeenAt]));

      expect(byId.a).toEqual(d('2026-01-05T00:00:00Z'));
      expect(byId.b).toBeNull();
      expect(byId.viewer).toEqual(d('2026-01-05T00:00:00Z'));
    });

    it('считает активность только для видимых (сам + друзья), а не для всей таблицы', async () => {
      const friends = module.get(FriendsService);
      (friends.friendIds as jest.Mock).mockResolvedValue(new Set(['a']));
      prisma.user.findMany.mockResolvedValue([
        { id: 'a', lastSeenAt: null },
        { id: 'b', lastSeenAt: null },
        { id: 'viewer', lastSeenAt: null },
      ]);
      await service.getAllUsers('viewer');
      const ids = prisma.$queryRaw.mock.calls[0].slice(1)[0] as string[];
      expect([...ids].sort()).toEqual(['a', 'viewer']);
    });

    it('параллельные запросы одного зрителя делят одно построение каталога (single-flight)', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'a', lastSeenAt: null }]);
      await Promise.all([service.getAllUsers('v1'), service.getAllUsers('v1'), service.getAllUsers('v1')]);
      expect(prisma.user.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('searchUsers (серверная пагинация и поиск)', () => {
    const d = (iso: string) => new Date(iso);
    it('отдаёт страницу, курсор и ищет по нику/логину без учёта регистра', async () => {
      const rows = ['u1', 'u2', 'u3'].map((id) => ({ id, lastSeenAt: d('2026-01-05T00:00:00Z') }));
      prisma.user.findMany.mockResolvedValue(rows);
      const page = await service.searchUsers('viewer', { q: ' Ann ', limit: 2 });
      expect(page.items.map((u) => u.id)).toEqual(['u1', 'u2']);
      expect(page.nextCursor).toBe('u2');
      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.take).toBe(3);
      expect(args.where.OR[0]).toEqual({ username: { contains: 'Ann', mode: 'insensitive' } });
      // не друзья: lastSeenAt скрыт, как и в полном списке
      expect(page.items.every((u) => u.lastSeenAt === null)).toBe(true);
    });

    it('последняя страница без курсора; limit ограничен 200; cursor передаётся в Prisma', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'x', lastSeenAt: null }]);
      const page = await service.searchUsers('viewer', { limit: 99999, cursor: 'u2' });
      expect(page.nextCursor).toBeNull();
      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.take).toBe(201);
      expect(args.cursor).toEqual({ id: 'u2' });
      expect(args.skip).toBe(1);
    });

    it('первая страница отдаёт total, следующие — нет; тестовые аккаунты исключены', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'x', lastSeenAt: null }]);
      prisma.user.count.mockResolvedValue(42);
      const first = await service.searchUsers('viewer', {});
      expect(first.total).toBe(42);
      const where = prisma.user.findMany.mock.calls[0][0].where;
      expect(where.NOT.map((c: { username: { startsWith: string } }) => c.username.startsWith)).toEqual([
        'autotest', 'autoui', 'autoreopen', 'test',
      ]);
      prisma.user.count.mockClear();
      const next = await service.searchUsers('viewer', { cursor: 'x' });
      expect('total' in next).toBe(false);
      expect(prisma.user.count).not.toHaveBeenCalled();
    });

    it('ids: пакетный поиск без пагинации, максимум 100 id, без total', async () => {
      prisma.user.findMany.mockClear();
      prisma.user.findMany.mockResolvedValue([{ id: 'a', lastSeenAt: null }, { id: 'b', lastSeenAt: null }]);
      const ids = Array.from({ length: 150 }, (_, i) => `id${i}`);
      const res = await service.searchUsers('viewer', { ids, limit: 1 });
      const args = prisma.user.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ id: { in: ids.slice(0, 100) } });
      expect(args.take).toBeUndefined();
      expect(res.items).toHaveLength(2);
      expect(res.nextCursor).toBeNull();
      expect('total' in res).toBe(false);
    });
  });

  describe('updateProfile @username', () => {
    it('throws ConflictException when normalized username belongs to another user', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });

      await expect(
        service.updateProfile('me', { username: 'Busy_Handle' }),
      ).rejects.toThrow(ConflictException);

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('updates profile when username is not taken by others', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue({
        id: 'me',
        username: 'free_handle',
        email: 'a@b.c',
        nickname: 'n',
        createdAt: new Date(),
        isActive: true,
        avatarUrl: null,
        themeForegroundHex: null,
        themeBackgroundHex: null,
        themeFontKey: null,
      });

      await service.updateProfile('me', { username: 'Free_Handle' });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'me' },
          data: expect.objectContaining({ username: 'free_handle' }),
        }),
      );
    });

    it('throws ConflictException on P2002 from DB (гонка двух запросов)', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      const dup = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint',
        {
          code: 'P2002',
          clientVersion: '0',
          meta: { modelName: 'User', target: ['username'] },
        },
      );
      prisma.user.update.mockRejectedValue(dup);

      await expect(
        service.updateProfile('me', { username: 'same_time' }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
