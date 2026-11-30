/**
 * Платні спеціальні фони застосунку (ілюстровані, scene-*). Ціна - ЄДИНЕ місце, де її міняємо (клієнт бере її з відповіді /backgrounds).
 * Безкоштовні для всіх: «Хатинка під снігом» (scene-hut) і прості фони (plum, night, forest, desert) - їх тут немає.
 * Адмін (isAdminDashboardUsername) отримує всі фони безкоштовно. Дзеркало списку id: web/src/lib/designBackground.ts (SCENE_BACKGROUNDS).
 */
export const BACKGROUND_PRICE_EMERALDS = 10;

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
] as const;
export type PaidBackgroundId = (typeof PAID_BACKGROUND_IDS)[number];

export const isPaidBackgroundId = (v: unknown): v is PaidBackgroundId =>
  typeof v === 'string' && (PAID_BACKGROUND_IDS as readonly string[]).includes(v);
