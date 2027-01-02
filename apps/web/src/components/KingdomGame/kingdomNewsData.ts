/**
 * «Что нового» в Королевстве. Для нового обновления ДОПИШИТЕ запись в конец `KINGDOM_NEWS`
 * (version - целое, больше предыдущей). Текст - пара слов на язык, без деталей.
 */
export type NewsIcon = "garden" | "plots" | "clock" | "bug" | "fire" | "chat" | "storage" | "bag" | "boat" | "chest" | "speed" | "bell" | "skin" | "parrot" | "helper" | "eagle" | "armor" | "tree";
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
      { icon: "bug", text: { ua: "Режим тестувальника та звіти про помилки", ru: "Режим тестировщика и баг-репорты", en: "Tester mode and bug reports" } },
      { icon: "fire", text: { ua: "Нові звуки плавильні та шахти", ru: "Новые звуки плавильни и шахты", en: "New smelter and mine sounds" } },
      { icon: "chat", text: { ua: "Чат без затримок", ru: "Чат без задержек", en: "Instant chat" } },
    ],
  },
  {
    version: 2,
    date: "2026-12-30",
    items: [
      { icon: "helper", text: { ua: "Помічник Тимко та його хатинка", ru: "Помощник Тимка и его домик", en: "Timmy the helper and his house" } },
      { icon: "chat", text: { ua: "Швидкі фрази та конструктор", ru: "Быстрые фразы и конструктор", en: "Quick phrases and a builder" } },
      { icon: "bell", text: { ua: "Повідомлення напарника на екрані", ru: "Сообщения напарника на экране", en: "Partner messages on screen" } },
      { icon: "armor", text: { ua: "Обладунки з вовчої шерсті", ru: "Доспехи из волчьей шерсти", en: "Wolf wool armor" } },
      { icon: "storage", text: { ua: "Оплата з рюкзака та складу", ru: "Оплата из рюкзака и склада", en: "Pay with backpack and storage" } },
      { icon: "bag", text: { ua: "Вантаж видно над овечкою", ru: "Груз виден над овечкой", en: "See your load above the sheep" } },
      { icon: "eagle", text: { ua: "Чесніший орел", ru: "Более честный орёл", en: "A fairer eagle" } },
      { icon: "tree", text: { ua: "Дерева й камені ростуть у нових місцях", ru: "Деревья и камни растут в новых местах", en: "Trees and rocks regrow elsewhere" } },
    ],
  },
  {
    version: 3,
    date: "2026-12-31",
    items: [
      { icon: "tree", text: { ua: "Зима: ялинка, яку будуємо разом", ru: "Зима: ель, которую строим вместе", en: "Winter: build the tree together" } },
      { icon: "speed", text: { ua: "Снігова долина, санчата й лижі", ru: "Снежная долина, сани и лыжи", en: "Snow Valley, sleds and skis" } },
    ],
  },
  {
    version: 4,
    date: "2027-01-02",
    items: [
      { icon: "boat", text: { ua: "Нові сюжетні глави", ru: "Новые сюжетные главы", en: "New story chapters" } },
      { icon: "helper", text: { ua: "Королівство кроликів і кафе", ru: "Королевство кроликов и кафе", en: "Rabbit Kingdom and café" } },
      { icon: "chest", text: { ua: "Досягнення", ru: "Достижения", en: "Achievements" } },
    ],
  },
];

/** Нововведения для тех, кто прошёл 30-ю внутреннюю главу; показываются один раз, своя отметка «просмотрено». */
export const ADVANCED_NEWS: NewsEntry[] = [
  {
    version: 1,
    date: "2026-12-26",
    items: [
      { icon: "storage", text: { ua: "Склад до 8000", ru: "Склад до 8000", en: "Storage up to 8000" } },
      { icon: "bag", text: { ua: "Рюкзак: ще два рівні", ru: "Рюкзак: ещё два уровня", en: "Backpack: two more levels" } },
      { icon: "boat", text: { ua: "Швидші човни II та III", ru: "Быстрые лодки II и III", en: "Faster boats II and III" } },
      { icon: "chest", text: { ua: "Скрині II та III, політ зі скринею", ru: "Сундуки II и III, полёт с сундуком", en: "Chests II and III, fly with them" } },
      { icon: "chest", text: { ua: "Міцна овечка несе дві скрині", ru: "Крепкая овечка несёт два сундука", en: "Sturdy sheep carries two chests" } },
      { icon: "speed", text: { ua: "4-й рівень швидкості", ru: "4-й уровень скорости", en: "Speed level 4" } },
      { icon: "bell", text: { ua: "Дзвіночок: поклич напарника", ru: "Колокольчик: позови напарника", en: "Neck bell: call your partner" } },
      { icon: "skin", text: { ua: "Скіни «Легенди океану»", ru: "Скины «Легенды океана»", en: "Ocean Legends skins" } },
      { icon: "parrot", text: { ua: "Папуга-помічник у крамниці", ru: "Попугай-помощник в магазине", en: "Parrot helper in the shop" } },
    ],
  },
];

export const ADVANCED_NEWS_TITLE: Record<NewsLang, string> = { ua: "Нове після 30-ї глави", ru: "Новое после 30-й главы", en: "New after chapter 30" };
export const ADVANCED_NEWS_KEY = "christapp:kingdom:news:advanced";

const KEY = "christapp:kingdom:news";

export const latestNews = (entries: NewsEntry[] = KINGDOM_NEWS) => entries.reduce((m, e) => Math.max(m, e.version), 0);

export function loadNewsSeen(key = KEY): number {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isInteger(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function saveNewsSeen(version: number, key = KEY) {
  try {
    if (version > loadNewsSeen(key)) localStorage.setItem(key, String(version));
  } catch {
    /* приватный режим */
  }
}

/** Записи новее просмотренной версии; самые новые сверху. */
export function pendingNews(seen: number, entries: NewsEntry[] = KINGDOM_NEWS): NewsEntry[] {
  return entries.filter((e) => e.version > seen).sort((a, b) => b.version - a.version);
}
