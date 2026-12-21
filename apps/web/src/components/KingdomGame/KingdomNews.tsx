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
};

export default function KingdomNews({ entries, onClose }: { entries: NewsEntry[]; onClose: () => void }) {
  const locale = useLocale();
  const lang: NewsLang = locale === "ru" || locale === "en" ? locale : "ua";
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const close = () => {
    saveNewsSeen(latestNews(entries));
    ref.current?.close();
    onClose();
  };

  let n = 0;
  return (
    <dialog ref={ref} className={styles.news} aria-label={NEWS_TITLE[lang]} onCancel={(e) => { e.preventDefault(); close(); }} data-testid="kingdom-news">
      <h2 className={styles.title}>{NEWS_TITLE[lang]}</h2>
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
