"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useGameAnalytics } from "@/hooks/useGameAnalytics";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import DesignBackdrop from "@/components/DesignBackdrop/DesignBackdrop";
import { ChatBackgroundLayer, useResolvedChatBackground } from "@/components/ChatBackground/ChatBackground";
import { getActiveChatBackgroundKey, subscribeActiveChatBackgroundKey } from "@/lib/appBackgroundStore";
import { useSyncExternalStore } from "react";
import { QUIZ_ROUND_SIZE, buildQuizRound, type QuizLang } from "./quizData";
import styles from "./BibleQuiz.module.scss";

const BEST_KEY = "christapp:quiz:best:20";
const NEXT_DELAY_MS = 1100;

function readBest(): number {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.min(value, QUIZ_ROUND_SIZE) : 0;
  } catch {
    return 0;
  }
}

function writeBest(value: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // приватный режим: рекорд просто не сохранится
  }
}

type Props = { open: boolean; onClose: () => void };

/** Одиночная библейская викторина: 10 вопросов, 4 варианта, подсветка верного ответа и итог в конце. */
export default function BibleQuiz({ open, onClose }: Props) {
  const t = useTranslations("quiz");
  const locale = useLocale();
  const lang: QuizLang = locale === "ru" || locale === "en" ? locale : "ua";
  useGameAnalytics("quiz", open);
  useFullscreenMode(open);
  const bgKey = useSyncExternalStore(subscribeActiveChatBackgroundKey, getActiveChatBackgroundKey, () => null);
  const appBg = useResolvedChatBackground(bgKey);

  const [round, setRound] = useState(() => buildQuizRound(lang));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [best, setBest] = useState(0);
  const timerRef = useRef<number | null>(null);

  const finished = index >= round.length;
  const current = finished ? null : round[index];

  useEffect(() => {
    if (!open) return;
    setBest(readBest());
  }, [open]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const restart = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setRound(buildQuizRound(lang));
    setIndex(0);
    setPicked(null);
    setCorrect(0);
  }, [lang]);

  const choose = (option: number) => {
    if (!current || picked !== null) return;
    setPicked(option);
    const isRight = option === current.answer;
    const nextCorrect = correct + (isRight ? 1 : 0);
    if (isRight) setCorrect(nextCorrect);
    timerRef.current = window.setTimeout(() => {
      const nextIndex = index + 1;
      if (nextIndex >= round.length && nextCorrect > readBest()) {
        writeBest(nextCorrect);
        setBest(nextCorrect);
      }
      setIndex(nextIndex);
      setPicked(null);
    }, NEXT_DELAY_MS);
  };

  const progress = useMemo(() => Math.round((Math.min(index, round.length) / round.length) * 100), [index, round.length]);

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <DesignBackdrop />
      <ChatBackgroundLayer id={appBg.id} dim={appBg.dim} fixed />
      <div className={styles.card} role="dialog" aria-modal="true" aria-label={t("title")} onClick={(e) => e.stopPropagation()}>
        <header className={styles.top}>
          <div className={styles.topText}>
            <p className={styles.title}>{t("title")}</p>
            <p className={styles.meta}>
              {finished ? t("done") : t("progress", { current: index + 1, total: round.length })}
              {" · "}
              {t("best", { score: best, total: QUIZ_ROUND_SIZE })}
            </p>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            ×
          </button>
        </header>
        <div className={styles.bar} aria-hidden>
          <i style={{ width: `${progress}%` }} />
        </div>

        {current ? (
          <div className={styles.body}>
            {current.hard ? <span className={styles.hardBadge}>{t("hardLabel")}</span> : null}
            <p className={styles.question}>{current.q}</p>
            <div className={styles.options}>
              {current.options.map((option, i) => {
                const state =
                  picked === null ? "" : i === current.answer ? styles.right : i === picked ? styles.wrong : styles.dim;
                return (
                  <button key={option} type="button" className={`${styles.option} ${state}`} onClick={() => choose(i)} disabled={picked !== null}>
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={styles.result}>
            <p className={styles.resultScore}>
              {correct}
              <span> / {round.length}</span>
            </p>
            <p className={styles.resultText}>{t(correct >= QUIZ_ROUND_SIZE * 0.9 ? "resultTop" : correct >= QUIZ_ROUND_SIZE * 0.6 ? "resultGood" : "resultTry")}</p>
            <div className={styles.resultActions}>
              <button type="button" className={styles.primary} onClick={restart}>
                {t("again")}
              </button>
              <button type="button" className={styles.secondary} onClick={onClose}>
                {t("close")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
