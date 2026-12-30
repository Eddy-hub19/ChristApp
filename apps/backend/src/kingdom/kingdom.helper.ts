/**
 * Помощник из домика: один на королевство, живёт по серверному тику.
 * Ресурсы берёт только из мира (узлы, выработка построек, добыча на земле, склад) - из воздуха ничего не появляется.
 * Дорогие поиски (цель, путь) идут не каждый тик, а по таймеру и с кэшем маршрута.
 */
import { KINGDOM, SITES, SOLID_RADIUS, STORE_BUILT, type Rect, type ResType } from './kingdom.config';
import { insideRects, nearestWalk, territoryAt, type MapNode, type NodeKind } from './kingdom.map';
import { storeLinked } from './kingdom.funds';
import { interiorAt } from './kingdom.interior';

export const HELPER_SITE = 24;
const STORAGE_SITE = 1;

export const HELPER = {
  /** Медленнее игрока, маленький рюкзак и долгий замах: помогает, но не играет вместо игрока. */
  /** Пикс/с; от скорости ходьбы игрока не зависит. */
  speed: 84,
  bag: 6,
  swingMul: 2.5,
  hp: 20,
  downMs: 30_000,
  healMs: 2000,
  reach: 50,
  thinkMs: 1000,
  retryMs: 4000,
  attackMs: 1400,
  hurtMs: 1500,
  guardRange: 220,
  biteRange: 36,
  followGap: 80,
  maxAmount: 500,
  cell: 32,
  maxExpand: 5000,
} as const;

export const HELPER_ORDERS = ['home', 'follow', 'stay', 'wood', 'stone', 'food', 'iron', 'haul', 'build', 'guard'] as const;
export type HelperOrder = (typeof HELPER_ORDERS)[number];
export type HelperStatus = 'rest' | 'idle' | 'walk' | 'work' | 'full' | 'noTarget' | 'stuck' | 'down';

const GATHER_KINDS: Partial<Record<HelperOrder, readonly NodeKind[]>> = {
  wood: ['tree'],
  stone: ['rock'],
  food: ['bush', 'berry', 'apple', 'pear'],
  iron: ['ore'],
};
const CODE_OF_KIND: Partial<Record<NodeKind, string>> = { tree: 'w', rock: 's', ore: 'i', bush: 'b', berry: 'b', apple: 'a', pear: 'p' };
const RES_OF_CODE: Record<string, ResType> = { w: 'wood', s: 'stone', f: 'food', i: 'iron' };

export interface HelperWolf {
  id: number;
  x: number;
  y: number;
  hp: number;
}

export interface HelperPlayer {
  uid: string;
  x: number;
  y: number;
  /** Можно идти за ним: онлайн, жив, не в воздухе, не на воде. */
  free: boolean;
}

export interface HelperHost {
  time(): number;
  walk(): Rect[];
  chapter(): number;
  siteBuilt(id: number): boolean;
  siteHave(id: number): Partial<Record<ResType, number>>;
  need(id: number): [ResType, number][] | null;
  addToSite(id: number, type: ResType): void;
  stockSites(): number[];
  takeStock(id: number): string | null;
  nodes(): readonly MapNode[];
  activeNodes(): readonly number[];
  left(i: number): number;
  takeNode(i: number): void;
  gatherMs(kind: NodeKind): number;
  forge(): boolean;
  store(): Readonly<Record<string, number>>;
  setStore(code: string, n: number): void;
  storeRoom(): number;
  loot(): readonly { id: number; x: number; y: number; code: string }[];
  takeLoot(id: number): void;
  wolves(): readonly HelperWolf[];
  hitWolf(id: number): void;
  player(uid: string): HelperPlayer | null;
  emit(...e: (string | number)[]): void;
  dirty(): void;
}

export interface HelperSave {
  x: number;
  y: number;
  o: HelperOrder;
  u?: string;
  n?: number;
  d?: number;
  b?: string;
  hp: number;
}

