import { Festive, type FestiveView } from "./festive";
import { BRANCH_SLOTS, DECOR_COST, ORNAMENTS, SKI, SKI_GATE, SKI_GATES, SKI_ROUTES, SLED, SLED_BASES, SNOWMAN_PARTS, SNOW_MAX, TREE, TREE_BRANCHES, TREE_COSTS, TREE_DONE, TREE_LADDER, TREE_TRIMMED, LADDER_TOP, VALLEY, heightAt, inValley, winterBit, type WinterFeature } from "./config";

export interface TreeState {
  stage: number;
  have: Record<string, number>;
  /** [уровень, место, вид игрушки]. */
  orn: number[][];
  litAt: number;
}

interface View {
  f: number;
  /** Тронутые ели: [номер, осталось ударов]. */
  x?: number[][];
  t: TreeState;
  d: number[][];
  m: number[][];
  /** Сани: [ездок, фаза, сколько мс длится спуск]. */
  s: number[][];
  /** По слотам: [ступень, что в руках, вид, лыжи, снежки, рекорд саней, держит снежок, снеговик, трасса+1, прошло мс, ворота, рекорды трасс x3]. */
  p: number[][];
}

export interface Snowball {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** В кого летит (-1 - мимо). */
  to: number;
  born: number;
  ms: number;
}

const EMPTY: View = { f: 0, t: { stage: 0, have: {}, orn: [], litAt: 0 }, d: [], m: [], s: [], p: [] };

/** Что осталось сдать на текущую часть и общий прогресс стройки. */
export function treeCard(t: TreeState) {
  const needs: [string, number, number][] = Object.entries(TREE_COSTS[t.stage] ?? {}).map(([code, need]) => [code, t.have[code] ?? 0, need]);
  const need = needs.reduce((n, q) => n + q[2], 0);
  const part = need ? needs.reduce((n, q) => n + Math.min(q[1], q[2]), 0) / need : 0;
  return { stage: t.stage, step: Math.min(TREE_DONE, t.stage + 1), part, percent: Math.round((Math.min(TREE_DONE, t.stage + part) / TREE_DONE) * 100), needs };
}

/** Порция ресурса, летящая от овечки к стройке. */
export interface Flight {
  x: number;
  y: number;
  code: string;
  born: number;
}

/** Зимнее состояние клиента: то, что прислал сервер, и местные анимации. */
export class WinterClient {
  flags = 0;
  /** Ярмарка, сани и сияние. */
  readonly festive = new Festive();
  tree: TreeState = EMPTY.t;
  decor: number[][] = [];
  men: number[][] = [];
  sleds: number[][] = [];
  players: number[][] = [];
  balls: Snowball[] = [];
  flights: Flight[] = [];
  /** Подписи таблички над стройкой: название части по этапу и ресурсов (их даёт интерфейс на своём языке). */
  sign: { title: (stage: number) => string; res: (code: string) => string } | null = null;
  /** Где снежки только что разлетелись. */
  splashes: { x: number; y: number; born: number }[] = [];
  /** Когда овечка слепила снежок, по слотам. */
  madeAt: number[] = [-1e9, -1e9];
  /** Когда у снеговика появилась новая часть, по его id. */
  grownAt = new Map<number, number>();
  /** Выбираем место для снеговика: перед овечкой виден его контур. */
  placing = false;
  /** Когда в кого попали (для реакции), по слотам. */
  hitAt: number[] = [-1e9, -1e9];
  /** Момент смены ступени на лестнице и прежняя ступень - для плавного подъёма. */
  private climbed: { at: number; from: number }[] = [];
  /** Когда сани начали спуск (часы клиента). */
  runAt: number[] = [-1e9, -1e9];
  lastRun: { slot: number; ms: number; best: number; at: number } | null = null;
  /** Торжественное зажжение: момент начала, 0 - не идёт. */
  showAt = 0;
  private vel = { x: 0, y: 0 };
  /** Старт заезда по часам клиента, по слотам. */
  private raceAt: number[] = [0, 0];
  lastSki: { slot: number; route: number; ms: number; best: number; at: number } | null = null;
  /** Когда свою овечку на лыжах последний раз резко тормозили (для брызг и звука). */
  brakeAt = -1e9;
  /** Куда ведёт стрелка «Показать на карте»; гаснет на месте или по времени. */
  nav: { x: number; y: number; born: number } | null = null;

  /** Тронутые топором ели: номер -> сколько ударов осталось (0 - пень). */
  firs = new Map<number, number>();
  /** Когда по ели ударили и когда она начала падать: для анимации. */
  firHit = new Map<number, number>();
  firFell = new Map<number, number>();

  /** Удар по ели от сервера; `left` 0 - срублена. */
  fir(i: number, left: number, now: number) {
    this.firs.set(i, left);
    this.firHit.set(i, now);
    if (left === 0) this.firFell.set(i, now);
  }

