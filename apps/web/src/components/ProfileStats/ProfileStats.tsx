"use client";

import { BookOpen, Bookmark, Crown, Flame, Gamepad2, Swords, Timer, Trophy, Users, Utensils } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useUserStats } from "@/hooks/useUserStats";
import { bookDisplayName } from "@/lib/bibleBooks";
import { formatDuration } from "./formatTop";
import styles from "./ProfileStats.module.scss";

/** Наполнение профиля: плитки (серия, главы, стихи, друзья), чтение Библии и карточка «Отара». Данные - публичная сводка человека. */
export default function ProfileStats({ userId }: { userId: string }) {
  const t = useTranslations("profileStats");
  const locale = useLocale();
  const { data: stats, isLoading } = useUserStats(userId);

  if (!stats) {
    return isLoading ? <div className={`${styles.skeleton}`} aria-hidden /> : null;
  }
  const pct = stats.bibleTotal > 0 ? Math.min(100, Math.round((stats.bibleChapters / stats.bibleTotal) * 100)) : 0;
  const units = { h: t("unitH"), m: t("unitM"), s: t("unitS") };
  const tiles = [
    { key: "streak", icon: <Flame size={18} aria-hidden />, value: stats.streak, label: t("streak"), tone: styles.toneFire },
    { key: "chapters", icon: <BookOpen size={18} aria-hidden />, value: stats.bibleChapters, label: t("chapters"), tone: styles.toneBook },
    { key: "verses", icon: <Bookmark size={18} aria-hidden />, value: stats.savedVerses, label: t("verses"), tone: styles.toneVerse },
    { key: "friends", icon: <Users size={18} aria-hidden />, value: stats.friends, label: t("friends"), tone: styles.toneFriend },
  ];
  const f = stats.flock;
  const played = f.games > 0;
  const flockItems = [
    { icon: <Gamepad2 size={16} aria-hidden />, value: f.games, label: t("games") },
    { icon: <Crown size={16} aria-hidden />, value: f.bestMass, label: t("bestMass") },
    { icon: <Utensils size={16} aria-hidden />, value: f.eaten, label: t("eaten") },
    { icon: <Timer size={16} aria-hidden />, value: formatDuration(f.topMs, units), label: t("topTime") },
    { icon: <Swords size={16} aria-hidden />, value: f.coliseumWins, label: t("wins") },
  ];

  return (
    <div className={styles.wrap}>
      <section className={styles.tiles} aria-label={t("title")}>
        {tiles.map((tile) => (
          <div key={tile.key} className={`${styles.tile} ${tile.tone}`}>
            <span className={styles.tileIcon}>{tile.icon}</span>
            <strong className={styles.tileValue}>{tile.value}</strong>
            <span className={styles.tileLabel}>{tile.label}</span>
          </div>
        ))}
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
