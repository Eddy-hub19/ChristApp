/** Что может показываться в промо-плашках над списком чатов. Слева - игры, справа - разделы приложения и те же игры. */
export const PROMO_LEFT_IDS = ['kingdom', 'snow'] as const;
export const PROMO_RIGHT_IDS = ['cinema', 'bible', 'memorize', 'music', ...PROMO_LEFT_IDS] as const;

/** Широкая плашка над двумя маленькими: одна на выбор или никакой. */
export const PROMO_TOP_IDS = ['none', 'day', 'night'] as const;

export interface PromoCardsConfig {
  left: string[];
  right: string[];
  top: string;
}

export const PROMO_DEFAULT: PromoCardsConfig = { left: ['kingdom', 'snow'], right: ['cinema'], top: 'day' };

const uniqueAllowed = (value: unknown, allowed: readonly string[]): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((v): v is string => typeof v === 'string' && allowed.includes(v)))]
    : [];

const isTopId = (v: unknown): v is string => (PROMO_TOP_IDS as readonly unknown[]).includes(v);

/** Чистит конфиг: только известные id без повторов, порядок как в списке; пустая сторона - значение по умолчанию. */
export function normalizePromoCards(raw: unknown): PromoCardsConfig {
  const v = (raw && typeof raw === 'object' ? raw : {}) as { left?: unknown; right?: unknown; top?: unknown };
  const left = uniqueAllowed(v.left, PROMO_LEFT_IDS);
  const right = uniqueAllowed(v.right, PROMO_RIGHT_IDS);
  return {
    left: left.length ? left : [...PROMO_DEFAULT.left],
    right: right.length ? right : [...PROMO_DEFAULT.right],
    top: isTopId(v.top) ? v.top : PROMO_DEFAULT.top,
  };
}

/** Из админки принимаем только массивы строк (неизвестные id отвергаем, а не молча выбрасываем). */
export function isValidPromoCards(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const v = raw as { left?: unknown; right?: unknown; top?: unknown };
  const ok = (a: unknown, allowed: readonly string[]) =>
    Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === 'string' && allowed.includes(x));
  // top может не прислать админка, открытая до обновления.
  return ok(v.left, PROMO_LEFT_IDS) && ok(v.right, PROMO_RIGHT_IDS) && (v.top === undefined || isTopId(v.top));
}
