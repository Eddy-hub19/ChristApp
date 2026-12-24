import {
  BOAT_BERTHS,
  CART,
  DOCK_SITE,
  GOLD,
  GOLD_SPOTS,
  KINGDOM,
  LANDINGS,
  MARKET,
  MINE_ENTRANCE,
  MOUNTAIN,
  PIER,
  RIVER,
  SITES,
  SMELTER,
  SMELTER_SITE,
  SOLID_RADIUS,
  SPAWN,
  STORE_BUILT,
  STORE_CATEGORY,
  STORE_RES,
  TERRITORIES,
  WINGS,
  goldSpots,
  maxLevelOf,
  siteCostCodes,
  type GoldSpot,
} from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { airOk, boatObstacles, boatPath, boatPositionClear, generateMap, inWater, insideRects, landingGeom, nodeActive, openLandings, riverRects, territoryAt, walkRects } from './kingdom.map';
import { herbSpots } from './kingdom.island';

const DT = 1000 / KINGDOM.tickHz;
const SM = SITES[SMELTER_SITE];
const T10 = TERRITORIES[MOUNTAIN.territory];
const LAND = LANDINGS.find((l) => l.territory === MOUNTAIN.territory)!;

function setup(chapter = 27, mode: 'solo' | 'coop' = 'coop', built = true) {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  for (const id of [0, 1]) r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
  r.sites[SMELTER_SITE] = { have: {}, built, level: 1, stock: 0 };
  r.tools[2] = 1;
  for (const id of [10, DOCK_SITE]) {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  }
  r.clockBase = 12 * 30_000;
  (r as any).refreshWalk();
  for (const p of r.players) {
    p.x = SM.x + 20;
    p.y = SM.y + 70;
  }
  return r;
}
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    each?.();
    r.step(DT);
    for (const p of r.players) p.hp = 10;
  }
};
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const events = (r: KingdomRoom) => (r as any).events as any[][];
const atSpot = (r: KingdomRoom, i: number, uid = 'a') => put(r, uid, GOLD_SPOTS[i].x + 6, GOLD_SPOTS[i].y + 24);
const storeSize = (r: KingdomRoom) => Object.values(r.store).reduce((a, n) => a + n, 0);
const count = (r: KingdomRoom, uid: string, code: string) => r.players[r.slotOf(uid)].carry.filter((c) => c === code).length;

