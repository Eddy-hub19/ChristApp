"use client";

import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { getInitials } from "@/lib/utils";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { formatLastSeenExact, formatLastSeenRelative } from "@/lib/chatLastSeenFormat";
import { activitySectionOf, sortByActivity, type ActivitySection } from "@/lib/memberActivity";
import { useSettledOrder } from "@/hooks/useSettledOrder";
import { isTesterUsername } from "@/lib/testerUsers";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./OnlineUsersDrawer.module.scss";

type DrawerUser = {
  id: string;
  username: string;
  nickname?: string | null;
  avatarUrl?: string | null;
  lastSeenAt?: string | null;
  isOnline: boolean;
};

type OnlineUsersDrawerProps = {
  /** `inline` — колонка всередині картки чату (десктоп); `overlay` — шар поверх екрана (вузький екран). */
  variant?: "overlay" | "inline";
  open?: boolean;
  title?: string;
  participants: DrawerUser[];
  /** Личный чат: «был(а) в сети сегодня в 14:30» вместо «3 ч назад». */
  exactLastSeen?: boolean;
  onClose?: () => void;
  onParticipantClick?: (participant: DrawerUser) => void;
  /** Общий чат: список содержит не всех участников, поле поиска показываем всегда и сообщаем строку наружу (поиск на сервере). */
  onQueryChange?: (query: string) => void;
  /** Ленивая пагинация: есть ещё страницы, и вызывается при прокрутке к концу списка (не при активном поиске). */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
};

/** З якої кількості учасників показуємо поле пошуку. */
const SEARCH_MIN_PARTICIPANTS = 8;
/** Свайп праворуч далі за цю відстань (або швидко) закриває панель. */
const SWIPE_CLOSE_OFFSET_PX = 80;
const SWIPE_CLOSE_VELOCITY = 500;

const SECTION_LABEL_KEY = {
  online: "participantsSectionOnline",
  recent: "participantsSectionRecent",
  earlier: "participantsSectionEarlier",
} as const;

function displayName(participant: DrawerUser) {
  return participant.nickname?.trim() || participant.username;
}

/** Содержимое строки: при смене статуса одного человека остальные строки не перерисовываются. */
const DrawerRowContent = memo(function DrawerRowContent({ id, name, avatarUrl, isOnline, status }: { id: string; name: string; avatarUrl?: string | null; isOnline: boolean; status: string }) {
  return (
    <>
      <span className={styles.avatar}>
        <AvatarWithFallback
          src={resolvePublicAvatarUrl(avatarUrl)}
          initials={getInitials(name)}
          colorSeed={id}
          width={36}
          height={36}
          imageClassName={styles.avatarImg}
          fallbackClassName={styles.avatarFallback}
          fallbackTag="span"
          fallbackTint="always"
        />
        <span className={`${styles.statusDot} ${isOnline ? styles.statusDotOnline : styles.statusDotOffline}`} aria-hidden />
      </span>
      <span className={styles.text}>
        <span className={styles.name}>{name}</span>
        {status ? <span className={`${styles.status} ${isOnline ? styles.statusOnline : ""}`}>{status}</span> : null}
      </span>
    </>
  );
});

