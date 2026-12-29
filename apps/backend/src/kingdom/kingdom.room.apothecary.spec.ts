import { APOTHECARY, APOTHECARY_SITE, GARDEN, HERB, KINGDOM, MEDICINES, MEDICINE_HEAL, SITES, STORE_RES, TERRITORIES } from './kingdom.config';
import { KingdomRoom, RES_OK, RES_WOUNDED } from './kingdom.room';
import { generateMap, nodeActive } from './kingdom.map';
import { herbSpots, bedPos, mushroomSpots } from './kingdom.island';

const DT = 1000 / KINGDOM.tickHz;
const AP = SITES[APOTHECARY_SITE];
const [BANDAGE, DECOCTION, KIT] = MEDICINES;

function setup(chapter = 26, built = true) {
  const r = new KingdomRoom(31, () => 0.1, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  (r as any).setChapter(chapter);
  (r as any).nextWolfAt = 1e12;
  r.sites[APOTHECARY_SITE] = { have: {}, built, level: 1, stock: 0 };
  r.sites[0] = { have: {}, built: true, level: 1, stock: 0 };
  r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
  for (const p of r.players) {
    p.x = AP.x + 20;
    p.y = AP.y + 60;
  }
  // орёл в долгих прогонах унёс бы стоящую овечку
  (r as any).eagleAt = 1e12;
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const events = (r: KingdomRoom) => (r as any).events as any[][];
const atHouse = (r: KingdomRoom, id = 0) => {
  for (const p of r.players) {
    p.x = SITES[id].x + 10;
    p.y = SITES[id].y + 40;
  }
};
const resident = (r: KingdomRoom, hp: number, home = 0) => {
  const res = (r as any).mkResident(false, home, 0);
  res.hp = hp;
  r.residents.push(res);
  return res;
};
const storeSize = (r: KingdomRoom) => Object.values(r.store).reduce((a, n) => a + n, 0);

describe('Аптекарская лавка: здание и рецепты', () => {
  it('площадка: с главы 26, цена 120/80/20, на главном острове, вдали от других зданий', () => {
    expect(AP.type).toBe('apothecary');
    expect(AP.chapter).toBe(26);
    expect(AP.cost).toEqual({ wood: 120, stone: 80, iron: 20 });
    expect(AP.territory).toBe(0);
    const r = TERRITORIES[0].rect;
    expect(AP.x).toBeGreaterThan(r.x0 + 100);
    expect(AP.x).toBeLessThan(r.x1 - 100);
    expect(AP.y).toBeLessThan(r.y1 - 100);
    for (const s of SITES) if (s.id !== AP.id && s.territory === 0) expect(Math.hypot(s.x - AP.x, s.y - AP.y)).toBeGreaterThan(150);
    for (let i = 0; i < GARDEN.beds; i++) {
      const b = bedPos(i);
      expect(Math.hypot(b.x - AP.x, b.y - AP.y)).toBeGreaterThan(120);
    }
  });

  it('рецепты, лечение и время по заданию', () => {
    expect(BANDAGE).toMatchObject({ code: 'Y', heal: 2, ms: 5000, inputs: { l: 2 } });
    expect(DECOCTION).toMatchObject({ code: 'D', heal: 4, ms: 15_000, inputs: { H: 3, q: 1 } });
    expect(KIT).toMatchObject({ code: 'K', heal: 8, ms: 10_000, inputs: { Y: 2, D: 1 } });
    expect(MEDICINE_HEAL).toEqual({ Y: 2, D: 4, K: 8 });
    for (const code of ['H', 'Y', 'D', 'K']) expect(STORE_RES[code].unlockChapter).toBe(26);
  });

  it('до главы 26 лавку не построить, травы не собираются, лекарства на складе закрыты', () => {
    const r = setup(25, false);
    r.store = { w: 500, s: 500, i: 500 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('locked');
    expect(r.welcome('a').chapter).toBe(25);
  });
});

describe('Аптекарская лавка: производство', () => {
  it('заказ списывает ингредиенты сразу на всю партию, очередь идёт по времени, готовое лежит в лавке', () => {
    const r = setup();
    r.store = { l: 5 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 2)).toBe('ok');
    expect(r.store.l).toBe(1);
    expect(r.apoth.q).toEqual([[0, 2]]);
    run(r, 4800);
    expect(r.apoth.d[0]).toBe(0);
    run(r, 400);
    expect(r.apoth.d[0]).toBe(1);
    run(r, 5200);
    expect(r.apoth.d[0]).toBe(2);
    expect(r.apoth.q).toEqual([]);
    expect(events(r).some((e) => e[0] === 'Ap')).toBe(true);
  });

  it('отвар: 3 травы и 1 вода, 15 секунд; аптечка: 2 бинта и 1 отвар, 10 секунд', () => {
    const r = setup();
    r.store = { H: 3, q: 1 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 1, 1)).toBe('ok');
    expect(r.store).toEqual({});
    run(r, 14_500);
    expect(r.apoth.d[1]).toBe(0);
    run(r, 700);
    expect(r.apoth.d[1]).toBe(1);
    r.store = { Y: 2, D: 1 };
    expect(r.use('b', APOTHECARY_SITE, 'P', 2, 1)).toBe('ok');
    expect(r.store).toEqual({});
    run(r, 10_300);
    expect(r.apoth.d[2]).toBe(1);
  });

  it('не хватает ресурсов - отказ без списания; неверные данные отвергаются', () => {
    const r = setup();
    r.store = { H: 2, q: 5, l: 1 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 1, 1)).toBe('poor');
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('poor');
    expect(r.use('a', APOTHECARY_SITE, 'P', 2, 1)).toBe('poor');
    expect(r.store).toEqual({ H: 2, q: 5, l: 1 });
    for (const bad of [[-1, 1], [3, 1], [0, 0], [0, 1.5], [0, APOTHECARY.maxBatch + 1], ['0', 1], [0, '1'], [0, NaN]]) {
      expect(r.use('a', APOTHECARY_SITE, 'P', bad[0], bad[1])).toBe('bad');
    }
    expect(r.store).toEqual({ H: 2, q: 5, l: 1 });
    expect(r.apoth.q).toEqual([]);
  });

  it('партия на несколько единиц требует ингредиенты на все, очередь ограничена', () => {
    const r = setup();
    r.store = { l: 7 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 4)).toBe('poor');
    expect(r.store.l).toBe(7);
    r.store = { l: 200 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 10)).toBe('ok');
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 10)).toBe('ok');
    expect(r.apoth.q).toEqual([[0, 20]]);
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('cap');
    expect(r.store.l).toBe(200 - 40);
  });

  it('далеко от лавки и без постройки - нельзя', () => {
    const r = setup();
    r.store = { l: 10 };
    r.players[0].x = AP.x + 600;
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('far');
    const r2 = setup(26, false);
    r2.store = { l: 10 };
    expect(r2.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('locked');
    run(r2, 8000);
    expect(r2.apoth.d).toEqual([0, 0, 0]);
  });

  it('забрать в рюкзак: по месту в рюкзаке, без дублирования между игроками', () => {
    const r = setup();
    r.apoth.d = [3, 0, 0];
    const [a, b] = r.players;
    a.carry = new Array(r.capacity() - 1).fill('w');
    expect(r.use('a', APOTHECARY_SITE, 'N', 0, 3)).toBe('ok');
    expect(a.carry.filter((c) => c === 'Y').length).toBe(1);
    expect(r.apoth.d[0]).toBe(2);
    expect(r.use('a', APOTHECARY_SITE, 'N', 0, 3)).toBe('cap');
    expect(r.use('b', APOTHECARY_SITE, 'N', 0, 5)).toBe('ok');
    expect(b.carry.filter((c) => c === 'Y').length).toBe(2);
    expect(r.apoth.d[0]).toBe(0);
    expect(r.use('b', APOTHECARY_SITE, 'N', 0, 1)).toBe('none');
    expect(r.use('b', APOTHECARY_SITE, 'N', 7, 1)).toBe('bad');
  });

  it('на общий склад: всё или один вид; если склад полон - остаётся в лавке', () => {
    const r = setup();
    r.apoth.d = [2, 1, 1];
    expect(r.use('a', APOTHECARY_SITE, 'O', 1)).toBe('ok');
    expect(r.store.D).toBe(1);
    expect(r.apoth.d).toEqual([2, 0, 1]);
    expect(r.use('a', APOTHECARY_SITE, 'O')).toBe('ok');
    expect(r.store).toMatchObject({ D: 1, Y: 2, K: 1 });
    expect(r.apoth.d).toEqual([0, 0, 0]);
    expect(r.use('a', APOTHECARY_SITE, 'O')).toBe('none');
    // склад почти полон: влезает часть
    r.apoth.d = [3, 0, 0];
    r.store = { w: r.storeCap() - 1 };
    expect(r.use('a', APOTHECARY_SITE, 'O')).toBe('ok');
    expect(r.store.Y).toBe(1);
    expect(r.apoth.d[0]).toBe(2);
    expect(storeSize(r)).toBe(r.storeCap());
    expect(r.use('a', APOTHECARY_SITE, 'O')).toBe('cap');
    expect(r.apoth.d[0]).toBe(2);
  });

  it('готовых одного вида не больше readyMax: голова очереди ждёт', () => {
    const r = setup();
    r.apoth.d = [APOTHECARY.readyMax, 0, 0];
    r.apoth.q = [[0, 2]];
    run(r, 12_000);
    expect(r.apoth.d[0]).toBe(APOTHECARY.readyMax);
    expect(r.apoth.q).toEqual([[0, 2]]);
    r.store = { l: 4 };
    expect(r.use('a', APOTHECARY_SITE, 'P', 0, 1)).toBe('cap');
  });
});

