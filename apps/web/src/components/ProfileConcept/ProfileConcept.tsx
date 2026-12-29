"use client";

import { useState } from "react";
import { BookOpen, Bookmark, ChevronRight, Flame, HelpCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import RubyEarnSheet from "@/components/RubyGift/RubyEarnSheet";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { useUserStats } from "@/hooks/useUserStats";
import { useWallet } from "@/hooks/useWallet";
import { Link } from "@/i18n/navigation";
import { bookDisplayName } from "@/lib/bibleBooks";
import ProfileBanners from "./ProfileBanners";
import s from "./ProfileConcept.module.scss";

/** Наполнение своего профиля: четыре плитки, чтение Библии, викторина и баннеры. */
export default function ProfileConcept({ userId }: { userId: string }) {
  const t = useTranslations("profileStats");
  const locale = useLocale();
  const { data: stats } = useUserStats(userId);
  const { data: wallet } = useWallet(true);
  const [earnOpen, setEarnOpen] = useState(false);
  if (!stats) return null;

  const pct = stats.bibleTotal > 0 ? Math.min(100, Math.round((stats.bibleChapters / stats.bibleTotal) * 100)) : 0;
  const quiz = stats.quiz ?? { games: 0, wins: 0 };

  const tile = (icon: React.ReactNode, value: React.ReactNode, label: string) => (
    <>
      <span className={s.tileIcon}>{icon}</span>
      <span className={s.tileText}>
        <strong>{value}</strong>
        <small>{label}</small>
      </span>
    </>
  );

  return (
    <div className={s.root}>
      {earnOpen ? <RubyEarnSheet onClose={() => setEarnOpen(false)} /> : null}
      <div className={s.tiles}>
        <button type="button" className={`${s.tile} ${s.ruby}`} onClick={() => setEarnOpen(true)}>
          {tile(<RubyIcon size={34} />, (wallet?.rubies ?? stats.rubies).toLocaleString("ru-RU"), t("rubies"))}
        </button>
        <div className={`${s.tile} ${s.fire}`}>{tile(<Flame aria-hidden />, stats.streak, t("streak"))}</div>
        <div className={`${s.tile} ${s.book}`}>{tile(<BookOpen aria-hidden />, stats.bibleChapters, t("chapters"))}</div>
        <button type="button" className={`${s.tile} ${s.gold}`} onClick={() => document.getElementById("concept-verses")?.scrollIntoView({ behavior: "smooth" })}>
          {tile(<Bookmark aria-hidden />, stats.savedVerses, t("verses"))}
        </button>
      </div>

      <Link href="/bible" className={`${s.row} ${s.gold} ${s.bible}`}>
        <BookOpen className={s.rowIcon} aria-hidden />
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
        <ChevronRight size={22} aria-hidden />
      </Link>

      <Link href="/games" className={`${s.row} ${s.violet}`}>
        <HelpCircle className={s.rowIcon} aria-hidden />
        <span className={s.rowText}>
          <b>{t("quiz")}</b>
          <small>{quiz.games ? `${t("quizWins")}: ${quiz.wins}` : t("quizNone")}</small>
        </span>
        <ChevronRight size={22} aria-hidden />
      </Link>

      <ProfileBanners />
    </div>
  );
}
