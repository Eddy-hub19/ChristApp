/**
 * Маршрут «Затонувший корабль» (глава 11): бой с гигантским кальмаром в том же вертикальном разрезе, что и спасение.
 * Три фазы: (1) удары щупальцами по отмеченным местам; (2) чернила и захват - освобождает напарник гарпуном по щупальцу,
 * одна овечка вырывается сама; (3) течения, серии ударов и окно, в которое кальмара можно ранить. Числа черновые.
 * Не знает про комнату: урон игрокам и события отдаёт наружу.
 */
import { DIVE, type Diver } from './kingdom.rescue';

export const SQUID = {
  hp: 60,
  hpSolo: 40,
  x: 0,
  d: 380,
  radius: 62,
  /** Воздух в костюме, мс. */
  airMs: 90_000,
  /** Гарпун: скорость, дальность, пауза между выстрелами, мс. */
  spear: { speed: 430, range: 340, reloadMs: 550 },
  strike: { windMs: 1100, r: 55, dmg: 2, everyMs: 2600 },
  grab: { windMs: 900, r: 60, dmg: 1, biteMs: 2500, tentacleHp: 3, tentacleR: 34, struggles: 6, inkMs: 3500, everyMs: 6000 },
  rage: { hits: 3, gapMs: 750, windowMs: 4000, push: 45, flipMs: 2600 },
  /** Клад на дне. */
  treasure: { x: 0, d: 540, r: 60 },
} as const;

export interface Swimmer extends Diver {
  /** Куда смотрит: туда летит гарпун. */
  dx: number;
  dy: number;
  reloadAt: number;
}

export type SquidEvent = (string | number)[];
export interface SquidStep {
  events: SquidEvent[];
  hurt: { slot: number; dmg: number }[];
  /** Кончился воздух. */
  choked: number[];
}

interface Strike {
  kind: 0 | 1;
  x: number;
  d: number;
  r: number;
  at: number;
}
interface Spear {
  slot: number;
  x: number;
  d: number;
  dx: number;
  dy: number;
  left: number;
}

export class SquidFight {
  readonly maxHp: number;
  hp: number;
  readonly divers = new Map<number, Swimmer>();
  grabbed = -1;
  tentacle = { x: 0, d: 0, hp: 0 };
  private struggles = 0;
  private strikes: Strike[] = [];
  private spears: Spear[] = [];
  private nextAt = 0;
  private grabAt = 0;
  private biteAt = 0;
  private inkUntil = 0;
  private series = 0;
  private openUntil = 0;
  private flipAt = 0;
  private push: -1 | 0 | 1 = 0;
  private now = 0;

  constructor(private readonly solo: boolean) {
    this.maxHp = solo ? SQUID.hpSolo : SQUID.hp;
    this.hp = this.maxHp;
  }

  phase(): 1 | 2 | 3 {
    return this.hp * 3 > this.maxHp * 2 ? 1 : this.hp * 3 > this.maxHp ? 2 : 3;
  }

  dead(): boolean {
    return this.hp <= 0;
  }

  join(slot: number, now: number) {
    this.now = now;
    this.divers.set(slot, { x: 0, d: 0, air: SQUID.airMs, dx: 0, dy: 1, reloadAt: 0 });
    // первый ныряльщик получает время осмотреться
    if (this.divers.size === 1) this.nextAt = this.grabAt = now + 3000;
  }

  /** Пловец вышел из боя. Ушли все - контрольная точка: кальмар восстанавливается до начала текущей фазы. */
  leave(slot: number) {
    this.divers.delete(slot);
    if (this.grabbed === slot) this.grabbed = -1;
    if (this.divers.size || this.dead()) return;
    const p = this.phase();
    this.hp = p === 1 ? this.maxHp : Math.floor((this.maxHp * (4 - p)) / 3);
    this.strikes = [];
    this.spears = [];
    this.series = 0;
    this.openUntil = this.inkUntil = 0;
    this.push = 0;
  }

  /** Выстрел: `ammo` - есть ли гарпуны; true - гарпун потрачен. */
  shoot(slot: number, ammo: number): boolean {
    const s = this.divers.get(slot);
    if (!s || ammo <= 0 || slot === this.grabbed || this.now < s.reloadAt) return false;
    s.reloadAt = this.now + SQUID.spear.reloadMs;
    this.spears.push({ slot, x: s.x, d: s.d, dx: s.dx, dy: s.dy, left: SQUID.spear.range });
    return true;
  }

  /** Вырываться самому: только когда помочь некому. */
  struggle(slot: number): 'ok' | 'bad' | 'partner' | 'free' {
    if (slot !== this.grabbed) return 'bad';
    if (this.divers.size > 1) return 'partner';
    if (++this.struggles < SQUID.grab.struggles) return 'ok';
    this.grabbed = -1;
    return 'free';
  }

