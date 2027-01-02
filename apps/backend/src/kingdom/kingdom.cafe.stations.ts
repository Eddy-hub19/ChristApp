/**
 * Кафе в Варрене: то, что делает овечка (B). Склад, гости и деньги - в `kingdom.cafe.ts` (A), геометрия - в `kingdom.cafe.layout.ts`.
 * В лапах всегда что-то одно: продукт с грядки (несут на склад), заготовка (несут на следующую станцию) или блюдо (несут гостю).
 * Продукты списываются только когда блюдо готово или сгорело, поэтому перезапуск сервера и переподключение ничего не отнимают.
 * Всё делается по очереди: один игрок проходит кафе целиком, вдвоём - кто на кухне, кто в зале.
 */
import { DISHES, type Cafe, type CafeCode, type Ingredient } from './kingdom.cafe';
import { CAFE_LAYOUT } from './kingdom.cafe.layout';

export type Station = 'board' | 'pot' | 'kettle' | 'oven' | 'juicer' | 'pan';
export const STATIONS: readonly Station[] = ['board', 'pot', 'kettle', 'oven', 'juicer', 'pan'];
/** Ручная работа (стоять рядом) и то, что варится само, но может подгореть. */
export const HAND_STATIONS: readonly Station[] = ['board', 'juicer'];
export const STATION_MS = { hand: 2500, cook: 7000, burn: 12_000 } as const;

/** Шаги блюд по номерам из `DISHES`. */
export const RECIPES: readonly (readonly Station[])[] = [['board'], ['pot'], ['kettle'], ['board', 'oven'], ['board', 'pot'], ['board', 'oven'], ['board', 'pot'], ['board', 'oven'], ['board', 'pan'], ['juicer']];

export const SUPPLY_CODES: readonly CafeCode[] = ['carrot', 'cabbage', 'greens', 'mushroom', 'flour', 'water', 'apple', 'berry', 'wood', 'stone'];
export const SUPPLY = { food: 3, build: 5, regrowMs: 6000 } as const;

/** `k`: 1 продукт (`i` - номер в `SUPPLY_CODES`, `n` штук), 2 заготовка блюда `i` (`n` - сделанных шагов), 3 готовое блюдо `i`. */
export interface Hand {
  k: 1 | 2 | 3;
  i: number;
  n: number;
}

/** `st`: 0 ручная работа, 1 готовится, 2 готово (забрать), 3 сгорело (убрать). */
export interface Job {
  dish: number;
  step: number;
  st: 0 | 1 | 2 | 3;
  t: number;
  by: number;
}

export type CafeResult = 'ok' | 'bad' | 'far' | 'busy' | 'poor' | 'locked' | 'cooldown';

const near = (x: number, y: number, p: readonly [number, number], r: number = CAFE_LAYOUT.reach) => Math.hypot(x - p[0], y - p[1]) <= r;

export class CafeKitchen {
  /** Кто внутри кафе: локальные координаты. Не сохраняется. */
  readonly inside = new Map<number, { x: number; y: number }>();
  readonly hands = new Map<number, Hand>();
  readonly jobs = new Map<Station, Job>();
  private readonly grown = new Map<CafeCode, number>();

  enter(slot: number) {
    const [x, y] = CAFE_LAYOUT.inside;
    this.inside.set(slot, { x, y });
  }

  /** Вышел из кафе или из игры: лапы пусты, брошенную ручную работу может начать другой. */
  leave(slot: number) {
    this.inside.delete(slot);
    this.hands.delete(slot);
    for (const [st, j] of this.jobs) if (j.st === 0 && j.by === slot) this.jobs.delete(st);
  }

  walkable(x: number, y: number): boolean {
    const m = 14;
    const C = CAFE_LAYOUT.counter;
    if (x < m || y < 50 || x > CAFE_LAYOUT.w - m || y > CAFE_LAYOUT.h - m) return false;
    return !(y > C.y0 - m && y < C.y1 + m && x > C.x0 - m && x < C.x1 + m && !(x > C.gap[0] + m && x < C.gap[1] - m));
  }