describe('Лечение жителей в домике', () => {
  const setupHouse = () => {
    const r = setup();
    atHouse(r);
    return r;
  };
  it('лекарство списывается со склада, здоровье растёт не выше максимума, статистика и событие обновляются', () => {
    const r = setupHouse();
    const res = resident(r, 1);
    r.store = { Y: 1, K: 1 };
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('ok');
    expect(res.hp).toBe(3);
    expect(r.store).toEqual({ K: 1 });
    const ev = events(r).find((e) => e[0] === 'Rh');
    expect(ev).toEqual(['Rh', res.id, 3, 2]);
    // аптечка лечит 8, но максимум взрослого - 4: излишек не тратится сверх
    expect(r.use('a', 0, 'L', res.id, 'K')).toBe('ok');
    expect(res.hp).toBe((r as any).resMax(res));
    expect(r.store).toEqual({});
    expect(events(r).filter((e) => e[0] === 'Rh').pop()).toEqual(['Rh', res.id, 4, 1]);
  });

  it('здорового лечить нельзя и ничего не списывается; без лекарств - none', () => {
    const r = setupHouse();
    const res = resident(r, 4);
    r.store = { Y: 2 };
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('bad');
    expect(r.store).toEqual({ Y: 2 });
    res.hp = 2;
    expect(r.use('a', 0, 'L', res.id, 'D')).toBe('none');
    expect(r.use('a', 0, 'L', res.id, 'w')).toBe('bad');
    expect(r.use('a', 0, 'L', res.id, 'z')).toBe('bad');
    expect(r.use('a', 0, 'L', 'x', 'Y')).toBe('bad');
    expect(res.hp).toBe(2);
  });

  it('только жителя этого дома и не унесённого', () => {
    const r = setupHouse();
    r.sites[3] = { have: {}, built: true, level: 1, stock: 0 };
    const res = resident(r, 1, 3);
    r.store = { Y: 2 };
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('bad');
    atHouse(r, 3);
    expect(r.use('a', 3, 'L', res.id, 'Y')).toBe('ok');
    atHouse(r, 0);
    const away = resident(r, 1, 0);
    away.st = 2;
    expect(r.use('a', 0, 'L', away.id, 'Y')).toBe('bad');
    expect(away.hp).toBe(1);
    expect(r.store.Y).toBe(1);
  });

  it('раненый житель встаёт, когда здоровье выше критического', () => {
    const r = setupHouse();
    const res = resident(r, 1);
    res.st = RES_WOUNDED;
    res.until = r.time + 60_000;
    r.store = { Y: 1 };
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('ok');
    expect(res.st).toBe(RES_OK);
    expect(events(r).some((e) => e[0] === 'v' && e[1] === res.id)).toBe(true);
  });

  it('два игрока подряд не тратят одно лекарство дважды', () => {
    const r = setupHouse();
    const res = resident(r, 1);
    r.store = { Y: 1 };
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('ok');
    expect(r.use('b', 0, 'L', res.id, 'Y')).toBe('none');
    expect(res.hp).toBe(3);
  });

  it('погибший игрок и далеко от дома - нельзя', () => {
    const r = setupHouse();
    const res = resident(r, 1);
    r.store = { Y: 3 };
    r.players[0].deadUntil = r.time + 5000;
    expect(r.use('a', 0, 'L', res.id, 'Y')).toBe('bad');
    r.players[1].x = 5;
    r.players[1].y = 5;
    expect(r.use('b', 0, 'L', res.id, 'Y')).toBe('far');
    expect(r.store.Y).toBe(3);
  });
});

