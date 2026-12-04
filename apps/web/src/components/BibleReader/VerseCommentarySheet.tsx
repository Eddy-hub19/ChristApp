"use client";

import { useEffect, useState } from "react";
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
};

/** Толкование Лопухина к стиху. Текст запрашивается только при открытии и затем кешируется. */
export default function VerseCommentarySheet({
  bookNumber,
  bookName,
  chapter,
  verse,
  hasIntro,
  onClose,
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
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label={t("close")}
          >
            ✕
          </button>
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
