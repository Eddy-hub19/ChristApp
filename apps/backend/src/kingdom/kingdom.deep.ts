/**
 * Глава 16 «Молчание глубин» (подглавы 81-90, зона 8): течения, колокола, жемчуг на постаментах, колёса стел,
 * огни глубин и Левиафан в три фазы с освобождением песней. Не знает про комнату: положения овечек получает снаружи,
 * пройденные точки, урон и снос отдаёт событиями. Воздух - `kingdom.breath.ts`. Числа черновые, владельцем не утверждены.
 */
import type { Waters } from './kingdom.breath';

export const DEEP_ZONE = 8;

/** Точки, которые проходятся только механикой. */
export const DEEP_POINTS: readonly number[] = [6, 7, 8, 15, 16, 17, 18, 19, 21, 22, 23, 27, 28];

type Spot = readonly [number, number];
type Box = readonly [number, number, number, number];

export const DEEP = {
  reach: 55,
  waters: {
    water: [[15420, 4100, 18460, 4560]],
    arches: [],
    /** Воздушные купола: у начала каждого участка и на арене. */
    pockets: [
      [15430, 4380, 55],
      [15740, 4430, 55],
      [16080, 4380, 55],
      [16420, 4330, 55],
      [16760, 4280, 55],
      [17100, 4230, 55],
      [17440, 4280, 55],
      [17780, 4330, 55],
      [18120, 4380, 55],
      [18420, 4470, 50],
    ],
    deep: true,
  } as Waters,
  /** Коралловые доспехи берут на сухом причале. */
  armor: [15090, 4390] as Spot,
  /** Течения: прямоугольник, снос (ед./с), сколько дует и стихает; `until` - точка, после которой выключено. */
  currents: [
    { box: [15500, 4250, 15600, 4510] as Box, push: -70, onMs: 2500, offMs: 2000, until: 5 },
    { box: [17840, 4200, 17990, 4460] as Box, push: -80, onMs: 3000, offMs: 1500, until: 25 },
  ],
  bells: { spots: { 6: [15770, 4380], 7: [15880, 4490], 8: [15990, 4390] } as Record<number, Spot>, order: [7, 6, 8] as const, limitMs: 12_000 },
  pearls: {
    /** Где лежат белая, розовая и чёрная жемчужины. */
    spots: [[16760, 4370], [16950, 4180], [17060, 4370]] as readonly Spot[],
    pedestals: { 15: [16790, 4230], 16: [16900, 4340], 17: [17010, 4240] } as Record<number, Spot>,
    /** Постамент -> номер жемчужины (так записано в свитках библиотеки). */
    goal: { 16: 0, 15: 1, 17: 2 } as Record<number, number>,
  },
  wheels: { spots: { 18: [17130, 4180], 19: [17240, 4290] } as Record<number, Spot>, goal: { 18: 2, 19: 3 } as Record<number, number> },
  lights: { spots: { 21: [17470, 4230], 22: [17580, 4340], 23: [17690, 4240] } as Record<number, Spot>, order: [22, 21, 23] as const, limitMs: 10_000 },
  boss: {
    at: [18310, 4350] as Spot,
    radius: 46,
    hp: 36,
    hpSolo: 24,
    swing: 100,
    bow: 320,
    /** Атак в серии, после неё Левиафан выдыхается на `openMs` - это и есть окно. */
    series: 3,
    everyMs: 1800,
    openMs: 4500,
    lunge: { warnMs: 900, r: 44, dmg: 2 },
    shock: { warnMs: 1500, r: 66, dmg: 3, coral: 2 },
    whirl: { warnMs: 1200, r: 75, lifeMs: 4000, pull: 55, core: 22, dmg: 2, tickMs: 1000 },
  },
  /** Чёрные цепи рвутся песней: три колокола-раковины в порядке из свитков. */
  song: { spots: [[18150, 4290], [18420, 4290], [18150, 4480]] as readonly Spot[], order: [2, 0, 1] as const },
} as const;

export type DeepResult = 'ok' | 'bad' | 'far' | 'busy' | 'locked';
export type DeepFx = 'bell' | 'wrong' | 'pearl' | 'wheel' | 'light' | 'lunge' | 'shock' | 'whirl' | 'open' | 'bosshit' | 'phase' | 'defeat' | 'song' | 'freed';

