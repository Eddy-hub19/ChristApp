/**
 * Глава 15 «Старая клятва» (подглавы 71-80, зона 7): живые корни, растущая вода, зеркала, огненные ловушки и Страж
 * в три фазы с очищением вместо добивания. Не знает про комнату: положения овечек получает снаружи, пройденные точки,
 * урон и перемещения отдаёт событиями. Числа черновые, владельцем не утверждены.
 */
import type { Waters } from './kingdom.breath';

export const OATH_ZONE = 7;

/** Точки, которые проходятся только механикой. */
export const OATH_POINTS: readonly number[] = [6, 7, 8, 9, 10, 11, 15, 16, 17, 18, 19, 20, 27, 28];
/** Точки под водой: осмотреть можно, только нырнув. */
export const OATH_UNDER: readonly number[] = [1, 2, 21, 22];

type Spot = readonly [number, number];

export const OATH = {
  reach: 55,
  waters: {
    water: [
      [15140, 3000, 15390, 3260],
      [17460, 2940, 17700, 3200],
    ],
    arches: [
      [15235, 3000, 15275, 3260],
      [17515, 2940, 17550, 3200],
    ],
    pockets: [[17640, 3170, 40]],
  } as Waters,
  /** Маску берут у первой стелы: ни один морской маршрут для этого не нужен. */
  mask: [15090, 3080] as Spot,
  roots: { spots: [[15770, 3080], [15880, 3190], [15990, 3090]] as readonly Spot[], order: [7, 6, 8] as const, growMs: 5000 },
  flood: {
    /** Заслонки в порядке 10, 9 и рычаг 11. */
    order: [10, 9, 11] as const,
    spots: { 10: [16220, 3130], 9: [16110, 3020], 11: [16330, 3030] } as Record<number, Spot>,
    /** От первой заслонки до потопа, мс; каждая следующая отбирает назад `relief` процентов. */
    riseMs: 14_000,
    relief: 40,
    platform: 60,
  },
  mirrors: {
    /** Зеркала у точек 15-17, символы, в которые должен смотреть луч (8 направлений, 0 - север, по часовой). */
    spots: { 15: [16790, 3140], 16: [16900, 3250], 17: [17010, 3150] } as Record<number, Spot>,
    order: [16, 17, 15] as const,
    goal: { 15: 1, 16: 7, 17: 6 } as Record<number, number>,
    start: { 15: 4, 16: 2, 17: 1 } as Record<number, number>,
  },
  fire: {
    /** Факелы зажигают в том порядке, в каком вспыхивают их решётки. */
    order: [20, 18, 19] as const,
    torches: { 18: [17130, 3080], 19: [17240, 3190], 20: [17350, 3090] } as Record<number, Spot>,
    vents: { 20: [17300, 3130, 34], 18: [17175, 3130, 34], 19: [17240, 3120, 34] } as Record<number, readonly [number, number, number]>,
    slotMs: 1400,
    /** Пауза после трёх вспышек: по ней видно, где начало. */
    restMs: 1600,
    warnMs: 500,
    dmg: 2,
  },
  boss: {
    at: [18270, 3190] as Spot,
    radius: 42,
    /** Ударов до победы (в паре и в одиночку); на фазу - треть. */
    hp: 36,
    hpSolo: 24,
    swing: 95,
    bow: 320,
    /** Механизмы храма: снимают каменную защиту на `openMs`, потом отдыхают. */
    mechanisms: [[18100, 3095], [18430, 3095], [18430, 3295]] as readonly Spot[],
    openMs: 8000,
    restMs: 3000,
    roots: { warnMs: 1300, everyMs: 2800, r: 50, dmg: 2 },
    /** Фаза 2: вода заливает левую или правую половину арены. */
    flood: { split: 18270, warnMs: 2000, holdMs: 3000, everyMs: 7000, dmg: 1, tickMs: 900 },
    /** Фаза 3: плиты арены трескаются и проваливаются. */
    tiles: [[18140, 3130], [18140, 3250], [18230, 3100], [18320, 3280], [18380, 3150], [18380, 3240]] as readonly Spot[],
    tileR: 46,
    tileWarnMs: 1500,
    tileDownMs: 4000,
    tileEveryMs: 1700,
    tileDmg: 2,
    /** Свет в кристалл: куда должны смотреть три механизма после победы (8 направлений). */
    light: [2, 5, 7] as const,
  },
} as const;

