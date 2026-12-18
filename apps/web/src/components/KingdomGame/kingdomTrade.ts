/**
 * Глава 28: международная торговля с королевством курочек. ЗЕРКАЛО серверного kingdom.trade.ts (тест kingdomTrade.test.ts сверяет совпадение): ассортимент, цены,
 * лимиты, детерминированная ротация редких товаров. Чистые функции и константы без состояния комнаты.
 *
 * Валюта - ТОЛЬКО золотые слитки `B`. Слитки и золотая руда в ассортименте не участвуют (не продаются и не покупаются), с рубинами не связаны.
 * Цены целые, торгуем партиями (`lot` штук): покупка одной партии стоит `buy` слитков, продажа - `sell` (строго меньше).
 * Запасы и лимиты приёма считаются за период (игровые сутки): `used` купленных/проданных партий, в новый период всё восстанавливается.
 */

/** Сколько партий можно заказать за одну сделку. */
export const TRADE_MAX_QTY = 50;
/** Период обновления ассортимента, мс игрового времени: одни игровые сутки (CLOCK.dayMs = 12 минут реального времени). Дублируем число, чтобы файл не зависел от config. */
export const TRADE_PERIOD_MS = 720_000;
/** Сколько редких товаров из шести в наличии в этом периоде. */
export const TRADE_RARE_SLOTS = 3;
/** Минимальный спред: цена продажи не выше 60% цены покупки. */
export const TRADE_MIN_SPREAD_PCT = 40;
/** Валюта сделок. */
export const TRADE_CURRENCY = 'B';

export interface TradeGood {
  /** Код предмета склада. */
  code: string;
  /** Штук в партии. */
  lot: number;
  /** Цена покупки партии, слитков. */
  buy: number;
  /** Цена продажи партии игроком, слитков (0 - не покупаем у игрока). */
  sell: number;
  /** Запас партий на период (покупка). */
  stock: number;
  /** Лимит приёма партий от игрока на период. */
  intake: number;
  /** Редкий товар: в наличии только часть периодов (ротация). */
  rare: boolean;
}

/** Порядок = id товара, ТОЛЬКО дописывать в конец (id уходит в протокол). */
export const TRADE_GOODS: readonly TradeGood[] = [
  { code: 'w', lot: 50, buy: 5, sell: 1, stock: 12, intake: 4, rare: false },
  { code: 's', lot: 25, buy: 5, sell: 1, stock: 10, intake: 4, rare: false },
  { code: 'i', lot: 10, buy: 4, sell: 1, stock: 8, intake: 3, rare: false },
  { code: 'f', lot: 25, buy: 5, sell: 1, stock: 8, intake: 3, rare: false },
  { code: 'l', lot: 10, buy: 4, sell: 1, stock: 6, intake: 2, rare: false },
  { code: 'e', lot: 50, buy: 5, sell: 1, stock: 6, intake: 2, rare: false },
  /** Редкие (только покупка): аптечка, лечебный отвар, бинт, уха, казан, пачка стрел. */
  { code: 'K', lot: 1, buy: 6, sell: 0, stock: 4, intake: 0, rare: true },
  { code: 'D', lot: 2, buy: 6, sell: 0, stock: 5, intake: 0, rare: true },
  { code: 'Y', lot: 3, buy: 4, sell: 0, stock: 6, intake: 0, rare: true },
  { code: 'x', lot: 4, buy: 6, sell: 0, stock: 4, intake: 0, rare: true },
  { code: 'z', lot: 1, buy: 10, sell: 0, stock: 2, intake: 0, rare: true },
  { code: 'n', lot: 20, buy: 3, sell: 0, stock: 5, intake: 0, rare: true },
];
export const TRADE_N = TRADE_GOODS.length;
/** Индексы редких товаров. */
export const TRADE_RARE: readonly number[] = TRADE_GOODS.map((g, i) => (g.rare ? i : -1)).filter((i) => i >= 0);
/** Индексы товаров, которые принимаем у игрока. */
export const TRADE_SELLABLE: readonly number[] = TRADE_GOODS.map((g, i) => (g.sell > 0 ? i : -1)).filter((i) => i >= 0);

/** Уровни торгового статуса по обороту (слитков): ни разу не торговали, партнёр, надёжный партнёр, почётный партнёр. Цен не меняет. */
export const TRADE_STATUS_AT: readonly number[] = [1, 50, 200];
export const tradeStatus = (turnover: number): number => TRADE_STATUS_AT.reduce((n, at) => (turnover >= at ? n + 1 : n), 0);

/** Номер периода по игровому времени. */
export const tradePeriodOf = (clockMs: number): number => Math.max(0, Math.floor(clockMs / TRADE_PERIOD_MS));
/** Сколько мс игрового времени до следующего обновления ассортимента. */
export const tradeLeftMs = (clockMs: number): number => TRADE_PERIOD_MS - (((clockMs % TRADE_PERIOD_MS) + TRADE_PERIOD_MS) % TRADE_PERIOD_MS);

/** Целочисленный хэш (seed, ключ): детерминирован, одинаков на сервере и клиенте. */
export function tradeHash(seed: number, key: number): number {
  let h = ((seed | 0) ^ Math.imul((key | 0) + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Какие редкие товары (id) в наличии в периоде: `TRADE_RARE_SLOTS` с наименьшими ключами, по возрастанию id. */
export function tradeRotation(seed: number, period: number): number[] {
  return TRADE_RARE.map((id) => ({ id, k: tradeHash(seed, period * 64 + id) }))
    .sort((a, b) => a.k - b.k || a.id - b.id)
    .slice(0, TRADE_RARE_SLOTS)
    .map((x) => x.id)
    .sort((a, b) => a - b);
}

/** Товар в продаже в этом периоде (обычные - всегда, редкие - по ротации). */
export const tradeInStock = (seed: number, period: number, id: number): boolean => id >= 0 && id < TRADE_N && (!TRADE_GOODS[id].rare || tradeRotation(seed, period).includes(id));
