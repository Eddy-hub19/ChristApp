"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ScriptureText } from "@/components/ScriptureText/ScriptureText";
import {
  bibleChapterTextQueryKey,
  bibleStaticQueryOptions,
  fetchBibleChapterTextForQuery,
} from "@/lib/queries/bibleQueries";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import type { VerseOfTheDayRef } from "@/lib/verseOfTheDay";
import styles from "./VerseOfTheDay.module.scss";

type Props = {
  entry: VerseOfTheDayRef;
  translation: string;
  bookName: string;
  saved: boolean;
  onRead: (text: string) => void;
  onShare: (text: string) => void;
  onSave: (text: string) => void;
  onClose: () => void;
};

/** Карточка «Стих дня» над текстом главы при входе в Библию. Нет стиха в этом переводе - карточки нет. */
export default function VerseOfTheDay({
  entry,
  translation,
  bookName,
  saved,
  onRead,
  onShare,
  onSave,
  onClose,
}: Props) {
  const t = useTranslations("bibleSection");
  const { data } = useQuery({
    queryKey: bibleChapterTextQueryKey(translation, entry.bookId, entry.chapter),
    queryFn: () =>
      fetchBibleChapterTextForQuery(translation, entry.bookId, entry.chapter),
    ...bibleStaticQueryOptions,
  });

  const row = (data as { verse: number; text: string }[] | undefined)?.find(
    (v) => v.verse === entry.verse,
  );
  if (!row) return null;

  const plain = scripturePlainText(row.text);
  const reference = `${bookName} ${entry.chapter}:${entry.verse}`;

  return (
    <aside className={styles.card} aria-label={t("votdTitle")}>
      <div className={styles.top}>
        <span className={styles.badge}>{t("votdTitle")}</span>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label={t("votdHide")}
          title={t("votdHide")}
        >
          ✕
        </button>
      </div>
      <ScriptureText as="blockquote" html={row.text} className={styles.quote} />
      <div className={styles.reference}>{reference}</div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => onRead(plain)}>
          {t("votdRead")}
        </button>
        <button type="button" onClick={() => onShare(`${reference} - ${plain}`)}>
          {t("actionShare")}
        </button>
        <button type="button" disabled={saved} onClick={() => onSave(row.text)}>
          {saved ? t("actionSaved") : t("actionSave")}
        </button>
      </div>
    </aside>
  );
}
