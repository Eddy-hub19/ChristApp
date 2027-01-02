/**
 * Глава 14 «Туманные топи» (подглавы 61-70, зона 6): туман, отравленная вода, шлюзы, блуждающие огни, трясина,
 * пиявки, зелья, зеркала стел и очистительный механизм под волнами. Не знает про комнату: положения овечек получает
 * снаружи, пройденные точки, урон и перемещения отдаёт событиями. Числа черновые, владельцем не утверждены.
 */
export const SWAMP_ZONE = 6;

/** Точки, которые проходятся только механикой: осмотр на них отвечает 'locked'. */
export const SWAMP_POINTS: readonly number[] = [6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 27, 28, 29];

type Spot = readonly [number, number];
type Circle = readonly [number, number, number];

export const BOG = {
  reach: 55,
  helpReach: 90,
  fog: { radius: 85, lanternRadius: 55 },
  poison: { pools: [[15480, 1965, 40], [15610, 1775, 36], [15940, 1900, 40]] as readonly Circle[], everyMs: 1500 },
  /** Рычаги шлюзов: каждый переключает свои каналы; вода дойдёт, когда открыты все три. */
  sluices: [[15740, 1880], [15880, 1720], [16030, 1880]] as readonly Spot[],
  toggles: [0b011, 0b110, 0b100] as const,
  spring: [15770, 1760] as Spot,
  altar: [15880, 1870] as Spot,
  /** Огни: по три на каждый из трёх шагов; настоящий отражается в воде. */
  wisps: [
    [[16150, 1790], [16235, 1955], [16320, 1780]],
    [[16135, 1955], [16265, 1800], [16375, 1945]],
    [[16200, 1765], [16295, 1965], [16395, 1800]],
  ] as readonly (readonly Spot[])[],
  wispTouch: 30,
  wispPoints: [10, 9, 11] as const,
  mire: { patches: [[16505, 1935, 36], [16615, 1940, 36], [16560, 1850, 36]] as readonly Circle[], sinkMs: 8000, pull: 20, help: 34, pullEveryMs: 350, graceMs: 3500 },
  ropes: { order: [13, 12, 14] as const, posts: { 12: [16450, 1880], 13: [16560, 1990], 14: [16670, 1890] } as Record<number, Spot> },
  leech: { pools: [[16880, 1920, 45], [16985, 2075, 45], [16780, 2060, 40]] as readonly Circle[], attachMs: 1000, max: 3, drainMs: 4000, pluckMs: 1500 },
  /** Травы: точка, где растут, и правильный порядок в котле (его называет травница). */
  herbs: [[17470, 1940], [17580, 2050], [17690, 1950]] as readonly Spot[],
  recipe: [2, 0, 1] as const,
  cauldron: [17240, 2110] as Spot,
  stirMs: 3000,
  /** Стелы: 8 направлений по часовой стрелке, 0 - север. Луч должен смотреть на дверь башни. */
  steles: [[17810, 1880], [17920, 1990]] as readonly Spot[],
  mirrorGoal: [2, 1] as const,
  door: [18030, 1890] as Spot,
  mechanism: [18150, 1820] as Spot,
  repairMs: 15_000,
  /**
   * Три волны: сколько противников (в паре и в одиночку). Ремонт не идёт дальше трети, пока волна жива.
   * `calm` - сколько процентов ремонта проходит в тишине до волны; `heal` - полсердечек за отбитую волну.
   */
  wave: { n: 5, nSolo: 2, calm: 10, heal: 4 },
  antidote: { batch: 2, immuneMs: 60_000 },
  regen: { ms: 30_000, everyMs: 5000 },
} as const;

export type BogItem = 'boots' | 'antidote' | 'regen';
export type BogResult = 'ok' | 'bad' | 'far' | 'busy' | 'locked' | 'none' | 'cooldown';

export type BogEvent =
  | { k: 'point'; id: number }
  | { k: 'hurt'; slot: number; dmg: number }
  | { k: 'heal'; slot: number }
  | { k: 'move'; slot: number; x: number; y: number }
  | { k: 'wave'; n: number }
  /** Для звука и анимации: stuck, free, sunk, leech, unleech, falseWisp, wrong, brewed, drink. */
  | { k: 'fx'; name: BogFx; slot: number };

export type BogFx = 'stuck' | 'free' | 'sunk' | 'leech' | 'unleech' | 'falseWisp' | 'wrong' | 'brewed' | 'drink';

