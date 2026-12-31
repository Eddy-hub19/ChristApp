"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Badge, Card, QueryState, cx, shortDate } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Overview = {
  testers: { id: string; username: string; nickname: string | null }[];
  rooms: { code: string; name: string; mode: string; chapter: number; updatedAt: string; owner: string | null; guest: string | null; online: number }[];
  results: { id: string; username: string; chapter: number; event: string; ok: boolean; note: string; createdAt: string }[];
};

/** Режим тестировщика Sheep Kingdom: кто имеет доступ, тестовые королевства и результаты проверок. */
export default function KingdomTestersCard() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hub", "kingdom-testers"], queryFn: () => hubFetch<Overview>("/admin/kingdom-testers"), staleTime: 10_000 });
  const done = () => void qc.invalidateQueries({ queryKey: ["admin-hub", "kingdom-testers"] });
  const remove = useMutation({ mutationFn: (code: string) => hubFetch(`/admin/kingdom-testers/rooms/${code}`, { method: "DELETE" }), onSuccess: done });
  const revoke = useMutation({ mutationFn: (id: string) => hubFetch(`/admin/kingdom-testers/members/${id}`, { method: "POST", body: { tester: false } }), onSuccess: done });
  const removeResult = useMutation({ mutationFn: (id: string | null) => hubFetch(`/admin/kingdom-testers/results${id ? `/${id}` : ""}`, { method: "DELETE" }), onSettled: done });
  const d = q.data;

  return (
    <Card title={t("testers.title")}>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} />
      {d ? (
        <div style={{ display: "grid", gap: 12 }}>
          <div className={s.row}>
            {d.testers.length === 0 ? <span className={s.muted}>{t("testers.none")}</span> : null}
            {d.testers.map((u) => (
              <button key={u.id} type="button" className={cx(s.btn, s.btnSm)} disabled={revoke.isPending} onClick={() => revoke.mutate(u.id)} title={t("testers.revoke")}>
                {u.username} ×
              </button>
            ))}
          </div>
          {d.rooms.length ? (
            <div style={{ display: "grid", gap: 6 }}>
              <b>{t("testers.rooms")}</b>
              {d.rooms.map((r) => (
                <div key={r.code} className={s.row}>
                  <span className={s.mono}>{r.code}</span>
                  <span>{r.owner}{r.guest ? ` + ${r.guest}` : ""} · {t("king.chapter", { n: r.chapter })}{r.name ? ` · ${r.name}` : ""}</span>
                  {r.online ? <Badge tone="ok">{t("testers.active", { n: r.online })}</Badge> : null}
                  <span className={s.muted}>{shortDate(r.updatedAt, lang)}</span>
                  <button type="button" className={cx(s.btnDanger, s.btnSm)} disabled={remove.isPending} onClick={() => window.confirm(t("testers.confirmDelete")) && remove.mutate(r.code)} aria-label={t("testers.delete")}>
                    <Trash2 size={13} aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {d.results.length ? (
            <div style={{ display: "grid", gap: 6 }}>
              <div className={s.row}>
                <b>{t("testers.results")}</b>
                <button type="button" className={cx(s.btnDanger, s.btnSm)} disabled={removeResult.isPending} onClick={() => window.confirm(t("testers.confirmClearResults")) && removeResult.mutate(null)}>
                  {t("testers.clearResults")}
                </button>
              </div>
              {d.results.map((r) => (
                <div key={r.id} className={s.row}>
                  <Badge tone={r.ok ? "ok" : "bad"}>{t(r.ok ? "testers.pass" : "testers.fail")}</Badge>
                  <span>{r.username} · {t("king.chapter", { n: r.chapter })}{r.event ? ` · ${r.event}` : ""}</span>
                  {r.note ? <span>{r.note}</span> : null}
                  <span className={s.muted}>{shortDate(r.createdAt, lang)}</span>
                  <button type="button" className={cx(s.btnDanger, s.btnSm)} disabled={removeResult.isPending} onClick={() => removeResult.mutate(r.id)} aria-label={t("testers.delete")} title={t("testers.delete")}>
                    <Trash2 size={13} aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
