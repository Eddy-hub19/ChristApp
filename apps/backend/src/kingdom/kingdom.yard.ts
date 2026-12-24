/**
 * Верфь бухты (глава 10): очередь изготовления корабельных материалов, готовое у верфи и склад верфи.
 * Работа идёт по игровому времени комнаты, пока верфь построена. Корабелы (профессия 9) ускоряют очередь и сами носят готовое на склад.
 * Класс не знает про комнату: нужное берёт через `YardHost`, поэтому проверяется без сети и таймеров.
 */
import { SHIP_CODES, YARD, YARD_RECIPES, type ShipCode } from './kingdom.block2';

export type YardResult = 'ok' | 'bad' | 'cap' | 'poor' | 'none';

export interface YardHost {
  /** Верфь построена (очередь работает только тогда). */
  yardBuilt(): boolean;
  /** Склад верфи построен (носить и складывать можно только на него). */
  depotBuilt(): boolean;
  /** Остаток сырья на общем складе и его списание. */
  stock(code: string): number;
  setStock(code: string, n: number): void;
  /** Суммарный вес бригады корабелов (0 - ночью и без корабелов). */
  crew(): number;
  /** Состояние изменилось: сохранить и разослать. */
  touch(): void;
}

export interface PersistedYard {
  /** Очередь: плоский список [рецепт, партий, ...]. */
  q?: number[];
  /** Прогресс текущей партии, мс. */
  p?: number;
  /** Готово у верфи, по порядку SHIP_CODES. */
  y?: number[];
  /** Склад верфи, по порядку SHIP_CODES. */
  d?: number[];
}

const zero = (): number[] => SHIP_CODES.map(() => 0);
const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
const clampInt = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

export class Shipyard {
  /** Очередь партий: рецепт и сколько ещё партий. */
  queue: { r: number; n: number }[] = [];
  /** Прогресс текущей партии, мс (в единицах базовой скорости). */
  p = 0;
  ready: number[] = zero();
  depot: number[] = zero();
  private haul = 0;
  private syncAt = 0;

  constructor(private readonly host: YardHost) {}

  static restore(host: YardHost, s?: PersistedYard): Shipyard {
    const y = new Shipyard(host);
    if (!s || typeof s !== 'object') return y;
    if (Array.isArray(s.q)) {
      let left: number = YARD.queueMax;
      for (let i = 0; i + 1 < s.q.length && left > 0; i += 2) {
        const r = s.q[i];
        const n = Math.min(left, clampInt(s.q[i + 1], YARD.queueMax));
        if (n > 0 && Number.isInteger(r) && YARD_RECIPES[r]) {
          y.queue.push({ r, n });
          left -= n;
        }
      }
    }
    const rd = Array.isArray(s.y) ? s.y : [];
    const dp = Array.isArray(s.d) ? s.d : [];
    let rLeft: number = YARD.readyMax;
    let dLeft: number = YARD.depotCap;
    SHIP_CODES.forEach((_, i) => {
      y.ready[i] = Math.min(rLeft, clampInt(rd[i], YARD.readyMax));
      rLeft -= y.ready[i];
      y.depot[i] = Math.min(dLeft, clampInt(dp[i], YARD.depotCap));
      dLeft -= y.depot[i];
    });
    y.p = y.queue.length ? Math.max(0, Math.min(YARD_RECIPES[y.queue[0].r].ms, typeof s.p === 'number' && Number.isFinite(s.p) ? s.p : 0)) : 0;
    return y;
  }

  touched(): boolean {
    return this.queue.length > 0 || sum(this.ready) > 0 || sum(this.depot) > 0;
  }

  serialize(): PersistedYard | undefined {
    if (!this.touched()) return undefined;
    return {
      q: this.queue.flatMap((e) => [e.r, e.n]),
      p: this.queue.length ? Math.round(this.p) : undefined,
      y: sum(this.ready) ? [...this.ready] : undefined,
      d: sum(this.depot) ? [...this.depot] : undefined,
    };
  }

  /** Строка для клиента: [прогресс, готово x4, склад x4, рецепт, партий, ...]. */
  row(): number[] {
    return [Math.round(this.p), ...this.ready, ...this.depot, ...this.queue.flatMap((e) => [e.r, e.n])];
  }

  queued(): number {
    return this.queue.reduce((n, e) => n + e.n, 0);
  }

  readyTotal(): number {
    return sum(this.ready);
  }

  depotTotal(): number {
    return sum(this.depot);
  }

  depotOf(code: string): number {
    const i = (SHIP_CODES as readonly string[]).indexOf(code);
    return i < 0 ? 0 : this.depot[i];
  }

  /** Скорость очереди: 1 - один игрок без бригады. */
  rate(): number {
    return 1 + YARD.speedPerCrew * this.host.crew();
  }