export interface BogActor {
  slot: number;
  uid: string;
  x: number;
  y: number;
  /** Идёт своими ногами. */
  moving: boolean;
  /** Когда в последний раз получала урон (время комнаты). */
  hurtAt: number;
}

export interface PersistedBog {
  k?: number;
  s?: number;
  h?: number;
  p?: number[];
  m?: number[];
  r?: number;
  w?: number;
  t?: number;
  /** uid -> [сапоги, противоядий, настоев]. */
  i?: Record<string, number[]>;
}

interface Body {
  sink: number;
  stuck: boolean;
  graceUntil: number;
  pullAt: number;
  /** Сколько рывков уже сделано (100 / pull - свободна). */
  pulls: number;
  leeches: number;
  poolMs: number;
  drainMs: number;
  poisonMs: number;
  immuneUntil: number;
  regenUntil: number;
  regenMs: number;
  /** Работа с удержанием: стоять на месте и не получать урон. */
  work: null | { what: 'pluck' | 'stir' | 'repair'; ms: number; since: number };
}

const freshBody = (): Body => ({ sink: 0, stuck: false, graceUntil: 0, pullAt: 0, pulls: 0, leeches: 0, poolMs: 0, drainMs: 0, poisonMs: 0, immuneUntil: 0, regenUntil: 0, regenMs: 0, work: null });

const near = (x: number, y: number, p: Spot, r: number = BOG.reach) => Math.hypot(x - p[0], y - p[1]) <= r;
const inside = (x: number, y: number, list: readonly Circle[]) => list.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) <= r);
const int = (v: unknown, max: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : d);

/** Полосы тумана у входа: ходят по кругу, поэтому любая точка рано или поздно открывается. */
export function fogBanks(T: number, lantern: boolean): Circle[] {
  const r = lantern ? BOG.fog.lanternRadius : BOG.fog.radius;
  return [0, 1].map((i) => [Math.round(15200 + 150 * Math.sin(T / 6000 + i * Math.PI)), Math.round(1930 + 70 * Math.cos(T / 4500 + i * Math.PI)), r] as const);
}

export class Swamp {
  /** 0 ключа нет, 1 несём, 2 вставлен в алтарь. */
  key = 0;
  sluices = 0;
  picked = 0;
  pot: number[] = [];
  mirrors: [number, number] = [6, 4];
  /** Ремонт очистителя, 0..100. */
  repair = 0;
  /** Сколько волн отбито. */
  cleared = 0;
  /** Сколько раз ошиблись огнём: от этого зависит, какой настоящий. */
  tries = 0;
  /** Номер волны, которая сейчас на поле (-1 - никакой). Не сохраняется. */
  spawned = -1;
  /** Сварили противоядие: комната раздаёт его всем, кто в игре, и сбрасывает отметку. */
  brewed = false;
  readonly items = new Map<string, [number, number, number]>();
  readonly bodies = new Map<number, Body>();

  static restore(s?: PersistedBog): Swamp {
    const b = new Swamp();
    if (!s || typeof s !== 'object') return b;
    b.key = int(s.k, 2);
    b.sluices = int(s.s, 7);
    b.picked = int(s.h, 7);
    b.pot = Array.isArray(s.p) ? s.p.slice(0, 3).map((v) => int(v, 2)) : [];
    if (Array.isArray(s.m)) b.mirrors = [int(s.m[0], 7, 6), int(s.m[1], 7, 4)];
    b.repair = int(s.r, 100);
    b.cleared = int(s.w, 3);
    b.tries = int(s.t, 1e6);
    for (const [uid, v] of Object.entries(s.i ?? {})) if (Array.isArray(v)) b.items.set(uid, [int(v[0], 1), int(v[1], 99), int(v[2], 99)]);
    return b;
  }

  serialize(): PersistedBog | undefined {
    const moved = this.mirrors[0] !== 6 || this.mirrors[1] !== 4;
    if (!this.key && !this.sluices && !this.picked && !this.pot.length && !moved && !this.repair && !this.cleared && !this.tries && !this.items.size) return undefined;
    return {
      k: this.key || undefined,
      s: this.sluices || undefined,
      h: this.picked || undefined,
      p: this.pot.length ? [...this.pot] : undefined,
      m: moved ? [...this.mirrors] : undefined,
      r: this.repair ? Math.floor(this.repair) : undefined,
      w: this.cleared || undefined,
      t: this.tries || undefined,
      i: this.items.size ? Object.fromEntries(this.items) : undefined,
    };
  }