  walk(slot: number, ang: number, dist: number) {
    const c = this.inside.get(slot);
    if (!c || dist <= 0) return;
    const nx = c.x + Math.cos(ang) * dist;
    const ny = c.y + Math.sin(ang) * dist;
    if (this.walkable(nx, c.y)) c.x = nx;
    if (this.walkable(c.x, ny)) c.y = ny;
  }

  /** Сколько продукта уже обещано блюдам на станциях и в лапах. */
  private reserved(code: Ingredient, skip?: Job): number {
    let n = 0;
    for (const j of this.jobs.values()) if (j !== skip && j.st !== 3) n += DISHES[j.dish].needs[code] ?? 0;
    for (const h of this.hands.values()) if (h.k === 2) n += DISHES[h.i].needs[code] ?? 0;
    return n;
  }

  private enough(cafe: Cafe, dish: number): boolean {
    return (Object.entries(DISHES[dish].needs) as [Ingredient, number][]).every(([code, n]) => cafe.have(code) - this.reserved(code) >= n);
  }

  /** `op`: gather, store, drop, cook:<блюдо>, put, collect, tray:<блюдо>, serve, clean, build. */
  command(cafe: Cafe, slot: number, op: string, now: number, solo: boolean): CafeResult {
    const c = this.inside.get(slot);
    if (!c) return 'far';
    const [name, arg] = op.split(':');
    const hand = this.hands.get(slot);
    const S = CAFE_LAYOUT.stations;
    if (name === 'drop') {
      if (!hand) return 'bad';
      this.hands.delete(slot);
      return 'ok';
    }
    if (name === 'gather') {
      if (hand) return 'busy';
      const i = SUPPLY_CODES.findIndex((code) => near(c.x, c.y, CAFE_LAYOUT.supply[code]));
      if (i < 0) return 'far';
      const code = SUPPLY_CODES[i];
      if (now < (this.grown.get(code) ?? 0)) return 'cooldown';
      this.grown.set(code, now + SUPPLY.regrowMs);
      this.hands.set(slot, { k: 1, i, n: code === 'wood' || code === 'stone' ? SUPPLY.build : SUPPLY.food });
      return 'ok';
    }
    if (name === 'store') {
      if (hand?.k !== 1) return 'bad';
      if (!near(c.x, c.y, S.pantry)) return 'far';
      if (!cafe.add(SUPPLY_CODES[hand.i], hand.n)) return 'locked';
      this.hands.delete(slot);
      return 'ok';
    }
    if (name === 'build') {
      if (!near(c.x, c.y, CAFE_LAYOUT.tray)) return 'far';
      if (cafe.opened) return 'bad';
      return cafe.build() ? 'ok' : 'poor';
    }
    if (name === 'cook' || name === 'put') {
      if (!cafe.opened) return 'locked';
      const dish = name === 'cook' ? Number(arg) : hand?.k === 2 ? hand.i : -1;
      const recipe = RECIPES[dish];
      if (!recipe || dish >= cafe.unlocked()) return 'bad';
      if (name === 'cook' ? !!hand : hand?.k !== 2) return 'busy';
      const step = name === 'cook' ? 0 : hand!.n;
      const station = recipe[step];
      if (!near(c.x, c.y, S[station])) return 'far';
      if (this.jobs.has(station)) return 'busy';
      if (name === 'cook' && !this.enough(cafe, dish)) return 'poor';
      this.hands.delete(slot);
      this.jobs.set(station, { dish, step, st: HAND_STATIONS.includes(station) ? 0 : 1, t: 0, by: slot });
      return 'ok';
    }
    if (name === 'collect') {
      const station = STATIONS.find((s) => near(c.x, c.y, S[s]) && this.jobs.get(s) && this.jobs.get(s)!.st >= 2);
      if (!station) return 'far';
      const j = this.jobs.get(station)!;
      if (j.st === 2) {
        if (hand) return 'busy';
        this.finish(cafe, slot, j);
      }
      this.jobs.delete(station);
      return 'ok';
    }
    if (name === 'tray') {
      const dish = Number(arg);
      if (hand) return 'busy';
      if (!near(c.x, c.y, CAFE_LAYOUT.tray)) return 'far';
      const carried = [...this.hands.values()].filter((h) => h.k === 3 && h.i === dish).length;
      if (!DISHES[dish] || cafe.ready[dish] <= carried) return 'poor';
      this.hands.set(slot, { k: 3, i: dish, n: 1 });
      return 'ok';
    }
    if (name === 'serve' || name === 'clean') {
      const table = CAFE_LAYOUT.tables.findIndex((t) => near(c.x, c.y, t, CAFE_LAYOUT.reach + 20));
      if (table < 0) return 'far';
      const guest = cafe.guests.find((g) => g.table === table);
      if (!guest) return 'bad';
      if (name === 'clean') return cafe.clean(guest.id) ? 'ok' : 'bad';
      if (hand?.k !== 3 || hand.i !== guest.dish) return 'bad';
      if (!cafe.serve(guest.id, now, solo)) return 'bad';
      this.hands.delete(slot);
      return 'ok';
    }
    return 'bad';
  }