describe('Горный остров: территория и геометрия', () => {
  it('территория 10: глава 27, 600x600, без моста, дописана в конец', () => {
    expect(MOUNTAIN).toEqual({ territory: 10, chapter: 27 });
    expect(TERRITORIES.length).toBeGreaterThan(MOUNTAIN.territory);
    expect(T10.id).toBe(10);
    expect(T10.chapter).toBe(27);
    expect(T10.bridge).toBeUndefined();
    expect(T10.rect.x1 - T10.rect.x0).toBe(600);
    expect(T10.rect.y1 - T10.rect.y0).toBe(600);
    expect(T10.spawns).toEqual([]);
  });

  it('не пересекается с другими территориями и мостами; между островами остаётся проход для лодок', () => {
    for (const t of TERRITORIES) {
      if (t.id === T10.id) continue;
      const a = T10.rect;
      const b = t.rect;
      const gapX = Math.max(b.x0 - a.x1, a.x0 - b.x1);
      const gapY = Math.max(b.y0 - a.y1, a.y0 - b.y1);
      expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(160);
      if (t.bridge) {
        const r = t.bridge.rect;
        const overlap = r.x0 < a.x1 && r.x1 > a.x0 && r.y0 < a.y1 && r.y1 > a.y0;
        expect(overlap).toBe(false);
      }
    }
  });

  it('разлив обтекает остров полосой halo: вода есть со всех сторон с главы 27, до неё - нет', () => {
    const R = T10.rect;
    const ring: [number, number][] = [
      [R.x0 - RIVER.halo / 2, (R.y0 + R.y1) / 2],
      [R.x1 + RIVER.halo / 2, (R.y0 + R.y1) / 2],
      [(R.x0 + R.x1) / 2, R.y1 + RIVER.halo / 2],
    ];
    for (const [x, y] of ring) {
      expect(inWater(27, x, y)).toBe(true);
    }
    // на самом острове воды нет
    expect(inWater(27, (R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2)).toBe(false);
    for (const rect of riverRects(27)) {
      const overlaps = rect.x0 < R.x1 && rect.x1 > R.x0 && rect.y0 < R.y1 && rect.y1 > R.y0;
      expect(overlaps).toBe(false);
    }
  });

  it('причал: мини-причал LANDINGS[10] на южном берегу, настил по воде, проём в заборе, открыт с главы 27', () => {
    expect(LAND).toMatchObject({ id: 10, edge: 's' });
    expect(openLandings(26).some((l) => l.id === LAND.id)).toBe(false);
    expect(openLandings(27).some((l) => l.id === LAND.id)).toBe(true);
    const g = landingGeom(LAND);
    expect(inWater(27, g.tip.x, g.tip.y)).toBe(true);
    expect(insideRects(g.tip.x, g.tip.y, walkRects(27))).toBe(true);
    expect(insideRects(g.tip.x, g.tip.y, walkRects(26))).toBe(false);
    expect(territoryAt(g.tip.x, g.tip.y)).toBe(MOUNTAIN.territory);
    // лодка не заходит на настил, но подплыть вплотную можно
    const obstacles = boatObstacles(27, true);
    expect(boatPositionClear(g.tip.x, g.tip.y, obstacles, 27)).toBe(false);
    expect(boatPositionClear(g.tip.x, g.tip.y + 60, obstacles, 27)).toBe(true);
  });

  it('по воде от главного причала есть путь к острову (и обратно)', () => {
    const g = landingGeom(LAND);
    const obstacles = boatObstacles(27, true);
    const there = boatPath(27, obstacles, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y, g.tip.x, g.tip.y + 60);
    expect(there).not.toBeNull();
    const back = boatPath(27, obstacles, g.tip.x, g.tip.y + 60, BOAT_BERTHS[0].x, BOAT_BERTHS[0].y);
    expect(back).not.toBeNull();
    // каждый узел пути в воде и вне препятствий
    for (const q of there!.slice(0, -1)) expect(boatPositionClear(q.x, q.y, obstacles, 27)).toBe(true);
  });

  it('вход в шахту, жилы и плавильня лежат на суше своих территорий', () => {
    const walk = walkRects(27);
    expect(insideRects(MINE_ENTRANCE.x, MINE_ENTRANCE.y, walk)).toBe(true);
    expect(territoryAt(MINE_ENTRANCE.x, MINE_ENTRANCE.y)).toBe(MOUNTAIN.territory);
    for (const s of goldSpots().filter((x) => x.area === 'surface')) {
      expect(insideRects(s.x, s.y, walk)).toBe(true);
      expect(territoryAt(s.x, s.y)).toBe(MOUNTAIN.territory);
      // жила не у самого входа и не у края забора
      expect(Math.hypot(s.x - MINE_ENTRANCE.x, s.y - MINE_ENTRANCE.y)).toBeGreaterThan(MINE_ENTRANCE.r);
    }
    for (let i = 0; i < GOLD_SPOTS.length; i++) for (let j = i + 1; j < GOLD_SPOTS.length; j++) expect(Math.hypot(GOLD_SPOTS[i].x - GOLD_SPOTS[j].x, GOLD_SPOTS[i].y - GOLD_SPOTS[j].y)).toBeGreaterThan(90);
  });

  it('карта уже созданных королевств не меняется: горный остров без узлов, плавильня лишь выключает узлы рядом', () => {
    for (const seed of [1, 99, 12345]) {
      const m = generateMap(seed);
      expect(m.nodes.some((n) => n.t === MOUNTAIN.territory)).toBe(false);
      for (const n of m.nodes) if (Math.hypot(n.x - SM.x, n.y - SM.y) < 105 && n.t === 0) expect(nodeActive(n, 99)).toBe(false);
    }
  });
});

describe('Горный остров: лодки, высадка, крылья, тележка', () => {
  it('на лодке до острова, высадка на причал, прогулка по острову и возвращение на лодку', () => {
    const r = setup(27);
    (r as any).structInit(DOCK_SITE);
    (r as any).refreshWalk();
    r.rod = true;
    r.store = { w: 200, s: 200, f: 200 };
    const dock = SITES[DOCK_SITE];
    put(r, 'a', PIER.x, dock.y + 60);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    expect(r.boardToggle('a')).toBe('ok');
    const g = landingGeom(LAND);
    const goal = { x: g.tip.x, y: g.tip.y + 60 };
    const route = boatPath(27, boatObstacles(27, true), r.boat.x, r.boat.y, goal.x, goal.y)!;
    for (const q of route) {
      let t = 0;
      for (; t < 120_000 && Math.hypot(q.x - r.boat.x, q.y - r.boat.y) > 20; t += DT) {
        r.setInput('a', Math.atan2(q.y - r.boat.y, q.x - r.boat.x), 1);
        r.step(DT);
        r.players[0].hp = 10;
      }
      expect(t).toBeLessThan(120_000);
    }
    r.setInput('a', 0, 0);
    run(r, 200);
    expect(Math.hypot(goal.x - r.boat.x, goal.y - r.boat.y)).toBeLessThan(40);
    expect(r.boardToggle('a')).toBe('ok');
    const p = r.players[0];
    expect(p.boat).toBe(0);
    expect(territoryAt(p.x, p.y)).toBe(MOUNTAIN.territory);
    // по острову к шахте: идём на север
    run(r, 3000, () => r.setInput('a', -Math.PI / 2, 1));
    r.setInput('a', 0, 0);
    expect(p.y).toBeLessThan(g.tip.y - 150);
    expect(insideRects(p.x, p.y, walkRects(27))).toBe(true);
    // лодка у причала не уплывает, пока игрок на острове, даже далеко от неё
    put(r, 'a', MINE_ENTRANCE.x, MINE_ENTRANCE.y + 90);
    run(r, 40_000);
    expect(Math.hypot(goal.x - r.boat.x, goal.y - r.boat.y)).toBeLessThan(60);
    // возвращение: к лодке и посадка
    put(r, 'a', g.tip.x, g.tip.y - 10);
    expect(r.boardToggle('a')).toBe('ok');
    expect(p.boat).toBeGreaterThan(0);
  });

  it('брошенная лодка сама не плывёт, а по кнопке возвращается к причалу (по воде, вокруг суши)', () => {
    const r = setup(27, 'solo');
    (r as any).refreshWalk();
    r.rod = true;
    r.store = { w: 200, s: 200, f: 200 };
    put(r, 'a', PIER.x, SITES[DOCK_SITE].y + 60);
    expect(r.use('a', DOCK_SITE, 'B')).toBe('ok');
    const g = landingGeom(LAND);
    Object.assign(r.boat, { x: g.tip.x, y: g.tip.y + 60 });
    put(r, 'a', SPAWN.x, SPAWN.y);
    run(r, 60_000);
    expect(r.boats[0].back).toBeNull();
    expect(r.callBoats('a')).toBe('ok');
    run(r, 180_000);
    expect(Math.hypot(r.boat.x - BOAT_BERTHS[0].x, r.boat.y - BOAT_BERTHS[0].y)).toBeLessThan(60);
  });

  it('крылья: над островом, берегом и водой летать можно, за краем карты и в закрытой главе - нет', () => {
    const walk27 = walkRects(27);
    const c = { x: (T10.rect.x0 + T10.rect.x1) / 2, y: (T10.rect.y0 + T10.rect.y1) / 2 };
    expect(airOk(27, walk27, c.x, c.y)).toBe(true);
    expect(airOk(27, walk27, T10.rect.x1 + 100, c.y)).toBe(true);
    expect(airOk(27, walk27, c.x, T10.rect.y1 + 100)).toBe(true);
    expect(airOk(27, walk27, 5200, c.y)).toBe(false);
    expect(airOk(26, walkRects(26), c.x, c.y)).toBe(false);
    // полёт с острова к дальнему краю не выводит за допустимую область
    const r = setup(27, 'solo');
    r.setPerks('a', 0, 1, 0, true);
    r.setWings('a', true);
    put(r, 'a', c.x, c.y);
    expect(r.takeoff('a')).toBe('ok');
    const p = r.players[0];
    run(r, WINGS.maxMs - 500, () => r.setInput('a', 0, 1));
    expect(airOk(27, walk27, p.x, p.y)).toBe(true);
    expect(p.x).toBeGreaterThan(c.x);
  });

  it('тележка перевозит золотую руду и слитки: загрузка со склада, разгрузка, лимит 30', () => {
    const r = setup(27, 'solo');
    (r as any).mkCart?.();
    const spec = CART;
    expect(spec.cap).toBe(30);
    expect(STORE_RES.G.unlockChapter).toBe(27);
    expect(STORE_RES.B.unlockChapter).toBe(27);
    const cart = { x: SITES[1].x + 120, y: SITES[1].y, ang: 0, cargo: [] as string[] };
    (r as any).cart = cart;
    put(r, 'a', cart.x, cart.y);
    r.store = { G: 20, B: 25 };
    expect(r.use('a', 1, 'c+', 'G')).toBe('ok');
    expect(cart.cargo.filter((c) => c === 'G')).toHaveLength(20);
    expect(r.use('a', 1, 'c+', 'B')).toBe('ok');
    expect(cart.cargo).toHaveLength(30);
    expect(r.store).toEqual({ B: 15 });
    expect(r.use('a', 1, 'c-', 'G')).toBe('ok');
    expect(r.store.G).toBe(20);
    expect(count(r, 'a', 'G') + (r.store.G ?? 0)).toBeGreaterThanOrEqual(20);
  });

  it('на горном острове не работают лисьи механики: остров лисиц не оживает, смерть возвращает домой', () => {
    const r = setup(27, 'solo');
    put(r, 'a', MINE_ENTRANCE.x, MINE_ENTRANCE.y + 100);
    run(r, 2000);
    expect((r as any).foxReady).toBe(false);
    expect((r as any).foxLive).toBe(false);
    expect((r as any).onIsle(r.players[0])).toBe(false);
    const p = r.players[0];
    (r as any).respawn(p);
    expect(Math.hypot(p.x - SPAWN.x, p.y - SPAWN.y)).toBeLessThan(80);
  });
});

describe('Золотая руда: добыча киркой', () => {
  it('ресурсы G и B: глава 27, категория «металлы», в обмене на рынке и в рубинах не участвуют', () => {
    expect(STORE_RES.G).toEqual({ unlockChapter: 27 });
    expect(STORE_RES.B).toEqual({ unlockChapter: 27 });
    expect(STORE_CATEGORY.G).toBe('metal');
    expect(STORE_CATEGORY.B).toBe('metal');
    expect(Object.keys(MARKET.value)).not.toContain('G');
    expect(Object.keys(MARKET.value)).not.toContain('B');
    const r = setup(27);
    r.sites[12] = { have: {}, built: true, level: 1, stock: 0 };
    r.store = { G: 10, B: 10, w: 10 };
    put(r, 'a', SITES[12].x, SITES[12].y + 40);
    for (const pair of ['Gw', 'wG', 'Bs', 'sB', 'GB', 'Bi']) expect(r.use('a', 12, 'x', pair, 1)).toBe('bad');
    expect(r.store).toEqual({ G: 10, B: 10, w: 10 });
  });

  it('с киркой: руда падает в рюкзак, запас жилы убывает, событие Au и счётчик главы', () => {
    const r = setup();
    atSpot(r, 0);
    run(r, 700);
    expect(count(r, 'a', GOLD.code)).toBeGreaterThanOrEqual(1);
    const got = count(r, 'a', GOLD.code);
    expect(r.goldRes[0]).toBe(GOLD_SPOTS[0].cap - got);
    expect(r.stats.gold).toBe(got);
    const au = events(r).filter((e) => e[0] === 'Au');
    expect(au.length).toBe(got);
    expect(au[0]).toEqual(['Au', 0, 0, GOLD_SPOTS[0].cap - 1, GOLD.regenMs]);
    expect(r.welcome('a').gold[0][0]).toBe(r.goldRes[0]);
  });

  it('без кирки золото не добывается; кирка уровня 1 нужна и для ручной добычи', () => {
    const r = setup();
    r.tools[2] = 0;
    atSpot(r, 1);
    run(r, 3000);
    expect(count(r, 'a', GOLD.code)).toBe(0);
    expect(r.goldRes[1]).toBe(GOLD_SPOTS[1].cap);
    expect(r.gatherNow('a')).toBe('locked');
    expect(r.stats.gold).toBe(0);
  });

  it('до главы 27 месторождения закрыты', () => {
    const r = setup(26, 'coop');
    atSpot(r, 0);
    run(r, 3000);
    expect(count(r, 'a', GOLD.code)).toBe(0);
    expect(r.goldRes[0]).toBe(GOLD_SPOTS[0].cap);
  });

  it('запас жилы ограничен, добыча идёт медленнее руды, рюкзак не переполняется', () => {
    const r = setup();
    r.players[0].carry = [];
    atSpot(r, 2);
    run(r, 20_000);
    expect(count(r, 'a', GOLD.code)).toBe(GOLD_SPOTS[2].cap);
    expect(r.goldRes[2]).toBe(0);
    // интервал удара: медленнее руды в swingMul раз
    expect((r as any).gatherMs('ore') * GOLD.swingMul).toBeGreaterThan((r as any).gatherMs('ore'));
    // полный рюкзак - нет добычи
    const r2 = setup();
    r2.players[0].carry = new Array(r2.capacity()).fill('w');
    atSpot(r2, 0);
    run(r2, 3000);
    expect(r2.goldRes[0]).toBe(GOLD_SPOTS[0].cap);
    expect(r2.players[0].carry.length).toBe(r2.capacity());
  });

  it('кирка ускоряет добычу золота так же, как руды', () => {
    const slow = setup();
    const fast = setup();
    fast.tools[2] = 3;
    expect((fast as any).gatherMs('ore')).toBeLessThan((slow as any).gatherMs('ore'));
    for (const r of [slow, fast]) {
      r.players[0].carry = [];
      atSpot(r, 0);
      run(r, 450);
    }
    expect(count(fast, 'a', GOLD.code)).toBeGreaterThanOrEqual(count(slow, 'a', GOLD.code));
  });

  it('восстановление медленное: по единице раз в 240 с, а не весь запас сразу', () => {
    expect(GOLD.regenMs).toBe(240_000);
    expect(GOLD.regenMs).toBeGreaterThan(TERRITORIES.length * 0 + 70_000 * 3);
    const r = setup();
    atSpot(r, 3);
    r.players[0].carry = [];
    run(r, 8000);
    expect(r.goldRes[3]).toBe(0);
    // кирку убираем: пусть восстанавливается без вмешательства
    put(r, 'a', SPAWN.x, SPAWN.y);
    run(r, 230_000);
    expect(r.goldRes[3]).toBe(0);
    run(r, 14_000);
    expect(r.goldRes[3]).toBe(1);
    expect(events(r).some((e) => e[0] === 'Au' && e[1] === -1 && e[2] === 3 && e[3] === 1 && e[4] === GOLD.regenMs)).toBe(true);
    run(r, 240_000);
    expect(r.goldRes[3]).toBe(2);
    run(r, 2 * 240_000 + 1000);
    expect(r.goldRes[3]).toBe(GOLD_SPOTS[3].cap);
    run(r, 300_000);
    expect(r.goldRes[3]).toBe(GOLD_SPOTS[3].cap);
  });

  it('баланс: 150 руды с одних поверхностных жил за полчаса не набрать - нужна шахта', () => {
    const surface = GOLD_SPOTS.filter((s) => s.area === 'surface');
    const initial = surface.reduce((n, s) => n + s.cap, 0);
    const perHalfHour = surface.length * Math.floor((30 * 60_000) / GOLD.regenMs);
    expect(initial + perHalfHour).toBeLessThan(150);
    // но и одной шахты мало: поверхность даёт заметную часть
    expect(initial).toBeGreaterThanOrEqual(20);
  });

  it('два игрока у одной жилы: единицы не дублируются, сумма сходится с запасом', () => {
    const r = setup();
    r.goldRes[0] = 1;
    r.goldAt[0] = r.time + GOLD.regenMs;
    atSpot(r, 0, 'a');
    atSpot(r, 0, 'b');
    for (const p of r.players) p.carry = [];
    run(r, 3000);
    expect(count(r, 'a', 'G') + count(r, 'b', 'G')).toBe(1);
    expect(r.goldRes[0]).toBe(0);
    expect(r.stats.gold).toBe(1);
  });

  it('руда со склада и рюкзака: кладётся на склад, берётся оттуда (категория металлов)', () => {
    const r = setup();
    put(r, 'a', SITES[1].x, SITES[1].y + 40);
    r.players[0].carry = ['G', 'G', 'B'];
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.store).toMatchObject({ G: 2, B: 1 });
    expect(r.use('a', 1, 't', 'G', 2)).toBe('ok');
    expect(count(r, 'a', 'G')).toBe(2);
    const old = setup(26);
    old.players[0].carry = ['G'];
    put(old, 'a', SITES[1].x, SITES[1].y + 40);
    old.use('a', 1, 'D');
    expect(old.store.G).toBeUndefined();
  });
});