  on(f: WinterFeature): boolean {
    return (this.flags & winterBit(f)) !== 0;
  }

  apply(json: string | object | undefined, now: number) {
    const v = (typeof json === "string" ? JSON.parse(json) : (json ?? EMPTY)) as View;
    const before = this.players;
    this.festive.apply(v as FestiveView, now);
    this.flags = v.f;
    this.firs = new Map((v.x ?? []).map(([i, left]) => [i, left]));
    this.tree = v.t;
    this.decor = v.d;
    for (const m of v.m) if (m[3] > (this.men.find((q) => q[0] === m[0])?.[3] ?? m[3])) this.grownAt.set(m[0], now);
    this.men = v.m;
    this.players = v.p;
    v.p.forEach((row, i) => {
      const was = before[i]?.[0] ?? 0;
      if (was !== row[0]) this.climbed[i] = { at: now, from: was };
      if (row[8]) this.raceAt[i] = now - row[9];
    });
    v.s.forEach((q, i) => {
      if (q[1] === 3) this.runAt[i] = now - q[2];
    });
    this.sleds = v.s;
  }

  /** Сервер забрал из рюкзака `n` единиц: они летят к стройке по одной. */
  feed(x: number, y: number, code: string, n: number, now: number) {
    for (let i = 0; i < Math.min(n, 5); i++) this.flights.push({ x, y, code, born: now + i * 70 });
  }

  level(slot: number): number {
    return this.players[slot]?.[0] ?? 0;
  }

  /** Высота на лестнице с учётом анимации подъёма, в долях ступени. */
  climb(slot: number, now: number): number {
    const level = this.level(slot);
    const c = this.climbed[slot];
    if (!c) return level;
    const k = Math.min(1, (now - c.at) / 450);
    return c.from + (level - c.from) * k;
  }

  held(slot: number): [number, number] {
    return [this.players[slot]?.[1] ?? 0, this.players[slot]?.[2] ?? 0];
  }

  ski(slot: number): boolean {
    return this.players[slot]?.[3] === 1;
  }

  /** Заезд по трассе: номер, прошедшее время (минус - отсчёт перед стартом) и следующие ворота. */
  run(slot: number, now: number): { route: number; ms: number; gate: readonly [number, number] } | null {
    const row = this.players[slot];
    if (!row?.[8]) return null;
    const route = row[8] - 1;
    return { route, ms: now - this.raceAt[slot], gate: SKI_GATES[route][row[10]] };
  }

  /** Снежок в копытцах: главная кнопка действия бросает его. */
  holding(slot: number): boolean {
    return this.players[slot]?.[6] === 1;
  }

  /** Снеговик, которого сейчас лепит овечка. */
  building(slot: number): number[] | undefined {
    const id = this.players[slot]?.[7];
    return id ? this.men.find((m) => m[0] === id) : undefined;
  }

  throwBall(x0: number, y0: number, x1: number, y1: number, to: number, now: number) {
    this.balls.push({ x0, y0, x1, y1, to, born: now, ms: 280 + Math.hypot(x1 - x0, y1 - y0) });
  }

  sledOf(slot: number): number {
    return this.sleds.findIndex((q) => q[0] === slot);
  }

  /** Позицию ведёт сервер: лестница и сани. Клиент её не предсказывает. */
  holds(slot: number): boolean {
    return this.level(slot) > 0 || this.sledOf(slot) >= 0 || this.festive.rides(slot);
  }

  /** Накат на лыжах - та же формула, что на сервере. */
  skiStep(x: number, y: number, ang: number, pw: number, speed: number, dt: number): [number, number] {
    const top = speed * SKI.speed;
    const v = this.vel;
    // ввод против хода - торможение «плугом»
    const braking = pw > 0 && Math.cos(ang) * v.x + Math.sin(ang) * v.y < -0.3 * Math.hypot(v.x, v.y);
    if (braking && Math.hypot(v.x, v.y) > 90) this.brakeAt = performance.now();
    const k = Math.min(1, dt * (braking ? SKI.brake : pw > 0 ? SKI.grip : SKI.glide));
    v.x += (Math.cos(ang) * top * pw - v.x) * k;
    v.y += (Math.sin(ang) * top * pw - v.y) * k;
    if (inValley(x, y)) {
      v.x -= ((heightAt(x + 8, y) - heightAt(x - 8, y)) / 16) * SKI.slope * dt;
      v.y -= ((heightAt(x, y + 8) - heightAt(x, y - 8)) / 16) * SKI.slope * dt;
    }
    const sp = Math.hypot(v.x, v.y);
    if (sp > speed * SKI.max) {
      v.x *= (speed * SKI.max) / sp;
      v.y *= (speed * SKI.max) / sp;
    } else if (sp < 6 && !pw) v.x = v.y = 0;
    return [x + v.x * dt, y + v.y * dt];
  }

