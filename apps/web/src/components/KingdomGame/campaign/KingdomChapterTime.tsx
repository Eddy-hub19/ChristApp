"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ChapterRun } from "./campaignTimes";
import styles from "./KingdomCampaignMap.module.scss";

export function useDuration() {
  const t = useTranslations("kingdom");
  return (ms: number) => {
    if (!ms) return "—";
    const min = Math.floor(ms / 60000);
    if (!min) return t("chapters.time.lessMinute");
    return min >= 60 ? t("lobby.durationHM", { h: Math.floor(min / 60), m: min % 60 }) : t("lobby.durationM", { m: min });
  };
}

/** Время прохождения, даты начала и завершения; неизвестное - прочерк. */
export default function KingdomChapterTime({ first, again, partial }: { first?: ChapterRun; again?: ChapterRun; partial?: boolean }) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const duration = useDuration();
  const date = (at: number) => (at ? new Date(at).toLocaleDateString(locale === "ua" ? "uk" : locale) : "—");
  const rows = [
    { label: again ? t("chapters.time.first") : t("chapters.time.spent"), run: first },
    ...(again ? [{ label: t("chapters.time.again"), run: again }] : []),
  ];
  return (
    <dl className={styles.times}>
      {rows.map(({ label, run }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{duration(run?.[0] ?? 0)}</dd>
          <dt>{t("chapters.time.start")}</dt>
          <dd>{date(run?.[1] ?? 0)}</dd>
          <dt>{t("chapters.time.end")}</dt>
          <dd>{date(run?.[2] ?? 0)}</dd>
        </div>
      ))}
      {partial ? <p>{t("chapters.time.partial")}</p> : null}
    </dl>
  );
}
