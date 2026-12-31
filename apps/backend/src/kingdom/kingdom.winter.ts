/**
 * Зимний сезон в комнате королевства: большая ёлка, лестница, Снежная долина, сани, лыжи, снеговики, снежки и украшения.
 * Координаты и размеры повторяет клиент (winter/config.ts). Прогресс (`PersistedWinter`) переживает выключение сезона.
 * По сети идут только изменения состояния; снежинки, следы и огоньки клиент рисует сам.
 */
import { winterBit, type WinterFeature } from './kingdom.season';

export const VALLEY = {
  rect: { x0: -1560, y0: 100, x1: -200, y1: 1460 },
  bridge: { x0: -260, y0: 784, x1: 80, y1: 856 },
} as const;
export const MOUNTAIN = { x: -1420, y: 300, r: 900, h: 260 } as const;
/** Спуск: от вершины к подножию. */
export const TRACK_POINTS: readonly (readonly [number, number])[] = [
  [-1420, 320], [-1230, 320], [-1090, 470], [-1150, 700], [-1010, 870], [-790, 880], [-650, 1040], [-560, 1150],
];
export const SLED = { half: 55, slope: 240, drag: 0.5, brake: 340, max: 460, steer: 190, drift: 0.16, haulMs: 3500, reach: 90 } as const;
export const SLED_BASES: readonly (readonly [number, number])[] = [[-520, 1180], [-460, 1250]];
export const SKI = { speed: 1.3, grip: 3, glide: 1.1, slope: 420, max: 2 } as const;
/** Куда возвращается игрок, когда долина закрывается. */
export const VALLEY_HOME = [90, 820] as const;

export const TREE = { x: 1090, y: 1000, reach: 180, ladder: [1166, 986] as const, ladderReach: 80 } as const;
/** Праздничная площадь вокруг ели: центр города между складом, рынком и ратушей, свободный во всех королевствах. */
export const PLAZA_R = 135;
export const inPlaza = (x: number, y: number, pad = 0) => Math.hypot(x - TREE.x, y - TREE.y) < PLAZA_R + pad;
/** Ресурсы первых четырёх этапов: основание, ель, лестница, игрушки. */
export const TREE_COSTS: readonly Readonly<Record<string, number>>[] = [{ s: 20, w: 10 }, { w: 40 }, { w: 30, i: 6 }, { w: 15, s: 10, i: 8, f: 6 }];
export const BRANCH_SLOTS = [6, 5, 4] as const;
export const GARLANDS = 3;
export const GIFTS = 5;
/** Этапы: 0..3 стройка, 4..6 игрушки (нижние, средние, верхние ветки), 7 гирлянды, 8 подарки, 9 звезда, 10 готово. */
export const TREE_DONE = 10;
export const ORNAMENTS = 24; // 4 формы по 6 цветов
export const DECOR_COST = [4, 2, 6, 3, 3] as const; // гирлянда, венок, ёлочка, подарки, фонарь: дерево
export const DECOR_MAX = 60;
export const SNOWMEN_MAX = 12;
export const SNOWMAN_PARTS = 6;
export const SNOW_MAX = 5;
/** Сколько один строитель тратит на следующую часть снеговика; вдвоём - вдвое быстрее. */
export const PART_MS = 1400;
/** Дальность броска, ширина попадания и помощь прицелу (радианы). */
export const THROW = { range: 340, width: 46, aim: 0.35, cooldownMs: 900 } as const;

export type HeldKind = 0 | 1 | 2 | 3 | 4; // пусто, игрушка, гирлянда, подарок, звезда

export interface PersistedWinter {
  tree?: { stage: number; have: Record<string, number>; orn: number[][]; gar: number; gifts: number[]; litAt: number };
  decor?: number[][];
  men?: number[][];
  rec?: Record<string, number>;
  next?: number;
}

export interface WinterPlayer {
  uid: string;
  x: number;
  y: number;
  ang: number;
  pw: number;
  online: boolean;
  speedMul: number;
  /** Свободны ли руки и ноги: на земле, не в лодке, не у штурвала, не на ковре. */
  free: boolean;
}

