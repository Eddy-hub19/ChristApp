import { DEFAULT_DESIGN_BACKGROUND, SCENE_BACKGROUNDS, type DesignBackgroundId } from "@/lib/designBackground";

/** Платные спецфоны (за смарагды): ровно ведущие scene-* из SCENE_BACKGROUNDS; «Хатинка» (scene-hut) и простые фоны бесплатны. Сервер: backend/src/backgrounds. */
export const PAID_BACKGROUNDS: readonly string[] = SCENE_BACKGROUNDS;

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
