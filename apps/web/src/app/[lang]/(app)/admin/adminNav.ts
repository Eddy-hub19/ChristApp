import { Activity, BookOpen, Coins, Crown, Inbox, Languages, MessageSquare, MessageSquareWarning, Radio, Snowflake, Flag, Bug, BarChart3, Bell, Castle, Clapperboard, Gamepad2, Gauge, Gem, HeartPulse, Puzzle, Rabbit, ScrollText, Settings, ShieldCheck, Star, TreePine, Ticket, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/queries/adminAccess";

/** Разделы админки. «Обзор» открывается по умолчанию; раздел живёт в адресе: /admin?tab=users. */
export type AdminTab = "overview" | "analytics" | "users" | "roles" | "reports" | "feedback" | "newYear" | "premium" | "messenger" | "notifications" | "bible" | "cinema" | "radio" | "puzzles" | "decor" | "games" | "flock" | "bethlehem" | "kingdoms" | "kingdomBugs" | "kingdomEconomy" | "kingdomSeasons" | "economy" | "promo" | "health" | "processes" | "errors" | "flags" | "localization" | "audit" | "settings";

export type AdminGroup = "main" | "people" | "app" | "games" | "infra" | "system";

/** Группы сайдбара и их разделы в порядке показа. */
export const ADMIN_GROUPS: ReadonlyArray<{ id: AdminGroup; tabs: readonly AdminTab[] }> = [
  { id: "main", tabs: ["overview", "analytics"] },
  { id: "people", tabs: ["users", "roles", "reports", "feedback", "newYear", "premium"] },
  { id: "app", tabs: ["messenger", "notifications", "bible", "cinema", "radio", "puzzles", "decor"] },
  { id: "games", tabs: ["games", "flock", "kingdoms", "kingdomBugs", "kingdomEconomy", "kingdomSeasons", "bethlehem", "economy", "promo"] },
  { id: "infra", tabs: ["health", "processes", "errors"] },
  { id: "system", tabs: ["flags", "localization", "audit", "settings"] },
];

export const ADMIN_TABS: AdminTab[] = ADMIN_GROUPS.flatMap((g) => [...g.tabs]);
export const DEFAULT_ADMIN_TAB: AdminTab = "overview";
export const ADMIN_TAB_PARAM = "tab";

export const ADMIN_TAB_ICONS: Record<AdminTab, LucideIcon> = {
  overview: Gauge,
  analytics: BarChart3,
  users: Users,
  roles: ShieldCheck,
  reports: MessageSquareWarning,
  feedback: Inbox,
  newYear: TreePine,
  premium: Crown,
  messenger: MessageSquare,
  bible: BookOpen,
  radio: Radio,
  decor: Snowflake,
  economy: Coins,
  localization: Languages,
  audit: ScrollText,
  notifications: Bell,
  promo: Ticket,
  cinema: Clapperboard,
  puzzles: Puzzle,
  games: Gamepad2,
  flock: Rabbit,
  bethlehem: Star,
  kingdoms: Castle,
  kingdomBugs: Bug,
  kingdomEconomy: Gem,
  kingdomSeasons: Snowflake,
  processes: Activity,
  health: HeartPulse,
  errors: TriangleAlert,
  flags: Flag,
  settings: Settings,
};

/** Разрешение, без которого раздел не показывается (сервер всё равно проверяет каждый запрос). */
export const ADMIN_TAB_PERMISSION: Record<AdminTab, Permission> = {
  overview: "dashboard.view",
  analytics: "analytics.view",
  users: "users.view",
  roles: "roles.view",
  reports: "chat.moderate",
  feedback: "feedback.view",
  newYear: "content.manage",
  premium: "economy.view",
  messenger: "analytics.view",
  bible: "content.manage",
  radio: "content.manage",
  decor: "content.manage",
  economy: "economy.view",
  localization: "content.manage",
  notifications: "notifications.view",
  promo: "promo.view",
  cinema: "content.manage",
  puzzles: "content.manage",
  games: "games.view",
  flock: "games.view",
  bethlehem: "games.view",
  kingdoms: "games.view",
  kingdomBugs: "games.view",
  kingdomEconomy: "economy.view",
  kingdomSeasons: "games.view",
  processes: "system.view",
  health: "system.view",
  errors: "system.view",
  audit: "audit.view",
  flags: "settings.manage",
  settings: "settings.manage",
};

/** Старые значения ?tab=: закладки и ссылки продолжают работать. */
const LEGACY_TABS: Record<string, AdminTab> = { stats: "analytics", push: "notifications", watch: "cinema" };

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