type Point = { x: number; y: number };
type Goal =
  | { kind: 'node'; i: number; x: number; y: number }
  | { kind: 'deposit' }
  | { kind: 'take'; site: number }
  | { kind: 'give'; site: number }
  | { kind: 'stock'; site: number }
  | { kind: 'loot'; id: number; x: number; y: number };

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const door = (id: number): Point => ({ x: SITES[id].x, y: SITES[id].y + SOLID_RADIUS[SITES[id].type] + 12 });
const linked = (x: number, y: number) => interiorAt(x, y) < 0 && storeLinked(territoryAt(x, y));

export class KingdomHelper {
  x = door(HELPER_SITE).x;
  y = door(HELPER_SITE).y;
  order: HelperOrder = 'home';
  /** Кто дал поручение «следуй» / «защищай». */
  owner = '';
  /** Сколько доставить; 0 - пока не остановят. */
  amount = 0;
  done = 0;
  bag: string[] = [];
  hp: number = HELPER.hp;
  status: HelperStatus = 'rest';
  private downUntil = 0;
  private workAt = 0;
  private thinkAt = 0;
  private hurtAt = 0;
  private healAt = 0;
  private goal: Goal | null = null;
  private path: Point[] = [];
  private pathFor = '';
  private skip = new Map<string, number>();
  private sent = '';

  constructor(private readonly h: HelperHost) {}

  restore(s: HelperSave | undefined) {
    if (!s) return;
    if (Number.isFinite(s.x) && Number.isFinite(s.y)) [this.x, this.y] = [s.x, s.y];
    this.order = HELPER_ORDERS.includes(s.o) ? s.o : 'home';
    this.owner = typeof s.u === 'string' ? s.u : '';
    this.amount = Math.max(0, Math.min(HELPER.maxAmount, (s.n ?? 0) | 0));
    this.done = Math.max(0, (s.d ?? 0) | 0);
    this.bag = typeof s.b === 'string' ? [...s.b].slice(0, HELPER.bag) : [];
    this.hp = Math.max(1, Math.min(HELPER.hp, (s.hp ?? HELPER.hp) | 0));
  }

  save(): HelperSave {
    return { x: Math.round(this.x), y: Math.round(this.y), o: this.order, u: this.owner || undefined, n: this.amount || undefined, d: this.done || undefined, b: this.bag.join('') || undefined, hp: this.hp };
  }

  /** [x, y, поручение, состояние, здоровье, рюкзак, доставлено, цель, uid хозяина]. */
  row(): (string | number)[] {
    return [Math.round(this.x), Math.round(this.y), this.order, this.status, this.hp, this.bag.join(''), this.done, this.amount, this.owner];
  }

  /** Новое поручение заменяет прежнее: порядок команд задаёт сервер, рюкзак сохраняется. */
  command(uid: string, order: unknown, amount: unknown): 'ok' | 'bad' | 'locked' {
    if (!HELPER_ORDERS.includes(order as HelperOrder)) return 'bad';
    if (order === 'iron' && !this.h.forge()) return 'locked';
    this.order = order as HelperOrder;
    this.owner = uid;
    this.amount = typeof amount === 'number' && Number.isFinite(amount) ? Math.max(0, Math.min(HELPER.maxAmount, amount | 0)) : 0;
    this.done = 0;
    this.goal = null;
    this.path = [];
    this.pathFor = '';
    this.thinkAt = 0;
    this.skip.clear();
    this.h.dirty();
    this.publish();
    return 'ok';
  }

  step(dt: number) {
    const T = this.h.time();
    if (this.downUntil) {
      if (T < this.downUntil) return;
      this.downUntil = 0;
      this.hp = HELPER.hp;
      this.status = 'rest';
    }
    this.rescue();
    if (this.hurt(T)) return this.publish();
    this.act(dt, T);
    this.publish();
  }

