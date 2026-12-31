import { BRANCH_SLOTS, DECOR_COST, GARLANDS, GIFTS, ORNAMENTS, SKI, SLED, SLED_BASES, SNOWMAN_PARTS, SNOW_MAX, TREE, TREE_COSTS, TREE_DONE, VALLEY, heightAt, inValley, winterBit, type WinterFeature } from "./config";

export interface TreeState {
  stage: number;
  have: Record<string, number>;
  /** [уровень, место, вид игрушки]. */
  orn: number[][];
  gar: number;
  gifts: number[];
  litAt: number;
}

interface View {
  f: number;
  t: TreeState;
  d: number[][];
  m: number[][];
  /** Сани: [ездок, фаза, сколько мс длится спуск]. */
  s: number[][];
  /** По слотам: [ступень, что в руках, вид, лыжи, снежки, рекорд мс]. */
  p: number[][];
}

export interface Snowball {
  from: number;
  to: number;
  born: number;
}

const EMPTY: View = { f: 0, t: { stage: 0, have: {}, orn: [], gar: 0, gifts: [], litAt: 0 }, d: [], m: [], s: [], p: [] };

/** Шаг карточки ёлки (1..8) для каждого этапа сервера 0..10. */
const STEP_OF_STAGE = [1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 8];
export const TREE_STEPS = 8;

/** Что осталось сделать на текущем этапе и общий прогресс стройки. */
export function treeCard(t: TreeState) {
  const needs: [string, number, number][] = [];
  if (t.stage < TREE_COSTS.length) for (const [code, need] of Object.entries(TREE_COSTS[t.stage])) needs.push([code, t.have[code] ?? 0, need]);
  else if (t.stage <= 6) needs.push(["toys", t.orn.filter((o) => o[0] === t.stage - 4).length, BRANCH_SLOTS[t.stage - 4]]);
  else if (t.stage === 7) needs.push(["garlands", t.gar, GARLANDS]);
  else if (t.stage === 8) needs.push(["gifts", t.gifts.length, GIFTS]);
  else if (t.stage === 9) needs.push(["star", 0, 1]);
  const need = needs.reduce((n, q) => n + q[2], 0);
  const part = need ? needs.reduce((n, q) => n + Math.min(q[1], q[2]), 0) / need : 0;
  return { stage: t.stage, step: STEP_OF_STAGE[t.stage] ?? 1, percent: Math.round((Math.min(TREE_DONE, t.stage + part) / TREE_DONE) * 100), needs };
}

/** Зимнее состояние клиента: то, что прислал сервер, и местные анимации. */
export class WinterClient {
  flags = 0;
  tree: TreeState = EMPTY.t;
  decor: number[][] = [];
  men: number[][] = [];
  sleds: number[][] = [];
  players: number[][] = [];
  balls: Snowball[] = [];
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
  /** Куда ведёт стрелка «Показать на карте»; гаснет на месте или по времени. */
  nav: { x: number; y: number; born: number } | null = null;

  on(f: WinterFeature): boolean {
    return (this.flags & winterBit(f)) !== 0;
  }

  apply(json: string | object | undefined, now: number) {
    const v = (typeof json === "string" ? JSON.parse(json) : (json ?? EMPTY)) as View;
    const before = this.players;
    this.flags = v.f;
    this.tree = v.t;
    this.decor = v.d;
    this.men = v.m;
    this.players = v.p;
    v.p.forEach((row, i) => {
      const was = before[i]?.[0] ?? 0;
      if (was !== row[0]) this.climbed[i] = { at: now, from: was };
    });
    v.s.forEach((q, i) => {
      if (q[1] === 3) this.runAt[i] = now - q[2];
    });
    this.sleds = v.s;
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

  sledOf(slot: number): number {
    return this.sleds.findIndex((q) => q[0] === slot);
  }

  /** Позицию ведёт сервер: лестница и сани. Клиент её не предсказывает. */
  holds(slot: number): boolean {
    return this.level(slot) > 0 || this.sledOf(slot) >= 0;
  }

  /** Накат на лыжах - та же формула, что на сервере. */
  skiStep(x: number, y: number, ang: number, pw: number, speed: number, dt: number): [number, number] {
    const top = speed * SKI.speed;
    const k = Math.min(1, dt * (pw > 0 ? SKI.grip : SKI.glide));
    const v = this.vel;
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
    const top = t.stage >= 9 ? 3 : 2;
    const sled = this.sledOf(slot);
    const free: number[] = [];
    if (held === 1 && t.stage - 4 === level) for (let i = 0; i < BRANCH_SLOTS[level]; i++) if (!t.orn.some((o) => o[0] === level && o[1] === i)) free.push(i);
    if (held === 3 && t.stage === 8 && !level) for (let i = 0; i < GIFTS; i++) if (!t.gifts.includes(i)) free.push(i);
    const snow = this.players[slot]?.[4] ?? 0;
    const man = this.men.find((m) => m[3] < SNOWMAN_PARTS && near(m[1], m[2], 120));
    return {
      stage: t.stage,
      card: tree ? treeCard(t) : null,
      decorFeature: this.on("decor"),
      snowFeature: this.on("snowmen"),
      ridesFeature: this.on("rides"),
      valleyFeature: this.on("valley"),
      build: tree && atTree && t.stage < TREE_COSTS.length ? Object.entries(TREE_COSTS[t.stage]).map(([code, need]) => [code, t.have[code] ?? 0, need] as const) : null,
      held,
      variant,
      slots: tree && atTree ? free : [],
      garland: tree && atTree && held === 2 && t.gar === level,
      star: tree && atTree && held === 4 && level === 3,
      take: tree && atTree && !level && !held && t.stage >= 4 && t.stage < TREE_DONE,
      up: tree && t.stage >= 3 && level < top && (level > 0 || (atLadder && sled < 0)),
      down: level > 0,
      hand: tree && !!held && !level && atLadder && !!partner && this.level(partner.slot) > 0 && !this.held(partner.slot)[0],
      replay: t.stage >= TREE_DONE && near(TREE.x, TREE.y, TREE.reach),
      ski: this.ski(slot),
      canSki: this.on("rides") && !level && sled < 0,
      sledNear: this.on("rides") && this.on("valley") && sled < 0 && !level ? SLED_BASES.findIndex(([x, y], i) => near(x, y, SLED.reach) && (this.sleds[i]?.[0] ?? -1) < 0) : -1,
      sledPhase: sled >= 0 ? this.sleds[sled][1] : -1,
      sledTime: sled >= 0 && this.sleds[sled][1] === 3 ? this.runAt[sled] : 0,
      best: this.players[slot]?.[5] ?? 0,
      snowOn: this.on("snowmen") && !level && sled < 0,
      snow,
      snowMax: SNOW_MAX,
      ball: this.on("snowmen") && snow > 0 && !!partner && Math.hypot(partner.x - me.x, partner.y - me.y) <= 420,
      manPart: man ? man[3] : 0,
      decorOn: this.on("decor") && !level && sled < 0,
      decorCost: DECOR_COST,
      ornaments: ORNAMENTS,
    };
  }
}
export type WinterActions = ReturnType<WinterClient["actions"]>;
