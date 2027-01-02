/**
 * Плен у енотов (глава 11, 5.6): ночной лагерь на пиратском острове. Своя локальная карта (x вправо, y вниз), в мире она стоит в `origin`,
 * поэтому обычные столкновения и враги сюда не дотягиваются: движение, обзор часовых и предметы считает этот модуль.
 * Решения без тупиков: клетку можно открыть самому (крюк с ключом) и снаружи напарником; ворота держат два рычага - вдвоём руками,
 * в одиночку один рычаг стопорится клином. Пойманный возвращается в клетку, сделанное (вещи, ворота, канаты, якорь) остаётся.
 */
type Box = readonly [number, number, number, number];
type Point = readonly [number, number];

export const PRISON = {
  origin: { x: 20000, y: 0 },
  w: 1400,
  h: 900,
  /** Клетка: пойманные не выходят за неё. `door` - где напарник открывает снаружи. */
  cage: { box: [60, 690, 240, 850] as Box, door: [262, 770] as Point, spots: [[120, 750], [180, 800]] as readonly Point[] },
  /** Ящики и бочки: не пройти и не видно сквозь них. */
  crates: [
    [180, 110, 250, 190], [400, 100, 470, 160], [380, 430, 470, 490], [540, 420, 600, 520], [330, 690, 400, 740], [620, 690, 700, 750], [960, 240, 1020, 320], [1000, 560, 1090, 620],
  ] as readonly Box[],
  /** Кусты [x, y, радиус]: внутри не видно, пока часовой не подойдёт вплотную. */
  bushes: [[360, 590, 36], [520, 290, 36], [640, 820, 40], [820, 480, 34], [960, 820, 40], [1110, 120, 40]] as readonly (readonly [number, number, number])[],
  /** Частокол с воротами между лагерем и бухтой. */
  wall: { x0: 880, x1: 910, gate: [400, 500] as Point },
  levers: [[840, 250], [840, 690]] as readonly Point[],
  wedge: [500, 840] as Point,
  /** Склад конфиската. */
  gear: [320, 150] as Point,
  ropes: [[1240, 300], [1240, 600]] as readonly Point[],
  winch: [1290, 450] as Point,
  /** Трап своего корабля. */
  ship: [1340, 450] as Point,
  /** Маршруты патрулей по кругу и спящие. */
  patrols: [
    [[260, 650], [700, 560], [700, 330], [320, 330]],
    [[770, 130], [770, 830]],
    [[1080, 180], [1150, 470], [1080, 760], [940, 470]],
  ] as readonly (readonly Point[])[],
  sleepers: [[560, 210], [1160, 730]] as readonly Point[],
  guard: { speed: 70, range: 230, half: 0.6, seeMs: 700, touch: 36, bush: 45, turn: 3.2, waitMs: 2500 },
  sleeper: { hear: 120, loud: 0.6, awakeMs: 8000, range: 170 },
  pebble: { dist: 240, hear: 320, cooldownMs: 3000 },
  reach: 55,
  shipReach: 100,
  bounds: 16,
} as const;

/** Действия с удержанием: стоять рядом и не двигаться. */
export const PRISON_ACTS = { key: 2500, free: 1200, gear: 1500, rope0: 1500, rope1: 1500, winch: 2000 } as const;
export type PrisonAct = keyof typeof PRISON_ACTS;
export const PRISON_OPS = ['key', 'free', 'gear', 'rope0', 'rope1', 'winch', 'lever', 'wedge', 'pebble', 'sail'] as const;
export type PrisonOp = (typeof PRISON_OPS)[number];

export interface PrisonProgress {
  gear: boolean;
  gate: boolean;
  /** Застопоренный клином рычаг: 0 или 1, -1 - клин не использован. */
  wedged: number;
  ropes: number;
  anchor: boolean;
  /** Кого-то поймали хоть раз: тогда побег не «Тише тени». */
  caught: boolean;
}

export const freshPrison = (): PrisonProgress => ({ gear: false, gate: false, wedged: -1, ropes: 0, anchor: false, caught: false });

export interface PrisonActor {
  slot: number;
  online: boolean;
  /** Джойстик: направление и сила. */
  ang: number;
  pw: number;
}

export interface Inmate {
  x: number;
  y: number;
  ang: number;
  caged: boolean;
  act: PrisonAct | null;
  actT: number;
  /** Номер рычага, который держит, или -1. */
  lever: number;
  wedge: boolean;
  throwAt: number;
}

