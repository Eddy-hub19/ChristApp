import {
  CHAPTERS,
  KINGDOM,
  RES_CODE,
  SITES,
  SPAWN,
  WOLF_SPAWNS,
  type ResType,
  type SiteDef,
} from './kingdom.config';
import { generateMap, type GameMap } from './kingdom.map';

/**
 * Чиста симуляція однієї кімнати «Королівства» (без сокетів і БД): тік 10 Hz, два слоти гравців, вузли ресурсів, будівельні
 * майданчики, вовки. Сервер авторитетний: клієнт шле лише намір руху, усе інше (добування, здача, удар, укус) - автоматично тут.
 */

const CODE_TO_RES: Record<string, ResType> = { w: 'wood', s: 'stone', f: 'food', i: 'iron' };
const RES_OF_NODE = { tree: 'wood', rock: 'stone' } as const;
const SOLID_R = 64;

export interface Player {
  uid: string;
  name: string;
  skin: number;
  x: number;
  y: number;
  ang: number;
  /** Намір руху: сила 0..1. */
  pw: number;
  /** Рюкзак: стек кодів ресурсів (останній - зверху). */
  carry: string[];
  online: boolean;
  stunUntil: number;
  gatherAt: number;
  deliverAt: number;
  attackAt: number;
  /** Коли востаннє приходив ввід (мс кімнати). */
  inAt: number;
}

export interface Wolf {
  id: number;
  x: number;
  y: number;
  hp: number;
  born: number;
  bitesAt: number;
}

export interface SiteState {
  have: Partial<Record<ResType, number>>;
  built: boolean;
}

/** Що пишемо в БД (JSON): лише зміни відносно карти за seed і мінімум про гравців. Вовки не зберігаються. */
export interface PersistedRoom {
  v: 1;
  seed: number;
  chapter: number;
  /** Глави, за які нагороду вже видано в цій кімнаті (глобальний захист - `KingdomReward`). */
  done: number[];
  /** Кому з гравців належить нагорода за главу (хто був у кімнаті в момент завершення): глава -> userId[]. */
  rewardees?: Record<number, string[]>;
  /** Вузли, що відрізняються від повних: [індекс, залишок, мс до відновлення]. */
  nodes: [number, number, number][];
  sites: { id: number; have: Partial<Record<ResType, number>>; built: boolean }[];
  players: { uid: string; name: string; skin: number; x: number; y: number; carry: string[] }[];
}

/** Подія для менеджера (збереження, нагороди), не для клієнта. */
export type RoomSignal = { kind: 'built'; siteId: number } | { kind: 'chapter'; chapter: number };

/** Подія світу для клієнта (йде в знімку `e`). */
export type WorldEvent = (string | number)[];

export interface Snapshot {
  /** Номер тіка. */
  t: number;
  /** [слот, x, y, кут°, рухається, онлайн, рюкзак, оглушений] */
  p: (number | string)[][];
  /** [id, x, y, hp] */
  w: number[][];
  e?: WorldEvent[];
}

export function nodeMax(kind: 'tree' | 'rock'): number {
  return kind === 'tree' ? KINGDOM.node.treeRes : KINGDOM.node.rockRes;
}

export function costOf(site: SiteDef): [ResType, number][] {
  return Object.entries(site.cost) as [ResType, number][];
}

export class KingdomRoom {
  readonly map: GameMap;
  readonly seed: number;
  players: Player[] = [];
  /** Залишок ресурсу кожного вузла (індекс = індекс у map.nodes). */
  res: number[];
  /** Коли вузол відновиться (мс кімнати), 0 - не чекає. */
  regenAt: number[];
  sites: SiteState[];
  wolves: Wolf[] = [];
  chapter = 1;
  done = new Set<number>();
  rewardees: Record<number, string[]> = {};
  /** Час симуляції, мс. Росте лише поки кімната крутиться. */
  time = 0;
  tick = 0;
  /** Є зміни прогресу, які ще не збережені в БД. */
  dirty = false;
  /** Змінились лише позиції/рюкзаки (зберігаємо при вивантаженні, але не раз на 60 с). */
  posDirty = false;
  private events: WorldEvent[] = [];
  private signals: RoomSignal[] = [];
  private nextWolfId = 1;
  private nextWolfAt: number;
  private lastSentAt = -1e9;
  private lastMoving = true;

  constructor(
    seed: number,
    private readonly rand: () => number = Math.random,
  ) {
    this.seed = seed;
    this.map = generateMap(seed);
    this.res = this.map.nodes.map((n) => nodeMax(n.kind));
    this.regenAt = this.map.nodes.map(() => 0);
    this.sites = SITES.map(() => ({ have: {}, built: false }));
    this.nextWolfAt = KINGDOM.wolf.firstSpawnMs;
  }

