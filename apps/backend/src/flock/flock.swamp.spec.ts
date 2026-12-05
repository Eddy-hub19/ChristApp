import { SWAMP_LAYOUT, TERRACE_LAYOUT, buildTerraces, islandAt, onBridge, onLand, nearestLand, type Circle, type TerracesGeom } from './flock.terraces';

const WORLD = 3400;
const BW = 200;

/** Наименший просвіт між двома островами (між їхніми колами). */
function gap(a: Circle[], b: Circle[]) {
  let m = Infinity;
  for (const [ax, ay, ar] of a) for (const [bx, by, br] of b) m = Math.min(m, Math.hypot(ax - bx, ay - by) - ar - br);
  return m;
}

function segCross(a: [number, number, number, number], b: [number, number, number, number]) {
  const [x1, y1, x2, y2] = a;
  const [x3, y3, x4, y4] = b;
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98;
}

/** Скільки незалежних (без спільних мостів) шляхів між островами a і b: простий max-flow по неорієнтованому графу. */
function edgeDisjointPaths(g: TerracesGeom, a: number, b: number) {
  const cap = new Map<string, number>();
  const key = (u: number, v: number) => `${u}>${v}`;
  const adj = new Map<number, number[]>();
  const add = (u: number, v: number) => {
    cap.set(key(u, v), (cap.get(key(u, v)) ?? 0) + 1);
    if (!cap.has(key(v, u))) cap.set(key(v, u), 0);
    (adj.get(u) ?? adj.set(u, []).get(u)!).push(v);
    (adj.get(v) ?? adj.set(v, []).get(v)!).push(u);
  };
  for (const br of g.bridges) {
    add(br.a, br.b);
    add(br.b, br.a);
  }
  let flow = 0;
  for (;;) {
    const prev = new Map<number, number>([[a, -1]]);
    const q = [a];
    while (q.length && !prev.has(b)) {
      const u = q.shift()!;
      for (const v of adj.get(u) ?? []) if (!prev.has(v) && (cap.get(key(u, v)) ?? 0) > 0) (prev.set(v, u), q.push(v));
    }
    if (!prev.has(b)) return flow;
    for (let v = b; prev.get(v)! >= 0; v = prev.get(v)!) {
      const u = prev.get(v)!;
      cap.set(key(u, v), cap.get(key(u, v))! - 1);
      cap.set(key(v, u), cap.get(key(v, u))! + 1);
    }
    flow++;
  }
}

describe('swamp layout', () => {
  const g = buildTerraces(WORLD, BW, SWAMP_LAYOUT);
  const half = SWAMP_LAYOUT.half.length;
  const centerIdx = half;
  const mirror = (i: number) => half + 1 + i;

  it('мости: кінці на островах, довжина прохідна, між островами є трясовина', () => {
    for (const b of g.bridges) {
      expect(islandAt(g, b.x1, b.y1)).toBeGreaterThanOrEqual(0);
      expect(islandAt(g, b.x2, b.y2)).toBeGreaterThanOrEqual(0);
      const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
      const between = gap(g.islands[b.a], g.islands[b.b]);
      expect({ a: b.a, b: b.b, between: between >= 120 && between <= 520 }).toEqual({ a: b.a, b: b.b, between: true });
      expect(len).toBeLessThan(900);
    }
  });

  it('острови без зайвих злипань: не-з\'єднані острови не ближчі за 180 (інакше трясовину перейшли б навпростець повз міст)', () => {
    const linked = new Set(g.bridges.map((b) => `${Math.min(b.a, b.b)}-${Math.max(b.a, b.b)}`));
    for (let i = 0; i < g.islands.length; i++) {
      for (let j = i + 1; j < g.islands.length; j++) {
        if (linked.has(`${i}-${j}`)) continue;
        expect({ i, j, ok: gap(g.islands[i], g.islands[j]) >= 180 }).toEqual({ i, j, ok: true });
      }
    }
  });

  it('мости не перетинаються', () => {
    for (let i = 0; i < g.bridges.length; i++) {
      for (let j = i + 1; j < g.bridges.length; j++) {
        const a = g.bridges[i];
        const b = g.bridges[j];
        if (a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b) continue;
        expect({ i, j, cross: segCross([a.x1, a.y1, a.x2, a.y2], [b.x1, b.y1, b.x2, b.y2]) }).toEqual({ i, j, cross: false });
      }
    }
  });

  it('до центру ведуть щонайменше 3 незалежні шляхи від замка, а карта дзеркальна', () => {
    expect(edgeDisjointPaths(g, 0, centerIdx)).toBeGreaterThanOrEqual(3);
    expect(edgeDisjointPaths(g, mirror(0), centerIdx)).toBeGreaterThanOrEqual(3);
    expect(edgeDisjointPaths(g, 0, mirror(0))).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < half; i++) {
      const [x, y] = g.islands[i][0];
      const [mx, my] = g.islands[mirror(i)][0];
      expect([mx, my]).toEqual([WORLD - x, WORLD - y]);
    }
  });

  it('усі острови в межах світу з відступом від краю', () => {
    for (const isl of g.islands) for (const [x, y, r] of isl) {
      expect(x - r).toBeGreaterThan(20);
      expect(y - r).toBeGreaterThan(20);
      expect(x + r).toBeLessThan(WORLD - 20);
      expect(y + r).toBeLessThan(WORLD - 20);
    }
  });

  it('опора: острів і міст тримають, трясовина - ні; найближча опора лежить на землі', () => {
    const b = g.bridges[0];
    const mx = (b.x1 + b.x2) / 2;
    const my = (b.y1 + b.y2) / 2;
    expect(onBridge(g, mx, my)).toBe(true);
    expect(onLand(g, 1700, 3040)).toBe(true);
    const mud = { x: 1700, y: 2750 };
    if (!onLand(g, mud.x, mud.y)) {
      const spot = nearestLand(g, mud.x, mud.y);
      expect(onLand(g, spot.x, spot.y)).toBe(true);
    }
  });
});