/** Часовой: `mode` 0 обход, 1 спит, 2 проснулся, 3 идёт на шум. */
export interface Guard {
  x: number;
  y: number;
  ang: number;
  mode: 0 | 1 | 2 | 3;
  route: number;
  leg: number;
  until: number;
  target: Point | null;
  see: number;
}

export type PrisonEvent = { k: 'caught'; slot: number } | { k: 'open'; slot: number } | { k: 'pebble'; x: number; y: number } | { k: 'wake'; guard: number } | { k: 'progress' } | { k: 'escaped' };

const inBox = (x: number, y: number, b: Box, pad = 0) => x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + pad;
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const near = (p: { x: number; y: number }, q: Point, r: number = PRISON.reach) => Math.hypot(p.x - q[0], p.y - q[1]) <= r;

export class Prison {
  readonly inmates = new Map<number, Inmate>();
  readonly guards: Guard[];
  progress: PrisonProgress;

  constructor(progress: PrisonProgress = freshPrison()) {
    this.progress = progress;
    this.guards = [
      ...PRISON.patrols.map((r, i): Guard => ({ x: r[0][0], y: r[0][1], ang: Math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]), mode: 0, route: i, leg: 1, until: 0, target: null, see: 0 })),
      ...PRISON.sleepers.map(([x, y]): Guard => ({ x, y, ang: Math.PI / 2, mode: 1, route: -1, leg: 0, until: 0, target: null, see: 0 })),
    ];
  }

  private cageIt(c: Inmate, slot: number) {
    const [x, y] = PRISON.cage.spots[slot % PRISON.cage.spots.length];
    if (c.wedge) c.wedge = false;
    Object.assign(c, { x, y, caged: true, act: null, actT: 0, lever: -1 });
  }

  inmate(slot: number): Inmate {
    let c = this.inmates.get(slot);
    if (!c) {
      c = { x: 0, y: 0, ang: 0, caged: true, act: null, actT: 0, lever: -1, wedge: false, throwAt: 0 };
      this.cageIt(c, slot);
      this.inmates.set(slot, c);
    }
    return c;
  }

  /** Можно ли стоять в точке (для свободных). */
  walkable(x: number, y: number): boolean {
    const m = PRISON.bounds;
    if (x < m || y < m || x > PRISON.w - m || y > PRISON.h - m) return false;
    const W = PRISON.wall;
    if (x > W.x0 - m && x < W.x1 + m && !(this.progress.gate && y > W.gate[0] + m && y < W.gate[1] - m)) return false;
    return !PRISON.crates.some((b) => inBox(x, y, b, m)) && !inBox(x, y, PRISON.cage.box, m);
  }

  /** Видно ли по прямой: ящики и частокол закрывают обзор. */
  sight(ax: number, ay: number, bx: number, by: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 16);
    const W = PRISON.wall;
    for (let i = 1; i < n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const y = ay + ((by - ay) * i) / n;
      if (PRISON.crates.some((b) => inBox(x, y, b))) return false;
      if (x > W.x0 && x < W.x1 && !(this.progress.gate && y > W.gate[0] && y < W.gate[1])) return false;
    }
    return true;
  }

  private sees(g: Guard, c: Inmate): boolean {
    if (g.mode === 1 || c.caged && c.act !== 'key') return false;
    const G = PRISON.guard;
    const d = Math.hypot(c.x - g.x, c.y - g.y);
    if (d <= G.touch) return true;
    if (PRISON.bushes.some(([x, y, r]) => Math.hypot(c.x - x, c.y - y) <= r) && d > G.bush) return false;
    const range = g.mode === 2 ? PRISON.sleeper.range : G.range;
    if (d > range) return false;
    // разбуженный оглядывается по сторонам, остальные смотрят только вперёд
    if (g.mode !== 2 && Math.abs(angDiff(Math.atan2(c.y - g.y, c.x - g.x), g.ang)) > G.half) return false;
    return this.sight(g.x, g.y, c.x, c.y);
  }

  step(dt: number, T: number, actors: readonly PrisonActor[], speed: number): PrisonEvent[] {
    const out: PrisonEvent[] = [];
    for (const a of actors) if (a.online) this.move(a, this.inmate(a.slot), dt, speed, T, out);
    const present = actors.filter((a) => a.online).map((a) => [a.slot, this.inmate(a.slot)] as const);
    this.guards.forEach((g, i) => {
      this.patrol(g, dt, T);
      if (g.mode === 1) {
        const loud = actors.some((a) => {
          const c = this.inmates.get(a.slot);
          return !!c && a.online && !c.caged && a.pw > PRISON.sleeper.loud && Math.hypot(c.x - g.x, c.y - g.y) <= PRISON.sleeper.hear;
        });
        if (loud) {
          g.mode = 2;
          g.until = T + PRISON.sleeper.awakeMs;
          out.push({ k: 'wake', guard: i });
        }
        return;
      }
      const seen = present.filter(([, c]) => this.sees(g, c));
      g.see = Math.max(0, Math.min(1, g.see + (seen.length ? dt : -2 * dt) / PRISON.guard.seeMs));
      if (g.see < 1) return;
      for (const [slot, c] of seen) {
        this.cageIt(c, slot);
        this.progress.caught = true;
        out.push({ k: 'caught', slot });
      }
      g.see = 0;
    });
    this.work(dt, present, out);
    return out;
  }

  private move(a: PrisonActor, c: Inmate, dt: number, speed: number, T: number, out: PrisonEvent[]) {
    if (a.pw <= 0) return;
    c.ang = a.ang;
    c.act = null;
    c.actT = 0;
    const s = speed * a.pw * (dt / 1000);
    const nx = c.x + Math.cos(a.ang) * s;
    const ny = c.y + Math.sin(a.ang) * s;
    if (c.caged) {
      const [x0, y0, x1, y1] = PRISON.cage.box;
      c.x = Math.max(x0 + 14, Math.min(x1 - 14, nx));
      c.y = Math.max(y0 + 14, Math.min(y1 - 14, ny));
      return;
    }
    if (this.walkable(nx, c.y)) c.x = nx;
    if (this.walkable(c.x, ny)) c.y = ny;
    if (c.lever >= 0 && !near(c, PRISON.levers[c.lever])) c.lever = -1;
  }

  private patrol(g: Guard, dt: number, T: number) {
    const G = PRISON.guard;
    if (g.mode === 1) return;
    if (g.mode === 2) {
      g.ang = angDiff(g.ang + (dt / 1000) * 2, 0);
      if (T >= g.until) {
        g.mode = g.route < 0 ? 1 : 0;
        g.see = 0;
      }
      return;
    }
    const goal = g.mode === 3 ? g.target! : PRISON.patrols[g.route][g.leg];
    const d = Math.hypot(goal[0] - g.x, goal[1] - g.y);
    if (d > 4) {
      const want = Math.atan2(goal[1] - g.y, goal[0] - g.x);
      const turn = (G.turn * dt) / 1000;
      g.ang += Math.max(-turn, Math.min(turn, angDiff(want, g.ang)));
      const s = Math.min(d, (G.speed * dt) / 1000);
      g.x += Math.cos(want) * s;
      g.y += Math.sin(want) * s;
      return;
    }
    if (g.mode === 3) {
      g.until += dt;
      if (g.until >= G.waitMs) {
        g.mode = 0;
        g.target = null;
      }
    } else g.leg = (g.leg + 1) % PRISON.patrols[g.route].length;
  }

  private busy(act: PrisonAct, c: Inmate): boolean {
    const P = this.progress;
    if (act === 'key') return c.caged;
    if (act === 'free') return !c.caged && near(c, PRISON.cage.door) && [...this.inmates.values()].some((o) => o.caged);
    if (c.caged) return false;
    if (act === 'gear') return !P.gear && near(c, PRISON.gear);
    if (act === 'winch') return !P.anchor && near(c, PRISON.winch);
    const i = act === 'rope0' ? 0 : 1;
    return !(P.ropes & (1 << i)) && near(c, PRISON.ropes[i]);
  }

  private work(dt: number, present: readonly (readonly [number, Inmate])[], out: PrisonEvent[]) {
    const P = this.progress;
    for (const [, c] of present) {
      if (!c.act) continue;
      if (!this.busy(c.act, c)) {
        c.act = null;
        c.actT = 0;
        continue;
      }
      c.actT += dt;
      if (c.actT < PRISON_ACTS[c.act]) continue;
      const act = c.act;
      c.act = null;
      c.actT = 0;
      if (act === 'key' || act === 'free') {
        for (const [slot, o] of this.inmates) {
          if (!o.caged) continue;
          o.caged = false;
          o.act = null;
          o.actT = 0;
          [o.x, o.y] = [PRISON.cage.door[0] + 8, PRISON.cage.door[1] + (slot % 2) * 30 - 15];
          out.push({ k: 'open', slot });
        }
        continue;
      }
      if (act === 'gear') P.gear = true;
      else if (act === 'winch') P.anchor = true;
      else P.ropes |= act === 'rope0' ? 1 : 2;
      out.push({ k: 'progress' });
    }
    if (!P.gate && this.leverHeld(0) && this.leverHeld(1)) {
      P.gate = true;
      for (const c of this.inmates.values()) c.lever = -1;
      out.push({ k: 'progress' });
    }
  }

  leverHeld(i: number): boolean {
    return this.progress.wedged === i || [...this.inmates.values()].some((c) => c.lever === i);
  }

  /** Готов ли корабль и все, кто в игре, у трапа. */
  canSail(online: readonly number[]): boolean {
    const P = this.progress;
    return P.gear && P.anchor && P.ropes === 3 && online.length > 0 && online.every((slot) => {
      const c = this.inmate(slot);
      return !c.caged && near(c, PRISON.ship, PRISON.shipReach);
    });
  }

  command(slot: number, op: PrisonOp, T: number, online: readonly number[]): { r: 'ok' | 'bad' | 'far' | 'cooldown' | 'locked'; events: PrisonEvent[] } {
    const c = this.inmate(slot);
    const done = (r: 'ok' | 'bad' | 'far' | 'cooldown' | 'locked', events: PrisonEvent[] = []) => ({ r, events });
    const P = this.progress;
    if (op === 'sail') return this.canSail(online) ? done('ok', [{ k: 'escaped' }]) : done('locked');
    if (op === 'pebble') {
      if (c.caged) return done('bad');
      if (T < c.throwAt) return done('cooldown');
      c.throwAt = T + PRISON.pebble.cooldownMs;
      const x = Math.max(PRISON.bounds, Math.min(PRISON.w - PRISON.bounds, c.x + Math.cos(c.ang) * PRISON.pebble.dist));
      const y = Math.max(PRISON.bounds, Math.min(PRISON.h - PRISON.bounds, c.y + Math.sin(c.ang) * PRISON.pebble.dist));
      // камень летит через ящики, но не за частокол, пока ворота закрыты
      const tx = !P.gate && (c.x < PRISON.wall.x0) !== (x < PRISON.wall.x0) ? (c.x < PRISON.wall.x0 ? PRISON.wall.x0 - 20 : PRISON.wall.x1 + 20) : x;
      for (const g of this.guards) {
        if ((g.mode !== 0 && g.mode !== 3) || Math.hypot(g.x - tx, g.y - y) > PRISON.pebble.hear) continue;
        if ((g.x < PRISON.wall.x0) !== (tx < PRISON.wall.x0)) continue;
        Object.assign(g, { mode: 3, target: [tx, y], until: 0 });
      }
      return done('ok', [{ k: 'pebble', x: tx, y }]);
    }
    if (op === 'wedge') {
      if (c.caged || c.wedge || P.wedged >= 0 || P.gate) return done('bad');
      if (!near(c, PRISON.wedge)) return done('far');
      if ([...this.inmates.values()].some((o) => o.wedge)) return done('bad');
      c.wedge = true;
      return done('ok', [{ k: 'progress' }]);
    }
    if (op === 'lever') {
      if (c.caged || P.gate) return done('bad');
      if (c.lever >= 0) {
        c.lever = -1;
        return done('ok');
      }
      const i = PRISON.levers.findIndex((l) => near(c, l));
      if (i < 0) return done('far');
      if (c.wedge) {
        c.wedge = false;
        P.wedged = i;
        return done('ok', [{ k: 'progress' }]);
      }
      c.lever = i;
      return done('ok');
    }
    c.act = op;
    c.actT = 0;
    if (!this.busy(op, c)) {
      c.act = null;
      return done('far');
    }
    return done('ok');
  }

  /**
   * [флаги (1 вещи, 2 ворота, 4 якорь), канаты (маска), клин на рычаге+1, рычаги держат (маска), часовых,
   *  (x, y, курс*100, режим, заметил %)..., (слот, x, y, флаги (1 в клетке, 2 с клином), действие+1, действие %)...]
   */
  row(): number[] {
    const P = this.progress;
    const acts = Object.keys(PRISON_ACTS) as PrisonAct[];
    const out = [(P.gear ? 1 : 0) | (P.gate ? 2 : 0) | (P.anchor ? 4 : 0), P.ropes, P.wedged + 1, (this.leverHeld(0) ? 1 : 0) | (this.leverHeld(1) ? 2 : 0), this.guards.length];
    for (const g of this.guards) out.push(Math.round(g.x), Math.round(g.y), Math.round(g.ang * 100), g.mode, Math.round(g.see * 100));
    for (const [slot, c] of this.inmates) out.push(slot, Math.round(c.x), Math.round(c.y), (c.caged ? 1 : 0) | (c.wedge ? 2 : 0), c.act ? acts.indexOf(c.act) + 1 : 0, c.act ? Math.round((c.actT / PRISON_ACTS[c.act]) * 100) : 0);
    return out;
  }
}