describe('Шахта: флаг mineOpen и месторождения области mine', () => {
  const withMine = (fn: (spotIndex: number) => void) => {
    const spot: GoldSpot = { x: T10.rect.x0 + 40, y: T10.rect.y0 + 30, area: 'mine', cap: 3 };
    (GOLD_SPOTS as GoldSpot[]).push(spot);
    try {
      fn(GOLD_SPOTS.length - 1);
    } finally {
      (GOLD_SPOTS as GoldSpot[]).pop();
    }
  };

  it('по умолчанию шахта закрыта, на поверхности добыча доступна сразу', () => {
    const r = setup();
    expect(r.mineOpen).toBe(false);
    expect(r.welcome('a').mo).toBe(0);
    expect(r.goldOpen({ x: 0, y: 0, area: 'surface', cap: 1 })).toBe(true);
    expect(r.goldOpen({ x: 0, y: 0, area: 'mine', cap: 1 })).toBe(false);
  });

  it('шахтное месторождение закрыто, пока флаг не выставлен; после - добывается; повторный вызов ничего не меняет', () => {
    withMine((i) => {
      const r = setup();
      expect(r.goldRes[i]).toBe(3);
      put(r, 'a', GOLD_SPOTS[i].x + 6, GOLD_SPOTS[i].y + 24);
      run(r, 3000);
      expect(r.goldRes[i]).toBe(3);
      expect(count(r, 'a', 'G')).toBe(0);
      expect(r.setMineOpen(true)).toBe(true);
      expect(events(r).filter((e) => e[0] === 'Mo')).toEqual([['Mo', 1]]);
      expect(r.setMineOpen(true)).toBe(false);
      expect(events(r).filter((e) => e[0] === 'Mo')).toHaveLength(1);
      run(r, 3000);
      expect(count(r, 'a', 'G')).toBe(3);
      expect(r.goldRes[i]).toBe(0);
      expect(r.welcome('a').mo).toBe(1);
    });
  });

  it('флаг шахты сохраняется, старое сохранение без флага - закрыта; закрыть обратно можно, мусор отвергается', () => {
    const r = setup();
    r.setMineOpen(true);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.mine).toBe(1);
    expect(KingdomRoom.restore(saved).mineOpen).toBe(true);
    delete saved.mine;
    expect(KingdomRoom.restore(saved).mineOpen).toBe(false);
    saved.mine = 'yes';
    expect(KingdomRoom.restore(saved).mineOpen).toBe(false);
    expect(r.setMineOpen('x' as any)).toBe(false);
    expect(r.setMineOpen(false)).toBe(true);
    expect(r.mineOpen).toBe(false);
  });

  it('запас золота и таймер возврата переживают перезапуск; повреждённые данные не ломают загрузку', () => {
    const r = setup();
    atSpot(r, 0);
    r.players[0].carry = [];
    run(r, 2000);
    const left = r.goldRes[0];
    expect(left).toBeLessThan(GOLD_SPOTS[0].cap);
    put(r, 'a', SPAWN.x, SPAWN.y);
    run(r, 100_000);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.gold[0][0]).toBe(left);
    expect(saved.gold[0][1]).toBeGreaterThan(100_000);
    expect(saved.gold[0][1]).toBeLessThan(GOLD.regenMs);
    expect(saved.gold[1]).toEqual([GOLD_SPOTS[1].cap, 0]);
    const again = KingdomRoom.restore(saved);
    expect(again.goldRes[0]).toBe(left);
    expect(again.welcome('a').gold[0][0]).toBe(left);
    expect(again.welcome('a').gold[0][1]).toBeGreaterThan(100_000);
    // старое сохранение без поля: все жилы полные
    delete saved.gold;
    const old = KingdomRoom.restore(saved);
    expect(old.goldRes).toEqual(GOLD_SPOTS.map((s) => s.cap));
    // мусор
    saved.gold = [[99, 5], [-4, 'x'], 'zz', null, [NaN, NaN], [2], ...new Array(100).fill([1, 1])];
    const bad = KingdomRoom.restore(saved);
    expect(bad.goldRes).toHaveLength(GOLD_SPOTS.length);
    bad.goldRes.forEach((n, i) => {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(GOLD_SPOTS[i].cap);
    });
    expect(bad.goldRes[0]).toBe(GOLD_SPOTS[0].cap);
    expect(bad.goldRes[1]).toBe(0);
    saved.gold = 'abc';
    expect(KingdomRoom.restore(saved).goldRes).toEqual(GOLD_SPOTS.map((s) => s.cap));
  });
});