describe('Лечение игроков из рюкзака', () => {
  it('расходует предмет, лечит не выше максимума, шлёт события для частиц и числа', () => {
    const r = setup();
    const a = r.players[0];
    a.hp = 3;
    a.carry = ['w', 'Y', 'K'];
    expect(r.eat('a', 'Y')).toBe('ok');
    expect(a.hp).toBe(5);
    expect(a.carry).toEqual(['w', 'K']);
    expect(events(r).some((e) => e[0] === 'H' && e[2] === 5)).toBe(true);
    expect(events(r).find((e) => e[0] === 'Hl')).toEqual(['Hl', 0, 2, 'Y']);
    expect(r.eat('a', 'K')).toBe('ok');
    expect(a.hp).toBe(KINGDOM.player.maxHp);
    expect(a.carry).toEqual(['w']);
    expect(events(r).filter((e) => e[0] === 'Hl').pop()).toEqual(['Hl', 0, 5, 'K']);
  });

  it('при полном здоровье не используется и не расходуется; без предмета - none; мёртвым нельзя', () => {
    const r = setup();
    const a = r.players[0];
    a.carry = ['Y'];
    expect(a.hp).toBe(KINGDOM.player.maxHp);
    expect(r.eat('a', 'Y')).toBe('bad');
    expect(a.carry).toEqual(['Y']);
    a.hp = 2;
    expect(r.eat('a', 'D')).toBe('none');
    a.deadUntil = r.time + 3000;
    expect(r.eat('a', 'Y')).toBe('bad');
    expect(a.carry).toEqual(['Y']);
    expect(a.hp).toBe(2);
  });

  it('лекарство не лечит другого игрока и не пропадает при чужом использовании', () => {
    const r = setup();
    const [a, b] = r.players;
    a.hp = 2;
    b.hp = 2;
    a.carry = ['Y'];
    expect(r.eat('b', 'Y')).toBe('none');
    expect(b.hp).toBe(2);
    expect(a.carry).toEqual(['Y']);
  });

  it('еда по-прежнему лечит как раньше', () => {
    const r = setup();
    const a = r.players[0];
    a.hp = 4;
    a.carry = ['r'];
    expect(r.eat('a', 'r')).toBe('ok');
    expect(a.hp).toBe(8);
  });
});