export type OathResult = 'ok' | 'bad' | 'far' | 'busy' | 'locked' | 'cooldown';
export type OathFx = 'grow' | 'flooded' | 'wrong' | 'open' | 'close' | 'roots' | 'flood' | 'tile' | 'bosshit' | 'phase' | 'kneel' | 'freed';

export type OathEvent =
  | { k: 'point'; id: number }
  /** Ловушка или вода: не убивает. */
  | { k: 'burn'; slot: number; dmg: number }
  /** Удар Стража: настоящий урон, от него можно погибнуть и вернуться. */
  | { k: 'strike'; slot: number; dmg: number; x: number; y: number }
  | { k: 'move'; slot: number; x: number; y: number }
  | { k: 'fx'; name: OathFx; a: number };

export interface OathActor {
  slot: number;
  uid: string;
  x: number;
  y: number;
}

export interface PersistedOath {
  /** Направления зеркал 15, 16, 17. */
  m?: number[];
  /** Направления трёх механизмов при очищении. */
  l?: number[];
  /** Фаза Стража, с которой начинать (0-2). */
  p?: number;
  /** uid с огнестойкими доспехами. */
  f?: string[];
}

const near = (x: number, y: number, p: Spot, r: number = OATH.reach) => Math.hypot(x - p[0], y - p[1]) <= r;

export class Oath {
  mirrors: [number, number, number] = [OATH.mirrors.start[15], OATH.mirrors.start[16], OATH.mirrors.start[17]];
  light: [number, number, number] = [0, 0, 0];
  readonly fire = new Set<string>();
  /** Достигнутая фаза Стража: контрольная точка боя. */
  phase = 0;

  // дальше - то, что начинается заново после перезапуска
  channel = -1;
  growth = 0;
  /** Уровень воды, 0..100; растёт после первой заслонки. */
  level = 0;
  hits = 0;
  openUntil = 0;
  private restUntil = 0;
  private nextRoot = 0;
  private marks: { x: number; y: number; at: number }[] = [];
  floodSide = -1;
  private floodAt = 0;
  private floodTick = 0;
  private sideFlip = 0;
  /** Плиты фазы 3: до какого момента трещат и лежат провалившись. */
  readonly tiles = new Map<number, { breakAt: number; backAt: number }>();
  private nextTile = 0;
  private tileTurn = 0;
  private readonly burnt = new Map<number, number>();

  constructor(private readonly solo: boolean) {}

  static restore(solo: boolean, s?: PersistedOath): Oath {
    const o = new Oath(solo);
    const int = (v: unknown, max: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : d);
    if (!s) return o;
    o.mirrors = o.mirrors.map((d, i) => int(s.m?.[i], 7, d)) as [number, number, number];
    o.light = o.light.map((d, i) => int(s.l?.[i], 7, d)) as [number, number, number];
    o.phase = int(s.p, 2, 0);
    for (const uid of s.f ?? []) if (typeof uid === 'string') o.fire.add(uid);
    o.hits = o.phase * o.perPhase();
    return o;
  }

  serialize(): PersistedOath | undefined {
    const moved = this.mirrors.some((d, i) => d !== OATH.mirrors.start[15 + i]);
    const lit = this.light.some((d) => d);
    if (!moved && !lit && !this.phase && !this.fire.size) return undefined;
    return { m: moved ? [...this.mirrors] : undefined, l: lit ? [...this.light] : undefined, p: this.phase || undefined, f: this.fire.size ? [...this.fire] : undefined };
  }

  restartChapter(): Oath {
    const o = new Oath(this.solo);
    for (const uid of this.fire) o.fire.add(uid);
    return o;
  }

  maxHp(): number {
    return this.solo ? OATH.boss.hpSolo : OATH.boss.hp;
  }

  private perPhase(): number {
    return this.maxHp() / 3;
  }

  hp(): number {
    return Math.max(0, this.maxHp() - this.hits);
  }

  /** Бой идёт: дошли до Стража и он ещё не опустился на колени. */
  fighting(seen: (id: number) => boolean): boolean {
    return seen(26) && !seen(27);
  }

