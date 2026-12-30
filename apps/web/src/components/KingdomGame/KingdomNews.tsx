"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { NEWS_OK, NEWS_TITLE, latestNews, saveNewsSeen, type NewsEntry, type NewsIcon, type NewsLang } from "./kingdomNewsData";
import styles from "./KingdomNews.module.scss";

const GOLD = "#f0c14b";
const EDGE = "#7a4a12";

const svg = (children: ReactNode) => (
  <svg width={34} height={34} viewBox="0 0 32 32" aria-hidden strokeLinejoin="round" strokeLinecap="round">
    {children}
  </svg>
);

/** Иконки в стиле Королевства: тёплое золото, коричневый контур, зелень и камень. */
const ICONS: Record<NewsIcon, () => ReactNode> = {
  garden: () =>
    svg(
      <>
        <path d="M3 22l13-7 13 7-13 7z" fill="#8a5a2b" stroke={EDGE} strokeWidth="1.6" />
        <path d="M16 22V12" stroke="#2f7a34" strokeWidth="2" />
        <path d="M16 14c-1-5-5-6-8-5 0 4 3 6 8 5z" fill="#5fae4b" stroke="#2f7a34" strokeWidth="1.4" />
        <path d="M16 12c1-5 5-6 8-5 0 4-3 6-8 5z" fill="#86cf5f" stroke="#2f7a34" strokeWidth="1.4" />
      </>,
    ),
  plots: () =>
    svg(
      <>
        <path d="M4 25l12-6 12 6-12 5z" fill="#b8884e" stroke={EDGE} strokeWidth="1.6" strokeDasharray="3 2" />
        <path d="M9 16V9l7-5 7 5v7" fill="#f3e2b8" stroke={EDGE} strokeWidth="1.6" />
        <path d="M7 10l9-7 9 7" fill="none" stroke="#b3342a" strokeWidth="2.2" />
        <rect x="14" y="11" width="4" height="5" fill={GOLD} stroke={EDGE} strokeWidth="1.2" />
      </>,
    ),
  clock: () =>
    svg(
      <>
        <circle cx="16" cy="16" r="12" fill="#f6e7bd" stroke={EDGE} strokeWidth="2" />
        <circle cx="16" cy="16" r="9" fill="none" stroke={GOLD} strokeWidth="1.4" />
        <path d="M16 9v7l5 3" fill="none" stroke={EDGE} strokeWidth="2.2" />
        <path d="M13 3h6" stroke={EDGE} strokeWidth="2.4" />
      </>,
    ),
  bug: () =>
    svg(
      <>
        <ellipse cx="16" cy="19" rx="7" ry="9" fill="#5fae4b" stroke="#2f5a2a" strokeWidth="1.8" />
        <circle cx="16" cy="9" r="4.5" fill="#86cf5f" stroke="#2f5a2a" strokeWidth="1.8" />
        <path d="M16 12v16M9 17H3M23 17h6M9.5 23L4 26M22.5 23l5.5 3M12 6L9 2M20 6l3-4" fill="none" stroke="#2f5a2a" strokeWidth="1.8" />
        <circle cx="13" cy="19" r="1.4" fill="#2f5a2a" />
        <circle cx="19" cy="22" r="1.4" fill="#2f5a2a" />
      </>,
    ),
  fire: () =>
    svg(
      <>
        <path d="M16 3c1 5 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 3-8 1 2 2 3 3 3 0-4-1-7 2-11z" fill="#f59b2b" stroke="#a4411a" strokeWidth="1.6" />
        <path d="M16 15c1 3 4 4 4 8a4 4 0 0 1-8 0c0-3 3-4 4-8z" fill="#ffd966" stroke="#c9741a" strokeWidth="1.2" />
      </>,
    ),
  chat: () =>
    svg(
      <>
        <path d="M5 6h22a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H15l-6 5v-5H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="#f6e7bd" stroke={EDGE} strokeWidth="1.8" />
        <circle cx="10" cy="14.5" r="1.7" fill={EDGE} />
        <circle cx="16" cy="14.5" r="1.7" fill={EDGE} />
        <circle cx="22" cy="14.5" r="1.7" fill={EDGE} />
      </>,
    ),
  storage: () =>
    svg(
      <>
        <path d="M4 14l12-9 12 9" fill="none" stroke="#b3342a" strokeWidth="2.6" />
        <path d="M7 13v14h18V13l-9-6z" fill="#dcbb8a" stroke={EDGE} strokeWidth="1.8" />
        <path d="M12 27v-9h8v9M12 18l8 9M20 18l-8 9" fill="none" stroke={EDGE} strokeWidth="1.6" />
      </>,
    ),
  bag: () =>
    svg(
      <>
        <path d="M11 9V7a5 5 0 0 1 10 0v2" fill="none" stroke={EDGE} strokeWidth="2.2" />
        <rect x="6" y="9" width="20" height="19" rx="6" fill="#a96f3c" stroke={EDGE} strokeWidth="1.8" />
        <path d="M6 16h20" stroke={EDGE} strokeWidth="1.6" />
        <rect x="13" y="14" width="6" height="6" rx="1.5" fill={GOLD} stroke={EDGE} strokeWidth="1.4" />
      </>,
    ),
  boat: () =>
    svg(
      <>
        <path d="M16 3v16" stroke={EDGE} strokeWidth="2" />
        <path d="M16 4l9 12h-9z" fill="#f6e7bd" stroke={EDGE} strokeWidth="1.6" />
        <path d="M3 20h26l-5 8H8z" fill="#2e7080" stroke={GOLD} strokeWidth="1.8" />
      </>,
    ),
  chest: () =>
    svg(
      <>
        <path d="M4 15a12 8 0 0 1 24 0z" fill="#a8483a" stroke={EDGE} strokeWidth="1.8" />
        <rect x="4" y="15" width="24" height="12" rx="2" fill="#8c3b30" stroke={EDGE} strokeWidth="1.8" />
        <path d="M10 8v19M22 8v19" stroke={GOLD} strokeWidth="2.2" />
        <rect x="13.5" y="13" width="5" height="6" rx="1" fill={GOLD} stroke={EDGE} strokeWidth="1.2" />
      </>,
    ),
  speed: () =>
    svg(
      <>
        <path d="M18 3L7 18h7l-2 11 13-17h-8z" fill={GOLD} stroke={EDGE} strokeWidth="1.8" />
      </>,
    ),
  bell: () =>
    svg(
      <>
        <path d="M8 23c3-3 1-15 8-15s5 12 8 15z" fill={GOLD} stroke={EDGE} strokeWidth="1.8" />
        <path d="M16 8V5" stroke={EDGE} strokeWidth="2.4" />
        <circle cx="16" cy="26" r="2.6" fill={EDGE} />
      </>,
    ),
  skin: () =>
    svg(
      <>
        <path d="M4 21c3-14 21-14 24 0-7-3-17-3-24 0z" fill="#232c52" stroke={GOLD} strokeWidth="1.8" />
        <circle cx="16" cy="15" r="2.6" fill="#f6e7bd" stroke={EDGE} strokeWidth="1.2" />
        <path d="M5 26c3 2 6-2 11 0s8-2 11 0" fill="none" stroke="#6fd0e0" strokeWidth="2" />
      </>,
    ),
  helper: () =>
    svg(
      <>
        <circle cx="10" cy="22" r="6" fill="#f3e7cf" stroke={EDGE} strokeWidth="1.4" />
        <circle cx="18" cy="21" r="7" fill="#f3e7cf" stroke={EDGE} strokeWidth="1.4" />
        <circle cx="21" cy="16" r="7" fill="#c99f7c" stroke={EDGE} strokeWidth="1.6" />
        <ellipse cx="20" cy="10" rx="11" ry="3.4" fill={GOLD} stroke={EDGE} strokeWidth="1.4" />
        <path d="M14 10c0-7 12-7 12 0z" fill={GOLD} stroke={EDGE} strokeWidth="1.4" />
        <circle cx="19" cy="16" r="1.3" fill="#1d1612" />
        <circle cx="24" cy="16" r="1.3" fill="#1d1612" />
        <path d="M15 22h12l-6 6z" fill="#5fae4b" stroke="#2f5a2a" strokeWidth="1.2" />
      </>,
    ),
  eagle: () =>
    svg(
      <>
        <path d="M2 9c7-1 11 3 14 8 3-5 7-9 14-8-2 2-3 3-3 5-2 0-3 1-3 3-3 0-5 2-8 8-3-6-5-8-8-8 0-2-1-3-3-3 0-2-1-3-3-5z" fill="#8a5a2b" stroke={EDGE} strokeWidth="1.6" />
        <circle cx="16" cy="14" r="4.2" fill="#f6e7bd" stroke={EDGE} strokeWidth="1.4" />
        <path d="M16 15l3 2-3 2z" fill={GOLD} stroke={EDGE} strokeWidth="1" />
        <circle cx="15" cy="13" r="1.1" fill="#2a1a1c" />
      </>,
    ),
  armor: () =>
    svg(
      <>
        <path d="M16 3l11 4v9c0 7-5 11-11 13C10 27 5 23 5 16V7z" fill="#8e9aa6" stroke={EDGE} strokeWidth="1.8" />
        <circle cx="12" cy="13" r="3.6" fill="#f3efe4" />
        <circle cx="19" cy="13" r="3.6" fill="#f3efe4" />
        <circle cx="16" cy="18" r="4.4" fill="#f3efe4" />
      </>,
    ),
  tree: () =>
    svg(
      <>
        <path d="M14 20h4v9h-4z" fill="#8a5a2b" stroke={EDGE} strokeWidth="1.4" />
        <path d="M16 2l9 11h-4l6 9H5l6-9H7z" fill="#5fae4b" stroke="#2f5a2a" strokeWidth="1.6" />
      </>,
    ),
  parrot: () =>
    svg(
      <>
        <path d="M11 17L5 29l9-6z" fill="#2467d6" stroke={EDGE} strokeWidth="1.4" />
        <ellipse cx="15" cy="18" rx="7" ry="9" transform="rotate(30 15 18)" fill="#e03a2f" stroke={EDGE} strokeWidth="1.6" />
        <circle cx="19" cy="10" r="6.5" fill="#e03a2f" stroke={EDGE} strokeWidth="1.6" />
        <path d="M24 7c5 0 5 6 1 8 0-3-1-4-3-4z" fill="#f6e7bd" stroke={EDGE} strokeWidth="1.4" />
        <circle cx="20" cy="9" r="1.6" fill="#2a1a1c" />
        <path d="M9 17c3 0 6 3 4 9-4-2-5-5-4-9z" fill="#ffc62e" stroke={EDGE} strokeWidth="1.2" />
      </>,
    ),
};

