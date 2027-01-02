import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { EmeraldReason, PrismaClient, RubyReason } from '@prisma/client';
import {
  isFestiveSkin,
  isHiddenSkin,
  isSpecialSkin,
  skinPriceOf,
} from 'src/flock/flock.config';
import { FlockRubiesService, kingdomDue } from 'src/flock/flock.rubies.service';
import type { PrismaService } from 'src/prisma/prisma.service';
import {
  CAMPAIGN_BLOCKS,
  campaignTotal,
  PRODUCTION_CAMPAIGN,
} from '../kingdom.campaign';
import { KingdomShopService } from '../kingdom.shop';
import {
  DEFAULT_PRICES,
  ECONOMY_ITEMS,
  KingdomEconomyService,
  REWARD_CHAPTERS,
} from './economy';
import {
  CAMPAIGN_RUBIES_TOTAL,
  CHAPTER_REWARDS,
  KINGDOM_SKIN_PRICES,
  SECRET_REWARD,
} from './economy.defaults';

describe('экономика королевства: значения по умолчанию', () => {
  it('полное прохождение всех глав и секрета даёт ровно 3260', () => {
    const chapters = CAMPAIGN_BLOCKS.flatMap((b) =>
      b.chapters.map((c) => c.id),
    );
    expect(chapters).toHaveLength(REWARD_CHAPTERS);
    expect(campaignTotal(PRODUCTION_CAMPAIGN)).toBe(REWARD_CHAPTERS);
    expect(
      chapters.reduce(
        (a, n) => a + DEFAULT_PRICES.get(`reward:${n}`),
        SECRET_REWARD,
      ),
    ).toBe(CAMPAIGN_RUBIES_TOTAL);
    expect(DEFAULT_PRICES.rewardTotal()).toBe(3260);
    for (const n of Object.keys(CHAPTER_REWARDS))
      expect(chapters).toContain(Number(n));
  });

  it('финальный босс - самая крупная награда, обычные подглавы - ноль', () => {
    const top = Math.max(...Object.values(CHAPTER_REWARDS), SECRET_REWARD);
    expect(CHAPTER_REWARDS[190]).toBe(top);
    expect(DEFAULT_PRICES.get('reward:1')).toBe(0);
    expect(DEFAULT_PRICES.get('reward:45')).toBe(0);
  });

  it('цены скинов лежат в утверждённых диапазонах, скрытых в продаже нет', () => {
    for (const [id, price] of Object.entries(KINGDOM_SKIN_PRICES)) {
      const n = Number(id);
      expect(isHiddenSkin(n)).toBe(false);
      const [lo, hi] = isFestiveSkin(n)
        ? [200, 500]
        : isSpecialSkin(n)
          ? [200, 600]
          : [100, 250];
      expect(price).toBeGreaterThanOrEqual(lo);
      expect(price).toBeLessThanOrEqual(hi);
    }
    expect(Object.keys(KINGDOM_SKIN_PRICES)).toHaveLength(29);
    expect(
      ECONOMY_ITEMS.filter((i) => i.group === 'ocean')
        .map((i) => i.def)
        .sort((a, b) => a - b),
    ).toEqual([450, 550, 650, 800, 950, 1200]);
  });

  it('доплата: из цены вычитается уплаченное; за изумрудную покупку - рубиновая цена «Отары»', () => {
    expect(kingdomDue(28, 600, null)).toBe(600);
    expect(kingdomDue(28, 600, { price: 150, byEmeralds: false })).toBe(450);
    expect(kingdomDue(69, 200, { price: 5, byEmeralds: true })).toBe(
      200 - skinPriceOf(69),
    );
    expect(kingdomDue(69, 200, { price: 0, byEmeralds: false })).toBe(200);
    expect(kingdomDue(12, 40, { price: 50, byEmeralds: false })).toBe(0);
  });
});

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb('экономика королевства в PostgreSQL', () => {
  let prisma: PrismaClient;
  let rubies: FlockRubiesService;
  let economy: KingdomEconomyService;
  let shop: KingdomShopService;
  const users: string[] = [];

  beforeAll(() => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: dbUrl }),
    });
    const db = prisma as PrismaService;
    rubies = new FlockRubiesService(db);
    economy = new KingdomEconomyService(db);
    shop = new KingdomShopService(db, rubies, economy);
  });
  afterAll(async () => {
    await prisma.kingdomPrice.deleteMany();
    await prisma.kingdomPriceHistory.deleteMany();
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  });

  const mkUser = async (balance: number, emeralds = 0) => {
    const id = randomUUID();
    users.push(id);
    await prisma.user.create({
      data: {
        id,
        email: `${id}@example.test`,
        username: id.slice(0, 20),
        password: 'x',
      },
    });
    await prisma.flockProfile.create({
      data: { userId: id, rubies: balance, emeralds },
    });
    return id;
  };
  const balanceOf = async (userId: string) =>
    (await prisma.flockProfile.findUniqueOrThrow({ where: { userId } })).rubies;
  const ok = (r: PromiseSettledResult<unknown>[]) =>
    r.filter((x) => x.status === 'fulfilled').length;

  it('одновременные покупки списывают один раз: скин, скорость, телосложение, попугай', async () => {
    const u = await mkUser(10_000);
    for (const [buy, price] of [
      [() => shop.buySkin(u, 28), 600],
      [() => shop.buySpeed(u), 100],
      [() => shop.buyBody(u, 1), 150],
      [() => shop.buyParrot(u), 600],
      [() => shop.buyOceanSkin(u, 110), 450],
    ] as const) {
      const before = await balanceOf(u);
      expect(ok(await Promise.allSettled([buy(), buy(), buy()]))).toBe(1);
      expect(before - (await balanceOf(u))).toBe(price);
    }
    expect((await shop.perks(u)).speedLvl).toBe(1);
  });

  it('куплено в «Отаре»: в королевстве закрыто до доплаты, доплата одна; изумрудная покупка засчитана рубиновой ценой', async () => {
    const u = await mkUser(1000, 10);
    await rubies.buySkin(u, 28); // 150 в «Отаре»
    await rubies.buySkin(u, 69, 'emerald');
    expect(await shop.canUseFlockSkin(u, 28)).toBe(false);
    expect(await rubies.canUseSkin(u, 28)).toBe(true);
    const state = await shop.state(u);
    expect(state.skins.find((s) => s.id === 28)).toMatchObject({
      price: 450,
      owned: false,
      upgrade: true,
    });
    expect(state.skins.find((s) => s.id === 69)).toMatchObject({
      price: 100,
      upgrade: true,
    });
    const before = await balanceOf(u);
    expect(
      ok(await Promise.allSettled([shop.buySkin(u, 28), shop.buySkin(u, 28)])),
    ).toBe(1);
    expect(before - (await balanceOf(u))).toBe(450);
    expect(await shop.canUseFlockSkin(u, 28)).toBe(true);
    expect(
      await prisma.rubyTransaction.count({
        where: {
          userId: u,
          reason: RubyReason.KINGDOM_SHOP,
          note: 'unlock:28',
        },
      }),
    ).toBe(1);
    expect(
      await prisma.emeraldTransaction.count({
        where: { userId: u, reason: EmeraldReason.SKIN_PURCHASE_EMERALD },
      }),
    ).toBe(1);
  });

  it('цена на кнопке устарела: ничего не списывается', async () => {
    const u = await mkUser(1000);
    await expect(shop.buySkin(u, 12, 50)).rejects.toMatchObject({
      response: { code: 'price_changed' },
    });
    await expect(shop.buyParrot(u, 350)).rejects.toMatchObject({
      response: { code: 'price_changed' },
    });
    expect(await balanceOf(u)).toBe(1000);
  });

  it('награда за главу и секрет выдаётся аккаунту один раз при одновременных запросах', async () => {
    const u = await mkUser(0);
    await Promise.all(
      [1, 2, 3, 4].map(() => rubies.awardKingdomChapter(u, 190, 400)),
    );
    await Promise.all(
      [1, 2].map(() => rubies.awardKingdomKey(u, 'secret:diamond', 200)),
    );
    expect(await balanceOf(u)).toBe(600);
  });

  it('админ меняет цену: действует сразу, пишется в историю; сумма наград остаётся 3260', async () => {
    const admin = await mkUser(0);
    await economy.update({ parrot: 700 }, admin);
    expect((await shop.state(admin)).parrotPrice).toBe(700);
    await expect(
      economy.update({ 'reward:190': 500 }, admin),
    ).rejects.toMatchObject({
      response: { code: 'reward_total', total: 3260 },
    });
    await expect(economy.update({ parrot: 0 }, admin)).rejects.toMatchObject({
      response: { code: 'bad_value' },
    });
    await expect(
      economy.update({ 'reward:secret': 0 }, admin),
    ).rejects.toMatchObject({ response: { code: 'bad_value' } });
    const after = await economy.update(
      { 'reward:190': 500, 'reward:180': 80 },
      admin,
    );
    expect(after.rewardTotal).toBe(3260);
    expect(after.history.map((h) => h.key).sort()).toEqual([
      'parrot',
      'reward:180',
      'reward:190',
    ]);
  });
});