describe('terraces layout (без змін)', () => {
  it('будується як раніше: 13 островів', () => {
    const t = buildTerraces(WORLD, 240, TERRACE_LAYOUT);
    expect(t.islands).toHaveLength(13);
    expect(t.bridges).toHaveLength(16);
  });
});

// ---------------------------------------------------------------------------
// Механіка болота в матчі «Замків»: сповільнення й занурення
// ---------------------------------------------------------------------------
import { CastleMatch, castleMap, isLandKind } from './flock.castles';
import { FLOCK_CONFIG as C, TEAM_SHEEP } from './flock.config';
import { FlockWorld } from './flock.engine';

function seeded(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Точка, де під центром клітини нема опори (трясовина), на овечому боці. */
function findMud(g: TerracesGeom): { x: number; y: number } {
  for (let y = 2300; y <= 3200; y += 25) for (let x = 200; x <= 3200; x += 25) if (!onLand(g, x, y)) return { x, y };
  throw new Error('no mud found');
}

describe('swamp match', () => {
  const kind = 'swamp' as const;
  const setup = () => {
    const w = new FlockWorld(seeded());
    const cm = new CastleMatch(w, seeded(3), kind);
    const p = w.addPlayer({ name: 'p', skin: 0 });
    cm.add(p, TEAM_SHEEP, 'user-1');
    (cm as unknown as { phase: number }).phase = 2;
    const cp = (cm as unknown as { cps: Map<number, { voidMs: number; respawnUntil: number; carry: number }> }).cps.get(p.id)!;
    cp.respawnUntil = 0;
    p.paused = false;
    p.effects = {}; // без стартового щита: інакше гравця на воді не топить, а м'яко повертає
    return { w, cm, p, cp, g: castleMap(kind).terraces as TerracesGeom };
  };

  it('болото - острівна карта з власними числами', () => {
    expect(isLandKind('swamp')).toBe(true);
    expect(castleMap('swamp').kind).toBe('swamp');
    expect(C.teamMode.swamp.sinkMs).toBeGreaterThan(C.teamMode.terraces.fallMs);
    // карта вимкнена в лобі «Замків», але геометрія лишається
    expect(C.teamMode.mapIds).not.toContain(12);
  });

  it('у трясовині швидкість нижча на mudSlow, на твердій землі - повна', () => {
    const { cm, p, g, w } = setup();
    const c = p.cells[0];
    const mud = findMud(g);
    c.x = 1700;
    c.y = 3030;
    const onSolid = cm.rules.speed(p, c);
    c.x = mud.x;
    c.y = mud.y;
    const inMud = cm.rules.speed(p, c);
    expect(onSolid).toBeGreaterThan(0);
    expect(inMud).toBeCloseTo(onSolid * (1 - C.teamMode.swamp.mudSlow), 5);
    void w;
  });

  it('довше sinkMs у трясовині - клітина тоне й відроджується в замку, подія fall', () => {
    const { cm, p, cp, g } = setup();
    const c = p.cells[0];
    const mud = findMud(g);
    c.x = mud.x;
    c.y = mud.y;
    const dt = 1 / C.tickHz;
    const ticks = Math.ceil(C.teamMode.swamp.sinkMs / 1000 / dt) + 2;
    let sunkAt = -1;
    let fell = false;
    for (let i = 0; i < ticks && sunkAt < 0; i++) {
      cm.step(dt);
      if (cp.respawnUntil > 0) {
        sunkAt = i;
        cm.collect();
        fell = cm.drain().some((e) => e.k === 'fall');
      }
    }
    expect(sunkAt).toBeGreaterThan(0);
    // не раніше sinkMs (з похибкою на кроки) і не набагато пізніше
    expect(sunkAt * dt * 1000).toBeGreaterThanOrEqual(C.teamMode.swamp.sinkMs - 2 * dt * 1000);
    expect(fell).toBe(true);
  });

  it('вийшла на тверде до sinkMs - занурення скидається, клітина жива', () => {
    const { cm, p, cp, g } = setup();
    const c = p.cells[0];
    const mud = findMud(g);
    c.x = mud.x;
    c.y = mud.y;
    const dt = 1 / C.tickHz;
    for (let i = 0; i < Math.floor((C.teamMode.swamp.sinkMs * 0.6) / 1000 / dt); i++) cm.step(dt);
    expect(cp.voidMs).toBeGreaterThan(0);
    c.x = 1700;
    c.y = 3030;
    cm.step(dt);
    expect(cp.voidMs).toBe(0);
    expect(cp.respawnUntil).toBe(0);
  });
});
