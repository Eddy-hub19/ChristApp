import {
  PLAYER_SPEED,
  SITES,
  TERRITORIES,
  generateMap,
  moveWithin,
  nodeActive,
  nodeMax,
  villagersOf,
  walkRects,
  type GameMap,
  type GoalDef,
  type Rect,
  type ResCode,
} from "./kingdomMap";

/** Радиус «твёрдости» построенного здания (зеркало SOLID_RADIUS сервера). */
export const SOLID_RADIUS: Record<string, number> = { house: 64, storage: 72, sawmill: 70, farm: 70, bakery: 64, forge: 64, tower: 40, castle: 96 };

/** Кадр інтерполяції: клієнт малює позицію, що доганяє останній знімок за один інтервал тіка. */
const TICK_MS = 100;
/** Якщо власна овечка розійшлась із сервером більше ніж на стільки - прикріплюємо до сервера. */
const SNAP_DIST = 100;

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
  players: { i: number; name: string; skin: number; online: boolean }[];
  nodes: [number, number][];
  sites: { id: number; have: Partial<Record<string, number>>; built: boolean; level?: number; stock?: number }[];
  /** [w, s, f, i, kills, boss]: счётчики для целей глав. */
  stats?: number[];
  snap: Row[];
  /** [id, x, y, hp, boss] */
  wolves: number[][];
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
  /** Звідки й куди інтерполюємо. */
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t0: number;
  /** Кут (рад) і чи рухається. */
  ang: number;
  moving: boolean;
  carry: string;
  stunned: boolean;
  /** Фаза кроку для покачування. */
  phase: number;
}

export interface WolfView {
  id: number;
  boss: boolean;
  x: number;
  y: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t0: number;
  hp: number;
  ang: number;
  /** Мигання при ударі (до якого моменту). */
  hurtUntil: number;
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
  kind: "chip" | "pop" | "ring" | "star" | "fly" | "shot";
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
}

export type Note = { kind: "built"; site: number } | { kind: "upgraded"; site: number; level: number } | { kind: "territory"; id: number } | { kind: "bossDown" } | { kind: "chapter"; chapter: number } | { kind: "bite"; slot: number } | { kind: "wolfDown" } | { kind: "full" };

