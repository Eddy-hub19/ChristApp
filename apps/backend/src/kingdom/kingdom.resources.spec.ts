import { GARDEN_BED_POS, KINGDOM, SITES, SOLID_RADIUS } from './kingdom.config';
import { generateMap, nodeActive, type NodeKind } from './kingdom.map';
import { RESOURCES, behindBuilding, fixedSpotOk, lootSpotOk } from './kingdom.resources';
import { KingdomRoom, nodeMax } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const SEEDS = [1, 2, 99, 12345, 777777, 31337];

const make = (seed = 12345, mode: 'solo' | 'coop' = 'coop') => {
  const r = new KingdomRoom(seed, () => 0.5, mode);
  r.addPlayer('a', 'A', 0);
  if (mode === 'coop') r.addPlayer('b', 'B', 1);
  return r;
};
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
const activeOf = (r: KingdomRoom, kind: NodeKind) =>
  r.map.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.kind === kind && nodeActive(n, r.chapter));
/** Узел «добыт»: то же состояние, что после последнего удара. */
const deplete = (r: KingdomRoom, i: number, inMs = 1000) => {
  const s = r.serialize();
  s.nodes = [...s.nodes.filter(([k]) => k !== i), [i, 0, inMs]];
  return KingdomRoom.restore(s);
};
const online = (r: KingdomRoom) => {
  r.setOnline('a', true);
  return r;
};

/** Активные узлы на новых местах: в пределах мира и не налезают друг на друга. */
function expectClean(r: KingdomRoom) {
  const rows = r.serialize().mv ?? [];
  for (const [i] of rows) {
    const n = r.map.nodes[i];
    expect(fixedSpotOk(n.x, n.y, n.t)).toBe(true);
    for (const s of SITES) expect(Math.hypot(n.x - s.x, n.y - s.y)).toBeGreaterThanOrEqual(SOLID_RADIUS[s.type] + 46);
    r.map.nodes.forEach((o, k) => {
      if (k !== i && !o.cleared && o.t === n.t) expect(Math.hypot(n.x - o.x, n.y - o.y)).toBeGreaterThanOrEqual(RESOURCES.forestSpacing);
    });
  }
}

