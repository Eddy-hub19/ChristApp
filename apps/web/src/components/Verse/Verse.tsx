"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
  type ChangeEvent,
} from "react";
import styles from "./Verse.module.scss";
import { ScriptureText } from "@/components/ScriptureText/ScriptureText";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import { saveVerse } from "@/lib/versesApi";
import {
  VERSE_HIGHLIGHT_STORAGE_KEY,
  isValidHighlightHex,
} from "@/lib/verseHighlightStorage";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { savedVersesQueryKey } from "@/lib/queries/versesQueries";

const selectedVersesClipboardStore = new Map<string, string>();
const colors = ["#e92441", "#C4A265", "#64B5F6", "#81C784", "#BA68C8"];

function parseVerseKeyForSave(
  verseKey: string,
): { bookName: string; chapter: number; verse: number; text: string } | null {
  const parts = verseKey.split("|");
  if (parts.length < 4) {
    return null;
  }
  const bookName = parts[0]?.trim() ?? "";
  const chapter = Number.parseInt(parts[1] ?? "", 10);
  const verse = Number.parseInt(parts[2] ?? "", 10);
  const text = parts.slice(3).join("|");
  if (
    !bookName ||
    !Number.isFinite(chapter) ||
    !Number.isFinite(verse) ||
    !text.trim()
  ) {
    return null;
  }
  return { bookName, chapter, verse, text };
}

export function getSelectedVersesClipboardText() {
  return Array.from(selectedVersesClipboardStore.values()).join("\n");
}

/** Скидання мультивибору в пам'яті (після фарбування тощо) */
export function clearVerseSelectionClipboard() {
  selectedVersesClipboardStore.clear();
}

type VerseProps = {
  verse: number;
  text: string;
  bookName?: string;
  chapter?: number;
  translation?: string;
  onBookClick?: () => void;
  onChapterClick?: () => void;
  /** викликається при кліку на вірш (додатково до внутрішнього підсвічування) */
  onVerseClick?: (verse: number) => void;
  /** зовнішній стан вибору (наприклад, останній прочитаний вірш) */
  selected?: boolean;
  /** необов'язковий id-атрибут (використовується для прокрутки) */
  id?: string;
  /** показати дії Зберегти/Поширити біля вибраного вірша */
  showInlineActions?: boolean;
  activeActionsVerseKey?: string | null;
  onOpenActions?: (verseKey: string) => void;
  onShareClick?: () => void;
  /** Зсувається після запису в localStorage — перечитати колір підсвітки */
  highlightStorageEpoch?: number;
  /** Якщо задано, вибір кольору в плашці фарбує всі виділені вірші глави (через батьківський компонент) */
  onApplyHighlightColorToSelection?: (
    color: string | null,
    options?: { closeToolbar?: boolean },
  ) => void;
  /** Цвет с сервера. undefined - старый режим (localStorage), null - без подсветки. */
  highlightColor?: string | null;
  /** Стих в закладках (любой перевод). */
  bookmarked?: boolean;
  /** Текст заметки к закладке. */
  note?: string | null;
  onRemoveBookmark?: () => void;
  onNoteClick?: () => void;
  /** У стиха есть толкование (текст подгружается только по клику). */
  hasCommentary?: boolean;
  onCommentaryClick?: () => void;
};

