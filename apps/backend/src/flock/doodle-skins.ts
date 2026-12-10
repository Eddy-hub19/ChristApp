/** Платные скины овечки в «Дудле»: ключи те же, что в web (doodleSkins.ts). Цена - в рубинах. */
export const DOODLE_SKIN_PRICE = 20;
export const DOODLE_SKIN_KEYS = ['santa', 'royal', 'galaxy'] as const;
export type DoodleSkinKey = (typeof DOODLE_SKIN_KEYS)[number];

export function isDoodleSkinKey(value: unknown): value is DoodleSkinKey {
  return typeof value === 'string' && (DOODLE_SKIN_KEYS as readonly string[]).includes(value);
}