  /** Шаг сделан: заготовка в лапы или готовое блюдо на раздачу (тогда и списываются продукты). */
  private finish(cafe: Cafe, slot: number, j: Job) {
    if (j.step + 1 < RECIPES[j.dish].length) this.hands.set(slot, { k: 2, i: j.dish, n: j.step + 1 });
    else cafe.cook(j.dish);
  }

  /** Ход станций. `true` - что-то сменило состояние. */
  step(cafe: Cafe, dt: number): boolean {
    let changed = false;
    for (const [station, j] of this.jobs) {
      j.t += dt;
      if (j.st === 0) {
        const c = this.inside.get(j.by);
        // отошёл от доски - работа брошена, продукты остались на складе
        if (!c || !near(c.x, c.y, CAFE_LAYOUT.stations[station])) {
          this.jobs.delete(station);
          changed = true;
        } else if (j.t >= STATION_MS.hand && !(this.hands.has(j.by) && j.step + 1 < RECIPES[j.dish].length)) {
          this.jobs.delete(station);
          this.finish(cafe, j.by, j);
          changed = true;
        }
      } else if (j.st === 1 && j.t >= STATION_MS.cook) {
        Object.assign(j, { st: 2, t: 0 });
        changed = true;
      } else if (j.st === 2 && j.t >= STATION_MS.burn) {
        Object.assign(j, { st: 3, t: 0 });
        for (const [code, n] of Object.entries(DISHES[j.dish].needs) as [Ingredient, number][]) cafe.take(code, Math.min(n, cafe.have(code)));
        changed = true;
      }
    }
    return changed;
  }

  /** [внутри (маска слотов), (слот, вид, номер, штук)...]. */
  handRow(): number[] {
    const out = [[...this.inside.keys()].reduce((m, s) => m | (1 << s), 0)];
    for (const [slot, h] of this.hands) out.push(slot, h.k, h.i, h.n);
    return out;
  }

  /** [(станция, блюдо, состояние, прогресс %)...] для занятых станций. */
  stationRow(): number[] {
    const out: number[] = [];
    for (const [station, j] of this.jobs) {
      const need = j.st === 0 ? STATION_MS.hand : j.st === 1 ? STATION_MS.cook : j.st === 2 ? STATION_MS.burn : 1;
      out.push(STATIONS.indexOf(station), j.dish, j.st, Math.min(100, Math.round((j.t / need) * 100)));
    }
    return out;
  }
}