  /** Территории изменились или сохранение старое - возвращаем на проходимое место. */
  private rescue() {
    const walk = this.h.walk();
    if (insideRects(this.x, this.y, walk) && linked(this.x, this.y)) return;
    const [nx, ny] = nearestWalk(walk, this.x, this.y);
    if (linked(nx, ny) && Math.hypot(nx - this.x, ny - this.y) < 120) [this.x, this.y] = [nx, ny];
    else [this.x, this.y] = [door(HELPER_SITE).x, door(HELPER_SITE).y];
    this.path = [];
    this.pathFor = '';
  }

  private hurt(T: number): boolean {
    if (T < this.hurtAt || !this.h.wolves().some((w) => dist(w, this) < HELPER.biteRange)) return false;
    this.hurtAt = T + HELPER.hurtMs;
    this.hp--;
    this.h.dirty();
    if (this.hp > 0) return false;
    this.hp = 0;
    this.status = 'down';
    this.downUntil = T + HELPER.downMs;
    this.order = 'home';
    this.goal = null;
    this.path = [];
    this.pathFor = '';
    [this.x, this.y] = [door(HELPER_SITE).x, door(HELPER_SITE).y];
    this.h.emit('Un', 'down');
    return true;
  }

  private act(dt: number, T: number) {
    if (this.order === 'stay') {
      this.status = 'idle';
      return;
    }
    if (this.order === 'follow' || this.order === 'guard') return this.escort(dt, T);
    if (this.order === 'home') {
      // сначала сдать то, что несёт
      if (this.bag.length && this.h.storeRoom() > 0 && this.h.siteBuilt(STORAGE_SITE)) return this.deliver(dt);
      if (this.go(dt, door(HELPER_SITE))) {
        this.status = 'rest';
        if (this.hp < HELPER.hp && T >= this.healAt) {
          this.healAt = T + HELPER.healMs;
          this.hp++;
          this.h.dirty();
        }
      }
      return;
    }
    if (this.order === 'build') return this.build(dt, T);
    this.collect(dt, T);
  }

  private escort(dt: number, T: number) {
    const p = this.h.player(this.owner);
    if (!p || !p.free || !linked(p.x, p.y)) {
      this.status = 'idle';
      return;
    }
    if (this.order === 'guard') {
      let prey: HelperWolf | null = null;
      let best: number = HELPER.guardRange;
      for (const w of this.h.wolves()) {
        const d = dist(w, p);
        if (d < best && linked(w.x, w.y)) [prey, best] = [w, d];
      }
      if (prey) {
        if (dist(this, prey) > HELPER.reach) {
          this.go(dt, prey, HELPER.reach - 10);
        } else {
          this.status = 'work';
          if (T >= this.workAt) {
            this.workAt = T + HELPER.attackMs;
            this.h.hitWolf(prey.id);
          }
        }
        return;
      }
    }
    if (dist(this, p) > HELPER.followGap) this.go(dt, p, HELPER.followGap - 20);
    else this.status = 'idle';
  }

  /** Поручения «добывай» и «носи на склад»: набрать рюкзак и отнести. */
  private collect(dt: number, T: number) {
    const reached = this.amount > 0 && this.done + this.bag.length >= this.amount;
    if (this.bag.length >= HELPER.bag || (reached && this.bag.length) || this.goal?.kind === 'deposit') return this.deliver(dt);
    if (reached) return this.finish();
    if (this.goal && !this.valid(this.goal)) this.goal = null;
    if (!this.goal) {
      if (T < this.thinkAt) return;
      this.thinkAt = T + HELPER.thinkMs;
      this.goal = this.order === 'haul' ? this.findHaul() : this.findNode();
      if (!this.goal) {
        // больше взять нечего: отнести то, что есть
        if (this.bag.length) this.goal = { kind: 'deposit' };
        else this.idleOut();
        return;
      }
    }
    const goal = this.goal;
    if (goal.kind === 'node') {
      if (!this.go(dt, goal, HELPER.reach - 8)) return;
      this.status = 'work';
      if (T < this.workAt) return;
      const node = this.h.nodes()[goal.i];
      const first = !this.workAt || T - this.workAt > 1000;
      this.workAt = T + this.h.gatherMs(node.kind) * HELPER.swingMul;
      // первый замах после дороги ничего не даёт: сначала поработать
      if (first) return;
      this.h.takeNode(goal.i);
      this.bag.push(CODE_OF_KIND[node.kind]!);
      this.h.dirty();
    } else if (goal.kind === 'stock') {
      if (!this.go(dt, door(goal.site), 10)) return;
      const code = this.h.takeStock(goal.site);
      if (code) this.bag.push(code);
      this.goal = null;
      this.thinkAt = 0;
    } else if (goal.kind === 'loot') {
      if (!this.go(dt, goal, 20)) return;
      this.h.takeLoot(goal.id);
      this.bag.push(this.lootCode);
      this.goal = null;
      this.thinkAt = 0;
    }
  }