interface Props {
  entries: NewsEntry[];
  onClose: () => void;
  /** Свой заголовок и своя отметка «просмотрено» (по умолчанию - обычное «Что нового»). */
  title?: Record<NewsLang, string>;
  seenKey?: string;
}

export default function KingdomNews({ entries, onClose, title = NEWS_TITLE, seenKey }: Props) {
  const locale = useLocale();
  const lang: NewsLang = locale === "ru" || locale === "en" ? locale : "ua";
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const close = () => {
    saveNewsSeen(latestNews(entries), seenKey);
    ref.current?.close();
    onClose();
  };

  let n = 0;
  return (
    <dialog ref={ref} className={styles.news} aria-label={title[lang]} onCancel={(e) => { e.preventDefault(); close(); }} data-testid="kingdom-news">
      <h2 className={styles.title}>{title[lang]}</h2>
      <ul className={styles.list}>
        {entries.flatMap((e) => e.items).map((it) => {
          const i = n++;
          return (
            <li key={i} className={styles.item} style={{ animationDelay: `${120 + i * 80}ms` }}>
              <span className={styles.icon}>{ICONS[it.icon]()}</span>
              <span>{it.text[lang]}</span>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.ok} onClick={close} autoFocus>
        {NEWS_OK[lang]}
      </button>
    </dialog>
  );
}
