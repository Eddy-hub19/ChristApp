import { GARDEN, GARDEN_BED_POS, GARDEN_GRID, GARDEN_LEVEL_BEDS, GARDEN_MAX_LEVEL, GARDEN_SITE, KINGDOM, SITES, SOLID_RADIUS, TERRITORIES, TOWNHALL_CLEAR, gardenBedsOf, maxLevelOf, upgradeCost } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { generateMap, nodeActive } from './kingdom.map';
import { bedPos, herbSpots, mushroomSpots } from './kingdom.island';

const DT = 1000 / KINGDOM.tickHz;
const G = SITES[GARDEN_SITE];

function setup(level = 1, chapter = 23) {
  const r = new KingdomRoom(31, () => 0.1, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  (r as any).setChapter(chapter);
  (r as any).nextWolfAt = 1e12;
  r.sites[GARDEN_SITE] = { have: {}, built: true, level, stock: 0 };
  r.gtools = 7;
  for (const p of r.players) {
    p.x = G.x + 10;
    p.y = G.y + 60;
  }
  return r;
}
const events = (r: KingdomRoom) => (r as any).events as any[][];
/** Овечки встают у грядки i (работа на грядках идёт в мире, расстояние считается до самой грядки). */
const at = (r: KingdomRoom, i: number) => {
  for (const p of r.players) {
    p.x = bedPos(i).x + 6;
    p.y = bedPos(i).y + 10;
  }
};
const act = (r: KingdomRoom, op: string, i: number, crop?: number) => {
  if (i >= 0 && i < 36) at(r, i);
  return r.use('a', GARDEN_SITE, op, i, crop);
};
const up = (r: KingdomRoom, level: number) => {
  for (const p of r.players) {
    p.x = G.x + 10;
    p.y = G.y + 60;
  }
  return r.use('a', GARDEN_SITE, 'g', level);
};
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};

describe('Огород: уровни и цены', () => {
  it('грядок 12/18/24/36, максимум 4 уровня', () => {
    expect(GARDEN_LEVEL_BEDS).toEqual([12, 18, 24, 36]);
    expect([1, 2, 3, 4].map(gardenBedsOf)).toEqual([12, 18, 24, 36]);
    expect(gardenBedsOf(0)).toBe(12);
    expect(gardenBedsOf(99)).toBe(36);
    expect(GARDEN.beds).toBe(36);
    expect(maxLevelOf('garden')).toBe(GARDEN_MAX_LEVEL);
    expect(GARDEN_MAX_LEVEL).toBe(4);
  });

  it('цены по заданию (дерево, камень, железо)', () => {
    expect(upgradeCost(G, 2)).toEqual([['wood', 30], ['stone', 15]]);
    expect(upgradeCost(G, 3)).toEqual([['wood', 60], ['stone', 30]]);
    expect(upgradeCost(G, 4)).toEqual([['wood', 100], ['stone', 50], ['iron', 15]]);
  });

  it('скорость роста и урожай не изменены', () => {
    expect(GARDEN.growMs).toEqual([0, 150_000, 210_000, 270_000, 180_000]);
    expect(GARDEN.yield).toEqual([0, [3, 1], [4, 1], [3, 2], [3, 1]]);
    expect(GARDEN.wetMs).toBe(60_000);
  });
});

