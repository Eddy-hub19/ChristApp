import { CLOCK, HEN, KINGDOM, MARKET, SITES, STORE_RES, TOWNHALL_SITE, marketGet } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import {
  TRADE_CURRENCY,
  TRADE_GOODS,
  TRADE_MAX_QTY,
  TRADE_MIN_SPREAD_PCT,
  TRADE_N,
  TRADE_PERIOD_MS,
  TRADE_RARE,
  TRADE_RARE_SLOTS,
  TRADE_SELLABLE,
  tradeInStock,
  tradeLeftMs,
  tradePeriodOf,
  tradeRotation,
  tradeStatus,
} from './kingdom.trade';

const DT = 1000 / KINGDOM.tickHz;
const TH = SITES[TOWNHALL_SITE];

function setup(mode: 'solo' | 'coop' = 'coop', opts: { pact?: boolean; chapter?: number; seed?: number } = {}) {
  const r = new KingdomRoom(opts.seed ?? 4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(opts.chapter ?? 28);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  r.clockBase = 12 * 30_000;
  (r as any).refreshWalk();
  r.sites[1] = { have: {}, built: true, level: 5, stock: 0 };
  r.sites[TOWNHALL_SITE] = { have: {}, built: true, level: 1, stock: 0 };
  for (const p of r.players) {
    p.x = TH.x;
    p.y = TH.y + 40;
  }
  if (opts.pact !== false) r.hen = { d: [HEN.need.w, HEN.need.s, HEN.need.f, HEN.need.i].map((n) => (mode === 'solo' ? 1e9 : n)), f: (1 << HEN.repairs.length) - 1, w: HEN.defense.waves.length, k: 1, p: 1 };
  return r;
}
const events = (r: KingdomRoom) => (r as any).events as any[][];
const seen = (r: KingdomRoom, code: string) => events(r).filter((e) => e[0] === code);
const step = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const roundTrip = (r: KingdomRoom) => KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
const ID = (code: string) => TRADE_GOODS.findIndex((g) => g.code === code);

describe('Торговля с курочками: каталог и экономика', () => {
  it('каталог: валюта - слитки, золото/руда/рубины не торгуются, коды существуют, цены целые и положительные', () => {
    expect(TRADE_CURRENCY).toBe('B');
    for (const g of TRADE_GOODS) {
      expect(['B', 'G']).not.toContain(g.code);
      expect(STORE_RES[g.code]).toBeDefined();
      expect(STORE_RES[g.code].unlockChapter).toBeLessThanOrEqual(28);
      for (const n of [g.lot, g.buy, g.sell, g.stock, g.intake]) expect(Number.isInteger(n) && n >= 0).toBe(true);
      expect(g.lot).toBeGreaterThanOrEqual(1);
      expect(g.buy).toBeGreaterThanOrEqual(1);
      expect(g.stock).toBeGreaterThanOrEqual(1);
      if (g.rare) {
        expect(g.sell).toBe(0);
        expect(g.intake).toBe(0);
      }
    }
    expect(new Set(TRADE_GOODS.map((g) => g.code)).size).toBe(TRADE_N);
    expect(TRADE_RARE.length).toBeGreaterThan(TRADE_RARE_SLOTS);
    expect(TRADE_SELLABLE.length + TRADE_RARE.length).toBe(TRADE_N);
  });

  it('рынок овечек по-прежнему не принимает золото и слитки, MARKET.value для G/B не задан', () => {
    expect(MARKET.value.G).toBeUndefined();
    expect(MARKET.value.B).toBeUndefined();
    expect(marketGet('B', 'w', 1)).toBe(0);
    expect(marketGet('w', 'G', 1)).toBe(0);
    const r = setup();
    r.store.B = 10;
    r.store.w = 10;
    for (const op of ['BG', 'Bw', 'wB', 'GB']) expect(r.use('a', 11, 'x', op, 1)).not.toBe('ok');
    expect(r.store.B).toBe(10);
  });

  it('спред: продажа строго дешевле покупки не менее чем на 40%', () => {
    for (const i of TRADE_SELLABLE) {
      const g = TRADE_GOODS[i];
      expect(g.sell).toBeLessThan(g.buy);
      expect(g.sell * 100).toBeLessThanOrEqual(g.buy * (100 - TRADE_MIN_SPREAD_PCT));
    }
  });

  it('арбитраж: любая замкнутая цепочка покупка -> (обмен на рынке) -> продажа даёт убыток (перебор пар товаров и количеств)', () => {
    let checked = 0;
    for (let a = 0; a < TRADE_N; a++) {
      const A = TRADE_GOODS[a];
      for (let qa = 1; qa <= TRADE_MAX_QTY; qa++) {
        const cost = qa * A.buy;
        const units = qa * A.lot;
        // тот же товар
        if (A.sell > 0) {
          expect(qa * A.sell).toBeLessThan(cost);
          checked++;
        }
        // через рынок овечек: обмен партиями по 5 в любой другой товар и продажа
        for (const b of TRADE_SELLABLE) {
          const B = TRADE_GOODS[b];
          if (b === a) continue;
          const lots = Math.min(MARKET.maxLots, Math.floor(units / MARKET.lot));
          for (let l = 1; l <= lots; l++) {
            const got = marketGet(A.code, B.code, l);
            const back = Math.floor(got / B.lot) * B.sell;
            expect(back).toBeLessThan(cost);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
    // общий инвариант: даже без потерь рынка продажа за единицу ценности дешевле любой покупки
    const rate = (g: (typeof TRADE_GOODS)[number], price: number) => price / (g.lot * (MARKET.value[g.code] ?? 1));
    const maxSell = Math.max(...TRADE_SELLABLE.map((i) => rate(TRADE_GOODS[i], TRADE_GOODS[i].sell)));
    const minBuy = Math.min(...TRADE_GOODS.filter((g) => MARKET.value[g.code]).map((g) => rate(g, g.buy)));
    expect(maxSell).toBeLessThan(minBuy);
  });

  it('арбитраж на сервере: покупка и продажа того же товара всегда уменьшают слитки, много кругов не приносят прибыли', () => {
    const r = setup();
    r.store.B = 200;
    r.store.w = 500;
    const startB = r.store.B;
    for (let k = 0; k < TRADE_GOODS[ID('w')].intake; k++) {
      expect(r.tradeAct('a', 'buy', ID('w'), 1)).toBe('ok');
      expect(r.tradeAct('a', 'sell', ID('w'), 1)).toBe('ok');
    }
    expect(r.store.B).toBeLessThan(startB);
    expect(r.store.B).toBe(startB - TRADE_GOODS[ID('w')].intake * (TRADE_GOODS[ID('w')].buy - TRADE_GOODS[ID('w')].sell));
  });

  it('50 слитков главы 27 покупают разумный набор: аптечки, бинты, уха, стрелы и немного дерева', () => {
    const r = setup();
    r.store.B = 50;
    const rot = tradeRotation(r.seed, tradePeriodOf(r.clock()));
    expect(rot.length).toBe(TRADE_RARE_SLOTS);
    expect(r.tradeAct('a', 'buy', ID('w'), 2)).toBe('ok');
    expect(r.store.w).toBe(100);
    expect(r.store.B).toBe(40);
    const r1 = rot[0];
    expect(r.tradeAct('a', 'buy', r1, 1)).toBe('ok');
    expect(r.store.B).toBe(40 - TRADE_GOODS[r1].buy);
  });
});

describe('Торговля с курочками: ротация и период', () => {
  it('ротация детерминирована: одинаковые (seed, период) - одинаковый набор из 3 редких, периоды и seed дают разные наборы', () => {
    const seen = new Set<string>();
    for (const seed of [1, 7, 4242, 99999]) {
      for (let p = 0; p < 20; p++) {
        const a = tradeRotation(seed, p);
        expect(tradeRotation(seed, p)).toEqual(a);
        expect(a.length).toBe(TRADE_RARE_SLOTS);
        expect(new Set(a).size).toBe(a.length);
        for (const id of a) expect(TRADE_RARE).toContain(id);
        seen.add(a.join(','));
      }
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it('период - игровые сутки, таймер до обновления считается от часов', () => {
    expect(TRADE_PERIOD_MS).toBe(CLOCK.dayMs);
    expect(tradePeriodOf(0)).toBe(0);
    expect(tradePeriodOf(TRADE_PERIOD_MS - 1)).toBe(0);
    expect(tradePeriodOf(TRADE_PERIOD_MS)).toBe(1);
    expect(tradeLeftMs(TRADE_PERIOD_MS - 1000)).toBe(1000);
    expect(tradeLeftMs(0)).toBe(TRADE_PERIOD_MS);
  });

  it('смена периода восстанавливает запасы и лимиты приёма, шлёт событие, ассортимент редких меняется по ротации', () => {
    const r = setup();
    r.store.B = 300;
    r.store.w = 400;
    const id = ID('w');
    expect(r.tradeAct('a', 'buy', id, TRADE_GOODS[id].stock)).toBe('ok');
    expect(r.tradeAct('a', 'buy', id, 1)).toBe('stock');
    expect(r.tradeAct('a', 'sell', id, TRADE_GOODS[id].intake)).toBe('ok');
    expect(r.tradeAct('a', 'sell', id, 1)).toBe('stock');
    const p0 = tradePeriodOf(r.clock());
    r.clockBase += TRADE_PERIOD_MS;
    events(r).length = 0;
    step(r, DT);
    expect(r.shop.p).toBe(p0 + 1);
    expect(r.shop.b.every((n) => n === 0)).toBe(true);
    expect(r.shop.s.every((n) => n === 0)).toBe(true);
    expect(seen(r, 'Ts').length).toBe(1);
    expect(r.store.B).toBeGreaterThanOrEqual(0);
    r.store.B = 300;
    expect(r.tradeAct('a', 'buy', id, 1)).toBe('ok');
    // редкий товар не из ротации не продаётся
    const out = TRADE_RARE.find((i) => !tradeInStock(r.seed, r.shop.p, i))!;
    expect(r.tradeAct('a', 'buy', out, 1)).toBe('stock');
    const inn = tradeRotation(r.seed, r.shop.p)[0];
    expect(r.tradeAct('a', 'buy', inn, 1)).toBe('ok');
  });

  it('две комнаты с одним seed и часами видят одинаковый ассортимент', () => {
    const a = setup('coop', { seed: 777 });
    const b = setup('solo', { seed: 777 });
    for (let k = 0; k < 4; k++) {
      expect(tradeRotation(a.seed, tradePeriodOf(a.clock()))).toEqual(tradeRotation(b.seed, tradePeriodOf(b.clock())));
      a.clockBase += TRADE_PERIOD_MS;
      b.clockBase += TRADE_PERIOD_MS;
    }
  });
});

describe('Торговля с курочками: доступ', () => {
  it('до торгового соглашения и до главы 28 сервер отвечает locked на любые торговые сообщения', () => {
    const r = setup('coop', { pact: false });
    r.store.B = 50;
    r.store.w = 50;
    for (const m of [['buy', 0, 1], ['sell', 0, 1], ['buy', 9999, 1], ['x', 'y', 'z'], [undefined, undefined, undefined]] as const) {
      expect(r.tradeAct('a', m[0], m[1], m[2])).toBe('locked');
    }
    expect(r.store).toEqual({ B: 50, w: 50 });
    expect(r.tradeRow().slice(1, 2)).toEqual([0]);
    const early = setup('coop', { chapter: 27 });
    expect(early.tradeAct('a', 'buy', 0, 1)).toBe('locked');
    expect((r.welcome('a') as any).tr).toBeUndefined();
  });

  it('после соглашения welcome содержит состояние лавки, сделки идут', () => {
    const r = setup();
    r.store.B = 10;
    expect((r.welcome('a') as any).tr).toEqual(r.tradeRow());
    expect(r.tradeAct('a', 'buy', 0, 1)).toBe('ok');
    expect((r.welcome('a') as any).tr[1]).toBe(5);
  });

  it('доступно у короля на острове курочек, далеко от ратуши и короля - far', () => {
    const r = setup();
    r.store.B = 10;
    r.players[0].x = 2000;
    r.players[0].y = 300;
    expect(r.tradeAct('a', 'buy', 0, 1)).toBe('far');
    r.players[0].x = HEN.king.x;
    r.players[0].y = HEN.king.y + 30;
    expect(r.tradeAct('a', 'buy', 0, 1)).toBe('ok');
  });

  it('мусорные аргументы - bad, состояние не меняется', () => {
    const r = setup();
    r.store.B = 100;
    for (const m of [['give', 0, 1], ['buy', -1, 1], ['buy', 0.5, 1], ['buy', TRADE_N, 1], ['buy', 0, 0], ['buy', 0, -3], ['buy', 0, 1.5], ['buy', 0, TRADE_MAX_QTY + 1], ['buy', '0', 1], ['buy', 0, NaN], ['buy', 0, Infinity], ['buy', null, 1], [{}, [], []]] as const) {
      expect(r.tradeAct('a', m[0] as any, m[1] as any, m[2] as any)).toBe('bad');
    }
    expect(r.tradeAct('zz', 'buy', 0, 1)).toBe('bad');
    expect(r.store).toEqual({ B: 100 });
  });
});

describe('Торговля с курочками: сделки', () => {
  it('покупка: списывает слитки, добавляет партии, считает запас и оборот, шлёт события', () => {
    const r = setup();
    r.store.B = 20;
    events(r).length = 0;
    expect(r.tradeAct('a', 'buy', ID('K'), 1)).toBe('stock');
    const rot = tradeRotation(r.seed, tradePeriodOf(r.clock()));
    const id = rot[0];
    const g = TRADE_GOODS[id];
    expect(r.tradeAct('a', 'buy', id, 1)).toBe('ok');
    expect(r.store[g.code]).toBe(g.lot);
    expect(r.store.B).toBe(20 - g.buy);
    expect(r.shop.b[id]).toBe(1);
    expect(r.shop.v).toBe(g.buy);
    expect(seen(r, 'Td')[0].slice(1)).toEqual([0, 0, id, 1]);
    expect(seen(r, 'Ts').length).toBe(1);
  });

  it('покупка: ограниченный запас, после исчерпания - stock; слитков не хватает - poor без изменений', () => {
    const r = setup();
    r.store.B = 1000;
    const id = ID('s');
    expect(r.tradeAct('a', 'buy', id, TRADE_GOODS[id].stock + 1)).toBe('stock');
    expect(r.store.B).toBe(1000);
    expect(r.tradeAct('a', 'buy', id, TRADE_GOODS[id].stock)).toBe('ok');
    expect(r.tradeAct('a', 'buy', id, 1)).toBe('stock');
    const r2 = setup();
    r2.store.B = 4;
    expect(r2.tradeAct('a', 'buy', ID('w'), 1)).toBe('poor');
    expect(r2.store).toEqual({ B: 4 });
    expect(r2.shop.b[ID('w')]).toBe(0);
  });

  it('продажа: списывает ресурсы, начисляет слитки, лимит приёма; нехватка ресурсов - poor', () => {
    const r = setup();
    r.store.w = 120;
    const id = ID('w');
    expect(r.tradeAct('a', 'sell', id, 3)).toBe('poor');
    expect(r.tradeAct('a', 'sell', id, 2)).toBe('ok');
    expect(r.store.w).toBe(20);
    expect(r.store.B).toBe(2 * TRADE_GOODS[id].sell);
    expect(r.shop.s[id]).toBe(2);
    r.store.w = 1000;
    expect(r.tradeAct('a', 'sell', id, TRADE_GOODS[id].intake)).toBe('stock');
    expect(r.tradeAct('a', 'sell', id, TRADE_GOODS[id].intake - 2)).toBe('ok');
    expect(r.tradeAct('a', 'sell', id, 1)).toBe('stock');
  });

  it('слитки, золотая руда и редкие товары у игрока не покупаются; рубины не участвуют', () => {
    const r = setup();
    r.store.B = 50;
    r.store.G = 50;
    r.store.K = 5;
    expect(TRADE_GOODS.some((g) => g.code === 'B' || g.code === 'G')).toBe(false);
    for (const i of TRADE_RARE) expect(r.tradeAct('a', 'sell', i, 1)).toBe('bad');
    expect(r.store).toEqual({ B: 50, G: 50, K: 5 });
    expect(JSON.stringify(TRADE_GOODS)).not.toMatch(/ruby|rub/i);
  });

  it('переполнение склада: покупка отклоняется без потери слитков (cap)', () => {
    const r = setup();
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.store.B = 100;
    r.store.l = 250 - 100 - 5;
    // свободно 5 мест после покупки: 100 слитков + 145 = 245; покупка 50 дерева за 5 слитков: 245 - 5 + 50 = 290 > 250
    expect(r.storeTotal()).toBe(245);
    expect(r.tradeAct('a', 'buy', ID('w'), 1)).toBe('cap');
    expect(r.store.B).toBe(100);
    expect(r.shop.b[ID('w')]).toBe(0);
    // покупка, которая вмещается (редкая единица за 4-6 слитков), проходит
    const rot = tradeRotation(r.seed, tradePeriodOf(r.clock())).find((i) => TRADE_GOODS[i].lot === 1)!;
    if (rot !== undefined) expect(r.tradeAct('a', 'buy', rot, 1)).toBe('ok');
  });

  it('склад не вмещает слитки при продаже невозможно: продажа всегда освобождает место (units >= слитки)', () => {
    for (const i of TRADE_SELLABLE) expect(TRADE_GOODS[i].lot * 1).toBeGreaterThanOrEqual(TRADE_GOODS[i].sell);
  });

  it('гонка двух игроков: последний товар достаётся одному, второй получает stock', () => {
    const r = setup('coop');
    r.store.B = 100;
    const id = tradeRotation(r.seed, tradePeriodOf(r.clock())).find((i) => TRADE_GOODS[i].stock >= 2)!;
    const g = TRADE_GOODS[id];
    expect(r.tradeAct('a', 'buy', id, g.stock - 1)).toBe('ok');
    const resA = r.tradeAct('a', 'buy', id, 1);
    const resB = r.tradeAct('b', 'buy', id, 1);
    expect([resA, resB].sort()).toEqual(['ok', 'stock']);
    expect(r.shop.b[id]).toBe(g.stock);
    expect(r.store.B).toBe(100 - g.stock * g.buy);
  });

  it('одиночный режим торгует так же', () => {
    const r = setup('solo');
    r.store.B = 10;
    expect(r.tradeAct('a', 'buy', ID('w'), 1)).toBe('ok');
    expect(r.store.B).toBe(5);
    expect(r.tradeAct('a', 'sell', ID('w'), 1)).toBe('ok');
    expect(r.store.B).toBe(6);
  });

  it('мёртвый и летящий игрок не торгуют', () => {
    const r = setup();
    r.store.B = 10;
    r.players[0].deadUntil = 1e12;
    expect(r.tradeAct('a', 'buy', 0, 1)).toBe('bad');
    r.players[0].deadUntil = 0;
    r.players[0].flyUntil = 1e12;
    expect(r.tradeAct('a', 'buy', 0, 1)).toBe('bad');
  });

  it('никогда не уходит в минус: случайная серия сделок сохраняет неотрицательность и инварианты счётчиков', () => {
    const r = setup('coop');
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    r.store.B = 60;
    r.store.w = 80;
    r.store.s = 40;
    for (let k = 0; k < 600; k++) {
      const uid = rnd() < 0.5 ? 'a' : 'b';
      r.tradeAct(uid, rnd() < 0.5 ? 'buy' : 'sell', Math.floor(rnd() * TRADE_N), 1 + Math.floor(rnd() * 5));
      if (k % 150 === 0) r.clockBase += TRADE_PERIOD_MS;
      step(r, DT);
      for (const v of Object.values(r.store)) expect(v).toBeGreaterThanOrEqual(0);
      TRADE_GOODS.forEach((g, i) => {
        expect(r.shop.b[i]).toBeLessThanOrEqual(g.stock);
        expect(r.shop.s[i]).toBeLessThanOrEqual(g.intake);
      });
      expect(r.storeTotal()).toBeLessThanOrEqual(r.storeCap());
    }
  });
});

describe('Торговля с курочками: сохранение', () => {
  it('состояние лавки переживает сохранение, период и счётчики те же', () => {
    const r = setup();
    r.store.B = 30;
    expect(r.tradeAct('a', 'buy', ID('w'), 2)).toBe('ok');
    r.store.w = 100;
    expect(r.tradeAct('a', 'sell', ID('s'), 0 + 1)).toBe('poor');
    expect(r.tradeAct('a', 'sell', ID('w'), 1)).toBe('ok');
    const back = roundTrip(r);
    expect(back.shop).toEqual(r.shop);
    expect(back.tradeRow()).toEqual(r.tradeRow());
    expect(back.serialize().trade).toEqual(r.serialize().trade);
  });

  it('старое сохранение без trade: пустая лавка, торговля работает после соглашения', () => {
    const r = setup();
    const data = JSON.parse(JSON.stringify(r.serialize()));
    delete data.trade;
    const back = KingdomRoom.restore(data);
    expect(back.shop.v).toBe(0);
    expect(back.shop.b.every((n) => n === 0)).toBe(true);
    back.setOnline('a', true);
    back.store.B = 10;
    back.players[0].x = TH.x;
    back.players[0].y = TH.y + 40;
    expect(back.tradeAct('a', 'buy', ID('w'), 1)).toBe('ok');
  });

  it('повреждённые данные: мусор отбрасывается, счётчики зажаты в пределы, без соглашения лавка пуста', () => {
    const r = setup();
    const data = JSON.parse(JSON.stringify(r.serialize()));
    data.trade = { p: -5, b: [999, -3, 'x', null, 1.7, 1e12, 5], s: 'oops', v: -9 };
    const back = KingdomRoom.restore(data);
    expect(back.shop.p).toBe(0);
    expect(back.shop.b[0]).toBe(TRADE_GOODS[0].stock);
    expect(back.shop.b[1]).toBe(0);
    expect(back.shop.b[2]).toBe(0);
    expect(back.shop.b[4]).toBe(1);
    expect(back.shop.b[5]).toBe(TRADE_GOODS[5].stock);
    expect(back.shop.s.every((n) => n === 0)).toBe(true);
    expect(back.shop.v).toBe(0);
    for (const bad of [null, 5, 'x', [], { b: {} }]) {
      const d = JSON.parse(JSON.stringify(r.serialize()));
      d.trade = bad;
      const x = KingdomRoom.restore(d);
      expect(x.shop.b.length).toBe(TRADE_N);
      expect(x.shop.s.length).toBe(TRADE_N);
    }
    const nopact = JSON.parse(JSON.stringify(r.serialize()));
    delete nopact.hen;
    nopact.trade = { p: 0, b: [3], s: [], v: 50 };
    expect(KingdomRoom.restore(nopact).shop.v).toBe(0);
  });

  it('сохранённый прошлый период сбрасывается при первом тике, восстановленные сутки не воскрешают счётчики', () => {
    const r = setup();
    r.store.B = 30;
    expect(r.tradeAct('a', 'buy', ID('w'), 3)).toBe('ok');
    const data = JSON.parse(JSON.stringify(r.serialize()));
    data.clock = (data.clock ?? 0) + TRADE_PERIOD_MS;
    const back = KingdomRoom.restore(data);
    back.setOnline('a', true);
    step(back, DT);
    expect(back.shop.b[ID('w')]).toBe(0);
    expect(back.shop.p).toBe(tradePeriodOf(back.clock()));
  });

  it('торговый статус по обороту не влияет на цены', () => {
    expect([0, 1, 49, 50, 199, 200, 10_000].map(tradeStatus)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const r = setup();
    r.store.B = 500;
    r.shop.v = 10_000;
    expect(r.tradeAct('a', 'buy', ID('w'), 1)).toBe('ok');
    expect(r.store.B).toBe(500 - TRADE_GOODS[ID('w')].buy);
  });
});
