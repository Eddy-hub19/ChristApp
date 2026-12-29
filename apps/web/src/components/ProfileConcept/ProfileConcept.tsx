"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen, Bookmark, ChevronRight, Clapperboard, Crown, Flame, Gamepad2, HelpCircle, NotebookPen, Play, Settings, Timer, Castle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatDuration } from "@/components/ProfileStats/formatTop";
import RubyEarnSheet from "@/components/RubyGift/RubyEarnSheet";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { useUserStats } from "@/hooks/useUserStats";
import { useWallet } from "@/hooks/useWallet";
import { Link } from "@/i18n/navigation";
import { bookDisplayName } from "@/lib/bibleBooks";
import s from "./ProfileConcept.module.scss";

/** Карточки своего профиля: плитки, чтение Библии, разделы, «Отара», игры и настройки. */
export default function ProfileConcept({ userId, onSettings }: { userId: string; onSettings: () => void }) {
  const t = useTranslations("profileStats");
  const locale = useLocale();
  const { data: stats } = useUserStats(userId);
  const { data: wallet } = useWallet(true);
  const [earnOpen, setEarnOpen] = useState(false);
  if (!stats) return null;

  const pct = stats.bibleTotal > 0 ? Math.min(100, Math.round((stats.bibleChapters / stats.bibleTotal) * 100)) : 0;
  const quiz = stats.quiz ?? { games: 0, wins: 0 };
  const flock = stats.flock;
  const units = { h: t("unitH"), m: t("unitM"), s: t("unitS") };
  const toVerses = () => document.getElementById("concept-verses")?.scrollIntoView({ behavior: "smooth" });

  const tile = (icon: React.ReactNode, value: React.ReactNode, label: string) => (
    <>
      <span className={s.tileIcon}>{icon}</span>
      <span className={s.tileText}>
        <strong>{value}</strong>
        <small>{label}</small>
      </span>
    </>
  );

  /** Маленькая карточка раздела: значок, название, подпись и стрелка. */
  const card = (icon: React.ReactNode, title: string, hint: string) => (
    <>
      <span className={s.rowIcon}>{icon}</span>
      <span className={s.rowText}>
        <b>{title}</b>
        <small>{hint}</small>
      </span>
      <ChevronRight className={s.arrow} size={20} aria-hidden />
    </>
  );

  const flockStats = [
    { key: "games", icon: <Gamepad2 aria-hidden />, value: flock.games, label: t("games") },
    { key: "mass", icon: <Crown aria-hidden />, value: flock.bestMass, label: t("bestMass") },
    { key: "top", icon: <Timer aria-hidden />, value: formatDuration(flock.topMs, units), label: t("topTime") },
  ];

  return (
    <div className={s.root}>
      {earnOpen ? <RubyEarnSheet onClose={() => setEarnOpen(false)} /> : null}
      <div className={s.tiles}>
        <button type="button" className={`${s.tile} ${s.ruby}`} onClick={() => setEarnOpen(true)}>
          {tile(<RubyIcon size={34} />, (wallet?.rubies ?? stats.rubies).toLocaleString("ru-RU"), t("rubies"))}
        </button>
        <div className={`${s.tile} ${s.fire}`}>{tile(<Flame aria-hidden />, stats.streak, t("streak"))}</div>
        <div className={`${s.tile} ${s.blue}`}>{tile(<BookOpen aria-hidden />, stats.bibleChapters, t("chapters"))}</div>
        <button type="button" className={`${s.tile} ${s.gold}`} onClick={toVerses}>
          {tile(<Bookmark aria-hidden />, stats.savedVerses, t("verses"))}
        </button>
      </div>

      <Link href="/bible" className={`${s.row} ${s.sand} ${s.bible}`}>
        <span className={s.rowIcon}><BookOpen aria-hidden /></span>
        <span className={s.rowText}>
          <span className={s.bibleHead}>
            <b>{t("bible")}</b>
            <em>
              {stats.bibleChapters} / {stats.bibleTotal} · {pct}%
            </em>
          </span>
          <small>{stats.bibleLast ? t("lastRead", { place: `${bookDisplayName(stats.bibleLast.book, locale)} ${stats.bibleLast.chapter}` }) : t("noReading")}</small>
          <i className={s.bar}>
            <i style={{ width: `${Math.max(stats.bibleChapters > 0 ? 3 : 0, pct)}%` }} />
          </i>
        </span>
        <span className={s.round}><ChevronRight size={20} aria-hidden /></span>
      </Link>

      <div className={s.pair}>
        <Link href="/games" className={`${s.row} ${s.violet}`}>
          {card(<HelpCircle aria-hidden />, t("quiz"), quiz.games ? `${t("quizWins")}: ${quiz.wins}` : t("quizNone"))}
        </Link>
        <button type="button" className={`${s.row} ${s.blue}`} onClick={toVerses}>
          {card(<NotebookPen aria-hidden />, t("notes"), t("notesHint"))}
        </button>
      </div>

      <section className={s.game} aria-label={t("flock")}>
        <Link href="/games/flock" className={s.gameArt} tabIndex={-1} aria-hidden>
          <Image src="/kingdom-concept/profile-flock.webp" alt="" fill sizes="(max-width: 600px) 100vw, 260px" />
        </Link>
        <div className={s.gameBody}>
          <h2>
            <Gamepad2 aria-hidden /> {t("flock")}
          </h2>
          <div className={s.gameStats}>
            {flockStats.map((it) => (
              <span key={it.key}>
                <b>
                  {it.icon}
                  {it.value}
                </b>
                <small>{it.label}</small>
              </span>
            ))}
          </div>
          <Link href="/games/flock" className={s.play}>
            <Play size={17} fill="currentColor" aria-hidden /> {t("play")}
          </Link>
        </div>
      </section>

      <div className={s.pair}>
        <Link href="/games/kingdom" className={`${s.row} ${s.green}`}>
          {card(<Castle aria-hidden />, t("bannerKingdom"), t("kingdomHint"))}
        </Link>
        <Link href="/cinema" className={`${s.row} ${s.fire}`}>
          {card(<Clapperboard aria-hidden />, t("bannerCinema"), t("cinemaHint"))}
        </Link>
      </div>

      <button type="button" className={`${s.row} ${s.steel}`} onClick={onSettings} aria-haspopup="dialog">
        {card(<Settings aria-hidden />, t("settings"), t("settingsHint"))}
      </button>
    </div>
  );
}
