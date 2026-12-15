"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  AdminHttpError,
  adminFlockMutesQueryKey,
  adminMembersQueryKey,
  adminMembersQueryOptions,
  adminOverviewBadgeQueryOptions,
  deleteAdminMember,
  fetchAdminFlockMutes,
  type AdminMember,
} from "@/lib/queries/adminQueries";
import AdminAnnouncements from "./AdminAnnouncements";
import AdminWhatsNewToggle from "./AdminWhatsNewToggle";
import AdminTabBarSettings from "./AdminTabBarSettings";
import AdminPromoCards from "./AdminPromoCards";
import AdminStats from "./AdminStats";
import AdminProcesses from "./AdminProcesses";
import AdminFlockChat from "./AdminFlockChat";
import dynamic from "next/dynamic";

const AdminOverviewPanel = dynamic(() => import("./AdminOverview"), { ssr: false });
import AdminPuzzleImages from "./AdminPuzzleImages";
import AdminWatchRooms from "./AdminWatchRooms";
import AdminUserCard from "./AdminUserCard";
import { ADMIN_TABS, ADMIN_TAB_ICONS, ADMIN_TAB_PARAM, ADMIN_TAB_SUBTITLES, adminTabHref, nextTabIndex, parseAdminTab, type AdminTab } from "./adminNav";
import styles from "./admin.module.scss";

type Filter = "all" | "new" | "active" | "muted";
type Sort = "new" | "seen" | "name";

const FILTERS: Filter[] = ["all", "new", "active", "muted"];
const SORTS: Sort[] = ["new", "seen", "name"];
const TAB_LABEL_KEYS = {
  overview: "tabOverview",
  users: "tabUsers",
  stats: "tabStats",
  processes: "tabProcesses",
  flock: "tabFlock",
  puzzles: "tabPuzzles",
  watch: "tabWatch",
  push: "tabPush",
  promo: "tabPromo",
} as const satisfies Record<AdminTab, string>;
const DAY_MS = 24 * 60 * 60 * 1000;
const EMPTY_MEMBERS: AdminMember[] = [];
const EMPTY_MUTES: Record<string, number> = {};
const NEW_MS = 7 * 24 * 60 * 60 * 1000;
/** Скільки карток показуємо одразу й докидаємо за один раз при прокрутці. */
const PAGE_SIZE = 30;

