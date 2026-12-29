"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { refHref, refLabel } from "@/content/biblePeople/refs";
import type { PeopleLang, Person } from "@/content/biblePeople/types";
import { PASS_SHARE } from "./progress";
import ShareButton from "@/components/ShareButton/ShareButton";
import { sharePaths } from "@/lib/share/links";
import s from "./BiblePeople.module.scss";

/** Варианты перемешиваются, чтобы положение верного ответа нельзя было запомнить. */
function shuffled(n: number) {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

type Props = {
  person: Person;
  best?: number;
  onFinish: (score: number, total: number) => void;
  refSuffix: string;
  /** Кем поделиться после теста. */
  shareId: string;
  shareName: string;
};

export default function PersonQuiz({ person, best, onFinish, refSuffix, shareId, shareName }: Props) {
  const t = useTranslations("biblePeople");
  const tShare = useTranslations("share.button");
  const lang = useLocale() as PeopleLang;
  const { data, text } = person;
  const total = data.quiz.length;
  const [step, setStep] = useState<number | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const show = (i: number) => {
    setStep(i);
    setPicked(null);
    setOrder(shuffled(4));
  };
  const start = () => {
    setScore(0);
    show(0);
  };

  if (step === null || step >= total) {
    const finished = step !== null;
    return (
      <div className={s.block}>
        {finished ? (
          <>
            <p className={s.score} role="status">
              {t("quiz.result", { score, total })}
            </p>
            <p>{score / total >= PASS_SHARE ? t("quiz.passed") : t("quiz.again")}</p>
            <ShareButton path={sharePaths.personResult(shareId, score)} title={shareName} label={tShare("share")} />
          </>
        ) : (
          <p>{best === undefined ? t("quiz.intro", { total }) : t("quiz.best", { score: best, total })}</p>
        )}
        <button type="button" className={s.primary} onClick={start}>
          {finished || best !== undefined ? t("quiz.retry") : t("quiz.start")}
        </button>
      </div>
    );
  }

  const q = data.quiz[step];
  const words = text.quiz[q.id];
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) setScore((v) => v + 1);
  };
  const next = () => {
    if (step + 1 >= total) {
      onFinish(score, total);
      setStep(total);
    } else show(step + 1);
  };

  return (
    <div className={s.block}>
      <p className={s.muted}>
        {step + 1} / {total}
      </p>
      <h3>{words.q}</h3>
      <div className={s.options}>
        {order.map((i) => (
          <button
            key={i}
            type="button"
            aria-disabled={picked !== null}
            data-state={picked === null ? undefined : i === q.answer ? "right" : i === picked ? "wrong" : "off"}
            onClick={() => choose(i)}
          >
            {words.options[i]}
          </button>
        ))}
      </div>
      {picked !== null ? (
        <div role="status">
          <p>
            <b>{picked === q.answer ? t("quiz.right") : t("quiz.wrong")}</b> {words.explain}{" "}
            <Link href={`${refHref(q.ref)}${refSuffix}`} className={s.inlineRef}>
              {refLabel(q.ref, lang)}
            </Link>
          </p>
          <button type="button" className={s.primary} onClick={next}>
            {step + 1 >= total ? t("quiz.finish") : t("quiz.next")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
