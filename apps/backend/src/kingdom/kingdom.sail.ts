/**
 * Ход корабля (глава 10, P4): положение и курс, разгон и торможение, повороты, якорь, паруса, швартовка и трап.
 * Не знает про комнату: проходимость воды, пустоту трапа и уведомления берёт через `NavHost`, поэтому проверяется без сети и таймеров.
 * Положение - центр корпуса; курс `h` - угол носа в мире (π/2 - носом на юг, как у корабля на причале).
 */
import { SHIP } from './kingdom.block2';

export type NavResult = 'ok' | 'bad' | 'busy' | 'anchor' | 'far' | 'speed' | 'angle' | 'ramp' | 'locked' | 'blocked';

export interface NavHost {
  /** Точка воды свободна для корпуса (вода, не причал и не берег). */
  clear(x: number, y: number): boolean;
  /** На трапе никого нет (его можно поднять и от причала можно отойти). */
  rampEmpty(): boolean;
  /** Изменилось то, что клиентам нужно знать сразу (дискретные состояния). */
  touch(): void;
  /** Корпус ударился: скорость погашена. */
  bump(): void;
}

export interface PersistedNav {
  x?: number;
  y?: number;
  h?: number;
  /** Якорь опущен. */
  a?: number;
  /** Паруса поставлены. */
  s?: number;
  /** У причала. */
  m?: number;
  /** Трап опущен. */
  g?: number;
}

const N = SHIP.nav;
const TAU = Math.PI * 2;
export const BERTH_X = SHIP.berth.cx;
export const BERTH_Y = SHIP.berth.y0 + SHIP.len / 2;
export const BERTH_H = Math.PI / 2;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const sm = (t: number) => t * t * (3 - 2 * t);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v: number, t: number, step: number) => v + clamp(t - v, -step, step);

/** Контрольные точки корпуса по ватерлинии (в системе корабля: поперёк, вдоль от центра) для проверки столкновений. */
export const HULL_POINTS: readonly [number, number][] = (() => {
  const out: [number, number][] = [];
  const D = SHIP.deck;
  for (let i = 1; i + 1 < D.half.length; i += 1) {
    const w = D.half[i];
    if (w <= 0) continue;
    const u = i * D.step - SHIP.len / 2;
    out.push([w + 22, u], [-(w + 22), u]);
  }
  out.push([0, -SHIP.len / 2 + 4], [0, SHIP.len / 2 - 4], [12, SHIP.len / 2 - 22], [-12, SHIP.len / 2 - 22]);
  return out;
})();


/** Этапы автопилота: 0 нет, 1 подход к причалу, 2 швартовы тянут корабль к настилу, 3 отдача концов и отход. */
export type DockPhase = 0 | 1 | 2 | 3;

/** Рассчитанная траектория автопилота: точки (x, y, курс без разрывов), накопленная длина, знак движения (-1 кормой вперёд). */
export interface DockPlan {
  x: number[];
  y: number[];
  h: number[];
  s: number[];
  len: number;
  /** 1 - ход вперёд по курсу, -1 - кормой вперёд (подход с малым ходом). */
  sgn: 1 | -1;
  /** Наибольшая допустимая скорость по длине пути из-за кривизны, ед./с (по точкам). */
  cap: number[];
  /** Знак движения по точкам: меняется на остановке (сначала гасим ход вперёд, потом идём кормой). */
  sg: number[];
  /** Длина пути до обязательной остановки или -1. */
  stop: number;
}

const HERMITE_STEP = 12;

function hermite(p0: [number, number], t0: [number, number], p1: [number, number], t1: [number, number], u: number): [number, number] {
  const u2 = u * u;
  const u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1;
  const b = u3 - 2 * u2 + u;
  const c = -2 * u3 + 3 * u2;
  const d = u3 - u2;
  return [a * p0[0] + b * t0[0] + c * p1[0] + d * t1[0], a * p0[1] + b * t0[1] + c * p1[1] + d * t1[1]];
}