describe('Королевство: динамическое возрождение ресурсов', () => {
  it('баланс: на главном острове камней и деревьев больше, все добавочные получили место', () => {
    for (const seed of SEEDS) {
      const r = make(seed);
      const home = (kind: NodeKind) => r.map.nodes.filter((n) => n.t === 0 && n.kind === kind && !n.cleared).length;
      expect(home('rock')).toBeGreaterThanOrEqual(16);
      expect(home('tree')).toBeGreaterThanOrEqual(16);
      expect(r.map.nodes.slice(r.map.base).every((n) => !n.cleared)).toBe(true);
      for (const t of [1, 2, 4]) expect(r.map.nodes.filter((n) => n.t === t && n.kind === 'rock').length).toBeGreaterThanOrEqual(3);
      expectClean(r);
    }
  });

  it('камни главного острова разбросаны по разным его частям', () => {
    for (const seed of SEEDS) {
      const r = make(seed);
      const cells = new Set(r.map.nodes.filter((n) => n.t === 0 && n.kind === 'rock' && !n.cleared).map((n) => `${n.x < 800}:${n.y < 800}`));
      expect(cells.size).toBe(4);
    }
  });

  it.each(['tree', 'rock'] as const)('%s после добычи вырастает в другом месте, событие несёт координаты', (kind) => {
    let r = make();
    const { i, n } = activeOf(r, kind)[0];
    r = online(deplete(r, i));
    run(r, 500);
    expect(r.res[i]).toBe(0);
    expect(r.map.nodes[i]).toMatchObject({ x: n.x, y: n.y });
    r.snapshot();
    const events: (string | number)[][] = [];
    for (let t = 0; t < 1500; t += DT) {
      r.step(DT);
      events.push(...(r.snapshot()?.e ?? []));
    }
    const moved = r.map.nodes[i];
    expect(r.res[i]).toBe(nodeMax(kind));
    expect(Math.hypot(moved.x - n.x, moved.y - n.y)).toBeGreaterThan(0);
    expect(events).toContainEqual(['n', i, nodeMax(kind), moved.x, moved.y]);
    const p = r.players[0];
    expect(Math.hypot(moved.x - p.x, moved.y - p.y)).toBeGreaterThanOrEqual(RESOURCES.playerHard);
    expectClean(r);
  });

  it('соло: камень так же переезжает', () => {
    let r = make(7, 'solo');
    const { i, n } = activeOf(r, 'rock')[0];
    r = online(deplete(r, i));
    run(r, 1500);
    expect(r.res[i]).toBe(nodeMax('rock'));
    expect(r.map.nodes[i]).not.toMatchObject({ x: n.x, y: n.y });
  });

  it('одновременная добыча двоими: последняя единица достаётся одному', () => {
    const r = make(12345);
    const { i, n } = activeOf(r, 'rock')[0];
    for (const p of r.players) {
      r.setOnline(p.uid, true);
      p.auto = false;
      Object.assign(p, { x: n.x, y: n.y });
    }
    // соседние камни россыпи убираем: проверяем именно один узел
    r.res.fill(0);
    r.res[i] = 1;
    r.gatherNow('a');
    r.gatherNow('b');
    expect(r.res[i]).toBe(0);
    expect(r.players.flatMap((p) => p.carry).filter((c) => c === 's')).toHaveLength(1);
  });

  it('многократная добыча: число узлов не растёт, пересечений нет, переподключение и рестарт видят то же самое', () => {
    let r = make(99);
    const count = r.map.nodes.length;
    for (let round = 0; round < 8; round++) {
      const s = r.serialize();
      const ids = [...activeOf(r, 'tree'), ...activeOf(r, 'rock')].map(({ i }) => i).filter((_, k) => k % 3 === round % 3);
      s.nodes = ids.map((i) => [i, 0, 100] as [number, number, number]);
      r = online(KingdomRoom.restore(s));
      // не больше одного поиска за тик: все отрастают по очереди
      run(r, 100 + (ids.length + 5) * DT);
      expect(ids.filter((i) => r.res[i] === 0)).toEqual([]);
      expect(r.map.nodes).toHaveLength(count);
      expectClean(r);
    }
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())));
    expect(again.map.nodes).toEqual(r.map.nodes);
    expect(again.res).toEqual(r.res);
    again.addPlayer('a', 'A', 0);
    again.addPlayer('b', 'B', 1);
    expect(again.welcome('a').mv).toEqual(again.welcome('b').mv);
    expect(again.welcome('a').mv).toEqual(r.serialize().mv);
  });

  it('старое сохранение без mv: прежние узлы на своих местах, постройки и рюкзак не тронуты', () => {
    const r = make(2);
    r.players[0].carry = ['w', 's'];
    r.sites[0].have = { wood: 3 };
    const old = JSON.parse(JSON.stringify(r.serialize()));
    delete old.mv;
    old.nodes = [[0, 2, 0]];
    const back = KingdomRoom.restore(old);
    const base = generateMap(2);
    expect(back.map.nodes.slice(0, base.base)).toEqual(base.nodes.slice(0, base.base));
    expect(back.res[0]).toBe(2);
    expect(back.sites[0].have).toEqual({ wood: 3 });
    expect(back.players[0].carry).toEqual(['w', 's']);
    expect(back.map.nodes.slice(back.map.base).every((n) => !n.cleared)).toBe(true);
  });

  it('добавочный камень не встаёт на сундук из старого сохранения', () => {
    const fresh = make(5);
    const spot = fresh.map.nodes[fresh.map.base];
    const old = JSON.parse(JSON.stringify(fresh.serialize()));
    delete old.mv;
    old.chests = [{ id: 1, x: spot.x, y: spot.y, cargo: [] }];
    const back = KingdomRoom.restore(old);
    expect(back.chests).toHaveLength(1);
    const moved = back.map.nodes[back.map.base];
    expect(Math.hypot(moved.x - spot.x, moved.y - spot.y)).toBeGreaterThanOrEqual(60);
  });

  it('дефицит: когда добыто почти всё, часть камней возвращается раньше обычного, но не все', () => {
    const r = make(12345);
    const rocks = activeOf(r, 'rock').map(({ i }) => i);
    const s = r.serialize();
    s.nodes = rocks.map((i) => [i, 0, KINGDOM.node.rockRegenMs] as [number, number, number]);
    const back = online(KingdomRoom.restore(s));
    run(back, RESOURCES.rushMs + 3000);
    const alive = rocks.filter((i) => back.res[i] > 0).length;
    expect(alive).toBeGreaterThanOrEqual(Math.ceil(rocks.length * RESOURCES.share));
    expect(alive).toBeLessThan(rocks.length);
  });

  it('производительность: тик со всеми островами и массовым возрождением остаётся лёгким', () => {
    const r = make(1);
    const s = r.serialize();
    s.chapter = 30;
    s.nodes = r.map.nodes.map((_, i) => [i, 0, 100] as [number, number, number]);
    const back = online(KingdomRoom.restore(s));
    const t0 = process.hrtime.bigint();
    let ticks = 0;
    for (let t = 0; t < 60_000; t += DT) {
      back.step(DT);
      ticks++;
    }
    const perTick = Number(process.hrtime.bigint() - t0) / 1e6 / ticks;
    expect(perTick).toBeLessThan(5);
    expect(back.res.every((n) => n > 0)).toBe(true);
  });
});

describe('ресурсы не появляются на грядках и крышах', () => {
  const forge = SITES.find((s) => s.type === 'forge')!;

  it('новое место не выбирается на огороде и за зданием', () => {
    for (const b of GARDEN_BED_POS) expect(fixedSpotOk(b.x + 20, b.y, 0)).toBe(false);
    expect(behindBuilding(forge.x - 50, forge.y - 60)).toBe(true);
    expect(fixedSpotOk(forge.x - 70, forge.y - 90, forge.territory)).toBe(false);
  });

  it('выпавший предмет не остаётся на грядке, в здании или за ним', () => {
    expect(lootSpotOk(GARDEN_BED_POS[3].x, GARDEN_BED_POS[3].y)).toBe(false);
    expect(lootSpotOk(forge.x, forge.y)).toBe(false);
    expect(lootSpotOk(forge.x + 140, forge.y + 90)).toBe(true);
  });
});
