import { FlockRubiesService } from 'src/flock/flock.rubies.service';

/**
 * Логика разовой награды за главу на фейковой «БД» (в памяти): повтор и вторая комната не платят снова.
 * Блокировку профиля (FOR UPDATE) и реальный PK это не проверяет - для этого нужен Postgres (как в flock.rubies.service.spec.ts).
 */
function fakePrisma() {
  const rewards = new Map<string, { amount: number }>();
  const state = { rubies: 0, journal: [] as { delta: number; reason: string; note?: string }[] };
  const tx = {
    $executeRaw: async () => 1,
    $queryRaw: async () => [{ rubies: state.rubies }],
    flockProfile: { update: async ({ data }: { data: { rubies: number } }) => void (state.rubies = data.rubies) },
    rubyTransaction: { create: async ({ data }: { data: { delta: number; reason: string; note?: string } }) => void state.journal.push(data) },
    kingdomReward: {
      findUnique: async ({ where }: { where: { userId_key: { userId: string; key: string } } }) => rewards.get(`${where.userId_key.userId}:${where.userId_key.key}`) ?? null,
      create: async ({ data }: { data: { userId: string; key: string; amount: number } }) => {
        const k = `${data.userId}:${data.key}`;
        if (rewards.has(k)) throw new Error('unique violation');
        rewards.set(k, { amount: data.amount });
      },
    },
  };
  return { prisma: { $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) }, state };
}

describe('awardKingdomChapter', () => {
  it('платит один раз на (игрок, глава), повтор и «новая комната» - нет', async () => {
    const { prisma, state } = fakePrisma();
    const svc = new FlockRubiesService(prisma as never);
    const a = await svc.awardKingdomChapter('u1', 1, 5);
    expect(a).toMatchObject({ rubies: 5, balance: 5, duplicate: false });
    const b = await svc.awardKingdomChapter('u1', 1, 5);
    expect(b).toMatchObject({ rubies: 0, duplicate: true });
    expect(state.journal).toEqual([{ delta: 5, balanceAfter: 5, reason: 'KINGDOM_CHAPTER', note: 'chapter:1', userId: 'u1' }]);
    // другая глава и другой игрок - отдельные награды
    expect((await svc.awardKingdomChapter('u1', 2, 8)).rubies).toBe(8);
    expect((await svc.awardKingdomChapter('u2', 1, 5)).rubies).toBe(5);
    expect(state.journal).toHaveLength(3);
  });

  it('нулевая награда ничего не пишет', async () => {
    const { prisma, state } = fakePrisma();
    const svc = new FlockRubiesService(prisma as never);
    expect((await svc.awardKingdomChapter('u1', 9, 0)).duplicate).toBe(true);
    expect(state.journal).toHaveLength(0);
  });
});