  private lootCode = 'W';

  private valid(g: Goal): boolean {
    if (g.kind === 'node') {
      const n = this.h.nodes()[g.i];
      return this.h.left(g.i) > 0 && n.x === g.x && n.y === g.y;
    }
    if (g.kind === 'stock') return this.h.stockSites().includes(g.site);
    if (g.kind === 'loot') return this.h.loot().some((d) => d.id === g.id);
    return true;
  }

  private skipped(key: string): boolean {
    return (this.skip.get(key) ?? 0) > this.h.time();
  }

  private findNode(): Goal | null {
    const kinds = GATHER_KINDS[this.order];
    if (!kinds) return null;
    const nodes = this.h.nodes();
    let best: Goal | null = null;
    let bestD = Infinity;
    for (const i of this.h.activeNodes()) {
      const n = nodes[i];
      if (!kinds.includes(n.kind) || this.h.left(i) <= 0 || this.skipped(`n${i}`) || !linked(n.x, n.y)) continue;
      const d = dist(this, n);
      if (d < bestD) [best, bestD] = [{ kind: 'node', i, x: n.x, y: n.y }, d];
    }
    return best;
  }

  private findHaul(): Goal | null {
    let best: Goal | null = null;
    let bestD = Infinity;
    for (const site of this.h.stockSites()) {
      const d = dist(this, door(site));
      if (d < bestD && !this.skipped(`s${site}`) && linked(SITES[site].x, SITES[site].y)) [best, bestD] = [{ kind: 'stock', site }, d];
    }
    for (const l of this.h.loot()) {
      const d = dist(this, l);
      if (d < bestD && !this.skipped(`l${l.id}`) && linked(l.x, l.y)) {
        [best, bestD] = [{ kind: 'loot', id: l.id, x: l.x, y: l.y }, d];
        this.lootCode = l.code;
      }
    }
    return best;
  }

  /** Работу продолжать нечем: сообщаем один раз, пока ничего не изменилось. */
  private idleOut() {
    if (this.status !== 'noTarget') this.h.emit('Un', 'none');
    this.status = 'noTarget';
  }

  /** Отнести рюкзак на склад; сколько не влезло - остаётся в рюкзаке. */
  private deliver(dt: number) {
    if (!this.h.siteBuilt(STORAGE_SITE)) {
      this.idleOut();
      return;
    }
    this.goal = { kind: 'deposit' };
    if (this.h.storeRoom() <= 0) {
      if (this.status !== 'full') this.h.emit('Un', 'full');
      this.status = 'full';
      return;
    }
    if (!this.go(dt, door(STORAGE_SITE), 10)) return;
    let room = this.h.storeRoom();
    while (this.bag.length && room > 0) {
      const code = this.bag.pop()!;
      this.h.setStore(code, (this.h.store()[code] ?? 0) + 1);
      this.done++;
      room--;
    }
    this.goal = null;
    this.thinkAt = 0;
    this.h.dirty();
    if (this.order !== 'home' && this.amount > 0 && this.done >= this.amount) this.finish();
  }