  /** Удар по Стражу (мечом или стрелой). Пока камень не снят механизмом, урона нет. */
  hit(x: number, y: number, bow: boolean, seen: (id: number) => boolean, T: number): { r: OathResult; events: OathEvent[] } {
    const B = OATH.boss;
    if (!this.fighting(seen) || !near(x, y, B.at, bow ? B.bow : B.swing)) return { r: 'far', events: [] };
    if (T >= this.openUntil) return { r: 'locked', events: [] };
    this.hits++;
    const events: OathEvent[] = [{ k: 'fx', name: 'bosshit', a: this.hp() }];
    const done = Math.floor(this.hits / this.perPhase());
    if (done > this.phase) {
      this.phase = Math.min(2, done);
      // фаза сменилась: камень смыкается, атаки начинаются заново
      this.openUntil = 0;
      this.marks = [];
      events.push({ k: 'fx', name: 'phase', a: done });
    }
    if (this.hits >= this.maxHp()) events.push({ k: 'point', id: 27 }, { k: 'fx', name: 'kneel', a: 0 });
    return { r: 'ok', events };
  }

  step(dt: number, T: number, actors: readonly OathActor[], seen: (id: number) => boolean, checkpoint: (x: number, y: number) => Spot): OathEvent[] {
    const out: OathEvent[] = [];
    this.stepRoots(dt, actors, seen, out);
    this.stepFlood(dt, actors, seen, checkpoint, out);
    this.stepFire(T, actors, seen, out);
    this.stepBoss(dt, T, actors, seen, out);
    return out;
  }

  /** Вода идёт к корню, пока она направлена на него; напарник рядом с корнем ускоряет вдвое. */
  private stepRoots(dt: number, actors: readonly OathActor[], seen: (id: number) => boolean, out: OathEvent[]) {
    if (this.channel < 0) return;
    const id = 6 + this.channel;
    if (seen(id)) {
      this.channel = -1;
      return;
    }
    const help = actors.filter((a) => near(a.x, a.y, OATH.roots.spots[this.channel])).length > 0 && actors.length > 1;
    this.growth += (100 * dt * (help ? 2 : 1)) / OATH.roots.growMs;
    if (this.growth < 100) return;
    this.growth = 0;
    this.channel = -1;
    out.push({ k: 'point', id }, { k: 'fx', name: 'grow', a: id });
  }

  private stepFlood(dt: number, actors: readonly OathActor[], seen: (id: number) => boolean, checkpoint: (x: number, y: number) => Spot, out: OathEvent[]) {
    const F = OATH.flood;
    if (seen(11) || !seen(10) || !actors.length) {
      this.level = 0;
      return;
    }
    this.level += (100 * dt) / F.riseMs;
    if (this.level < 100) return;
    this.level = 0;
    for (const a of actors) {
      if (a.x < 16020 || a.x > 16420 || Object.values(F.spots).some((s) => near(a.x, a.y, s, F.platform))) continue;
      const [x, y] = checkpoint(a.x, a.y);
      out.push({ k: 'move', slot: a.slot, x, y });
    }
    out.push({ k: 'fx', name: 'flooded', a: 0 });
  }

  /** Какая решётка горит и какая вот-вот вспыхнет: [горит, предупреждает] (id факела или 0). */
  vents(T: number): [number, number] {
    const F = OATH.fire;
    const cycle = F.slotMs * 3 + F.restMs;
    const t = T % cycle;
    const i = Math.floor(t / F.slotMs);
    const next = Math.floor(((T + F.warnMs) % cycle) / F.slotMs);
    const hot = i < 3 && t % F.slotMs >= F.warnMs ? F.order[i] : 0;
    return [hot, next < 3 && next !== i ? F.order[next] : i < 3 && t % F.slotMs < F.warnMs ? F.order[i] : 0];
  }

  private stepFire(T: number, actors: readonly OathActor[], seen: (id: number) => boolean, out: OathEvent[]) {
    if (seen(19)) return;
    const [hot] = this.vents(T);
    if (!hot) return;
    const [x, y, r] = OATH.fire.vents[hot];
    const cycle = Math.floor(T / (OATH.fire.slotMs * 3 + OATH.fire.restMs));
    for (const a of actors) {
      const key = cycle * 100 + hot;
      if (this.fire.has(a.uid) || this.burnt.get(a.slot) === key || Math.hypot(a.x - x, a.y - y) > r) continue;
      this.burnt.set(a.slot, key);
      out.push({ k: 'burn', slot: a.slot, dmg: OATH.fire.dmg });
    }
  }