describe('Плавильня: площадка и постройка', () => {
  it('площадка 20: тип, глава 27, цена, на главном острове, вдали от других площадок, огорода и причала', () => {
    expect(SMELTER_SITE).toBe(20);
    expect(SM.type).toBe('smelter');
    expect(SM.chapter).toBe(27);
    expect(SM.territory).toBe(0);
    expect(SM.cost).toEqual({ wood: 180, stone: 250, iron: 80 });
    expect(SM.extra).toBeUndefined();
    expect(siteCostCodes(SM)).toEqual([['w', 180], ['s', 250], ['i', 80]]);
    expect(maxLevelOf('smelter')).toBe(1);
    expect(STORE_BUILT).toContain('smelter');
    expect(STORE_BUILT).toContain('townhall');
    expect(SOLID_RADIUS.smelter).toBeGreaterThan(0);
    for (const s of SITES) if (s.id !== SM.id && s.territory === 0) expect(Math.hypot(s.x - SM.x, s.y - SM.y)).toBeGreaterThan(150 + (s.type === 'townhall' ? 100 : 0));
    // площадки новых зданий не мешают друг другу
    expect(Math.hypot(SITES[19].x - SM.x, SITES[19].y - SM.y)).toBeGreaterThan(400);
  });

  it('строится со склада атомарно: не хватает - отказ без списания; хватает - стоит, склад уменьшился', () => {
    const r = setup(27, 'coop', false);
    r.store = { w: 179, s: 300, i: 100 };
    expect(r.use('a', SMELTER_SITE, 'H')).toBe('poor');
    expect(r.store).toEqual({ w: 179, s: 300, i: 100 });
    expect(r.sites[SMELTER_SITE].built).toBe(false);
    r.store = { w: 200, s: 260, i: 90, f: 3 };
    expect(r.use('a', SMELTER_SITE, 'H')).toBe('ok');
    expect(r.sites[SMELTER_SITE].built).toBe(true);
    expect(r.store).toEqual({ w: 20, s: 10, i: 10, f: 3 });
    expect(r.use('b', SMELTER_SITE, 'H')).toBe('bad');
  });

  it('до главы 27 нельзя; далеко - нельзя; соло - цена со скидкой', () => {
    const early = setup(26, 'coop', false);
    early.store = { w: 999, s: 999, i: 999 };
    expect(early.use('a', SMELTER_SITE, 'H')).toBe('locked');
    const far = setup(27, 'coop', false);
    far.store = { w: 999, s: 999, i: 999 };
    put(far, 'a', SM.x + 800, SM.y);
    expect(far.use('a', SMELTER_SITE, 'H')).toBe('far');
    const solo = setup(27, 'solo', false);
    solo.store = { w: 108, s: 150, i: 48 };
    expect(solo.use('a', SMELTER_SITE, 'H')).toBe('ok');
    expect(solo.store).toEqual({});
  });

  it('два игрока строят одновременно: списывается один раз', () => {
    const r = setup(27, 'coop', false);
    r.store = { w: 360, s: 500, i: 160 };
    expect(r.use('a', SMELTER_SITE, 'H')).toBe('ok');
    expect(r.use('b', SMELTER_SITE, 'H')).toBe('bad');
    expect(r.store).toEqual({ w: 180, s: 250, i: 80 });
  });

  it('плавильня в травах и узлах: деревья рядом выключены, травы не растут на площадке', () => {
    for (const seed of [1, 99, 12345]) {
      const nodes = generateMap(seed).nodes;
      for (const h of herbSpots(nodes)) expect(Math.hypot(h.x - SM.x, h.y - SM.y)).toBeGreaterThanOrEqual(120);
    }
  });
});

