"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import type createSocket from "socket.io-client";
import { useGameAnalytics } from "@/hooks/useGameAnalytics";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import DesignBackdrop from "@/components/DesignBackdrop/DesignBackdrop";
import { ChatBackgroundLayer, useResolvedChatBackground } from "@/components/ChatBackground/ChatBackground";
import { getActiveChatBackgroundKey, subscribeActiveChatBackgroundKey } from "@/lib/appBackgroundStore";
import { duelOutcome, type QuizLang } from "./quizData";
import styles from "./BibleQuiz.module.scss";

type Loc<T> = Record<QuizLang, T>;

/** Снимок партии с сервера (backend/src/chat/quiz/quiz.manager.ts): верный ответ приходит только в `reveal`. */
export type QuizDuelState = {
  roomId: string;
  players: string[];
  phase: "lobby" | "playing" | "finished";
  ready: Record<string, boolean>;
  present: Record<string, boolean>;
  index: number;
  total: number;
  question: { q: Loc<string>; options: Loc<string[]> } | null;
  questionMs: number;
  leftMs: number;
  answered: Record<string, boolean>;
  reveal: { answer: number; picks: Record<string, { choice: number; ms: number; right: boolean } | null> } | null;
  scores: Record<string, number>;
  correct: Record<string, number>;
  winner: string | null;
  myChoice: number | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  roomId: string | null;
  socket: ReturnType<typeof createSocket> | null;
  userId: string;
  peerName: string;
};

