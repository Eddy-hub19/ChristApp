"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { NextIntlClientProvider, useLocale, useMessages, useTranslations } from "next-intl";
import { ArrowLeft, ChevronRight, Menu, Moon, PanelLeftClose, PanelLeftOpen, RefreshCw, Sun } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ADMIN_GROUPS, ADMIN_TAB_ICONS, ADMIN_TAB_PARAM, ADMIN_TAB_PERMISSION, ADMIN_TABS, adminTabHref, groupOfTab, parseAdminTab, type AdminTab } from "./adminNav";
import { QueryState } from "./hub/ui";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import hub from "./hub/hub.module.scss";
import s from "./shell.module.scss";
import { useAdminAccess } from "@/lib/queries/adminAccess";

const Section = ({ loader }: { loader: () => Promise<{ default: React.ComponentType }> }) => dynamic(loader, { ssr: false, loading: () => <QueryState loading /> });

/** Каждый раздел - отдельный чанк: открывается только активный, данные грузит только он. */
const SECTIONS: Record<AdminTab, React.ComponentType> = {
  overview: Section({ loader: () => import("./sections/DashboardSection") }),
  analytics: Section({ loader: () => import("./sections/AnalyticsSection") }),
  users: Section({ loader: () => import("./sections/UsersSection") }),
  roles: Section({ loader: () => import("./sections/RolesSection") }),
  feedback: Section({ loader: () => import("./sections/FeedbackSection") }),
  newYear: Section({ loader: () => import("./sections/NewYearSection") }),
  audit: Section({ loader: () => import("./sections/AuditSection") }),
  notifications: Section({ loader: () => import("./sections/NotificationsSection") }),
  promo: Section({ loader: () => import("./sections/PromoSection") }),
  cinema: Section({ loader: () => import("./sections/CinemaSection") }),
  puzzles: Section({ loader: () => import("./sections/PuzzlesSection") }),
  kingdoms: Section({ loader: () => import("./sections/KingdomsSection") }),
  kingdomBugs: Section({ loader: () => import("./sections/KingdomBugsSection") }),
  kingdomEconomy: Section({ loader: () => import("./sections/KingdomEconomySection") }),
  kingdomSeasons: Section({ loader: () => import("./sections/KingdomSeasonsSection") }),
  games: Section({ loader: () => import("./sections/GamesSection") }),
  flock: Section({ loader: () => import("./sections/FlockSection") }),
  bethlehem: Section({ loader: () => import("./sections/BethlehemSection") }),
  processes: Section({ loader: () => import("./sections/ProcessesSection") }),
  health: Section({ loader: () => import("./sections/HealthSection") }),
  errors: Section({ loader: () => import("./sections/ErrorsSection") }),
  flags: Section({ loader: () => import("./sections/FlagsSection") }),
  reports: Section({ loader: () => import("./sections/ReportsWithChannelsSection") }),
  messenger: Section({ loader: () => import("./sections/MessengerSection") }),
  premium: Section({ loader: () => import("./sections/PremiumSection") }),
  economy: Section({ loader: () => import("./sections/EconomySection") }),
  radio: Section({ loader: () => import("./sections/RadioSection") }),
  bible: Section({ loader: () => import("./sections/BibleSection") }),
  decor: Section({ loader: () => import("./sections/DecorSection") }),
  localization: Section({ loader: () => import("./sections/LocalizationSection") }),
  settings: Section({ loader: () => import("./sections/SettingsSection") }),
};

const COLLAPSE_KEY = "christapp:admin-collapsed";

/** Тексты админки грузятся только здесь (обычным пользователям они не отправляются) и добавляются к общему словарю. */
function WithAdminMessages({ children }: { children: React.ReactNode }) {
  const locale = useLocale();
  const base = useMessages();
  const [extra, setExtra] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    let alive = true;
    void import(`../../../../../messages/admin/${locale}.json`).then((m) => alive && setExtra(m.default as Record<string, unknown>));
    return () => {
      alive = false;
    };
  }, [locale]);
  const messages = useMemo(() => (extra ? { ...base, adminHub: extra } : null), [base, extra]);
  if (!messages) return null;
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

export default function AdminDashboard() {
  return (
    <WithAdminMessages>
      <Shell />
    </WithAdminMessages>
  );
}

