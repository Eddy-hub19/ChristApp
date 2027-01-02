/**
 * Маршрут «Пираты-еноты» (глава 11): перехват, погоня с пробоинами, огненные стрелы, абордаж (свой или их) и капитан.
 * Не знает про комнату: положение нашего корабля и пловцов-бойцов получает снаружи, урон и события отдаёт наружу. Числа черновые.
 */
import { STORM } from './kingdom.storm';
import { insideRects, moveWithin, shipDeckLocal } from './kingdom.map';

export const PIRATES = {
  /** Куда выходит свой корабль после побега из плена. */
  escape: { x: -300, y: 4700 },
  /** Катсцена перехвата: пока идёт, никто не гонится. */
  introMs: 11_000,
  spawnDist: 900,
  speed: 56,
  /** Ближе этого бьют в борт; пробоина раз в `ramMs`, не больше `maxLeaks` (при всех - паруса падают). */
  ramDist: 260,
  ramMs: 7000,
  maxLeaks: 3,
  patchStep: 34,
  patchMs: 400,
  /** Оторвались: дальше этого погоня кончается. */
  escapeDist: 1600,
  /** Пираты лезут на борт, если рядом и наш корабль стоит столько времени. */
  boardDist: 220,
  boardStillMs: 4000,
  /** Огненные стрелы: дальность, прибавка огня за попадание, с какого огня горит сам и как быстро (в секунду). */
  flame: { range: 520, hit: 12, spreadFrom: 30, spreadPerS: 1.5, reloadMs: 900 },
  /** Шлюпка ближе этого к пиратскому борту - можно лезть; когда шлюпка ближе `engage`, пираты ложатся в дрейф. */
  raidDist: 150,
  engage: 600,
  raider: { hp: 6, speed: 70, reach: 55, windMs: 600, everyMs: 1500, dmg: 1 },
  captain: { hp: 24, hpSolo: 18, speed: 60, rageSpeed: 92, reach: 75, windMs: 900, everyMs: 2200, dmg: 3 },
  raiders: 3,
  raidersSolo: 2,
  swing: 72,
} as const;

export interface Foe {
  id: number;
  /** 0 енот-матрос, 1 капитан. */
  kind: 0 | 1;
  v: number;
  u: number;
  hp: number;
  maxHp: number;
  atkAt: number;
  /** До какого времени замахивается (0 - нет). */
  until: number;
}

export interface Fighter {
  slot: number;
  v: number;
  u: number;
}

export type PirateEvent = (string | number)[];

export interface Sea {
  x: number;
  y: number;
  speed: number;
  /** Шлюпка на воде. */
  dinghy: { x: number; y: number } | null;
}

export class PirateFight {
  x: number;
  y: number;
  h = 0;
  fire = 0;
  /** 0 на море, 1 наши на их палубе, 2 еноты на нашей. */
  mode: 0 | 1 | 2 = 0;
  /** Пробоины: место из `STORM.spots` -> заделано, %. */
  readonly leaks = new Map<number, number>();
  foes: Foe[] = [];
  readonly tied = new Set<number>();
  /** Наши бойцы на палубе пиратов. */
  readonly boarders = new Map<number, Fighter>();
  private nextId = 1;
  private ramAt = 0;
  private still = 0;
  private patchAt = new Map<number, number>();
  private flameAt = new Map<number, number>();
  private readonly startAt: number;

  constructor(private readonly solo: boolean, ship: { x: number; y: number }, now: number) {
    this.x = ship.x + PIRATES.spawnDist;
    this.y = ship.y;
    this.startAt = now + PIRATES.introMs;
  }

  intro(now: number): boolean {
    return now < this.startAt;
  }

  dist(ship: { x: number; y: number }): number {
    return Math.hypot(ship.x - this.x, ship.y - this.y);
  }

  /** Погоня и огонь, пока нет рукопашной. */
  sail(dt: number, now: number, sea: Sea, rand: () => number): PirateEvent[] {
    const events: PirateEvent[] = [];
    if (this.intro(now)) return events;
    if (this.fire >= PIRATES.flame.spreadFrom) this.fire = Math.min(100, this.fire + (PIRATES.flame.spreadPerS * dt) / 1000);
    if (this.mode !== 0) return events;
    const d = this.dist(sea);
    const engaging = !!sea.dinghy && Math.hypot(sea.dinghy.x - this.x, sea.dinghy.y - this.y) <= PIRATES.engage;
    this.h = Math.atan2(sea.y - this.y, sea.x - this.x);
    if (!engaging && d > PIRATES.ramDist * 0.8 && d < PIRATES.escapeDist) {
      const st = (PIRATES.speed * dt) / 1000;
      this.x += Math.cos(this.h) * st;
      this.y += Math.sin(this.h) * st;
    }
    if (d <= PIRATES.ramDist && this.leaks.size < PIRATES.maxLeaks && now >= this.ramAt) {
      this.ramAt = now + PIRATES.ramMs;
      const free = STORM.spots.map((_, i) => i).filter((i) => !this.leaks.has(i));
      const spot = free[Math.floor(rand() * free.length)] ?? free[0];
      this.leaks.set(spot, 0);
      events.push(['Jp', spot, 0]);
    }
    this.still = d <= PIRATES.boardDist && sea.speed < 8 && !engaging ? this.still + dt : 0;
    if (this.still >= PIRATES.boardStillMs) this.startBoarding(2);
    return events;
  }

