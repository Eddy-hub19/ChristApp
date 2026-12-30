import { BookOpen, Brain, Clapperboard, Crown, Dices, Film, Footprints, Gift, HelpCircle, Music, PawPrint, Puzzle, Radio, UserSearch, Users, type LucideIcon } from "lucide-react";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export type Feature = {
  href: string;
  icon: LucideIcon;
  color: string;
  /** Страницы функции (путь без языка). Без `match` функция открывается на месте и сама зовёт trackFeature. */
  match?: RegExp;
};

/**
 * Реестр функций для ленты «Частые». Новая функция: запись здесь, подпись chat.features.<id>
 * и `match` или вызов trackFeature(id). Сервер менять не нужно.
 */
export const FEATURES: Record<string, Feature> = {
  channels: { href: "/chat?tab=channels", icon: Radio, color: "#5b7fd6", match: /^\/channels\// },
  bible: { href: "/bible", icon: BookOpen, color: "#8b6cf0", match: /^\/bible(\/(?!people)|$)/ },
  people: { href: "/bible/people", icon: Users, color: "#c98a4b", match: /^\/bible\/people/ },
  memorize: { href: "/bible?tab=memorize", icon: Brain, color: "#3aa6a0" },
  wheel: { href: "/bible?tab=random", icon: Dices, color: "#d06aa8" },
  kingdom: { href: "/games/kingdom", icon: Crown, color: "#e2a53a", match: /^\/games\/kingdom/ },
  flock: { href: "/games/flock", icon: PawPrint, color: "#5caf5c", match: /^\/games\/flock/ },
  cinema: { href: "/cinema", icon: Clapperboard, color: "#e0655a", match: /^\/cinema/ },
  movies: { href: "/movie", icon: Film, color: "#b5564f", match: /^\/movie/ },
  music: { href: "/music", icon: Music, color: "#4f8fe0", match: /^\/music/ },
  bethlehem: { href: "/bethlehem", icon: Gift, color: "#cf4f4f", match: /^\/bethlehem/ },
  quiz: { href: "/games?play=quiz", icon: HelpCircle, color: "#6f7fe0" },
  puzzle: { href: "/games?play=puzzle", icon: Puzzle, color: "#3fae7d" },
  guess: { href: "/games?play=guess", icon: UserSearch, color: "#a97a54" },
  doodle: { href: "/games?play=doodle", icon: Footprints, color: "#7fb03c" },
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
