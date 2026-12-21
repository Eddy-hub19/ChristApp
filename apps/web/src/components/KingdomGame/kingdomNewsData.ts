/**
 * «Что нового» в Королевстве. Для нового обновления ДОПИШИТЕ запись в конец `KINGDOM_NEWS`
 * (version - целое, больше предыдущей). Текст - пара слов на язык, без деталей.
 */
export type NewsIcon = "garden" | "plots" | "clock" | "bug" | "fire" | "chat";
export type NewsLang = "ua" | "ru" | "en";

export interface NewsItem {
  icon: NewsIcon;
  text: Record<NewsLang, string>;
}

export interface NewsEntry {
  version: number;
  /** YYYY-MM-DD, только для справки. */
  date: string;
  items: NewsItem[];
}

export const NEWS_TITLE: Record<NewsLang, string> = { ua: "Що нового", ru: "Что нового", en: "What's new" };
export const NEWS_OK: Record<NewsLang, string> = { ua: "Чудово", ru: "Отлично", en: "Great" };

export const KINGDOM_NEWS: NewsEntry[] = [
  {
    version: 1,
    date: "2026-12-21",
    items: [
      { icon: "garden", text: { ua: "Новий рівний город", ru: "Новый ровный огород", en: "New tidy garden" } },
      { icon: "plots", text: { ua: "Ділянки з'являються поступово", ru: "Участки появляются постепенно", en: "Plots appear gradually" } },
      { icon: "clock", text: { ua: "Час проходження в лобі", ru: "Время прохождения в лобби", en: "Playtime in the lobby" } },
      { icon: "bug", text: { ua: "Режим тестувальника та баг-репорти", ru: "Режим тестировщика и баг-репорты", en: "Tester mode and bug reports" } },
      { icon: "fire", text: { ua: "Нові звуки плавильні та шахти", ru: "Новые звуки плавильни и шахты", en: "New smelter and mine sounds" } },
      { icon: "chat", text: { ua: "Чат без затримок", ru: "Чат без задержек", en: "Instant chat" } },
    ],
  },
];

const KEY = "christapp:kingdom:news";

export const latestNews = (entries: NewsEntry[] = KINGDOM_NEWS) => entries.reduce((m, e) => Math.max(m, e.version), 0);

export function loadNewsSeen(): number {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isInteger(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function saveNewsSeen(version: number) {
  try {
    if (version > loadNewsSeen()) localStorage.setItem(KEY, String(version));
  } catch {
    /* приватный режим */
  }
}

/** Записи новее просмотренной версии; самые новые сверху. */
export function pendingNews(seen: number, entries: NewsEntry[] = KINGDOM_NEWS): NewsEntry[] {
  return entries.filter((e) => e.version > seen).sort((a, b) => b.version - a.version);
}
