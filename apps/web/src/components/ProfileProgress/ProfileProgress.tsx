"use client";

import { BookOpen, Bookmark, Flame, Gamepad2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { UserStats } from "@/lib/userStatsApi";
import styles from "./ProfileProgress.module.scss";

type Props = { stats: UserStats | undefined; loading: boolean };

/** Прогресс человека в профиле: четыре плитки, полоса «Изучение Библии» и «Отара». Пока грузится - скелетон. */
export default function ProfileProgress({ stats, loading }: Props) {
  const t = useTranslations("profileProgress");
  if (!stats) {
    return loading ? <div className={`${styles.card} ${styles.skeleton}`} aria-hidden /> : null;
  }
  const pct = stats.bibleTotal > 0 ? Math.min(100, (stats.bibleChapters / stats.bibleTotal) * 100) : 0;
  const tiles = [
    { icon: <BookOpen size={18} aria-hidden />, value: stats.bibleChapters, label: t("chapters") },
    { icon: <Bookmark size={18} aria-hidden />, value: stats.savedVerses, label: t("verses") },
    { icon: <Flame size={18} aria-hidden />, value: stats.streak, label: t("streak") },
    { icon: <Gamepad2 size={18} aria-hidden />, value: stats.flock.games, label: t("games") },
  ];
  return (
    <section className={styles.card} aria-label={t("title")}>
      <h4 className={styles.title}>{t("title")}</h4>
      <div className={styles.grid}>
        {tiles.map((tile) => (
          <div key={tile.label} className={styles.tile}>
            <span className={styles.icon}>{tile.icon}</span>
            <strong className={styles.value}>{tile.value}</strong>
            <span className={styles.label}>{tile.label}</span>
          </div>
        ))}
      </div>
      <div className={styles.barRow}>
        <span>{t("bible")}</span>
        <span className={styles.muted}>
          {stats.bibleChapters} / {stats.bibleTotal}
        </span>
      </div>
      <div className={styles.bar} role="progressbar" aria-valuemin={0} aria-valuemax={stats.bibleTotal} aria-valuenow={stats.bibleChapters}>
        <i style={{ width: `${Math.max(stats.bibleChapters > 0 ? 1.5 : 0, pct)}%` }} />
      </div>
      {stats.flock.bestMass > 0 ? (
        <p className={styles.flock}>{t("flockBest", { mass: stats.flock.bestMass, eaten: stats.flock.eaten })}</p>
      ) : null}
    </section>
  );
}
