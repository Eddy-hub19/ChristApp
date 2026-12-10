import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { ONBOARDING_CONFIG } from './onboarding.config';
import { onboardingFlags, planAction, type OnboardingRow } from './onboarding.logic';
import { OnboardingService } from './onboarding.service';

const NOW = new Date('2026-12-11T10:00:00Z');
const base = (over: Partial<OnboardingRow> = {}): OnboardingRow => ({
  kind: 'new',
  welcomeDoneAt: null,
  skippedAt: null,
  tourStep: 0,
  tourDoneAt: null,
  hintsSeen: [],
  version: 0,
  rewardClaimedAt: null,
  legacyOfferAt: null,
  ...over,
});
const apply = (row: OnboardingRow, patch: ReturnType<typeof planAction>): OnboardingRow => ({ ...row, ...(patch ?? {}) });

describe('onboarding flags', () => {
  it('a new user gets the welcome card once, then the tour', () => {
    expect(onboardingFlags(base())).toMatchObject({ showWelcome: true, showTour: false, hintsEnabled: false });
    const afterWelcome = apply(base(), planAction(base(), { type: 'welcome_done' }, NOW));
    expect(onboardingFlags(afterWelcome)).toMatchObject({ showWelcome: false, showTour: true });
    // повторное «welcome_done» ничего не меняет и плашка не возвращается
    expect(planAction(afterWelcome, { type: 'welcome_done' }, NOW)).toEqual({});
  });

  it('existing users are not forced into the welcome card or the tour, only a soft offer once', () => {
    const legacy = base({ kind: 'legacy' });
    expect(onboardingFlags(legacy)).toMatchObject({ showWelcome: false, showTour: false, showLegacyOffer: true, hintsEnabled: true });
    const shown = apply(legacy, planAction(legacy, { type: 'legacy_offer_shown' }, NOW));
    expect(onboardingFlags(shown).showLegacyOffer).toBe(false);
  });

  it('skip is remembered: no welcome, no tour, no hints, no offer', () => {
    const skipped = apply(base(), planAction(base(), { type: 'skip' }, NOW));
    expect(skipped.skippedAt).not.toBeNull();
    expect(onboardingFlags(skipped)).toMatchObject({ showWelcome: false, showTour: false, hintsEnabled: false, rewardAvailable: false });
    const legacySkipped = apply(base({ kind: 'legacy' }), planAction(base({ kind: 'legacy' }), { type: 'skip' }, NOW));
    expect(onboardingFlags(legacySkipped)).toMatchObject({ showLegacyOffer: false, hintsEnabled: false });
  });
});