/** Из ломаной точек (x, y, курс) делает план: длина по дуге, курс без скачков через ±π, ограничение скорости по повороту. */
function buildPlan(pts: [number, number, number][], sgn: 1 | -1, sgAt?: (i: number) => number, stopIdx = -1): DockPlan {
  const x: number[] = [];
  const y: number[] = [];
  const h: number[] = [];
  const s: number[] = [];
  let acc = 0;
  let ha = pts[0][2];
  pts.forEach(([px, py, ph], i) => {
    if (i) {
      acc += Math.hypot(px - x[i - 1], py - y[i - 1]);
      ha += angDiff(ph, ha);
    }
    x.push(px);
    y.push(py);
    h.push(ha);
    s.push(acc);
  });
  const cap = s.map((_, i) => {
    const a = Math.max(0, i - 1);
    const b = Math.min(s.length - 1, i + 1);
    const ds = s[b] - s[a];
    if (ds < 1e-6) return N.apprV;
    const kappa = Math.abs(h[b] - h[a]) / ds;
    return kappa < 1e-6 ? N.apprV : clamp(N.apprTurn / kappa, N.apprMin, N.apprV);
  });
  const sg = s.map((_, i) => (sgAt ? sgAt(i) : sgn));
  return { x, y, h, s, len: acc, sgn, cap, sg, stop: stopIdx >= 0 ? s[stopIdx] : -1 };
}

/** Строка в ломаную: положение и курс на длине `at`. */
function planAt(pl: DockPlan, at: number, i0: number): { i: number; x: number; y: number; h: number } {
  let i = Math.max(0, Math.min(pl.s.length - 2, i0));
  while (i < pl.s.length - 2 && pl.s[i + 1] < at) i += 1;
  const seg = pl.s[i + 1] - pl.s[i];
  const k = seg < 1e-6 ? 1 : clamp((at - pl.s[i]) / seg, 0, 1);
  return { i, x: pl.x[i] + (pl.x[i + 1] - pl.x[i]) * k, y: pl.y[i] + (pl.y[i + 1] - pl.y[i]) * k, h: pl.h[i] + (pl.h[i + 1] - pl.h[i]) * k };
}

export class ShipNav {
  x: number = BERTH_X;
  y: number = BERTH_Y;
  h: number = BERTH_H;
  /** Скорость вперёд, ед./с; угловая скорость, рад/с. */
  v = 0;
  w = 0;
  /** Якорь: 0 поднят, 1 лежит на дне; цель; паруса: 0 убраны, 1 поставлены; цель. */
  anchorK = 0;
  anchorWant = false;
  sailK = 1;
  sailWant = true;
  /** У причала: швартовые закреплены. Идёт ли подход (скользит к причалу). */
  moored = true;
  docking = false;
  /** Автопилот: `dockDir` 1 - швартовка, -1 - отход от причала; `phase` для клиента (канаты, звуки). */
  phase: DockPhase = 0;
  private dockDir: 1 | -1 = 1;
  private plan: DockPlan | null = null;
  private planS = 0;
  private planI = 0;
  private planV = 0;
  private stall = 0;
  /** Отшвартовка ждёт: трап поднимается (пока `departT` не вышло) - корабль ещё у причала. */
  departing = false;
  private departT = 0;
  /** Малый ход на вёслах: -1 назад, 0 стоп, 1 вперёд. */
  thrust = 0;
  /** Трап: 0 поднят, 1 опущен; цель. */
  gwK = 1;
  gwWant = true;
  /** Слот рулевого (-1 - штурвал свободен); руль -1..1. */
  helm = -1;
  rudder = 0;
  /** Корпус упёрся в берег (ход вперёд заблокирован): пока не тронется с места, руль работает и без скорости. */
  aground = false;
  /** Менялось ли положение с прошлой отправки в снимке. */
  moving = false;

  constructor(private readonly host: NavHost) {}