  /** Главу начали заново: всё, что делали на болоте, сбрасывается; вещи овечек остаются. */
  restartChapter(): Swamp {
    const b = new Swamp();
    for (const [uid, v] of this.items) b.items.set(uid, [...v]);
    return b;
  }

  body(slot: number): Body {
    let b = this.bodies.get(slot);
    if (!b) this.bodies.set(slot, (b = freshBody()));
    return b;
  }

  inventory(uid: string): [number, number, number] {
    return this.items.get(uid) ?? [0, 0, 0];
  }

  /** Выдать вещь (рецепты и плата - снаружи). Сапоги одни. */
  give(uid: string, item: BogItem, n = 1): boolean {
    const v = [...this.inventory(uid)] as [number, number, number];
    const i = item === 'boots' ? 0 : item === 'antidote' ? 1 : 2;
    if (item === 'boots' && v[0]) return false;
    v[i] = Math.min(item === 'boots' ? 1 : 99, v[i] + n);
    this.items.set(uid, v);
    return true;
  }

  stuck(slot: number): boolean {
    return !!this.bodies.get(slot)?.stuck;
  }

  /** Вышла из игры или из болота: трясина и пиявки остаются здесь. Возвращает, была ли в трясине. */
  drop(slot: number): boolean {
    const was = this.stuck(slot);
    this.bodies.delete(slot);
    return was;
  }

  /** Укус пиявки из волны: цепляется, если нет сапог. */
  bite(slot: number, uid: string, max: number = BOG.leech.max): boolean {
    const b = this.body(slot);
    if (this.inventory(uid)[0] || b.leeches >= max) return false;
    b.leeches++;
    return true;
  }

  wispStep(seen: (id: number) => boolean): number {
    let n = 0;
    while (n < BOG.wispPoints.length && seen(BOG.wispPoints[n])) n++;
    return n;
  }

  private truth(step: number): number {
    return (this.tries * 2 + step * 2 + 1) % 3;
  }

  /** Огни, горящие сейчас: [x, y, отражается ли в воде]. */
  wisps(seen: (id: number) => boolean): [number, number, 0 | 1][] {
    const step = this.wispStep(seen);
    if (!seen(8) || step >= 3) return [];
    return BOG.wisps[step].map(([x, y], i) => [x, y, i === this.truth(step) ? 1 : 0]);
  }

  ropes(seen: (id: number) => boolean): number {
    return [12, 13, 14].reduce((m, id, i) => m | (seen(id) ? 1 << i : 0), 0);
  }

  channels(): number {
    return BOG.toggles.reduce<number>((m, t, i) => (this.sluices & (1 << i) ? m ^ t : m), 0);
  }

  private sink(slot: number, out: BogEvent[]) {
    const b = this.body(slot);
    b.stuck = true;
    b.sink = 0;
    b.pulls = 0;
    b.work = null;
    out.push({ k: 'fx', name: 'stuck', slot });
  }

  private free(slot: number, T: number, out: BogEvent[]) {
    const b = this.body(slot);
    b.stuck = false;
    b.sink = 0;
    b.graceUntil = T + BOG.mire.graceMs;
    out.push({ k: 'fx', name: 'free', slot });
  }

  /**
   * Шаг болота. `actors` - живые овечки в зоне, `mobs` - живых противников, `checkpoint` - куда вытащить утонувшую.
   * `open` - болото ещё не очищено: только тогда есть опасности.
   */
  step(dt: number, T: number, actors: readonly BogActor[], seen: (id: number) => boolean, mobs: number, checkpoint: (x: number, y: number) => Spot): BogEvent[] {
    const out: BogEvent[] = [];
    // все ушли или погибли: волна пропадает вместе с противниками и начнётся заново
    if (!actors.length) this.spawned = -1;
    else if (this.spawned >= 0 && this.spawned === this.cleared && !mobs) {
      this.cleared++;
      this.spawned = -1;
      // отбили - чистая вода из очистителя подлечивает
      for (const a of actors) for (let i = 0; i < BOG.wave.heal; i++) out.push({ k: 'heal', slot: a.slot });
    }
    const clean = seen(29);
    for (const a of actors) {
      const b = this.body(a.slot);
      if (b.regenUntil > T) {
        b.regenMs += dt;
        if (b.regenMs >= BOG.regen.everyMs) {
          b.regenMs = 0;
          out.push({ k: 'heal', slot: a.slot });
        }
      }
      if (clean) {
        Object.assign(b, { stuck: false, sink: 0, leeches: 0 });
        b.work = null;
        continue;
      }
      const boots = this.inventory(a.uid)[0] === 1;
      this.stepMire(b, a, dt, T, boots, seen, checkpoint, out);
      this.stepWater(b, a, dt, T, boots, out);
      this.stepWisps(a, T, seen, out);
      if (!b.stuck) this.stepJob(b, a, dt, seen, out);
    }
    this.stepWave(actors, mobs, out);
    if (!clean && this.repair >= 100 && this.cleared >= 3) for (const id of [27, 28, 29]) out.push({ k: 'point', id });
    return out;
  }