  /** Заказ: сырьё на все партии списывается сразу (всё или ничего), партии встают в очередь. */
  order(recipe: unknown, count: unknown): YardResult {
    if (typeof recipe !== 'number' || !Number.isInteger(recipe) || typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > YARD.maxBatch) return 'bad';
    const rc = YARD_RECIPES[recipe];
    if (!rc || !this.host.yardBuilt()) return 'bad';
    if (this.queued() + count > YARD.queueMax) return 'cap';
    for (const [c, n] of Object.entries(rc.inp)) if (this.host.stock(c) < n * count) return 'poor';
    for (const [c, n] of Object.entries(rc.inp)) this.host.setStock(c, this.host.stock(c) - n * count);
    const last = this.queue[this.queue.length - 1];
    if (last && last.r === recipe) last.n += count;
    else this.queue.push({ r: recipe, n: count });
    this.host.touch();
    return 'ok';
  }

  /** Забрать готовое у верфи в рюкзак: возвращает коды (по одному на предмет) не больше `room`. */
  take(code: unknown, want: unknown, room: number): { res: YardResult; items: ShipCode[] } {
    const i = (SHIP_CODES as readonly string[]).indexOf(code as string);
    if (i < 0 || typeof want !== 'number' || !Number.isFinite(want) || want < 1) return { res: 'bad', items: [] };
    if (this.ready[i] <= 0) return { res: 'none', items: [] };
    if (room <= 0) return { res: 'cap', items: [] };
    const n = Math.min(this.ready[i], room, Math.floor(want));
    this.ready[i] -= n;
    this.host.touch();
    return { res: 'ok', items: Array.from({ length: n }, () => SHIP_CODES[i]) };
  }

  /** Положить на склад верфи: принимает только корабельные коды, пока есть место. Возвращает, сколько принял из `items` (по порядку). */
  store(items: readonly string[]): { res: YardResult; taken: number } {
    if (!this.host.depotBuilt()) return { res: 'bad', taken: 0 };
    let free = YARD.depotCap - sum(this.depot);
    let taken = 0;
    let any = false;
    for (const c of items) {
      const i = (SHIP_CODES as readonly string[]).indexOf(c);
      if (i < 0) continue;
      any = true;
      if (free <= 0) break;
      this.depot[i]++;
      free--;
      taken++;
    }
    if (taken > 0) this.host.touch();
    return { res: taken > 0 ? 'ok' : any ? 'cap' : 'none', taken };
  }

  /** Достать со склада верфи в рюкзак (вернуть лишнее). */
  withdraw(code: unknown, want: unknown, room: number): { res: YardResult; items: ShipCode[] } {
    const i = (SHIP_CODES as readonly string[]).indexOf(code as string);
    if (i < 0 || typeof want !== 'number' || !Number.isFinite(want) || want < 1) return { res: 'bad', items: [] };
    if (this.depot[i] <= 0) return { res: 'none', items: [] };
    if (room <= 0) return { res: 'cap', items: [] };
    const n = Math.min(this.depot[i], room, Math.floor(want));
    this.depot[i] -= n;
    this.host.touch();
    return { res: 'ok', items: Array.from({ length: n }, () => SHIP_CODES[i]) };
  }

  /** Расход со склада верфи на постройку корабля (всё или ничего). */
  spend(need: Partial<Record<ShipCode, number>>): boolean {
    for (const c of SHIP_CODES) if (this.depot[SHIP_CODES.indexOf(c)] < (need[c] ?? 0)) return false;
    for (const c of SHIP_CODES) this.depot[SHIP_CODES.indexOf(c)] -= need[c] ?? 0;
    this.host.touch();
    return true;
  }

  /** Шаг по игровому времени `dt` (мс): очередь, затем перенос готового корабелами. `now` - время комнаты для редких рассылок. */
  step(dt: number, now: number) {
    if (!this.host.yardBuilt()) return;
    let changed = false;
    if (this.queue.length) {
      const head = this.queue[0];
      const rc = YARD_RECIPES[head.r];
      const i = SHIP_CODES.indexOf(rc.code);
      // на выходе нет места: очередь ждёт, пока освободят (игрок заберёт или корабелы унесут)
      if (sum(this.ready) + rc.out <= YARD.readyMax) {
        this.p += dt * this.rate();
        if (this.p >= rc.ms) {
          this.p = 0;
          this.ready[i] += rc.out;
          head.n--;
          if (head.n <= 0) this.queue.shift();
          changed = true;
        }
      }
    }
    const crew = this.host.crew();
    if (crew > 0 && this.host.depotBuilt() && sum(this.ready) > 0 && sum(this.depot) < YARD.depotCap) {
      this.haul += (dt / 1000) * YARD.haulPerCrew * crew;
      while (this.haul >= 1 && sum(this.ready) > 0 && sum(this.depot) < YARD.depotCap) {
        const i = this.ready.findIndex((n) => n > 0);
        this.ready[i]--;
        this.depot[i]++;
        this.haul--;
        changed = true;
      }
      if (this.haul > 4) this.haul = 4;
    } else this.haul = 0;
    if (changed) {
      this.syncAt = now + 4000;
      this.host.touch();
    } else if (this.queue.length && now >= this.syncAt) {
      // редкая сверка прогресса для клиентов (полоса прогресса идёт по прошлому значению и скорости)
      this.syncAt = now + 4000;
      this.host.touch();
    }
  }
}
