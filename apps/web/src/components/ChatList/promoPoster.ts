/** Промо-плашки над списком чатов. Слева - игры, справа - разделы приложения и те же игры; админ выбирает, что крутится, а карточка меняется каждые 30 минут. */
export type PromoLeftId = "kingdom" | "snow";
export type PromoRightId = "cinema" | "bible" | "memorize" | "music";

export interface PromoPoster {
  id: PromoLeftId;
  href: string;
  /** Ключ заголовка в `chat.promo`. */
  titleKey: string;
  /** Ключ подписи в `chat.promo`. */
  textKey: string;
  /** Картинка фона. */
  banner: string;
}

export const PROMO_POSTERS: readonly PromoPoster[] = [
  { id: "kingdom", href: "/games/kingdom", titleKey: "kingdomTitle", textKey: "kingdomText", banner: "/flock/kingdom-card.webp" },
  { id: "snow", href: "/games/flock", titleKey: "flockTitle", textKey: "mapSnow", banner: "/flock/snow-banner.webp" },
];

export interface PromoSection {
  id: PromoRightId;
  href: string;
  titleKey: string;
  textKey: string;
  banner: string;
}

export const PROMO_SECTIONS: readonly PromoSection[] = [
  { id: "cinema", href: "/cinema", titleKey: "cinemaTitle", textKey: "cinemaText", banner: "/promo/christmas/cinema.webp" },
  { id: "bible", href: "/bible", titleKey: "bibleTitle", textKey: "bibleText", banner: "/promo/christmas/bible.webp" },
  { id: "memorize", href: "/bible?tab=memorize", titleKey: "memorizeTitle", textKey: "memorizeText", banner: "/promo/christmas/memorize.webp" },
  { id: "music", href: "/music", titleKey: "musicTitle", textKey: "musicText", banner: "/promo/christmas/music.webp" },
];

/** Правая сторона: разделы приложения и все игровые карточки левой. */
export const PROMO_RIGHT_CARDS = [...PROMO_SECTIONS, ...PROMO_POSTERS] as const;

/** Картинки для карточки королевства. Какую показывать (none - обычную обложку), выбирает админ. */
export const PROMO_BANNERS = [
  { id: "day", banner: "/promo/banner-day.webp", width: 1200, height: 309 },
  { id: "night", banner: "/promo/banner-night.webp", width: 1200, height: 395 },
] as const;

export interface PromoCardsConfig {
  left: string[];
  right: string[];
  top: string;
}

export const PROMO_DEFAULT: PromoCardsConfig = { left: ["kingdom", "snow"], right: ["cinema"], top: "day" };

export const PROMO_ROTATE_MS = 30 * 60_000;

/** Номер получасового окна: у всех пользователей меняется одновременно. */
export const slotNumber = (nowMs: number): number => Math.floor(nowMs / PROMO_ROTATE_MS);

/** Карточка текущего окна из включённых в админке (неизвестные id пропускаются; пусто - первая из каталога). */
export function pickPromo<T extends { id: string }>(catalog: readonly T[], enabled: readonly string[], slot: number): T {
  const list = enabled.map((id) => catalog.find((c) => c.id === id)).filter((c): c is T => Boolean(c));
  return list.length ? list[slot % list.length] : catalog[0];
}