describe('Плавильня: производство', () => {
  it('3 руды + 2 дерева = 1 слиток за 12 секунд; партия списывается сразу, очередь идёт по времени', () => {
    expect(SMELTER).toMatchObject({ ms: 12_000, ore: 3, fuel: 2, queueMax: 20 });
    const r = setup();
    r.store = { G: 10, w: 10 };
    expect(r.use('a', SMELTER_SITE, 'P', 2)).toBe('ok');
    expect(r.store).toEqual({ G: 4, w: 6 });
    expect(r.smelt).toMatchObject({ q: 2, p: 0, d: 0 });
    run(r, 11_700);
    expect(r.smelt.d).toBe(0);
    run(r, 500);
    expect(r.smelt.d).toBe(1);
    expect(r.smelt.q).toBe(1);
    run(r, 12_200);
    expect(r.smelt).toMatchObject({ q: 0, d: 2 });
    expect(r.stats.ingot).toBe(2);
    expect(events(r).filter((e) => e[0] === 'Sm').pop()).toEqual(['Sm', 0, 0, 2]);
  });

  it('не хватает руды или дерева - отказ без списания; неверные данные - bad', () => {
    const r = setup();
    r.store = { G: 5, w: 10 };
    expect(r.use('a', SMELTER_SITE, 'P', 2)).toBe('poor');
    r.store = { G: 9, w: 3 };
    expect(r.use('a', SMELTER_SITE, 'P', 2)).toBe('poor');
    expect(r.store).toEqual({ G: 9, w: 3 });
    for (const bad of [0, -1, 1.5, SMELTER.maxBatch + 1, '1', NaN, null, undefined]) expect(r.use('a', SMELTER_SITE, 'P', bad as any)).toBe('bad');
    expect(r.store).toEqual({ G: 9, w: 3 });
    expect(r.smelt.q).toBe(0);
  });

  it('очередь ограничена, готовых не больше readyMax: голова очереди ждёт', () => {
    const r = setup();
    r.store = { G: 500, w: 500 };
    expect(r.use('a', SMELTER_SITE, 'P', 10)).toBe('ok');
    expect(r.use('a', SMELTER_SITE, 'P', 10)).toBe('ok');
    expect(r.use('a', SMELTER_SITE, 'P', 1)).toBe('cap');
    expect(r.smelt.q).toBe(20);
    expect(r.store).toEqual({ G: 500 - 60, w: 500 - 40 });
    const full = setup();
    full.store = { G: 30, w: 30 };
    full.smelt.d = SMELTER.readyMax;
    expect(full.use('a', SMELTER_SITE, 'P', 1)).toBe('cap');
    full.smelt.d = SMELTER.readyMax - 1;
    expect(full.use('a', SMELTER_SITE, 'P', 1)).toBe('ok');
    full.smelt.d = SMELTER.readyMax;
    run(full, 15_000);
    expect(full.smelt).toMatchObject({ q: 1, d: SMELTER.readyMax });
  });

  it('не построена, далеко или до главы 27 - нельзя; плавка без здания не идёт', () => {
    const r = setup(27, 'coop', false);
    r.store = { G: 9, w: 9 };
    expect(r.use('a', SMELTER_SITE, 'P', 1)).toBe('locked');
    r.smelt.q = 2;
    run(r, 14_000);
    expect(r.smelt.d).toBe(0);
    const far = setup();
    far.store = { G: 9, w: 9 };
    put(far, 'a', SM.x + 700, SM.y);
    expect(far.use('a', SMELTER_SITE, 'P', 1)).toBe('far');
    expect(far.use('a', SMELTER_SITE, 'N', 1)).toBe('far');
    expect(far.use('a', SMELTER_SITE, 'O')).toBe('far');
  });

  it('забрать в рюкзак: по месту, без дублирования между игроками; нечего - none; неверное - bad', () => {
    const r = setup();
    r.smelt.d = 3;
    const [a, b] = r.players;
    a.carry = new Array(r.capacity() - 1).fill('w');
    expect(r.use('a', SMELTER_SITE, 'N', 3)).toBe('ok');
    expect(count(r, 'a', 'B')).toBe(1);
    expect(r.smelt.d).toBe(2);
    expect(r.use('a', SMELTER_SITE, 'N', 3)).toBe('cap');
    expect(r.use('b', SMELTER_SITE, 'N', 9)).toBe('ok');
    expect(b.carry.filter((c) => c === 'B')).toHaveLength(2);
    expect(r.smelt.d).toBe(0);
    expect(r.use('b', SMELTER_SITE, 'N', 1)).toBe('none');
    r.smelt.d = 2;
    for (const bad of [0, -2, NaN, '2', null]) expect(r.use('b', SMELTER_SITE, 'N', bad as any)).toBe('bad');
    expect(r.smelt.d).toBe(2);
  });

  it('на склад: всё; если склад почти полон - часть, остальное остаётся; полный - cap', () => {
    const r = setup();
    r.smelt.d = 5;
    expect(r.use('a', SMELTER_SITE, 'O')).toBe('ok');
    expect(r.store.B).toBe(5);
    expect(r.smelt.d).toBe(0);
    expect(r.use('a', SMELTER_SITE, 'O')).toBe('none');
    r.store = { w: r.storeCap() - 2 };
    r.smelt.d = 5;
    expect(r.use('a', SMELTER_SITE, 'O')).toBe('ok');
    expect(r.store.B).toBe(2);
    expect(r.smelt.d).toBe(3);
    expect(storeSize(r)).toBe(r.storeCap());
    expect(r.use('a', SMELTER_SITE, 'O')).toBe('cap');
    expect(r.smelt.d).toBe(3);
  });

  it('полный цикл: добыча на острове -> склад -> плавка -> слитки на складе, ничего не теряется и не дублируется', () => {
    const r = setup('27' as any);
    let ore = 0;
    for (const i of [0, 1, 2]) {
      atSpot(r, i);
      r.players[0].carry = [];
      run(r, 5000);
      ore += count(r, 'a', 'G');
      put(r, 'a', SITES[1].x, SITES[1].y + 40);
      expect(r.use('a', 1, 'D')).toBe('ok');
    }
    expect(ore).toBe(12);
    expect(r.store.G).toBe(12);
    r.store.w = 20;
    put(r, 'a', SM.x + 20, SM.y + 70);
    expect(r.use('a', SMELTER_SITE, 'P', 4)).toBe('ok');
    run(r, 4 * 12_000 + 500);
    expect(r.use('a', SMELTER_SITE, 'O')).toBe('ok');
    expect(r.store).toEqual({ B: 4, w: 12 });
    expect(r.stats.gold).toBe(12);
    expect(r.stats.ingot).toBe(4);
  });

  it('счётчики главы gold и ingot сбрасываются при смене главы и считаются целями stat (в соло - со скидкой)', () => {
    const r = setup(27, 'solo');
    r.stats.gold = 7;
    r.stats.ingot = 3;
    expect(r.goalHave({ kind: 'stat', key: 'gold', need: 150 })).toBe(7);
    expect(r.goalNeed({ kind: 'stat', key: 'gold', need: 150 })).toBe(90);
    expect(r.goalNeed({ kind: 'stat', key: 'ingot', need: 50 })).toBe(30);
    const coop = setup(27, 'coop');
    expect(coop.goalNeed({ kind: 'stat', key: 'gold', need: 150 })).toBe(150);
    expect(coop.goalNeed({ kind: 'stat', key: 'ingot', need: 50 })).toBe(50);
    expect(r.welcome('a').stats.slice(-2)).toEqual([7, 3]);
  });
});

