"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { verseCommentaryQueryOptions } from "@/lib/queries/commentaryQueries";
import styles from "./VerseCommentarySheet.module.scss";

type Props = {
  bookNumber: number;
  bookName: string;
  chapter: number;
  verse: number;
  hasIntro: boolean;
  onClose: () => void;
  /** «Поделиться»: отправить текст толкования в чат (открывает выбор чата). Без него - системное окно «Поделиться». */
  onShareToChat?: (text: string) => void;
};

/** Толкование Лопухина к стиху. Текст запрашивается только при открытии и затем кешируется. */
export default function VerseCommentarySheet({
  bookNumber,
  bookName,
  chapter,
  verse,
  hasIntro,
  onClose,
  onShareToChat,
}: Props) {
  const t = useTranslations("bibleSection");
  const [showIntro, setShowIntro] = useState(false);
  const target = showIntro ? 0 : verse;

  useEffect(() => {
    setShowIntro(false);
  }, [verse, chapter, bookNumber]);

  const { data, isPending, isError, refetch } = useQuery(
    verseCommentaryQueryOptions(bookNumber, chapter, target),
  );

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  /** Текст для копирования и «Поделиться»: заголовок, цитата стиха, толкование, источник. */
  const buildText = () => {
    if (!data?.items.length) return "";
    const blocks = data.items.map((item) =>
      [item.reference, item.quote ? `«${item.quote}»` : "", ...item.paragraphs, item.sourceUrl]
        .filter(Boolean)
        .join("\n\n"),
    );
    return `${title}\n${t("commentaryAuthor")}\n\n${blocks.join("\n\n———\n\n")}`;
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } finally {
        area.remove();
      }
    }
    setCopied(true);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  const handleCopy = () => {
    const text = buildText();
    if (text) void copyText(text);
  };

  const handleShare = async () => {
    const text = buildText();
    if (!text) return;
    if (onShareToChat) {
      onShareToChat(text);
      return;
    }
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text });
        return;
      } catch (e) {
        if ((e as { name?: string }).name === "AbortError") return;
      }
    }
    void copyText(text);
  };

  const canExport = Boolean(data?.items.length);

  const title = showIntro
    ? `${bookName} ${chapter} · ${t("commentaryIntro")}`
    : `${bookName} ${chapter}:${verse}`;

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.grabber} aria-hidden />
        <header className={styles.header}>
          <div className={styles.headings}>
            <span className={styles.kicker}>{t("commentaryAuthor")}</span>
            <h3 className={styles.title}>{title}</h3>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.iconBtn} ${copied ? styles.iconBtnDone : ""}`}
              onClick={handleCopy}
              disabled={!canExport}
              aria-label={t("commentaryCopy")}
              title={copied ? t("commentaryCopied") : t("commentaryCopy")}
            >
              {copied ? (
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                  <rect x="9" y="9" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => void handleShare()}
              disabled={!canExport}
              aria-label={t("commentaryShare")}
              title={t("commentaryShare")}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                <circle cx="18" cy="5.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="6" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="18" cy="18.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
            <button
              type="button"
              className={styles.close}
              onClick={onClose}
              aria-label={t("close")}
            >
              ✕
            </button>
          </div>
        </header>

        {hasIntro && (
          <div className={styles.switcher}>
            <button
              type="button"
              className={showIntro ? "" : styles.switchActive}
              aria-pressed={!showIntro}
              onClick={() => setShowIntro(false)}
            >
              {bookName} {chapter}:{verse}
            </button>
            <button
              type="button"
              className={showIntro ? styles.switchActive : ""}
              aria-pressed={showIntro}
              onClick={() => setShowIntro(true)}
            >
              {t("commentaryIntro")}
            </button>
          </div>
        )}

        <div className={styles.body}>
          {isPending && (
            <div className={styles.skeleton} aria-busy="true" aria-label={t("commentaryLoading")}>
              <span />
              <span />
              <span />
              <span />
            </div>
          )}

          {isError && (
            <div className={styles.state}>
              <p>{t("commentaryError")}</p>
              <button type="button" onClick={() => void refetch()}>
                {t("retry")}
              </button>
            </div>
          )}

          {data && data.items.length === 0 && (
            <p className={styles.state}>{t("commentaryNone")}</p>
          )}

          {data?.items.map((item) => (
            <article
              key={`${item.verseStart}-${item.verseEnd ?? 0}`}
              className={styles.item}
            >
              {item.reference && (
                <div className={styles.reference}>{item.reference}</div>
              )}
              {item.quote && <blockquote className={styles.quote}>{item.quote}</blockquote>}
              {item.paragraphs.map((p, i) => (
                <p key={i} className={styles.paragraph}>
                  {p}
                </p>
              ))}
              <a
                className={styles.source}
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("commentarySource")}
              </a>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