  private stepBoss(dt: number, T: number, actors: readonly OathActor[], seen: (id: number) => boolean, out: OathEvent[]) {
    const B = OATH.boss;
    const here = actors.filter((a) => a.x >= 18060 && a.y >= 3060);
    if (!this.fighting(seen) || !here.length) {
      // все ушли или погибли: фаза начнётся сначала, пройденные фазы остаются
      this.hits = seen(27) ? this.maxHp() : this.phase * this.perPhase();
      this.marks = [];
      this.tiles.clear();
      this.floodSide = -1;
      this.openUntil = this.restUntil = this.nextRoot = this.floodAt = this.nextTile = 0;
      return;
    }
    if (this.openUntil && T >= this.openUntil) {
      this.openUntil = 0;
      this.restUntil = T + B.restMs;
      out.push({ k: 'fx', name: 'close', a: 0 });
    }
    // корни: бьют туда, где овечка стояла, когда они показались из пола
    if (!this.nextRoot) this.nextRoot = T + B.roots.everyMs;
    if (T >= this.nextRoot && T >= this.openUntil) {
      this.nextRoot = T + B.roots.everyMs;
      for (const a of here) {
        this.marks.push({ x: a.x, y: a.y, at: T + B.roots.warnMs });
        out.push({ k: 'fx', name: 'roots', a: a.slot });
      }
    }
    for (const m of this.marks.filter((q) => T >= q.at)) for (const a of here) if (Math.hypot(a.x - m.x, a.y - m.y) <= B.roots.r) out.push({ k: 'strike', slot: a.slot, dmg: B.roots.dmg, x: m.x, y: m.y });
    this.marks = this.marks.filter((q) => T < q.at);
    if (this.phase === 1) this.stepBossFlood(dt, T, here, out);
    else this.floodSide = -1;
    if (this.phase === 2) this.stepTiles(T, here, out);
    else this.tiles.clear();
  }

  private stepBossFlood(dt: number, T: number, here: readonly OathActor[], out: OathEvent[]) {
    const F = OATH.boss.flood;
    if (!this.floodAt) this.floodAt = T + F.everyMs - F.warnMs - F.holdMs;
    if (this.floodSide < 0 && T >= this.floodAt) {
      this.floodSide = this.sideFlip++ % 2;
      this.floodAt = T;
      out.push({ k: 'fx', name: 'flood', a: this.floodSide });
    }
    if (this.floodSide < 0) return;
    if (T >= this.floodAt + F.warnMs + F.holdMs) {
      this.floodSide = -1;
      this.floodAt = T + F.everyMs - F.warnMs - F.holdMs;
      return;
    }
    if (T < this.floodAt + F.warnMs) return;
    this.floodTick += dt;
    if (this.floodTick < F.tickMs) return;
    this.floodTick = 0;
    for (const a of here) if ((a.x < F.split ? 0 : 1) === this.floodSide) out.push({ k: 'burn', slot: a.slot, dmg: F.dmg });
  }

  private stepTiles(T: number, here: readonly OathActor[], out: OathEvent[]) {
    const B = OATH.boss;
    if (!this.nextTile) this.nextTile = T + B.tileEveryMs;
    if (T >= this.nextTile) {
      this.nextTile = T + B.tileEveryMs;
      // трескается плита, ближайшая к одной из овечек
      const a = here[this.tileTurn++ % here.length];
      const order = B.tiles.map(([x, y], i) => ({ i, d: Math.hypot(x - a.x, y - a.y) })).sort((p, q) => p.d - q.d);
      const free = order.find(({ i }) => !this.tiles.has(i));
      if (free) {
        this.tiles.set(free.i, { breakAt: T + B.tileWarnMs, backAt: T + B.tileWarnMs + B.tileDownMs });
        out.push({ k: 'fx', name: 'tile', a: free.i });
      }
    }
    for (const [i, t] of this.tiles) {
      if (T >= t.backAt) {
        this.tiles.delete(i);
        continue;
      }
      if (T < t.breakAt) continue;
      const [x, y] = B.tiles[i];
      for (const a of here) {
        if (Math.hypot(a.x - x, a.y - y) > B.tileR) continue;
        // провалилась - выбирается у входа на арену
        out.push({ k: 'strike', slot: a.slot, dmg: B.tileDmg, x, y }, { k: 'move', slot: a.slot, x: 18100, y: 3190 });
      }
    }
  }