describe('Огород: раскладка грядок', () => {
  const R = 17; // половина стороны грядки в мире
  it('36 уникальных мест в единой сетке: по 4 грядки в ряду, ряды идут по порядку от домика огородника', () => {
    expect(GARDEN_BED_POS).toHaveLength(36);
    expect(new Set(GARDEN_BED_POS.map((b) => `${b.x},${b.y}`)).size).toBe(36);
    for (let i = 0; i < 36; i++) {
      const row = Math.floor(i / 4);
      expect(bedPos(i)).toEqual({ x: GARDEN_GRID.x0 - row * GARDEN_GRID.rowStep, y: GARDEN_GRID.y0 + (i % 4) * GARDEN_GRID.colStep });
    }
    // домик правее всех грядок и ряд 0 стоит рядом с ним
    expect(G.x).toBeGreaterThan(Math.max(...GARDEN_BED_POS.map((b) => b.x)) + R + SOLID_RADIUS.garden - 20);
  });

  it('одинаковые размеры и расстояния: шаг по x между рядами и по y между грядками постоянный, проход между рядами не уже 24', () => {
    const xs = [...new Set(GARDEN_BED_POS.map((b) => b.x))].sort((a, b) => b - a);
    const ys = [...new Set(GARDEN_BED_POS.map((b) => b.y))].sort((a, b) => a - b);
    expect(xs).toHaveLength(9);
    expect(ys).toHaveLength(4);
    for (let i = 1; i < xs.length; i++) expect(xs[i - 1] - xs[i]).toBe(GARDEN_GRID.rowStep);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBe(GARDEN_GRID.colStep);
    expect(GARDEN_GRID.rowStep - 2 * R).toBeGreaterThanOrEqual(24);
  });

  it('каждый уровень добавляет новые целые ряды по порядку: 12/18/24/36 грядок = 3/4.5/6/9 рядов, лишних грядок раньше времени нет', () => {
    const rowsOpen = (n: number) => new Set(GARDEN_BED_POS.slice(0, n).map((b) => b.x)).size;
    expect([12, 18, 24, 36].map(rowsOpen)).toEqual([3, 5, 6, 9]);
    // уже открытые грядки не двигаются при расширении: индекс -> место фиксирован
    expect(bedPos(0)).toEqual({ x: GARDEN_GRID.x0, y: GARDEN_GRID.y0 });
  });

  it('не пересекаются со зданиями, причалом, забором, ратушей и спавном', () => {
    const rect = TERRITORIES[0].rect;
    for (let i = 0; i < 36; i++) {
      const b = bedPos(i);
      for (const s of SITES) {
        if (s.territory !== 0 || s.id === GARDEN_SITE) continue;
        expect(Math.hypot(b.x - s.x, b.y - s.y)).toBeGreaterThan(SOLID_RADIUS[s.type] + R);
      }
      expect(Math.hypot(b.x - G.x, b.y - G.y)).toBeGreaterThan(SOLID_RADIUS.garden + R + 10);
      expect(b.x - R).toBeGreaterThan(rect.x0 + 60);
      expect(b.x + R).toBeLessThan(rect.x1 - 60);
      expect(b.y + R).toBeLessThan(rect.y1 - 60);
      // настил причала (x 1330 +-26, от y 1548)
      expect(Math.abs(b.x - 1330) > 26 + R || b.y + R < 1548).toBe(true);
      expect(Math.hypot(b.x - 860, b.y - 1170)).toBeGreaterThan(TOWNHALL_CLEAR - 40);
    }
  });

  it('на любой карте под грядками нет активных деревьев и камней, травы и грибы стоят в стороне', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const m = generateMap(seed * 7919);
      for (const n of m.nodes) {
        if (n.t !== 0 || !nodeActive(n, 99)) continue;
        for (let i = 0; i < 36; i++) expect(Math.hypot(n.x - bedPos(i).x, n.y - bedPos(i).y)).toBeGreaterThanOrEqual(48);
      }
      if (seed % 20 === 0) {
        for (const h of [...herbSpots(m.nodes), ...mushroomSpots(m.nodes)]) {
          for (let i = 0; i < 36; i++) expect(Math.hypot(h.x - bedPos(i).x, h.y - bedPos(i).y)).toBeGreaterThan(30);
        }
      }
    }
  });
});