  private stepMire(b: Body, a: BogActor, dt: number, T: number, boots: boolean, seen: (id: number) => boolean, checkpoint: (x: number, y: number) => Spot, out: BogEvent[]) {
    if (b.stuck) {
      b.sink += (100 * dt) / (BOG.mire.sinkMs * (boots ? 2 : 1));
      if (b.sink < 100) return;
      // засосало: выбралась сама у начала участка, потеряв половину сердечек - но не жизнь
      const [x, y] = checkpoint(a.x, a.y);
      this.free(a.slot, T, out);
      out.push({ k: 'fx', name: 'sunk', slot: a.slot }, { k: 'hurt', slot: a.slot, dmg: 3 }, { k: 'move', slot: a.slot, x, y });
    } else if (T >= b.graceUntil && this.ropes(seen) !== 7 && inside(a.x, a.y, BOG.mire.patches)) this.sink(a.slot, out);
  }

  private stepWater(b: Body, a: BogActor, dt: number, T: number, boots: boolean, out: BogEvent[]) {
    const immune = boots || T < b.immuneUntil;
    if (!immune && inside(a.x, a.y, BOG.poison.pools)) {
      b.poisonMs += dt;
      if (b.poisonMs >= BOG.poison.everyMs) {
        b.poisonMs = 0;
        out.push({ k: 'hurt', slot: a.slot, dmg: 1 });
      }
    } else b.poisonMs = 0;
    if (!immune && b.leeches < BOG.leech.max && inside(a.x, a.y, BOG.leech.pools)) {
      b.poolMs += dt;
      if (b.poolMs >= BOG.leech.attachMs) {
        b.poolMs = 0;
        b.leeches++;
        out.push({ k: 'fx', name: 'leech', slot: a.slot });
      }
    } else b.poolMs = 0;
    if (!b.leeches) return;
    b.drainMs += dt;
    if (b.drainMs >= BOG.leech.drainMs / b.leeches) {
      b.drainMs = 0;
      out.push({ k: 'hurt', slot: a.slot, dmg: 1 });
    }
  }

  private stepWisps(a: BogActor, T: number, seen: (id: number) => boolean, out: BogEvent[]) {
    const b = this.body(a.slot);
    // только что выбралась - не тронуть огонь, стоя на том же месте
    if (b.stuck || T < b.graceUntil) return;
    const step = this.wispStep(seen);
    const i = this.wisps(seen).findIndex(([x, y]) => near(a.x, a.y, [x, y], BOG.wispTouch));
    if (i < 0) return;
    if (i === this.truth(step)) out.push({ k: 'point', id: BOG.wispPoints[step] });
    else {
      // ложный огонь заводит в трясину; набор огней меняется
      this.tries++;
      out.push({ k: 'fx', name: 'falseWisp', slot: a.slot });
      this.sink(a.slot, out);
    }
  }

  private stepJob(b: Body, a: BogActor, dt: number, seen: (id: number) => boolean, out: BogEvent[]) {
    const w = b.work;
    if (!w) return;
    const spot = w.what === 'stir' ? BOG.cauldron : w.what === 'repair' ? BOG.mechanism : null;
    if (a.moving || a.hurtAt > w.since || (spot && !near(a.x, a.y, spot, BOG.reach + 10))) {
      // пиявки кусают постоянно: снимать их это не мешает
      if (w.what !== 'pluck' || a.moving) {
        b.work = null;
        return;
      }
    }
    if (w.what === 'repair') {
      const cap = this.cleared >= 3 ? 100 : (this.cleared + 1) * 33;
      this.repair = Math.min(cap, this.repair + (100 * dt) / BOG.repairMs);
      return;
    }
    w.ms += dt;
    if (w.ms < (w.what === 'stir' ? BOG.stirMs : BOG.leech.pluckMs)) return;
    b.work = null;
    if (w.what === 'pluck') {
      if (b.leeches) b.leeches--;
      out.push({ k: 'fx', name: 'unleech', slot: a.slot });
      return;
    }
    if (this.pot.length < 3) return;
    this.pot = [];
    this.picked = 0;
    out.push({ k: 'fx', name: 'brewed', slot: a.slot });
    const first = !seen(23);
    this.brewed = true;
    if (first) for (const id of [21, 22, 23]) out.push({ k: 'point', id });
  }