function Shell() {
  const t = useTranslations("adminHub");
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ predicate: (q) => String(q.queryKey[0]).startsWith("admin") }) > 0;
  const { can } = useAdminAccess();
  const allowed = (id: AdminTab) => can(ADMIN_TAB_PERMISSION[id]);
  const requested = parseAdminTab(searchParams.get(ADMIN_TAB_PARAM));
  // роль без доступа к запрошенному разделу попадает в первый доступный
  const tab = allowed(requested) ? requested : (ADMIN_TABS.find(allowed) ?? requested);
  const groups = ADMIN_GROUPS.map((g) => ({ ...g, tabs: g.tabs.filter(allowed) })).filter((g) => g.tabs.length > 0);
  // Состояние панели читается лениво при первом рендере (оболочка рисуется только на клиенте: `ssr: false`).
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);
  const bugCount = useQuery({ queryKey: ["admin-hub", "bug-count"], queryFn: () => hubFetch<{ count: number }>("/admin/kingdom-bugs/new-count"), refetchInterval: 60_000, staleTime: 30_000, enabled: can("games.view") }).data?.count ?? 0;
  const feedbackCount = useQuery({ queryKey: ["admin-hub", "feedback", "count"], queryFn: () => hubFetch<{ count: number }>("/admin/feedback/new-count"), refetchInterval: 60_000, staleTime: 30_000, enabled: can("feedback.view") }).data?.count ?? 0;
  const [dark, setDark] = useState(() => document.documentElement.getAttribute("data-theme") !== "light");

  const select = (next: AdminTab) => {
    const { pathname, search } = window.location;
    window.history.pushState(null, "", adminTabHref(pathname, search, next));
    setOpen(false);
    document.getElementById("admin-content")?.scrollTo({ top: 0 });
  };

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, v ? "0" : "1");
      } catch {}
      return !v;
    });
  };

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem("theme", next);
    } catch {}
    setDark(!dark);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const Active = SECTIONS[tab];
  const group = groupOfTab(tab);

  return (
    <div className={s.root} data-admin-root>
      {open ? <div className={s.scrim} onClick={() => setOpen(false)} aria-hidden /> : null}
      <aside className={`${s.sidebar} ${collapsed ? s.sidebarCollapsed : ""} ${open ? s.sidebarOpen : ""}`} aria-label={t("nav.aria")}>
        <div className={s.brand}>
          <span className={s.logo} aria-hidden>
            C
          </span>
          <span className={s.itemLabel}>{t("app")}</span>
        </div>
        <nav className={s.nav}>
          {groups.map((g) => (
            <div key={g.id} className={s.group}>
              <div className={s.groupLabel}>{t(`nav.${g.id}`)}</div>
              {g.tabs.map((id) => {
                const Icon = ADMIN_TAB_ICONS[id];
                const active = id === tab;
                return (
                  <button key={id} type="button" className={`${s.item} ${active ? s.itemActive : ""}`} aria-current={active ? "page" : undefined} title={t(`nav.${id}`)} onClick={() => select(id)}>
                    <Icon size={16} aria-hidden />
                    <span className={s.itemLabel}>{t(`nav.${id}`)}</span>
                    {id === "feedback" && feedbackCount > 0 ? <span className={s.navBadge}>{feedbackCount > 99 ? "99+" : feedbackCount}</span> : null}
                    {id === "kingdomBugs" && bugCount > 0 ? <span className={s.navBadge} aria-label={t("bugs.newCount", { n: bugCount })}>{bugCount > 99 ? "99+" : bugCount}</span> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className={s.sidebarFoot}>
          <Link href="/chat" className={s.item} title={t("backToApp")}>
            <ArrowLeft size={16} aria-hidden />
            <span className={s.itemLabel}>{t("backToApp")}</span>
          </Link>
          <button type="button" className={`${s.item} ${s.collapseBtn}`} onClick={toggleCollapsed} title={collapsed ? t("expand") : t("collapse")}>
            {collapsed ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
            <span className={s.itemLabel}>{collapsed ? t("expand") : t("collapse")}</span>
          </button>
        </div>
      </aside>

      <div className={s.main}>
        <header className={s.topbar}>
          <button type="button" className={`${s.iconBtn} ${s.menuBtn}`} onClick={() => setOpen(true)} aria-label={t("menu")}>
            <Menu size={18} aria-hidden />
          </button>
          <nav className={s.crumbs} aria-label="breadcrumb">
            <span className={s.crumbHide}>Admin</span>
            <ChevronRight size={14} aria-hidden className={s.crumbHide} />
            <span className={s.crumbHide}>{t(`nav.${group}`)}</span>
            <ChevronRight size={14} aria-hidden className={s.crumbHide} />
            <span className={s.crumbCurrent} aria-current="page">
              {t(`nav.${tab}`)}
            </span>
          </nav>
          <span className={s.spacer} />
          <button type="button" className={s.textBtn} onClick={() => void queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("admin") })} title={t("c.refresh")}>
            <RefreshCw size={14} aria-hidden className={fetching ? s.spin : undefined} />
            <span>{t("c.refresh")}</span>
          </button>
          <button type="button" className={s.iconBtn} onClick={toggleTheme} aria-label={t("themeToggle")} title={t("themeToggle")}>
            {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
          </button>
        </header>
        <main id="admin-content" className={s.content} tabIndex={-1}>
          <div className={`${s.contentInner} ${hub.page}`}>
            <Active key={tab} />
          </div>
        </main>
      </div>
    </div>
  );
}
