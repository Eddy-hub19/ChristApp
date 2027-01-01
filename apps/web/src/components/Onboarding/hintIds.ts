/**
 * Подсказки по разделам: только id и маршруты (лёгкий файл для загрузчика). Карточки, якоря и тексты - в hintData.ts (ленивый чанк).
 * `route` - путь без языка; `exact` - только он сам, иначе и вложенные. Подсказки без `route` приходят событием (игра, настройки).
 */
export type HintMeta = { id: string; route?: string; exact?: boolean };

export const HINTS: readonly HintMeta[] = [
  { id: "chat.list", route: "/chat", exact: true },
  { id: "chat.room", route: "/chat/" },
  { id: "bible", route: "/bible" },
  { id: "bible.memorize", route: "/bible" },
  { id: "cinema", route: "/cinema" },
  { id: "music", route: "/music" },
  { id: "games", route: "/games", exact: true },
  { id: "profile", route: "/profile", exact: true },
  { id: "flock.lobby", route: "/games/flock" },
  { id: "kingdom", route: "/games/kingdom" },
  // приходят только из настроек: экран тот же, что у «chat.list» и «bible», отличается вкладка
  { id: "chat.channels" },
  { id: "bible.study" },
  { id: "flock.play" },
  { id: "flock.mode.castles" },
  { id: "flock.mode.snow" },
  { id: "flock.mode.maze" },
];

export function hintForPath(path: string, seen: readonly string[]): HintMeta | null {
  const p = path.replace(/\/+$/, "") || "/";
  for (const h of HINTS) {
    if (!h.route || seen.includes(h.id)) continue;
    const base = h.route.replace(/\/+$/, "");
    // «/chat/» (со слэшем) - только вложенные маршруты, сама «/chat» - другая подсказка
    const nestedOnly = h.route.endsWith("/");
    const hit = h.exact ? p === base : nestedOnly ? p.startsWith(`${base}/`) : p === base || p.startsWith(`${base}/`);
    if (hit) return h;
  }
  return null;
}

export const HINT_IDS = HINTS.map((h) => h.id);