  private stepWave(actors: readonly BogActor[], mobs: number, out: BogEvent[]) {
    const working = actors.some((a) => this.body(a.slot).work?.what === 'repair');
    // перед каждой волной есть тихое окно
    if (!working || mobs || this.spawned >= 0 || this.cleared >= 3 || this.repair < this.cleared * 33 + BOG.wave.calm) return;
    this.spawned = this.cleared;
    out.push({ k: 'wave', n: this.cleared + 1 });
  }

  /**
   * `op`: key, insert, sluice:i, rope:id, pull, help, pluck, antidote, regen, pick:i, brew:i, stir, turn:i, repair.
   * `(x, y)` - где стоит овечка; `others` - напарники в зоне.
   */
  command(slot: number, uid: string, op: string, x: number, y: number, seen: (id: number) => boolean, T: number, others: readonly BogActor[]): { r: BogResult; events: BogEvent[] } {
    const done = (r: BogResult, events: BogEvent[] = []) => ({ r, events });
    const b = this.body(slot);
    const [name, arg] = op.split(':');
    const i = Number(arg);
    if (name === 'pull') {
      if (!b.stuck) return done('bad');
      if (T < b.pullAt) return done('cooldown');
      b.pullAt = T + BOG.mire.pullEveryMs;
      const events: BogEvent[] = [];
      b.sink = Math.max(0, b.sink - BOG.mire.pull);
      if (++b.pulls >= 100 / BOG.mire.pull) this.free(slot, T, events);
      return done('ok', events);
    }
    if (b.stuck) return done('busy');
    if (name === 'help') {
      const other = others.find((o) => o.slot !== slot && Math.hypot(o.x - x, o.y - y) <= BOG.helpReach && (this.stuck(o.slot) || this.body(o.slot).leeches > 0));
      if (!other) return done('far');
      const o = this.body(other.slot);
      const events: BogEvent[] = [];
      if (o.stuck) {
        if (T < b.pullAt) return done('cooldown');
        b.pullAt = T + BOG.mire.pullEveryMs;
        o.pulls += BOG.mire.help / BOG.mire.pull;
        o.sink = Math.max(0, o.sink - BOG.mire.help);
        if (o.pulls >= 100 / BOG.mire.pull) this.free(other.slot, T, events);
      } else {
        o.leeches = 0;
        events.push({ k: 'fx', name: 'unleech', slot: other.slot });
      }
      return done('ok', events);
    }
    if (name === 'antidote' || name === 'regen') {
      const v = [...this.inventory(uid)] as [number, number, number];
      const k = name === 'antidote' ? 1 : 2;
      if (v[k] <= 0) return done('none');
      v[k]--;
      this.items.set(uid, v);
      if (name === 'antidote') {
        b.leeches = 0;
        b.immuneUntil = T + BOG.antidote.immuneMs;
      } else {
        b.regenUntil = T + BOG.regen.ms;
        b.regenMs = 0;
      }
      return done('ok', [{ k: 'fx', name: 'drink', slot }]);
    }
    if (name === 'pluck') {
      if (!b.leeches) return done('bad');
      b.work = { what: 'pluck', ms: 0, since: T };
      return done('ok');
    }
    if (name === 'key') {
      if (this.key || seen(6)) return done('bad');
      if (!seen(5)) return done('locked');
      if (!near(x, y, BOG.spring)) return done('far');
      this.key = 1;
      return done('ok', [{ k: 'point', id: 6 }]);
    }
    if (name === 'insert') {
      if (seen(7)) return done('bad');
      if (!seen(6)) return done('locked');
      if (!near(x, y, BOG.altar)) return done('far');
      this.key = 2;
      return done('ok', [{ k: 'point', id: 7 }]);
    }
    if (name === 'sluice') {
      if (!(i >= 0 && i < 3) || seen(8)) return done('bad');
      if (!seen(7)) return done('locked');
      if (!near(x, y, BOG.sluices[i])) return done('far');
      this.sluices ^= 1 << i;
      return done('ok', this.channels() === 7 ? [{ k: 'point', id: 8 }] : []);
    }
    if (name === 'rope') {
      const post = BOG.ropes.posts[i];
      if (!post || seen(i)) return done('bad');
      if (!seen(11)) return done('locked');
      const n = BOG.ropes.order.indexOf(i as 12 | 13 | 14);
      if (n > 0 && !seen(BOG.ropes.order[n - 1])) return done('locked');
      if (!near(x, y, post)) return done('far');
      return done('ok', [{ k: 'point', id: i }]);
    }
    if (name === 'pick') {
      if (!(i >= 0 && i < 3) || this.picked & (1 << i) || this.pot.includes(i)) return done('bad');
      if (!seen(20)) return done('locked');
      if (!near(x, y, BOG.herbs[i])) return done('far');
      this.picked |= 1 << i;
      return done('ok');
    }
    if (name === 'brew') {
      if (!(i >= 0 && i < 3) || !(this.picked & (1 << i))) return done('bad');
      if (!near(x, y, BOG.cauldron)) return done('far');
      this.picked &= ~(1 << i);
      if (BOG.recipe[this.pot.length] !== i) {
        // не тот порядок: котёл выливается, травы снова в лапах
        for (const h of this.pot) this.picked |= 1 << h;
        this.picked |= 1 << i;
        this.pot = [];
        return done('ok', [{ k: 'fx', name: 'wrong', slot }]);
      }
      this.pot.push(i);
      return done('ok');
    }
    if (name === 'stir') {
      if (this.pot.length < 3) return done('locked');
      if (!near(x, y, BOG.cauldron)) return done('far');
      b.work = { what: 'stir', ms: 0, since: T };
      return done('ok');
    }
    if (name === 'turn') {
      if (!(i === 0 || i === 1) || seen(24 + i)) return done('bad');
      if (!seen(23)) return done('locked');
      if (!near(x, y, BOG.steles[i])) return done('far');
      this.mirrors[i] = (this.mirrors[i] + 1) % 8;
      const events: BogEvent[] = [];
      const ready = (k: number) => this.mirrors[k] === BOG.mirrorGoal[k];
      // вторую стелу можно повернуть заранее: засчитается, когда встанет первая
      if (!seen(24) && ready(0)) events.push({ k: 'point', id: 24 });
      if (!seen(25) && (seen(24) || ready(0)) && ready(1)) events.push({ k: 'point', id: 25 }, { k: 'point', id: 26 });
      return done('ok', events);
    }
    if (name === 'repair') {
      if (seen(29)) return done('bad');
      if (!seen(26)) return done('locked');
      if (!near(x, y, BOG.mechanism)) return done('far');
      b.work = { what: 'repair', ms: 0, since: T };
      return done('ok');
    }
    return done('bad');
  }

