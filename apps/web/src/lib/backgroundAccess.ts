import { DEFAULT_DESIGN_BACKGROUND, GRADIENT_BACKGROUNDS, SCENE_BACKGROUNDS, type DesignBackgroundId } from "@/lib/designBackground";

/** Платные фоны: scene-* (за смарагды) и grad-* (за рубины); «Ночная хижина», «Лунное озеро» и простые фоны бесплатны. Сервер: backend/src/backgrounds. */
export const PAID_BACKGROUNDS: readonly string[] = [...SCENE_BACKGROUNDS, ...GRADIENT_BACKGROUNDS];

export const isPaidBackground = (id: string): boolean => PAID_BACKGROUNDS.includes(id);

/** Можно ли включить фон: бесплатный - всем, платный - если куплен или это админ. */
export function canUseBackground(id: string, owned: readonly string[], admin: boolean): boolean {
  if (!isPaidBackground(id)) return true;
  return admin || owned.includes(id);
}

/** Какой фон оставить, если сохранённый недоступен (не куплен): фон по умолчанию. */
export function backgroundOrDefault(id: string, owned: readonly string[], admin: boolean): DesignBackgroundId | null {
  return canUseBackground(id, owned, admin) ? null : DEFAULT_DESIGN_BACKGROUND;
}
