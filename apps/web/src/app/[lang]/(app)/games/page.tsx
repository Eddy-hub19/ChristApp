"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import FlockResumeBanner from "@/components/FlockMiniGame/FlockResumeBanner";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import SoloPuzzleHost from "./SoloPuzzleHost";
import SoloGuessHost from "./SoloGuessHost";
import { GAMES_PLAY_EVENT } from "@/lib/games/gamesPlayEvent";
import GameIcon from "@/lib/games/gameIcons";
import QuizIcon from "@/components/BibleQuiz/QuizIcon";
import styles from "./games.module.scss";

const BibleQuiz = dynamic(() => import("@/components/BibleQuiz/BibleQuiz"), { ssr: false });
const DoodleMiniGame = dynamic(() => import("@/components/DoodleMiniGame/DoodleMiniGame"), { ssr: false });

/** Ігри, що запускаються одразу з цієї сторінки без співрозмовника. */
type SoloGame = "doodle" | "puzzle" | "guess" | "quiz";
const isSoloGame = (v: unknown): v is SoloGame =>
  v === "doodle" || v === "puzzle" || v === "guess" || v === "quiz";

export default function GamesPage() {
  const t = useTranslations("games");
  const { user } = useAuth({ redirectIfUnauthenticated: "/" });
  const [soloGame, setSoloGame] = useState<SoloGame | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [doodleScore, setDoodleScore] = useState(0);
  const [doodleKey] = useState(0);

  // Перехід із меню ігор загального чату: /games?play=puzzle одразу запускає гру.
  useEffect(() => {
    const play = new URLSearchParams(window.location.search).get("play");
    if (!isSoloGame(play)) return;
    const timer = setTimeout(() => setSoloGame(play), 0);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    return () => clearTimeout(timer);
  }, []);

  // Иконки игр в навбаре (на этой странице) запускают одиночную игру событием.
  useEffect(() => {
    const onPlay = (event: Event) => {
      const game = (event as CustomEvent<unknown>).detail;
      if (isSoloGame(game)) setSoloGame(game);
    };
    window.addEventListener(GAMES_PLAY_EVENT, onPlay);
    return () => window.removeEventListener(GAMES_PLAY_EVENT, onPlay);
  }, []);

  const closeSolo = useCallback(() => setSoloGame(null), []);

  return (
    <section className={styles.page}>
      <header className={styles.header} data-weather-ignore>
        <Link href="/chat" className={styles.back} aria-label={t("back")} title={t("back")}>
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <div>
          <h1>
            <Gamepad2 size={22} aria-hidden /> {t("title")}
          </h1>
          <p>{t("subtitle")}</p>
        </div>
      </header>

      <div className={styles.cards}>
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
        <FlockResumeBanner />
        <Link href="/games/flock" className={styles.card} prefetch={false}>
          <span className={styles.art} aria-hidden>
            <Image className={styles.artImg} src="/flock/invite-sheep.png" alt="" width={244} height={200} unoptimized />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>
              {t("flock.title")}
            </span>
            <span className={styles.cardDesc}>{t("flock.desc")}</span>
          </span>
          <span className={styles.cta}>{t("flock.cta")}</span>
        </Link>
        <button type="button" className={styles.card} onClick={() => setSoloGame("guess")}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <GameIcon game="guess" size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("guess.title")}</span>
            <span className={styles.cardDesc}>{t("guess.descSolo")}</span>
          </span>
          <span className={styles.cta}>{t("guess.ctaSolo")}</span>
        </button>
        <button type="button" className={styles.card} onClick={() => setSoloGame("quiz")}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <QuizIcon size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("quiz.title")}</span>
            <span className={styles.cardDesc}>{t("quiz.desc")}</span>
          </span>
          <span className={styles.cta}>{t("quiz.cta")}</span>
        </button>
      </div>

      {soloGame === "quiz" ? <BibleQuiz open onClose={closeSolo} /> : null}
      {soloGame === "doodle" ? (
        <DoodleMiniGame
          key={doodleKey}
          open
          myScore={doodleScore}
          peerScore={0}
          peerName=""
          peerState={null}
          onClose={closeSolo}
          onScoreChange={setDoodleScore}
        />
      ) : null}
      {soloGame === "guess" && user ? (
        <SoloGuessHost
          userId={user.id}
          onClose={closeSolo}
          onFail={() => {
            setSoloGame(null);
            setNotice(t("fail"));
          }}
        />
      ) : null}
      {soloGame === "puzzle" && user ? (
        <SoloPuzzleHost
          userId={user.id}
          myName={user.nickname ?? user.username}
          myAvatarUrl={resolvePublicAvatarUrl(user.avatarUrl)}
          onClose={closeSolo}
          onFail={() => {
            setSoloGame(null);
            setNotice(t("fail"));
          }}
        />
      ) : null}
    </section>
  );
}
