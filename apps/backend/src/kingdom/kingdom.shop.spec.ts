import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { EmeraldReason, PrismaClient } from '@prisma/client';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { KingdomShopService, OCEAN_SKINS, SHOP, VIP_SHOP_SKINS, VIP_SKINS, isVipSkin } from './kingdom.shop';
import { DEFAULT_PRICES, KingdomEconomyService } from './economy/economy';
import { KingdomRoom } from './kingdom.room';

function mkShop(opts: { vip?: boolean; perk?: any; balance?: number; advanced?: boolean } = {}) {
  const perk: any = { current: opts.perk ?? null };
  let balance = opts.balance ?? 1000;
  const tx = {
    kingdomPerk: {
      findUnique: async () => perk.current,
      upsert: async ({ create, update }: any) => {
        perk.current = perk.current ? { ...perk.current, ...update } : { speedLvl: 0, body: 0, bodies: [0], ...create };
        return perk.current;
      },
    },
  };
  const prisma: any = {
    user: { findUnique: async () => ({ isVip: opts.vip === true }) },
    kingdomPerk: { findUnique: async () => perk.current, upsert: tx.kingdomPerk.upsert },
    flockProfile: { findUnique: async () => ({ rubies: balance }) },
    kingdomRoom: { count: async () => (opts.advanced === false ? 0 : 1) },
  };
  const rubies: any = {
    purchases: async () => [],
    spend: async (_u: string, price: number, _n: string, grant: any) => {
      if (balance < price) throw new Error('not_enough');
      const result = await grant(tx);
      balance -= price;
      return { rubies: balance, result };
    },
  };
  const economy: any = { load: async () => DEFAULT_PRICES };
  return { shop: new KingdomShopService(prisma, rubies, economy), perk, balance: () => balance };
}

