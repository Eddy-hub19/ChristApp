import {
  PLAYER_SPEED,
  SOLID_RADIUS,
  reachOf,
  USE_SLACK,
  SITES,
  TERRITORIES,
  generateMap,
  moveWithin,
  nodeActive,
  nodeMax,
  scaled,
  siteCost,
  popCapOf,
  POP,
  walkRects,
  type GameMap,
  type GoalDef,
  type KingdomMode,
  type Rect,
  type ResCode,
} from "./kingdomMap";

export { SOLID_RADIUS };

/** Серверний тік (10 Hz): шкала часу знімків. Клієнт малює чужих із невеликою затримкою за цією шкалою, а не «доганяє» останній знімок. */
const TICK_MS = 100;
/** Власна овечка: розбіжність, після якої прикріплюємо до сервера (наприклад, відкидання від укусу). */
const SNAP_DIST = 220;
/** Власна овечка: розбіжність, після якої плавно підтягуємо до сервера, навіть якщо ми ще рухаємось (сервер зупинився: стіна/будівля). */
const PULL_DIST = 40;
const MAX_EXTRAPOLATE_MS = 80;
/** Перезарядка меча (зеркало KINGDOM.player.swingMs). */
export const SWING_COOLDOWN_MS = 450;
/** После старта движения «сервер стоит» не считаем расхождением: команда ещё летит к серверу. */
const STILL_GRACE_MS = 700;
/** Постоянная времени лёгкого сглаживания чужих (сек): гасит остаточные скачки джиттера. */
const REMOTE_SMOOTH = 0.05;

/** Короткий буфер знімків однієї сутності на серверній шкалі часу: позиція в довільний момент - лінійна між сусідніми знімками. */
export class Track {
  private t: number[] = [];
  private x: number[] = [];
  private y: number[] = [];
  private mv: boolean[] = [];
  /** Результат останнього `at`. */
  rx = 0;
  ry = 0;
  rmoving = false;

  push(t: number, x: number, y: number, moving: boolean) {
    const n = this.t.length;
    if (n && t <= this.t[n - 1]) return;
    this.t.push(t);
    this.x.push(x);
    this.y.push(y);
    this.mv.push(moving);
    if (this.t.length > 8) {
      this.t.shift();
      this.x.shift();
      this.y.shift();
      this.mv.shift();
    }
  }

  at(rt: number) {
    const n = this.t.length;
    if (!n) return;
    if (rt <= this.t[0]) {
      this.rx = this.x[0];
      this.ry = this.y[0];
      this.rmoving = false;
      return;
    }
    const last = n - 1;
    if (rt >= this.t[last]) {
      this.rx = this.x[last];
      this.ry = this.y[last];
      this.rmoving = false;
      // знімок запізнюється, а сутність рухалась: трохи продовжуємо за швидкістю останнього відрізка (без надлишку при зупинці)
      if (n >= 2 && this.mv[last]) {
        const dt = this.t[last] - this.t[last - 1];
        const ext = Math.min(rt - this.t[last], MAX_EXTRAPOLATE_MS);
        if (dt > 0) {
          this.rx += ((this.x[last] - this.x[last - 1]) / dt) * ext;
          this.ry += ((this.y[last] - this.y[last - 1]) / dt) * ext;
          this.rmoving = true;
        }
      }
      return;
    }
    let i = last - 1;
    while (i > 0 && this.t[i] > rt) i--;
    const k = (rt - this.t[i]) / (this.t[i + 1] - this.t[i]);
    this.rx = this.x[i] + (this.x[i + 1] - this.x[i]) * k;
    this.ry = this.y[i] + (this.y[i + 1] - this.y[i]) * k;
    this.rmoving = Math.abs(this.x[i + 1] - this.x[i]) + Math.abs(this.y[i + 1] - this.y[i]) > 0.5;
  }
}

export type Row = (number | string)[];