  stopSki() {
    this.vel.x = this.vel.y = 0;
  }

  /** Проходимые прямоугольники долины (добавляются к общим). */
  walk(border: number) {
    if (!this.on("valley")) return [];
    const r = VALLEY.rect;
    return [{ x0: r.x0 + border, y0: r.y0 + border, x1: r.x1 - border, y1: r.y1 - border }, { ...VALLEY.bridge }];
  }

  /** Что сейчас можно сделать: для кнопок на экране. */
  actions(me: { x: number; y: number; slot: number }, partner: { x: number; y: number; slot: number } | null) {
    const near = (x: number, y: number, r: number) => Math.hypot(me.x - x, me.y - y) <= r;
    const slot = me.slot;
    const t = this.tree;
    const level = this.level(slot);
    const [held, variant] = this.held(slot);
    const atTree = level > 0 || near(TREE.x, TREE.y, TREE.reach);
    const atLadder = near(TREE.ladder[0], TREE.ladder[1], TREE.ladderReach);
    const tree = this.on("tree");
    const sled = this.sledOf(slot);
    const free: number[] = [];
    // игрушки по желанию: на построенные ветви, пока ель не убрана целиком; на верхние ведёт лестница
    const trimming = t.stage >= TREE_BRANCHES && t.stage < TREE_TRIMMED;
    const room = (l: number) => t.stage >= TREE_BRANCHES + l && (!l || t.stage >= TREE_LADDER) && t.orn.filter((o) => o[0] === l).length < BRANCH_SLOTS[l];
    if (held === 1 && trimming && level <= 2 && t.stage >= TREE_BRANCHES + level) for (let i = 0; i < BRANCH_SLOTS[level]; i++) if (!t.orn.some((o) => o[0] === level && o[1] === i)) free.push(i);
    const snow = this.players[slot]?.[4] ?? 0;
    const man = this.men.find((m) => m[3] < SNOWMAN_PARTS && near(m[1], m[2], 120));
    const mine = this.building(slot);
    const snowOn = this.on("snowmen") && !level && sled < 0;
    return {
      stage: t.stage,
      card: tree ? treeCard(t) : null,
      valleyFeature: this.on("valley"),
      held,
      variant,
      slots: tree && atTree ? free : [],
      take: tree && atTree && !level && !held && trimming && (room(0) || room(1) || room(2)),
      atTree: tree && atTree,
      up: tree && t.stage >= TREE_LADDER && level < LADDER_TOP && (level > 0 || (atLadder && sled < 0)),
      down: level > 0,
      hand: tree && !!held && !level && atLadder && !!partner && this.level(partner.slot) > 0 && !this.held(partner.slot)[0],
      replay: t.stage >= TREE_DONE && near(TREE.x, TREE.y, TREE.reach),
      ski: this.ski(slot),
      run: this.players[slot]?.[8] ?? 0,
      skiBest: SKI_ROUTES.map((_, r) => this.players[slot]?.[11 + r] ?? 0),
      /** Напарник на лыжах у того же старта: можно ехать наперегонки. */
      raceRoute: partner && this.ski(slot) && this.ski(partner.slot) && this.on("rides") && this.on("valley")
        ? SKI_GATES.findIndex((g) => near(g[0][0], g[0][1], SKI_GATE.raceReach) && Math.hypot(partner.x - g[0][0], partner.y - g[0][1]) <= SKI_GATE.raceReach)
        : -1,
      canSki: this.on("rides") && !level && sled < 0 && !this.festive.rides(slot) && !this.festive.pulls(slot),
      bag: this.festive.bag[slot] ?? {},
      fairFeature: this.on("fair"),
      sleighAt: this.on("sleigh") && this.festive.sleigh ? ([Math.round(this.festive.sleigh.tx), Math.round(this.festive.sleigh.ty)] as const) : null,
      sledNear: this.on("rides") && this.on("valley") && sled < 0 && !level ? SLED_BASES.findIndex(([x, y], i) => near(x, y, SLED.reach) && (this.sleds[i]?.[0] ?? -1) < 0) : -1,
      sledPhase: sled >= 0 ? this.sleds[sled][1] : -1,
      sledTime: sled >= 0 && this.sleds[sled][1] === 3 ? this.runAt[sled] : 0,
      best: this.players[slot]?.[5] ?? 0,
      snowOn,
      holding: this.holding(slot),
      snow,
      snowMax: SNOW_MAX,
      building: mine ? mine[3] : -1,
      /** Рядом недостроенный снеговик, за которого можно взяться. */
      join: snowOn && !mine && !!man,
      decorOn: this.on("decor") && !level && sled < 0,
      decorCost: DECOR_COST,
      ornaments: ORNAMENTS,
    };
  }
}
export type WinterActions = ReturnType<WinterClient["actions"]>;