  static restore(host: NavHost, s?: PersistedNav): ShipNav {
    const n = new ShipNav(host);
    if (!s || typeof s !== 'object') return n;
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    n.moored = s.m !== 0;
    n.anchorWant = !!s.a && !n.moored;
    n.anchorK = n.anchorWant ? 1 : 0;
    n.sailWant = !!s.s;
    n.sailK = n.sailWant ? 1 : 0;
    n.gwWant = n.moored && !!s.g;
    n.gwK = n.gwWant ? 1 : 0;
    if (n.moored) {
      n.x = BERTH_X;
      n.y = BERTH_Y;
      n.h = BERTH_H;
    } else {
      n.x = clamp(num(s.x, BERTH_X), -1e5, 1e5);
      n.y = clamp(num(s.y, BERTH_Y), -1e5, 1e5);
      n.h = wrap(num(s.h, BERTH_H));
      // запись из старого сохранения могла оказаться в стене: тогда корабль возвращается к причалу
      if (!host.clear(n.x, n.y)) {
        n.moored = true;
        n.x = BERTH_X;
        n.y = BERTH_Y;
        n.h = BERTH_H;
        n.anchorWant = false;
        n.anchorK = 0;
      }
    }
    return n;
  }

  serialize(): PersistedNav {
    return { x: Math.round(this.x), y: Math.round(this.y), h: Math.round(this.h * 1000) / 1000, a: this.anchorWant ? 1 : 0, s: this.sailWant ? 1 : 0, m: this.moored ? 1 : 0, g: this.gwWant ? 1 : 0 };
  }

  /** Строка состояния для клиента (целые числа). Положение и курс идут в снимках, остальное - в состоянии комнаты. */
  row(): number[] {
    const flags = (this.moored ? 1 : 0) | (this.docking ? 2 : 0) | (this.anchorWant ? 4 : 0) | (this.sailWant ? 8 : 0) | (this.gwWant ? 16 : 0) | (this.gwK >= 0.999 ? 32 : 0) | (this.phase << 6) | ((this.thrust > 0 ? 1 : this.thrust < 0 ? 2 : 0) << 9);
    return [Math.round(this.x), Math.round(this.y), Math.round(this.h * 1000), Math.round(this.v * 10), Math.round(this.w * 1000), Math.round(this.anchorK * 100), Math.round(this.sailK * 100), flags, this.helm + 1, Math.round(this.gwK * 100)];
  }

  /** Живое состояние: рисуется и считается заново каждый тик, пока что-то движется или перелистывается. */
  active(): boolean {
    return this.moving || this.docking || this.departing || this.anchorK !== (this.anchorWant ? 1 : 0) || this.sailK !== (this.sailWant ? 1 : 0) || this.gwK !== (this.gwWant ? 1 : 0);
  }

  /** Трап опущен целиком: по нему можно ходить. */
  rampOpen(): boolean {
    return this.moored && this.gwWant && this.gwK >= 0.999;
  }

  /** Под кораблём на причале: идёт ли обмен с палубой (палуба у причала проходима). */
  atBerth(): boolean {
    return this.moored && !this.docking;
  }

  hullClear(x: number, y: number, h: number): boolean {
    const ch = Math.cos(h);
    const sh = Math.sin(h);
    for (const [v, u] of HULL_POINTS) {
      if (!this.host.clear(x + v * sh + u * ch, y - v * ch + u * sh)) return false;
    }
    return true;
  }

  // ───── команды ─────

  /** Якорь: поднять или опустить. У причала якорь не опускают. */
  setAnchor(down: boolean): NavResult {
    if (this.moored || this.docking) return 'bad';
    if (this.anchorWant === down) return 'ok';
    this.anchorWant = down;
    this.host.touch();
    return 'ok';
  }

  /** Паруса: поставить или убрать (у причала можно ставить: ходу нет, пока корабль привязан). */
  setSail(up: boolean): NavResult {
    if (this.docking) return 'busy';
    if (this.sailWant === up) return 'ok';
    this.sailWant = up;
    this.host.touch();
    return 'ok';
  }

  /** Трап: опустить можно только у причала после полной остановки; поднять - когда на нём никого. */
  setGangway(down: boolean): NavResult {
    if (!this.moored || this.docking) return 'bad';
    if (this.gwWant === down) return 'ok';
    if (!down && !this.host.rampEmpty()) return 'ramp';
    this.gwWant = down;
    this.host.touch();
    return 'ok';
  }

