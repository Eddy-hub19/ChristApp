"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { Badge, Card, QueryState, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

const FEATURES = ["look", "snowfall", "festive", "tree", "valley", "rides", "snowmen", "decor", "fair", "aurora", "sleigh"] as const;
type Feature = (typeof FEATURES)[number];
type Settings = { enabled: boolean; startsAt: string | null; endsAt: string | null; features: Record<Feature, boolean> };
type View = { settings: Settings; active: boolean; flags: number };

/** ISO ↔ значение поля datetime-local (время администратора). */
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

/** Сезоны Sheep Kingdom: общий выключатель, расписание и отдельные возможности. Действует без деплоя. */
export default function KingdomSeasonsSection() {
  const t = useTranslations("adminHub.seasons");
  const qc = useQueryClient();
  const canManage = useAdminAccess().can("games.manage");
  const q = useQuery({ queryKey: ["admin-hub", "kingdom-season"], queryFn: () => hubFetch<View>("/admin/kingdom-season"), staleTime: 5_000 });
  const [draft, setDraft] = useState<Settings | null>(null);
  const save = useMutation({
    mutationFn: (body: Settings) => hubFetch<View>("/admin/kingdom-season", { method: "PUT", body }),
    onSuccess: (view) => {
      qc.setQueryData(["admin-hub", "kingdom-season"], view);
      setDraft(null);
    },
  });
  const view = q.data;
  const form = draft ?? view?.settings;
  const change = (part: Partial<Settings>) => form && setDraft({ ...form, ...part });
  const live = view ? FEATURES.filter((_, i) => view.flags & (1 << i)) : [];

  return (
    <Card title={t("title")}>
      <QueryState loading={q.isLoading} error={q.isError || save.isError} onRetry={() => void q.refetch()} />
      {view && form ? (
        <div style={{ display: "grid", gap: 12 }}>
          <div className={s.row}>
            <Badge tone={view.active ? "ok" : "warn"}>{t(view.active ? "active" : "inactive")}</Badge>
            <button type="button" className={s.btnDanger} disabled={!canManage || !view.settings.enabled || save.isPending} onClick={() => window.confirm(t("confirmOff")) && save.mutate({ ...view.settings, enabled: false })}>
              {t("off")}
            </button>
            {!view.settings.enabled ? (
              <button type="button" className={s.btn} disabled={!canManage || save.isPending} onClick={() => save.mutate({ ...form, enabled: true })}>
                {t("enable")}
              </button>
            ) : null}
          </div>
          <label className={s.row}>
            <input type="checkbox" checked={form.enabled} disabled={!canManage} onChange={(e) => change({ enabled: e.target.checked })} />
            <span>{t("enabled")}</span>
          </label>
          {(["startsAt", "endsAt"] as const).map((key) => (
            <label key={key} className={s.row}>
              <span>{t(key)}</span>
              <input type="datetime-local" value={toLocal(form[key])} disabled={!canManage} onChange={(e) => change({ [key]: toIso(e.target.value) })} />
            </label>
          ))}
          {FEATURES.map((f) => (
            <label key={f} className={s.row}>
              <input type="checkbox" checked={form.features[f]} disabled={!canManage} onChange={(e) => change({ features: { ...form.features, [f]: e.target.checked } })} />
              <span>{t(`feature.${f}`)}</span>
            </label>
          ))}
          <div className={s.row}>
            <button type="button" className={cx(s.btn)} disabled={!canManage || !draft || save.isPending} onClick={() => draft && save.mutate(draft)}>
              {t("save")}
            </button>
            {save.isSuccess && !draft ? <span className={s.muted}>{t("saved")}</span> : null}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <b>{t("preview")}</b>
            <div className={s.row}>
              {live.length ? live.map((f) => <Badge key={f} tone="ok">{t(`feature.${f}`)}</Badge>) : <span className={s.muted}>{t("nothing")}</span>}
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