export interface WinterHost {
  time: () => number;
  wallNow: () => number;
  player: (slot: number) => WinterPlayer | undefined;
  count: () => number;
  move: (slot: number, x: number, y: number) => void;
  emit: (...e: (string | number)[]) => void;
  dirty: () => void;
  /** Сколько ресурса есть в рюкзаке и доступном складе. */
  available: (slot: number, code: string) => number;
  spend: (slot: number, cost: [string, number][]) => boolean;
  /** Можно ли поставить украшение (не дорога, не здание, не ресурс, не сюжетный объект). */
  spotOk: (x: number, y: number) => boolean;
  /** Можно ли слепить здесь снеговика: не в здании, не на воде, дороге или стройке. */
  manSpotOk: (x: number, y: number) => boolean;
  walkChanged: () => void;
}

interface Status {
  level: number;
  held: HeldKind;
  variant: number;
  ski: boolean;
  vx: number;
  vy: number;
  snow: number;
  snowAt: number;
  ballAt: number;
  /** Держит снежок, готовый к броску. */
  hold: boolean;
  /** Какой снеговик лепит (0 - никакой) и откуда: отошёл - работа остановилась. */
  build: number;
  bx: number;
  by: number;
}

interface Sled {
  rider: number;
  /** 0 у подножия, 1 поднимается, 2 на вершине, 3 спуск. */
  phase: 0 | 1 | 2 | 3;
  s: number;
  u: number;
  v: number;
  at: number;
}

export type WinterResult = 'ok' | 'bad' | 'far' | 'poor' | 'closed' | 'busy' | 'cap' | 'held' | 'cooldown' | 'spot';

// ---------------------------------------------------------------- трасса и высота

/** Сглаженная ломаная спуска (Catmull-Rom), считается один раз. */
const TRACK: { x: number; y: number; s: number }[] = (() => {
  const P = TRACK_POINTS;
  const out: { x: number; y: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [p0, p1, p2, p3] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
    for (let k = i ? 1 : 0; k <= 12; k++) {
      const t = k / 12;
      const at = (c: 0 | 1) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
      const x = at(0);
      const y = at(1);
      const last = out[out.length - 1];
      if (last) s += Math.hypot(x - last.x, y - last.y);
      out.push({ x, y, s });
    }
  }
  return out;
})();
export const TRACK_LENGTH = TRACK[TRACK.length - 1].s;

/** Точка трассы на расстоянии `s` и единичное направление вниз. */
export function trackAt(s: number): { x: number; y: number; dx: number; dy: number } {
  const c = Math.max(0, Math.min(TRACK_LENGTH, s));
  let i = 1;
  while (i < TRACK.length - 1 && TRACK[i].s < c) i++;
  const a = TRACK[i - 1];
  const b = TRACK[i];
  const len = b.s - a.s || 1;
  const k = (c - a.s) / len;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
}

export const inValley = (x: number, y: number) => x < -180 && x >= VALLEY.rect.x0 - 40 && y >= VALLEY.rect.y0 - 40 && y <= VALLEY.rect.y1 + 40;

export function heightAt(x: number, y: number): number {
  if (!inValley(x, y)) return 0;
  const k = 1 - Math.hypot(x - MOUNTAIN.x, y - MOUNTAIN.y) / MOUNTAIN.r;
  return k > 0 ? MOUNTAIN.h * Math.pow(k, 1.3) : 0;
}

const near = (p: { x: number; y: number }, x: number, y: number, r: number) => Math.hypot(p.x - x, p.y - y) <= r;
const emptyTree = () => ({ stage: 0, have: {} as Record<string, number>, orn: [] as number[][], gar: 0, gifts: [] as number[], litAt: 0 });

