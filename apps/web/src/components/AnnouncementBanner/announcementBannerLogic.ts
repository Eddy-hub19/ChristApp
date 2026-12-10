export type ActiveAnnouncement = { id: string; text: string; title?: string | null; actionHref?: string | null; expiresAt: string };

export const DISMISSED_KEY = "christapp:dismissedAnnouncement";

/** Кнопка действия показывается только для внутреннего пути приложения (/games/flock); внешние адреса и мусор игнорируем. */
export function internalHref(href: string | null | undefined): string | null {
  const v = href?.trim();
  return v && /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(v) ? v : null;
}

/** Подпись кнопки: ведущая в игру - «Играть», остальные - «Открыть». */
export function actionKind(href: string): "play" | "open" {
  return href.startsWith("/games") ? "play" : "open";
}

/** Заголовок: пустой или из пробелов считается отсутствующим (у старых объявлений его нет). */
export function cleanTitle(title: string | null | undefined): string | null {
  const v = title?.trim();
  return v ? v : null;
}

/** Показывать ли плашку: есть объявление и оно не закрыто этим пользователем. */
export function shouldShow(data: ActiveAnnouncement | null | undefined, dismissedId: string | null): data is ActiveAnnouncement {
  return Boolean(data) && data!.id !== dismissedId;
}

export function readDismissed(storage: Pick<Storage, "getItem"> | null): string | null {
  try {
    return storage?.getItem(DISMISSED_KEY) ?? null;
  } catch {
    return null;
  }
}

export function writeDismissed(storage: Pick<Storage, "setItem"> | null, id: string): void {
  try {
    storage?.setItem(DISMISSED_KEY, id);
  } catch {}
}
