"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "@/components/TabBar/TabBar.module.scss";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { useFriendsList } from "@/hooks/useFriends";
import { CHAT_UNREAD_CHANGED_EVENT } from "@/lib/chatUnreadEvents";
import {
  pushUnreadSummaryQueryKey,
  requestUnreadSummaryRefresh,
  unreadSummaryQueryOptions,
} from "@/lib/queries/pushQueries";
import { queryKeys } from "@/lib/queryKeys";
import {
  appendToCachedHistory,
  type RawHistoryMessage,
} from "@/lib/chatHistoryCache";
import { STALE } from "@/lib/queryPolicy";
import { getUserIdFromJwt } from "@/lib/jwtUser";
import {
  prefetchTabBibleData,
  prefetchAppEntryData,
  prefetchTabChatData,
  prefetchTabCinemaData,
  prefetchTabProfileData,
} from "@/lib/tabPrefetch";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { useTabBarOverlayOptional } from "@/contexts/TabBarOverlayContext";
import { isFullscreenPath } from "@/lib/fullscreenRoutes";
import {
  chatComposerTabLayoutMediaQuery,
  useMediaQuery,
} from "@/hooks/useMediaQuery";
import { syncAppBadge } from "@/lib/appBadge";
import { dropWatchRoomFromCache, watchRoomsQueryOptions } from "@/lib/queries/watchRoomsQueries";
import { useChatSplit } from "@/hooks/useChatSplit";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";

type TabBarConfig = { labels: boolean; activeBubble: boolean; bethlehem: boolean; bethlehemEndsAt?: string | null };
const TAB_BAR_DEFAULT: TabBarConfig = { labels: true, activeBubble: false, bethlehem: false };
const TAB_BAR_CACHE_KEY = "tabBarConfig";

/** Последний известный вид таб-бара из localStorage: без мигания при запуске, пока грузится ответ сервера. */
function readCachedTabBar(): TabBarConfig | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(TAB_BAR_CACHE_KEY) ?? "null") as Partial<TabBarConfig> | null;
    if (v && typeof v.labels === "boolean" && typeof v.activeBubble === "boolean") return { labels: v.labels, activeBubble: v.activeBubble, bethlehem: v.bethlehem === true, bethlehemEndsAt: v.bethlehemEndsAt ?? null };
  } catch {
    /* нет кэша */
  }
  return undefined;
}