describe('onboarding progress', () => {
  it('tour progress only grows and is validated', () => {
    let row = base({ welcomeDoneAt: NOW });
    row = apply(row, planAction(row, { type: 'tour_step', step: 3 }, NOW));
    expect(row.tourStep).toBe(3);
    expect(planAction(row, { type: 'tour_step', step: 1 }, NOW)).toEqual({});
    expect(planAction(row, { type: 'tour_step', step: -1 }, NOW)).toBeNull();
    expect(planAction(row, { type: 'tour_step', step: ONBOARDING_CONFIG.tourSteps + 1 }, NOW)).toBeNull();
  });

  it('finishing the tour stores the version and makes the reward available', () => {
    const row = apply(base({ welcomeDoneAt: NOW }), planAction(base({ welcomeDoneAt: NOW }), { type: 'tour_done' }, NOW));
    expect(row.tourDoneAt).toEqual(NOW);
    expect(row.version).toBe(ONBOARDING_CONFIG.tutorialVersion);
    expect(onboardingFlags(row)).toMatchObject({ showTour: false, hintsEnabled: true, rewardAvailable: true });
    expect(planAction(row, { type: 'tour_done' }, NOW)).toEqual({});
  });

  it('hints are remembered once, ids are validated, the list is capped', () => {
    let row = base();
    row = apply(row, planAction(row, { type: 'hint_seen', id: 'chat.list' }, NOW));
    expect(row.hintsSeen).toEqual(['chat.list']);
    expect(planAction(row, { type: 'hint_seen', id: 'chat.list' }, NOW)).toEqual({});
    expect(planAction(row, { type: 'hint_seen', id: 'Bad Id!' }, NOW)).toBeNull();
    expect(planAction(base({ hintsSeen: Array.from({ length: 200 }, (_, i) => `h${i}`) }), { type: 'hint_seen', id: 'new' }, NOW)).toBeNull();
    expect(apply(row, planAction(row, { type: 'hints_reset' }, NOW)).hintsSeen).toEqual([]);
  });

  it('replay brings the welcome card and tour back for anyone, but keeps the reward and hints', () => {
    const done = base({ kind: 'legacy', skippedAt: NOW, welcomeDoneAt: NOW, tourDoneAt: NOW, rewardClaimedAt: NOW, hintsSeen: ['chat.list'] });
    const again = apply(done, planAction(done, { type: 'replay' }, NOW));
    expect(onboardingFlags(again)).toMatchObject({ showWelcome: true, rewardAvailable: false });
    expect(again.rewardClaimedAt).toEqual(NOW);
    expect(again.hintsSeen).toEqual(['chat.list']);
  });
});

/** Транзакции выполняются строго по очереди, как под FOR UPDATE: этого достаточно, чтобы проверить идемпотентность награды. */
function world(opts: { tourDone: boolean; rubies?: number }) {
  const db = { rubies: opts.rubies ?? 0, tourDoneAt: opts.tourDone ? NOW : null, rewardClaimedAt: null as Date | null, log: [] as unknown[] };
  const tx = {
    $executeRaw: async () => 1,
    $queryRaw: async () => [{ rubies: db.rubies }],
    flockProfile: { update: async ({ data }: { data: { rubies: number } }) => void (db.rubies = data.rubies) },
    rubyTransaction: { create: async ({ data }: { data: unknown }) => void db.log.push(data) },
    onboardingState: {
      findUnique: async () => ({ tourDoneAt: db.tourDoneAt, rewardClaimedAt: db.rewardClaimedAt }),
      update: async ({ data }: { data: { rewardClaimedAt: Date } }) => void (db.rewardClaimedAt = data.rewardClaimedAt),
    },
  };
  let chain: Promise<unknown> = Promise.resolve();
  const prisma = {
    $transaction: (cb: (t: typeof tx) => Promise<unknown>) => {
      const run = chain.then(() => cb(tx));
      chain = run.catch(() => undefined);
      return run;
    },
    onboardingState: { findUnique: async () => ({ kind: 'new' }), createMany: async () => ({}), findUniqueOrThrow: async () => ({ kind: 'new' }) },
  };
  const rubiesSvc = new FlockRubiesService(prisma as never);
  return { db, service: new OnboardingService(prisma as never, rubiesSvc) };
}

describe('onboarding reward', () => {
  it('is granted exactly once even for parallel requests', async () => {
    const { db, service } = world({ tourDone: true, rubies: 10 });
    const results = await Promise.all(Array.from({ length: 8 }, () => service.claimReward('u1')));
    expect(results.filter((r) => r.granted)).toHaveLength(1);
    expect(db.rubies).toBe(10 + ONBOARDING_CONFIG.rewardRubies);
    expect(db.log).toHaveLength(1);
    expect(db.log[0]).toMatchObject({ delta: ONBOARDING_CONFIG.rewardRubies, reason: 'ONBOARDING' });
    expect((await service.claimReward('u1')).granted).toBe(false);
  });

  it('is not granted before the tour is finished', async () => {
    const { db, service } = world({ tourDone: false });
    expect((await service.claimReward('u1')).granted).toBe(false);
    expect(db.rubies).toBe(0);
    expect(db.log).toHaveLength(0);
  });
});