  /** `op`: channel:i, sluice:id, mirror:id, torch:id, open:i (механизм в бою), align:i (очищение). */
  command(op: string, x: number, y: number, seen: (id: number) => boolean, T: number): { r: OathResult; events: OathEvent[] } {
    const done = (r: OathResult, events: OathEvent[] = []) => ({ r, events });
    const [name, arg] = op.split(':');
    const i = Number(arg);
    if (name === 'channel') {
      if (!(i >= 0 && i < 3) || seen(6 + i)) return done('bad');
      if (!seen(5)) return done('locked');
      if (!near(x, y, OATH.roots.spots[i])) return done('far');
      // желоб к корню перекрыт плитой, пока предыдущий корень её не поднял
      const n = OATH.roots.order.indexOf((6 + i) as 6 | 7 | 8);
      if (n > 0 && !seen(OATH.roots.order[n - 1])) return done('locked');
      if (this.channel !== i) this.growth = 0;
      this.channel = i;
      return done('ok');
    }
    if (name === 'sluice') {
      const spot = OATH.flood.spots[i];
      if (!spot || seen(i)) return done('bad');
      if (!seen(8)) return done('locked');
      const n = OATH.flood.order.indexOf(i as 10 | 9 | 11);
      if (n > 0 && !seen(OATH.flood.order[n - 1])) return done('locked');
      if (!near(x, y, spot)) return done('far');
      this.level = Math.max(0, this.level - OATH.flood.relief);
      return done('ok', [{ k: 'point', id: i }]);
    }
    if (name === 'mirror') {
      const spot = OATH.mirrors.spots[i];
      if (!spot || seen(i)) return done('bad');
      if (!seen(14)) return done('locked');
      if (!near(x, y, spot)) return done('far');
      this.mirrors[i - 15] = (this.mirrors[i - 15] + 1) % 8;
      const events: OathEvent[] = [];
      // символы зажигаются по порядку; заранее повёрнутое зеркало засчитается в свою очередь
      const lit: number[] = [];
      for (const id of OATH.mirrors.order) {
        if (!seen(id)) {
          if (this.mirrors[id - 15] !== OATH.mirrors.goal[id]) break;
          lit.push(id);
        }
      }
      for (const id of lit) events.push({ k: 'point', id });
      return done('ok', events);
    }
    if (name === 'torch') {
      const spot = OATH.fire.torches[i];
      if (!spot || seen(i)) return done('bad');
      if (!seen(17) || !seen(16) || !seen(15)) return done('locked');
      if (!near(x, y, spot)) return done('far');
      const n = OATH.fire.order.indexOf(i as 20 | 18 | 19);
      if (n > 0 && !seen(OATH.fire.order[n - 1])) return done('locked', [{ k: 'fx', name: 'wrong', a: i }]);
      return done('ok', [{ k: 'point', id: i }]);
    }
    if (name === 'open') {
      const spot = OATH.boss.mechanisms[i];
      if (!spot || !this.fighting(seen)) return done('bad');
      if (!near(x, y, spot)) return done('far');
      if (T < this.openUntil || T < this.restUntil) return done('cooldown');
      this.openUntil = T + OATH.boss.openMs;
      this.marks = [];
      return done('ok', [{ k: 'fx', name: 'open', a: i }]);
    }
    if (name === 'align') {
      const spot = OATH.boss.mechanisms[i];
      if (!spot || !seen(27) || seen(28)) return done('bad');
      if (!near(x, y, spot)) return done('far');
      this.light[i] = (this.light[i] + 1) % 8;
      if (!this.light.every((d, k) => d === OATH.boss.light[k])) return done('ok');
      return done('ok', [{ k: 'point', id: 28 }, { k: 'fx', name: 'freed', a: 0 }]);
    }
    return done('bad');
  }

  /** Кадр боя и воды: [уровень %, рост корня %, горящая решётка, предупреждающая, залитая половина (-1/0/1), мс открытости, (плита, трещит 1 | провалена 2)...]. */
  frame(T: number): number[] {
    const [hot, warn] = this.vents(T);
    const out = [Math.round(this.level), Math.round(this.growth), hot, warn, this.floodSide, Math.max(0, Math.round(this.openUntil - T))];
    for (const [i, t] of this.tiles) out.push(i, T >= t.breakAt ? 2 : 1);
    return out;
  }

  view(uids: readonly string[]) {
    return {
      ch: this.channel,
      m: this.mirrors,
      l: this.light,
      bs: [this.hp(), this.maxHp(), this.phase],
      f: uids.map((uid) => (this.fire.has(uid) ? 1 : 0)),
    };
  }
}
