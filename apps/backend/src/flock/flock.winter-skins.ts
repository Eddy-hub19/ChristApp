/**
 * Коллекция «Зимняя сказка 2027» (83-92): праздничные скины, общие для «Отары» и королевства.
 * Продажу коллекции, отдельные скины и цены админ меняет из панели (AppSetting `flockWinterSkins`); купленное остаётся всегда.
 */
export const WINTER_SKIN_IDS: readonly number[] = [83, 84, 85, 86, 87, 88, 89, 90, 91, 92];
export const isWinterSkin = (id: number) => WINTER_SKIN_IDS.includes(id);

/** Цены по умолчанию, рубины: один раз за обе игры (диапазон праздничных скинов королевства). */
export const WINTER_SKIN_PRICES: Readonly<Record<number, number>> = {
  83: 300, // Санта
  84: 250, // Пингвин
  85: 300, // Белый медведь
  86: 350, // Полярный лис
  87: 350, // Снежная сова
  88: 250, // Эльф
  89: 400, // Снегурочка
  90: 400, // Щелкунчик
  91: 300, // Полярник
  92: 500, // Фейерверк
};
export const WINTER_PRICE_MAX = 100_000;

export interface WinterShop {
  enabled: boolean;
  /** Отдельные скины, снятые с продажи. */
  off: number[];
  prices: Record<number, number>;
}

/** Действующие настройки (один процесс сервера): грузятся из БД при старте и после сохранения в админке. */
let shop: WinterShop = { enabled: true, off: [], prices: { ...WINTER_SKIN_PRICES } };

export function parseWinterShop(raw: unknown): WinterShop {
  const v = (raw && typeof raw === 'object' ? raw : {}) as { enabled?: unknown; off?: unknown; prices?: Record<string, unknown> };
  const prices: Record<number, number> = { ...WINTER_SKIN_PRICES };
  for (const id of WINTER_SKIN_IDS) {
    const n = v.prices?.[id];
    if (typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= WINTER_PRICE_MAX) prices[id] = n;
  }
  return {
    enabled: v.enabled !== false,
    off: Array.isArray(v.off) ? WINTER_SKIN_IDS.filter((id) => (v.off as unknown[]).includes(id)) : [],
    prices,
  };
}

export const winterShop = (): WinterShop => shop;
export const setWinterShop = (next: WinterShop) => {
  shop = next;
};
export const winterForSale = (id: number) => shop.enabled && !shop.off.includes(id);
export const winterPrice = (id: number) => shop.prices[id];