describe('Плавильня: сохранение и совместимость', () => {
  it('очередь, прогресс и готовые слитки переживают перезапуск и продолжают работать', () => {
    const r = setup();
    r.store = { G: 30, w: 30 };
    r.use('a', SMELTER_SITE, 'P', 3);
    run(r, 17_000);
    r.smelt.d += 4;
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.smelt.q).toBe(2);
    expect(saved.smelt.d).toBe(5);
    expect(saved.smelt.p).toBeGreaterThan(3000);
    const again = KingdomRoom.restore(saved);
    expect(again.smelt).toMatchObject({ q: 2, d: 5 });
    expect(Math.round(again.smelt.p)).toBe(saved.smelt.p);
    expect(again.welcome('a').smelt).toEqual([2, saved.smelt.p, 5]);
    again.setOnline('a', true);
    run(again, 20_000);
    expect(again.smelt).toMatchObject({ q: 0, d: 7 });
  });

  it('старое сохранение без плавильни и золота грузится, площадка и территория дописаны в конец', () => {
    const r = setup();
    const old = JSON.parse(JSON.stringify(r.serialize()));
    for (const k of ['gold', 'mine', 'smelt']) delete old[k];
    old.sites = old.sites.slice(0, SMELTER_SITE);
    old.chapter = 26;
    const legacy = KingdomRoom.restore(old);
    expect(legacy.sites.length).toBe(SITES.length);
    expect(legacy.sites[SMELTER_SITE].built).toBe(false);
    expect(legacy.smelt).toEqual({ q: 0, p: 0, d: 0 });
    expect(legacy.mineOpen).toBe(false);
    expect(legacy.goldRes).toEqual(GOLD_SPOTS.map((s) => s.cap));
    expect(legacy.welcome('a').smelt).toEqual([0, 0, 0]);
    expect(legacy.chapter).toBe(26);
    expect(legacy.stats.gold).toBe(0);
  });

  it('повреждённые данные плавильни не ломают загрузку и не превышают пределы', () => {
    const r = setup();
    const bad = JSON.parse(JSON.stringify(r.serialize()));
    for (const smelt of [{ q: 9999, p: 'abc', d: -5 }, { q: -1, p: 5e9, d: 9999 }, { q: 'x', p: null, d: NaN }, null, 'zzz', [], { q: 3 }]) {
      bad.smelt = smelt;
      const again = KingdomRoom.restore(bad);
      expect(again.smelt.q).toBeGreaterThanOrEqual(0);
      expect(again.smelt.q).toBeLessThanOrEqual(SMELTER.queueMax);
      expect(again.smelt.d).toBeGreaterThanOrEqual(0);
      expect(again.smelt.d).toBeLessThanOrEqual(SMELTER.readyMax);
      expect(again.smelt.p).toBeGreaterThanOrEqual(0);
      expect(again.smelt.p).toBeLessThanOrEqual(SMELTER.ms);
      if (again.smelt.q === 0) expect(again.smelt.p).toBe(0);
    }
    bad.smelt = { q: 9999, p: 'abc', d: -5 };
    expect(KingdomRoom.restore(bad).smelt).toEqual({ q: SMELTER.queueMax, p: 0, d: 0 });
  });

  it('золотые предметы переживают сохранение в складе, рюкзаке и тележке; до главы 27 в старом сохранении отбрасываются из тележки', () => {
    const r = setup();
    r.store = { G: 5, B: 2, w: 1 };
    r.players[0].carry = ['G', 'B'];
    r.sites[2] = { have: {}, built: true, level: 2, stock: 0 };
    put(r, 'a', SITES[2].x - 80, SITES[2].y);
    r.store = { ...CART.cost };
    expect(r.use('a', 2, 'C')).toBe('ok');
    r.store = { G: 5, B: 2, w: 1 };
    r.cart!.cargo = ['G', 'B', 'B'];
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const again = KingdomRoom.restore(saved);
    expect(again.store).toMatchObject({ G: 5, B: 2, w: 1 });
    expect(again.cart?.cargo).toEqual(['G', 'B', 'B']);
    saved.chapter = 26;
    const old = KingdomRoom.restore(saved);
    expect(old.cart?.cargo ?? []).toEqual([]);
  });
});