/** Дуэль на скорость: оба отвечают на одни вопросы, очки = верно + быстрее. Всё состояние живёт на сервере. */
export default function BibleQuizDuel({ open, onClose, roomId, socket, userId, peerName }: Props) {
  const t = useTranslations("quiz");
  const locale = useLocale();
  const lang: QuizLang = locale === "ru" || locale === "en" ? locale : "ua";
  useGameAnalytics("quiz", open);
  useFullscreenMode(open);
  const bgKey = useSyncExternalStore(subscribeActiveChatBackgroundKey, getActiveChatBackgroundKey, () => null);
  const appBg = useResolvedChatBackground(bgKey);

  const [state, setState] = useState<QuizDuelState | null>(null);
  /** Момент (по часам клиента), когда выйдет время на текущий вопрос: берём «осталось» с сервера, поэтому расхождение часов не мешает. */
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const sentRef = useRef<string>("");

  useEffect(() => {
    if (!open || !socket || !roomId) return;
    const onSession = (payload: QuizDuelState) => {
      if (payload.roomId !== roomId) return;
      setState(payload);
      setDeadline(Date.now() + payload.leftMs);
    };
    const sync = () => socket.emit("quiz-sync", { roomId });
    socket.on("quiz-session", onSession);
    socket.on("connect", sync);
    sync();
    return () => {
      socket.off("quiz-session", onSession);
      socket.off("connect", sync);
      socket.emit("quiz-presence", { roomId, present: false });
    };
  }, [open, socket, roomId]);

  const playing = state?.phase === "playing" && !state.reveal;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [playing]);

  const peerId = state?.players.find((p) => p !== userId) ?? null;
  const question = state?.question ?? null;
  const key = state ? `${state.index}:${state.phase}` : "";
  useEffect(() => {
    sentRef.current = "";
  }, [key]);

  const answer = (choice: number) => {
    if (!socket || !roomId || !state || state.myChoice !== null || state.reveal) return;
    if (sentRef.current === key) return;
    sentRef.current = key;
    socket.emit("quiz-answer", { roomId, choice });
  };
  const ready = (value: boolean) => socket && roomId && socket.emit("quiz-ready", { roomId, ready: value });

  const left = playing ? Math.max(0, deadline - now) : 0;
  const timePct = state && playing ? Math.min(100, (left / state.questionMs) * 100) : 0;
  const progress = state ? Math.round(((state.phase === "finished" ? state.total : state.index) / state.total) * 100) : 0;
  const myScore = state?.scores[userId] ?? 0;
  const peerScore = peerId ? (state?.scores[peerId] ?? 0) : 0;
  const outcome = useMemo(() => (state?.phase === "finished" ? duelOutcome(state, userId) : null), [state, userId]);

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <DesignBackdrop />
      <ChatBackgroundLayer id={appBg.id} dim={appBg.dim} fixed />
      <div className={styles.card} role="dialog" aria-modal="true" aria-label={t("duelTitle")} onClick={(e) => e.stopPropagation()}>
        <header className={styles.top}>
          <div className={styles.topText}>
            <p className={styles.title}>{t("duelTitle")}</p>
            <p className={styles.meta}>
              {state?.phase === "playing" ? t("progress", { current: state.index + 1, total: state.total }) : peerName}
            </p>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            ×
          </button>
        </header>
        <div className={styles.bar} aria-hidden>
          <i style={{ width: `${progress}%` }} />
        </div>

        {!state ? (
          <div className={styles.result}>
            <p className={styles.resultText}>{t("connecting")}</p>
          </div>
        ) : state.phase === "lobby" ? (
          <div className={styles.result}>
            <p className={styles.resultText}>{t("lobbyHint", { total: state.total })}</p>
            <p className={styles.meta}>{peerId && state.present[peerId] ? t("peerHere", { name: peerName }) : t("peerAway", { name: peerName })}</p>
            <div className={styles.resultActions}>
              {state.ready[userId] ? (
                <button type="button" className={styles.secondary} disabled>
                  {t("readyWait", { name: peerName })}
                </button>
              ) : (
                <button type="button" className={styles.primary} onClick={() => ready(true)}>
                  {t("ready")}
                </button>
              )}
            </div>
          </div>
        ) : state.phase === "playing" && question ? (
          <div className={styles.body}>
            <div className={styles.scoreRow}>
              <span>
                {t("you")}: <b>{myScore}</b>
              </span>
              <span>
                {peerName}: <b>{peerScore}</b>
              </span>
            </div>
            <div className={styles.timer} aria-hidden>
              <i style={{ width: `${timePct}%` }} />
            </div>
            <p className={styles.question}>{question.q[lang]}</p>
            <div className={styles.options}>
              {question.options[lang].map((option, i) => {
                const r = state.reveal;
                const cls = r
                  ? i === r.answer
                    ? styles.right
                    : i === state.myChoice
                      ? styles.wrong
                      : styles.dim
                  : i === state.myChoice
                    ? styles.picked
                    : "";
                return (
                  <button key={option} type="button" className={`${styles.option} ${cls}`} onClick={() => answer(i)} disabled={state.myChoice !== null || Boolean(r)}>
                    {option}
                  </button>
                );
              })}
            </div>
            <p className={styles.meta} style={{ textAlign: "center" }}>
              {state.reveal
                ? state.reveal.picks[userId]
                  ? state.reveal.picks[userId]!.right
                    ? "✓"
                    : "✗"
                  : t("timeUp")
                : peerId && state.answered[peerId]
                  ? `${peerName}: ${t("answered")}`
                  : peerId
                    ? `${peerName}: ${t("thinking")}`
                    : ""}
            </p>
          </div>
        ) : (
          <div className={styles.result}>
            <p className={styles.resultText}>{outcome ? t(outcome, { name: peerName }) : ""}</p>
            <p className={styles.resultScore}>
              {myScore}
              <span> {t("points")}</span>
            </p>
            <p className={styles.meta}>
              {t("correctOf", { n: state.correct[userId] ?? 0, total: state.total })} · {peerName}: {peerScore} ({state.correct[peerId ?? ""] ?? 0}/{state.total})
            </p>
            <p className={styles.resultText}>{t(outcome === "win" ? "motivWin" : outcome === "lose" ? "motivLose" : "motivDraw")}</p>
            <div className={styles.resultActions}>
              {state.ready[userId] ? (
                <button type="button" className={styles.secondary} disabled>
                  {t("readyWait", { name: peerName })}
                </button>
              ) : (
                <button type="button" className={styles.primary} onClick={() => ready(true)}>
                  {t("rematch")}
                </button>
              )}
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