async function fetchTabBarConfig(): Promise<TabBarConfig> {
  const token = getAuthToken();
  if (!token) return TAB_BAR_DEFAULT;
  const res = await apiFetch(`${getHttpApiBase()}/app/tab-bar`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("tab_bar_failed");
  const d = (await res.json()) as Partial<TabBarConfig>;
  const cfg = { labels: d.labels !== false, activeBubble: d.activeBubble === true, bethlehem: d.bethlehem === true, bethlehemEndsAt: d.bethlehemEndsAt ?? null };
  try {
    localStorage.setItem(TAB_BAR_CACHE_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
  return cfg;
}

/** Страховочный опрос: основное обновление идёт событиями сокета (newMessage, unreadChanged, connect), фокусом и возвратом из фона. */
const UNREAD_REFRESH_INTERVAL_MS = 300_000;

export default function TabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { socket } = usePresenceSocket();
  const tabBarOverlay = useTabBarOverlayOptional();
  const narrowForChatComposer = useMediaQuery(
    chatComposerTabLayoutMediaQuery(),
  );
  const chatSplit = useChatSplit();
  const [authEpoch, setAuthEpoch] = useState(0);
  /** Токен у localStorage недоступний на SSR — інакше кількість вкладок і active-іконка не збігаються з клієнтом (hydration error). */
  const [tabBarClientReady, setTabBarClientReady] = useState(false);

  const token = getAuthToken();
  const userId = token ? getUserIdFromJwt(token) : undefined;

  /**
   * Пока игрок в полноэкранной игре, навбар невидим: сводку непрочитанного не обновляем (ни по сообщениям, ни по таймеру).
   * Иначе каждое сообщение чата заставляет каждого игрока слать запрос на сервер, где в том же процессе тикает арена.
   * При выходе из игры эффект по pathname обновит устаревшие данные.
   */
  const inFullscreenGame = isFullscreenPath(pathname);

  /** Входящие заявки в друзья: красный бейдж на вкладке «Профиль» (список обновляется по сокету friends:changed). */
  const friendsQuery = useFriendsList(Boolean(userId));
  const friendRequests = friendsQuery.data?.incoming.length ?? 0;

  const unreadQuery = useQuery({
    ...unreadSummaryQueryOptions(userId),
    refetchInterval: inFullscreenGame ? false : UNREAD_REFRESH_INTERVAL_MS,
  });

  const unreadCount = Number(unreadQuery.data?.totalUnread ?? 0);

  /** Вид таб-бара задаётся в админке: подписи и «пузырёк» активной вкладки. */
  const tabBarQuery = useQuery({
    queryKey: queryKeys.announcements.tabBar(),
    queryFn: fetchTabBarConfig,
    enabled: Boolean(userId) && !inFullscreenGame,
    staleTime: 60_000,
    retry: false,
  });
  const tabBarCfg = tabBarQuery.data ?? (tabBarClientReady ? readCachedTabBar() : undefined) ?? TAB_BAR_DEFAULT;
  const showLabels = tabBarCfg.labels;

  /** Запрошення в «Кіношку» — бейдж на вкладці; оновлюється і сокет-подією `watch:invited`. */
  const watchRoomsOptions = watchRoomsQueryOptions(userId);
  const watchRoomsQuery = useQuery({
    ...watchRoomsOptions,
    enabled: watchRoomsOptions.enabled && !inFullscreenGame,
  });
  const watchInvitesCount = watchRoomsQuery.data?.invitations.length ?? 0;

  /**
   * Бейдж іконки = серверний знімок (badgeCount + badgeVersion). Застосовуємо при КОЖНОМУ оновленні зведення
   * (а не лише при зміні числа): так бейдж вирівнюється і після пропущених пушів, і після відновлення мережі.
   * Старішу версію, ніж уже застосував пуш, syncAppBadge відкидає.
   */
  const badgeCount = unreadQuery.data?.badgeCount;
  const badgeVersion = unreadQuery.data?.badgeVersion;
  const unreadUpdatedAt = unreadQuery.dataUpdatedAt;
  useEffect(() => {
    if (userId && typeof badgeCount === "number" && typeof badgeVersion === "number") {
      void syncAppBadge(userId, badgeCount, badgeVersion);
    }
  }, [userId, badgeCount, badgeVersion, unreadUpdatedAt]);

  /** Серія подій (focus, visibility, newMessage, зміна маршруту) зливається в один запит. */
  const refetchUnread = useCallback(() => {
    if (inFullscreenGame) return;
    requestUnreadSummaryRefresh(queryClient, userId);
  }, [queryClient, userId, inFullscreenGame]);

  /** Service Worker застосував пуш — звіряємо зведення з сервером (бейдж і список чатів). */
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "UNREAD_CHANGED") refetchUnread();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () =>
      navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [refetchUnread]);

  const hiddenRoutes = [
    "/",
    "/register",
    "/reset-password",
    "/choose-nickname",
    "/offline",
    "/privacy",
    "/terms",
  ];
  /** Список чатів — таб видимий; відкрита кімната — таб прихований, більше місця під листування. */
  const hideOnActiveChatRoom =
    (pathname.startsWith("/chat/") && !chatSplit) ||
    pathname.startsWith("/cinema/");
  const shouldHideTabBar =
    hideOnActiveChatRoom ||
    hiddenRoutes.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    );
  const hideForChatComposer =
    (tabBarOverlay?.chatComposerFocused ?? false) && narrowForChatComposer;

  /** Сезонная вкладка «Вифлеем»: включается в админке (флаг и даты), первая в панели. */
  const bethlehemTab = tabBarCfg.bethlehem;

  const isRouteActive = (route: string) =>
    pathname === route || pathname.startsWith(`${route}/`);

  useEffect(() => {
    setTabBarClientReady(true);
  }, []);

  useEffect(() => {
    if (!inFullscreenGame) prefetchAppEntryData(queryClient);
  }, [inFullscreenGame, queryClient]);

  useEffect(() => {
    const bump = () => setAuthEpoch((n) => n + 1);
    window.addEventListener(AUTH_CHANGED_EVENT, bump);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, bump);
  }, []);

  /** При навігації оновлюємо лише застарілі дані: свіжі (<20 с) беремо з кешу, без зайвого запиту на кожен перехід. */
  useEffect(() => {
    const state = queryClient.getQueryState(pushUnreadSummaryQueryKey(userId));
    if (state?.fetchStatus === "fetching") return;
    if (!state?.dataUpdatedAt || Date.now() - state.dataUpdatedAt > STALE.counter) {
      refetchUnread();
    }
  }, [pathname, authEpoch, refetchUnread, queryClient, userId]);

  useEffect(() => {
    const onFocus = () => refetchUnread();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refetchUnread();
      }
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("online", onFocus);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refetchUnread]);

  useEffect(() => {
    if (!socket) {
      return;
    }

    // Только личный список/приглашения: публичный список (больше) обновляет страница «Кіношка» сама.
    const refetchWatchRooms = () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.cinema.rooms(userId), exact: true });

    /** Нове повідомлення: бейдж оновлюємо, а історію закешованої (не відкритої) кімнати дописуємо прямо в кеш. */
    const onNewMessage = (message: RawHistoryMessage) => {
      refetchUnread();
      appendToCachedHistory(queryClient, message?.roomId, message);
    };
    socket.on("newMessage", onNewMessage);
    // Після відновлення сокета могли пропустити події — звіряємо лічильник із сервером.
    socket.on("connect", refetchUnread);
    // Чат прочитан на другом устройстве/вкладке — сверяем счётчик сразу (без 30-секундного опроса).
    socket.on("unreadChanged", refetchUnread);
    socket.on("watch:invited", refetchWatchRooms);
    // Комнату удалил хост (или меня убрали из неё): список обновляем сразу, даже если я сейчас не в зале.
    const onRoomGone = (p: { roomId?: string } | undefined) => {
      if (p?.roomId) dropWatchRoomFromCache(queryClient, p.roomId);
      else refetchWatchRooms();
    };
    socket.on("watch:roomDeleted", onRoomGone);
    socket.on("watch:removedFromRoom", onRoomGone);

    return () => {
      socket.off("newMessage", onNewMessage);
      socket.off("connect", refetchUnread);
      socket.off("unreadChanged", refetchUnread);
      socket.off("watch:invited", refetchWatchRooms);
      socket.off("watch:roomDeleted", onRoomGone);
      socket.off("watch:removedFromRoom", onRoomGone);
    };
  }, [socket, refetchUnread, queryClient, userId]);

  useEffect(() => {
    window.addEventListener(CHAT_UNREAD_CHANGED_EVENT, refetchUnread);

    return () => {
      window.removeEventListener(CHAT_UNREAD_CHANGED_EVENT, refetchUnread);
    };
  }, [refetchUnread]);

  const hideForFullscreen = (tabBarOverlay?.fullscreenActive ?? false) || isFullscreenPath(pathname);

  if (shouldHideTabBar || hideForChatComposer || hideForFullscreen) {
    return null;
  }

  return (
    <nav className={`${styles.nav} ${tabBarCfg.activeBubble ? styles.bubbleMode : ""}`}>
      <div className={styles.island}>
      {bethlehemTab ? (
        <Link className={styles.tabLink} data-tab="bethlehem" href="/bethlehem" prefetch={false}>
          <span
            className={`${styles.iconWrap} ${isRouteActive("/bethlehem") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
          >
            <svg
              className={`${styles.starIcon} ${isRouteActive("/bethlehem") ? styles.starActive : ""}`}
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-label="Вифлеем"
            >
              <path
                d="M12 2.5l1.7 6.3 5.8-2.9-2.9 5.8 6.3 1.7-6.3 1.7 2.9 5.8-5.8-2.9L12 21.5l-1.7-6.3-5.8 2.9 2.9-5.8L1 11.9l6.3-1.7-2.9-5.8 5.8 2.9z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          {showLabels ? (
            <span className={`${styles.tabLabel} ${isRouteActive("/bethlehem") ? styles.activeLabel : ""}`}>Вифлеем</span>
          ) : null}
        </Link>
      ) : null}
      <Link
        className={styles.tabLink}
        data-tab="bible"
        href="/bible"
        prefetch
        onPointerEnter={() => prefetchTabBibleData(queryClient)}
        onFocus={() => prefetchTabBibleData(queryClient)}
        onTouchStart={() => prefetchTabBibleData(queryClient)}
      >
        <span
          className={`${styles.iconWrap} ${isRouteActive("/bible") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
        >
          <Image
            src="/icon-bible.svg"
            alt={showLabels ? "" : t("bible")}
            width={24}
            height={24}
          />
        </span>
        {showLabels ? (
        <span
          className={`${styles.tabLabel} ${isRouteActive("/bible") ? styles.activeLabel : ""}`}
        >
          {t("bible")}
        </span>
        ) : null}
      </Link>
      <Link
        className={styles.tabLink}
        href="/chat"
        prefetch
        onPointerEnter={() => prefetchTabChatData(queryClient)}
        onFocus={() => prefetchTabChatData(queryClient)}
        onTouchStart={() => prefetchTabChatData(queryClient)}
      >
        <span
          className={`${styles.iconWrap} ${isRouteActive("/chat") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
        >
          <Image
            src="/icon-chat.svg"
            alt={showLabels ? "" : t("chat")}
            width={24}
            height={24}
            loading="eager"
          />
          {unreadCount > 0 ? (
            <span
              className={styles.unreadBadge}
              aria-label={t("unreadMessages", { count: unreadCount })}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </span>
        {showLabels ? (
        <span
          className={`${styles.tabLabel} ${isRouteActive("/chat") ? styles.activeLabel : ""}`}
        >
          {t("chat")}
        </span>
        ) : null}
      </Link>
      <Link
        className={styles.tabLink}
        href="/cinema"
        prefetch
        aria-label={t("cinema")}
        title={t("cinema")}
        onPointerEnter={() => prefetchTabCinemaData(queryClient)}
        onFocus={() => prefetchTabCinemaData(queryClient)}
        onTouchStart={() => prefetchTabCinemaData(queryClient)}
      >
        <span
          className={`${styles.iconWrap} ${isRouteActive("/cinema") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
        >
          <Image
            src="/icon-cinema.svg"
            alt={showLabels ? "" : t("cinema")}
            width={24}
            height={24}
          />
          {watchInvitesCount > 0 ? (
            <span
              className={styles.unreadBadge}
              aria-label={t("cinemaInvites", { count: watchInvitesCount })}
            >
              {watchInvitesCount > 9 ? "9+" : watchInvitesCount}
            </span>
          ) : null}
        </span>
        {showLabels ? (
        <span
          className={`${styles.tabLabel} ${isRouteActive("/cinema") ? styles.activeLabel : ""}`}
        >
          {t("cinema")}
        </span>
        ) : null}
      </Link>
      <Link
        className={styles.tabLink}
        href="/games"
        prefetch
        aria-label={t("games")}
        title={t("games")}
      >
        <span
          className={`${styles.iconWrap} ${isRouteActive("/games") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
        >
          <Image
            src="/icon-games.svg"
            alt={showLabels ? "" : t("games")}
            width={24}
            height={24}
          />
        </span>
        {showLabels ? (
        <span
          className={`${styles.tabLabel} ${isRouteActive("/games") ? styles.activeLabel : ""}`}
        >
          {t("games")}
        </span>
        ) : null}
      </Link>
      </div>
      <div className={`${styles.island} ${styles.profileIsland}`}>
      <Link
        className={styles.tabLink}
        href="/profile"
        prefetch
        onPointerEnter={() => prefetchTabProfileData(queryClient)}
        onFocus={() => prefetchTabProfileData(queryClient)}
        onTouchStart={() => prefetchTabProfileData(queryClient)}
      >
        <span
          className={`${styles.iconWrap} ${isRouteActive("/profile") ? `${styles.activeIcon} ${showLabels ? styles.withLabel : ""}` : ""}`}
        >
          <Image
            src="/icon-profile.svg"
            alt={showLabels ? "" : t("profile")}
            width={24}
            height={24}
          />
          {friendRequests > 0 ? (
            <span
              className={styles.unreadBadge}
              aria-label={t("friendRequests", { count: friendRequests })}
            >
              {friendRequests > 9 ? "9+" : friendRequests}
            </span>
          ) : null}
        </span>
        {showLabels ? (
        <span
          className={`${styles.tabLabel} ${isRouteActive("/profile") ? styles.activeLabel : ""}`}
        >
          {t("profile")}
        </span>
        ) : null}
      </Link>
      </div>
    </nav>
  );
}