  /** Кадр для клиента: [мешает %, ремонт %, туман (x, y, r) x2, (слот, погружение %, действие 0..3, прогресс %)...]. */
  frame(T: number, lantern: boolean): number[] {
    const stir = [...this.bodies.values()].find((b) => b.work?.what === 'stir');
    const out = [stir ? Math.min(100, Math.round((stir.work!.ms / BOG.stirMs) * 100)) : 0, Math.floor(this.repair), ...fogBanks(T, lantern).flat()];
    for (const [slot, b] of this.bodies) {
      const what = b.work ? ['pluck', 'stir', 'repair'].indexOf(b.work.what) + 1 : 0;
      const pct = b.work?.what === 'pluck' ? Math.round((b.work.ms / BOG.leech.pluckMs) * 100) : 0;
      out.push(slot, b.stuck ? Math.min(100, Math.round(b.sink)) : -1, what, pct);
    }
    return out;
  }

  /** Состояние для клиента (`ex.bog`). `uids` - по слотам. */
  view(seen: (id: number) => boolean, uids: readonly string[], T: number) {
    return {
      k: this.key,
      s: this.sluices,
      c: this.channels(),
      h: this.picked,
      p: this.pot,
      m: this.mirrors,
      r: Math.floor(this.repair),
      w: this.cleared,
      wv: this.spawned >= 0 ? 1 : 0,
      wl: this.wisps(seen),
      mr: this.ropes(seen),
      sl: uids.map((uid, slot) => {
        const b = this.bodies.get(slot);
        const [boots, antidote, regen] = this.inventory(uid);
        return [slot, b?.stuck ? 1 : 0, b?.leeches ?? 0, boots, antidote, regen, Math.max(0, Math.round((b?.immuneUntil ?? 0) - T)), Math.max(0, Math.round((b?.regenUntil ?? 0) - T))];
      }),
    };
  }
}
