import { KingdomShopService, SHOP, VIP_SKINS, isVipSkin } from './kingdom.shop';
import { KingdomRoom } from './kingdom.room';

function mkShop(opts: { vip?: boolean; perk?: any; balance?: number } = {}) {
  const perk: any = { current: opts.perk ?? null };
  let balance = opts.balance ?? 1000;
  const tx = {
    kingdomPerk: {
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
  };
  const rubies: any = {
    ownedSkins: async () => [],
    spend: async (_u: string, price: number, _n: string, grant: any) => {
      if (balance < price) throw new Error('not_enough');
      const result = await grant(tx);
      balance -= price;
      return { rubies: balance, result };
    },
  };
  return { shop: new KingdomShopService(prisma, rubies), perk, balance: () => balance };
}

describe('магазин королевства', () => {
  it('VIP-скины только при isVip', async () => {
    expect(VIP_SKINS.every(isVipSkin)).toBe(true);
    const a = mkShop({ vip: false });
    expect((await a.shop.state('u')).vipSkins).toEqual([]);
    const b = mkShop({ vip: true });
    expect((await b.shop.state('u')).vipSkins).toEqual([...VIP_SKINS]);
    for (const id of VIP_SKINS) {
      expect(await a.shop.canUseVipSkin('u', id)).toBe(false);
      expect(await b.shop.canUseVipSkin('u', id)).toBe(true);
    }
    expect(await b.shop.canUseVipSkin('u', 5)).toBe(false);
  });

  it('скорость: уровни по порядку, списание, потолок', async () => {
    const m = mkShop({ balance: 1000 });
    for (let l = 1; l < SHOP.speedMul.length; l++) {
      const r = await m.shop.buySpeed('u');
      expect(r.speedLvl).toBe(l);
    }
    expect(m.balance()).toBe(1000 - SHOP.speedPrice.reduce((a, b) => a + b, 0));
    await expect(m.shop.buySpeed('u')).rejects.toMatchObject({ response: { code: 'maxed' } });
  });

  it('не хватает рубинов: ничего не выдаётся', async () => {
    const m = mkShop({ balance: 10 });
    await expect(m.shop.buySpeed('u')).rejects.toThrow('not_enough');
    expect(m.perk.current).toBeNull();
  });

  it('телосложение: покупка, повтор запрещён, выбор только купленного', async () => {
    const m = mkShop({ balance: 100 });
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
