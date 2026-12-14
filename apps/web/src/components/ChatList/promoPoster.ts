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

/** Постер дня: «случайный», но один и тот же весь день у всех и никогда не повторяет вчерашний (цепочка от фиксированной даты). */
export function posterForDay(day: number): PromoPoster {
  const h = (n: number) => {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  };
  const n = PROMO_POSTERS.length;
  let idx = h(BASE_DAY) % n;
  for (let d = BASE_DAY + 1; d <= day; d++) idx = (idx + 1 + (h(d) % (n - 1))) % n;
  return PROMO_POSTERS[idx];
}
