"use client";

import { trackFeature } from "@/lib/features";
import { useEffect, useState, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ChevronRight, Link2, ListChecks, Puzzle, UserSearch } from "lucide-react";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import styles from "./BibleReader.module.scss";

const BibleQuiz = dynamic(() => import("@/components/BibleQuiz/BibleQuiz"), { ssr: false });
const BibleQuizPairs = dynamic(() => import("@/components/BibleQuiz/BibleQuizPairs"), { ssr: false });
const SoloGuessHost = dynamic(() => import("@/app/[lang]/(app)/games/SoloGuessHost"), { ssr: false });
const SoloPuzzleHost = dynamic(() => import("@/app/[lang]/(app)/games/SoloPuzzleHost"), { ssr: false });

type Game = "guess" | "quiz" | "pairs" | "puzzle";
type Player = { id: string; username: string; nickname?: string | null; avatarUrl?: string | null } | null | undefined;

/** Свайпы в игре не должны листать главы: события из портала всплывают по дереву React до читалки. */
const stopTouch = (e: TouchEvent) => e.stopPropagation();

/** Библейские игры прямо в окне читалки (без перехода на /games): список, игра открывается поверх. */
export default function BibleGames({ user }: { user: Player }) {
  const t = useTranslations("games");
  const [game, setGame] = useState<Game | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (game) trackFeature(game === "pairs" ? "quiz" : game);
  }, [game]);
  const close = () => setGame(null);
  const fail = () => {
    setGame(null);
    setFailed(true);
  };
  /* Угадайка и пазлы держат сессию на сервере: только для вошедших. */
  const list = [
    { id: "guess", Icon: UserSearch, title: t("guess.title"), text: t("guess.descSolo"), needsUser: true },
    { id: "quiz", Icon: ListChecks, title: t("quiz.title"), text: t("quiz.modeSoloDesc"), needsUser: false },
    { id: "pairs", Icon: Link2, title: t("quiz.modePairs"), text: t("quiz.modePairsDesc"), needsUser: false },
    { id: "puzzle", Icon: Puzzle, title: t("puzzle.title"), text: t("puzzle.desc"), needsUser: true },
  ] as const;

  return (
    <>
      {failed ? <p role="alert">{t("fail")}</p> : null}
      <ul className={styles.studyList}>
        {list
          .filter((g) => user || !g.needsUser)
          .map(({ id, Icon, title, text }) => (
            <li key={id}>
              <button
                type="button"
                className={styles.studyItem}
                onClick={() => {
                  setFailed(false);
                  setGame(id);
                }}
              >
                <span className={styles.studyIcon} aria-hidden><Icon size={22} /></span>
                <span className={styles.studyText}>
                  <b>{title}</b>
                  <small>{text}</small>
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            </li>
          ))}
      </ul>
      {game
        ? createPortal(
            /* Свой слой над окном выбора (z-index 9999): у самих игр он ниже. */
            <div style={{ position: "relative", zIndex: 10000 }} onTouchStart={stopTouch} onTouchEnd={stopTouch} onClick={(e) => e.stopPropagation()}>
              {game === "quiz" ? <BibleQuiz open onClose={close} /> : null}
              {game === "pairs" ? <BibleQuizPairs open onClose={close} /> : null}
              {game === "guess" && user ? <SoloGuessHost userId={user.id} onClose={close} onFail={fail} /> : null}
              {game === "puzzle" && user ? (
                <SoloPuzzleHost userId={user.id} myName={user.nickname ?? user.username} myAvatarUrl={resolvePublicAvatarUrl(user.avatarUrl)} onClose={close} onFail={fail} />
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
