"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowLeft, Gamepad2, Link2, User, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import Sheet from "@/components/Cinema/Sheet";
import GameInvitePicker from "@/components/GlobalGamesMenu/GameInvitePicker";
import { usePeopleDirectory } from "@/components/Cinema/usePeopleDirectory";
import FlockResumeBanner from "@/components/FlockMiniGame/FlockResumeBanner";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import RubyBalance from "@/components/RubyBalance/RubyBalance";
import SoloPuzzleHost from "./SoloPuzzleHost";
import SoloGuessHost from "./SoloGuessHost";
import { GAMES_PLAY_EVENT } from "@/lib/games/gamesPlayEvent";
import GameIcon from "@/lib/games/gameIcons";
import QuizIcon from "@/components/BibleQuiz/QuizIcon";
import styles from "./games.module.scss";

const BibleQuiz = dynamic(() => import("@/components/BibleQuiz/BibleQuiz"), { ssr: false });
const BibleQuizPairs = dynamic(() => import("@/components/BibleQuiz/BibleQuizPairs"), { ssr: false });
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
  const [guessChoice, setGuessChoice] = useState(false);
  const [inviteGuess, setInviteGuess] = useState(false);
  const [quizChoice, setQuizChoice] = useState(false);
  const [inviteQuiz, setInviteQuiz] = useState(false);
  const [quizPairsOpen, setQuizPairsOpen] = useState(false);
  const { people, isLoading: peopleLoading } = usePeopleDirectory(user?.id);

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
      if (game === "guess") setGuessChoice(true);
      else if (game === "quiz") setQuizChoice(true);
      else if (isSoloGame(game)) setSoloGame(game);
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
        <RubyBalance size="sm" className={styles.wallet} />
      </header>

      <div className={styles.cards}>
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
        <FlockResumeBanner />
        <Link href="/games/flock" className={styles.card} data-onboard="games-flock" prefetch={false}>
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
        <Link href="/games/kingdom" className={styles.card} prefetch={false}>
          <span className={styles.art} aria-hidden>
            <Image className={`${styles.artImg} ${styles.artKingdom}`} src="/flock/kingdom-card.webp" alt="" width={1000} height={1000} unoptimized />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("kingdom.title")}</span>
            <span className={styles.cardDesc}>{t("kingdom.desc")}</span>
          </span>
          <span className={styles.cta}>{t("kingdom.cta")}</span>
        </Link>
        <div className={styles.tiles}>
        <button type="button" className={styles.card} onClick={() => setSoloGame("puzzle")}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <GameIcon game="puzzle" size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("puzzle.title")}</span>
            <span className={styles.cardDesc}>{t("puzzle.desc")}</span>
          </span>
          <span className={styles.cta}>{t("puzzle.cta")}</span>
        </button>
        <button type="button" className={styles.card} onClick={() => setGuessChoice(true)}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <GameIcon game="guess" size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("guess.title")}</span>
            <span className={styles.cardDesc}>{t("guess.descSolo")}</span>
          </span>
          <span className={styles.cta}>{t("guess.ctaSolo")}</span>
        </button>
        <button type="button" className={styles.card} data-onboard="games-quiz" onClick={() => setQuizChoice(true)}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <QuizIcon size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("quiz.title")}</span>
            <span className={styles.cardDesc}>{t("quiz.desc")}</span>
          </span>
          <span className={styles.cta}>{t("quiz.cta")}</span>
        </button>
        <button type="button" className={styles.card} onClick={() => setSoloGame("doodle")}>
          <span className={`${styles.art} ${styles.artCentered}`} aria-hidden>
            <GameIcon game="doodle" size={72} />
          </span>
          <span className={styles.cardBody}>
            <span className={styles.cardTitle}>{t("doodle.title")}</span>
            <span className={styles.cardDesc}>{t("doodle.desc")}</span>
          </span>
          <span className={styles.cta}>{t("doodle.cta")}</span>
        </button>
        </div>
      </div>

      <Sheet open={guessChoice} onClose={() => setGuessChoice(false)} title={t("guess.chooseTitle")}>
        <div className={styles.modeList}>
          <button
            type="button"
            className={styles.modeBtn}
            onClick={() => {
              setGuessChoice(false);
              setSoloGame("guess");
            }}
          >
            <User size={22} aria-hidden />
            <span>
              <strong>{t("guess.modeSolo")}</strong>
              <small>{t("guess.modeSoloDesc")}</small>
            </span>
          </button>
          <button
            type="button"
            className={styles.modeBtn}
            onClick={() => {
              setGuessChoice(false);
              setInviteGuess(true);
            }}
          >
            <Users size={22} aria-hidden />
            <span>
              <strong>{t("guess.modeFriend")}</strong>
              <small>{t("guess.modeFriendDesc")}</small>
            </span>
          </button>
        </div>
      </Sheet>
      <Sheet open={quizChoice} onClose={() => setQuizChoice(false)} title={t("quiz.chooseTitle")}>
        <div className={styles.modeList}>
          <button
            type="button"
            className={styles.modeBtn}
            onClick={() => {
              setQuizChoice(false);
              setSoloGame("quiz");
            }}
          >
            <User size={22} aria-hidden />
            <span>
              <strong>{t("quiz.modeSolo")}</strong>
              <small>{t("quiz.modeSoloDesc")}</small>
            </span>
          </button>
          <button
            type="button"
            className={styles.modeBtn}
            onClick={() => {
              setQuizChoice(false);
              setInviteQuiz(true);
            }}
          >
            <Users size={22} aria-hidden />
            <span>
              <strong>{t("quiz.modeFriend")}</strong>
              <small>{t("quiz.modeFriendDesc")}</small>
            </span>
          </button>
          <button
            type="button"
            className={styles.modeBtn}
            onClick={() => {
              setQuizChoice(false);
              setQuizPairsOpen(true);
            }}
          >
            <Link2 size={22} aria-hidden />
            <span>
              <strong>{t("quiz.modePairs")}</strong>
              <small>{t("quiz.modePairsDesc")}</small>
            </span>
          </button>
        </div>
      </Sheet>
      <GameInvitePicker
        game={inviteGuess ? "guess" : inviteQuiz ? "quiz" : null}
        onClose={() => {
          setInviteGuess(false);
          setInviteQuiz(false);
        }}
        currentUserId={user?.id}
        participants={people}
        peopleLoading={peopleLoading}
        onNotice={setNotice}
      />

      {soloGame === "quiz" ? <BibleQuiz open onClose={closeSolo} /> : null}
      {quizPairsOpen ? <BibleQuizPairs open onClose={() => setQuizPairsOpen(false)} /> : null}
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