export class Winter {
  flags = 0;
  tree = emptyTree();
  decor: number[][] = [];
  men: number[][] = [];
  records: Record<string, number> = {};
  private next = 1;
  /** Накопленное время работы над снеговиком, по его id. */
  private work = new Map<number, number>();
  private status = new Map<string, Status>();
  private sleds: Sled[] = SLED_BASES.map(() => ({ rider: -1, phase: 0, s: 0, u: 0, v: 0, at: 0 }));

  constructor(private readonly host: WinterHost) {}

  load(saved: PersistedWinter | undefined) {
    if (!saved) return;
    const t = saved.tree;
    if (t) this.tree = { stage: Math.max(0, Math.min(TREE_DONE, t.stage | 0)), have: { ...t.have }, orn: (t.orn ?? []).map((o) => [...o]), gar: t.gar | 0, gifts: [...(t.gifts ?? [])], litAt: t.litAt || 0 };
    this.decor = (saved.decor ?? []).map((d) => [...d]);
    this.men = (saved.men ?? []).map((d) => [...d]).filter((m) => m[3] > 0);
    this.records = { ...saved.rec };
    // украшения и снеговики, оказавшиеся на площади, отодвигаются за её край
    for (const [list, i] of [[this.decor, 2], [this.men, 1]] as const)
      for (const q of list) {
        if (!inPlaza(q[i], q[i + 1], 5)) continue;
        const a = Math.atan2(q[i + 1] - TREE.y, q[i] - TREE.x);
        q[i] = Math.round(TREE.x + Math.cos(a) * (PLAZA_R + 15));
        q[i + 1] = Math.round(TREE.y + Math.sin(a) * (PLAZA_R + 15));
      }
    this.next = saved.next ?? 1 + Math.max(0, ...this.decor.map((d) => d[0]), ...this.men.map((d) => d[0]));
  }

  serialize(): PersistedWinter | undefined {
    const t = this.tree;
    const used = t.stage > 0 || Object.keys(t.have).length > 0;
    if (!used && !this.decor.length && !this.men.length && !Object.keys(this.records).length) return undefined;
    return {
      tree: used ? { stage: t.stage, have: { ...t.have }, orn: t.orn.map((o) => [...o]), gar: t.gar, gifts: [...t.gifts], litAt: t.litAt } : undefined,
      decor: this.decor.length ? this.decor.map((d) => [...d]) : undefined,
      men: this.men.length ? this.men.map((d) => [...d]) : undefined,
      rec: Object.keys(this.records).length ? { ...this.records } : undefined,
      next: this.next,
    };
  }

  on(f: WinterFeature): boolean {
    return (this.flags & winterBit(f)) !== 0;
  }

  private st(uid: string): Status {
    let s = this.status.get(uid);
    if (!s) this.status.set(uid, (s = { level: 0, held: 0, variant: 0, ski: false, vx: 0, vy: 0, snow: 0, snowAt: -1e9, ballAt: -1e9, hold: false, build: 0, bx: 0, by: 0 }));
    return s;
  }

  view() {
    const players = Array.from({ length: this.host.count() }, (_, i) => {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      return [s.level, s.held, s.variant, s.ski ? 1 : 0, s.snow, this.records[p.uid] ?? 0, s.hold ? 1 : 0, s.build];
    });
    return { f: this.flags, t: this.tree, d: this.decor, m: this.men, s: this.sleds.map((q) => [q.rider, q.phase, q.phase === 3 ? Math.round(this.host.time() - q.at) : 0]), p: players };
  }

  private changed(save = true) {
    if (save) this.host.dirty();
    this.host.emit('Xa', JSON.stringify(this.view()));
  }