  /**
   * Причалить: автопилот сам убирает паруса, гасит ход и ведёт корабль по рассчитанной безопасной траектории к месту у причала.
   * Подход возможен издалека и под любым курсом, если траектория не задевает берег и причал. Корабль не телепортируется:
   * он плавно идёт, разворачивается, а последние метры его подтягивают швартовами.
   */
  dock(): NavResult {
    if (this.moored || this.docking) return 'bad';
    if (this.anchorWant || this.anchorK > 0.02) return 'anchor';
    if (Math.hypot(this.x - BERTH_X, this.y - BERTH_Y) > N.dockReach) return 'far';
    const plan = this.planDock();
    if (!plan) return 'blocked';
    this.beginRun(plan, 1);
    return 'ok';
  }

  /** Отменить швартовку или отход: автопилот отпускает корабль там, где он сейчас, штурвал свободен. */
  cancelDock(): NavResult {
    if (this.departing) {
      // трап ещё поднимается: просто опустить его обратно
      this.departing = false;
      this.phase = 0;
      this.gwWant = true;
      this.host.touch();
      return 'ok';
    }
    if (!this.docking) return 'bad';
    this.docking = false;
    this.moored = false;
    this.phase = 0;
    this.plan = null;
    this.sailWant = false;
    this.thrust = 0;
    // ход по инерции гасится малым ходом: корабль не замирает и не уходит из рук
    this.v = clamp(this.v, -N.manBack, N.vMax);
    this.host.touch();
    return 'ok';
  }

  /** Малый ход на вёслах: только с убранными парусами и поднятым якорем. */
  setThrust(t: number): NavResult {
    const v = t > 0 ? 1 : t < 0 ? -1 : 0;
    if (v !== 0 && (this.moored || this.docking || this.departing || this.anchorWant || this.anchorK > 0.02 || this.sailWant || this.sailK > 0.02)) return 'bad';
    if (this.thrust === v) return 'ok';
    this.thrust = v;
    this.host.touch();
    return 'ok';
  }

  /** Малый ход возможен: паруса убраны, якорь поднят, корабль на воде сам по себе. */
  maneuvering(): boolean {
    return !this.moored && !this.docking && !this.departing && !this.anchorWant && this.anchorK <= 0.02 && !this.sailWant && this.sailK <= 0.02;
  }

  private beginRun(plan: DockPlan, dir: 1 | -1) {
    this.plan = plan;
    this.dockDir = dir;
    this.planS = 0;
    this.planI = 0;
    this.planV = dir > 0 ? Math.abs(this.v) : 0;
    this.docking = true;
    this.moored = false;
    this.departing = false;
    this.aground = false;
    this.thrust = 0;
    this.phase = dir > 0 ? 1 : 3;
    this.sailWant = false;
    this.rudder = 0;
    this.host.touch();
  }