describe('Огород: улучшение', () => {
  it('нельзя без ресурсов; успех списывает ровно цену со склада и поднимает уровень для всех', () => {
    const r = setup();
    r.store = { w: 29, s: 15 };
    expect(r.use('a', GARDEN_SITE, 'g', 2)).toBe('poor');
    expect(r.sites[GARDEN_SITE].level).toBe(1);
    r.store = { w: 100, s: 100, i: 100 };
    expect(r.use('a', GARDEN_SITE, 'g', 2)).toBe('ok');
    expect(r.sites[GARDEN_SITE].level).toBe(2);
    expect(r.store).toMatchObject({ w: 70, s: 85, i: 100 });
    expect(events(r).some((e) => e[0] === 'U' && e[1] === GARDEN_SITE && e[2] === 2)).toBe(true);
    expect(r.welcome('b').sites[GARDEN_SITE].level).toBe(2);
  });

  it('все четыре уровня подряд с нужными ценами, на 4-м нужно железо', () => {
    const r = setup();
    r.store = { w: 190, s: 95 };
    expect(r.use('a', GARDEN_SITE, 'g', 2)).toBe('ok');
    expect(r.use('a', GARDEN_SITE, 'g', 3)).toBe('ok');
    expect(r.store).toEqual({ w: 100, s: 50 });
    expect(r.use('a', GARDEN_SITE, 'g', 4)).toBe('poor');
    r.store.i = 15;
    expect(r.use('a', GARDEN_SITE, 'g', 4)).toBe('ok');
    expect(r.store).toEqual({});
    expect(r.sites[GARDEN_SITE].level).toBe(4);
    r.store = { w: 999, s: 999, i: 999 };
    expect(r.use('a', GARDEN_SITE, 'g', 5)).toBe('bad');
    expect(r.store).toEqual({ w: 999, s: 999, i: 999 });
  });

  it('два игрока жмут одновременно: списывается один раз', () => {
    const r = setup();
    r.store = { w: 500, s: 500, i: 500 };
    expect(r.use('a', GARDEN_SITE, 'g', 2)).toBe('ok');
    expect(r.use('b', GARDEN_SITE, 'g', 2)).toBe('none');
    expect(r.sites[GARDEN_SITE].level).toBe(2);
    expect(r.store).toMatchObject({ w: 470, s: 485 });
  });

  it('без указания уровня или с чужим уровнем ничего не списывается', () => {
    const r = setup();
    r.store = { w: 500, s: 500, i: 500 };
    expect(r.use('a', GARDEN_SITE, 'g')).toBe('bad');
    expect(r.use('a', GARDEN_SITE, 'g', 3)).toBe('none');
    expect(r.use('a', GARDEN_SITE, 'g', 1.5)).toBe('bad');
    expect(r.use('a', GARDEN_SITE, 'g', '2')).toBe('bad');
    expect(r.store).toEqual({ w: 500, s: 500, i: 500 });
    expect(r.sites[GARDEN_SITE].level).toBe(1);
  });

  it('издалека улучшить нельзя; сам огород должен быть построен', () => {
    const r = setup();
    r.store = { w: 500, s: 500 };
    for (const p of r.players) p.x = G.x + 600;
    expect(r.use('a', GARDEN_SITE, 'g', 2)).toBe('far');
    const q = setup();
    q.sites[GARDEN_SITE].built = false;
    q.store = { w: 500, s: 500 };
    expect(q.use('a', GARDEN_SITE, 'g', 2)).toBe('locked');
  });

  it('улучшение не засчитывается в цель глав «улучшения»', () => {
    const r = setup();
    r.store = { w: 500, s: 500, i: 500 };
    const before = r.stats.upg;
    r.use('a', GARDEN_SITE, 'g', 2);
    expect(r.stats.upg).toBe(before);
    expect(r.upgradesExhausted()).toBe(false);
  });

  it('грядки сверх уровня закрыты, после улучшения работают; растения не пропадают', () => {
    const r = setup();
    r.store = { w: 500, s: 500, i: 500 };
    r.players[0].carry = ['e', 'e', 'e', 'q'];
    expect(act(r, 'T', 0)).toBe('ok');
    expect(act(r, 'S', 0, 1)).toBe('ok');
    expect(act(r, 'A', 0)).toBe('ok');
    run(r, 5000);
    const before = { ...r.beds[0] };
    expect(act(r, 'T', 12)).toBe('bad');
    expect(act(r, 'T', 35)).toBe('bad');
    up(r, 2);
    expect(r.beds[0].c).toBe(before.c);
    expect(r.beds[0].g).toBeGreaterThanOrEqual(before.g);
    expect(act(r, 'T', 12)).toBe('ok');
    expect(act(r, 'T', 18)).toBe('bad');
    up(r, 3);
    expect(act(r, 'T', 18)).toBe('ok');
    expect(act(r, 'T', 24)).toBe('bad');
    up(r, 4);
    expect(act(r, 'T', 35)).toBe('ok');
    expect(act(r, 'T', 36)).toBe('bad');
  });

  it('новая грядка полностью работает: посадка, полив, рост, урожай и счётчики глав', () => {
    const r = setup(4);
    r.store = {};
    const p = r.players[0];
    p.carry = ['e', 'q'];
    const idx = 35;
    expect(act(r, 'T', idx)).toBe('ok');
    expect(act(r, 'S', idx, 1)).toBe('ok');
    expect(act(r, 'V', idx)).toBe('none');
    expect(act(r, 'A', idx)).toBe('ok');
    expect(r.stats.plant).toBe(1);
    expect(r.stats.watered).toBe(1);
    run(r, 2000);
    r.beds[idx].g = GARDEN.growMs[1];
    const harvest0 = r.stats.harvest;
    const crops0 = r.stats.crops;
    expect(act(r, 'V', idx)).toBe('ok');
    expect(p.carry.filter((c) => c === 'v')).toHaveLength(3);
    expect(r.stats.harvest).toBe(harvest0 + 1);
    expect(r.stats.crops).toBe(crops0 + 3);
  });
});