describe('магазин королевства', () => {
  it('VIP-скины только при isVip', async () => {
    expect(VIP_SKINS.every(isVipSkin)).toBe(true);
    const a = mkShop({ vip: false });
    expect((await a.shop.state('u')).vipSkins).toEqual([]);
    const b = mkShop({ vip: true });
    expect((await b.shop.state('u')).vipSkins).toEqual([...VIP_SHOP_SKINS]);
    expect(VIP_SHOP_SKINS).toEqual([103, 104, 107, 100]);
    expect(VIP_SHOP_SKINS.every((id) => VIP_SKINS.includes(id))).toBe(true);
    for (const id of VIP_SKINS) {
      expect(await a.shop.canUseVipSkin('u', id)).toBe(false);
      expect(await b.shop.canUseVipSkin('u', id)).toBe(true);
    }
    expect(await b.shop.canUseVipSkin('u', 5)).toBe(false);
  });

  it('каталог скинов без анимированных и легендарных', async () => {
    const ids = (await mkShop({}).shop.state('u')).skins.map((k) => k.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of [18, 19, 20, 21, 22, 23, 41, 42, 43, 44, 45, 46, 56, 57, 63, 68]) expect(ids).not.toContain(id);
  });

  it('4-й уровень скорости открывается только после 30-й главы', async () => {
    const m = mkShop({ balance: 1000, perk: { speedLvl: 3 }, advanced: false });
    await expect(m.shop.buySpeed('u')).rejects.toMatchObject({ response: { code: 'locked' } });
    expect((await m.shop.state('u')).speedMax).toBe(3);
    expect(m.balance()).toBe(1000);
  });

  it('попугай: покупается один раз за рубины и остаётся за аккаунтом', async () => {
    const m = mkShop({ balance: 2000 });
    expect((await m.shop.state('u')).parrotOwned).toBe(false);
    expect((await m.shop.buyParrot('u')).rubies).toBe(2000 - DEFAULT_PRICES.get('parrot'));
    await expect(m.shop.buyParrot('u')).rejects.toMatchObject({ response: { code: 'owned' } });
    expect((await m.shop.perks('u')).parrotOwned).toBe(true);
    expect(m.balance()).toBe(2000 - DEFAULT_PRICES.get('parrot'));
  });

  it('«Легенды океана»: шесть скинов за рубины, второй раз не купить, чужой id отклоняется', async () => {
    const m = mkShop({ balance: 1000 });
    expect(OCEAN_SKINS).toHaveLength(6);
    expect(await m.shop.ownsOceanSkin('u', 110)).toBe(false);
    expect(await m.shop.buyOceanSkin('u', 110)).toEqual({ rubies: 1000 - DEFAULT_PRICES.get('ocean:110'), oceanSkins: [110] });
    expect(await m.shop.ownsOceanSkin('u', 110)).toBe(true);
    await expect(m.shop.buyOceanSkin('u', 110)).rejects.toMatchObject({ response: { code: 'owned' } });
    await expect(m.shop.buyOceanSkin('u', 101)).rejects.toMatchObject({ response: { code: 'invalid' } });
    expect((await m.shop.state('u')).ocean.filter((s) => s.owned).map((s) => s.id)).toEqual([110]);
  });

  it('скорость: уровни по порядку, списание, потолок', async () => {
    const m = mkShop({ balance: 2000 });
    for (let l = 1; l < SHOP.speedMul.length; l++) {
      const r = await m.shop.buySpeed('u');
      expect(r.speedLvl).toBe(l);
    }
    expect(m.balance()).toBe(2000 - 1250);
    await expect(m.shop.buySpeed('u')).rejects.toMatchObject({ response: { code: 'maxed' } });
  });

  it('не хватает рубинов: ничего не выдаётся', async () => {
    const m = mkShop({ balance: 10 });
    await expect(m.shop.buySpeed('u')).rejects.toThrow('not_enough');
    expect(m.perk.current).toBeNull();
  });

  it('телосложение: покупка, повтор запрещён, выбор только купленного', async () => {
    const m = mkShop({ balance: 1000 });
    expect((await m.shop.buyBody('u', 1)).body).toBe(1);
    await expect(m.shop.buyBody('u', 1)).rejects.toMatchObject({ response: { code: 'owned' } });
    await expect(m.shop.buyBody('u', 9)).rejects.toMatchObject({ response: { code: 'invalid' } });
    await expect(m.shop.selectBody('u', 2)).rejects.toMatchObject({ response: { code: 'notowned' } });
    expect((await m.shop.selectBody('u', 0)).body).toBe(0);
  });

  it('скорость овечки в комнате зависит от множителя', () => {
    const run = (mul: number) => {
      const r = new KingdomRoom(1, () => 0.5, 'solo');
      r.addPlayer('u', 'A', 0);
      r.setOnline('u', true);
      r.setPerks('u', 0, mul, 0);
      const p = r.players[0];
      const x0 = p.x;
      r.setInput('u', 0, 1);
      for (let i = 0; i < 10; i++) {
        r.setInput('u', 0, 1);
        r.step(100);
      }
      return p.x - x0;
    };
    expect(run(1.18)).toBeGreaterThan(run(1) * 1.1);
  });
});

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb('покупка крыльев в PostgreSQL', () => {
  let prisma: PrismaClient;
  let shop: KingdomShopService;

  beforeAll(() => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: dbUrl }) });
    const db = prisma as PrismaService;
    shop = new KingdomShopService(db, new FlockRubiesService(db), new KingdomEconomyService(db));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each([
    { vip: false, emeralds: 20, code: 'locked' },
    { vip: true, emeralds: 19, code: 'not_enough_emeralds' },
  ])('отклоняет покупку с кодом $code без списания', async ({ vip, emeralds, code }) => {
    const id = randomUUID();
    const user = await prisma.user.create({
      data: { email: `${id}@t.io`, username: id, password: 'x', isVip: vip },
    });
    await prisma.flockProfile.create({ data: { userId: user.id, emeralds, rubies: 30 } });

    await expect(shop.buyWings(user.id)).rejects.toMatchObject({ response: { code } });
    await expect(shop.state(user.id)).resolves.toMatchObject({ emeralds, rubies: 30, wingsOwned: false });
    await expect(shop.canUseWings(user.id)).resolves.toBe(false);
    await expect(prisma.emeraldTransaction.count({ where: { userId: user.id } })).resolves.toBe(0);
  });

  it('при одновременных покупках списывает ровно 20 изумрудов один раз', async () => {
    const id = randomUUID();
    const user = await prisma.user.create({
      data: { email: `${id}@t.io`, username: id, password: 'x', isVip: true },
    });
    await prisma.flockProfile.create({ data: { userId: user.id, emeralds: 20, rubies: 30 } });
    await prisma.kingdomPerk.create({ data: { userId: user.id, speedLvl: 2 } });
    await expect(shop.canUseWings(user.id)).resolves.toBe(false);

    const purchases = await Promise.all([shop.buyWings(user.id), shop.buyWings(user.id)]);
    expect(purchases).toEqual(Array(2).fill({ emeralds: 0, wingsOwned: true }));
    await expect(shop.state(user.id)).resolves.toMatchObject({ emeralds: 0, rubies: 30, speedLvl: 2, wingsOwned: true });
    await expect(shop.canUseWings(user.id)).resolves.toBe(true);
    await expect(prisma.emeraldTransaction.findMany({ where: { userId: user.id } })).resolves.toEqual([
      expect.objectContaining({ delta: -20, balanceAfter: 0, reason: EmeraldReason.KINGDOM_WINGS_PURCHASE }),
    ]);
    await prisma.user.update({ where: { id: user.id }, data: { isVip: false } });
    await expect(shop.canUseWings(user.id)).resolves.toBe(false);
  });
});
