"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import styles from "./Memorize.module.scss";
import { compareRecall, normalizeWords, type RecallWord } from "@/lib/memorize/recall";
import { buildCloze, buildGuessRef, buildOrder, firstLetters, isOrderCorrect, makeRng } from "@/lib/memorize/tasks";
import { bookDisplayName } from "@/lib/bibleBooks";
import type { MemorizeConfig, MemorizeItem } from "@/lib/memorize/api";

export type TaskVerdict = "correct" | "near" | "wrong";
export type TaskOutcome = { verdict: TaskVerdict; words?: RecallWord[]; refText?: string };

type TaskProps = {
  item: MemorizeItem;
  text: string;
  seed: number;
  lang: string;
  config: MemorizeConfig;
  /** Задание проверено - пользователь видит результат, ввод заблокирован. */
  locked: boolean;
  onResult: (outcome: TaskOutcome) => void;
};

/** 1. Читай и повторяй */
export function ReadTask({ text, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("readHint")}</p>
      <blockquote className={styles.verseCard}>{text}</blockquote>
      <button type="button" className={styles.primary} disabled={locked} onClick={() => onResult({ verdict: "correct" })}>
        {t("remembered")}
      </button>
    </div>
  );
}

/** 2. Вставь слова: пропуски заполняются нажатием на слова-варианты по порядку. */
export function ClozeTask({ item, text, seed, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  const cloze = useMemo(() => buildCloze(text, item.level, makeRng(seed)), [text, item.level, seed]);
  const [filled, setFilled] = useState<number[]>([]); // индексы вариантов в порядке заполнения
  const used = new Set(filled);
  const done = filled.length === cloze.blanks.length;

  const check = () => {
    const ok = filled.every((optIdx, k) => normalizeWords(cloze.options[optIdx]).join(" ") === normalizeWords(cloze.answers[k]).join(" "));
    onResult({ verdict: ok ? "correct" : "wrong" });
  };

  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("clozeHint")}</p>
      <p className={styles.verseCard}>
        {cloze.words.map((w, i) => {
          const k = cloze.blanks.indexOf(i);
          if (k < 0) return <span key={i}>{w} </span>;
          const optIdx = filled[k];
          return (
            <button
              key={i}
              type="button"
              className={`${styles.blank} ${optIdx !== undefined ? styles.blankFilled : ""} ${k === filled.length ? styles.blankNext : ""}`}
              disabled={locked || optIdx === undefined}
              aria-label={optIdx !== undefined ? cloze.options[optIdx] : t("blank")}
              onClick={() => setFilled((f) => f.slice(0, k))}
            >
              {optIdx !== undefined ? cloze.options[optIdx] : "     "}
            </button>
          );
        })}
      </p>
      <div className={styles.chips}>
        {cloze.options.map((o, i) => (
          <button key={i} type="button" className={styles.chip} disabled={locked || used.has(i) || done} onClick={() => setFilled((f) => [...f, i])}>
            {o}
          </button>
        ))}
      </div>
      <button type="button" className={styles.primary} disabled={locked || !done} onClick={check}>
        {t("check")}
      </button>
    </div>
  );
}

/** 3. Первые буквы: вспоминаю, открываю, честно отмечаю. */
export function FirstLettersTask({ text, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  const [shown, setShown] = useState(false);
  const letters = useMemo(() => firstLetters(text), [text]);
  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("lettersHint")}</p>
      <p className={`${styles.verseCard} ${styles.letters}`} aria-label={shown ? undefined : letters.join(" ")}>
        {shown ? text : letters.join(" ")}
      </p>
      {!shown ? (
        <button type="button" className={styles.primary} disabled={locked} onClick={() => setShown(true)}>
          {t("reveal")}
        </button>
      ) : (
        <div className={styles.twoButtons}>
          <button type="button" className={styles.secondary} disabled={locked} onClick={() => onResult({ verdict: "wrong" })}>
            {t("iDidnt")}
          </button>
          <button type="button" className={styles.primary} disabled={locked} onClick={() => onResult({ verdict: "correct" })}>
            {t("iKnew")}
          </button>
        </div>
      )}
    </div>
  );
}