  static restore(p: PersistedRoom, rand?: () => number): KingdomRoom {
    const room = new KingdomRoom(p.seed, rand);
    room.chapter = Math.max(1, Math.min(CHAPTERS.length, p.chapter | 0));
    room.done = new Set(p.done ?? []);
    room.rewardees = { ...(p.rewardees ?? {}) };
    for (const [i, left, regenIn] of p.nodes ?? []) {
      if (i >= 0 && i < room.res.length) {
        room.res[i] = Math.max(0, Math.min(nodeMax(room.map.nodes[i].kind), left | 0));
        room.regenAt[i] = room.res[i] === 0 ? Math.max(0, regenIn | 0) || 1 : 0;
      }
    }
    for (const s of p.sites ?? []) {
      if (s.id >= 0 && s.id < room.sites.length) room.sites[s.id] = { have: { ...s.have }, built: !!s.built };
    }
    for (const pl of (p.players ?? []).slice(0, 2)) {
      room.players.push(room.makePlayer(pl.uid, pl.name, pl.skin, pl.x, pl.y, pl.carry));
    }
    // місткість могла впасти (рюкзак повинен вміщатись)
    for (const pl of room.players) pl.carry.length = Math.min(pl.carry.length, room.capacity());
    return room;
  }

  serialize(): PersistedRoom {
    const nodes: [number, number, number][] = [];
    this.res.forEach((left, i) => {
      if (left !== nodeMax(this.map.nodes[i].kind))
        nodes.push([i, left, left === 0 ? Math.max(1, Math.round(this.regenAt[i] - this.time)) : 0]);
    });
    return {
      v: 1,
      seed: this.seed,
      chapter: this.chapter,
      done: [...this.done],
      rewardees: this.rewardees,
      nodes,
      sites: this.sites.map((s, id) => ({ id, have: { ...s.have }, built: s.built })),
      players: this.players.map((p) => ({
        uid: p.uid,
        name: p.name,
        skin: p.skin,
        x: Math.round(p.x),
        y: Math.round(p.y),
        carry: [...p.carry],
      })),
    };
  }

  private makePlayer(uid: string, name: string, skin: number, x: number, y: number, carry: string[] = []): Player {
    return {
      uid,
      name,
      skin,
      x,
      y,
      ang: 0,
      pw: 0,
      carry: carry.filter((c) => c in CODE_TO_RES),
      online: false,
      stunUntil: 0,
      gatherAt: 0,
      deliverAt: 0,
      attackAt: 0,
      inAt: 0,
    };
  }

  /** Місткість рюкзака (початкова + бонус складу). */
  capacity(): number {
    return KINGDOM.player.capacity + (this.sites[1]?.built ? KINGDOM.storageCapacityBonus : 0);
  }

  slotOf(uid: string): number {
    return this.players.findIndex((p) => p.uid === uid);
  }

  /** Посадити гравця в слот (існуючого повертає). -1 - місць нема. Ім'я й скін оновлюються. */
  addPlayer(uid: string, name: string, skin: number): number {
    let i = this.slotOf(uid);
    if (i < 0) {
      if (this.players.length >= 2) return -1;
      const dx = this.players.length === 0 ? -26 : 26;
      this.players.push(this.makePlayer(uid, name, skin, SPAWN.x + dx, SPAWN.y));
      i = this.players.length - 1;
      this.dirty = true;
    }
    const p = this.players[i];
    if (p.name !== name || p.skin !== skin) this.dirty = true;
    p.name = name;
    p.skin = skin;
    return i;
  }

