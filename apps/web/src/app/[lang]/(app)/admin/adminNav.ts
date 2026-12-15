import { Activity, BarChart3, Bell, Clapperboard, Gamepad2, Gauge, LayoutTemplate, Puzzle, Users, type LucideIcon } from "lucide-react";

/** Разделы админки в порядке показа. «Обзор» первый и открывается по умолчанию. */
export type AdminTab = "overview" | "users" | "stats" | "processes" | "flock" | "puzzles" | "watch" | "push" | "promo";

export const ADMIN_TABS: AdminTab[] = ["overview", "users", "stats", "processes", "flock", "puzzles", "watch", "push", "promo"];
export const DEFAULT_ADMIN_TAB: AdminTab = "overview";

/** Название параметра в адресе: /admin?tab=users. */
export const ADMIN_TAB_PARAM = "tab";

export const ADMIN_TAB_ICONS: Record<AdminTab, LucideIcon> = {
  overview: Gauge,
  users: Users,
  stats: BarChart3,
  processes: Activity,
  flock: Gamepad2,
  puzzles: Puzzle,
  watch: Clapperboard,
  push: Bell,
  promo: LayoutTemplate,
};

/** Подпись под заголовком «Админ» для каждого раздела (только русский). */
export const ADMIN_TAB_SUBTITLES: Record<AdminTab, string> = {
  overview: "Состояние сервера и приложения",
  users: "Участники, сначала новые",
  stats: "Регистрации, активность, книги",
  processes: "Нагрузка, база данных, реалтайм",
  flock: "Арены, боты, карты",
  puzzles: "Картинки для пазлов",
  watch: "Комнаты совместного просмотра",
  push: "Окно «Что нового» и объявления",
  promo: "Карточки над списком чатов",
};

/** Раздел из значения адреса; неизвестное значение (и старые адреса без параметра) открывают «Обзор». */
export function parseAdminTab(value: string | null | undefined): AdminTab {
  return ADMIN_TABS.includes(value as AdminTab) ? (value as AdminTab) : DEFAULT_ADMIN_TAB;
}

export function adminTabHref(pathname: string, search: string, tab: AdminTab): string {
  const params = new URLSearchParams(search);
  params.set(ADMIN_TAB_PARAM, tab);
  return `${pathname}?${params.toString()}`;
}

/** Куда переходить стрелками: слева/вверх - назад, справа/вниз - вперёд, Home/End - к краям. */
export function nextTabIndex(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
