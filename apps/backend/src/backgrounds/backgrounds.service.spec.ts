import { BadRequestException, ConflictException } from '@nestjs/common';
import { BackgroundsService } from './backgrounds.service';
import { BACKGROUND_PRICE_EMERALDS, PAID_BACKGROUND_IDS, isPaidBackgroundId } from './backgrounds.config';

/** Мок Prisma: достатньо методів, які чіпає сервіс; транзакція виконує колбек на тому ж моку. */
function makePrisma(opts: { emeralds?: number; owned?: string[] } = {}) {
  const state = { emeralds: opts.emeralds ?? 0, owned: new Set(opts.owned ?? []), tx: [] as unknown[] };
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockImplementation(async () => [{ emeralds: state.emeralds }]),
    backgroundPurchase: {
      findUnique: jest.fn().mockImplementation(async ({ where }: { where: { userId_backgroundId: { backgroundId: string } } }) =>
        state.owned.has(where.userId_backgroundId.backgroundId) ? { ok: true } : null,
      ),
      create: jest.fn().mockImplementation(async ({ data }: { data: { backgroundId: string } }) => {
        state.owned.add(data.backgroundId);
      }),
      findMany: jest.fn().mockImplementation(async () => [...state.owned].map((backgroundId) => ({ backgroundId }))),
    },
    flockProfile: {
      update: jest.fn().mockImplementation(async ({ data }: { data: { emeralds: number } }) => {
        state.emeralds = data.emeralds;
      }),
      findUnique: jest.fn().mockImplementation(async () => ({ emeralds: state.emeralds })),
    },
    emeraldTransaction: { create: jest.fn().mockImplementation(async (a: unknown) => state.tx.push(a)) },
  };
  const prisma = { ...tx, $transaction: jest.fn().mockImplementation(async (cb: (t: typeof tx) => unknown) => cb(tx)) };
  return { prisma, tx, state };
}

const svcOf = (m: ReturnType<typeof makePrisma>) => new BackgroundsService(m.prisma as never);

describe('backgrounds.config', () => {
  it('білий список: 10 фонів scene-*, без безкоштовних', () => {
    expect(PAID_BACKGROUND_IDS).toHaveLength(10);
    expect(isPaidBackgroundId('scene-sky')).toBe(true);
    expect(isPaidBackgroundId('scene-hut')).toBe(false);
    expect(isPaidBackgroundId('plum')).toBe(false);
    expect(isPaidBackgroundId(undefined)).toBe(false);
    expect(BACKGROUND_PRICE_EMERALDS).toBe(10);
  });
});

describe('BackgroundsService.buy', () => {
  it('невідомий або безкоштовний фон - invalid_background, транзакції немає', async () => {
    const m = makePrisma({ emeralds: 50 });
    await expect(svcOf(m).buy('u1', 'user', 'scene-hut')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svcOf(m).buy('u1', 'user', 'nope')).rejects.toMatchObject({ response: { code: 'invalid_background' } });
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('не вистачає смарагдів - not_enough з missing, нічого не списано', async () => {
    const m = makePrisma({ emeralds: 4 });
    await expect(svcOf(m).buy('u1', 'user', 'scene-sky')).rejects.toMatchObject({ response: { code: 'not_enough', missing: 6 } });
    expect(m.tx.backgroundPurchase.create).not.toHaveBeenCalled();
    expect(m.state.emeralds).toBe(4);
  });

  it('успіх: списує 10, пише покупку й журнал, повертає новий стан', async () => {
    const m = makePrisma({ emeralds: 25 });
    const res = await svcOf(m).buy('u1', 'user', 'scene-sea');
    expect(m.state.emeralds).toBe(15);
    expect(m.tx.emeraldTransaction.create).toHaveBeenCalledWith({
      data: { userId: 'u1', delta: -10, balanceAfter: 15, reason: 'BACKGROUND_PURCHASE_EMERALD', note: 'scene-sea' },
    });
    expect(res).toMatchObject({ emeralds: 15, price: 10, admin: false, owned: ['scene-sea'] });
  });

  it('ідемпотентність: повторна покупка - 409 already_owned, без списання', async () => {
    const m = makePrisma({ emeralds: 30, owned: ['scene-sea'] });
    const err = await svcOf(m).buy('u1', 'user', 'scene-sea').catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.response.code).toBe('already_owned');
    expect(m.state.emeralds).toBe(30);
    expect(m.tx.emeraldTransaction.create).not.toHaveBeenCalled();
  });

  it('адмін: без списання й транзакції, усі фони доступні', async () => {
    const m = makePrisma({ emeralds: 0 });
    const res = await svcOf(m).buy('a1', 'neskai', 'scene-winter');
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
    expect(m.tx.emeraldTransaction.create).not.toHaveBeenCalled();
    expect(res.admin).toBe(true);
    expect(res.owned).toHaveLength(10);
  });
});

describe('BackgroundsService.getState', () => {
  it('звичайний гравець: тільки куплені (чужі значення в базі відсіюються)', async () => {
    const m = makePrisma({ emeralds: 7, owned: ['scene-sky', 'legacy-unknown'] });
    const s = await svcOf(m).getState('u1', 'user');
    expect(s).toEqual({ emeralds: 7, price: 10, owned: ['scene-sky'], admin: false });
  });

  it('адмін: усі 10 без запиту покупок', async () => {
    const m = makePrisma({ emeralds: 3 });
    const s = await svcOf(m).getState('a1', 'NeSkAi');
    expect(s.admin).toBe(true);
    expect(s.owned).toEqual([...PAID_BACKGROUND_IDS]);
    expect(m.tx.backgroundPurchase.findMany).not.toHaveBeenCalled();
  });
});