  private finish() {
    this.order = 'home';
    this.goal = null;
    this.h.emit('Un', 'done');
    this.h.dirty();
  }

  /** Стройка: взять нужное со склада и отнести на площадку. Здания, которые строятся целиком со склада, не трогает. */
  private build(dt: number, T: number) {
    if (this.bag.length === 0 && this.goal?.kind !== 'take') this.goal = null;
    if (!this.goal) {
      if (T < this.thinkAt) return;
      this.thinkAt = T + HELPER.thinkMs;
      const site = this.bag.length ? this.siteNeeding(this.bag) : this.siteNeeding(Object.keys(this.h.store()));
      if (site !== null) this.goal = { kind: this.bag.length ? 'give' : 'take', site };
      else if (this.bag.length) return this.deliver(dt);
      else {
        this.idleOut();
        return;
      }
    }
    const goal = this.goal as Goal | null;
    if (!goal) return;
    // остатки после постройки возвращаются на склад
    if (goal.kind === 'deposit') return this.deliver(dt);
    if (goal.kind === 'take') {
      if (!this.go(dt, door(STORAGE_SITE), 10)) return;
      for (const [type, n] of this.h.need(goal.site) ?? []) {
        const code = Object.keys(RES_OF_CODE).find((c) => RES_OF_CODE[c] === type)!;
        let want = n - (this.h.siteHave(goal.site)[type] ?? 0);
        while (want > 0 && this.bag.length < HELPER.bag && (this.h.store()[code] ?? 0) > 0) {
          this.h.setStore(code, this.h.store()[code] - 1);
          this.bag.push(code);
          want--;
        }
      }
      this.goal = this.bag.length ? { kind: 'give', site: goal.site } : null;
      this.h.dirty();
    } else if (goal.kind === 'give') {
      if (this.h.siteBuilt(goal.site)) {
        this.goal = null;
        return;
      }
      if (!this.go(dt, door(goal.site), 14)) return;
      this.status = 'work';
      if (T < this.workAt) return;
      this.workAt = T + 500;
      for (let k = this.bag.length - 1; k >= 0; k--) {
        const type = RES_OF_CODE[this.bag[k]];
        const want = this.h.need(goal.site)?.find(([t]) => t === type)?.[1] ?? 0;
        if (!type || (this.h.siteHave(goal.site)[type] ?? 0) >= want) continue;
        this.bag.splice(k, 1);
        this.h.addToSite(goal.site, type);
        this.done++;
        this.h.dirty();
        return;
      }
      this.goal = null;
    }
  }