const RES_OF_KIND = { tree: "w", rock: "s", bush: "f", ore: "i" } as const;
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
  /** Вузол -> до якого моменту тремтить (удар). */
  shake = new Map<number, number>();
  you: number;
  chapter: number;
  cap: number;
  code: string;
  speed: number;
  /** Намір руху (світовий кут, сила): його шлемо серверу і за ним передбачаємо. */
  inputAng = 0;
  inputPw = 0;
  /** Лічильник кадрів для чергування. */
  lastNow = 0;
  onNote?: (n: Note) => void;
  /** Счётчики для целей глав: добыто дерева/камня/еды/железа, убито волков, вожак (0/1). */
  stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0 };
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
    this.you = w.you;
    this.chapter = w.chapter;
    this.cap = w.cap;
    this.code = w.code;
    this.speed = w.speed || PLAYER_SPEED;
    this.walk = walkRects(this.chapter);
    for (const p of w.players) this.ensurePlayer(p.i, p.name, p.skin, p.online);
    for (const r of w.snap) this.applyPlayerRow(r, now, true);
    this.applyWolves(w.wolves, now);
    this.lastNow = now;
  }

  private setStats(a: number[]) {
    this.stats = { w: a[0] ?? 0, s: a[1] ?? 0, f: a[2] ?? 0, i: a[3] ?? 0, kills: a[4] ?? 0, boss: a[5] ?? 0 };
  }

  /** Сколько жителей живёт в королевстве (по формуле сервера). */
  get villagers(): number {
    return villagersOf(SITES.map((d, i) => ({ type: d.type, built: this.sites[i].built, level: this.sites[i].level })));
  }

  /** Прогресс цели текущей главы: [есть, нужно]. Для стройки - доставленные ресурсы / вся стоимость (плавная полоска). */
  goalProgress(g: GoalDef): { have: number; need: number; done: boolean } {
    if (g.kind === "build") {
      const def = SITES[g.site];
      const st = this.sites[g.site];
      const costs = Object.entries(def.cost) as [ResCode, number][];
      const need = costs.reduce((n, [, v]) => n + v, 0);
      if (st.built) return { have: need, need, done: true };
      const have = costs.reduce((n, [k, v]) => n + Math.min(v, st.have[k] ?? 0), 0);
      return { have, need, done: false };
    }
    if (g.kind === "gather") {
      const have = this.stats[g.res];
      return { have: Math.min(have, g.need), need: g.need, done: have >= g.need };
    }
    if (g.kind === "kills") return { have: Math.min(this.stats.kills, g.need), need: g.need, done: this.stats.kills >= g.need };
    return { have: this.stats.boss ? 1 : 0, need: 1, done: !!this.stats.boss };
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
        slot, name, skin, online, x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t0: 0, ang: 0, moving: false, carry: "", stunned: false, phase: slot * 2,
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

  private applyPlayerRow(r: Row, now: number, first = false) {
    const slot = r[0] as number;
    const p = this.players[slot];
    if (!p) return;
    const x = r[1] as number;
    const y = r[2] as number;
    p.ang = (((r[3] as number) * Math.PI) / 180) % (Math.PI * 2);
    p.moving = r[4] === 1;
    p.online = r[5] === 1;
    p.carry = String(r[6] ?? "");
    p.stunned = r[7] === 1;
    if (slot === this.you) {
      // своя овечка: передбачення; сервер лише поправляє
      const err = Math.hypot(x - p.x, y - p.y);
      if (first || p.stunned || err > SNAP_DIST) {
        p.x = p.fx = p.tx = x;
        p.y = p.fy = p.ty = y;
      } else if (this.inputPw === 0) {
        p.tx = x;
        p.ty = y;
      }
      return;
    }
    if (first) {
      p.x = p.fx = p.tx = x;
      p.y = p.fy = p.ty = y;
    } else {
      p.fx = p.x;
      p.fy = p.y;
      p.tx = x;
      p.ty = y;
    }
    p.t0 = now;
  }

  private applyWolves(list: number[][], now: number) {
    const seen = new Set<number>();
    for (const [id, x, y, hp, boss] of list) {
      seen.add(id);
      let w = this.wolves.get(id);
      if (!w) {
        w = { id, boss: boss === 1, x, y, fx: x, fy: y, tx: x, ty: y, t0: now, hp, ang: 0, hurtUntil: 0 };
        this.wolves.set(id, w);
      } else {
        w.fx = w.x;
        w.fy = w.y;
        w.tx = x;
        w.ty = y;
        w.t0 = now;
        w.hp = hp;
      }
      const dx = w.tx - w.fx;
      const dy = w.ty - w.fy;
      if (Math.hypot(dx, dy) > 0.5) w.ang = Math.atan2(dy, dx);
    }
    for (const id of [...this.wolves.keys()]) if (!seen.has(id)) this.wolves.delete(id);
  }

  applySnapshot(s: SnapshotMsg, now: number) {
    for (const r of s.p) this.applyPlayerRow(r, now);
    // события раньше списка волков: `k` должен найти волка, которого в этом же кадре уже нет в списке
    if (s.e) for (const e of s.e) this.applyEvent(e, now);
    this.applyWolves(s.w, now);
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
      case "a": {
        const w = this.wolves.get(e[2] as number);
        if (w) {
          w.hurtUntil = now + 180;
          this.pushFx({ kind: "star", x: w.x, y: w.y, vx: 0, vy: -50, born: now, life: 420 });
        }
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

  /** Кадр: передбачення свого руху, інтерполяція решти, старіння ефектів. */
  update(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    for (const p of this.players) {
      if (!p) continue;
      if (p.slot === this.you) {
        if (p.online && !p.stunned && this.inputPw > 0) {
          const nx = p.x + Math.cos(this.inputAng) * this.speed * this.inputPw * dt;
          const ny = p.y + Math.sin(this.inputAng) * this.speed * this.inputPw * dt;
          [p.x, p.y] = moveWithin(this.walk, p.x, p.y, nx, ny);
          p.ang = this.inputAng;
          p.moving = true;
          this.collide(p);
        } else {
          p.moving = false;
          // зупинились: плавно сходимось із сервером
          p.x += (p.tx - p.x) * Math.min(1, dt * 8);
          p.y += (p.ty - p.y) * Math.min(1, dt * 8);
        }
      } else {
        const k = Math.min(1.15, (now - p.t0) / TICK_MS);
        p.x = p.fx + (p.tx - p.fx) * k;
        p.y = p.fy + (p.ty - p.fy) * k;
      }
      if (p.moving) p.phase += dt * 9;
    }
    for (const w of this.wolves.values()) {
      const k = Math.min(1.15, (now - w.t0) / TICK_MS);
      w.x = w.fx + (w.tx - w.fx) * k;
      w.y = w.fy + (w.ty - w.fy) * k;
    }
    this.fx = this.fx.filter((f) => now - f.born < f.life);
    for (const [i, until] of this.shake) if (now > until) this.shake.delete(i);
  }

  /** Новий намір руху від джойстика/клавіатури. true - змінився суттєво (треба слати). */
  setInput(ang: number, pw: number): boolean {
    let da = Math.abs(ang - this.inputAng);
    if (da > Math.PI) da = Math.PI * 2 - da;
    const changed = Math.abs(pw - this.inputPw) > 0.04 || (pw > 0 && da > 0.04);
    if (changed) {
      this.inputAng = ang;
      this.inputPw = pw;
    }
    return changed;
  }

  /** Сумарна кількість у рюкзаку власної овечки (для HUD). */
  get carried(): number {
    return this.me?.carry.length ?? 0;
  }
}