describe('Лечебные травы', () => {
  const nodes = generateMap(31).nodes;

  it('места детерминированы, не пересекаются со зданиями, огородом и грибами, не выходят за остров', () => {
    const spots = herbSpots(nodes);
    expect(spots.length).toBeGreaterThanOrEqual(HERB.count - 4);
    expect(herbSpots(nodes)).toEqual(spots);
    const mush = mushroomSpots(nodes);
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(60);
      expect(s.x).toBeLessThan(1540);
      expect(s.y).toBeGreaterThan(60);
      expect(s.y).toBeLessThan(1540);
      for (const d of SITES) if (d.territory === 0) expect(Math.hypot(d.x - s.x, d.y - s.y)).toBeGreaterThan(100);
      for (const m of mush) expect(Math.hypot(m.x - s.x, m.y - s.y)).toBeGreaterThan(40);
      for (let i = 0; i < GARDEN.beds; i++) expect(Math.hypot(bedPos(i).x - s.x, bedPos(i).y - s.y)).toBeGreaterThan(50);
    }
  });

  it('собираются вручную рядом, расходуют место в рюкзаке и отрастают со временем', () => {
    const r = setup();
    const spot = (r as any).herbSpotsList()[0];
    const a = r.players[0];
    a.x = spot.x;
    a.y = spot.y;
    r.setAutoGather('a', false);
    for (const n of (r as any).activeNodes) (r as any).res[n] = 0;
    expect(r.gatherNow('a')).toBe('ok');
    expect(a.carry).toEqual(['H']);
    expect(events(r).some((e) => e[0] === 'Hb' && e[1] === 0)).toBe(true);
    run(r, 800);
    expect(r.gatherNow('a')).toBe('none');
    run(r, HERB.regrowMs + 1000);
    expect(r.gatherNow('a')).toBe('ok');
    expect(a.carry).toEqual(['H', 'H']);
  });

  it('до главы 26 не растут', () => {
    const r = setup(25, false);
    const spot = (r as any).herbSpotsList()[0];
    r.players[0].x = spot.x;
    r.players[0].y = spot.y;
    for (const n of (r as any).activeNodes) (r as any).res[n] = 0;
    expect(r.gatherNow('a')).toBe('none');
    expect(r.players[0].carry).toEqual([]);
  });

  it('выращиваются на грядке: посадка из семян, урожай травами и семенами', () => {
    const r = setup();
    r.sites[16] = { have: {}, built: true, level: 1, stock: 0 };
    r.gtools = 7;
    const a = r.players[0];
    a.x = 1494;
    a.y = 1166;
    a.carry = ['e'];
    expect(r.use('a', 16, 'T', 0)).toBe('ok');
    expect(r.use('a', 16, 'S', 0, GARDEN.herbCrop)).toBe('ok');
    expect(r.use('a', 16, 'S', 1, GARDEN.herbCrop + 1)).toBe('bad');
    r.beds[0].g = GARDEN.growMs[GARDEN.herbCrop];
    expect(r.use('a', 16, 'V', 0)).toBe('ok');
    expect(a.carry.filter((c) => c === 'H').length).toBe(3);
    expect(a.carry.filter((c) => c === 'e').length).toBe(1);
  });

  it('до главы 26 травы на грядку не посадить', () => {
    const r = setup(25, false);
    r.sites[16] = { have: {}, built: true, level: 1, stock: 0 };
    r.gtools = 7;
    const a = r.players[0];
    a.x = 1494;
    a.y = 1166;
    a.carry = ['e'];
    r.use('a', 16, 'T', 0);
    expect(r.use('a', 16, 'S', 0, GARDEN.herbCrop)).toBe('bad');
  });
});

