/** Постеры плашки «Отара» над списком чатов: карты мини-игры и королевство. Каждый день показывается один из них. */
export type PromoPosterId = "snow" | "terraces" | "treasure" | "kingdom";

export interface PromoPoster {
  id: PromoPosterId;
  href: string;
  /** Ключ заголовка в `chat.promo`. */
  titleKey: string;
  /** Ключ подписи в `chat.promo`. */
  textKey: string;
  /** Картинка карты; у королевства нет - там градиент. */
  banner: string | null;
}

export const PROMO_POSTERS: readonly PromoPoster[] = [
  { id: "snow", href: "/games/flock", titleKey: "flockTitle", textKey: "mapSnow", banner: "/flock/snow-banner.svg" },
  { id: "terraces", href: "/games/flock", titleKey: "flockTitle", textKey: "mapTerraces", banner: "/flock/terraces-banner.svg" },
  { id: "treasure", href: "/games/flock", titleKey: "flockTitle", textKey: "mapTreasure", banner: "/flock/treasure-banner.svg" },
  { id: "kingdom", href: "/games/kingdom", titleKey: "kingdomTitle", textKey: "kingdomText", banner: null },
];

/** Номер дня по местному времени пользователя: меняется в полночь. */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

const BASE_DAY = 20_000;

const hash = (n: number) => {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
};

/** Элемент дня из списка: «случайный», но один и тот же весь день у всех и никогда не повторяет вчерашний (цепочка от фиксированной даты). */
function pickForDay<T>(list: readonly T[], day: number, salt: number): T {
  const n = list.length;
  let idx = hash(BASE_DAY + salt) % n;
  for (let d = BASE_DAY + 1; d <= day; d++) idx = (idx + 1 + (hash(d + salt) % (n - 1))) % n;
  return list[idx];
}

export const posterForDay = (day: number): PromoPoster => pickForDay(PROMO_POSTERS, day, 0);

/** Правая плашка: раздел приложения. */
export type PromoSectionId = "bible" | "memorize" | "cinema" | "music";

export interface PromoSection {
  id: PromoSectionId;
  href: string;
  titleKey: string;
  textKey: string;
}

export const PROMO_SECTIONS: readonly PromoSection[] = [
  { id: "bible", href: "/bible", titleKey: "bibleTitle", textKey: "bibleText" },
  { id: "memorize", href: "/bible?tab=memorize", titleKey: "memorizeTitle", textKey: "memorizeText" },
  { id: "cinema", href: "/cinema", titleKey: "cinemaTitle", textKey: "cinemaText" },
  { id: "music", href: "/music", titleKey: "musicTitle", textKey: "musicText" },
];

export const sectionForDay = (day: number): PromoSection => pickForDay(PROMO_SECTIONS, day, 7919);
