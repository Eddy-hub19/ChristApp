/**
 * Ход корабля (глава 10, P4): положение и курс, разгон и торможение, повороты, якорь, паруса, швартовка и трап.
 * Не знает про комнату: проходимость воды, пустоту трапа и уведомления берёт через `NavHost`, поэтому проверяется без сети и таймеров.
 * Положение - центр корпуса; курс `h` - угол носа в мире (π/2 - носом на юг, как у корабля на причале).
 */
import { SHIP } from './kingdom.block2';

export type NavResult = 'ok' | 'bad' | 'busy' | 'anchor' | 'far' | 'speed' | 'angle' | 'ramp' | 'locked';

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
  private dockT = 0;
  private dockFrom = { x: 0, y: 0, h: 0 };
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
    const flags = (this.moored ? 1 : 0) | (this.docking ? 2 : 0) | (this.anchorWant ? 4 : 0) | (this.sailWant ? 8 : 0) | (this.gwWant ? 16 : 0) | (this.gwK >= 0.999 ? 32 : 0);
    return [Math.round(this.x), Math.round(this.y), Math.round(this.h * 1000), Math.round(this.v * 10), Math.round(this.w * 1000), Math.round(this.anchorK * 100), Math.round(this.sailK * 100), flags, this.helm + 1, Math.round(this.gwK * 100)];
  }

  /** Живое состояние: рисуется и считается заново каждый тик, пока что-то движется или перелистывается. */
  active(): boolean {
    return this.moving || this.docking || this.anchorK !== (this.anchorWant ? 1 : 0) || this.sailK !== (this.sailWant ? 1 : 0) || this.gwK !== (this.gwWant ? 1 : 0);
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

  /** Причалить: из зоны подхода, медленно и почти вдоль причала корабль плавно доходит до места сам. */
  dock(): NavResult {
    if (this.moored || this.docking) return 'bad';
    if (this.anchorWant || this.anchorK > 0.02) return 'anchor';
    if (Math.hypot(this.x - BERTH_X, this.y - BERTH_Y) > N.dockRange) return 'far';
    if (Math.abs(angDiff(this.h, BERTH_H)) > N.dockAng) return 'angle';
    if (this.v > N.dockSpeed) return 'speed';
    this.docking = true;
    this.aground = false;
    this.dockT = 0;
    this.dockFrom = { x: this.x, y: this.y, h: this.h };
    this.sailWant = false;
    this.rudder = 0;
    this.host.touch();
    return 'ok';
  }

  /** Отшвартоваться: якорь поднят, трап поднят и пуст. */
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
    // ход: парус даёт тягу, якорь держит
    const held = this.anchorK > 0.02;
    const sailPush = this.sailK > 0.02 ? N.vMax * sm(this.sailK) : 0;
    const vt = held ? 0 : sailPush;
    if (vt > this.v) this.v = Math.min(vt, this.v + N.accel * dt);
    else this.v = Math.max(vt, this.v - (held ? N.anchorBrake : sailPush > 0 ? N.brake : N.coast) * dt);
    // руль работает от скорости, но под парусами и с поднятым якорем есть запас `turnMin`: у стенки, где скорость погашена ударом, корабль всё равно можно развернуть
    // (раньше при v = 0 поворот был нулевым, а ход вперёд упирался в берег - корабль замирал навсегда)
    const wt = this.rudder * N.turnMax * Math.max(this.aground && vt > 0 ? N.turnMin : 0, Math.min(1, this.v / N.turnRef));
    this.w = toward(this.w, wt, N.turnAccel * dt);
    if (this.v < 0.05 && Math.abs(this.w) < 0.001) {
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
    if (this.v > 0 && !this.hullClear(x, y, h)) {
      // берег или причал: ход вперёд гасится, поворот сохраняется
      if (this.v > 6) this.host.bump();
      this.v = 0;
      this.aground = true;
    } else if (this.v > 0) {
      this.x = x;
      this.y = y;
      moved = true;
      if (this.v > 4) this.aground = false;
    }
    this.h = h;
    this.moving = moved;
  }

  private stepDock(dtMs: number) {
    this.dockT += dtMs;
    const k = sm(clamp(this.dockT / N.dockMs, 0, 1));
    const f = this.dockFrom;
    const prev = { x: this.x, y: this.y };
    this.x = f.x + (BERTH_X - f.x) * k;
    this.y = f.y + (BERTH_Y - f.y) * k;
    this.h = wrap(f.h + angDiff(BERTH_H, f.h) * k);
    this.v = (Math.hypot(this.x - prev.x, this.y - prev.y) / dtMs) * 1000;
    this.w = 0;
    this.moving = true;
    if (this.dockT >= N.dockMs) {
      this.docking = false;
      this.moored = true;
      this.x = BERTH_X;
      this.y = BERTH_Y;
      this.h = BERTH_H;
      this.v = 0;
      this.moving = false;
      this.gwWant = false;
      this.host.touch();
    }
  }
}

export { TAU as NAV_TAU };