  setOnline(uid: string, online: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p || p.online === online) return;
    p.online = online;
    if (!online) p.pw = 0;
    this.posDirty = true;
  }

  get onlineCount(): number {
    return this.players.reduce((n, p) => n + (p.online ? 1 : 0), 0);
  }

  /** Намір руху. Валідуємо: скінченні числа, сила 0..1. Швидкість задає лише сервер. */
  setInput(uid: string, ang: number, pw: number) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return;
    if (!Number.isFinite(ang) || !Number.isFinite(pw)) return;
    p.ang = ang;
    p.pw = Math.max(0, Math.min(1, pw));
    p.inAt = this.time;
  }

  drainSignals(): RoomSignal[] {
    const s = this.signals;
    this.signals = [];
    return s;
  }

  private emit(...e: WorldEvent) {
    this.events.push(e);
  }

  /** Один тік симуляції; dt у мс. Викликається лише поки є онлайн-гравці. */
  step(dt: number) {
    this.time += dt;
    this.tick++;
    const T = this.time;
    this.regrow(T);
    for (const p of this.players) if (p.online) this.stepPlayer(p, dt, T);
    this.stepWolves(dt, T);
    this.spawnWolves(T);
    this.checkChapters();
  }

  private regrow(T: number) {
    for (let i = 0; i < this.res.length; i++) {
      if (this.res[i] === 0 && this.regenAt[i] > 0 && T >= this.regenAt[i]) {
        this.res[i] = nodeMax(this.map.nodes[i].kind);
        this.regenAt[i] = 0;
        this.dirty = true;
        this.emit('n', i, this.res[i]);
      }
    }
  }

  private stepPlayer(p: Player, dt: number, T: number) {
    const C = KINGDOM.player;
    if (p.pw > 0 && T - p.inAt > C.inputTimeoutMs) p.pw = 0;
    const stunned = T < p.stunUntil;
    if (!stunned && p.pw > 0) {
      const sp = C.speed * p.pw * (dt / 1000);
      p.x += Math.cos(p.ang) * sp;
      p.y += Math.sin(p.ang) * sp;
      this.posDirty = true;
    }
    const W = KINGDOM.world;
    p.x = Math.max(C.radius, Math.min(W - C.radius, p.x));
    p.y = Math.max(C.radius, Math.min(W - C.radius, p.y));
    // побудовані будівлі твердi: виштовхуємо
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < SOLID_R) {
        p.x = SITES[i].x + (dx / d) * SOLID_R;
        p.y = SITES[i].y + (dy / d) * SOLID_R;
      }
    }
    if (stunned) return;
    this.autoGather(p, T);
    this.autoDeliver(p, T);
    this.autoAttack(p, T);
  }

  private slotIndex(p: Player) {
    return this.players.indexOf(p);
  }

  /** Добування: найближче живе дерево/камінь у радіусі, якщо в рюкзаку є місце. */
  private autoGather(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.gatherAt || p.carry.length >= this.capacity()) return;
    let best = -1;
    let bestD: number = C.gatherRange;
    const nodes = this.map.nodes;
    for (let i = 0; i < nodes.length; i++) {
      if (this.res[i] <= 0) continue;
      const d = Math.hypot(nodes[i].x - p.x, nodes[i].y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return;
    p.gatherAt = T + C.gatherMs;
    this.res[best]--;
    p.carry.push(RES_CODE[RES_OF_NODE[nodes[best].kind]]);
    this.dirty = true;
    this.posDirty = true;
    this.emit('h', this.slotIndex(p), best, this.res[best]);
    if (this.res[best] === 0) {
      this.regenAt[best] = T + (nodes[best].kind === 'tree' ? KINGDOM.node.treeRegenMs : KINGDOM.node.rockRegenMs);
    }
  }

  /** Здача на найближчий відкритий майданчик у радіусі: по одній одиниці, потрібного будівлі типу (зверху стека). */
  private autoDeliver(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.deliverAt || p.carry.length === 0) return;
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      const st = this.sites[id];
      if (st.built || def.chapter > this.chapter) continue;
      if (Math.hypot(def.x - p.x, def.y - p.y) > C.deliverRange) continue;
      for (let k = p.carry.length - 1; k >= 0; k--) {
        const type = CODE_TO_RES[p.carry[k]];
        const need = def.cost[type] ?? 0;
        if ((st.have[type] ?? 0) >= need) continue;
        p.carry.splice(k, 1);
        st.have[type] = (st.have[type] ?? 0) + 1;
        p.deliverAt = T + C.deliverMs;
        this.dirty = true;
        this.posDirty = true;
        this.emit('d', this.slotIndex(p), id, RES_CODE[type]);
        if (costOf(def).every(([t, n]) => (st.have[t] ?? 0) >= n)) {
          st.built = true;
          this.emit('B', id);
          this.signals.push({ kind: 'built', siteId: id });
        }
        return;
      }
    }
  }

  private autoAttack(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.attackAt || this.wolves.length === 0) return;
    let best: Wolf | null = null;
    let bestD: number = C.attackRange;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (!best) return;
    p.attackAt = T + C.attackMs;
    best.hp -= C.attackDamage;
    this.emit('a', this.slotIndex(p), best.id, Math.max(0, best.hp));
    if (best.hp <= 0) {
      this.wolves = this.wolves.filter((w) => w !== best);
      this.emit('k', best.id, 1);
    }
  }

  private stepWolves(dt: number, T: number) {
    const W = KINGDOM.wolf;
    const online = this.players.filter((p) => p.online);
    for (const w of [...this.wolves]) {
      if (T - w.born > W.lifetimeMs) {
        this.wolves = this.wolves.filter((x) => x !== w);
        this.emit('k', w.id, 0);
        continue;
      }
      // ціль: найближча онлайн-овечка, що не оглушена (оглушену в спокої не добиваємо)
      let target: Player | null = null;
      let bestD: number = W.aggroRange;
      for (const p of online) {
        if (T < p.stunUntil) continue;
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        if (d < bestD) {
          bestD = d;
          target = p;
        }
      }
      if (!target) continue;
      const dx = target.x - w.x;
      const dy = target.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > W.biteRange * 0.8) {
        const step = Math.min(d, W.speed * (dt / 1000));
        w.x += (dx / d) * step;
        w.y += (dy / d) * step;
      }
      if (d <= W.biteRange && T >= w.bitesAt) this.bite(w, target, T);
    }
  }

  private bite(w: Wolf, p: Player, T: number) {
    const C = KINGDOM.player;
    w.bitesAt = T + KINGDOM.wolf.biteCooldownMs;
    p.stunUntil = T + C.biteStunMs;
    p.carry.length = Math.max(0, p.carry.length - C.biteLoss);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    p.x += (dx / d) * C.biteKnockback;
    p.y += (dy / d) * C.biteKnockback;
    this.dirty = true;
    this.posDirty = true;
    this.emit('b', this.slotIndex(p), w.id);
  }

  private spawnWolves(T: number) {
    const W = KINGDOM.wolf;
    if (T < this.nextWolfAt) return;
    this.nextWolfAt = T + W.spawnEveryMs;
    if (this.wolves.length >= Math.min(W.max, W.hardMax)) return;
    const s = WOLF_SPAWNS[Math.floor(this.rand() * WOLF_SPAWNS.length) % WOLF_SPAWNS.length];
    const w: Wolf = { id: this.nextWolfId++, x: s.x, y: s.y, hp: W.hp, born: T, bitesAt: T + 800 };
    this.wolves.push(w);
    this.emit('W', w.id, s.x, s.y, w.hp);
  }

  /** Глава 1 завершена, коли побудований дім; нагороду видає менеджер (сигнал). Решта глав - у наступних версіях. */
  private checkChapters() {
    if (this.chapter === 1 && this.sites[0].built && !this.done.has(1)) {
      this.done.add(1);
      this.rewardees[1] = this.players.map((p) => p.uid);
      this.chapter = 2;
      this.dirty = true;
      this.emit('C', 2);
      this.signals.push({ kind: 'chapter', chapter: 1 });
    }
  }

  /**
   * Знімок для обох клієнтів. null - нічого не змінилось (ніхто не рухався, подій нема) і keepalive ще не настав.
   * Події (`e`) віддаються й очищуються тут.
   */
  snapshot(): Snapshot | null {
    const moving = this.players.some((p) => p.online && p.pw > 0 && this.time >= p.stunUntil);
    const active = moving || this.wolves.length > 0 || this.events.length > 0 || this.lastMoving !== moving;
    this.lastMoving = moving;
    if (!active && this.time - this.lastSentAt < KINGDOM.keepaliveMs) return null;
    this.lastSentAt = this.time;
    const snap: Snapshot = {
      t: this.tick,
      p: this.players.map((p, i) => [
        i,
        Math.round(p.x),
        Math.round(p.y),
        Math.round(((p.ang * 180) / Math.PI + 360) % 360),
        p.pw > 0 && this.time >= p.stunUntil ? 1 : 0,
        p.online ? 1 : 0,
        p.carry.join(''),
        this.time < p.stunUntil ? 1 : 0,
      ]),
      w: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp]),
    };
    if (this.events.length) {
      snap.e = this.events;
      this.events = [];
    }
    return snap;
  }

  /** Повний стан для входу (welcome): клієнт будує карту за seed і накладає ці зміни. */
  welcome(uid: string) {
    return {
      v: KINGDOM.mapVersion,
      seed: this.seed,
      world: KINGDOM.world,
      tickHz: KINGDOM.tickHz,
      you: this.slotOf(uid),
      chapter: this.chapter,
      cap: this.capacity(),
      speed: KINGDOM.player.speed,
      players: this.players.map((p, i) => ({ i, name: p.name, skin: p.skin, online: p.online })),
      nodes: this.res
        .map((left, i) => [i, left] as [number, number])
        .filter(([i, left]) => left !== nodeMax(this.map.nodes[i].kind)),
      sites: this.sites.map((s, id) => ({ id, have: s.have, built: s.built })),
      snap: this.fullPositions(),
      wolves: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp]),
    };
  }

  private fullPositions() {
    return this.players.map((p, i) => [
      i,
      Math.round(p.x),
      Math.round(p.y),
      Math.round(((p.ang * 180) / Math.PI + 360) % 360),
      0,
      p.online ? 1 : 0,
      p.carry.join(''),
      this.time < p.stunUntil ? 1 : 0,
    ]);
  }
}
