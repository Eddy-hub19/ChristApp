"use client";

import { BookOpen, Bookmark, Crown, Flame, Gamepad2, HelpCircle, Timer, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import RubyEarnSheet from "@/components/RubyGift/RubyEarnSheet";
import { useUserStats } from "@/hooks/useUserStats";
import { useWallet } from "@/hooks/useWallet";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { bookDisplayName } from "@/lib/bibleBooks";
import { formatDuration } from "./formatTop";
import styles from "./ProfileStats.module.scss";

/** Наполнение профиля: плитки (серия, главы, стихи, друзья), чтение Библии и карточка «Отара». Данные - публичная сводка человека. */
export default function ProfileStats({ userId, own = false }: { userId: string; own?: boolean }) {
  const t = useTranslations("profileStats");
  const locale = useLocale();
  const { data: stats, isLoading } = useUserStats(userId);
  // Свои рубины берём из общего кошелька: он обновляется сразу после покупок и наград в играх.
  const { data: wallet } = useWallet(own);
  const [earnOpen, setEarnOpen] = useState(false);

  if (!stats) {
    return isLoading ? <div className={`${styles.skeleton}`} aria-hidden /> : null;
  }
  const pct = stats.bibleTotal > 0 ? Math.min(100, Math.round((stats.bibleChapters / stats.bibleTotal) * 100)) : 0;
  const rubies = own && wallet ? wallet.rubies : stats.rubies;
  const units = { h: t("unitH"), m: t("unitM"), s: t("unitS") };
  const tiles = [
    { key: "rubies", icon: <RubyIcon size={18} />, value: rubies.toLocaleString("ru-RU"), label: t("rubies"), tone: styles.toneRuby },
    { key: "streak", icon: <Flame size={18} aria-hidden />, value: stats.streak, label: t("streak"), tone: styles.toneFire },
    { key: "chapters", icon: <BookOpen size={18} aria-hidden />, value: stats.bibleChapters, label: t("chapters"), tone: styles.toneBook },
    { key: "verses", icon: <Bookmark size={18} aria-hidden />, value: stats.savedVerses, label: t("verses"), tone: styles.toneVerse },
  ];
  const f = stats.flock;
  const quiz = stats.quiz ?? { games: 0, wins: 0 };
  const played = f.games > 0;
  const flockItems = [
    { icon: <Gamepad2 size={16} aria-hidden />, value: f.games, label: t("games") },
    { icon: <Crown size={16} aria-hidden />, value: f.bestMass, label: t("bestMass") },
    { icon: <Timer size={16} aria-hidden />, value: formatDuration(f.topMs, units), label: t("topTime") },
  ];

  return (
    <div className={styles.wrap}>
      {earnOpen ? <RubyEarnSheet onClose={() => setEarnOpen(false)} /> : null}
      <section className={styles.tiles} aria-label={t("title")}>
        {tiles.map((tile) => {
          const inner = (
            <>
              <span className={styles.tileIcon}>{tile.icon}</span>
              <strong className={styles.tileValue}>{tile.value}</strong>
              <span className={styles.tileLabel}>{tile.label}</span>
            </>
          );
          // Рубины - кнопка: открывает плашку «Как заработать рубины».
          return tile.key === "rubies" ? (
            <button key={tile.key} type="button" className={`${styles.tile} ${styles.tileButton} ${tile.tone}`} aria-haspopup="dialog" onClick={() => setEarnOpen(true)}>
              {inner}
            </button>
          ) : (
            <div key={tile.key} className={`${styles.tile} ${tile.tone}`}>
              {inner}
            </div>
          );
        })}
      </section>

      <section className={styles.card} aria-label={t("bible")}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>
            <BookOpen size={17} aria-hidden /> {t("bible")}
          </h2>
          <span className={styles.cardMeta}>
            {stats.bibleChapters} / {stats.bibleTotal} · {pct}%
          </span>
        </div>
        <div
          className={styles.bar}
          role="progressbar"
          aria-label={t("bible")}
          aria-valuemin={0}
          aria-valuemax={stats.bibleTotal}
          aria-valuenow={stats.bibleChapters}
        >
          <i style={{ width: `${Math.max(stats.bibleChapters > 0 ? 1.5 : 0, pct)}%` }} />
        </div>
        <p className={styles.hint}>
          {stats.bibleLast ? t("lastRead", { place: `${bookDisplayName(stats.bibleLast.book, locale)} ${stats.bibleLast.chapter}` }) : t("noReading")}
        </p>
        {stats.memorizedVerses ? <p className={styles.hint}>{t("memorized", { count: stats.memorizedVerses })}</p> : null}
      </section>

      <section className={styles.card} aria-label={t("quiz")}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>
            <HelpCircle size={17} aria-hidden /> {t("quiz")}
          </h2>
        </div>
        {quiz.games > 0 ? (
          <div className={styles.flockGrid}>
            <div className={styles.flockItem}>
              <strong className={styles.flockValue}>{quiz.wins}</strong>
              <span className={styles.flockLabel}>{t("quizWins")}</span>
            </div>
            <div className={styles.flockItem}>
              <strong className={styles.flockValue}>{quiz.games}</strong>
              <span className={styles.flockLabel}>{t("quizGames")}</span>
            </div>
          </div>
        ) : (
          <p className={styles.hint}>{t("quizEmpty")}</p>
        )}
      </section>

      <section className={`${styles.card} ${styles.flockCard}`} aria-label={t("flock")}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>
            <Trophy size={17} aria-hidden /> {t("flock")}
          </h2>
        </div>
        {played ? (
          <div className={styles.flockGrid}>
            {flockItems.map((it) => (
              <div key={it.label} className={styles.flockItem}>
                <span className={styles.flockIcon}>{it.icon}</span>
                <strong className={styles.flockValue}>{it.value}</strong>
                <span className={styles.flockLabel}>{it.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.hint}>{t("flockEmpty")}</p>
        )}
      </section>
    </div>
  );
}
