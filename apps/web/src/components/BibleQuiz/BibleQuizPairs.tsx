"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useGameAnalytics } from "@/hooks/useGameAnalytics";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import DesignBackdrop from "@/components/DesignBackdrop/DesignBackdrop";
import { ChatBackgroundLayer, useResolvedChatBackground } from "@/components/ChatBackground/ChatBackground";
import { getActiveChatBackgroundKey, subscribeActiveChatBackgroundKey } from "@/lib/appBackgroundStore";
import { bookDisplayName } from "@/lib/bibleBooks";
import type { QuizLang } from "./quizData";
import { PAIRS_WRONG_MS, clearWrong, isDone, newGame, pick, pickPairs, restartGame, type PairsGame } from "./pairsData";
import styles from "./BibleQuizPairs.module.scss";

type Props = { open: boolean; onClose: () => void };
type Notice = "ok" | "bad" | null;

function BookIcon() {
  return (
    <svg className={styles.bookIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5C4.7 20 4 19.3 4 18.5z" />
      <path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z" />
    </svg>
  );
}

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** «Найди пару»: соединить персонажей с книгами Библии. Решается на клиенте, как одиночная викторина; наград нет. */
export default function BibleQuizPairs({ open, onClose }: Props) {
  const t = useTranslations("quiz");
  const locale = useLocale();
  const lang: QuizLang = locale === "ru" || locale === "en" ? locale : "ua";
  useGameAnalytics("quiz_pairs", open);
  useFullscreenMode(open);
  const bgKey = useSyncExternalStore(subscribeActiveChatBackgroundKey, getActiveChatBackgroundKey, () => null);
  const appBg = useResolvedChatBackground(bgKey);

  const [game, setGame] = useState<PairsGame>(() => newGame(pickPairs()));
  const [notice, setNotice] = useState<Notice>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const startRef = useRef<number>(0);

  useEffect(() => {
    startRef.current = Date.now();
  }, []);

  // неверная пара краснеет на ~0,6 с, потом выбор сбрасывается
  useEffect(() => {
    if (!game.wrong) return;
    const timer = window.setTimeout(() => setGame((g) => clearWrong(g)), PAIRS_WRONG_MS);
    return () => window.clearTimeout(timer);
  }, [game.wrong]);

  const press = useCallback(
    (side: "left" | "right", id: string) => {
      const next = pick(game, side, id);
      if (next === game) return;
      setNotice(next.wrong ? "bad" : next.matched.length > game.matched.length ? "ok" : null);
      if (isDone(next) && !isDone(game)) setElapsed(Date.now() - startRef.current);
      setGame(next);
    },
    [game],
  );

  const restart = () => {
    startRef.current = Date.now();
    setNotice(null);
    setElapsed(null);
    setGame((g) => restartGame(g));
  };

  const another = () => {
    startRef.current = Date.now();
    setNotice(null);
    setElapsed(null);
    setGame(newGame(pickPairs()));
  };

  if (!open) return null;

  const byId = new Map(game.pairs.map((p) => [p.id, p]));
  const total = game.pairs.length;
  const done = isDone(game);

  const card = (side: "left" | "right", id: string) => {
    const pair = byId.get(id)!;
    const label = side === "left" ? pair.name[lang] : bookDisplayName(pair.book, lang);
    const matched = game.matched.includes(id);
    const isWrong = game.wrong ? (side === "left" ? game.wrong.left === id : game.wrong.right === id) : false;
    const isSel = game.selected?.side === side && game.selected.id === id;
    const cls = [styles.card, side === "right" ? styles.book : "", matched ? styles.right : "", isWrong ? styles.wrong : "", isSel ? styles.picked : ""].filter(Boolean).join(" ");
    return (
      <button key={`${side}-${id}`} type="button" className={cls} aria-pressed={isSel} disabled={matched} onClick={() => press(side, id)}>
        {side === "right" ? <BookIcon /> : null}
        <span className={styles.label}>{label}</span>
        {matched ? (
          <span className={styles.mark} aria-hidden="true">
            ✓
          </span>
        ) : isWrong ? (
          <span className={styles.mark} aria-hidden="true">
            ✕
          </span>
        ) : null}
        {matched ? <span className={styles.sr}>{t("pairs.rightSr")}</span> : isWrong ? <span className={styles.sr}>{t("pairs.wrongSr")}</span> : null}
      </button>
    );
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <DesignBackdrop />
      <ChatBackgroundLayer id={appBg.id} dim={appBg.dim} fixed />
      <div className={styles.panel} role="dialog" aria-modal="true" aria-label={t("pairs.title")} onClick={(e) => e.stopPropagation()}>
        <header className={styles.top}>
          <div className={styles.topText}>
            <p className={styles.title}>{t("pairs.title")}</p>
            <p className={styles.meta}>{t("pairs.progress", { found: game.matched.length, total })}</p>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            ×
          </button>
        </header>
        <div className={styles.bar} aria-hidden>
          <i style={{ width: `${(game.matched.length / total) * 100}%` }} />
        </div>

        {done ? (
          <div className={styles.result}>
            <p className={styles.resultTitle}>{t("pairs.doneTitle")}</p>
            <p className={styles.resultStat}>{t("pairs.mistakes", { count: game.mistakes })}</p>
            {elapsed !== null ? <p className={styles.resultStat}>{t("pairs.time", { time: formatTime(elapsed) })}</p> : null}
            <div className={styles.resultActions}>
              <button type="button" className={styles.primary} onClick={another}>
                {t("pairs.again")}
              </button>
              <button type="button" className={styles.secondary} onClick={onClose}>
                {t("close")}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.body}>
            <p className={styles.hint}>{t("pairs.hint")}</p>
            <div className={styles.cols}>
              <div className={styles.col}>
                <p className={styles.colLabel}>{t("pairs.colLeft")}</p>
                {game.left.map((id) => card("left", id))}
              </div>
              <div className={styles.col}>
                <p className={styles.colLabel}>{t("pairs.colRight")}</p>
                {game.right.map((id) => card("right", id))}
              </div>
            </div>
            <p className={`${styles.notice} ${notice === "bad" ? styles.noticeBad : notice === "ok" ? styles.noticeOk : ""}`} role="status" aria-live="polite">
              {notice === "bad" ? `✕ ${t("pairs.wrong")}` : notice === "ok" ? `✓ ${t("pairs.right")}` : ""}
            </p>
            <button type="button" className={styles.restart} onClick={restart}>
              {t("pairs.restart")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
