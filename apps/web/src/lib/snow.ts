import { useSyncExternalStore } from "react";

/**
 * БЕЛЫЙ СПИСОК страниц со снегом (пути без локали). Всё, чего здесь нет, - без снега: ни канваса, ни частиц, ни таймеров.
 * `exact: true` - только этот путь, иначе и все вложенные (`/bible` -> `/bible/john/3`).
 * Чтобы добавить или убрать страницу, правьте только этот список.
 */
export const SNOW_ROUTES: readonly { path: string; exact?: boolean }[] = [
  { path: "/chat", exact: true }, // главная: список чатов (экран после входа); комнаты /chat/[roomId] - без снега
  { path: "/profile" }, // свой и чужой профиль (/profile/[userId])
  { path: "/bible" }, // список книг, книга, глава, закладки и заметки
];

/** Рисуется ли снег на этом пути (usePathname из @/i18n/navigation: без префикса локали). */
export function snowAllowedOnPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.replace(/\/+$/, "") || "/";
  return SNOW_ROUTES.some((r) => (r.exact ? p === r.path : p === r.path || p.startsWith(`${r.path}/`)));
}

/** Снег: включён по умолчанию, выбор хранится в этом браузере. */
export const SNOW_STORAGE_KEY = "christapp:snow";
const EVENT = "christapp:snow-change";

function read(): boolean {
  try {
    return window.localStorage.getItem(SNOW_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setSnowEnabled(on: boolean) {
  try {
    window.localStorage.setItem(SNOW_STORAGE_KEY, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** На сервере и при гидрации снега нет (false), дальше значение из localStorage. */
export function useSnowEnabled(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
