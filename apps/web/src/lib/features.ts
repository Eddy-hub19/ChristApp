import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export type Feature = {
  href: string;
  /** Обложка карточки из уже имеющихся в public картинок. */
  cover: string;
  /** Что оставить в кадре при обрезке (CSS object-position). */
  focus?: string;
  /** Страницы функции (путь без языка). Без `match` функция открывается на месте и сама зовёт trackFeature. */
  match?: RegExp;
};

/**
 * Реестр функций для ленты «Частые». Новая функция: запись здесь, подпись chat.features.<id>
 * и `match` или вызов trackFeature(id). Сервер менять не нужно.
 */
export const FEATURES: Record<string, Feature> = {
  channels: { href: "/chat?tab=channels", cover: "/og/art/chat.jpg", focus: "12% center", match: /^\/channels\// },
  bible: { href: "/bible", cover: "/og/art/bible.jpg", focus: "72% center", match: /^\/bible(\/(?!people)|$)/ },
  people: { href: "/bible/people", cover: "/og/people/moses.svg", focus: "center 28%", match: /^\/bible\/people/ },
  memorize: { href: "/bible?tab=memorize", cover: "/og/art/memorize.jpg", focus: "82% center" },
  wheel: { href: "/bible?tab=random", cover: "/og/art/night.jpg", focus: "30% center" },
  kingdom: { href: "/games/kingdom", cover: "/flock/kingdom-card.webp", focus: "center 62%", match: /^\/games\/kingdom/ },
  flock: { href: "/games/flock", cover: "/og/art/flock.jpg", focus: "56% center", match: /^\/games\/flock/ },
  cinema: { href: "/cinema", cover: "/og/art/cinema.jpg", focus: "76% center", match: /^\/cinema/ },
  movies: { href: "/movie", cover: "/promo/christmas/cinema.webp", focus: "52% center", match: /^\/movie/ },
  music: { href: "/music", cover: "/og/art/music.jpg", focus: "72% center", match: /^\/music/ },
  bethlehem: { href: "/bethlehem", cover: "/og/art/cabin.jpg", focus: "72% center", match: /^\/bethlehem/ },
  quiz: { href: "/games?play=quiz", cover: "/og/art/games.jpg" },
  puzzle: { href: "/games?play=puzzle", cover: "/kingdom-lobby/kingdom-middle.webp" },
  guess: { href: "/games?play=guess", cover: "/flock/invite-sheep.png" },
  doodle: { href: "/games?play=doodle", cover: "/promo/banner-day.webp", focus: "10% center" },
};

export const featureForPath = (path: string) => Object.keys(FEATURES).find((id) => FEATURES[id].match?.test(path));

/** Один визит функции - не чаще раза в полчаса: перезагрузки и переходы внутри не считаются. */
const VISIT_GAP_MS = 30 * 60_000;

export function trackFeature(id: string) {
  const token = getAuthToken();
  if (!token || !Object.hasOwn(FEATURES, id)) return;
  try {
    const key = `christapp:visit:${id}`;
    if (Date.now() - Number(localStorage.getItem(key) ?? 0) < VISIT_GAP_MS) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  void apiFetch(`${getHttpApiBase()}/activity/visit`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ feature: id }),
  }).catch(() => {});
}
