import { Activity, Bug, BarChart3, Bell, Castle, Clapperboard, Gauge, Gem, HeartPulse, Puzzle, Settings, Ticket, Users, type LucideIcon } from "lucide-react";

/** Разделы админки. «Обзор» открывается по умолчанию; раздел живёт в адресе: /admin?tab=users. */
export type AdminTab = "overview" | "analytics" | "users" | "notifications" | "promo" | "cinema" | "puzzles" | "kingdoms" | "kingdomBugs" | "kingdomEconomy" | "processes" | "health" | "settings";

export type AdminGroup = "main" | "comms" | "content" | "games" | "system";

/** Группы сайдбара и их разделы в порядке показа («Отары» из навигации убраны, сама игра не тронута). */
export const ADMIN_GROUPS: ReadonlyArray<{ id: AdminGroup; tabs: readonly AdminTab[] }> = [
  { id: "main", tabs: ["overview", "analytics", "users"] },
  { id: "comms", tabs: ["notifications", "promo"] },
  { id: "content", tabs: ["cinema", "puzzles"] },
  { id: "games", tabs: ["kingdoms", "kingdomBugs", "kingdomEconomy"] },
  { id: "system", tabs: ["processes", "health", "settings"] },
];

export const ADMIN_TABS: AdminTab[] = ADMIN_GROUPS.flatMap((g) => [...g.tabs]);
export const DEFAULT_ADMIN_TAB: AdminTab = "overview";
export const ADMIN_TAB_PARAM = "tab";

export const ADMIN_TAB_ICONS: Record<AdminTab, LucideIcon> = {
  overview: Gauge,
  analytics: BarChart3,
  users: Users,
  notifications: Bell,
  promo: Ticket,
  cinema: Clapperboard,
  puzzles: Puzzle,
  kingdoms: Castle,
  kingdomBugs: Bug,
  kingdomEconomy: Gem,
  processes: Activity,
  health: HeartPulse,
  settings: Settings,
};

/** Старые значения ?tab=: закладки и ссылки продолжают работать. */
const LEGACY_TABS: Record<string, AdminTab> = { stats: "analytics", push: "notifications", watch: "cinema", flock: "overview" };

export function groupOfTab(tab: AdminTab): AdminGroup {
  return ADMIN_GROUPS.find((g) => g.tabs.includes(tab))?.id ?? "main";
}

/** Раздел из значения адреса; неизвестное значение открывает «Обзор». */
export function parseAdminTab(value: string | null | undefined): AdminTab {
  if (value && value in LEGACY_TABS) return LEGACY_TABS[value];
  return ADMIN_TABS.includes(value as AdminTab) ? (value as AdminTab) : DEFAULT_ADMIN_TAB;
}

export function adminTabHref(pathname: string, search: string, tab: AdminTab): string {
  const params = new URLSearchParams(search);
  params.set(ADMIN_TAB_PARAM, tab);
  return `${pathname}?${params.toString()}`;
}