  /** Настройки сезона сменились: всё, что стало недоступно, безопасно завершается. */
  apply(flags: number) {
    if (flags === this.flags) return;
    const wasValley = this.on('valley');
    this.flags = flags;
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      if (!this.on('tree')) {
        s.level = 0;
        s.held = 0;
      }
      if (!this.on('rides')) s.ski = false;
      if (!this.on('snowmen')) {
        s.snow = 0;
        s.hold = false;
        s.build = 0;
      }
    }
    for (let i = 0; i < this.sleds.length; i++) if (!this.on('rides') || !this.on('valley')) this.release(i);
    this.host.walkChanged();
    if (wasValley && !this.on('valley')) for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      if (inValley(p.x, p.y)) this.host.move(i, VALLEY_HOME[0], VALLEY_HOME[1]);
    }
    this.changed(false);
  }

  private sledOf(slot: number) {
    return this.sleds.findIndex((q) => q.rider === slot);
  }

  /** Овечка на лестнице или в санях: обычное движение и нападения на неё не действуют. */
  holds(slot: number): boolean {
    const p = this.host.player(slot);
    return !!p && (this.st(p.uid).level > 0 || this.sledOf(slot) >= 0);
  }

  skiing(slot: number): boolean {
    const p = this.host.player(slot);
    return !!p && this.st(p.uid).ski;
  }

  /** Сани освобождаются и возвращаются к подножию; ездок сходит рядом. */
  private release(i: number) {
    const q = this.sleds[i];
    const slot = q.rider;
    if (slot < 0) return;
    q.rider = -1;
    q.phase = 0;
    q.v = q.u = q.s = 0;
    const [x, y] = SLED_BASES[i];
    this.host.move(slot, x + 46, y);
  }

  onOffline(slot: number) {
    const p = this.host.player(slot);
    if (!p) return;
    const s = this.st(p.uid);
    const i = this.sledOf(slot);
    if (i >= 0) this.release(i);
    if (s.level || s.held || s.ski || s.hold || s.build || i >= 0) {
      s.hold = false;
      s.build = 0;
      s.level = 0;
      s.held = 0;
      s.ski = false;
      s.vx = s.vy = 0;
      this.changed(false);
    }
  }

  /** Лыжи: разгон, накат и уклон горы. Возвращает новую точку до проверки границ. */
  skiStep(slot: number, speed: number, dt: number): [number, number] {
    const p = this.host.player(slot)!;
    const s = this.st(p.uid);
    const sec = dt / 1000;
    const top = speed * SKI.speed;
    const k = Math.min(1, sec * (p.pw > 0 ? SKI.grip : SKI.glide));
    s.vx += (Math.cos(p.ang) * top * p.pw - s.vx) * k;
    s.vy += (Math.sin(p.ang) * top * p.pw - s.vy) * k;
    if (inValley(p.x, p.y)) {
      s.vx -= ((heightAt(p.x + 8, p.y) - heightAt(p.x - 8, p.y)) / 16) * SKI.slope * sec;
      s.vy -= ((heightAt(p.x, p.y + 8) - heightAt(p.x, p.y - 8)) / 16) * SKI.slope * sec;
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v > speed * SKI.max) {
      s.vx *= (speed * SKI.max) / v;
      s.vy *= (speed * SKI.max) / v;
    } else if (v < 6 && !p.pw) s.vx = s.vy = 0;
    return [p.x + s.vx * sec, p.y + s.vy * sec];
  }

  /** Лепка идёт сама, пока строитель стоит рядом; части добавляются по одной. */
  private build(dt: number) {
    const crews = new Map<number, Status[]>();
    let stopped = false;
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      if (!s.build) continue;
      const man = this.men.find((m) => m[0] === s.build);
      if (!man || man[3] >= SNOWMAN_PARTS || !p.online || !p.free || this.holds(i) || Math.hypot(p.x - s.bx, p.y - s.by) > 40) {
        s.build = 0;
        stopped = true;
        continue;
      }
      const crew = crews.get(man[0]);
      if (crew) crew.push(s);
      else crews.set(man[0], [s]);
    }
    let grown = false;
    for (const [id, crew] of crews) {
      const man = this.men.find((m) => m[0] === id)!;
      const ms = (this.work.get(id) ?? 0) + dt * crew.length;
      if (ms < PART_MS) {
        this.work.set(id, ms);
        continue;
      }
      this.work.delete(id);
      man[3]++;
      grown = true;
      if (man[3] >= SNOWMAN_PARTS) for (const s of crew) s.build = 0;
    }
    // брошенный до первого кома снеговик не остаётся пустым местом
    if (stopped) this.men = this.men.filter((m) => m[3] > 0 || crews.has(m[0]));
    if (grown || stopped) this.changed(grown);
  }

  step(dt: number) {
    this.build(dt);
    for (let i = 0; i < this.sleds.length; i++) {
      const q = this.sleds[i];
      if (q.rider < 0) continue;
      const p = this.host.player(q.rider);
      if (!p || !p.online) {
        this.release(i);
        this.changed(false);
        continue;
      }
      const sec = dt / 1000;
      if (q.phase === 1) {
        const k = Math.min(1, (this.host.time() - q.at) / SLED.haulMs);
        q.s = TRACK_LENGTH * (1 - k);
        if (k >= 1) {
          q.phase = 2;
          this.changed(false);
        }
      } else if (q.phase === 3) {
        const a = trackAt(q.s);
        const b = trackAt(q.s + 40);
        // ввод раскладывается вдоль трассы (назад - тормоз) и поперёк неё (руль)
        const ix = Math.cos(p.ang) * p.pw;
        const iy = Math.sin(p.ang) * p.pw;
        const along = ix * a.dx + iy * a.dy;
        const side = -ix * a.dy + iy * a.dx;
        q.v += (SLED.slope - SLED.drag * q.v - (along < -0.4 ? SLED.brake : 0)) * sec;
        q.v = Math.max(0, Math.min(SLED.max, q.v));
        const turn = a.dx * b.dy - a.dy * b.dx; // куда заворачивает трасса
        q.u += (side * SLED.steer - turn * q.v * SLED.drift * 6) * sec;
        if (Math.abs(q.u) > SLED.half) {
          q.u = Math.sign(q.u) * SLED.half;
          q.v *= Math.pow(0.55, sec); // задел сугроб
        }
        q.s += q.v * sec;
        if (q.s >= TRACK_LENGTH) {
          const ms = Math.round(this.host.time() - q.at);
          const best = this.records[p.uid];
          if (!best || ms < best) this.records[p.uid] = ms;
          this.host.emit('Xe', q.rider, ms, this.records[p.uid]);
          this.release(i);
          this.changed();
          continue;
        }
      }
      if (q.phase === 0) continue;
      const at = trackAt(q.s);
      this.host.move(q.rider, at.x - at.dy * q.u, at.y + at.dx * q.u);
      p.ang = Math.atan2(at.dy, at.dx);
    }
  }

  // ---------------------------------------------------------------- действия

  act(slot: number, op: unknown, arg?: unknown): WinterResult {
    const p = this.host.player(slot);
    if (!p || !p.online || typeof op !== 'string') return 'bad';
    const n = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
    switch (op) {
      case 'give': return this.give(slot, p);
      case 'take': return this.take(p, n);
      case 'put': return this.put(slot, p, n);
      case 'drop': return this.drop(p);
      case 'climb': return this.climb(slot, p, n);
      case 'hand': return this.hand(slot, p);
      case 'ski': return this.ski(slot, p);
      case 'sled': case 'haul': case 'go': case 'off': return this.sled(slot, p, op, n);
      case 'snow': return this.snow(slot, p);
      case 'ball': return this.ball(slot, p, arg);
      case 'hold': return this.holdBall(slot, p, n);
      case 'man': return this.snowman(slot, p, n);
      case 'deco': return this.decorate(slot, p, n);
      case 'undeco': return this.undecorate(p);
      default: return 'bad';
    }
  }

  private give(slot: number, p: WinterPlayer): WinterResult {
    const t = this.tree;
    if (!this.on('tree') || t.stage >= TREE_COSTS.length || !p.free) return 'bad';
    if (!near(p, TREE.x, TREE.y, TREE.reach)) return 'far';
    const cost: [string, number][] = [];
    for (const [code, need] of Object.entries(TREE_COSTS[t.stage])) {
      const n = Math.min(need - (t.have[code] ?? 0), this.host.available(slot, code));
      if (n > 0) cost.push([code, n]);
    }
    if (!cost.length || !this.host.spend(slot, cost)) return 'poor';
    for (const [code, n] of cost) t.have[code] = (t.have[code] ?? 0) + n;
    if (Object.entries(TREE_COSTS[t.stage]).every(([code, need]) => (t.have[code] ?? 0) >= need)) this.advance();
    this.changed();
    return 'ok';
  }

  private full(level: number) {
    return this.tree.orn.filter((o) => o[0] === level).length >= BRANCH_SLOTS[level];
  }

  private advance() {
    this.tree.stage++;
    this.tree.have = {};
    this.host.emit('Xd', this.tree.stage);
    // ветки, украшенные заранее, засчитываются сразу
    if (this.tree.stage >= 4 && this.tree.stage <= 6 && this.full(this.tree.stage - 4)) this.advance();
  }

  private take(p: WinterPlayer, variant: number): WinterResult {
    const t = this.tree;
    const s = this.st(p.uid);
    if (!this.on('tree') || !p.free || s.level > 0 || t.stage < 2 || t.stage >= TREE_DONE) return 'bad';
    if (!near(p, TREE.x, TREE.y, TREE.reach)) return 'far';
    if (s.held) return 'held';
    // игрушки вешают, как только стоит ель; остальное - по своим этапам
    const kind: HeldKind = t.stage <= 6 ? 1 : t.stage === 7 ? 2 : t.stage === 8 ? 3 : 4;
    s.held = kind;
    s.hold = false;
    s.variant = Math.max(0, Math.min(ORNAMENTS - 1, variant));
    this.changed(false);
    return 'ok';
  }

  private put(slot: number, p: WinterPlayer, place: number): WinterResult {
    const t = this.tree;
    const s = this.st(p.uid);
    if (!this.on('tree') || !s.held) return 'bad';
    if (!s.level && !near(p, TREE.x, TREE.y, TREE.reach)) return 'far';
    if (s.held === 1) {
      const level = s.level;
      if (t.stage < 2 || t.stage > 6 || level > 2) return 'closed';
      if (place < 0 || place >= BRANCH_SLOTS[level]) return 'bad';
      if (t.orn.some((o) => o[0] === level && o[1] === place)) return 'busy';
      t.orn.push([level, place, s.variant]);
      if (t.stage >= 4 && this.full(t.stage - 4)) this.advance();
    } else if (s.held === 2) {
      // гирлянды идут снизу вверх: каждая со своей ступени
      if (t.stage !== 7 || s.level !== t.gar) return 'closed';
      if (++t.gar >= GARLANDS) this.advance();
    } else if (s.held === 3) {
      if (t.stage !== 8 || s.level !== 0) return 'closed';
      if (place < 0 || place >= GIFTS) return 'bad';
      if (t.gifts.includes(place)) return 'busy';
      t.gifts.push(place);
      if (t.gifts.length >= GIFTS) this.advance();
    } else {
      if (t.stage !== 9 || s.level !== 3) return 'closed';
      this.advance();
      t.litAt = this.host.wallNow();
      this.host.emit('Xc', slot);
    }
    s.held = 0;
    this.changed();
    return 'ok';
  }

  private drop(p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.held) return 'bad';
    s.held = 0;
    this.changed(false);
    return 'ok';
  }

  private climb(slot: number, p: WinterPlayer, dir: number): WinterResult {
    const s = this.st(p.uid);
    if (dir !== 1 && dir !== -1) return 'bad';
    if (!this.on('tree') || this.tree.stage < 3) return 'closed';
    if (!s.level) {
      if (dir < 0 || !p.free || s.ski || this.sledOf(slot) >= 0) return 'bad';
      if (!near(p, TREE.ladder[0], TREE.ladder[1], TREE.ladderReach)) return 'far';
    }
    const top = this.tree.stage >= 9 ? 3 : 2;
    const level = s.level + dir;
    if (level < 0 || level > top) return 'bad';
    s.level = level;
    s.hold = false;
    this.host.move(slot, TREE.ladder[0], TREE.ladder[1]);
    this.changed(false);
    return 'ok';
  }

  /** Снизу передать украшение напарнику на лестнице. */
  private hand(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.held || s.level) return 'bad';
    if (!near(p, TREE.ladder[0], TREE.ladder[1], TREE.ladderReach * 1.6)) return 'far';
    for (let i = 0; i < this.host.count(); i++) {
      const q = this.host.player(i)!;
      const other = this.st(q.uid);
      if (i === slot || !q.online || !other.level || other.held) continue;
      other.held = s.held;
      other.variant = s.variant;
      s.held = 0;
      this.changed(false);
      return 'ok';
    }
    return 'bad';
  }

  private ski(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.ski && (!this.on('rides') || !p.free || s.level || this.sledOf(slot) >= 0)) return 'bad';
    s.ski = !s.ski;
    s.vx = s.vy = 0;
    this.changed(false);
    return 'ok';
  }

  private sled(slot: number, p: WinterPlayer, op: string, id: number): WinterResult {
    const mine = this.sledOf(slot);
    if (op === 'sled') {
      const s = this.st(p.uid);
      const q = this.sleds[id];
      if (!q || !this.on('rides') || !this.on('valley') || mine >= 0 || !p.free || s.level) return 'bad';
      if (q.rider >= 0) return 'busy';
      const [x, y] = SLED_BASES[id];
      if (!near(p, x, y, SLED.reach)) return 'far';
      s.ski = false;
      s.held = 0;
      s.hold = false;
      q.rider = slot;
      q.phase = 0;
      this.host.move(slot, x, y);
    } else if (mine < 0) return 'bad';
    else if (op === 'off') this.release(mine);
    else {
      const q = this.sleds[mine];
      if (op === 'haul' && q.phase === 0) {
        q.phase = 1;
        q.at = this.host.time();
        q.s = TRACK_LENGTH;
      } else if (op === 'go' && q.phase === 2) {
        q.phase = 3;
        q.at = this.host.time();
        q.s = q.u = 0;
        q.v = 60;
      } else return 'bad';
    }
    this.changed(false);
    return 'ok';
  }

  private snow(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !p.free || this.holds(slot)) return 'bad';
    if (s.snow >= SNOW_MAX) return 'cap';
    if (this.host.time() - s.snowAt < 600) return 'cooldown';
    s.snowAt = this.host.time();
    s.snow++;
    s.build = 0;
    this.host.emit('Xs', slot);
    this.changed(false);
    return 'ok';
  }

  /** Взять снежок в копытца (1) или убрать (0). */
  private holdBall(slot: number, p: WinterPlayer, on: number): WinterResult {
    const s = this.st(p.uid);
    if (on !== 1) {
      if (!s.hold) return 'ok';
      s.hold = false;
    } else {
      if (!this.on('snowmen') || !s.snow || !p.free || this.holds(slot) || s.held) return 'bad';
      s.hold = true;
      s.build = 0;
    }
    this.changed(false);
    return 'ok';
  }

  /**
   * Бросок в сторону `arg` (радианы * 1000). Летит по прямой; в напарника - если он на линии или рядом с ней.
   * Только веселье: ни урона, ни остановки.
   */
  private ball(slot: number, p: WinterPlayer, arg: unknown): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !s.hold || !s.snow || !p.free) return 'bad';
    if (this.host.time() - s.ballAt < THROW.cooldownMs) return 'cooldown';
    const ang = typeof arg === 'number' && Number.isFinite(arg) && Math.abs(arg) <= 7000 ? arg / 1000 : p.ang;
    let target = -1;
    let x = p.x + Math.cos(ang) * THROW.range;
    let y = p.y + Math.sin(ang) * THROW.range;
    let best: number = THROW.range;
    for (let i = 0; i < this.host.count(); i++) {
      const q = this.host.player(i)!;
      if (i === slot || !q.online) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const off = Math.atan2(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - ang), Math.cos(Math.atan2(q.y - p.y, q.x - p.x) - ang));
      const onLine = Math.cos(off) > 0 && Math.abs(Math.sin(off) * d) < THROW.width;
      if (d > best || !(onLine || Math.abs(off) < THROW.aim)) continue;
      best = d;
      target = i;
      x = q.x;
      y = q.y;
    }
    s.ballAt = this.host.time();
    s.snow--;
    if (!s.snow) s.hold = false;
    this.host.emit('Xb', slot, Math.round(p.x), Math.round(p.y), Math.round(x), Math.round(y), target);
    this.changed(false);
    return 'ok';
  }

  private ahead(p: WinterPlayer, d: number): [number, number] {
    return [Math.round(p.x + Math.cos(p.ang) * d), Math.round(p.y + Math.sin(p.ang) * d)];
  }

  private placeOk(x: number, y: number, gap: number, man = false): boolean {
    if (near({ x, y }, TREE.x, TREE.y, TREE.reach - 40)) return false;
    if ([...this.decor.map((d) => [d[2], d[3]]), ...this.men.map((m) => [m[1], m[2]])].some(([dx, dy]) => Math.hypot(dx - x, dy - y) < gap)) return false;
    if (inValley(x, y)) return !SLED_BASES.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 90) && !TRACK.some((q) => Math.hypot(q.x - x, q.y - y) < SLED.half + 30);
    return man ? this.host.manSpotOk(x, y) : this.host.spotOk(x, y);
  }

  /** `man`: взяться за недостроенного снеговика рядом (вместе - быстрее) или начать нового перед собой. Снежки не тратятся. */
  private snowman(slot: number, p: WinterPlayer, variant: number): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !p.free || this.holds(slot)) return 'bad';
    if (s.build) return 'ok';
    let man = this.men.find((m) => m[3] < SNOWMAN_PARTS && near(p, m[1], m[2], 120));
    if (!man) {
      if (this.men.length >= SNOWMEN_MAX) return 'cap';
      const [x, y] = this.ahead(p, 70);
      if (!this.placeOk(x, y, 60, true)) return 'spot';
      man = [this.next++, x, y, 0, variant >= 0 && variant < 4 ? variant : 0];
      this.men.push(man);
    }
    s.build = man[0];
    s.hold = false;
    s.bx = p.x;
    s.by = p.y;
    this.changed(false);
    return 'ok';
  }

  private decorate(slot: number, p: WinterPlayer, type: number): WinterResult {
    if (!this.on('decor') || !p.free || this.holds(slot) || type < 0 || type >= DECOR_COST.length) return 'bad';
    if (this.decor.length >= DECOR_MAX) return 'cap';
    const [x, y] = this.ahead(p, 80);
    if (!this.placeOk(x, y, 56)) return 'closed';
    if (!this.host.spend(slot, [['w', DECOR_COST[type]]])) return 'poor';
    this.decor.push([this.next++, type, x, y]);
    this.changed();
    return 'ok';
  }

  private undecorate(p: WinterPlayer): WinterResult {
    if (!this.on('decor') && !this.on('snowmen')) return 'bad';
    const list: { from: number[][]; i: number; d: number }[] = [];
    if (this.on('decor')) this.decor.forEach((q, i) => list.push({ from: this.decor, i, d: Math.hypot(q[2] - p.x, q[3] - p.y) }));
    if (this.on('snowmen')) this.men.forEach((q, i) => list.push({ from: this.men, i, d: Math.hypot(q[1] - p.x, q[2] - p.y) }));
    const best = list.sort((a, b) => a.d - b.d)[0];
    if (!best || best.d > 110) return 'far';
    best.from.splice(best.i, 1);
    this.changed();
    return 'ok';
  }
}
