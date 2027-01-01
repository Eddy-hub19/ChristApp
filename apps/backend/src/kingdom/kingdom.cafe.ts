/**
 * Кафе в Варрене: состояние и экономика (глава 13). Станции, грядки и переноска - в комнате, геометрия - в `kingdom.cafe.layout.ts`.
 * Валюта - монеты кроликов, не рубины. Все числа в `CAFE` ЧЕРНОВЫЕ и ждут владельца.
 */
export const CAFE = {
  /** Подглава, с которой кафе доступно (после расследования). Остаётся открытым и дальше. */
  from: 59,
  shipPrice: 600,
  /** Стоимость этапов стройки 1..3: пол и стойка, кухня, зал. Всего 60 дерева и 40 камня. */
  stages: [{ wood: 20, stone: 20 }, { wood: 20, stone: 10 }, { wood: 20, stone: 10 }],
  tables: 4,
  cap: 99,
  walkMs: 4_000,
  eatMs: 8_000,
  solo: { guests: 2, everyMs: 20_000, patienceMs: 90_000 },
  coop: { guests: 4, everyMs: 12_000, patienceMs: 60_000 },
  tipMax: 4,
  /** 4 блюда сразу, дальше +2 за каждые 10 гостей. */
  startDishes: 4,
  dishStep: 2,
  guestStep: 10,
} as const;

export const INGREDIENTS = ['carrot', 'cabbage', 'greens', 'mushroom', 'flour', 'water', 'apple', 'berry'] as const;
export type Ingredient = (typeof INGREDIENTS)[number];
export type CafeCode = Ingredient | 'wood' | 'stone';

/** Номер блюда - место в списке, он же порядок открытия. */
export const DISHES: readonly { key: string; price: number; needs: Partial<Record<Ingredient, number>> }[] = [
  { key: 'carrotSalad', price: 8, needs: { carrot: 1, cabbage: 1, greens: 1 } },
  { key: 'berryJuice', price: 8, needs: { berry: 2, water: 1 } },
  { key: 'herbTea', price: 8, needs: { greens: 1, water: 1 } },
  { key: 'applePie', price: 14, needs: { flour: 1, apple: 2 } },
  { key: 'mushroomSoup', price: 12, needs: { mushroom: 2, water: 1 } },
  { key: 'bread', price: 10, needs: { flour: 2, water: 1 } },
  { key: 'vegStew', price: 14, needs: { carrot: 1, cabbage: 1, mushroom: 1 } },
  { key: 'carrotPie', price: 16, needs: { flour: 1, carrot: 2 } },
  { key: 'berryPancakes', price: 18, needs: { flour: 1, berry: 2 } },
  { key: 'carrotJuice', price: 10, needs: { carrot: 2 } },
];

/** `st`: 0 идёт к столу, 1 ждёт заказ, 2 ест, 3 грязный стол (гость ушёл и заплатил). */
export interface CafeGuest { id: number; table: number; dish: number; st: 0 | 1 | 2 | 3; until: number; tip: number }

export interface PersistedCafe {
  st: number;
  inv: Partial<Record<CafeCode, number>>;
  /** Готовые блюда на раздаче по номерам: переживают переподключение. */
  ready: number[];
  /** `until` хранится остатком в мс: время комнаты после рестарта начинается заново. */
  g: CafeGuest[];
  coins: number;
  served: number;
  bought?: 1;
  id: number;
}

export class Cafe {
  stage = 0;
  inv: Partial<Record<CafeCode, number>> = {};
  ready: number[] = DISHES.map(() => 0);
  guests: CafeGuest[] = [];
  coins = 0;
  served = 0;
  bought = false;
  dirty = false;
  private nextId = 1;
  private nextAt = 0;

  have(code: CafeCode): number {
    return this.inv[code] ?? 0;
  }

  /** Положить на склад; возвращает, сколько поместилось. */
  add(code: CafeCode, n: number): number {
    const fit = Math.max(0, Math.min(Math.floor(n), CAFE.cap - this.have(code)));
    if (fit) {
      this.inv[code] = this.have(code) + fit;
      this.dirty = true;
    }
    return fit;
  }

  take(code: CafeCode, n: number): boolean {
    if (n <= 0 || this.have(code) < n) return false;
    this.inv[code] = this.have(code) - n;
    this.dirty = true;
    return true;
  }

  /** Следующий этап стройки, если хватает дерева и камня. */
  build(): boolean {
    const cost = CAFE.stages[this.stage];
    if (!cost || this.have('wood') < cost.wood || this.have('stone') < cost.stone) return false;
    this.take('wood', cost.wood);
    this.take('stone', cost.stone);
    this.stage++;
    return true;
  }

  get opened(): boolean {
    return this.stage >= CAFE.stages.length;
  }

