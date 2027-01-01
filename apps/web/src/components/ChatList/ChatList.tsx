"use client";

import { formatUnreadCount } from "@/lib/formatUnread";
import {
  Fragment,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import Image from "next/image";
import { BookOpen, Clapperboard, GraduationCap, Headphones, ShieldCheck, type LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { PROMO_BANNERS, PROMO_DEFAULT, PROMO_POSTERS, PROMO_RIGHT_CARDS, PROMO_ROTATE_MS, pickPromo, slotNumber, type PromoCardsConfig, type PromoPoster, type PromoSection } from "@/components/ChatList/promoPoster";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import { getHttpApiBase } from "@/lib/apiBase";
import { queryKeys } from "@/lib/queryKeys";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/hooks/useAuth";
import { useAfterFirstPaint } from "@/hooks/useAfterFirstPaint";
import { fetchCurrentUser } from "@/lib/authSession";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import AppUpdates from "@/components/AppUpdates/AppUpdates";
import FeedbackButton from "@/components/Feedback/FeedbackButton";
import { Link } from "@/i18n/navigation";
import styles from "@/components/ChatList/ChatList.module.scss";
import HiddenChatsGroup from "@/components/ChatList/HiddenChatsGroup";
import { useHiddenChats } from "@/hooks/useHiddenChats";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import FlockResumeBanner from "@/components/FlockMiniGame/FlockResumeBanner";
import AnnouncementBanner from "@/components/AnnouncementBanner/AnnouncementBanner";
import NewYearButton from "@/components/NewYear/NewYearButton";
import WinterUpdateCard from "@/components/KingdomGame/winter/WinterUpdateCard";
import { GLOBAL_ROOM_ID, SHARE_WITH_JESUS_CHAT_ID } from "@/lib/chatRooms";
import { getInitials } from "@/lib/utils";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { formatLastSeenRelative } from "@/lib/chatLastSeenFormat";
import type { ChatListLast } from "@/lib/chatListPreview";
import { useSearchParams } from "next/navigation";
import { chatsForTab, loadChatTab, saveChatTab, type ChatTab } from "@/lib/chatTabs";
import ChatTabs from "@/components/ChatList/ChatTabs";
import FrequentFeatures from "@/components/ChatList/FrequentFeatures";
import ChannelsPanel from "@/components/Channels/ChannelsPanel";
import { useMyChannels } from "@/lib/channels/hooks";

/** Компактные галочки: одна - отправлено, две - прочитано (цвет акцента). */
function ReadTicks({ status, label }: { status: "sent" | "read"; label: string }) {
  return (
    <svg
      className={`${styles.readTicks} ${status === "read" ? styles.readTicksRead : ""}`}
      width="16"
      height="10"
      viewBox="0 0 16 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
    >
      <path d="M1.5 5.5 4.5 8.5 10 1.5" />
      {status === "read" ? <path d="M6.5 8.5 7.4 9.2 14 1.5" /> : null}
    </svg>
  );
}

export type ChatListItem = {
  id: string;
  title: string;
  titleLoading?: boolean;
  preview?: string;
  /** Последнее сообщение: из него строится `preview` на текущем языке. */
  last?: ChatListLast;
  /** Строка без переписки: чат открывается этим вызовом, а не переходом по ссылке. */
  onOpen?: () => void;
  /** Каналы идут на свою вкладку; всё остальное - «Личные». */
  kind?: "channel";
  timeLabel?: string;
  /** ISO-час останньої активності — для сортування приватних чатів (нові зверху під загальним чатом). */
  lastActivityAt?: string;
  avatarInitials?: string;
  avatarImage?: string;
  avatarClass?: string;
  unread?: boolean | number;
  href?: string;
  isOnline?: boolean;
  /** Чем занят собеседник в приложении («играет», «смотрит кино», «слушает радио»); показываем под ником. */
  activity?: string;
  /** ISO час останньої активності в мережі (співрозмовник у приватному чаті). */
  lastSeenAt?: string | null;
  /** Моё последнее сообщение в чате: «sent» - одна галочка, «read» - две (его прочитал хотя бы один собеседник). */
  lastOwnStatus?: "sent" | "read";
  /** Показати меню «⋯» з видаленням (загальний чат і службові рядки — без меню). */
  deletable?: boolean;
};

export type ChatCreateCandidate = {
  id: string;
  /** Відображуване ім'я (нік). */
  username: string;
  /** @username для пошуку. */
  handle: string;
  isOnline: boolean;
  hasDirectChat: boolean;
  avatarUrl?: string | null;
};

type ChatListProps = {
  items: ChatListItem[];
  /** Вкладка «Частые»: функции приложения и люди по убыванию активности. */
  frequentFeatures?: string[];
  frequentPeople?: ChatListItem[];
  onCreateChat?: (targetUserId: string) => void;
  chatCandidates?: ChatCreateCandidate[];
  /** Строка поиска в выборе собеседника: экран ищет людей на сервере (в каталоге только первая страница). */
  onCandidateSearch?: (query: string) => void;
  onDeleteChat?: (listItemId: string) => void;
  onPrefetchChat?: (listItemId: string) => void;
  /** Игрок уже заходил в «Отару» (получил 20 рубинов за первый вход): промо зовёт на новую карту, а не за рубинами. */
  flockEntered?: boolean;
  isLoading?: boolean;
};

function toRenderText(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return fallback;
}

const SECTION_ICONS: Record<PromoSection["id"], LucideIcon> = {
  bible: BookOpen,
  memorize: GraduationCap,
  cinema: Clapperboard,
  music: Headphones,
};

function SectionIcon({ id }: { id: PromoSection["id"] }) {
  const Icon = SECTION_ICONS[id];
  return <Icon size={17} strokeWidth={1.8} />;
}

const isPoster = (card: PromoPoster | PromoSection): card is PromoPoster => card.id === "kingdom" || card.id === "snow";

async function fetchPromoCards(): Promise<PromoCardsConfig> {
  const token = getAuthToken();
  if (!token) return PROMO_DEFAULT;
  const res = await apiFetch(`${getHttpApiBase()}/app/promo-cards`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return PROMO_DEFAULT;
  const d = (await res.json()) as Partial<PromoCardsConfig>;
  return {
    left: Array.isArray(d.left) && d.left.length ? d.left : PROMO_DEFAULT.left,
    right: Array.isArray(d.right) && d.right.length ? d.right : PROMO_DEFAULT.right,
    top: d.top ?? PROMO_DEFAULT.top,
  };
}

const SHOW_CHAT_LIST_SEARCH = false;

const NO_PEOPLE: ChatListItem[] = [];

function ChannelTabLink({ select }: { select: (tab: ChatTab) => void }) {
  const tab = useSearchParams().get("tab");
  useEffect(() => {
    select(tab === "channels" ? "channels" : loadChatTab());
  }, [tab, select]);
  return null;
}

const ChatList = ({
  items,
  frequentFeatures = [],
  frequentPeople = NO_PEOPLE,
  onCreateChat,
  chatCandidates = [],
  onCandidateSearch,
  onDeleteChat,
  onPrefetchChat,
  flockEntered = false,
  isLoading = false,
}: ChatListProps) => {
  const locale = useLocale();
  const t = useTranslations("chat");
  const { user: authUser } = useAuth();
  const showAdminButton = useAdminAccess().role !== null;
  // статус VIP может поменять админ: при возвращении на вкладку (не чаще раза в 5 минут) перечитываем профиль
  useEffect(() => {
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5 * 60_000) return;
      last = Date.now();
      void fetchCurrentUser().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  const [tab, setTab] = useState<ChatTab>("personal");
  // из хранилища читаем после монтирования, чтобы не ломать гидрацию

  const selectTab = useCallback((next: ChatTab) => {
    setTab(next);
    saveChatTab(next);
  }, []);
  const { hidden, setHidden, failed: hideFailed } = useHiddenChats(authUser?.id);
  const tabList = useMemo(() => chatsForTab(items, tab, frequentPeople), [items, tab, frequentPeople]);
  // скрытые уходят из «Личных» и «Частых»; каналы и карточки игр и разделов не трогаем
  const list = useMemo(() => (tab === "channels" ? tabList : tabList.filter((chat) => !hidden.has(chat.id))), [tabList, tab, hidden]);
  const hiddenList = useMemo(() => chatsForTab(items, "personal", NO_PEOPLE).filter((chat) => hidden.has(chat.id)), [items, hidden]);
  const hiddenUnread = hiddenList.reduce((sum, chat) => sum + (typeof chat.unread === "number" ? chat.unread : chat.unread ? 1 : 0), 0);
  /** Режим выбора нескольких чатов для скрытия; null - выключен. */
  const [selected, setSelected] = useState<Set<string> | null>(null);
  useEffect(() => setSelected(null), [tab]);
  const toggleSelected = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const channelsUnread = Boolean(useMyChannels().data?.some((c) => c.unread));
  const unreadTabs = useMemo<ChatTab[]>(
    () => [
      ...(chatsForTab(items, "personal", NO_PEOPLE).some((chat) => Boolean(chat.unread)) ? (["personal"] as const) : []),
      ...(channelsUnread ? (["channels"] as const) : []),
    ],
    [items, channelsUnread],
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  // Промо-плашки: что крутится, задаёт админ; карточка меняется каждые 30 минут. Окно считаем после монтирования, чтобы не ломать гидрацию.
  const afterFirstPaint = useAfterFirstPaint();
  const { data: promoCfg = PROMO_DEFAULT } = useQuery({
    queryKey: queryKeys.announcements.promoCards(),
    queryFn: fetchPromoCards,
    enabled: Boolean(getAuthToken()) && afterFirstPaint, // постер с дефолтным конфигом показывается сразу
    staleTime: 5 * 60_000, // админ меняет редко; фокус перезапрашивает только устаревшее
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
  const [promoSlot, setPromoSlot] = useState(0);
  useEffect(() => {
    const tick = () => setPromoSlot(slotNumber(Date.now()));
    tick();
    const id = window.setInterval(tick, Math.min(PROMO_ROTATE_MS, 30_000));
    return () => window.clearInterval(id);
  }, []);
  const poster = pickPromo(PROMO_POSTERS, promoCfg.left, promoSlot);
  /* Ту же игру, что уже слева, справа не повторяем (если там есть что-то ещё). */
  const rightIds = promoCfg.right.filter((id) => id !== poster.id);
  const rightCard = pickPromo<PromoPoster | PromoSection>(PROMO_RIGHT_CARDS, rightIds.length ? rightIds : promoCfg.right, promoSlot);
  /** Картинка карточки королевства: выбирает админ (дневная, ночная или обычная). */
  const kingdomPicture = PROMO_BANNERS.find((b) => b.id === promoCfg.top)?.banner;
  /** Игровая карточка: может стоять и слева, и справа. */
  const posterCard = (card: PromoPoster, side: "left" | "right") => (
    <Link
      href={card.href}
      className={`${styles.promoCard} ${styles.promoFlock} ${card.id === "kingdom" ? styles.promoKingdom : styles.promoSnow}`}
      style={{ backgroundImage: `linear-gradient(180deg, rgba(8, 20, 40, 0.1) 25%, rgba(8, 20, 40, 0.78)), url("${(card.id === "kingdom" && kingdomPicture) || card.banner}")` }}
      prefetch={false}
      key={`${side}-${card.id}`}
    >
      <span className={styles.promoBadge}>{t("promo.badge")}</span>
      <span className={styles.promoTitle}>{t(`promo.${card.titleKey}`)}</span>
      <span className={styles.promoText}>{t(card.href === "/games/flock" && !flockEntered ? "promo.flockText" : `promo.${card.textKey}`)}</span>
      <span className={styles.promoCta}>{t("promo.flockCta")}</span>
    </Link>
  );
  const [isUserPickerOpen, setIsUserPickerOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [swipeOpenChatId, setSwipeOpenChatId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const swipeGestureRef = useRef<{
    chatId: string;
    x0: number;
    y0: number;
  } | null>(null);
  const swipeOpenChatIdRef = useRef<string | null>(null);
  const openMenuIdRef = useRef<string | null>(null);

  swipeOpenChatIdRef.current = swipeOpenChatId;
  openMenuIdRef.current = openMenuId;

  const normalizedSearch = searchValue.trim().toLowerCase();

  const filteredChatList = useMemo(() => {
    if (!normalizedSearch) {
      return list;
    }
    // поиск находит и скрытые переписки
    return tabList.filter((chat) => {
      const title = toRenderText(chat.title).toLowerCase();
      const preview = toRenderText(chat.preview).toLowerCase();
      return (
        title.includes(normalizedSearch) || preview.includes(normalizedSearch)
      );
    });
  }, [list, tabList, normalizedSearch]);

  useEffect(() => {
    // сервер опрашиваем только пока открыт выбор собеседника, а не при любом поиске по списку чатов
    onCandidateSearch?.(isUserPickerOpen ? normalizedSearch : "");
  }, [isUserPickerOpen, normalizedSearch, onCandidateSearch]);

  const filteredCandidates = useMemo(() => {
    if (!normalizedSearch) {
      return chatCandidates;
    }

    return chatCandidates.filter((candidate) => {
      const q = normalizedSearch.replace(/^@/, "");
      const nameMatch = candidate.username
        .toLowerCase()
        .includes(normalizedSearch);
      const handleMatch = candidate.handle.toLowerCase().includes(q);
      return nameMatch || handleMatch;
    });
  }, [chatCandidates, normalizedSearch]);

  const recentSplitIndex = useMemo(() => {
    // «Частые» отсортированы по активности, а не по времени
    if (tab === "frequent") return null;
    const globalChatIndex = filteredChatList.findIndex(
      (chat) => chat.id === GLOBAL_ROOM_ID,
    );

    // Find first chat older than 2 days.
    const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
    const cutoffTime = nowMs - TWO_DAYS_MS;
    let firstOldChatIndex: number | null = null;

    for (let i = 0; i < filteredChatList.length; i++) {
      const chat = filteredChatList[i];
      if (!chat.lastActivityAt) {
        continue;
      }
      const activityTime = new Date(chat.lastActivityAt).getTime();
      if (activityTime < cutoffTime) {
        firstOldChatIndex = i;
        break;
      }
    }

    if (firstOldChatIndex == null || firstOldChatIndex <= 0) {
      return null;
    }

    // Keep global chat above the Recent divider for all users.
    if (globalChatIndex >= 0) {
      const minDividerIndex = globalChatIndex + 1;
      return minDividerIndex < filteredChatList.length
        ? Math.max(firstOldChatIndex, minDividerIndex)
        : null;
    }

    return firstOldChatIndex;
  }, [filteredChatList, nowMs, tab]);

  const searchPlaceholder = t("listSearchPlaceholder");

  const weekdayFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short" }),
    [locale],
  );

  const getWeekdayLabel = useCallback(
    (lastActivityAt?: string) => {
      if (!lastActivityAt) {
        return "";
      }
      const parsedDate = new Date(lastActivityAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return "";
      }
      return weekdayFormatter.format(parsedDate);
    },
    [weekdayFormatter],
  );

  const renderSearchField = (id: string, autoFocus?: boolean) => (
    <label className={styles.userPickerSearch} htmlFor={id}>
      <Image
        src="/icon-search.svg"
        alt=""
        width={16}
        height={16}
        className={styles.userPickerSearchIcon}
        aria-hidden
      />
      <input
        id={id}
        className={styles.userPickerSearchInput}
        type="search"
        value={searchValue}
        onChange={(event) => setSearchValue(event.target.value)}
        placeholder={searchPlaceholder}
        autoFocus={Boolean(autoFocus)}
        autoComplete="off"
        enterKeyHint="search"
      />
    </label>
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isUserPickerOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsUserPickerOpen(false);
        setSearchValue("");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUserPickerOpen]);

  useEffect(() => {
    if (!openMenuId && !swipeOpenChatId) {
      return;
    }

    const onPointerDown = (event: Event) => {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        menuTriggerRef.current?.contains(target)
      ) {
        return;
      }
      const el = target instanceof Element ? target : null;
      const hitItem = el?.closest?.("[data-chat-item-id]");
      const hitId =
        hitItem instanceof HTMLElement
          ? (hitItem.dataset.chatItemId ?? null)
          : null;

      setOpenMenuId(null);

      const openSwipe = swipeOpenChatIdRef.current;
      if (openSwipe && hitId !== openSwipe) {
        setSwipeOpenChatId(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuId(null);
        setSwipeOpenChatId(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId, swipeOpenChatId]);

  const handleSwipeTouchStart = useCallback(
    (chatId: string, event: ReactTouchEvent) => {
      if (event.touches.length !== 1) {
        return;
      }
      const t = event.touches[0];
      swipeGestureRef.current = { chatId, x0: t.clientX, y0: t.clientY };
    },
    [],
  );

  const handleSwipeTouchMove = useCallback(
    (chatId: string, event: ReactTouchEvent) => {
      const g = swipeGestureRef.current;
      if (!g || g.chatId !== chatId || event.touches.length !== 1) {
        return;
      }
      const t = event.touches[0];
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        event.preventDefault();
      }
    },
    [],
  );

  const handleSwipeTouchEnd = useCallback(
    (chatId: string, event: ReactTouchEvent) => {
      const g = swipeGestureRef.current;
      if (!g || g.chatId !== chatId) {
        return;
      }
      swipeGestureRef.current = null;
      const t = event.changedTouches[0];
      if (!t) {
        return;
      }
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (Math.abs(dx) < 28 && Math.abs(dy) < 28) {
        return;
      }
      if (Math.abs(dx) < Math.abs(dy) * 1.15) {
        return;
      }
      const threshold = 44;
      const rowOpen =
        swipeOpenChatIdRef.current === chatId ||
        openMenuIdRef.current === chatId;
      if (dx < -threshold && !rowOpen) {
        setSwipeOpenChatId(chatId);
        setOpenMenuId(null);
        return;
      }
      if (dx > threshold && rowOpen) {
        setSwipeOpenChatId((cur) => (cur === chatId ? null : cur));
        setOpenMenuId((cur) => (cur === chatId ? null : cur));
      }
    },
    [],
  );

  const handleSwipeTouchCancel = useCallback((chatId: string) => {
    if (swipeGestureRef.current?.chatId === chatId) {
      swipeGestureRef.current = null;
    }
  }, []);

  const closeUserPicker = () => {
    setIsUserPickerOpen(false);
    setSearchValue("");
  };

  const openUserPicker = () => {
    if (!onCreateChat) return;
    setIsUserPickerOpen(true);
  };

  const handleSelectCandidate = (targetUserId: string) => {
    onCreateChat?.(targetUserId);
    closeUserPicker();
  };

  /** Скрыть можно любую личную переписку: не общий чат, не служебные строки и не ещё не начатый разговор. */
  const canHide = (chat: ChatListItem) =>
    chat.id !== GLOBAL_ROOM_ID && chat.id !== SHARE_WITH_JESUS_CHAT_ID && !chat.onOpen && chat.kind !== "channel" && Boolean(chat.href);

  const renderChat = (chat: ChatListItem) => (
    <li
                    key={chat.id}
                    className={styles.chatItem}
                    data-chat-item-id={chat.id}
                    data-has-chat-menu={
                      canHide(chat) ? "" : undefined
                    }
                    data-menu-open={openMenuId === chat.id ? "" : undefined}
                    data-selecting={selected && canHide(chat) && !hidden.has(chat.id) ? "" : undefined}
                    onContextMenu={(event) => {
                      if (!canHide(chat) || selected) return;
                      event.preventDefault();
                      setOpenMenuId(chat.id);
                    }}
                    data-swipe-open={
                      canHide(chat) &&
                      (swipeOpenChatId === chat.id || openMenuId === chat.id)
                        ? ""
                        : undefined
                    }
                  >
                    {selected && canHide(chat) && !hidden.has(chat.id) ? (
                      <button
                        type="button"
                        className={styles.chatSelect}
                        aria-pressed={selected.has(chat.id)}
                        aria-label={toRenderText(chat.title)}
                        onClick={() => toggleSelected(chat.id)}
                      />
                    ) : null}
                    {(() => {
                      const unreadCount =
                        typeof chat.unread === "number"
                          ? chat.unread
                          : chat.unread
                            ? 1
                            : 0;
                      const isCompactPreviewRow = chat.id !== GLOBAL_ROOM_ID;
                      const showMenu = canHide(chat) && !selected;
                      const menuOpen = openMenuId === chat.id;
                      const closeSwipeOnMainTap = (
                        event: MouseEvent<HTMLAnchorElement | HTMLDivElement>,
                      ) => {
                        if (!showMenu) {
                          return;
                        }
                        if (openMenuId === chat.id) {
                          return;
                        }
                        if (swipeOpenChatId !== chat.id) {
                          return;
                        }
                        event.preventDefault();
                        event.stopPropagation();
                        setSwipeOpenChatId(null);
                      };
                      const safeTitle = toRenderText(chat.title);
                      const safeTimeLabel = toRenderText(chat.timeLabel);
                      const weekdayLabel = getWeekdayLabel(chat.lastActivityAt);
                      const chatTimeLabel =
                        safeTimeLabel && weekdayLabel
                          ? `${safeTimeLabel}, ${weekdayLabel}`
                          : safeTimeLabel || weekdayLabel;
                      const safePreview = toRenderText(chat.preview);
                      const presenceSubtitle =
                        chat.id !== GLOBAL_ROOM_ID &&
                        chat.id !== SHARE_WITH_JESUS_CHAT_ID &&
                        !chat.isOnline &&
                        chat.lastSeenAt
                          ? formatLastSeenRelative(chat.lastSeenAt, nowMs, {
                              justNow: () => t("lastSeenJustNow"),
                              minutes: (n) => t("lastSeenMinutes", { count: n }),
                              hours: (n) => t("lastSeenHours", { count: n }),
                              days: (n) => t("lastSeenDays", { count: n }),
                            })
                          : "";

                      const mainInner = (
                        <>
                          <div
                            className={
                              chat.isOnline
                                ? `${styles.avatarWrapper} ${styles.avatarWrapperOnline}`
                                : styles.avatarWrapper
                            }
                            title={chat.isOnline ? t("onlineTitle") : undefined}
                          >
                            <span className={styles.avatarCircle}>
                              <AvatarWithFallback
                                src={chat.avatarImage}
                                initials={chat.avatarInitials ?? "?"}
                                colorSeed={chat.id}
                                width={40}
                                height={40}
                                imageClassName={
                                  chat.avatarClass
                                    ? `${styles.avatarImage} ${chat.avatarClass}`
                                    : styles.avatarImage
                                }
                                fallbackClassName={styles.avatarInitials}
                              />
                            </span>
                            {chat.isOnline ? (
                              <span
                                className={styles.avatarOnlineDot}
                                aria-hidden
                              />
                            ) : null}
                          </div>
                          <div className={styles.chatInfo}>
                            <div className={styles.titleBlock}>
                              <div className={styles.titleRow}>
                                {chat.titleLoading ? (
                                  <span
                                    className={styles.chatInlineSkeletonTitle}
                                    aria-hidden
                                  />
                                ) : (
                                  <h3 className={styles.title}>{safeTitle}</h3>
                                )}
                              </div>
                              <span className={styles.chatTime}>
                                {chat.lastOwnStatus ? (
                                  <ReadTicks
                                    status={chat.lastOwnStatus}
                                    label={t(
                                      chat.lastOwnStatus === "read"
                                        ? "messageReadTick"
                                        : "messageSentTick",
                                    )}
                                  />
                                ) : null}
                                {chatTimeLabel}
                              </span>
                            </div>
                            {chat.activity ? (
                              <p className={`${styles.presenceSubtitle} ${styles.activitySubtitle}`}>
                                {chat.activity}
                              </p>
                            ) : presenceSubtitle ? (
                              <p className={styles.presenceSubtitle}>
                                {presenceSubtitle}
                              </p>
                            ) : null}

                            <div className={styles.previewRow}>
                              {chat.titleLoading ? (
                                <span
                                  className={styles.chatInlineSkeletonPreview}
                                  aria-hidden
                                />
                              ) : (
                                <p
                                  className={
                                    isCompactPreviewRow
                                      ? `${styles.chatPreview} ${styles.chatPreviewDirect}`
                                      : styles.chatPreview
                                  }
                                >
                                  {safePreview}
                                </p>
                              )}
                              {unreadCount > 0 ? (
                                <span className={styles.unreadBadge}>
                                  {formatUnreadCount(unreadCount)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </>
                      );

                      const linkOrStatic =
                        chat.href != null && chat.href !== "" ? (
                          <Link
                            href={chat.href}
                            className={styles.chatItemMainLink}
                            onMouseEnter={() => onPrefetchChat?.(chat.id)}
                            onFocus={() => onPrefetchChat?.(chat.id)}
                            onTouchStart={() => onPrefetchChat?.(chat.id)}
                            onClickCapture={closeSwipeOnMainTap}
                            onClick={(event) => {
                              if (!chat.onOpen) return;
                              event.preventDefault();
                              chat.onOpen();
                            }}
                          >
                            {mainInner}
                          </Link>
                        ) : (
                          <div
                            className={styles.chatItemMainLink}
                            onClickCapture={closeSwipeOnMainTap}
                          >
                            {mainInner}
                          </div>
                        );

                      return (
                        <div className={styles.chatItemWrapper}>
                          <div className={styles.chatItemContent}>
                            <div
                              className={styles.chatItemSwipeClip}
                              onTouchStart={
                                showMenu
                                  ? (e) => handleSwipeTouchStart(chat.id, e)
                                  : undefined
                              }
                              onTouchMove={
                                showMenu
                                  ? (e) => handleSwipeTouchMove(chat.id, e)
                                  : undefined
                              }
                              onTouchEnd={
                                showMenu
                                  ? (e) => handleSwipeTouchEnd(chat.id, e)
                                  : undefined
                              }
                              onTouchCancel={
                                showMenu
                                  ? () => handleSwipeTouchCancel(chat.id)
                                  : undefined
                              }
                            >
                              <div className={styles.chatItemSwipeTrack}>
                                {linkOrStatic}
                                {showMenu ? (
                                  <div
                                    className={styles.chatItemMenuWrap}
                                    data-open={menuOpen ? "true" : undefined}
                                  >
                                    <button
                                      type="button"
                                      ref={menuOpen ? menuTriggerRef : undefined}
                                      className={styles.chatItemMenuButton}
                                      aria-label={t("chatMenuAria")}
                                      aria-haspopup="menu"
                                      aria-expanded={menuOpen}
                                      onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        setOpenMenuId((current) =>
                                          current === chat.id ? null : chat.id,
                                        );
                                      }}
                                    >
                                      ⋯
                                    </button>
                                    {menuOpen ? (
                                      <div
                                        ref={menuRef}
                                        className={styles.chatItemMenu}
                                        role="menu"
                                      >
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className={`${styles.chatItemMenuItem} ${styles.chatItemMenuPlain}`}
                                          onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            setOpenMenuId(null);
                                            setSwipeOpenChatId(null);
                                            setHidden([chat.id], !hidden.has(chat.id));
                                          }}
                                        >
                                          {t(hidden.has(chat.id) ? "hiddenChats.restore" : "hiddenChats.hide")}
                                        </button>
                                        {!hidden.has(chat.id) ? (
                                          <button
                                            type="button"
                                            role="menuitem"
                                            className={`${styles.chatItemMenuItem} ${styles.chatItemMenuPlain}`}
                                            onClick={(event) => {
                                              event.preventDefault();
                                              event.stopPropagation();
                                              setOpenMenuId(null);
                                              setSwipeOpenChatId(null);
                                              setSelected(new Set([chat.id]));
                                            }}
                                          >
                                            {t("hiddenChats.selectMany")}
                                          </button>
                                        ) : null}
                                        {chat.deletable && onDeleteChat ? (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className={styles.chatItemMenuItem}
                                          onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            setOpenMenuId(null);
                                            if (
                                              window.confirm(
                                                t("deleteChatConfirm"),
                                              )
                                            ) {
                                              onDeleteChat?.(chat.id);
                                            }
                                          }}
                                        >
                                          {t("deleteChat")}
                                        </button>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </li>
  );

  return (
    <section className={styles.chatListSection}>
      {isUserPickerOpen && (
        <div className={styles.userPickerOverlay} onClick={closeUserPicker}>
          <section
            className={styles.userPicker}
            role="dialog"
            aria-modal="true"
            aria-label={t("userPickerAria")}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.userPickerHeader}>
              <div>
                <h3 className={styles.userPickerTitle}>
                  {t("userPickerTitle")}
                </h3>
                <p className={styles.userPickerSubtitle}>
                  {t("userPickerSubtitle")}
                </p>
              </div>
              <button
                type="button"
                className={styles.userPickerCloseButton}
                onClick={closeUserPicker}
                aria-label={t("close")}
              >
                ✕
              </button>
            </div>

            {renderSearchField("chat-user-picker-search", true)}

            <ul className={styles.userPickerList}>
              {filteredCandidates.map((candidate) => {
                const pickerAvatarSrc = resolvePublicAvatarUrl(
                  candidate.avatarUrl,
                );

                return (
                  <li key={candidate.id} className={styles.userPickerListItem}>
                    <button
                      type="button"
                      className={styles.userPickerItem}
                      onClick={() => handleSelectCandidate(candidate.id)}
                    >
                      <span
                        className={
                          candidate.isOnline
                            ? `${styles.userPickerAvatarWrap} ${styles.userPickerAvatarWrapOnline}`
                            : styles.userPickerAvatarWrap
                        }
                      >
                        <AvatarWithFallback
                          src={pickerAvatarSrc}
                          initials={getInitials(candidate.username)}
                          colorSeed={candidate.id}
                          width={40}
                          height={40}
                          imageClassName={styles.userPickerAvatarImg}
                          fallbackClassName={styles.userPickerAvatar}
                          fallbackTag="span"
                        />
                        {candidate.isOnline ? (
                          <span
                            className={styles.userPickerOnlineDot}
                            aria-hidden
                          />
                        ) : null}
                      </span>

                      <span className={styles.userPickerInfo}>
                        <span className={styles.userPickerNameRow}>
                          <span className={styles.userPickerName}>
                            {candidate.username}
                          </span>
                        </span>
                        <span className={styles.userPickerHandle}>
                          @{candidate.handle}
                        </span>
                      </span>

                      <span
                        className={
                          candidate.hasDirectChat
                            ? styles.userPickerBadgeExisting
                            : styles.userPickerBadgeNew
                        }
                      >
                        {candidate.hasDirectChat
                          ? t("badgeExistingChat")
                          : t("badgeNew")}
                      </span>
                    </button>
                  </li>
                );
              })}

              {filteredCandidates.length === 0 && (
                <li className={styles.userPickerEmpty}>
                  {chatCandidates.length === 0
                    ? t("userPickerNoUsers")
                    : t("userPickerNoMatch")}
                </li>
              )}
            </ul>
          </section>
        </div>
      )}

      <div className={styles.chatListWrapper}>
        {/* Плашка «Вы VIP» (components/VipBadge) пока скрыта: не нужна. */}
        <div className={styles.header} data-weather-ignore>
          <div className={styles.titleGroup}>
            <span className={styles.logoWrap}>
              <Image
                src="/christ-app-sheep-logo.svg"
                alt=""
                width={44}
                height={44}
                className={styles.sheepLogo}
                aria-hidden
              />
              <span className={styles.santaHat} aria-hidden />
            </span>
            <h2 className={styles.brandTitle}>ChristApp</h2>
          </div>
          <div className={styles.headerActions}>
            <FeedbackButton className={styles.musicButton} />
            <Link
              href="/music"
              className={styles.musicButton}
              aria-label={t("musicAria")}
              title={t("musicTitle")}
              prefetch={false}
            >
              <Headphones size={20} strokeWidth={2.1} aria-hidden />
            </Link>
            {showAdminButton ? (
              <Link
                href="/admin"
                className={styles.adminButton}
                aria-label={t("adminDashboardAria")}
                title={t("adminDashboardTitle")}
                prefetch={false}
              >
                <ShieldCheck size={20} strokeWidth={2.1} aria-hidden />
              </Link>
            ) : null}
            <AppUpdates buttonClassName={styles.updatesButton} />
            <button
              className={styles.newChatButton}
              onClick={openUserPicker}
              type="button"
              data-onboard="chat-new"
              aria-label={t("newChatAria")}
              title={t("newChatTitle")}
            >
              <Image
                src="/icon-newChat.svg"
                alt={t("newChatImageAlt")}
                width={24}
                height={24}
                className={styles.newChatIcon}
              />
            </button>
          </div>
        </div>
        {/* Поиск по списку чатов временно скрыт: чтобы вернуть, поставьте SHOW_CHAT_LIST_SEARCH = true. */}
        {SHOW_CHAT_LIST_SEARCH ? (
          <div className={styles.searchBar}>
            {renderSearchField("chat-list-search")}
          </div>
        ) : null}

        <NewYearButton />
        <WinterUpdateCard />
        <AnnouncementBanner />

        <FlockResumeBanner />

        {!normalizedSearch ? (
          <div className={styles.promoGrid}>
            {posterCard(poster, "left")}
            {isPoster(rightCard) ? (
              posterCard(rightCard, "right")
            ) : (
              <Link
                href={rightCard.href}
                className={`${styles.promoCard} ${styles.promoSection}`}
                data-promo-section={rightCard.id}
                style={{ backgroundImage: `url("${rightCard.banner}")` }}
                key={rightCard.id}
              >
                <span className={styles.promoArt} aria-hidden>
                  <SectionIcon id={rightCard.id} />
                </span>
                <span className={styles.promoTitle}>{t(`promo.${rightCard.titleKey}`)}</span>
                <span className={styles.promoText}>{t(`promo.${rightCard.textKey}`)}</span>
              </Link>
            )}
          </div>
        ) : null}

        <Suspense fallback={null}>
          <ChannelTabLink select={setTab} />
        </Suspense>
        <ChatTabs tab={tab} onSelect={selectTab} unread={unreadTabs} />

        {tab === "frequent" ? <FrequentFeatures ids={frequentFeatures} /> : null}

        {tab === "channels" ? <ChannelsPanel /> : null}

        {selected ? (
          <div className={styles.selectBar} role="toolbar">
            <span>{t("hiddenChats.selected", { count: selected.size })}</span>
            <button type="button" onClick={() => setSelected(new Set(filteredChatList.filter(canHide).map((chat) => chat.id)))}>
              {t("hiddenChats.selectAll")}
            </button>
            <button
              type="button"
              className={styles.selectBarMain}
              disabled={!selected.size}
              onClick={() => {
                setHidden([...selected], true);
                setSelected(null);
              }}
            >
              {t("hiddenChats.hideSelected")}
            </button>
            <button type="button" onClick={() => setSelected(null)}>
              {t("hiddenChats.cancel")}
            </button>
          </div>
        ) : null}

        {hideFailed ? (
          <p className={styles.hiddenError} role="alert">
            {t("hiddenChats.failed")}
          </p>
        ) : null}

        {tab === "personal" && !isLoading && !normalizedSearch && hiddenList.length > 0 ? (
          <HiddenChatsGroup count={hiddenList.length} unread={hiddenUnread}>
            <ul className={styles.chatList}>
              {hiddenList.map((chat) => (
                <Fragment key={chat.id}>{renderChat(chat)}</Fragment>
              ))}
            </ul>
          </HiddenChatsGroup>
        ) : null}

          <ul key={tab} hidden={tab === "channels"} id={tab === "channels" ? undefined : "chat-tab-panel"} role="tabpanel" aria-labelledby={`chat-tab-${tab}`} className={styles.chatList}>
            {isLoading
              ? Array.from({ length: 6 }, (_, index) => (
                  <li
                    key={`chat-skeleton-${index}`}
                    className={styles.chatItemSkeleton}
                    aria-hidden
                  >
                    <span className={styles.chatItemSkeletonAvatar} />
                    <div className={styles.chatItemSkeletonBody}>
                      <span className={styles.chatItemSkeletonTitle} />
                      <span className={styles.chatItemSkeletonPreview} />
                    </div>
                  </li>
                ))
              : null}

            {!isLoading && filteredChatList.length === 0 && normalizedSearch ? (
              <li className={styles.chatListNoResults}>{t("listNoResults")}</li>
            ) : null}

            {!isLoading && filteredChatList.length === 0 && !normalizedSearch ? (
              <li className={styles.chatListNoResults}>{t(`tabs.empty.${tab}`)}</li>
            ) : null}

            {!isLoading &&
              filteredChatList.map((chat, index) => (
                <Fragment key={chat.id}>
                  {renderChat(chat)}
                  {recentSplitIndex !== null && index === recentSplitIndex - 1 ? (
                    <li
                      key="recent-divider"
                      className={styles.recentDivider}
                      aria-label={t("recentDividerAria")}
                    >
                      <span className={styles.recentDividerLine} aria-hidden />
                      <span className={styles.recentDividerLabel}>
                        {t("recentDividerLabel")}
                      </span>
                      <span className={styles.recentDividerLine} aria-hidden />
                    </li>
                  ) : null}
                </Fragment>
              ))}
          </ul>
      </div>
    </section>
  );
};

export default ChatList;