describe('Лавка: сохранение и совместимость', () => {
  it('очередь, прогресс, готовое и травы переживают перезапуск', () => {
    const r = setup();
    r.store = { l: 20 };
    r.use('a', APOTHECARY_SITE, 'P', 0, 3);
    run(r, 7000);
    r.apoth.d[2] = 4;
    (r as any).herbAt[2] = r.time + 50_000;
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.apoth.q).toEqual([[0, 2]]);
    const again = KingdomRoom.restore(saved, () => 0.1);
    expect(again.apoth.q).toEqual([[0, 2]]);
    expect(again.apoth.d).toEqual([1, 0, 4]);
    expect(Math.round(again.apoth.p)).toBeGreaterThan(1500);
    expect((again as any).herbAt[2]).toBeGreaterThan(40_000);
    expect(again.welcome('a').apoth).toEqual([[[0, 2]], Math.round(again.apoth.p), [1, 0, 4]]);
    again.setOnline('a', true);
    run(again, 6000);
    expect(again.apoth.d[0]).toBeGreaterThanOrEqual(2);
  });

  it('старое сохранение без лавки и трав грузится, площадка добавляется в конец', () => {
    const r = setup();
    const old = JSON.parse(JSON.stringify(r.serialize()));
    delete old.apoth;
    delete old.herb;
    old.sites = old.sites.slice(0, APOTHECARY_SITE);
    const legacy = KingdomRoom.restore(old, () => 0.1);
    expect(legacy.sites.length).toBe(SITES.length);
    expect(legacy.sites[APOTHECARY_SITE].built).toBe(false);
    expect(legacy.apoth).toEqual({ q: [], p: 0, d: [0, 0, 0] });
    expect(legacy.welcome('a').apoth).toEqual([[], 0, [0, 0, 0]]);
  });

  it('повреждённые данные лавки не ломают загрузку и не превышают пределы', () => {
    const r = setup();
    const bad = JSON.parse(JSON.stringify(r.serialize()));
    bad.apoth = { q: [[9, 5], [0, -3], ['x', 2], [1, 999], null, [0, 3]], p: 'abc', d: [999, -5, 'z'] };
    const again = KingdomRoom.restore(bad, () => 0.1);
    const total = again.apoth.q.reduce((a: number, [, n]: number[]) => a + n, 0);
    expect(total).toBeLessThanOrEqual(APOTHECARY.queueMax);
    expect(again.apoth.q.every(([id]) => id >= 0 && id < MEDICINES.length)).toBe(true);
    expect(again.apoth.d).toEqual([APOTHECARY.readyMax, 0, 0]);
    expect(again.apoth.p).toBe(0);
  });

  it('карта уже созданных королевств не меняется: лишь узлы под площадкой выключены', () => {
    const m = generateMap(4242);
    const near = m.nodes.filter((n) => n.t === AP.territory && Math.hypot(n.x - AP.x, n.y - AP.y) < 105);
    expect(near.every((n) => n.cleared)).toBe(true);
    expect(near.every((n) => !nodeActive(n, 99))).toBe(true);
  });

  it('склад принимает лекарства из рюкзака; рынок и еда их не затрагивают', () => {
    const r = setup();
    r.players[0].carry = ['Y', 'D', 'H'];
    r.players[0].x = SITES[1].x;
    r.players[0].y = SITES[1].y;
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.store).toMatchObject({ Y: 1, D: 1, H: 1 });
    expect((r as any).foodTotal()).toBe(0);
  });
});