  step(dt: number, now: number, input: (slot: number) => { ax: number; ad: number }, rand: () => number): SquidStep {
    this.now = now;
    const out: SquidStep = { events: [], hurt: [], choked: [] };
    if (!this.divers.size) return out;
    const phase = this.phase();
    if (phase === 3 && now >= this.flipAt) {
      this.flipAt = now + SQUID.rage.flipMs;
      this.push = this.push === 1 ? -1 : 1;
    }
    for (const [slot, s] of this.divers) {
      if (slot !== this.grabbed) {
        const { ax, ad } = input(slot);
        const len = Math.hypot(ax, ad);
        if (len > 0.05) {
          s.dx = ax / len;
          s.dy = ad / len;
        }
        const drift = !this.dead() && s.d > DIVE.surface ? this.push * SQUID.rage.push : 0;
        s.x = Math.max(-DIVE.halfW, Math.min(DIVE.halfW, s.x + ((ax * DIVE.speed + drift) * dt) / 1000));
        s.d = Math.max(0, Math.min(DIVE.depth, s.d + (ad * DIVE.speed * dt) / 1000));
      }
      s.air = s.d <= DIVE.surface ? SQUID.airMs : Math.max(0, s.air - dt);
      if (s.air <= 0) out.choked.push(slot);
    }
    if (this.dead()) return out;
    this.stepSpears(dt, out);
    if (this.dead()) return out;
    this.stepStrikes(now, out);
    if (this.grabbed >= 0 && now >= this.biteAt) {
      this.biteAt = now + SQUID.grab.biteMs;
      out.hurt.push({ slot: this.grabbed, dmg: SQUID.grab.dmg });
    }
    this.plan(now, out, rand);
    return out;
  }

  private plan(now: number, out: SquidStep, rand: () => number) {
    const free = [...this.divers].filter(([slot, s]) => slot !== this.grabbed && s.d > DIVE.surface);
    if (!free.length || now < this.nextAt) return;
    const [, s] = free[Math.floor(rand() * free.length)] ?? free[0];
    const phase = this.phase();
    const add = (kind: 0 | 1, r: number, wind: number) => {
      this.strikes.push({ kind, x: s.x, d: s.d, r, at: now + wind });
      out.events.push(['Oa', kind, Math.round(s.x), Math.round(s.d), r, wind]);
    };
    if (phase === 2 && this.grabbed < 0 && now >= this.grabAt) {
      this.grabAt = now + SQUID.grab.everyMs;
      this.inkUntil = now + SQUID.grab.inkMs;
      add(1, SQUID.grab.r, SQUID.grab.windMs);
      this.nextAt = now + SQUID.strike.everyMs;
      return;
    }
    add(0, SQUID.strike.r, phase === 3 ? SQUID.rage.gapMs : SQUID.strike.windMs);
    if (phase !== 3) {
      this.nextAt = now + SQUID.strike.everyMs;
    } else if (++this.series < SQUID.rage.hits) {
      this.nextAt = now + SQUID.rage.gapMs;
    } else {
      // серия кончилась: кальмар выдыхается - это окно для гарпуна
      this.series = 0;
      this.openUntil = now + SQUID.rage.gapMs + SQUID.rage.windowMs;
      this.nextAt = this.openUntil;
    }
  }

  private stepStrikes(now: number, out: SquidStep) {
    for (const a of this.strikes.filter((q) => now >= q.at)) {
      for (const [slot, s] of this.divers) {
        if (Math.hypot(s.x - a.x, s.d - a.d) > a.r || slot === this.grabbed) continue;
        if (a.kind === 0) out.hurt.push({ slot, dmg: SQUID.strike.dmg });
        else if (this.grabbed < 0) {
          this.grabbed = slot;
          this.struggles = 0;
          this.biteAt = now + SQUID.grab.biteMs;
          this.tentacle = { x: (s.x + SQUID.x) / 2, d: (s.d + SQUID.d) / 2, hp: SQUID.grab.tentacleHp };
          out.events.push(['Og', slot]);
        }
      }
    }
    this.strikes = this.strikes.filter((q) => now < q.at);
  }

  private stepSpears(dt: number, out: SquidStep) {
    const keep: Spear[] = [];
    for (const a of this.spears) {
      let left: number = Math.min(a.left, (SQUID.spear.speed * dt) / 1000);
      a.left -= left;
      let hit = false;
      // мелкими шагами, чтобы гарпун не проскочил щупальце
      while (left > 0 && !hit) {
        const st = Math.min(12, left);
        left -= st;
        a.x += a.dx * st;
        a.d += a.dy * st;
        if (this.grabbed >= 0 && a.slot !== this.grabbed && Math.hypot(a.x - this.tentacle.x, a.d - this.tentacle.d) <= SQUID.grab.tentacleR) {
          hit = true;
          if (--this.tentacle.hp <= 0) {
            out.events.push(['Of', this.grabbed]);
            this.grabbed = -1;
          }
        } else if (Math.hypot(a.x - SQUID.x, a.d - SQUID.d) <= SQUID.radius) {
          hit = true;
          // в ярости ранить можно только в окно после серии
          if (this.phase() !== 3 || this.now < this.openUntil) {
            this.hp = Math.max(0, this.hp - 1);
            out.events.push(['Oh', Math.round(a.x), Math.round(a.d), this.hp]);
            if (this.dead()) {
              this.grabbed = -1;
              this.strikes = [];
              this.push = 0;
              out.events.push(['Ow']);
            }
          }
        }
      }
      if (!hit && a.left > 0) keep.push(a);
    }
    this.spears = keep;
  }

  /** [hp, hpMax, фаза, x, d, окно, чернила, течение, схваченный, hp щупальца, (слот, x, d, воздух%, смотрит)...]. */
  row(): number[] {
    const out = [this.hp, this.maxHp, this.phase(), SQUID.x, SQUID.d, this.now < this.openUntil ? 1 : 0, this.now < this.inkUntil ? 1 : 0, this.push, this.grabbed, this.grabbed >= 0 ? this.tentacle.hp : 0];
    for (const [slot, s] of this.divers) out.push(slot, Math.round(s.x), Math.round(s.d), Math.round((s.air / SQUID.airMs) * 100), s.dx < 0 ? -1 : 1);
    return out;
  }
}