  /** Рукопашная: `mode` 1 - на их палубе, 2 - на нашей. */
  startBoarding(mode: 1 | 2) {
    if (this.mode) return;
    this.mode = mode;
    this.still = 0;
    const n = this.solo ? PIRATES.raidersSolo : PIRATES.raiders;
    this.foes = Array.from({ length: n }, (_, i) => this.foe(0, i % 2 ? 30 : -30, 240 + i * 45, PIRATES.raider.hp));
  }

  private foe(kind: 0 | 1, v: number, u: number, hp: number): Foe {
    const [fv, fu] = insideRects(v, u, shipDeckLocal()) ? [v, u] : [36, u];
    return { id: this.nextId++, kind, v: fv, u: fu, hp, maxHp: hp, atkAt: 0, until: 0 };
  }

  patch(slot: number, v: number, u: number, now: number): 'ok' | 'far' | 'busy' {
    const spot = [...this.leaks.keys()].find((i) => Math.hypot(v - STORM.spots[i][0], u - STORM.spots[i][1]) <= STORM.reach);
    if (spot === undefined) return 'far';
    if (now < (this.patchAt.get(slot) ?? 0)) return 'busy';
    this.patchAt.set(slot, now + PIRATES.patchMs);
    const done = this.leaks.get(spot)! + PIRATES.patchStep;
    if (done >= 100) this.leaks.delete(spot);
    else this.leaks.set(spot, done);
    return 'ok';
  }

  /** Огненная стрела с нашего борта; true - выпущена (и попала). */
  flame(slot: number, ship: { x: number; y: number }, now: number): 'ok' | 'far' | 'busy' {
    if (this.intro(now) || this.mode === 1 || this.dist(ship) > PIRATES.flame.range) return 'far';
    if (now < (this.flameAt.get(slot) ?? 0)) return 'busy';
    this.flameAt.set(slot, now + PIRATES.flame.reloadMs);
    this.fire = Math.min(100, this.fire + PIRATES.flame.hit);
    return 'ok';
  }

  /** Удар мечом: ближайший враг в досягаемости. */
  melee(v: number, u: number, dmg: number): PirateEvent[] {
    let best: Foe | undefined;
    let bd: number = PIRATES.swing;
    for (const f of this.foes) {
      const d = Math.hypot(f.v - v, f.u - u);
      if (d <= bd) {
        bd = d;
        best = f;
      }
    }
    if (!best) return [];
    best.hp = Math.max(0, best.hp - dmg);
    const events: PirateEvent[] = [['Jk', best.id, best.hp]];
    if (best.hp > 0) return events;
    this.foes = this.foes.filter((f) => f !== best);
    events.push(['Jd', best.id]);
    // матросы кончились - выходит капитан
    if (best.kind === 0 && !this.foes.length) this.foes.push(this.foe(1, 0, 220, this.solo ? PIRATES.captain.hpSolo : PIRATES.captain.hp));
    return events;
  }

  /** Капитан повержен. */
  won(): boolean {
    return this.mode !== 0 && this.foes.length === 0;
  }

  /** Враги на палубе: идут к ближайшему несвязанному, замахиваются и бьют тех, кто не отошёл. */
  fight(dt: number, now: number, fighters: readonly Fighter[]): { events: PirateEvent[]; hurt: { slot: number; dmg: number }[] } {
    const events: PirateEvent[] = [];
    const hurt: { slot: number; dmg: number }[] = [];
    const live = fighters.filter((p) => !this.tied.has(p.slot));
    for (const f of this.foes) {
      const C = f.kind ? PIRATES.captain : PIRATES.raider;
      if (f.until) {
        if (now < f.until) continue;
        f.until = 0;
        f.atkAt = now + C.everyMs;
        // капитан бьёт по площади, матрос - только того, кто рядом
        const hit = live.filter((p) => Math.hypot(p.v - f.v, p.u - f.u) <= C.reach);
        for (const p of f.kind ? hit : hit.slice(0, 1)) hurt.push({ slot: p.slot, dmg: C.dmg });
        continue;
      }
      let tgt: Fighter | undefined;
      let td = Infinity;
      for (const p of live) {
        const d = Math.hypot(p.v - f.v, p.u - f.u);
        if (d < td) {
          td = d;
          tgt = p;
        }
      }
      if (!tgt) continue;
      if (td > C.reach * 0.7) {
        const speed = f.kind && f.hp * 2 <= f.maxHp ? PIRATES.captain.rageSpeed : C.speed;
        const st = Math.min((speed * dt) / 1000, td);
        [f.v, f.u] = moveWithin(shipDeckLocal(), f.v, f.u, f.v + ((tgt.v - f.v) / td) * st, f.u + ((tgt.u - f.u) / td) * st);
      }
      if (td <= C.reach && now >= f.atkAt) {
        f.until = now + C.windMs;
        events.push(['Ja', f.id, C.windMs]);
      }
    }
    return { events, hurt };
  }

  /** [режим, x, y, курс*1000, огонь, пробоин, (место, %)..., врагов, (id, вид, v, u, hp, hpMax, замах)..., связанные (маска), бойцов, (слот, v, u)...]. */
  row(): number[] {
    const out = [this.mode, Math.round(this.x), Math.round(this.y), Math.round(this.h * 1000), Math.round(this.fire), this.leaks.size];
    for (const [spot, pct] of this.leaks) out.push(spot, pct);
    out.push(this.foes.length);
    for (const f of this.foes) out.push(f.id, f.kind, Math.round(f.v), Math.round(f.u), f.hp, f.maxHp, f.until ? 1 : 0);
    out.push([...this.tied].reduce((m, s) => m | (1 << s), 0), this.boarders.size);
    for (const b of this.boarders.values()) out.push(b.slot, Math.round(b.v), Math.round(b.u));
    return out;
  }
}
