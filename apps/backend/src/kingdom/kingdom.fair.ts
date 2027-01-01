/** Рождественская ярмарка: места лавок и товары. Клиент повторяет это в winter/config.ts. Платят ресурсами склада и рюкзака. */

/** Лавки стоят в ряд восточнее площади, между рынком и плавильней: украшения, угощения, подарки, снаряжение. */
export const STALLS: readonly (readonly [number, number])[] = [[1290, 940], [1350, 880], [1410, 820], [1470, 760]];
export const STALL_REACH = 75;
export const inFair = (x: number, y: number, pad = 0) => STALLS.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 46 + pad);

/** Порядок = id товара, только дописывать в конец (id лежит в сохранении). */
export const FAIR_GOODS: readonly { stall: number; cost: Readonly<Record<string, number>> }[] = [
  { stall: 0, cost: { w: 4 } }, // 0 ёлочная игрушка
  { stall: 0, cost: { w: 4 } }, // 1 гирлянда
  { stall: 0, cost: { w: 3, i: 2 } }, // 2 звезда
  { stall: 0, cost: { w: 3 } }, // 3 венок
  { stall: 1, cost: { f: 2 } }, // 4 горячий чай
  { stall: 1, cost: { f: 3 } }, // 5 какао
  { stall: 1, cost: { f: 3 } }, // 6 пряник
  { stall: 1, cost: { f: 2 } }, // 7 мандарин
  { stall: 1, cost: { f: 4 } }, // 8 печенье
  { stall: 2, cost: { w: 2, f: 2 } }, // 9..12 подарочные коробки: красная, синяя, зелёная, золотая
  { stall: 2, cost: { w: 2, f: 2 } },
  { stall: 2, cost: { w: 2, f: 2 } },
  { stall: 2, cost: { w: 2, f: 4 } },
  { stall: 3, cost: { w: 12, i: 3 } }, // 13 расписные лыжи
  { stall: 3, cost: { w: 30, i: 6 } }, // 14 пассажирские сани
  { stall: 3, cost: { w: 3 } }, // 15 шляпа снеговику
  { stall: 3, cost: { f: 3 } }, // 16 шарф снеговику
  { stall: 3, cost: { w: 4 } }, // 17 метла снеговику
];
export const ITEM = { toy: 0, garland: 1, star: 2, wreath: 3, gift: 9, skis: 13, sleigh: 14, hat: 15, broom: 17 } as const;
export const TREATS = [4, 8] as const;
export const GIFT_COLORS = 4;
export const ITEM_MAX = 20;
export const TREAT_MS = 9000;
export const GIFT_RANGE = 110;
/** Вид украшения на земле -> товар ярмарки, из которого его ставят. 5 и 6 бывают только с ярмарки. */
export const DECOR_ITEM: Readonly<Record<number, number>> = { 0: ITEM.garland, 1: ITEM.wreath, 5: ITEM.toy, 6: ITEM.star };
/** Что может оказаться внутри подарка. */
export const SURPRISES = [ITEM.toy, ITEM.star, ITEM.wreath, ITEM.garland] as const;