  /**
   * Траектория к причалу из текущего положения: кривая Эрмита к точке в `stageOff` от настила (ось вдоль причала), затем прямая
   * к месту швартовки. Перебираются разные подходы (вперёд или кормой, разные точки выхода и изгибы); выбирается самый короткий, корпус
   * которого на всём пути (с учётом поворота) не задевает берег и причал, кривизна допустима, а тормозного пути хватает.
   */
  private planDock(): DockPlan | null {
    let best: DockPlan | null = null;
    // чистота пути проверяется часто (каждые ~1,5 ед. с интерполяцией курса): между расчётными точками корпус не должен задеть берег
    const clearAlong = (pl: DockPlan) => {
      for (let sAt = 0, i = 0; sAt <= pl.len + 0.01; sAt += 1.5) {
        const q = planAt(pl, Math.min(sAt, pl.len), i);
        i = q.i;
        if (!this.hullClear(q.x, q.y, q.h)) return false;
      }
      return this.hullClear(pl.x[pl.x.length - 1], pl.y[pl.y.length - 1], pl.h[pl.h.length - 1]);
    };
    let good = false;
    const consider = (pl: DockPlan) => {
      if (good || (best && pl.len >= best.len)) return;
      if (pl.cap.some((c, i) => c < N.apprMin + 0.01 && i > 0 && i < pl.cap.length - 1 && pl.sg[i] === pl.sg[i - 1])) return;
      if (clearAlong(pl)) {
        best = pl;
        // путь почти по прямой (не длиннее 1,25 расстояния до причала + остановка): лучшего искать не нужно
        if (pl.len <= (Math.hypot(BERTH_X - this.x, BERTH_Y - this.y) + stopD) * 1.25) good = true;
      }
    };
    // начальная поза поиска: если идём быстро, сначала гасим ход прямо по курсу (корпус при этом проверяется), дальше от точки остановки
    const stopD = this.v > 3 ? (this.v * this.v) / (2 * N.apprBrake) + 6 : 0;
    const pre: [number, number, number][] = [];
    let sx = this.x;
    let sy = this.y;
    if (stopD > 0) {
      const n = Math.max(2, Math.ceil(stopD / HERMITE_STEP));
      for (let i = 0; i <= n; i += 1) pre.push([this.x + Math.cos(this.h) * (stopD * i) / n, this.y + Math.sin(this.h) * (stopD * i) / n, this.h]);
      sx = pre[pre.length - 1][0];
      sy = pre[pre.length - 1][1];
    }
    const p0: [number, number] = [sx, sy];
    const preLen = pre.length;
    const join = (pts: [number, number, number][], sgn: 1 | -1): DockPlan => {
      if (!preLen) return buildPlan(pts, sgn);
      const all = [...pre, ...pts.slice(1)];
      return buildPlan(all, sgn, (i) => (i < preLen ? 1 : sgn), preLen - 1);
    };
    // 1) прямая к причалу с плавным поворотом: обычно хватает рядом с причалом
    const dB = Math.hypot(BERTH_X - p0[0], BERTH_Y - p0[1]);
    if (dB < 260 && !preLen) {
      const n = Math.max(6, Math.ceil(dB / HERMITE_STEP));
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= n; i += 1) {
        const u = i / n;
        pts.push([p0[0] + (BERTH_X - p0[0]) * u, p0[1] + (BERTH_Y - p0[1]) * u, this.h + angDiff(BERTH_H, this.h) * sm(clamp(u / 0.85, 0, 1))]);
      }
      consider(join(pts, 1));
    }
    // 2) подход через точку выхода вдоль причала
    for (const d of [N.stageOff, N.stageOff + 60, N.stageOff + 120]) {
      for (const dy of [0, -50, 50, -100, 100]) {
        if (good) return best;
        const w: [number, number] = [BERTH_X - d, BERTH_Y + dy];
        const dist = Math.hypot(w[0] - p0[0], w[1] - p0[1]);
        if (dist < 24) continue;
        // после остановки можно идти и вперёд, и кормой; на ходу без остановки только вперёд
        for (const sgn of [1 as const, -1 as const]) {
          if (sgn < 0 && this.v > 3 && !preLen) continue;
          for (const k0 of [0.7, 1.1, 1.7]) {
            for (const k1 of [0.5, 1.0]) {
              const t0: [number, number] = [sgn * Math.cos(this.h) * dist * k0, sgn * Math.sin(this.h) * dist * k0];
              const t1: [number, number] = [0, dist * k1];
              const n = Math.max(8, Math.ceil((dist * 1.3) / HERMITE_STEP));
              const pts: [number, number, number][] = [];
              let prev: [number, number] = p0;
              for (let i = 0; i <= n; i += 1) {
                const q = hermite(p0, t0, w, t1, i / n);
                let hd: number;
                if (sgn > 0) hd = i === 0 ? this.h : Math.atan2(q[1] - prev[1], q[0] - prev[0]);
                else hd = this.h + angDiff(BERTH_H, this.h) * sm(i / n);
                pts.push([q[0], q[1], hd]);
                prev = q;
              }
              // последние метры: прямо к месту швартовки, курс вдоль причала
              const lat = Math.max(2, Math.ceil(Math.hypot(BERTH_X - w[0], BERTH_Y - w[1]) / HERMITE_STEP));
              for (let i = 1; i <= lat; i += 1) {
                const u = i / lat;
                pts.push([w[0] + (BERTH_X - w[0]) * u, w[1] + (BERTH_Y - w[1]) * u, BERTH_H]);
              }
              consider(join(pts, sgn));
            }
          }
        }
      }
    }
    return best;
  }

  /** Траектория отхода: от места швартовки боком в сторону моря, на `stageOff` от настила. */
  private planUndock(): DockPlan | null {
    for (const d of [N.stageOff, N.stageOff + 60, N.stageOff + 120]) {
      const n = Math.max(4, Math.ceil(d / HERMITE_STEP));
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= n; i += 1) pts.push([BERTH_X - (d * i) / n, BERTH_Y, BERTH_H]);
      const pl = buildPlan(pts, 1);
      if (pl.x.every((px, i) => this.hullClear(px, pl.y[i], pl.h[i]))) return pl;
    }
    return null;
  }

  /**
   * Отчалить: трап убирается (если на нём никого нет), отдаются швартовы, корабль боком плавно отходит от причала на безопасное
   * расстояние, и штурвал снова слушается. Пока на трапе стоит игрок, трап не поднимается, а отход отменяется.
   */
  undock(): NavResult {
    if (!this.moored || this.docking) return 'bad';
    if (this.departing) return 'ok';
    if (this.anchorWant || this.anchorK > 0.02) return 'anchor';
    if (!this.host.rampEmpty()) return 'ramp';
    if (!this.planUndock()) return 'blocked';
    this.departing = true;
    this.departT = 0;
    this.gwWant = false;
    this.phase = 3;
    this.sailWant = false;
    this.host.touch();
    return 'ok';
  }

  /** Мгновенно отдать швартовы (низкоуровневое действие: трап уже поднят и пуст). */
  castOff(): NavResult {
    if (!this.moored || this.docking) return 'bad';
    if (this.anchorWant || this.anchorK > 0.02) return 'anchor';
    if (this.gwWant || this.gwK > 0.001) return 'ramp';
    if (!this.host.rampEmpty()) return 'ramp';
    this.moored = false;
    this.aground = false;
    // паруса убраны: на воду выходят на веслах инерции, поднимать их рулевой будет сам
    this.sailWant = false;
    this.host.touch();
    return 'ok';
  }

  /** Сразу к причалу (финал главы 10): швартовы закреплены, якорь поднят, паруса убраны, трап опущен. */
  homeNow() {
    this.moored = true;
    this.docking = false;
    this.x = BERTH_X;
    this.y = BERTH_Y;
    this.h = BERTH_H;
    this.v = 0;
    this.w = 0;
    this.aground = false;
    this.rudder = 0;
    this.helm = -1;
    this.anchorWant = false;
    this.anchorK = 0;
    this.sailWant = false;
    this.gwWant = true;
    this.phase = 0;
    this.plan = null;
    this.departing = false;
    this.thrust = 0;
    this.moving = true;
    this.host.touch();
  }

  /** Руль -1..1 от рулевого (вне хода игнорируется). */
  setRudder(r: number) {
    this.rudder = clamp(Number.isFinite(r) ? r : 0, -1, 1);
  }

  /** Один тик, `dtMs` мс. */
  step(dtMs: number) {
    const dt = dtMs / 1000;
    // якорь, паруса, трап: ровно за заданное время
    const aStep = dtMs / N.anchorMs;
    const sStep = dtMs / N.sailMs;
    const gStep = dtMs / N.gwMs;
    const a0 = this.anchorK;
    const s0 = this.sailK;
    const g0 = this.gwK;
    this.anchorK = toward(this.anchorK, this.anchorWant ? 1 : 0, aStep);
    this.sailK = toward(this.sailK, this.sailWant ? 1 : 0, sStep);
    this.gwK = toward(this.gwK, this.gwWant ? 1 : 0, gStep);
    if (this.gwWant && this.gwK >= 1 && g0 < 1) this.host.touch();
    if ((a0 !== this.anchorK && (this.anchorK === 0 || this.anchorK === 1)) || (s0 !== this.sailK && (this.sailK === 0 || this.sailK === 1))) this.host.touch();
    if (this.departing) this.stepDepart(dtMs);
    if (this.moored && !this.docking) {
      this.v = 0;
      this.w = 0;
      this.moving = false;
      return;
    }
    if (this.docking) {
      this.stepDock(dtMs);
      return;
    }
    // ход: парус даёт тягу, якорь держит; с убранными парусами и поднятым якорем - малый ход на вёслах (вперёд, назад, стоп)
    const held = this.anchorK > 0.02;
    const rowing = !held && this.sailK <= 0.02 && !this.sailWant;
    if (!rowing) this.thrust = 0;
    const sailPush = this.sailK > 0.02 ? N.vMax * sm(this.sailK) : 0;
    let wt: number;
    if (rowing) {
      // вёсла: тяжёлый корпус медленно набирает ход и так же медленно его теряет; руль и поворот кормой - на малой скорости
      const vt = this.thrust > 0 ? N.manV : this.thrust < 0 ? -N.manBack : 0;
      if (vt === 0 || Math.abs(vt) < Math.abs(this.v) || Math.sign(vt) !== Math.sign(this.v)) this.v = toward(this.v, vt, (this.v > N.manV ? N.coast : N.manBrake) * dt);
      else this.v = toward(this.v, vt, N.manAccel * dt);
      // на веслах корабль поворачивает, только пока идёт (стоя на месте гребцы поворачивают его очень медленно)
      const bite = this.thrust !== 0 ? Math.max(0.35, Math.min(1, Math.abs(this.v) / 6)) : Math.min(1, Math.abs(this.v) / 6) * 0.8;
      wt = this.rudder * N.manTurn * bite * (this.v < 0 ? -1 : 1);
    } else {
      const vt = held ? 0 : sailPush;
      if (vt > this.v) this.v = Math.min(vt, this.v + N.accel * dt);
      else this.v = Math.max(vt, this.v - (held ? N.anchorBrake : sailPush > 0 ? N.brake : N.coast) * dt);
      // руль работает от скорости, но под парусами и с поднятым якорем есть запас `turnMin`: у стенки, где скорость погашена ударом, корабль всё равно можно развернуть
      // (раньше при v = 0 поворот был нулевым, а ход вперёд упирался в берег - корабль замирал навсегда)
      wt = this.rudder * N.turnMax * Math.max(this.aground && vt > 0 ? N.turnMin : 0, Math.min(1, this.v / N.turnRef));
    }
    this.w = toward(this.w, wt, N.turnAccel * dt);
    if (Math.abs(this.v) < 0.05 && Math.abs(this.w) < 0.001 && (!rowing || this.thrust === 0)) {
      this.v = 0;
      this.w = 0;
      this.moving = false;
      return;
    }
    // поворот и ход проверяются раздельно: упёршись носом в берег, корабль всё равно поворачивается и уходит вдоль него
    let moved = false;
    let h = this.h;
    if (Math.abs(this.w) > 0) {
      const nh = wrap(this.h + this.w * dt);
      // у берега поворот сдвигает борт в стену: корабль при этом чуть отползает назад вдоль курса, пока поворот не станет свободным
      let ok = false;
      for (let k = 0; k <= 8 && !ok; k += 1) {
        const bx = this.x - Math.cos(this.h) * k * 1.5;
        const by = this.y - Math.sin(this.h) * k * 1.5;
        if (this.hullClear(bx, by, nh)) {
          this.x = bx;
          this.y = by;
          ok = true;
        }
      }
      if (ok) {
        h = nh;
        moved = true;
      } else this.w = 0;
    }
    const x = this.x + Math.cos(h) * this.v * dt;
    const y = this.y + Math.sin(h) * this.v * dt;
    if (this.v !== 0 && !this.hullClear(x, y, h)) {
      // берег или причал: ход гасится, поворот сохраняется
      if (Math.abs(this.v) > 6) this.host.bump();
      this.v = 0;
      this.aground = true;
    } else if (this.v !== 0) {
      this.x = x;
      this.y = y;
      moved = true;
      if (Math.abs(this.v) > 4) this.aground = false;
    }
    this.h = h;
    this.moving = moved;
  }

  /** Трап поднят и пуст, концы отдаются: тогда корабль идёт от причала. Появился человек на трапе - отход отменяется. */
  private stepDepart(dtMs: number) {
    if (!this.host.rampEmpty()) {
      this.departing = false;
      this.phase = 0;
      this.gwWant = true;
      this.host.touch();
      return;
    }
    if (this.gwK > 0.001) return;
    this.departT += dtMs;
    if (this.departT < N.castWaitMs) return;
    const plan = this.planUndock();
    if (!plan) {
      this.departing = false;
      this.phase = 0;
      this.gwWant = true;
      this.host.touch();
      return;
    }
    this.beginRun(plan, -1);
  }

  /** Автопилот: скорость по профилю (разгон, предел по повороту, торможение к концу пути), поза - по рассчитанной траектории. */
  private stepDock(dtMs: number) {
    const pl = this.plan;
    if (!pl) {
      this.docking = false;
      this.phase = 0;
      return;
    }
    const dt = dtMs / 1000;
    const rem = pl.len - this.planS;
    const at = planAt(pl, this.planS, this.planI);
    let vt: number;
    if (this.dockDir > 0) {
      vt = Math.min(N.apprV, pl.cap[at.i], Math.sqrt(2 * N.apprBrake * 0.7 * Math.max(0, rem)) + 1.4);
      // обязательная остановка: сначала гасим ход вперёд, потом идём кормой
      if (pl.stop >= 0 && this.planS < pl.stop) vt = Math.min(vt, Math.sqrt(2 * N.apprBrake * 0.6 * Math.max(0, pl.stop - this.planS)) + 0.35);
      if (rem < 150) vt = Math.min(vt, 11);
    } else {
      vt = Math.min(11, Math.sqrt(2 * N.manAccel * 0.9 * this.planS) + 0.9, Math.sqrt(2 * N.apprBrake * 0.5 * Math.max(0, rem)) + 0.9);
    }
    this.planV = toward(this.planV, vt, (vt > this.planV ? N.apprAccel : N.apprBrake) * dt);
    this.planS = Math.min(pl.len, this.planS + this.planV * dt);
    const q = planAt(pl, this.planS, at.i);
    // страховка: траектория проверена заранее, но если поза всё же задевает берег (например, из-за изменившейся карты), корабль замирает на месте,
    // а через пару секунд автопилот отпускает его
    if (pl.len - this.planS > 1 && !this.hullClear(q.x, q.y, wrap(q.h))) {
      this.planS = Math.max(0, this.planS - this.planV * dt);
      this.planV = 0;
      this.stall += 1;
      if (this.stall > 20) {
        this.stall = 0;
        this.cancelDock();
      }
      return;
    }
    this.stall = 0;
    this.planI = q.i;
    const ph = this.h;
    const nh = wrap(q.h);
    this.w = dt > 0 ? angDiff(nh, ph) / dt : 0;
    this.x = q.x;
    this.y = q.y;
    this.h = nh;
    this.v = this.planV * (this.dockDir > 0 ? pl.sg[q.i] : 0.5);
    this.moving = true;
    if (this.dockDir > 0 && this.phase === 1 && pl.len - this.planS < 150) {
      this.phase = 2;
      this.host.touch();
    }
    if (pl.len - this.planS < 0.4) this.finishRun();
  }

  private finishRun() {
    const dir = this.dockDir;
    this.docking = false;
    this.plan = null;
    this.phase = 0;
    this.v = 0;
    this.w = 0;
    this.moving = false;
    if (dir > 0) {
      this.moored = true;
      this.x = BERTH_X;
      this.y = BERTH_Y;
      this.h = BERTH_H;
      // трап опускается сам: игроки сразу могут сойти на причал
      this.gwWant = true;
    } else {
      this.moored = false;
      this.thrust = 0;
    }
    this.host.touch();
  }
}

export { TAU as NAV_TAU };
