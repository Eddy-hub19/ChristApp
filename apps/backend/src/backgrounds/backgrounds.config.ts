/**
 * Платні фони застосунку: ілюстровані scene-* (за смарагди) і градієнти grad-* (за рубіни). Ціна - ЄДИНЕ місце, де її міняємо (клієнт бере її з відповіді /backgrounds).
 * Безкоштовні для всіх: «Нічна хатинка», «Місячне озеро» і прості фони (plum, night, forest, desert) - їх тут немає.
 * Адмін (isAdminDashboardUsername) отримує всі фони безкоштовно. Дзеркало списку id: web/src/lib/designBackground.ts (SCENE_BACKGROUNDS, GRADIENT_BACKGROUNDS).
 */
export const BACKGROUND_PRICE_EMERALDS = 10;
/** Ціна градієнтного фону (grad-*) у рубінах. */
export const BACKGROUND_PRICE_RUBIES = 200;

export const PAID_BACKGROUND_IDS = [
  'scene-forest',
  'scene-sunset',
  'scene-night',
  'scene-sky',
  'scene-lavender',
  'scene-desert',
  'scene-sea',
  'scene-mountains',
  'scene-autumn',
  'scene-winter',
  'grad-morning-sky',
  'grad-peach-dawn',
  'grad-lavender',
  'grad-mint',
  'grad-sea-breeze',
  'grad-azure',
  'grad-golden-dawn',
  'grad-rose-pearl',
  'grad-amethyst',
  'grad-twilight',
  'grad-lagoon',
  'grad-ruby-sunset',
] as const;
export type PaidBackgroundId = (typeof PAID_BACKGROUND_IDS)[number];

export const isPaidBackgroundId = (v: unknown): v is PaidBackgroundId =>
  typeof v === 'string' && (PAID_BACKGROUND_IDS as readonly string[]).includes(v);

export const isRubyBackground = (id: PaidBackgroundId): boolean => id.startsWith('grad-');
