import { SHIP, shipDeckLocal, moveWithin } from "./kingdomMap";

/** Швартовка: центр корабля у причала и курс (зеркало сервера). */
export const BERTH: { x: number; y: number; h: number } = { x: SHIP.berth.cx, y: SHIP.berth.y0 + SHIP.len / 2, h: Math.PI / 2 };

const TAU = Math.PI * 2;
/** Разность углов в (-π, π]. */
export function angDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d <= -Math.PI) d += TAU;
  return d;
}

/** Строка хода с сервера: [x, y, курс*1000, скорость*10, ω*1000, якорь%, паруса%, флаги, рулевой+1, трап%]. */
export const NAV_FLAGS = { moored: 1, docking: 2, anchorWant: 4, sailWant: 8, gwWant: 16, gwDown: 32 } as const;
/** Старшие биты флагов: этап автопилота (3 бита со сдвигом 6: 1 подход, 2 швартовы тянут к причалу, 3 отход) и малый ход (2 бита со сдвигом 9: 0 стоп, 1 вперёд, 2 назад). */

/** Состояние корабля на воде в один момент (для показа). */
export interface NavNow {
  x: number;
  y: number;
  h: number;
  /** Скорость, ед/с. */
  v: number;
  /** Угловая скорость, рад/с. */
  w: number;
  /** Якорь, паруса, трап: 0..1 (1 - спущен, поставлены, опущен). */
  aK: number;
  sK: number;
  gK: number;
}

/** Состояние корабля, меняющееся редко (из `ex`): флаги и рулевой. */
export interface NavState {
  moored: boolean;
  docking: boolean;
  anchorWant: boolean;
  sailWant: boolean;
  gwWant: boolean;
  gwDown: boolean;
  /** Слот рулевого или -1. */
  helm: number;
  /** Этап автопилота (0 нет, 1 подход, 2 швартовы, 3 отход) и малый ход (-1, 0, 1). */
  phase: number;
  thrust: number;
}

export function emptyNavState(): NavState {
  return { moored: true, docking: false, anchorWant: false, sailWant: true, gwWant: true, gwDown: true, helm: -1, phase: 0, thrust: 0 };
}

/** Корабль стоит у причала (игроки в мире, а не на палубе): как `atBerth` сервера. */
export const atBerth = (s: NavState) => s.moored && !s.docking;

export function applyNavFlags(s: NavState, flags: number, helm: number) {
  s.moored = (flags & NAV_FLAGS.moored) !== 0;
  s.docking = (flags & NAV_FLAGS.docking) !== 0;
  s.anchorWant = (flags & NAV_FLAGS.anchorWant) !== 0;
  s.sailWant = (flags & NAV_FLAGS.sailWant) !== 0;
  s.gwWant = (flags & NAV_FLAGS.gwWant) !== 0;
  s.gwDown = (flags & NAV_FLAGS.gwDown) !== 0;
  s.helm = helm - 1;
  s.phase = (flags >> 6) & 7;
  const th = (flags >> 9) & 3;
  s.thrust = th === 1 ? 1 : th === 2 ? -1 : 0;
}

/** Короткий буфер отсчётов хода на серверной шкале времени: поза в любой момент - линейно между соседними (курс без разрыва через ±π). */
export class NavTrack {
  private t: number[] = [];
  private d: number[][] = [];
  /** Результат `at`. */
  readonly r: NavNow = { x: BERTH.x, y: BERTH.y, h: BERTH.h, v: 0, w: 0, aK: 0, sK: 1, gK: 1 };
  private lastH = BERTH.h;

  get size() {
    return this.t.length;
  }

  /** Строка из `sn` или `ex.sh`; `t` - серверное время отсчёта (мс). */
  push(t: number, row: readonly number[], o = 0) {
    const n = this.t.length;
    if (n && t <= this.t[n - 1]) return;
    const h = this.lastH + angDiff((row[o + 2] ?? 0) / 1000, this.lastH);
    this.lastH = h;
    const rec = [row[o] ?? 0, row[o + 1] ?? 0, h, (row[o + 3] ?? 0) / 10, (row[o + 4] ?? 0) / 1000, (row[o + 5] ?? 0) / 100, (row[o + 6] ?? 0) / 100, (row[o + 9] ?? 100) / 100];
    this.t.push(t);
    this.d.push(rec);
    if (this.t.length > 10) {
      this.t.shift();
      this.d.shift();
    }
  }

  /** Сбросить историю и поставить единственный отсчёт (приветствие, перезапуск). */
  reset(row: readonly number[], o = 0) {
    this.t.length = 0;
    this.d.length = 0;
    this.lastH = (row[o + 2] ?? 0) / 1000;
    this.push(-1e12, row, o);
  }

  at(rt: number): NavNow {
    const n = this.t.length;
    const r = this.r;
    if (!n) return r;
    let a = this.d[0];
    let b = a;
    let k = 0;
    if (rt >= this.t[n - 1]) {
      a = b = this.d[n - 1];
    } else if (rt > this.t[0]) {
      let i = n - 2;
      while (i > 0 && this.t[i] > rt) i--;
      a = this.d[i];
      b = this.d[i + 1];
      k = (rt - this.t[i]) / (this.t[i + 1] - this.t[i]);
    }
    r.x = a[0] + (b[0] - a[0]) * k;
    r.y = a[1] + (b[1] - a[1]) * k;
    r.h = a[2] + (b[2] - a[2]) * k;
    r.v = a[3] + (b[3] - a[3]) * k;
    r.w = a[4] + (b[4] - a[4]) * k;
    r.aK = a[5] + (b[5] - a[5]) * k;
    r.sK = a[6] + (b[6] - a[6]) * k;
    r.gK = a[7] + (b[7] - a[7]) * k;
    return r;
  }
}

/** Шаг ходьбы по палубе идущего корабля (как на сервере): ввод в мировом угле -> смещение в координатах корабля. */
export function deckStep(lv: number, lu: number, h: number, ang: number, sp: number): [number, number] {
  const rel = angDiff(ang, h);
  return moveWithin(shipDeckLocal(), lv, lu, lv - Math.sin(rel) * sp, lu + Math.cos(rel) * sp);
}