/** Адмін-панель (завантажується лениво лише для адміна): сегмент «Користувачі / Процеси». */
export default function AdminDashboard() {
  const t = useTranslations("admin");
  const queryClient = useQueryClient();
  // Раздел живёт в адресе (?tab=...): обновление, «Назад» и прямая ссылка возвращают в тот же раздел.
  const searchParams = useSearchParams();
  const tab = parseAdminTab(searchParams.get(ADMIN_TAB_PARAM));
  const [sort, setSort] = useState<Sort>("new");
  const setTab = useCallback((next: AdminTab) => {
    const { pathname, search } = window.location;
    window.history.pushState(null, "", adminTabHref(pathname, search, next));
    window.scrollTo?.({ top: 0 });
  }, []);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [now, setNow] = useState(() => Date.now());
  const sentinelRef = useRef<HTMLLIElement | null>(null);

  // На телефоні адмінка - повноекранний режим (навбар не рендериться), на ПК навбар лишається.
  const isMobile = useMediaQuery("(max-width: 767px)");
  useFullscreenMode(isMobile);

  const membersQuery = useQuery(adminMembersQueryOptions(tab === "users"));
  const members = membersQuery.data ?? EMPTY_MEMBERS;
  const mutesQuery = useQuery({
    queryKey: adminFlockMutesQueryKey(),
    queryFn: fetchAdminFlockMutes,
    enabled: tab === "users",
  });
  const mutes = mutesQuery.data?.mutes ?? EMPTY_MUTES;

  const loadError = membersQuery.error
    ? membersQuery.error instanceof AdminHttpError && membersQuery.error.status === 401
      ? t("noToken")
      : membersQuery.error instanceof AdminHttpError
        ? membersQuery.error.message || t("loadFailed", { status: membersQuery.error.status })
        : t("loadFailedGeneric")
    : null;

  /** Видалення - оптимістично: рядок зникає одразу, при помилці повертається. */
  const deleteMutation = useMutation({
    mutationFn: (member: AdminMember) => deleteAdminMember(member.id),
    onMutate: async (member) => {
      await queryClient.cancelQueries({ queryKey: adminMembersQueryKey() });
      const previous = queryClient.getQueryData<AdminMember[]>(adminMembersQueryKey());
      queryClient.setQueryData<AdminMember[]>(adminMembersQueryKey(), (old) =>
        (old ?? []).filter((row) => row.id !== member.id),
      );
      setDeletingId(member.id);
      return { previous };
    },
    onError: (error, _member, context) => {
      if (context?.previous) queryClient.setQueryData(adminMembersQueryKey(), context.previous);
      window.alert(
        error instanceof AdminHttpError ? t("deleteFailed", { status: error.status }) : t("deleteFailedGeneric"),
      );
    },
    onSettled: () => setDeletingId(null),
  });
  const { mutate: deleteMember } = deleteMutation;
  const handleDelete = useCallback((member: AdminMember) => deleteMember(member), [deleteMember]);

  // «Був у мережі» живе: оновлюємо «зараз» раз на хвилину.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const sorted = useMemo(() => {
    const seen = (m: AdminMember) => (m.lastSeenAt ? +new Date(m.lastSeenAt) : 0);
    const label = (m: AdminMember) => (m.nickname ?? m.username).toLowerCase();
    const byNew = (a: AdminMember, b: AdminMember) => +new Date(b.createdAt) - +new Date(a.createdAt);
    return [...members].sort(
      sort === "seen" ? (a, b) => seen(b) - seen(a) || byNew(a, b) : sort === "name" ? (a, b) => label(a).localeCompare(label(b)) : byNew,
    );
  }, [members, sort]);

  const stats = useMemo(
    () => ({
      all: members.length,
      new: members.filter((m) => now - new Date(m.createdAt).getTime() < NEW_MS).length,
      active: members.filter((m) => m.isActive).length,
      muted: members.filter((m) => m.id in mutes).length,
    }),
    [members, mutes, now],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((m) => {
      if (filter === "new" && !(now - new Date(m.createdAt).getTime() < NEW_MS)) return false;
      if (filter === "active" && !m.isActive) return false;
      if (filter === "muted" && !(m.id in mutes)) return false;
      if (!q) return true;
      return (
        m.username.toLowerCase().includes(q) ||
        (m.nickname ?? "").toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [sorted, search, filter, mutes, now]);

  // Новий пошук/фільтр - знову з першої сторінки.
  useEffect(() => setVisible(PAGE_SIZE), [search, filter]);

  // Ледача підгрузка: коли сторожовий елемент наближається до краю - докидаємо ще порцію карток.
  const hasMore = visible < filtered.length;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible((v) => v + PAGE_SIZE);
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, visible]);

  const tabLabel = (id: AdminTab) => t(TAB_LABEL_KEYS[id]);
  const overviewLevel = useQuery(adminOverviewBadgeQueryOptions()).data;
  /* Счётчик берём только из уже загруженного списка участников: отдельный запрос ради него не делаем. */
  const newToday = useQuery(adminMembersQueryOptions(false)).data?.filter((m) => now - new Date(m.createdAt).getTime() < DAY_MS).length ?? 0;
  const badge = (id: AdminTab): { kind: "dot" | "count"; label: string } | null =>
    id === "overview" && overviewLevel === "bad"
      ? { kind: "dot", label: "Есть проблема" }
      : id === "users" && newToday > 0
        ? { kind: "count", label: String(newToday) }
        : null;

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <Link href="/chat" className={styles.backLink} prefetch>
          {t("backToChat")}
        </Link>
        <div className={styles.heading}>
          <h1 className={styles.title}>{t("title")}</h1>
          <p className={styles.subtitle}>{tab === "promo" ? t("promoCards.title") : ADMIN_TAB_SUBTITLES[tab]}</p>
        </div>
      </header>

      <div className={styles.layout}>
        <AdminTabList tab={tab} onSelect={setTab} label={tabLabel} badge={badge} ariaLabel={t("tabsAria")} />
        <div className={styles.panelCol}>
      {tab === "promo" ? (
        <div id="admin-panel-promo" role="tabpanel" aria-labelledby="admin-tab-promo">
          <AdminPromoCards />
        </div>
      ) : tab === "push" ? (
        <div id="admin-panel-push" role="tabpanel" aria-labelledby="admin-tab-push">
          <div className={styles.usersPanel}>
            <AdminWhatsNewToggle />
            <AdminTabBarSettings />
            <AdminAnnouncements />
          </div>
        </div>
      ) : tab === "watch" ? (
        <div id="admin-panel-watch" role="tabpanel" aria-labelledby="admin-tab-watch">
          <AdminWatchRooms />
        </div>
      ) : tab === "puzzles" ? (
        <div id="admin-panel-puzzles" role="tabpanel" aria-labelledby="admin-tab-puzzles">
          <AdminPuzzleImages />
        </div>
      ) : tab === "stats" ? (
        <div id="admin-panel-stats" role="tabpanel" aria-labelledby="admin-tab-stats">
          <AdminStats active />
        </div>
      ) : tab === "overview" ? (
        <div id="admin-panel-overview" role="tabpanel" aria-labelledby="admin-tab-overview">
          <AdminOverviewPanel active />
        </div>
      ) : tab === "flock" ? (
        <div id="admin-panel-flock" role="tabpanel" aria-labelledby="admin-tab-flock">
          <AdminFlockChat active />
        </div>
      ) : tab === "processes" ? (
        <div id="admin-panel-processes" role="tabpanel" aria-labelledby="admin-tab-processes">
          <AdminProcesses active />
        </div>
      ) : (
        <div id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users" className={styles.usersPanel}>
          <div className={styles.statTiles}>
            {FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                className={`${styles.statTile} ${filter === id ? styles.statTileActive : ""}`}
                onClick={() => setFilter(id)}
              >
                <span className={styles.statTileValue}>{stats[id]}</span>
                <span className={styles.statTileLabel}>
                  {t(id === "all" ? "statTotal" : id === "new" ? "statNew" : id === "active" ? "statActive" : "statMuted")}
                </span>
              </button>
            ))}
          </div>

          <label className={styles.search}>
            <Search size={16} aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchAria")}
              autoComplete="off"
              spellCheck={false}
            />
            {search ? (
              <button type="button" className={styles.searchClear} onClick={() => setSearch("")} aria-label={t("clearSearch")}>
                <X size={16} aria-hidden />
              </button>
            ) : null}
            <select className={styles.sortSelect} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("sortLabel")}>
              {SORTS.map((id) => (
                <option key={id} value={id}>
                  {t(`sort_${id}`)}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.filters}>
            <span className={styles.count} role="status" aria-live="polite">
              {t("found", { count: filtered.length })}
            </span>
          </div>

          {loadError ? <p className={styles.error}>{loadError}</p> : null}
          {membersQuery.isFetching && members.length === 0 ? <p className={styles.meta}>{t("loadingList")}</p> : null}
          {!membersQuery.isFetching && !loadError && filtered.length === 0 ? (
            <p className={styles.meta}>{t("nothingFound")}</p>
          ) : null}

          <ul className={styles.list}>
            {filtered.slice(0, visible).map((m) => (
              <AdminUserCard
                key={m.id}
                member={m}
                isNew={now - new Date(m.createdAt).getTime() < NEW_MS}
                muted={m.id in mutes}
                deleting={deletingId === m.id}
                now={now}
                onDelete={handleDelete}
              />
            ))}
            {hasMore ? <li ref={sentinelRef} className={styles.sentinel} aria-hidden /> : null}
          </ul>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

type Badge = { kind: "dot" | "count"; label: string } | null;

/** Панель вкладок: на телефоне - прокручиваемая полоса под шапкой, на широком экране - колонка слева. Стрелки и Home/End переключают вкладки. */
function AdminTabList({ tab, onSelect, label, badge, ariaLabel }: { tab: AdminTab; onSelect: (t: AdminTab) => void; label: (t: AdminTab) => string; badge: (t: AdminTab) => Badge; ariaLabel: string }) {
  const listRef = useRef<HTMLDivElement | null>(null);

  // Активная вкладка сама показывается в видимой области полосы (без прокрутки всей страницы).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !el || list.scrollWidth <= list.clientWidth) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left: el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
  }, [tab]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const to = nextTabIndex(e.key, ADMIN_TABS.indexOf(tab), ADMIN_TABS.length);
    if (to === null) return;
    e.preventDefault();
    const next = ADMIN_TABS[to];
    onSelect(next);
    requestAnimationFrame(() => document.getElementById(`admin-tab-${next}`)?.focus());
  };

  return (
    <div className={styles.tabsWrap}>
      <div ref={listRef} role="tablist" aria-label={ariaLabel} className={styles.tabs} onKeyDown={onKeyDown}>
        {ADMIN_TABS.map((id) => {
          const Icon = ADMIN_TAB_ICONS[id];
          const b = badge(id);
          const selected = tab === id;
          return (
            <button
              key={id}
              id={`admin-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`admin-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              className={`${styles.tabBtn} ${selected ? styles.tabBtnActive : ""}`}
              onClick={() => onSelect(id)}
            >
              <Icon size={18} aria-hidden className={styles.segmentIcon} />
              <span className={styles.tabText}>{label(id)}</span>
              {b?.kind === "dot" ? <span className={styles.tabDot} role="img" aria-label={b.label} /> : null}
              {b?.kind === "count" ? <span className={styles.tabCount} aria-label={`Новых за сутки: ${b.label}`}>{b.label}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
