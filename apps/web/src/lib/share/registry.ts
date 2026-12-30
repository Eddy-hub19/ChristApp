/**
 * Типы распространяемых страниц с постоянной карточкой. Новый раздел: строка здесь, тексты `share.cards.<id>` в messages
 * и `shareMetadata(lang, { kind: "<id>" }, путь)` на странице. Картинки - public/og/art/<art>.jpg.
 * После смены картинок или вёрстки карточки поднимите RENDER_VERSION: адреса картинок изменятся и мессенджеры скачают новые.
 */
export const RENDER_VERSION = 1;

/** cover - картинка на всю карточку с затемнением слева, top - с затемнением сверху; band - широкий баннер снизу. */
export type CardStyle = {
  art: string;
  layout: "cover" | "top" | "band";
  /** Значок приложения справа внизу, когда слева на картинке главное. */
  logoRight?: boolean;
  bg: string;
  accent: string;
  /** Личные и закрытые страницы: безопасная тематическая карточка, в поиск не попадают. */
  private?: boolean;
};

const bible = { art: "bible", layout: "band", bg: "#0b1c10", accent: "#f0c66a" } as const;
const night = { art: "night", layout: "cover", bg: "#0c1526", accent: "#ffd27d" } as const;
const cinema = { art: "cinema", layout: "band", bg: "#25070d", accent: "#f3c372" } as const;
const chat = { art: "chat", layout: "band", bg: "#0b1736", accent: "#8fd0ff" } as const;
const games = { art: "games", layout: "band", bg: "#0b1a33", accent: "#8ee6a1" } as const;
const kingdom = { art: "kingdom", layout: "top", bg: "#1c1233", accent: "#ffd46b" } as const;
const flock = { art: "flock", layout: "band", bg: "#0d1b3f", accent: "#a9e27c" } as const;
const home = { art: "home", layout: "band", bg: "#10335f", accent: "#ffe08a", logoRight: true } as const;

export const STATIC_CARDS = {
  home,
  register: home,
  privacy: home,
  terms: home,
  bible,
  "bible-study": { ...night, art: "cabin" },
  "bible-people": bible,
  "bible-random": night,
  "bible-memorize": { art: "memorize", layout: "band", bg: "#1d0f2c", accent: "#e8b6ff" },
  "bible-games": bible,
  chat,
  "chat-room": { ...chat, private: true },
  profile: { ...night, art: "cabin", private: true },
  cinema,
  "cinema-room": { ...cinema, private: true },
  "cinema-invite": { ...cinema, private: true },
  movies: cinema,
  music: { art: "music", layout: "band", bg: "#04242a", accent: "#7fe3d6" },
  games,
  "game-doodle": games,
  "game-puzzle": games,
  "game-guess": games,
  "game-quiz": bible,
  flock,
  kingdom,
  "kingdom-invite": { ...kingdom, private: true },
  bethlehem: { ...night, accent: "#ffe9a8" },
} as const satisfies Record<string, CardStyle>;

export type StaticKind = keyof typeof STATIC_CARDS;
export const DYNAMIC_KINDS = ["book", "chapter", "verse", "random", "person", "person-result", "movie", "flock-arena", "channel"] as const;
export type DynamicKind = (typeof DYNAMIC_KINDS)[number];

export type ShareRef = { kind: StaticKind; key?: undefined } | { kind: DynamicKind; key: string };

export const isStaticKind = (kind: string): kind is StaticKind => Object.hasOwn(STATIC_CARDS, kind);
export const isDynamicKind = (kind: string): kind is DynamicKind => (DYNAMIC_KINDS as readonly string[]).includes(kind);