describe('Огород: сохранение', () => {
  it('уровень и грядки переживают сохранение и загрузку', () => {
    const r = setup(3);
    r.players[0].carry = ['e', 'q'];
    act(r, 'T', 20);
    act(r, 'S', 20, 2);
    act(r, 'A', 20);
    run(r, 3000);
    r.beds[20].g = 1234;
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(saved, () => 0.1);
    expect(back.sites[GARDEN_SITE].level).toBe(3);
    expect(back.beds).toHaveLength(36);
    expect(back.beds[20].c).toBe(2);
    expect(back.beds[20].soil).toBe(1);
    expect(back.beds[20].g).toBeGreaterThan(0);
  });

  it('старое сохранение: уровень 1 и 12 грядок, урожай на месте', () => {
    const r = setup(1);
    r.players[0].carry = ['e'];
    act(r, 'T', 3);
    act(r, 'S', 3, 3);
    r.beds[3].g = 50_000;
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    saved.beds = saved.beds.slice(0, 12);
    delete saved.sites[GARDEN_SITE].level;
    const back = KingdomRoom.restore(saved, () => 0.1);
    expect(back.sites[GARDEN_SITE].level).toBe(1);
    expect(back.beds).toHaveLength(36);
    expect(back.beds[3].c).toBe(3);
    expect(back.beds[3].g).toBe(50_000);
    expect(back.beds.slice(12).every((b) => !b.c && !b.soil)).toBe(true);
    back.setOnline('a', true);
    expect(act(back, 'T', 12)).toBe('bad');
  });

  it('мусорный уровень из сохранения прижимается к границам', () => {
    const r = setup(1);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    saved.sites[GARDEN_SITE].level = 99;
    expect(KingdomRoom.restore(saved, () => 0.1).sites[GARDEN_SITE].level).toBe(4);
  });
});