export default function OnlineUsersDrawer({
  variant = "overlay",
  open,
  title = "Участники",
  participants,
  exactLastSeen = false,
  onClose,
  onParticipantClick,
  onQueryChange,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: OnlineUsersDrawerProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  /** «Був у мережі N хв тому» — оновлюємо раз на хвилину, а не на кожен рендер. */
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isOpen = Boolean(open && onClose);


  const sorted = useMemo(
    () =>
      sortByActivity(
        participants.filter((participant) => !isTesterUsername(participant.username)),
        (p) => ({ name: displayName(p), isOnline: p.isOnline, lastSeenAt: p.lastSeenAt }),
      ),
    [participants],
  );

  // Порядок і розділи оновлюються з невеликою затримкою й не під час скролу, дані — одразу.
  const settled = useSettledOrder(
    sorted,
    (p) => p.id,
    (p) =>
      activitySectionOf(
        { name: "", isOnline: p.isOnline, lastSeenAt: p.lastSeenAt },
        nowMs,
      ),
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^@/, "");
    if (!needle) return settled;
    return settled.filter(
      ({ item: p }) =>
        p.username.toLowerCase().includes(needle) ||
        (p.nickname ?? "").toLowerCase().includes(needle),
    );
  }, [settled, query]);
  const sentinelRef = useRef<HTMLLIElement | null>(null);
  const canLoadMore = hasMore && !loadingMore && !query.trim();
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  }, [onLoadMore]);
  // Достигли конца списка (с запасом 200 px) — просим следующую страницу. Пока панель закрыта или идёт загрузка, не следим.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!isOpen || !canLoadMore || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreRef.current?.();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen, canLoadMore, filtered.length]);

  useEffect(() => {
    if (!isOpen) return;
    const refresh = () => setNowMs(Date.now());
    // Панель живе змонтованою весь час — при відкритті одразу беремо свіжий час.
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 60_000);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isOpen]);

  useEffect(() => {
    if (variant !== "overlay" || !isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant, isOpen, onClose]);

  const statusText = (participant: DrawerUser) => {
    if (participant.isOnline) return t("onlineShort");
    if (!participant.lastSeenAt) return t("lastSeenRecently");
    if (exactLastSeen) {
      return formatLastSeenExact(participant.lastSeenAt, nowMs, locale, {
        justNow: () => t("lastSeenJustNow"),
        today: (time) => t("lastSeenExactToday", { time }),
        yesterday: (time) => t("lastSeenExactYesterday", { time }),
        onDate: (date, time) => t("lastSeenExactDate", { date, time }),
      });
    }
    return formatLastSeenRelative(participant.lastSeenAt, nowMs, {
      justNow: () => t("lastSeenJustNow"),
      minutes: (count) => t("lastSeenMinutes", { count }),
      hours: (count) => t("lastSeenHours", { count }),
      days: (count) => t("lastSeenDays", { count }),
    });
  };

  const header = (
    <div className={styles.header}>
      <h3 className={styles.title}>
        {title}
        <span className={styles.count}>{sorted.length}</span>
      </h3>
      <button
        type="button"
        className={styles.closeButton}
        onClick={onClose}
        aria-label={t("participantsClose")}
      >
        <X size={20} aria-hidden />
      </button>
    </div>
  );

  const body = (
    <>
      {sorted.length >= SEARCH_MIN_PARTICIPANTS || onQueryChange ? (
        <label className={styles.search}>
          <Search size={15} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              onQueryChange?.(event.target.value);
            }}
            placeholder={t("participantsSearch")}
            aria-label={t("participantsSearch")}
          />
        </label>
      ) : null}
      <ul className={styles.list}>
        {filtered.map(({ item: participant, group }, index) => {
          const sectionCount =
            index > 0 && filtered[index - 1].group === group
              ? 0
              : filtered.filter((row) => row.group === group).length;
          const name = displayName(participant);
          const status = statusText(participant);
          const content = (
            <DrawerRowContent id={participant.id} name={name} avatarUrl={participant.avatarUrl} isOnline={participant.isOnline} status={status} />
          );
          return (
            <Fragment key={participant.id}>
              {sectionCount > 0 ? (
                <li
                  className={styles.sectionTitle}
                  aria-label={
                    group === "online"
                      ? t("usersOnlineCount", { count: sectionCount })
                      : undefined
                  }
                >
                  {t(SECTION_LABEL_KEY[group as ActivitySection], { count: sectionCount })}
                </li>
              ) : null}
            <li>
              {onParticipantClick ? (
                <button
                  type="button"
                  className={`${styles.item} ${styles.itemClickable}`}
                  onClick={() => onParticipantClick(participant)}
                >
                  {content}
                </button>
              ) : (
                <div className={styles.item}>{content}</div>
              )}
            </li>
            </Fragment>
          );
        })}
        {filtered.length === 0 && !hasMore ? (
          <li className={styles.empty}>{t("participantsEmpty")}</li>
        ) : null}
        {hasMore && !query.trim() ? (
          <li ref={sentinelRef} aria-hidden className={styles.loadMore} data-load-more />
        ) : null}
      </ul>
    </>
  );

  if (variant === "inline") {
    if (!isOpen) return null;
    return (
      <aside className={styles.inlineRoot} aria-label={title}>
        {header}
        {body}
      </aside>
    );
  }

  if (typeof document === "undefined") return null;

  const handleDragEnd = (_event: unknown, info: PanInfo) => {
    if (
      info.offset.x > SWIPE_CLOSE_OFFSET_PX ||
      info.velocity.x > SWIPE_CLOSE_VELOCITY
    ) {
      onClose?.();
    }
  };

  // Портал у body: картка чату має власний z-index-контекст, тож усередині неї панель
  // не могла стати вище за перемикач теми й обрізалася висотою картки.
  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="participants-overlay"
          className={styles.overlay}
          onClick={onClose}
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.aside
            className={styles.drawer}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(event) => event.stopPropagation()}
            initial={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{ type: "tween", duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            drag={reduceMotion ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.6 }}
            dragDirectionLock
            onDragEnd={handleDragEnd}
          >
            {header}
            {body}
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
