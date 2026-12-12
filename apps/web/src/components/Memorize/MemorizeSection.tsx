"use client";

import { lazy, Suspense, useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import styles from "./Memorize.module.scss";
import Mascot from "@/components/Onboarding/Mascot";
import {
  fetchMemorizeOverview,
  fetchMemorizeQueue,
  memorizeQueryKey,
  removeMemorizeVerse,
  type MemorizeItem,
  type MemorizeTask,
} from "@/lib/memorize/api";
import { refLabel } from "./refLabel";

const MemorizeSession = lazy(() => import("./MemorizeSession"));

const TASKS: MemorizeTask[] = ["read", "cloze", "firstLetters", "order", "write", "guessRef"];

/** Раздел «Заучивание»: список стихов со статусами, «Повторить сегодня», простая статистика. Грузится лениво, вне основного чанка Библии. */
export default function MemorizeSection() {
  const t = useTranslations("memorize");
  const lang = useLocale();
  const qc = useQueryClient();
  const overview = useQuery({ queryKey: memorizeQueryKey(), queryFn: fetchMemorizeOverview, staleTime: 30_000 });
  const [session, setSession] = useState<{ items: MemorizeItem[] } | null>(null);
  const [manualTask, setManualTask] = useState<MemorizeTask | null>(null);

  const remove = useMutation({
    mutationFn: removeMemorizeVerse,
    onSettled: () => void qc.invalidateQueries({ queryKey: memorizeQueryKey() }),
  });

  const startToday = useCallback(async () => {
    const items = await fetchMemorizeQueue().catch(() => []);
    if (items.length > 0) setSession({ items });
  }, []);

  const onProgress = useCallback(() => void qc.invalidateQueries({ queryKey: memorizeQueryKey() }), [qc]);

  if (overview.isLoading) return <p className={styles.hint}>…</p>;
  if (overview.isError || !overview.data) {
    return (
      <div className={styles.empty}>
        <p className={styles.hint}>{t("loadError")}</p>
        <button type="button" className={styles.secondary} onClick={() => void overview.refetch()}>
          {t("retry")}
        </button>
      </div>
    );
  }
  const { items, config, dueCount, stats } = overview.data;

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <Mascot mood="wink" size={128} />
        <h3 className={styles.emptyTitle}>{t("emptyTitle")}</h3>
        <p className={styles.hint}>{t("emptyText", { max: config.maxRangeVerses })}</p>
      </div>
    );
  }

  return (
    <div className={styles.section}>
      <div className={styles.statsRow}>
        <div className={styles.stat}>
          <b>{stats.streak}</b>
          <span>{t("statsStreak")}</span>
        </div>
        <div className={styles.stat}>
          <b>{stats.learnedVerses}</b>
          <span>{t("statsLearned")}</span>
        </div>
        <div className={styles.stat}>
          <b>
            {stats.active}/{config.maxActive}
          </b>
          <span>{t("statsActive")}</span>
        </div>
      </div>

      <div className={styles.dueCard}>
        <p className={styles.dueText} aria-live="polite">
          {dueCount > 0 ? t("due", { count: dueCount }) : t("dueNone")}
        </p>
        <button type="button" className={styles.primary} disabled={dueCount === 0} onClick={() => void startToday()}>
          {dueCount > 0 ? t("repeatCount", { count: dueCount }) : t("repeatToday")}
        </button>
      </div>

      <label className={styles.taskPicker}>
        <span>{t("chooseTask")}</span>
        <select value={manualTask ?? ""} onChange={(e) => setManualTask((e.target.value || null) as MemorizeTask | null)}>
          <option value="">{t("taskAuto")}</option>
          {TASKS.map((k) => (
            <option key={k} value={k}>
              {t(`tasks.${k}`)}
            </option>
          ))}
        </select>
      </label>

      <ul className={styles.list}>
        {items.map((it) => (
          <li key={it.id} className={styles.row}>
            <div className={styles.rowMain}>
              <span className={styles.rowRef}>
                {refLabel(it, lang)} <span className={styles.rowTranslation}>{it.translation}</span>
              </span>
              <span className={styles.rowMeta}>
                <span className={`${styles.badge} ${styles[`badge_${it.status}`]}`}>
                  {t(it.status === "new" ? "statusNew" : it.status === "learning" ? "statusLearning" : "statusLearned")}
                </span>
                <span>{t("stepOf", { level: it.level, max: config.intervalsDays.length })}</span>
              </span>
            </div>
            <button type="button" className={styles.rowAction} onClick={() => setSession({ items: [it] })}>
              {t("practice")}
            </button>
            <button type="button" className={styles.rowRemove} aria-label={t("remove")} title={t("remove")} onClick={() => remove.mutate(it.id)}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.limitInfo}>{t("limitInfo", { count: stats.active, max: config.maxActive })}</p>

      {session ? (
        <Suspense fallback={null}>
          <MemorizeSession items={session.items} config={config} manualTask={manualTask} onClose={() => setSession(null)} onProgress={onProgress} />
        </Suspense>
      ) : null}
    </div>
  );
}