export interface WelcomeMsg {
  v: number;
  seed: number;
  world: number;
  tickHz: number;
  you: number;
  chapter: number;
  cap: number;
  speed: number;
  code: string;
  mode?: KingdomMode;
  name?: string;
  /** Главы, за которые этот игрок уже получал рубины (повторно не платим). */
  claimed?: number[];
  players: { i: number; name: string; skin: number; online: boolean }[];
  nodes: [number, number][];
  sites: { id: number; have: Partial<Record<string, number>>; built: boolean; level?: number; stock?: number }[];
  /** [w, s, f, i, kills, boss, a, p, b, deposit, trade, grown]: счётчики для целей глав. */
  stats?: number[];
  /** Жители: [id, kid 0|1, дом, состояние]. */
  residents?: number[][];
  popCap?: number;
  snap: Row[];
  /** [id, x, y, hp, boss] */
  wolves: number[][];
  /** Общий склад: код -> количество (ненулевые). */
  store?: Record<string, number>;
  storeCap?: number;
  /** Уровни инструментов [меч, топор, кирка, рюкзак]. */
  tools?: number[];
}

export interface SnapshotMsg {
  t: number;
  p: Row[];
  w: number[][];
  e?: (string | number)[][];
}

export interface PlayerView {
  slot: number;
  name: string;
  skin: number;
  online: boolean;
  /** Позиція для малювання. */
  x: number;
  y: number;
  /** Своя овечка: останній стан сервера (для плавної поправки). */
  tx: number;
  ty: number;
  /** Сервер вважає, що овечка стоїть (знімок зі `moving=0`). */
  srvStill: boolean;
  /** Чужа: буфер знімків для інтерполяції. */
  track: Track;
  /** Кут (рад) і чи рухається. */
  ang: number;
  moving: boolean;
  carry: string;
  stunned: boolean;
  /** Фаза кроку для покачування. */
  phase: number;
  /** Змах мечем: коли і куди (світовий кут). */
  swingAt: number;
  swingAng: number;
  /** Меч в руке. */
  armed: boolean;
  /** Здоровье в половинках сердец (10 = 5 сердец), 0 - погибла и ждёт возрождения. */
  hp: number;
  /** Когда игрок сам переключил меч (локально, до ответа сервера). */
  armedAt: number;
}

export interface WolfView {
  id: number;
  boss: boolean;
  x: number;
  y: number;
  track: Track;
  hp: number;
  ang: number;
  /** Мигання при ударі (до якого моменту). */
  hurtUntil: number;
  /** Реакция на удар: направление толчка и когда он был (только отрисовка). */
  kx: number;
  ky: number;
  kickAt: number;
}

export interface SiteView {
  have: Partial<Record<ResCode, number>>;
  built: boolean;
  /** Уровень здания 1..3 (у недостроенного 1). */
  level: number;
  /** Накопленная продукция здания, ждёт, пока овечка заберёт. */
  stock: number;
  /** Коли побудовано під час гри (для анімації появи), 0 - було раніше. */
  builtAt: number;
}

/** Короткоживучі ефекти (частинки, плаваючі значки). Кількість обмежена. */
export interface Fx {
  kind: "chip" | "pop" | "ring" | "star" | "fly" | "shot" | "dmg";
  x: number;
  y: number;
  /** Для fly: куди летить (світові координати). */
  x2?: number;
  y2?: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  code?: string;
  /** Для dmg: число над целью. */
  n?: number;
}

export interface ResidentView {
  id: number;
  kid: boolean;
  home: number;
  /** Состояние (0 - дома); зарезервировано под этап 3. */
  st: number;
}

export const MAX_HP = 10;

export type Note = { kind: "died"; slot: number } | { kind: "respawn"; slot: number } | { kind: "built"; site: number } | { kind: "upgraded"; site: number; level: number } | { kind: "territory"; id: number } | { kind: "bossDown" } | { kind: "chapter"; chapter: number } | { kind: "bite"; slot: number } | { kind: "wolfDown" } | { kind: "full" } | { kind: "newResident"; kid: boolean } | { kind: "grownUp" };

const RES_OF_KIND = { tree: "w", rock: "s", bush: "f", ore: "i", apple: "a", pear: "p", berry: "b" } as const;
const CODE_OF: Record<string, ResCode> = { wood: "w", stone: "s", food: "f", iron: "i" };
const MAX_FX = 140;

function normalizeHave(h: Partial<Record<string, number>>): Partial<Record<ResCode, number>> {
  const out: Partial<Record<ResCode, number>> = {};
  for (const [k, v] of Object.entries(h)) {
    const c = CODE_OF[k] ?? (k as ResCode);
    if (typeof v === "number") out[c] = v;
  }
  return out;
}

