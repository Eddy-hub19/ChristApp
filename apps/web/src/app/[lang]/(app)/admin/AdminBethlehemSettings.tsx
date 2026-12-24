"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { adminBethlehemGiftAction, fetchAdminBethlehem, fetchAdminBethlehemGifts, setAdminBethlehem, type BethlehemAdminConfig } from "@/lib/queries/adminQueries";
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
  const gifts = useQuery({ queryKey: queryKeys.admin.bethlehemGifts(), queryFn: fetchAdminBethlehemGifts });
  const act = useMutation({
    mutationFn: (v: { id: number; action: "hide" | "show" | "clear-note" | "delete" }) => adminBethlehemGiftAction(v.id, v.action),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.admin.bethlehemGifts() }),
  });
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
      <h3 className={styles.sectionTitle}>{t("giftsTitle", { gifts: gifts.data?.stats.gifts ?? 0, users: gifts.data?.stats.users ?? 0 })}</h3>
      {gifts.data && gifts.data.gifts.length === 0 ? <p className={styles.meta}>{t("empty")}</p> : null}
      {(gifts.data?.gifts ?? []).slice(0, 100).map((g) => (
        <div key={g.id} className={styles.row} style={{ flexWrap: "wrap", gap: 6 }}>
          <span style={{ opacity: g.hidden ? 0.5 : 1 }}>
            #{g.id} · {g.name} · {g.kind}
            {g.note ? ` · «${g.note}»` : ""}
          </span>
          <span style={{ display: "inline-flex", gap: 6 }}>
            <button type="button" className={styles.filterPill} disabled={act.isPending} onClick={() => act.mutate({ id: g.id, action: g.hidden ? "show" : "hide" })}>
              {g.hidden ? t("show") : t("hide")}
            </button>
            {g.note ? (
              <button type="button" className={styles.filterPill} disabled={act.isPending} onClick={() => act.mutate({ id: g.id, action: "clear-note" })}>
                {t("clearNote")}
              </button>
            ) : null}
            <button type="button" className={styles.filterPill} disabled={act.isPending} onClick={() => window.confirm(t("confirmDelete")) && act.mutate({ id: g.id, action: "delete" })}>
              {t("remove")}
            </button>
          </span>
        </div>
      ))}
    </section>
  );
}
