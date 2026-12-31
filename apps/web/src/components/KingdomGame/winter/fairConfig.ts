/** Зеркало backend/src/kingdom/kingdom.fair.ts и kingdom.sleigh.ts: места, цены и номера товаров должны совпадать. */
export const STALLS: readonly (readonly [number, number])[] = [[1290, 940], [1350, 880], [1410, 820], [1470, 760]];
export const STALL_REACH = 75;
/** Порядок = id товара: лавка и цена. */
export const FAIR_GOODS: readonly { stall: number; cost: Readonly<Record<string, number>> }[] = [
  { stall: 0, cost: { w: 4 } }, { stall: 0, cost: { w: 4 } }, { stall: 0, cost: { w: 3, i: 2 } }, { stall: 0, cost: { w: 3 } },
  { stall: 1, cost: { f: 2 } }, { stall: 1, cost: { f: 3 } }, { stall: 1, cost: { f: 3 } }, { stall: 1, cost: { f: 2 } }, { stall: 1, cost: { f: 4 } },
  { stall: 2, cost: { w: 2, f: 2 } }, { stall: 2, cost: { w: 2, f: 2 } }, { stall: 2, cost: { w: 2, f: 2 } }, { stall: 2, cost: { w: 2, f: 4 } },
  { stall: 3, cost: { w: 12, i: 3 } }, { stall: 3, cost: { w: 30, i: 6 } }, { stall: 3, cost: { w: 3 } }, { stall: 3, cost: { f: 3 } }, { stall: 3, cost: { w: 4 } },
];
export const ITEM = { toy: 0, garland: 1, star: 2, wreath: 3, gift: 9, skis: 13, sleigh: 14, hat: 15, broom: 17 } as const;
export const GIFT_COLORS = 4;
export const GIFT_RANGE = 110;
export const DECOR_ITEM: Readonly<Record<number, number>> = { 0: ITEM.garland, 1: ITEM.wreath, 5: ITEM.toy, 6: ITEM.star };

export const SLEIGH = { rope: 62, ropeMax: 104, reach: 80, cargo: 30, pull: [0.95, 0.9, 0.84] as const } as const;
export const AURORA_MS = 150_000;
