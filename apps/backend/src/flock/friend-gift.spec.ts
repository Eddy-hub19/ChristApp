import { FlockRubiesService } from './flock.rubies.service';

/** Фейковая БД: баланс по userId, журнал, число подарков отправителя сегодня. */
function fake(
  balances: Record<string, number>,
  giftsToday: string[] = [],
  userExists = true,
) {
  const state = {
    balances: { ...balances },
    log: [] as Record<string, unknown>[],
    locked: [] as string[],
    current: '',
  };
  const tx = {
    $executeRaw: async (_s: unknown, id: string) => void (state.current = id),
    $queryRaw: async (_s: unknown, id: string) => {
      state.locked.push(id);
      return [{ rubies: state.balances[id] ?? 0 }];
    },
    user: { findUnique: async () => (userExists ? { id: 'x' } : null) },
    flockProfile: {
      update: async ({
        where,
        data,
      }: {
        where: { userId: string };
        data: { rubies: number };
      }) => void (state.balances[where.userId] = data.rubies),
    },
    rubyTransaction: {
      create: async ({ data }: { data: Record<string, unknown> }) =>
        void state.log.push(data),
      findMany: async () =>
        giftsToday.map((to) => ({ note: `gift-to:${to}` })),
    },
  };
  const prisma = {
    $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx),
    ...tx,
  };
  return { svc: new FlockRubiesService(prisma as never), state };
}

describe('friend ruby gift', () => {
  it('moves exactly one ruby and writes two ledger rows', async () => {
    const { svc, state } = fake({ a: 5, b: 2 });
    const res = await svc.giftRuby('a', 'b', true);
    expect(res).toEqual({ rubies: 4, giftedToday: true });
    expect(state.balances).toEqual({ a: 4, b: 3 });
    expect(state.log).toHaveLength(2);
    expect(state.log[0]).toMatchObject({
      userId: 'a',
      delta: -1,
      reason: 'FRIEND_GIFT_SENT',
    });
    expect(state.log[1]).toMatchObject({
      userId: 'b',
      delta: 1,
      reason: 'FRIEND_GIFT_RECEIVED',
      actorId: 'a',
    });
  });

  it('locks both profiles in id order regardless of direction', async () => {
    const one = fake({ a: 5, b: 5 });
    await one.svc.giftRuby('a', 'b', true);
    const two = fake({ a: 5, b: 5 });
    await two.svc.giftRuby('b', 'a', true);
    expect(one.state.locked).toEqual(['a', 'b']);
    expect(two.state.locked).toEqual(['a', 'b']);
  });

  it('rejects self gifts, non-friends, an empty wallet and a second gift today', async () => {
    await expect(
      fake({ a: 5 }).svc.giftRuby('a', 'a', true),
    ).rejects.toMatchObject({ response: { code: 'gift_self' } });
    await expect(
      fake({ a: 5 }).svc.giftRuby('a', 'b', false),
    ).rejects.toMatchObject({ response: { code: 'not_friends' } });
    const poor = fake({ a: 0, b: 1 });
    await expect(poor.svc.giftRuby('a', 'b', true)).rejects.toMatchObject({
      response: { code: 'not_enough' },
    });
    expect(poor.state.log).toHaveLength(0);
    const again = fake({ a: 5, b: 1 }, ['b']);
    await expect(again.svc.giftRuby('a', 'b', true)).rejects.toMatchObject({
      response: { code: 'gift_limit' },
    });
    expect(again.state.balances).toEqual({ a: 5, b: 1 });
    await expect(
      fake({ a: 5 }, [], false).svc.giftRuby('a', 'zz', true),
    ).rejects.toMatchObject({ response: { code: 'user_not_found' } });
  });

  it('wallet reports whether a gift was already sent today', async () => {
    const { svc } = fake({ a: 3 }, ['b', 'c']);
    // getWallet читает профиль напрямую через prisma
    (
      svc as unknown as { prisma: Record<string, unknown> }
    ).prisma.flockProfile = {
      findUnique: async () => ({ rubies: 3, emeralds: 1 }),
    };
    expect(await svc.getWallet('a')).toEqual({
      rubies: 3,
      emeralds: 1,
      giftedToday: true,
      giftedTo: ['b', 'c'],
    });
  });

  it('allows a gift to another friend the same day, blocks a repeat to the same one', async () => {
    const other = fake({ a: 5, c: 0 }, ['b']);
    await expect(other.svc.giftRuby('a', 'c', true)).resolves.toMatchObject({
      rubies: 4,
    });
    expect(other.state.balances).toEqual({ a: 4, c: 1 });
  });
});
