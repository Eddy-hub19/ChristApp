import { FlockRubiesService } from './flock.rubies.service';
import { DOODLE_SKIN_KEYS, DOODLE_SKIN_PRICE, isDoodleSkinKey } from './doodle-skins';

function fake(initial: number, owned: string[] = []) {
  const state = { rubies: initial, owned: new Set(owned), log: [] as unknown[] };
  const tx = {
    $executeRaw: async () => 1,
    $queryRaw: async () => [{ rubies: state.rubies }],
    flockProfile: { update: async ({ data }: { data: { rubies: number } }) => void (state.rubies = data.rubies) },
    rubyTransaction: { create: async ({ data }: unknown & { data: unknown }) => void state.log.push(data) },
    doodleSkinPurchase: {
      findUnique: async ({ where }: { where: { userId_skinKey: { skinKey: string } } }) => (state.owned.has(where.userId_skinKey.skinKey) ? {} : null),
      create: async ({ data }: { data: { skinKey: string } }) => void state.owned.add(data.skinKey),
    },
  };
  const prisma = { $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx) };
  return { svc: new FlockRubiesService(prisma as never), state };
}

describe('doodle skins', () => {
  it('has three keys priced at 20 rubies', () => {
    expect(DOODLE_SKIN_KEYS).toHaveLength(3);
    expect(DOODLE_SKIN_PRICE).toBe(20);
    expect(isDoodleSkinKey('royal')).toBe(true);
    expect(isDoodleSkinKey('hacker')).toBe(false);
  });

  it('buying takes exactly 20 rubies, records the purchase and the ledger entry', async () => {
    const { svc, state } = fake(50);
    const res = await svc.buyDoodleSkin('u1', 'royal');
    expect(res).toEqual({ rubies: 30, skinKey: 'royal' });
    expect(state.owned.has('royal')).toBe(true);
    expect(state.log).toHaveLength(1);
    expect(state.log[0]).toMatchObject({ delta: -20, reason: 'DOODLE_SKIN', balanceAfter: 30 });
  });

  it('rejects not enough rubies, repeat purchase and unknown keys without changing the balance', async () => {
    const poor = fake(19);
    await expect(poor.svc.buyDoodleSkin('u1', 'santa')).rejects.toMatchObject({ response: { code: 'not_enough', missing: 1 } });
    expect(poor.state.rubies).toBe(19);
    const rich = fake(100, ['galaxy']);
    await expect(rich.svc.buyDoodleSkin('u1', 'galaxy')).rejects.toMatchObject({ response: { code: 'already_owned' } });
    await expect(rich.svc.buyDoodleSkin('u1', 'nope')).rejects.toMatchObject({ response: { code: 'invalid_doodle_skin' } });
    expect(rich.state.rubies).toBe(100);
  });

  it('shows the opponent only owned skins; unowned or unknown become default; result is cached', async () => {
    const findMany = jest.fn().mockResolvedValue([{ skinKey: 'royal' }]);
    const svc = new FlockRubiesService({ doodleSkinPurchase: { findMany } } as never);
    expect(await svc.doodleSkinToShow('u1', 'royal', 1000)).toBe('royal');
    expect(await svc.doodleSkinToShow('u1', 'galaxy', 2000)).toBe('default');
    expect(await svc.doodleSkinToShow('u1', 'hack', 2000)).toBe('default');
    expect(await svc.doodleSkinToShow('u1', undefined, 2000)).toBe('default');
    expect(findMany).toHaveBeenCalledTimes(1);
    await svc.doodleSkinToShow('u1', 'royal', 70_000);
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
