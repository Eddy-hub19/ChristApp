"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import styles from "./Memorize.module.scss";
import Mascot from "@/components/Onboarding/Mascot";
import { newAnswerId, sendMemorizeAnswer, type MemorizeConfig, type MemorizeItem, type MemorizeTask } from "@/lib/memorize/api";
import { pickTask } from "@/lib/memorize/tasks";
import { loadVerseText } from "@/lib/memorize/verseText";
import { refLabel } from "./refLabel";
import {
  ClozeTask,
  FirstLettersTask,
  GuessRefTask,
  OrderTask,
  ReadTask,
  WriteTask,
  type TaskOutcome,
} from "./MemorizeTasks";

type Card = { item: MemorizeItem; task: MemorizeTask; seed: number; retry: boolean };

const TASK_VIEWS = { read: ReadTask, cloze: ClozeTask, firstLetters: FirstLettersTask, order: OrderTask, write: WriteTask, guessRef: GuessRefTask } as const;

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

type Props = {
  items: MemorizeItem[];
  config: MemorizeConfig;
  manualTask: MemorizeTask | null;
  onClose: () => void;
  /** Сессия что-то поменяла на сервере: обновить список. */
  onProgress: () => void;
};

/** Один вопрос на экран. Прогресс сохраняется на сервере после каждого ответа (с answerId - безопасно повторять). */
export default function MemorizeSession({ items, config, manualTask, onClose, onProgress }: Props) {
  const t = useTranslations("memorize");
  const lang = useLocale();
  const [cards, setCards] = useState<Card[]>(() =>
    items.map((item) => ({ item, task: pickTask(item.level, config.tasksByLevel, Math.random, manualTask), seed: randomSeed(), retry: false })),
  );
  const [index, setIndex] = useState(0);
  const [text, setText] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [outcome, setOutcome] = useState<TaskOutcome | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [finished, setFinished] = useState(false);
  const answerIdRef = useRef<string>("");
  const rootRef = useRef<HTMLDivElement>(null);
  const card = cards[index];

  // Высота по видимой области: экранная клавиатура не закрывает поле ввода и «Проверить».
  useEffect(() => {
    const vv = window.visualViewport;
    const apply = () => rootRef.current?.style.setProperty("--mem-vh", `${vv?.height ?? window.innerHeight}px`);
    apply();
    vv?.addEventListener("resize", apply);
    vv?.addEventListener("scroll", apply);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vv?.removeEventListener("resize", apply);
      vv?.removeEventListener("scroll", apply);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!card) return;
    let alive = true;
    answerIdRef.current = newAnswerId();
    loadVerseText(card.item)
      .then((v) => alive && setText(v))
      .catch(() => alive && setUnavailable(true));
    return () => {
      alive = false;
    };
  }, [card]);

  const submit = useCallback(
    async (res: TaskOutcome) => {
      if (!card || outcome) return;
      setOutcome(res);
      const correct = res.verdict === "correct";
      try {
        const updated = await sendMemorizeAnswer(card.item.id, answerIdRef.current, correct, card.task);
        setReviewed((n) => n + 1);
        onProgress();
        // ошибка: стих возвращается в очередь на сегодня (один раз за сессию), уже с новой ступенью
        if (!correct && !card.retry) {
          setCards((c) => [...c, { item: updated, task: pickTask(updated.level, config.tasksByLevel, Math.random, manualTask), seed: randomSeed(), retry: true }]);
        }
      } catch {
        setSaveFailed(true);
      }
    },
    [card, outcome, onProgress, config.tasksByLevel, manualTask],
  );

  const goNext = () => {
    if (index + 1 >= cards.length) {
      setFinished(true);
      return;
    }
    setText(null);
    setUnavailable(false);
    setOutcome(null);
    setSaveFailed(false);
    setIndex(index + 1);
  };

  const View = card ? TASK_VIEWS[card.task] : null;
  const body = finished ? (
    <div className={styles.doneBox}>
      <Mascot mood={reviewed > 0 ? "joy" : "wink"} size={140} />
      <h2 className={styles.doneTitle}>{t("doneTitle")}</h2>
      <p className={styles.doneText}>{reviewed > 0 ? t("doneText", { count: reviewed }) : t("doneNone")}</p>
      <button type="button" className={styles.primary} onClick={onClose}>
        {t("finish")}
      </button>
    </div>
  ) : card ? (
    <>
      <div className={styles.sessionTop}>
        <span className={styles.progressText}>{t("sessionOf", { current: index + 1, total: cards.length })}</span>
        <span className={styles.taskName}>{t(`tasks.${card.task}`)}</span>
      </div>
      <div className={styles.progressBar} aria-hidden>
        <span style={{ transform: `scaleX(${(index + (outcome ? 1 : 0)) / cards.length})` }} />
      </div>
      <h2 className={styles.refTitle}>{card.task === "guessRef" ? "?" : refLabel(card.item, lang)}</h2>
      {unavailable ? (
        <div className={styles.notice} role="alert">
          <p>{t("unavailable")}</p>
          <button type="button" className={styles.secondary} onClick={goNext}>
            {t("skipUnavailable")}
          </button>
        </div>
      ) : text && View ? (
        <View key={`${card.item.id}-${index}`} item={card.item} text={text} seed={card.seed} lang={lang} config={config} locked={outcome !== null} onResult={submit} />
      ) : (
        <p className={styles.hint}>…</p>
      )}
      <div aria-live="polite" className={styles.liveRegion}>
        {outcome ? (
          <div className={`${styles.feedback} ${styles[`fb_${outcome.verdict}`]}`}>
            <strong>{t(outcome.verdict)}</strong>
            {outcome.verdict !== "correct" && text ? (
              <p className={styles.correctText}>
                <span>{outcome.refText ? t("yourRef") : t("correctAnswer")}</span>{" "}
                {outcome.refText ??
                  (outcome.words
                    ? outcome.words.map((w, i) => (
                        <span key={i} className={w.ok ? undefined : styles.missed}>
                          {w.word}{" "}
                        </span>
                      ))
                    : text)}
              </p>
            ) : null}
            {saveFailed ? <p className={styles.correctText}>{t("saveFailed")}</p> : null}
            <button type="button" className={styles.primary} onClick={goNext} autoFocus>
              {index + 1 >= cards.length ? t("finish") : t("next")}
            </button>
          </div>
        ) : null}
      </div>
    </>
  ) : null;

  return createPortal(
    <div ref={rootRef} className={styles.sessionRoot} role="dialog" aria-modal="true" aria-label={t("title")}>
      <div className={styles.sessionPanel}>
        <button type="button" className={styles.sessionClose} onClick={onClose} aria-label={t("close")}>
          ✕
        </button>
        <div className={styles.sessionScroll}>{body}</div>
      </div>
    </div>,
    document.body,
  );
}