describe('Огород в мире: работа у грядки', () => {
  const far = (r: KingdomRoom, i: number) => {
    for (const p of r.players) {
      p.x = bedPos(i).x + GARDEN.reach + 30;
      p.y = bedPos(i).y;
    }
  };

  it('расстояние считается до самой грядки: от здания огорода дальние грядки недоступны', () => {
    const r = setup(4);
    r.players[0].carry = ['e'];
    for (const p of r.players) {
      p.x = G.x;
      p.y = G.y + 60;
    }
    expect(r.use('a', GARDEN_SITE, 'T', 20)).toBe('far');
    far(r, 3);
    expect(r.use('a', GARDEN_SITE, 'T', 3)).toBe('far');
    expect(r.beds[3].soil).toBe(0);
    expect(act(r, 'T', 3)).toBe('ok');
  });

  it('вспахать нужна мотыга, полить - лейка и вода, посадить - семя; ничего не списывается при отказе', () => {
    const r = setup(1);
    r.gtools = 0;
    r.players[0].carry = [];
    expect(act(r, 'T', 0)).toBe('locked');
    r.gtools = 1;
    expect(act(r, 'T', 0)).toBe('ok');
    expect(act(r, 'S', 0, 1)).toBe('poor');
    r.players[0].carry = ['e', 'q'];
    expect(act(r, 'S', 0, 1)).toBe('ok');
    expect(act(r, 'A', 0)).toBe('locked');
    expect(r.players[0].carry).toEqual(['q']);
    r.gtools = 3;
    r.players[0].carry = [];
    expect(act(r, 'A', 0)).toBe('poor');
    r.players[0].carry = ['q'];
    expect(act(r, 'A', 0)).toBe('ok');
    expect(r.players[0].carry).toEqual([]);
  });

  it('мокрую грядку повторно не поливают, вода не тратится', () => {
    const r = setup(1);
    r.players[0].carry = ['e', 'q', 'q'];
    act(r, 'T', 0);
    act(r, 'S', 0, 1);
    expect(act(r, 'A', 0)).toBe('ok');
    expect(act(r, 'A', 0)).toBe('none');
    expect(r.players[0].carry.filter((c) => c === 'q')).toHaveLength(1);
    run(r, GARDEN.wetMs / 2 + 1500);
    expect(act(r, 'A', 0)).toBe('ok');
  });

  it('два игрока: один вспахивает, второй собирает; двойной сбор и двойная посадка невозможны', () => {
    const r = setup(1);
    const [a, b] = r.players;
    a.carry = ['e'];
    r.beds[1] = { c: 1, soil: 1, g: GARDEN.growMs[1], u: 0, w: 0 };
    a.x = bedPos(0).x;
    a.y = bedPos(0).y + 10;
    b.x = bedPos(1).x;
    b.y = bedPos(1).y + 10;
    expect(r.use('a', GARDEN_SITE, 'T', 0)).toBe('ok');
    expect(r.use('b', GARDEN_SITE, 'V', 1)).toBe('ok');
    expect(r.use('a', GARDEN_SITE, 'V', 1)).toBe('none');
    expect(b.carry.filter((c) => c === 'v')).toHaveLength(3);
    expect(a.carry.filter((c) => c === 'v')).toHaveLength(0);
    expect(r.stats.harvest).toBe(1);
    expect(r.stats.crops).toBe(3);
    // оба сажают в одну грядку: семя тратится один раз
    b.carry = ['e'];
    a.x = b.x = bedPos(0).x;
    a.y = b.y = bedPos(0).y + 10;
    expect(r.use('a', GARDEN_SITE, 'S', 0, 1)).toBe('ok');
    expect(r.use('b', GARDEN_SITE, 'S', 0, 1)).toBe('none');
    expect(b.carry).toEqual(['e']);
  });

  it('рюкзак полон: сбор отклоняется, урожай остаётся на грядке', () => {
    const r = setup(1);
    r.beds[0] = { c: 1, soil: 1, g: GARDEN.growMs[1], u: 0, w: 0 };
    r.players[0].carry = new Array(r.capacity()).fill('w');
    expect(act(r, 'V', 0)).toBe('cap');
    expect(r.beds[0].c).toBe(1);
    r.players[0].carry = [];
    expect(act(r, 'V', 0)).toBe('ok');
  });

  it('действие рассылается событием Gf для анимации напарника, а состояние грядки - Gb', () => {
    const r = setup(1);
    r.players[0].carry = [];
    const before = events(r).length;
    expect(act(r, 'T', 5)).toBe('ok');
    const ev = events(r).slice(before);
    expect(ev.some((e) => e[0] === 'Gf' && e[1] === 0 && e[2] === 'T' && e[3] === 5)).toBe(true);
    expect(ev.some((e) => e[0] === 'Gb' && e[1] === 5 && e[3] === 1)).toBe(true);
  });
});