/** 4. Собери из слов: нажатия, без перетаскивания. */
export function OrderTask({ text, seed, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  const { words, shuffled } = useMemo(() => buildOrder(text, makeRng(seed)), [text, seed]);
  const [picked, setPicked] = useState<number[]>([]);
  const used = new Set(picked);
  const done = picked.length === shuffled.length;
  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("orderHint")}</p>
      <div className={`${styles.verseCard} ${styles.answerZone}`} aria-live="polite">
        {picked.map((idx, k) => (
          <button
            key={`${idx}-${k}`}
            type="button"
            className={`${styles.chip} ${styles.chipPicked}`}
            disabled={locked || k !== picked.length - 1}
            onClick={() => setPicked((p) => p.slice(0, -1))}
          >
            {shuffled[idx]}
          </button>
        ))}
      </div>
      <div className={styles.chips}>
        {shuffled.map((w, i) => (
          <button key={i} type="button" className={styles.chip} disabled={locked || used.has(i)} onClick={() => setPicked((p) => [...p, i])}>
            {w}
          </button>
        ))}
      </div>
      <div className={styles.twoButtons}>
        <button type="button" className={styles.secondary} disabled={locked || picked.length === 0} onClick={() => setPicked((p) => p.slice(0, -1))}>
          {t("orderUndo")}
        </button>
        <button type="button" className={styles.secondary} disabled={locked || picked.length === 0} onClick={() => setPicked([])}>
          {t("orderClear")}
        </button>
      </div>
      <button
        type="button"
        className={styles.primary}
        disabled={locked || !done}
        onClick={() => onResult({ verdict: isOrderCorrect(words, picked.map((i) => shuffled[i])) ? "correct" : "wrong" })}
      >
        {t("check")}
      </button>
    </div>
  );
}

/** 5. Напиши по памяти: терпимое сравнение, подсветка слов. */
export function WriteTask({ text, config, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  const [typed, setTyped] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const check = () => {
    const r = compareRecall(text, typed, { accuracy: config.accuracyThreshold, near: config.nearThreshold });
    onResult({ verdict: r.verdict, words: r.words });
  };
  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("writeHint")}</p>
      <textarea
        ref={ref}
        className={styles.textarea}
        value={typed}
        rows={5}
        disabled={locked}
        placeholder={t("writePlaceholder")}
        autoCapitalize="sentences"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => setTyped(e.target.value)}
        onFocus={() => window.setTimeout(() => ref.current?.scrollIntoView({ block: "center", behavior: "auto" }), 250)}
      />
      <button type="button" className={styles.primary} disabled={locked || typed.trim().length === 0} onClick={check}>
        {t("check")}
      </button>
    </div>
  );
}

/** 6. Угадай ссылку: книга → глава → стих. Верно только если все три совпали. */
export function GuessRefTask({ item, text, seed, lang, locked, onResult }: TaskProps) {
  const t = useTranslations("memorize");
  const task = useMemo(() => buildGuessRef(item, lang, makeRng(seed)), [item, lang, seed]);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [wrong, setWrong] = useState(false);
  const refText = `${bookDisplayName(item.bookId, lang)} ${item.chapter}:${item.verseStart}${item.verseEnd > item.verseStart ? `-${item.verseEnd}` : ""}`;

  const advance = (ok: boolean) => {
    const bad = wrong || !ok;
    setWrong(bad);
    if (step < 2) setStep((s) => (s + 1) as 1 | 2);
    else onResult({ verdict: bad ? "wrong" : "correct", refText });
  };
  const title = step === 0 ? t("guessBook") : step === 1 ? t("guessChapter") : t("guessVerse");
  return (
    <div className={styles.task}>
      <p className={styles.hint}>{t("guessHint")}</p>
      <blockquote className={styles.verseCard}>{text}</blockquote>
      <p className={styles.question}>{title}</p>
      <div className={styles.optionGrid}>
        {step === 0
          ? task.bookOptions.map((b) => (
              <button key={b.id} type="button" className={styles.option} disabled={locked} onClick={() => advance(b.id === item.bookId)}>
                {b.name}
              </button>
            ))
          : null}
        {step === 1
          ? task.chapterOptions.map((n) => (
              <button key={n} type="button" className={styles.option} disabled={locked} onClick={() => advance(n === item.chapter)}>
                {n}
              </button>
            ))
          : null}
        {step === 2
          ? task.verseOptions.map((n) => (
              <button key={n} type="button" className={styles.option} disabled={locked} onClick={() => advance(n === item.verseStart)}>
                {n}
              </button>
            ))
          : null}
      </div>
    </div>
  );
}
