"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { fetchAdminBethlehem, setAdminBethlehem, type BethlehemAdminConfig } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import styles from "./admin.module.scss";

/** ISO -> значение для datetime-local (локальное время браузера). */
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

/** Сезонная вкладка «Вифлеем»: включение и даты начала/конца. Действует сразу, без релиза. */
export default function AdminBethlehemSettings() {
  const t = useTranslations("admin.bethlehem");
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: queryKeys.admin.bethlehem(), queryFn: fetchAdminBethlehem });
  const [cfg, setCfg] = useState<BethlehemAdminConfig>({ enabled: false, startsAt: null, endsAt: null });
  useEffect(() => {
    if (state.data) setCfg(state.data);
  }, [state.data]);
  const save = useMutation({
    mutationFn: (c: BethlehemAdminConfig) => setAdminBethlehem(c),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.bethlehem(), res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.tabBar() });
    },
  });
  const busy = state.isLoading || save.isPending;
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>
      <div className={styles.row}>
        <span>{t("enabled")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={cfg.enabled}
          className={`${styles.filterPill} ${cfg.enabled ? styles.filterPillActive : ""}`}
          disabled={busy}
          onClick={() => {
            const next = { ...cfg, enabled: !cfg.enabled };
            setCfg(next);
            save.mutate(next);
          }}
        >
          {cfg.enabled ? t("on") : t("off")}
        </button>
      </div>
      <div className={styles.row}>
        <span>{t("startsAt")}</span>
        <input type="datetime-local" value={toLocal(cfg.startsAt)} disabled={busy} onChange={(e) => setCfg({ ...cfg, startsAt: fromLocal(e.target.value) })} />
      </div>
      <div className={styles.row}>
        <span>{t("endsAt")}</span>
        <input type="datetime-local" value={toLocal(cfg.endsAt)} disabled={busy} onChange={(e) => setCfg({ ...cfg, endsAt: fromLocal(e.target.value) })} />
      </div>
      <div className={styles.row}>
        <button type="button" className={styles.filterPill} disabled={busy} onClick={() => save.mutate(cfg)}>
          {t("save")}
        </button>
      </div>
      {save.isError ? <p className={styles.error}>{t("error")}</p> : null}
    </section>
  );
}