export type DeepEvent =
  | { k: 'point'; id: number }
  | { k: 'strike'; slot: number; dmg: number; x: number; y: number; shock: boolean }
  /** Снос течением или водоворотом: на сколько сдвинуть. */
  | { k: 'drift'; slot: number; dx: number; dy: number }
  | { k: 'fx'; name: DeepFx; a: number; b?: number };

export interface DeepActor {
  slot: number;
  uid: string;
  x: number;
  y: number;
}

export interface PersistedDeep {
  /** Положения колёс 18 и 19. */
  w?: number[];
  p?: number;
  /** uid с коралловыми доспехами. */
  c?: string[];
}

const near = (x: number, y: number, p: Spot, r: number = DEEP.reach) => Math.hypot(x - p[0], y - p[1]) <= r;
const inBox = (x: number, y: number, [x0, y0, x1, y1]: Box) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inArena = (a: DeepActor) => a.x >= 18060 && a.y >= 4250;

interface Mark {
  kind: 'lunge' | 'shock';
  x: number;
  y: number;
  at: number;
}

export class Deep {
  wheels: [number, number] = [0, 0];
  readonly coral = new Set<string>();
  /** Достигнутая фаза Левиафана: контрольная точка боя. */
  phase = 0;

  // дальше - начинается заново после перезапуска
  bells = 0;
  private bellsAt = 0;
  lights = 0;
  private lightsAt = 0;
  /** Слот -> номер жемчужины в лапах. */
  readonly carried = new Map<number, number>();
  hits = 0;
  openUntil = 0;
  private nextAt = 0;
  private attacks = 0;
  marks: Mark[] = [];
  whirl: { x: number; y: number; from: number; until: number } | null = null;
  private whirlTick = 0;
  song = 0;
  private T = 0;

  constructor(private readonly solo: boolean) {}

  static restore(solo: boolean, s?: PersistedDeep): Deep {
    const d = new Deep(solo);
    const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    if (!s) return d;
    d.wheels = [int(s.w?.[0], 3), int(s.w?.[1], 3)];
    d.phase = int(s.p, 2);
    for (const uid of s.c ?? []) if (typeof uid === 'string') d.coral.add(uid);
    d.hits = d.phase * d.perPhase();
    return d;
  }

  serialize(): PersistedDeep | undefined {
    const turned = this.wheels[0] || this.wheels[1];
    if (!turned && !this.phase && !this.coral.size) return undefined;
    return { w: turned ? [...this.wheels] : undefined, p: this.phase || undefined, c: this.coral.size ? [...this.coral] : undefined };
  }

  restartChapter(): Deep {
    const d = new Deep(this.solo);
    for (const uid of this.coral) d.coral.add(uid);
    return d;
  }

  maxHp(): number {
    return this.solo ? DEEP.boss.hpSolo : DEEP.boss.hp;
  }

  private perPhase(): number {
    return this.maxHp() / 3;
  }

  hp(): number {
    return Math.max(0, this.maxHp() - this.hits);
  }

  fighting(seen: (id: number) => boolean): boolean {
    return seen(26) && !seen(27);
  }

  drop(slot: number) {
    // жемчужина возвращается на своё место
    this.carried.delete(slot);
  }

  /** Течение сейчас: 0 тихо, 1 дует. */
  current(i: number, T: number, seen: (id: number) => boolean): 0 | 1 {
    const c = DEEP.currents[i];
    return !seen(c.until) && T % (c.onMs + c.offMs) < c.onMs ? 1 : 0;
  }

  hit(x: number, y: number, bow: boolean, seen: (id: number) => boolean, T: number): { r: DeepResult; events: DeepEvent[] } {
    const B = DEEP.boss;
    if (!this.fighting(seen) || !near(x, y, B.at, bow ? B.bow : B.swing)) return { r: 'far', events: [] };
    if (T >= this.openUntil) return { r: 'locked', events: [] };
    this.hits++;
    const events: DeepEvent[] = [{ k: 'fx', name: 'bosshit', a: this.hp() }];
    const done = Math.floor(this.hits / this.perPhase());
    if (done > this.phase) {
      this.phase = Math.min(2, done);
      this.openUntil = 0;
      this.attacks = 0;
      this.marks = [];
      this.whirl = null;
      events.push({ k: 'fx', name: 'phase', a: done });
    }
    if (this.hits >= this.maxHp()) events.push({ k: 'point', id: 27 }, { k: 'fx', name: 'defeat', a: 0 });
    return { r: 'ok', events };
  }

