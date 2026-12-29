"use client";

/** ВРЕМЕННЫЙ набросок профиля по макету, только чтобы посмотреть. Часть подписей без перевода. */
import { useState } from "react";
import { BookOpen, Bookmark, ChevronRight, Crown, FileText, Flame, Gamepad2, HelpCircle, Settings, Timer, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import RubyEarnSheet from "@/components/RubyGift/RubyEarnSheet";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { fetchKingdomList } from "@/components/KingdomGame/kingdomApi";
import { formatDuration } from "@/components/ProfileStats/formatTop";
import { useUserStats } from "@/hooks/useUserStats";
import { useWallet } from "@/hooks/useWallet";
import { Link } from "@/i18n/navigation";
import { bookDisplayName } from "@/lib/bibleBooks";
import s from "./ProfileConcept.module.scss";

export default function ProfileConcept({ userId, onSettings }: { userId: string; onSettings: () => void }) {
  const t = useTranslations("profileStats");
  const locale = useLocale();
  const { data: stats } = useUserStats(userId);
  const { data: wallet } = useWallet(true);
  const { data: kingdoms } = useQuery({ queryKey: ["kingdom", "concept-list"], queryFn: fetchKingdomList, staleTime: 30_000 });
  const [earnOpen, setEarnOpen] = useState(false);
  const [premiumSoon, setPremiumSoon] = useState(false);
  if (!stats) return null;

  const units = { h: t("unitH"), m: t("unitM"), s: t("unitS") };
  const pct = stats.bibleTotal > 0 ? Math.min(100, Math.round((stats.bibleChapters / stats.bibleTotal) * 100)) : 0;
  const rooms = kingdoms?.rooms ?? [];
  const bestChapter = rooms.reduce((max, r) => Math.max(max, r.chapter), 0);
  const playMs = rooms.reduce((sum, r) => sum + (r.play?.ms ?? 0), 0);
  const quiz = stats.quiz ?? { games: 0, wins: 0 };

  const tile = (tone: string, icon: React.ReactNode, value: React.ReactNode, label: string) => (
    <>
      <span className={s.tileIcon}>{icon}</span>
      <span className={s.tileText}><strong>{value}</strong><small>{label}</small></span>
    </>
  );
  const nav = (icon: React.ReactNode, title: string, hint: string) => (
    <>
      {icon}
      <span className={s.navText}><b>{title}</b><small>{hint}</small></span>
      <ChevronRight size={20} aria-hidden />
    </>
  );
  const game = (title: string, image: string, href: string, items: [React.ReactNode, React.ReactNode, string][]) => (
    <Link href={href} className={s.game}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.art} src={image} alt="" />
      <div className={s.gameBody}>
        <h2><Gamepad2 size={22} aria-hidden /> {title}</h2>
        <div className={s.gameRow}>
          {items.map(([icon, value, label]) => (
            <div key={label} className={s.stat}><b>{icon} {value}</b><small>{label}</small></div>
          ))}
        </div>
      </div>
    </Link>
  );

  return (
    <div className={s.root}>
      {earnOpen ? <RubyEarnSheet onClose={() => setEarnOpen(false)} /> : null}
      <div className={s.tiles}>
        <button type="button" className={`${s.tile} ${s.ruby}`} onClick={() => setEarnOpen(true)}>
          {tile(s.ruby, <RubyIcon size={30} />, (wallet?.rubies ?? stats.rubies).toLocaleString("ru-RU"), t("rubies"))}
        </button>
        <div className={`${s.tile} ${s.fire}`}>{tile(s.fire, <Flame size={30} aria-hidden />, stats.streak, t("streak"))}</div>
        <div className={`${s.tile} ${s.book}`}>{tile(s.book, <BookOpen size={30} aria-hidden />, stats.bibleChapters, t("chapters"))}</div>
        <div className={`${s.tile} ${s.gold}`}>{tile(s.gold, <Bookmark size={30} aria-hidden />, stats.savedVerses, t("verses"))}</div>
      </div>

      <Link href="/bible" className={s.bible}>
        <BookOpen size={38} aria-hidden />
        <span className={s.bibleBody}>
          <span className={s.bibleHead}><b>{t("bible")}</b><em>{stats.bibleChapters} / {stats.bibleTotal} · {pct}%</em></span>
          <small>{stats.bibleLast ? t("lastRead", { place: `${bookDisplayName(stats.bibleLast.book, locale)} ${stats.bibleLast.chapter}` }) : t("noReading")}</small>
          <i className={s.bar}><i style={{ width: `${Math.max(stats.bibleChapters > 0 ? 3 : 0, pct)}%` }} /></i>
        </span>
        <ChevronRight size={20} aria-hidden />
      </Link>

      <div className={s.row3}>
        <Link href="/games" className={`${s.nav} ${s.violet}`}>{nav(<HelpCircle size={34} aria-hidden />, t("quiz"), quiz.games ? `${t("quizWins")}: ${quiz.wins}` : "Ещё не играли")}</Link>
        <button type="button" className={`${s.nav} ${s.book}`} onClick={() => document.getElementById("concept-verses")?.scrollIntoView({ behavior: "smooth" })}>{nav(<FileText size={34} aria-hidden />, "Заметки", "Ваши записи")}</button>
        <Link href="/games/flock" className={`${s.nav} ${s.gold}`}>{nav(<Trophy size={34} aria-hidden />, "Достижения", "Прогресс и награды")}</Link>
      </div>

      {game(t("flock"), "/kingdom-concept/profile-flock.webp", "/games/flock", [
        [<Gamepad2 key="g" size={16} aria-hidden />, stats.flock.games, t("games")],
        [<Crown key="c" size={16} aria-hidden />, stats.flock.bestMass, t("bestMass")],
        [<Timer key="t" size={16} aria-hidden />, formatDuration(stats.flock.topMs, units), t("topTime")],
      ])}
      {game("Королевство отары", "/kingdom-lobby/lobby-banner-sm.webp", "/games/kingdom", [
        [<Crown key="c" size={16} aria-hidden />, rooms.length, "Королевств"],
        [<BookOpen key="b" size={16} aria-hidden />, bestChapter, "Лучшая глава"],
        [<Timer key="t" size={16} aria-hidden />, formatDuration(playMs, units), "Время игры"],
      ])}

      <div className={s.row2}>
        <button type="button" className={s.nav} onClick={onSettings}>{nav(<Settings size={34} aria-hidden />, "Настройки", "Приложение, уведомления, язык")}</button>
        <button type="button" className={`${s.nav} ${s.gold} ${s.premium}`} onClick={() => setPremiumSoon(true)}>{nav(<Crown size={34} aria-hidden />, "Премиум", premiumSoon ? "Скоро" : "Расширенные возможности")}</button>
      </div>
    </div>
  );
}