function Verse({
  verse,
  text,
  bookName,
  chapter,
  translation = "default",
  onBookClick,
  onChapterClick,
  onVerseClick,
  selected,
  id,
  showInlineActions,
  activeActionsVerseKey,
  onOpenActions,
  onShareClick,
  highlightStorageEpoch = 0,
  onApplyHighlightColorToSelection,
  highlightColor,
  bookmarked = false,
  note = null,
  onRemoveBookmark,
  onNoteClick,
  hasCommentary = false,
  onCommentaryClick,
}: VerseProps) {
  const t = useTranslations("bibleSection");
  const queryClient = useQueryClient();
  const [isClicked, setIsClicked] = useState(false);
  const [localColor, setSelectedColor] = useState<string | null>(null);
  const selectedColor = highlightColor !== undefined ? highlightColor : localColor;

  const isSelected = typeof selected === "boolean" ? selected : isClicked;
  const verseKey = `${bookName ?? ""}|${chapter ?? 0}|${verse}|${text}`;
  const actionVerseKey = `${bookName ?? ""}|${chapter ?? 0}|${verse}`;

  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const [isCopied, setIsCopied] = useState(false);
  const [isActionsVisible, setIsActionsVisible] = useState(false);

  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verseReference = `${bookName ? `${bookName} ` : ""}${chapter ? `${chapter}:` : ""}${verse}`;
  const plainText = useMemo(() => scripturePlainText(text), [text]);
  const verseLine = `${verseReference} - ${plainText}`;

  void onBookClick;
  void onChapterClick;

  const syncClipboardSelection = useCallback(
    (nextSelected: boolean) => {
      if (nextSelected) {
        selectedVersesClipboardStore.set(verseKey, verseLine);
      } else {
        selectedVersesClipboardStore.delete(verseKey);
      }
    },
    [verseKey, verseLine],
  );

  useEffect(() => {
    if (typeof selected === "boolean") {
      syncClipboardSelection(selected);
    }
  }, [selected, syncClipboardSelection]);

  useEffect(() => {
    if (selected === false) {
      setIsClicked(false);
    }
  }, [selected]);

  useEffect(() => {
    if (activeActionsVerseKey !== actionVerseKey) {
      setIsActionsVisible(false);
    }
  }, [activeActionsVerseKey, actionVerseKey]);

  useEffect(() => {
    return () => {
      selectedVersesClipboardStore.delete(verseKey);
      if (copiedTimeoutRef.current) {
        clearTimeout(copiedTimeoutRef.current);
      }
    };
  }, [verseKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const rawValue = window.localStorage.getItem(VERSE_HIGHLIGHT_STORAGE_KEY);
      if (!rawValue) {
        setSelectedColor(null);
        return;
      }

      const parsed = JSON.parse(rawValue) as Record<string, string>;
      const savedColor = parsed[verseKey];
      if (savedColor && isValidHighlightHex(savedColor)) {
        setSelectedColor(savedColor);
        return;
      }

      setSelectedColor(null);
    } catch {
      setSelectedColor(null);
    }
  }, [verseKey, highlightStorageEpoch]);

  const handleClick = () => {
    const canUseActions = isSelected || Boolean(selectedColor);

    if (canUseActions && activeActionsVerseKey !== actionVerseKey) {
      onOpenActions?.(actionVerseKey);
      setIsActionsVisible(true);
      syncClipboardSelection(true);
      return;
    }

    if (!isSelected && selectedColor) {
      setIsActionsVisible(true);
      onOpenActions?.(actionVerseKey);
      syncClipboardSelection(true);
      return;
    }

    const nextIsClicked = !isSelected;
    if (typeof selected !== "boolean") {
      setIsClicked(nextIsClicked);
    }
    setIsActionsVisible(true);
    onOpenActions?.(actionVerseKey);
    onVerseClick?.(verse);
    syncClipboardSelection(nextIsClicked);
  };

  const handleSave = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    if (!bookName || !chapter) {
      console.error("Missing book or chapter information");
      return;
    }

    if (bookmarked && selectedVersesClipboardStore.size <= 1 && onRemoveBookmark) {
      onRemoveBookmark();
      return;
    }

    const fromClipboard = Array.from(selectedVersesClipboardStore.keys())
      .map(parseVerseKeyForSave)
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);

    const targets =
      fromClipboard.length > 0
        ? fromClipboard
        : [{ bookName, chapter, verse, text }];

    try {
      setIsSaving(true);
      for (const row of targets) {
        try {
          await saveVerse(
            row.bookName,
            row.chapter,
            row.verse,
            row.text,
            translation,
          );
        } catch (error) {
          const catchError = error as Error & { message: string };
          if (!catchError.message?.includes?.("already")) {
            console.error("Failed to save verse", catchError);
            throw catchError;
          }
        }
      }
      setIsSaved(true);
      void queryClient.invalidateQueries({ queryKey: savedVersesQueryKey() });

      // Скинути стан збереження через 2 секунди
      setTimeout(() => {
        setIsSaved(false);
      }, 2000);
    } catch (error) {
      const catchError = error as Error & { message: string };
      console.error("Failed to save verse(s)", catchError);
      void queryClient.invalidateQueries({ queryKey: savedVersesQueryKey() });
    } finally {
      setIsSaving(false);
    }
  };

  const handleShare = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onShareClick?.();
  };

  const handleCopy = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText)
      return;
    const selectedText = getSelectedVersesClipboardText();
    const textToCopy = selectedText || verseLine;

    void navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        setIsCopied(true);
        if (copiedTimeoutRef.current) {
          clearTimeout(copiedTimeoutRef.current);
        }
        copiedTimeoutRef.current = setTimeout(() => {
          setIsCopied(false);
          copiedTimeoutRef.current = null;
        }, 900);
      })
      .catch(() => undefined);
  };

  const handleHighlightColorSelect = (
    event: React.MouseEvent<HTMLButtonElement>,
    color: string,
  ) => {
    event.stopPropagation();

    const nextColor = selectedColor === color ? null : color;

    setSelectedColor(nextColor);
    setIsActionsVisible(false);

    if (onApplyHighlightColorToSelection) {
      onApplyHighlightColorToSelection(nextColor);
      return;
    }

    if (typeof window === "undefined") return;

    try {
      const rawValue = window.localStorage.getItem(VERSE_HIGHLIGHT_STORAGE_KEY);
      const parsed = rawValue
        ? (JSON.parse(rawValue) as Record<string, string>)
        : {};

      if (nextColor) {
        parsed[verseKey] = nextColor;
      } else {
        delete parsed[verseKey];
      }

      window.localStorage.setItem(
        VERSE_HIGHLIGHT_STORAGE_KEY,
        JSON.stringify(parsed),
      );
    } catch {
      // no-op: localStorage може бути недоступним
    }
  };

  const handleCustomColorInput = (event: ChangeEvent<HTMLInputElement>) => {
    const pickedColor = event.target.value;
    if (!pickedColor || !isValidHighlightHex(pickedColor)) {
      return;
    }

    setSelectedColor(pickedColor);

    if (onApplyHighlightColorToSelection) {
      onApplyHighlightColorToSelection(pickedColor, { closeToolbar: false });
      return;
    }

    if (typeof window === "undefined") return;

    try {
      const rawValue = window.localStorage.getItem(VERSE_HIGHLIGHT_STORAGE_KEY);
      const parsed = rawValue
        ? (JSON.parse(rawValue) as Record<string, string>)
        : {};
      parsed[verseKey] = pickedColor;
      window.localStorage.setItem(
        VERSE_HIGHLIGHT_STORAGE_KEY,
        JSON.stringify(parsed),
      );
    } catch {
      // no-op
    }
  };

  const paintedColorStyle = selectedColor
    ? ({
        "--painted-border-color": selectedColor,
        "--painted-background": `color-mix(in srgb, ${selectedColor} 22%, transparent)`,
      } as React.CSSProperties)
    : undefined;

  const showSelectionRing = isSelected && !selectedColor;
  const showPainted = Boolean(selectedColor);
  const selectedFromPreset = Boolean(
    selectedColor && colors.includes(selectedColor),
  );
  const showActionBar =
    showInlineActions &&
    isActionsVisible &&
    activeActionsVerseKey === actionVerseKey &&
    (isSelected || Boolean(selectedColor));

  return (
    <div className={styles.verseContainer} id={id}>
      <div className={styles.verseRow}>
        <p className={styles.verse} onClick={handleClick}>
          <span
            className={`${showPainted ? styles.painted : ""} ${showSelectionRing ? styles.selectionRing : ""} ${isCopied ? styles.copied : ""}`}
            style={paintedColorStyle}
          >
            <sup
              className={verse === 1 ? styles.verseSupLarge : styles.verseSup}
            >
              {verse}
            </sup>
            <ScriptureText as="span" html={text} className={styles.verseText} />
            {bookmarked || note || hasCommentary ? (
              <span className={styles.markers}>
                {hasCommentary ? (
                  <button
                    type="button"
                    className={styles.markerCommentary}
                    aria-label={t("commentaryMarker")}
                    title={t("commentaryMarker")}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCommentaryClick?.();
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden>
                      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5v-15Zm16 0A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5v-15Z" fill="currentColor" />
                    </svg>
                  </button>
                ) : null}
                {bookmarked ? (
                  <svg viewBox="0 0 24 24" width="14" height="14" role="img" aria-label={t("bookmarkMarker")} className={styles.markerBookmark}>
                    <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" fill="currentColor" />
                  </svg>
                ) : null}
                {note ? (
                  <button
                    type="button"
                    className={styles.markerNote}
                    aria-label={t("hasNote")}
                    title={note}
                    onClick={(event) => {
                      event.stopPropagation();
                      onNoteClick?.();
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                      <path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" fill="currentColor" />
                    </svg>
                  </button>
                ) : null}
              </span>
            ) : null}
          </span>
        </p>

        {showActionBar ? (
          <div className={styles.inlineActions}>
            <button
              type="button"
              className={`${styles.inlineActionButton} ${isSaved ? styles.saved : ""}`}
              onClick={handleSave}
              disabled={isSaving}
            >
              <div className={styles.flexCenter}>
                <Image src="/icon-save.svg" alt="" width={12} height={12} />
                {isSaving
                  ? "…"
                  : isSaved
                    ? t("actionSaved")
                    : bookmarked
                      ? t("actionRemove")
                      : t("actionSave")}
              </div>
            </button>
            <button
              type="button"
              className={styles.inlineActionButton}
              onClick={handleShare}
            >
              <div className={styles.flexCenter}>
                <Image src="/icon-share.svg" alt="" width={12} height={12} />
                {t("actionShare")}
              </div>
            </button>
            <button
              type="button"
              className={styles.inlineActionButton}
              onClick={handleCopy}
            >
              <div className={styles.flexCenter}>
                <Image src="/icon-copy.svg" alt="" width={12} height={12} />
                {isCopied ? t("actionCopied") : t("actionCopy")}
              </div>
            </button>
            {hasCommentary && onCommentaryClick ? (
              <button
                type="button"
                className={styles.inlineActionButton}
                onClick={(event) => {
                  event.stopPropagation();
                  onCommentaryClick();
                }}
              >
                <div className={styles.flexCenter}>
                  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden>
                    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5v-15Zm16 0A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5v-15Z" fill="currentColor" />
                  </svg>
                  {t("commentaryAction")}
                </div>
              </button>
            ) : null}
            {onNoteClick ? (
              <button
                type="button"
                className={styles.inlineActionButton}
                onClick={(event) => {
                  event.stopPropagation();
                  onNoteClick();
                }}
              >
                <div className={styles.flexCenter}>
                  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden>
                    <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                  {t("actionNote")}
                </div>
              </button>
            ) : null}

            <div className={styles.colorPalette}>
              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`${styles.colorDot} ${selectedColor === color ? styles.colorDotActive : ""}`}
                  style={{ backgroundColor: color }}
                  onClick={(event) => handleHighlightColorSelect(event, color)}
                  aria-label={`Select highlight color ${color}`}
                  aria-pressed={selectedColor === color}
                />
              ))}
              <label
                className={`${styles.customColorInputWrap} ${selectedColor && !selectedFromPreset ? styles.customColorInputWrapActive : ""}`}
                aria-label="Выбрать свой цвет подсветки"
              >
                <input
                  type="color"
                  className={styles.customColorInput}
                  value={selectedColor ?? "#C4A265"}
                  onClick={(event) => event.stopPropagation()}
                  onChange={handleCustomColorInput}
                />
              </label>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default memo(Verse, (prev, next) => {
  return (
    prev.selected === next.selected &&
    prev.text === next.text &&
    prev.highlightStorageEpoch === next.highlightStorageEpoch &&
    prev.highlightColor === next.highlightColor &&
    prev.bookmarked === next.bookmarked &&
    prev.note === next.note &&
    prev.hasCommentary === next.hasCommentary &&
    prev.activeActionsVerseKey === next.activeActionsVerseKey
  );
});