  unlocked(): number {
    return Math.min(DISHES.length, CAFE.startDishes + Math.floor(this.served / CAFE.guestStep) * CAFE.dishStep);
  }

  /** Все продукты на месте - списывает их и кладёт готовое блюдо на раздачу. */
  cook(dish: number): boolean {
    const d = DISHES[dish];
    if (!this.opened || !d || dish >= this.unlocked() || this.ready[dish] >= CAFE.cap) return false;
    const needs = Object.entries(d.needs) as [Ingredient, number][];
    if (needs.some(([code, n]) => this.have(code) < n)) return false;
    for (const [code, n] of needs) this.take(code, n);
    this.ready[dish]++;
    return true;
  }

  serve(guestId: number, now: number, solo: boolean): boolean {
    const g = this.guests.find((x) => x.id === guestId);
    if (!g || g.st !== 1 || !this.ready[g.dish]) return false;
    this.ready[g.dish]--;
    const patience = (solo ? CAFE.solo : CAFE.coop).patienceMs;
    g.tip = Math.max(0, Math.min(CAFE.tipMax, Math.ceil((CAFE.tipMax * (g.until - now)) / patience)));
    g.st = 2;
    g.until = now + CAFE.eatMs;
    this.dirty = true;
    return true;
  }

  clean(guestId: number): boolean {
    const i = this.guests.findIndex((x) => x.id === guestId && x.st === 3);
    if (i < 0) return false;
    this.guests.splice(i, 1);
    this.dirty = true;
    return true;
  }

  buyShip(): boolean {
    if (this.bought || this.coins < CAFE.shipPrice) return false;
    this.coins -= CAFE.shipPrice;
    this.bought = true;
    this.dirty = true;
    return true;
  }

  /**
   * Гости: приходят днём на свободные столы, ждут, едят и платят - один раз, на переходе «ест» → «грязный стол».
   * Не дождавшийся уходит без штрафа; ночью новых нет, а ждущие расходятся.
   */
  step(now: number, night: boolean, solo: boolean, rand: () => number = Math.random): void {
    if (!this.opened) return;
    const mode = solo ? CAFE.solo : CAFE.coop;
    for (const g of [...this.guests]) {
      if (g.st === 3) continue;
      if (night && g.st !== 2) this.leave(g);
      else if (now < g.until) continue;
      else if (g.st === 0) {
        g.st = 1;
        g.until = now + mode.patienceMs;
      } else if (g.st === 1) this.leave(g);
      else {
        this.coins += DISHES[g.dish].price + g.tip;
        this.served++;
        g.st = 3;
      }
      this.dirty = true;
    }
    if (night || now < this.nextAt) return;
    if (this.guests.filter((g) => g.st !== 3).length >= mode.guests) return;
    const free = Array.from({ length: CAFE.tables }, (_, i) => i).filter((i) => !this.guests.some((g) => g.table === i));
    if (!free.length) return;
    this.guests.push({ id: this.nextId++, table: free[0], dish: Math.floor(rand() * this.unlocked()), st: 0, until: now + CAFE.walkMs, tip: 0 });
    this.nextAt = now + mode.everyMs;
    this.dirty = true;
  }

  private leave(g: CafeGuest) {
    this.guests.splice(this.guests.indexOf(g), 1);
  }

  /** Для клиента (событие `cf`). */
  view(now: number) {
    return {
      st: this.stage,
      inv: this.inv,
      ready: this.ready,
      g: this.guests.map((g) => ({ id: g.id, table: g.table, dish: g.dish, st: g.st, left: Math.max(0, Math.round(g.until - now)) })),
      coins: this.coins,
      served: this.served,
      open: this.unlocked(),
      price: CAFE.shipPrice,
      bought: this.bought ? 1 : 0,
    };
  }

  serialize(now: number): PersistedCafe | undefined {
    if (!this.stage && !Object.keys(this.inv).length) return undefined;
    return {
      st: this.stage,
      inv: { ...this.inv },
      ready: [...this.ready],
      g: this.guests.map((g) => ({ ...g, until: Math.max(0, Math.round(g.until - now)) })),
      coins: this.coins,
      served: this.served,
      bought: this.bought ? 1 : undefined,
      id: this.nextId,
    };
  }

  /** `until` у гостей здесь отсчитан от нуля времени новой комнаты. */
  static restore(p?: PersistedCafe): Cafe {
    const c = new Cafe();
    if (!p) return c;
    c.stage = p.st;
    c.inv = { ...p.inv };
    c.ready = DISHES.map((_, i) => p.ready?.[i] ?? 0);
    c.guests = (p.g ?? []).map((g) => ({ ...g }));
    c.coins = p.coins;
    c.served = p.served;
    c.bought = p.bought === 1;
    c.nextId = p.id;
    return c;
  }
}