  private siteNeeding(codes: readonly string[]): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    for (let id = 0; id < SITES.length; id++) {
      const s = SITES[id];
      if (this.h.siteBuilt(id) || s.chapter > this.h.chapter() || STORE_BUILT.includes(s.type) || !linked(s.x, s.y) || this.skipped(`s${id}`)) continue;
      const wanted = this.h.need(id)?.some(([t, n]) => (this.h.siteHave(id)[t] ?? 0) < n && codes.some((c) => RES_OF_CODE[c] === t));
      const d = dist(this, s);
      if (wanted && d < bestD) [best, bestD] = [id, d];
    }
    return best;
  }

  /** Шаг к точке по кэшированному маршруту; true - уже на месте. */
  private go(dt: number, to: Point, near = 6): boolean {
    if (dist(this, to) <= near) {
      this.path = [];
      this.pathFor = '';
      return true;
    }
    // цель чуть сдвинулась (идём за игроком) - старый маршрут ещё годится
    const key = `${Math.round(to.x / 64)}:${Math.round(to.y / 64)}`;
    if (key !== this.pathFor || !this.path.length) {
      if (this.h.time() < this.thinkAt && this.status === 'stuck') return false;
      const path = this.route(to, near);
      this.pathFor = key;
      if (!path) {
        this.giveUp();
        return false;
      }
      this.path = path;
    }
    this.status = 'walk';
    let step = HELPER.speed * (dt / 1000);
    while (step > 0 && this.path.length) {
      const next = this.path[0];
      const d = dist(this, next);
      if (d <= step) {
        [this.x, this.y] = [next.x, next.y];
        step -= d;
        this.path.shift();
      } else {
        this.x += ((next.x - this.x) / d) * step;
        this.y += ((next.y - this.y) / d) * step;
        step = 0;
      }
    }
    return dist(this, to) <= near;
  }

  private giveUp() {
    const g = this.goal;
    if (g?.kind === 'node') this.skip.set(`n${g.i}`, this.h.time() + 30_000);
    else if (g?.kind === 'loot') this.skip.set(`l${g.id}`, this.h.time() + 30_000);
    else if (g && g.kind !== 'deposit') this.skip.set(`s${g.site}`, this.h.time() + 30_000);
    if (this.status !== 'stuck') this.h.emit('Un', 'stuck');
    this.status = 'stuck';
    this.goal = null;
    this.path = [];
    this.pathFor = '';
    this.thinkAt = this.h.time() + HELPER.retryMs;
  }

  private free(x: number, y: number, to: Point): boolean {
    if (!insideRects(x, y, this.h.walk())) return false;
    for (let i = 0; i < SITES.length; i++) {
      if (!this.h.siteBuilt(i)) continue;
      const R = SOLID_RADIUS[SITES[i].type] - 8;
      if (Math.abs(x - SITES[i].x) < R && Math.abs(y - SITES[i].y) < R && Math.hypot(x - SITES[i].x, y - SITES[i].y) < R && Math.hypot(to.x - SITES[i].x, to.y - SITES[i].y) >= R) return false;
    }
    return true;
  }

  private clear(a: Point, b: Point): boolean {
    const n = Math.ceil(dist(a, b) / 16);
    for (let i = 1; i <= n; i++) if (!this.free(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, b)) return false;
    return true;
  }

  /** Прямая, если свободна; иначе A* по клеткам проходимой земли с ограничением на число клеток. */
  private route(to: Point, near: number): Point[] | null {
    if (this.clear(this, to)) return [{ x: to.x, y: to.y }];
    const C = HELPER.cell;
    const id = (x: number, y: number) => `${x},${y}`;
    const start = { x: Math.round(this.x / C), y: Math.round(this.y / C) };
    const h = (x: number, y: number) => Math.hypot(x * C - to.x, y * C - to.y);
    const open = [{ ...start, f: h(start.x, start.y) }];
    const cost = new Map<string, number>([[id(start.x, start.y), 0]]);
    const from = new Map<string, { x: number; y: number }>();
    for (let n = 0; open.length && n < HELPER.maxExpand; n++) {
      let k = 0;
      for (let j = 1; j < open.length; j++) if (open[j].f < open[k].f) k = j;
      const cur = open[k];
      open[k] = open[open.length - 1];
      open.pop();
      if (h(cur.x, cur.y) <= Math.max(near, C)) {
        const path: Point[] = [{ x: to.x, y: to.y }];
        for (let at: { x: number; y: number } | undefined = cur; at; at = from.get(id(at.x, at.y))) path.unshift({ x: at.x * C, y: at.y * C });
        path.shift();
        return path;
      }
      const g = cost.get(id(cur.x, cur.y))!;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const x = cur.x + dx;
          const y = cur.y + dy;
          const next = g + (dx && dy ? C * 1.414 : C);
          if (next >= (cost.get(id(x, y)) ?? Infinity) || !this.free(x * C, y * C, to)) continue;
          cost.set(id(x, y), next);
          from.set(id(x, y), { x: cur.x, y: cur.y });
          open.push({ x, y, f: next + h(x, y) });
        }
      }
    }
    return null;
  }

  private publish() {
    const row = this.row();
    const key = row.join('|');
    if (key === this.sent) return;
    this.sent = key;
    this.h.emit('Us', ...row);
  }
}