/** Клієнтський стан світу: карта за seed + зміни від сервера, інтерполяція чужих, передбачення власної овечки. Без DOM - тестується. */
export class KingdomWorld {
  readonly map: GameMap;
  res: number[];
  sites: SiteView[];
  players: PlayerView[] = [];
  wolves = new Map<number, WolfView>();
  fx: Fx[] = [];
  /** Общий склад (код -> количество), вместимость склада и уровни инструментов [меч, топор, кирка, рюкзак]. */
  store: Record<string, number> = {};
  storeCap = 0;
  tools: number[] = [0, 0, 0, 0];
  /** Когда игрок последний раз отдыхал в доме (для таймера кнопки; сервер всё равно проверяет сам). */
  restAt = -1e9;
  /** Вузол -> до якого моменту тремтить (удар). */
  shake = new Map<number, number>();
  you: number;
  chapter: number;
  cap: number;
  code: string;
  mode: KingdomMode;
  name: string;
  claimed: Set<number>;
  speed: number;
  /** Намір руху (світовий кут, сила): його шлемо серверу і за ним передбачаємо. */
  inputAng = 0;
  inputPw = 0;
  /** Лічильник кадрів для чергування. */
  lastNow = 0;
  onNote?: (n: Note) => void;
  /** Счётчики для целей глав: добыто дерева/камня/еды/железа, убито волков, вожак (0/1). */
  stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0 };
  /** Жители королевства (все; показываются первые POP.active, малыши первыми). */
  residents: ResidentView[] = [];
  /** Меняется при любом изменении состава жителей (рендерер пересобирает список показываемых). */
  residentsRev = 0;
  popCapServer = 0;
  /** Серверная шкала времени: смещение (локальное время - tick*100), оценка джиттера и текущая задержка показа. */
  private off: number | null = null;
  private jit = 0;
  private delay = 0;
  private lastT = -1;
  private moveSince = 0;
  /** Зона ходьбы для текущей главы (пересчитывается при смене главы). */
  private walk: Rect[];
  /** Когда территория открылась (для анимации появления): id -> время. */
  territoryAt = new Map<number, number>();

  constructor(w: WelcomeMsg, now: number) {
    this.map = generateMap(w.seed);
    this.res = this.map.nodes.map((n) => nodeMax(n.kind));
    for (const [i, left] of w.nodes) if (i >= 0 && i < this.res.length) this.res[i] = left;
    this.sites = SITES.map(() => ({ have: {}, built: false, level: 1, stock: 0, builtAt: 0 }));
    for (const s of w.sites) {
      if (this.sites[s.id]) this.sites[s.id] = { have: normalizeHave(s.have), built: s.built, level: Math.max(1, s.level ?? 1), stock: s.stock ?? 0, builtAt: 0 };
    }
    if (w.stats) this.setStats(w.stats);
    this.residents = (w.residents ?? []).map((r) => ({ id: r[0], kid: r[1] === 1, home: r[2], st: r[3] ?? 0 }));
    this.popCapServer = w.popCap ?? 0;
    this.you = w.you;
    this.chapter = w.chapter;
    this.cap = w.cap;
    this.store = { ...(w.store ?? {}) };
    this.storeCap = w.storeCap ?? 0;
    if (w.tools) this.tools = [0, 1, 2, 3].map((i) => w.tools![i] ?? 0);
    this.code = w.code;
    this.mode = w.mode ?? "coop";
    this.name = w.name ?? "";
    this.claimed = new Set(w.claimed ?? []);
    this.speed = w.speed || PLAYER_SPEED;
    this.walk = walkRects(this.chapter);
    for (const p of w.players) this.ensurePlayer(p.i, p.name, p.skin, p.online);
    for (const r of w.snap) this.applyPlayerRow(r, null);
    this.applyWolves(w.wolves, null);
    this.lastNow = now;
  }

  private setStats(a: number[]) {
    this.stats = { w: a[0] ?? 0, s: a[1] ?? 0, f: a[2] ?? 0, i: a[3] ?? 0, kills: a[4] ?? 0, boss: a[5] ?? 0, a: a[6] ?? 0, p: a[7] ?? 0, b: a[8] ?? 0, dep: a[9] ?? 0, trade: a[10] ?? 0, grown: a[11] ?? 0 };
  }

  /** Население королевства. */
  get population(): number {
    return this.residents.length;
  }

  /** Вместимость жилья по правилам сервера (из построенных домов и замка). */
  get popCap(): number {
    return popCapOf(SITES.map((d, i) => ({ type: d.type, built: this.sites[i].built, level: this.sites[i].level })));
  }

  /** Сколько малышей среди жителей. */
  get kids(): number {
    let n = 0;
    for (const r of this.residents) if (r.kid) n++;
    return n;
  }

  /** Жители конкретного дома. */
  residentsOf(home: number): ResidentView[] {
    return this.residents.filter((r) => r.home === home);
  }

  /** Сколько жителей живёт в королевстве (по формуле сервера). */
  get villagers(): number {
    return Math.min(POP.active, this.residents.length);
  }

  /** Прогресс цели текущей главы: [есть, нужно]. Для стройки - доставленные ресурсы / вся стоимость (плавная полоска). */
  goalProgress(g: GoalDef): { have: number; need: number; done: boolean } {
    if (g.kind === "build") {
      const def = SITES[g.site];
      const st = this.sites[g.site];
      const costs = siteCost(def, this.solo);
      const need = costs.reduce((n, [, v]) => n + v, 0);
      if (st.built) return { have: need, need, done: true };
      const have = costs.reduce((n, [k, v]) => n + Math.min(v, st.have[k] ?? 0), 0);
      return { have, need, done: false };
    }
    if (g.kind === "gather") {
      const have = this.stats[g.res];
      const need = scaled(g.need, this.solo);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "kills") {
      const need = scaled(g.need, this.solo);
      return { have: Math.min(this.stats.kills, need), need, done: this.stats.kills >= need };
    }
    if (g.kind === "level") {
      const have = this.sites[g.site]?.built ? this.sites[g.site].level : 0;
      return { have: Math.min(have, g.level), need: g.level, done: have >= g.level };
    }
    if (g.kind === "tool") {
      const have = this.tools[g.tool] ?? 0;
      return { have: Math.min(have, g.level), need: g.level, done: have >= g.level };
    }
    if (g.kind === "deposit" || g.kind === "pop" || g.kind === "grown" || g.kind === "trade" || g.kind === "stock") {
      const have = g.kind === "deposit" ? this.stats.dep : g.kind === "pop" ? this.residents.length : g.kind === "grown" ? this.stats.grown : g.kind === "trade" ? this.stats.trade : this.stored;
      const need = scaled(g.need, this.solo);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    return { have: this.stats.boss ? 1 : 0, need: 1, done: !!this.stats.boss };
  }

  get solo(): boolean {
    return this.mode === "solo";
  }

  /** Стоимость постройки с учётом режима (кэшировать не нужно: считается на лету, вызовов мало). */
  costOf(id: number): [ResCode, number][] {
    return siteCost(SITES[id], this.solo);
  }

  /** Вместимость рюкзака по правилам сервера (для подсказок до прихода welcome с новым cap). */
  get capacity(): number {
    return this.cap;
  }

  /** Территория открыта в текущей главе. */
  territoryOpen(id: number): boolean {
    return TERRITORIES[id].chapter <= this.chapter;
  }

  /** Узел виден и доступен (территория открыта, не убран). */
  nodeAlive(i: number): boolean {
    return nodeActive(this.map.nodes[i], this.chapter);
  }

  private ensurePlayer(slot: number, name: string, skin: number, online: boolean): PlayerView {
    let p = this.players[slot];
    if (!p) {
      p = {
        slot, name, skin, online, x: 0, y: 0, tx: 0, ty: 0, srvStill: true, track: new Track(), swingAt: -1e9, swingAng: 0, armed: true, armedAt: -1e9, hp: MAX_HP, ang: 0, moving: false, carry: "", stunned: false, phase: slot * 2,
      };
      this.players[slot] = p;
    }
    p.name = name;
    p.skin = skin;
    p.online = online;
    return p;
  }

  /** Партнер зашёл/вышел (`pj`). */
  applyPartner(m: { i: number; name?: string; skin?: number; online: boolean }) {
    const p = this.players[m.i];
    if (!p) this.ensurePlayer(m.i, m.name ?? "", m.skin ?? 0, m.online);
    else {
      p.online = m.online;
      if (m.name !== undefined) p.name = m.name;
      if (m.skin !== undefined) p.skin = m.skin;
      if (!m.online) p.moving = false;
    }
  }

  get me(): PlayerView | undefined {
    return this.players[this.you];
  }

  /** `st` - серверное время знімка (tick*100) или null для welcome. */
  private applyPlayerRow(r: Row, st: number | null) {
    const slot = r[0] as number;
    const p = this.players[slot];
    if (!p) return;
    const x = r[1] as number;
    const y = r[2] as number;
    p.ang = (((r[3] as number) * Math.PI) / 180) % (Math.PI * 2);
    const moving = r[4] === 1;
    p.online = r[5] === 1;
    p.carry = String(r[6] ?? "");
    p.stunned = r[7] === 1;
    // меч: у своей овечки локальное переключение главнее ответа сервера в течение секунды
    if (slot !== this.you || this.lastNow - p.armedAt > 1000) p.armed = r[8] !== 0;
    p.hp = typeof r[9] === "number" ? r[9] : MAX_HP;
    if (slot === this.you) {
      // своя овечка: сервер лишь поправляет; ang/moving ведёт локальный ввод
      p.tx = x;
      p.ty = y;
      p.srvStill = !moving;
      if (st === null || p.stunned) {
        p.x = x;
        p.y = y;
      } else if (Math.hypot(x - p.x, y - p.y) > SNAP_DIST) {
        p.x = x;
        p.y = y;
      }
      return;
    }
    p.moving = moving;
    if (st === null) {
      p.x = x;
      p.y = y;
      p.track.push(-1e12, x, y, false);
    } else p.track.push(st, x, y, moving);
  }

  private applyWolves(list: number[][], st: number | null) {
    const seen = this.seenIds;
    seen.clear();
    for (const [id, x, y, hp, boss] of list) {
      seen.add(id);
      let w = this.wolves.get(id);
      if (!w) {
        w = { id, boss: boss === 1, x, y, track: new Track(), hp, ang: 0, hurtUntil: 0, kx: 0, ky: 0, kickAt: -1e9 };
        w.track.push(-1e12, x, y, false);
        this.wolves.set(id, w);
      } else {
        const prev = w.track;
        if (st !== null) {
          prev.push(st, x, y, false);
          const dx = x - w.x;
          const dy = y - w.y;
          if (Math.hypot(dx, dy) > 0.5) w.ang = Math.atan2(dy, dx);
        }
        w.hp = hp;
      }
    }
    if (this.wolves.size !== seen.size) for (const id of this.wolves.keys()) if (!seen.has(id)) this.wolves.delete(id);
  }
  private seenIds = new Set<number>();

  /** Знімок сервера. Позиції беремо лише з новіших за вже застосований (дублі/перестановки ігноруємо), події (ідемпотентні) - завжди. */
  applySnapshot(s: SnapshotMsg, now: number) {
    let st: number | null = null;
    if (s.t > this.lastT) {
      this.lastT = s.t;
      st = s.t * TICK_MS;
      const cand = now - st;
      if (this.off === null) {
        this.off = cand;
        this.jit = 0;
      } else if (cand < this.off) this.off = cand;
      else this.off += (cand - this.off) * 0.005;
      this.jit = Math.max(cand - this.off, this.jit * 0.97);
    }
    if (st !== null) for (const r of s.p) this.applyPlayerRow(r, st);
    // события раньше списка волков: `k` должен найти волка, которого в этом же кадре уже нет в списке
    if (s.e) for (const e of s.e) this.applyEvent(e, now);
    if (st !== null) this.applyWolves(s.w, st);
  }

  private nodePos(i: number) {
    return this.map.nodes[i];
  }

  private pushFx(f: Fx) {
    if (this.fx.length >= MAX_FX) this.fx.shift();
    this.fx.push(f);
  }

  private applyEvent(e: (string | number)[], now: number) {
    switch (e[0]) {
      case "h": {
        const [, slot, idx, left] = e as number[];
        const n = this.nodePos(idx);
        if (!n) return;
        this.res[idx] = left;
        this.shake.set(idx, now + 260);
        const code = RES_OF_KIND[n.kind];
        for (let k = 0; k < 3; k++) {
          this.pushFx({ kind: "chip", x: n.x, y: n.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, born: now, life: 500, code });
        }
        const p = this.players[slot];
        if (p) this.pushFx({ kind: "fly", x: n.x, y: n.y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now, life: 320, code });
        break;
      }
      case "n":
        this.res[e[1] as number] = e[2] as number;
        break;
      case "d": {
        const [, slot, id, code] = e as [string, number, number, string];
        const st = this.sites[id];
        const p = this.players[slot];
        if (st) st.have[code as ResCode] = (st.have[code as ResCode] ?? 0) + 1;
        if (p && SITES[id]) this.pushFx({ kind: "fly", x: p.x, y: p.y, x2: SITES[id].x, y2: SITES[id].y, vx: 0, vy: 0, born: now, life: 380, code });
        break;
      }
      case "B": {
        const id = e[1] as number;
        const st = this.sites[id];
        if (st) {
          st.built = true;
          st.level = 1;
          st.have = {};
          st.builtAt = now;
        }
        if (SITES[id]) {
          this.pushFx({ kind: "ring", x: SITES[id].x, y: SITES[id].y, vx: 0, vy: 0, born: now, life: 900 });
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            this.pushFx({ kind: "star", x: SITES[id].x, y: SITES[id].y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, born: now, life: 800 });
          }
        }
        this.onNote?.({ kind: "built", site: id });
        break;
      }
      case "U": {
        const id = e[1] as number;
        const st = this.sites[id];
        if (st) {
          st.level = e[2] as number;
          st.have = {};
          st.builtAt = now;
        }
        if (SITES[id]) {
          this.pushFx({ kind: "ring", x: SITES[id].x, y: SITES[id].y, vx: 0, vy: 0, born: now, life: 800 });
          for (let k = 0; k < 6; k++) this.pushFx({ kind: "star", x: SITES[id].x + (k - 2.5) * 16, y: SITES[id].y, vx: 0, vy: -70, born: now, life: 700 });
        }
        this.onNote?.({ kind: "upgraded", site: id, level: e[2] as number });
        break;
      }
      case "P": {
        const st = this.sites[e[1] as number];
        if (st) st.stock = e[2] as number;
        break;
      }
      case "T": {
        const [, slot, id, code] = e as [string, number, number, string];
        const p = this.players[slot];
        if (p && SITES[id]) this.pushFx({ kind: "fly", x: SITES[id].x, y: SITES[id].y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now, life: 380, code });
        break;
      }
      case "S":
        this.setStats((e as number[]).slice(1));
        break;
      case "t": {
        const [, id, wid] = e as number[];
        const w = this.wolves.get(wid);
        if (w && SITES[id]) this.pushFx({ kind: "shot", x: SITES[id].x, y: SITES[id].y, x2: w.x, y2: w.y, vx: 0, vy: 0, born: now, life: 240 });
        break;
      }
      case "C": {
        const prev = this.chapter;
        this.chapter = e[1] as number;
        this.walk = walkRects(this.chapter);
        for (const t of TERRITORIES) {
          if (t.chapter > prev && t.chapter <= this.chapter) {
            this.territoryAt.set(t.id, now);
            this.onNote?.({ kind: "territory", id: t.id });
          }
        }
        this.onNote?.({ kind: "chapter", chapter: e[1] as number });
        break;
      }
      case "z": {
        const p = this.players[e[1] as number];
        // свой замах уже показан сразу по нажатию
        if (p && !(p.slot === this.you && now - p.swingAt < 350)) {
          p.swingAt = now;
          p.swingAng = e[2] as number;
        }
        break;
      }
      case "a": {
        const w = this.wolves.get(e[2] as number);
        if (w) {
          w.hurtUntil = now + 180;
          if (typeof e[3] === "number") w.hp = e[3];
          // отдача: короткий толчок от бьющего (клиентская реакция, позиции решает сервер)
          const hitter = this.players[e[1] as number];
          if (hitter) {
            const dx = w.x - hitter.x;
            const dy = w.y - hitter.y;
            const d = Math.hypot(dx, dy) || 1;
            w.kx = (dx / d) * 10;
            w.ky = (dy / d) * 10;
            w.kickAt = now;
          }
          this.pushFx({ kind: "star", x: w.x, y: w.y, vx: 0, vy: -50, born: now, life: 420 });
          if (typeof e[4] === "number") this.pushFx({ kind: "dmg", x: w.x, y: w.y, vx: 0, vy: -46, born: now, life: 700, n: e[4] });
        }
        break;
      }
      case "N": {
        const [, id, kid, home] = e as number[];
        if (!this.residents.some((r) => r.id === id)) this.residents.push({ id, kid: kid === 1, home, st: 0 });
        this.residentsRev++;
        const d = SITES[home];
        if (d) this.pushFx({ kind: "star", x: d.x, y: d.y + 40, vx: 0, vy: -60, born: now, life: 700 });
        this.onNote?.({ kind: "newResident", kid: kid === 1 });
        break;
      }
      case "Y": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.kid = false;
          this.residentsRev++;
          const d = SITES[r.home];
          if (d) this.pushFx({ kind: "ring", x: d.x, y: d.y + 40, vx: 0, vy: 0, born: now, life: 700 });
          this.onNote?.({ kind: "grownUp" });
        }
        break;
      }
      case "H": {
        const p = this.players[e[1] as number];
        if (p && e[2] !== undefined) p.hp = e[2] as number;
        break;
      }
      case "G": {
        const n = e[2] as number;
        if (n > 0) this.store[e[1] as string] = n;
        else delete this.store[e[1] as string];
        break;
      }
      case "K": {
        this.tools[e[1] as number] = e[2] as number;
        break;
      }
      case "M": {
        this.cap = e[1] as number;
        break;
      }
      case "k": {
        const w = this.wolves.get(e[1] as number);
        if (w && e[2] === 1) {
          this.pushFx({ kind: "ring", x: w.x, y: w.y, vx: 0, vy: 0, born: now, life: w.boss ? 1200 : 600 });
          this.onNote?.({ kind: w.boss ? "bossDown" : "wolfDown" });
        }
        this.wolves.delete(e[1] as number);
        break;
      }
      case "D": {
        const p = this.players[e[1] as number];
        if (p) {
          p.hp = 0;
          this.pushFx({ kind: "ring", x: p.x, y: p.y, vx: 0, vy: 0, born: now, life: 900 });
        }
        this.onNote?.({ kind: "died", slot: e[1] as number });
        break;
      }
      case "R": {
        const p = this.players[e[1] as number];
        if (p) {
          p.hp = MAX_HP;
          this.pushFx({ kind: "ring", x: p.x, y: p.y, vx: 0, vy: 0, born: now, life: 800 });
        }
        this.onNote?.({ kind: "respawn", slot: e[1] as number });
        break;
      }
      case "b":
        this.onNote?.({ kind: "bite", slot: e[1] as number });
        break;
      default:
        break;
    }
  }

  /** Построенное здание твёрдое, как на сервере (выталкиваем). */
  private collide(p: PlayerView) {
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const R = SOLID_RADIUS[SITES[i].type] ?? 64;
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        p.x = SITES[i].x + (dx / d) * R;
        p.y = SITES[i].y + (dy / d) * R;
      }
    }
  }

  /** Лёгкое экспоненциальное сглаживание к цели (с учётом dt); большой разрыв - сразу. */
  private follow(o: { x: number; y: number }, tx: number, ty: number, dt: number) {
    const dx = tx - o.x;
    const dy = ty - o.y;
    if (dx * dx + dy * dy > 90000) {
      o.x = tx;
      o.y = ty;
      return;
    }
    const k = 1 - Math.exp(-dt / REMOTE_SMOOTH);
    o.x += dx * k;
    o.y += dy * k;
  }

  /** Кадр: передбачення свого руху, інтерполяція решти за серверною шкалою часу, старіння ефектів. Усе за dt, без залежності від частоти кадрів. */
  update(now: number) {
    const dtMs = Math.min(100, Math.max(0, now - this.lastNow));
    const dt = dtMs / 1000;
    this.lastNow = now;
    // затримка показу чужих: тік + джиттер; змінюється плавно, щоб не «тягнути» час
    if (this.off !== null) {
      const target = Math.min(320, Math.max(TICK_MS + 10, TICK_MS + this.jit + 10));
      if (this.delay === 0) this.delay = target;
      else {
        const d = target - this.delay;
        this.delay += Math.max(-0.1 * dtMs, Math.min(0.5 * dtMs, d));
      }
    }
    const rt = this.off === null ? 0 : now - this.off - this.delay;
    for (const p of this.players) {
      if (!p) continue;
      if (p.slot === this.you) {
        if (p.online && !p.stunned && p.hp > 0 && this.inputPw > 0) {
          const nx = p.x + Math.cos(this.inputAng) * this.speed * this.inputPw * dt;
          const ny = p.y + Math.sin(this.inputAng) * this.speed * this.inputPw * dt;
          [p.x, p.y] = moveWithin(this.walk, p.x, p.y, nx, ny);
          p.ang = this.inputAng;
          p.moving = true;
          this.collide(p);
          // сервер уже стоїть, а ми ще йдемо (стіна/будівля на його боці): м'яко підтягуємо, не телепортуємо
          if (p.srvStill && now - this.moveSince > STILL_GRACE_MS) {
            const ex = p.tx - p.x;
            const ey = p.ty - p.y;
            if (Math.hypot(ex, ey) > PULL_DIST) {
              const k = 1 - Math.exp(-dt * 4);
              p.x += ex * k;
              p.y += ey * k;
            }
          }
        } else {
          p.moving = false;
          // зупинились: плавно сходимось із сервером, але лише коли він сам стоїть (інакше його позиція ще «в дорозі»)
          if (p.srvStill) {
            const k = 1 - Math.exp(-dt * 8);
            p.x += (p.tx - p.x) * k;
            p.y += (p.ty - p.y) * k;
          }
        }
      } else if (this.off !== null) {
        p.track.at(rt);
        this.follow(p, p.track.rx, p.track.ry, dt);
        p.moving = p.online && p.track.rmoving;
      }
      if (p.moving) p.phase += dt * 9;
    }
    for (const w of this.wolves.values()) {
      if (this.off === null) break;
      w.track.at(rt);
      const dx = w.track.rx - w.x;
      const dy = w.track.ry - w.y;
      if (dx * dx + dy * dy > 1) w.ang = Math.atan2(dy, dx);
      this.follow(w, w.track.rx, w.track.ry, dt);
    }
    // эффекты и тряска без создания массивов в каждом кадре
    let j = 0;
    for (let i = 0; i < this.fx.length; i++) if (now - this.fx[i].born < this.fx[i].life) this.fx[j++] = this.fx[i];
    this.fx.length = j;
    if (this.shake.size) for (const [i, until] of this.shake) if (now > until) this.shake.delete(i);
  }

  /** Достать/убрать свой меч сразу по нажатию; возвращает новое состояние. */
  toggleArmed(now: number): boolean {
    const p = this.me;
    if (!p) return true;
    p.armed = !p.armed;
    p.armedAt = now;
    return p.armed;
  }

  /** Свой замах мечом сразу по нажатию (без ожидания сервера); false - ещё перезаряжается. */
  swing(now: number): boolean {
    const p = this.me;
    if (!p || !p.armed || !p.online || p.stunned || now - p.swingAt < SWING_COOLDOWN_MS) return false;
    p.swingAt = now;
    p.swingAng = p.ang;
    return true;
  }

  /** Новий намір руху від джойстика/клавіатури. true - змінився суттєво (треба слати). */
  setInput(ang: number, pw: number): boolean {
    let da = Math.abs(ang - this.inputAng);
    if (da > Math.PI) da = Math.PI * 2 - da;
    const changed = Math.abs(pw - this.inputPw) > 0.04 || (pw > 0 && da > 0.04);
    if (changed) {
      if (this.inputPw === 0 && pw > 0) this.moveSince = this.lastNow;
      this.inputAng = ang;
      this.inputPw = pw;
    }
    return changed;
  }

  /** Ближайшее построенное здание, до которого игрок достаёт (для кнопки взаимодействия); -1 если нет. */
  nearSite(): number {
    const p = this.me;
    if (!p || p.hp <= 0) return -1;
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const d = Math.hypot(SITES[i].x - p.x, SITES[i].y - p.y);
      if (d <= reachOf(SITES[i]) + USE_SLACK && d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  /** Сколько каждого ресурса несёт своя овечка (по символам carry). */
  carriedOf(code: string): number {
    const c = this.me?.carry ?? "";
    let n = 0;
    for (let i = 0; i < c.length; i++) if (c[i] === code) n++;
    return n;
  }

  /** Всего на складе. */
  get stored(): number {
    let n = 0;
    for (const k in this.store) n += this.store[k];
    return n;
  }

  /** Сумарна кількість у рюкзаку власної овечки (для HUD). */
  get carried(): number {
    return this.me?.carry.length ?? 0;
  }
}
