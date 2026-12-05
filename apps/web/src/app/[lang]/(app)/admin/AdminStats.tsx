"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { fetchAdminStats, type AdminStats as Stats } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import { bookDisplayName } from "@/lib/bibleBooks";
import styles from "./admin.module.scss";

const PERIODS = [7, 30, 90] as const;

/** Столбчатая диаграмма на div-ах: высота столбика пропорциональна значению, подпись и точное число - в подсказке. */
function Bars({ items, label, labelEvery = 1 }: { items: Array<{ key: string; value: number; tip: string; label: string }>; label: string; labelEvery?: number }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className={styles.bars} role="img" aria-label={label}>
      {items.map((it, i) => (
        <div key={it.key} className={styles.barCol} title={it.tip}>
          <span className={styles.barValue}>{it.value > 0 ? it.value : ""}</span>
          <span className={styles.bar} style={{ height: `${Math.max(it.value > 0 ? 4 : 0, (it.value / max) * 100)}%` }} />
          <span className={styles.barLabel}>{i % labelEvery === 0 ? it.label : ""}</span>
        </div>
      ))}
    </div>
  );
}

/** Вкладка «Статистика»: регистрации по дням, активность по часам и самые читаемые книги Библии. */
export default function AdminStats({ active }: { active: boolean }) {
  const t = useTranslations("admin.stats");
  const lang = useLocale();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const query = useQuery({
    queryKey: queryKeys.admin.stats(days),
    queryFn: () => fetchAdminStats(days),
    enabled: active,
    staleTime: 60_000,
    placeholderData: (prev: Stats | undefined) => prev,
  });
  const data = query.data;

  if (!data) return <p className={query.error ? styles.error : styles.meta}>{query.error ? t("failed") : t("loading")}</p>;

  const regTotal = data.registrations.reduce((s, r) => s + r.count, 0);
  const peak = data.hourly.reduce((a, b) => (b.messages > a.messages ? b : a), data.hourly[0]);
  const maxBook = Math.max(...data.books.map((b) => b.reads), 1);
  const dayLabel = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

  return (
    <div className={styles.procRoot}>
      <div className={styles.statTiles}>
        <div className={styles.statTile}>
          <span className={styles.statTileValue}>{data.totals.users}</span>
          <span className={styles.statTileLabel}>{t("totalUsers")}</span>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statTileValue}>{data.totals.new7d}</span>
          <span className={styles.statTileLabel}>{t("new7")}</span>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statTileValue}>{data.totals.new30d}</span>
          <span className={styles.statTileLabel}>{t("new30")}</span>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statTileValue}>{peak.messages > 0 ? `${String(peak.hour).padStart(2, "0")}:00` : "—"}</span>
          <span className={styles.statTileLabel}>{t("peakHour")}</span>
        </div>
      </div>

      <section className={styles.procSection}>
        <div className={styles.statHead}>
          <h2 className={styles.procHeading}>{t("registrations")}</h2>
          <div className={styles.pills} role="group" aria-label={t("period")}>
            {PERIODS.map((p) => (
              <button key={p} type="button" aria-pressed={days === p} className={`${styles.filterPill} ${days === p ? styles.filterPillActive : ""}`} onClick={() => setDays(p)}>
                {t("daysShort", { n: p })}
              </button>
            ))}
          </div>
        </div>
        <Bars
          label={t("registrations")}
          labelEvery={days === 7 ? 1 : days === 30 ? 5 : 15}
          items={data.registrations.map((r) => ({ key: r.day, value: r.count, tip: `${dayLabel(r.day)}: ${r.count}`, label: dayLabel(r.day) }))}
        />
        <p className={styles.metaSmall}>{t("registrationsSum", { count: regTotal, days })}</p>
      </section>

      <section className={styles.procSection}>
        <h2 className={styles.procHeading}>{t("hourly")}</h2>
        <Bars
          label={t("hourly")}
          labelEvery={3}
          items={data.hourly.map((h) => ({ key: String(h.hour), value: h.messages, tip: t("hourTip", { hour: String(h.hour).padStart(2, "0"), messages: h.messages, senders: h.senders }), label: String(h.hour).padStart(2, "0") }))}
        />
        <p className={styles.metaSmall}>{t("hourlyHint", { tz: data.tz })}</p>
      </section>

      <section className={styles.procSection}>
        <h2 className={styles.procHeading}>{t("books")}</h2>
        {data.books.length === 0 ? (
          <p className={styles.metaSmall}>{t("booksEmpty")}</p>
        ) : (
          <ol className={styles.topList}>
            {data.books.map((b) => (
              <li key={b.bookId} className={styles.topRow} style={{ ["--share" as string]: `${Math.round((b.reads / maxBook) * 100)}%` }}>
                <span className={styles.topLabel}>{bookDisplayName(b.bookId, lang) || b.bookId}</span>
                <span className={styles.topValue}>{t("readsValue", { count: b.reads })}</span>
              </li>
            ))}
          </ol>
        )}
        <p className={styles.metaSmall}>{t("booksHint", { days })}</p>
      </section>
    </div>
  );
}