  step(dt: number, T: number, actors: readonly DeepActor[], seen: (id: number) => boolean): DeepEvent[] {
    this.T = T;
    const out: DeepEvent[] = [];
    if (this.bells && T - this.bellsAt > DEEP.bells.limitMs) this.bells = 0;
    if (this.lights && T - this.lightsAt > DEEP.lights.limitMs) this.lights = 0;
    DEEP.currents.forEach((c, i) => {
      if (!this.current(i, T, seen)) return;
      for (const a of actors) if (inBox(a.x, a.y, c.box)) out.push({ k: 'drift', slot: a.slot, dx: (c.push * dt) / 1000, dy: 0 });
    });
    this.stepBoss(dt, T, actors, seen, out);
    return out;
  }

  private stepBoss(dt: number, T: number, actors: readonly DeepActor[], seen: (id: number) => boolean, out: DeepEvent[]) {
    const B = DEEP.boss;
    const here = actors.filter(inArena);
    if (!this.fighting(seen) || !here.length) {
      this.hits = seen(27) ? this.maxHp() : this.phase * this.perPhase();
      this.marks = [];
      this.whirl = null;
      this.openUntil = this.nextAt = this.attacks = 0;
      return;
    }
    if (!this.nextAt) this.nextAt = T + B.everyMs;
    if (T >= this.nextAt && T >= this.openUntil) this.attack(T, here, out);
    for (const m of this.marks.filter((q) => T >= q.at)) {
      const a = B[m.kind];
      for (const p of here) if (Math.hypot(p.x - m.x, p.y - m.y) <= a.r) out.push({ k: 'strike', slot: p.slot, dmg: a.dmg, x: m.x, y: m.y, shock: m.kind === 'shock' });
    }
    this.marks = this.marks.filter((q) => T < q.at);
    this.stepWhirl(dt, T, here, out);
  }

  /** Фаза 1 - броски, фаза 2 - ещё и разряды, фаза 3 - ещё и водоворот. После серии - окно для удара. */
  private attack(T: number, here: readonly DeepActor[], out: DeepEvent[]) {
    const B = DEEP.boss;
    if (this.attacks >= B.series) {
      this.attacks = 0;
      this.openUntil = T + B.openMs;
      this.nextAt = this.openUntil;
      this.whirl = null;
      out.push({ k: 'fx', name: 'open', a: 0 });
      return;
    }
    this.nextAt = T + B.everyMs;
    const n = this.attacks++;
    const target = here[n % here.length];
    const x = Math.round(target.x);
    const y = Math.round(target.y);
    if (this.phase === 2 && n === 0) {
      this.whirl = { x, y, from: T + B.whirl.warnMs, until: T + B.whirl.warnMs + B.whirl.lifeMs };
      out.push({ k: 'fx', name: 'whirl', a: x, b: y });
      return;
    }
    const kind = this.phase >= 1 && n % 2 ? 'shock' : 'lunge';
    this.marks.push({ kind, x, y, at: T + B[kind].warnMs });
    out.push({ k: 'fx', name: kind, a: x, b: y });
  }

  private stepWhirl(dt: number, T: number, here: readonly DeepActor[], out: DeepEvent[]) {
    const W = DEEP.boss.whirl;
    const w = this.whirl;
    if (!w) return;
    if (T >= w.until) {
      this.whirl = null;
      return;
    }
    if (T < w.from) return;
    this.whirlTick += dt;
    const bite = this.whirlTick >= W.tickMs;
    if (bite) this.whirlTick = 0;
    for (const a of here) {
      const d = Math.hypot(w.x - a.x, w.y - a.y);
      if (d > W.r) continue;
      if (d > 1) {
        const s = Math.min(d, (W.pull * dt) / 1000);
        out.push({ k: 'drift', slot: a.slot, dx: ((w.x - a.x) / d) * s, dy: ((w.y - a.y) / d) * s });
      }
      if (bite && d <= W.core) out.push({ k: 'strike', slot: a.slot, dmg: W.dmg, x: w.x, y: w.y, shock: false });
    }
  }

