"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Badge, cx } from "./hub/ui";
import s from "./hub/hub.module.scss";

type Settings = { enabled: boolean; from: string | null; to: string | null; available?: boolean };
const KEY = ["admin-hub", "frost-valley"];

/** ISO из базы <-> значение поля datetime-local (время устройства админа). */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

/** «Рождественская история»: вкл/выкл и период доступности без деплоя. */
export default function AdminFrostValley() {
  const t = useTranslations("admin.flockMap.valley");
  const qc = useQueryClient();
  const canManage = useAdminAccess().can("games.manage");
  const q = useQuery({ queryKey: KEY, queryFn: () => hubFetch<Settings>("/admin/flock/frost-valley"), staleTime: 10_000, enabled: canManage });
  const [draft, setDraft] = useState<Settings | null>(null);
  const save = useMutation({
    mutationFn: (body: Settings) => hubFetch<Settings>("/admin/flock/frost-valley", { method: "PUT", body }),
    onSuccess: (next) => {
      qc.setQueryData(KEY, next);
      setDraft(null);
    },
  });
  const v = draft ?? q.data;
  if (!canManage || !v) return null;
  const invalid = Boolean(v.from && v.to && v.from >= v.to);

  return (
    <div className={s.row} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
      <span className={s.statLabel}>{t("title")}</span>
      <div className={s.row}>
        <label>
          <input type="checkbox" checked={v.enabled} onChange={(e) => setDraft({ ...v, enabled: e.target.checked })} /> {t("enabled")}
        </label>
        {q.data ? <Badge tone={q.data.available ? "ok" : "bad"}>{t(q.data.available ? "on" : "off")}</Badge> : null}
      </div>
      <div className={s.row}>
        <label>
          {t("from")} <input type="datetime-local" value={toLocal(v.from)} onChange={(e) => setDraft({ ...v, from: toIso(e.target.value) })} />
        </label>
        <label>
          {t("to")} <input type="datetime-local" value={toLocal(v.to)} onChange={(e) => setDraft({ ...v, to: toIso(e.target.value) })} />
        </label>
      </div>
      <div className={s.row}>
        <button type="button" className={cx(s.btn, s.btnSm)} disabled={!v.from && !v.to} onClick={() => setDraft({ ...v, from: null, to: null })}>
          {t("yearRound")}
        </button>
        <button type="button" className={cx(s.btnPrimary, s.btnSm)} disabled={!draft || invalid || save.isPending} onClick={() => draft && save.mutate({ enabled: draft.enabled, from: draft.from, to: draft.to })}>
          {t("save")}
        </button>
      </div>
      <span className={cx(s.muted, s.small)}>{t(invalid ? "invalid" : "note")}</span>
    </div>
  );
}
