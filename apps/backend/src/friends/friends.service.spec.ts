import { ConflictException, NotFoundException } from '@nestjs/common';
import { FriendsService, MAX_OUTGOING_REQUESTS } from './friends.service';

type Row = { requesterId: string; addresseeId: string; accepted: boolean };

/** Мини-фейк таблицы Friendship: ровно те вызовы prisma, что использует сервис. */
function makePrisma(rows: Row[], users: string[]) {
  const match = (r: Row, w: any): boolean => {
    if (w.OR && !w.OR.some((c: any) => match(r, c))) return false;
    return (
      (w.requesterId === undefined || w.requesterId === r.requesterId) &&
      (w.addresseeId === undefined || w.addresseeId === r.addresseeId) &&
      (w.accepted === undefined || w.accepted === r.accepted)
    );
  };
  return {
    user: {
      findUnique: jest.fn(async ({ where }: any) =>
        users.includes(where.id) ? { id: where.id, isActive: true } : null,
      ),
    },
    friendship: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => match(r, where))),
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => match(r, where)) ?? null),
      count: jest.fn(async ({ where }: any) => rows.filter((r) => match(r, where)).length),
      create: jest.fn(async ({ data }: any) => {
        rows.push({ ...data, accepted: false });
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const hit = rows.filter((r) => match(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
      deleteMany: jest.fn(async ({ where }: any) => {
        const keep = rows.filter((r) => !match(r, where));
        const count = rows.length - keep.length;
        rows.splice(0, rows.length, ...keep);
        return { count };
      }),
    },
  };
}

describe('FriendsService', () => {
  let rows: Row[];
  let service: FriendsService;

  beforeEach(() => {
    rows = [];
    service = new FriendsService(makePrisma(rows, ['a', 'b', 'c']) as never);
  });

  it('request -> accept makes both sides friends and the cache sees it', async () => {
    expect(await service.request('a', 'b')).toBe('outgoing');
    expect(await service.relation('b', 'a')).toBe('incoming');
    expect((await service.friendIds('a')).has('b')).toBe(false);

    expect(await service.accept('b', 'a')).toBe('friends');
    expect((await service.friendIds('a')).has('b')).toBe(true);
    expect((await service.friendIds('b')).has('a')).toBe(true);
    expect(service.peekFriendIds('a')?.has('b')).toBe(true);
  });

  it('a counter request turns into friendship instead of a duplicate', async () => {
    await service.request('a', 'b');
    expect(await service.request('b', 'a')).toBe('friends');
    expect(rows).toHaveLength(1);
  });

  it('remove cancels, declines and unfriends; notifies both users', async () => {
    const seen: string[][] = [];
    service.onChange((ids) => seen.push(ids));
    await service.request('a', 'b');
    await service.accept('b', 'a');
    expect(await service.remove('a', 'b')).toBe('none');
    expect(await service.relation('a', 'b')).toBe('none');
    expect((await service.friendIds('b')).size).toBe(0);
    expect(seen).toEqual([
      ['a', 'b'],
      ['b', 'a'],
      ['a', 'b'],
    ]);
  });

  it('rejects self, unknown users and accepting a missing request', async () => {
    await expect(service.request('a', 'a')).rejects.toThrow();
    await expect(service.request('a', 'zzz')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.accept('a', 'b')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('limits outgoing requests', async () => {
    for (let i = 0; i < MAX_OUTGOING_REQUESTS; i++) rows.push({ requesterId: 'a', addresseeId: `x${i}`, accepted: false });
    await expect(service.request('a', 'b')).rejects.toBeInstanceOf(ConflictException);
  });

  it('list splits friends, incoming and outgoing', async () => {
    const user = (id: string) => ({ id, username: id, nickname: null, avatarUrl: null, bubbleStyle: 'default', lastSeenAt: null });
    const prisma = makePrisma(rows, []);
    prisma.friendship.findMany = jest.fn(async () => [
      { requesterId: 'a', accepted: true, requester: user('a'), addressee: user('b') },
      { requesterId: 'a', accepted: false, requester: user('a'), addressee: user('c') },
      { requesterId: 'd', accepted: false, requester: user('d'), addressee: user('a') },
    ]) as never;
    const res = await new FriendsService(prisma as never).list('a');
    expect(res.friends.map((u) => u.id)).toEqual(['b']);
    expect(res.outgoing.map((u) => u.id)).toEqual(['c']);
    expect(res.incoming.map((u) => u.id)).toEqual(['d']);
    expect('lastSeenAt' in res.incoming[0]).toBe(false);
  });
});