  /** `op`: bell:id, take:i, place:id, wheel:id, light:id, song:i. */
  command(slot: number, op: string, x: number, y: number, seen: (id: number) => boolean): { r: DeepResult; events: DeepEvent[] } {
    const done = (r: DeepResult, events: DeepEvent[] = []) => ({ r, events });
    const [name, arg] = op.split(':');
    const i = Number(arg);
    if (name === 'bell' || name === 'light') {
      const G = name === 'bell' ? DEEP.bells : DEEP.lights;
      const spot = G.spots[i];
      if (!spot || seen(i)) return done('bad');
      if (!seen(name === 'bell' ? 5 : 20)) return done('locked');
      if (!near(x, y, spot)) return done('far');
      let n = name === 'bell' ? this.bells : this.lights;
      const events: DeepEvent[] = [];
      if (G.order[n] !== i) {
        // не тот или уже звучавший: мелодия начинается сначала
        events.push({ k: 'fx', name: 'wrong', a: i });
        n = G.order[0] === i ? 1 : 0;
      } else n++;
      if (n === 1) {
        if (name === 'bell') this.bellsAt = this.T;
        else this.lightsAt = this.T;
      }
      if (n) events.push({ k: 'fx', name: name === 'bell' ? 'bell' : 'light', a: i });
      const all = n === G.order.length;
      if (name === 'bell') this.bells = all ? 0 : n;
      else this.lights = all ? 0 : n;
      if (all) events.push(...G.order.map((id): DeepEvent => ({ k: 'point', id })));
      return done('ok', events);
    }
    if (name === 'take') {
      const spot = DEEP.pearls.spots[i];
      if (!spot || this.placed(i, seen)) return done('bad');
      if (!seen(14)) return done('locked');
      if ([...this.carried.values()].includes(i) || this.carried.has(slot)) return done('busy');
      if (!near(x, y, spot)) return done('far');
      this.carried.set(slot, i);
      return done('ok', [{ k: 'fx', name: 'pearl', a: i }]);
    }
    if (name === 'place') {
      const spot = DEEP.pearls.pedestals[i];
      const pearl = this.carried.get(slot);
      if (!spot || pearl === undefined || seen(i)) return done('bad');
      if (!near(x, y, spot)) return done('far');
      this.carried.delete(slot);
      // не та жемчужина скатывается на своё место
      if (DEEP.pearls.goal[i] !== pearl) return done('ok', [{ k: 'fx', name: 'wrong', a: i }]);
      return done('ok', [{ k: 'point', id: i }, { k: 'fx', name: 'pearl', a: pearl }]);
    }
    if (name === 'wheel') {
      const spot = DEEP.wheels.spots[i];
      if (!spot || seen(19)) return done('bad');
      if (!seen(17) || !seen(16) || !seen(15)) return done('locked');
      if (!near(x, y, spot)) return done('far');
      this.wheels[i - 18] = (this.wheels[i - 18] + 1) % 4;
      const events: DeepEvent[] = [{ k: 'fx', name: 'wheel', a: i }];
      if (this.wheels[0] === DEEP.wheels.goal[18] && this.wheels[1] === DEEP.wheels.goal[19]) events.push({ k: 'point', id: 18 }, { k: 'point', id: 19 });
      return done('ok', events);
    }
    if (name === 'song') {
      const spot = DEEP.song.spots[i];
      if (!spot || !seen(27) || seen(28)) return done('bad');
      if (!near(x, y, spot)) return done('far');
      if (DEEP.song.order[this.song] !== i) {
        this.song = DEEP.song.order[0] === i ? 1 : 0;
        return done('ok', [{ k: 'fx', name: 'wrong', a: i }]);
      }
      this.song++;
      const events: DeepEvent[] = [{ k: 'fx', name: 'song', a: i }];
      if (this.song === DEEP.song.order.length) events.push({ k: 'point', id: 28 }, { k: 'fx', name: 'freed', a: 0 });
      return done('ok', events);
    }
    return done('bad');
  }

  private placed(pearl: number, seen: (id: number) => boolean): boolean {
    return Object.entries(DEEP.pearls.goal).some(([id, p]) => p === pearl && seen(Number(id)));
  }

  /** Кадр: [течение 1, течение 2, мс открытости, водоворот x, y, активен (0 нет, 1 собирается, 2 тянет)]. */
  frame(T: number, seen: (id: number) => boolean): number[] {
    const w = this.whirl;
    return [this.current(0, T, seen), this.current(1, T, seen), Math.max(0, Math.round(this.openUntil - T)), w ? w.x : 0, w ? w.y : 0, w ? (T < w.from ? 1 : 2) : 0];
  }

  view(uids: readonly string[]) {
    return {
      bl: this.bells,
      lt: this.lights,
      w: this.wheels,
      pr: [...this.carried].map(([slot, i]) => [slot, i]),
      sg: this.song,
      bs: [this.hp(), this.maxHp(), this.phase],
      c: uids.map((uid) => (this.coral.has(uid) ? 1 : 0)),
    };
  }
}

