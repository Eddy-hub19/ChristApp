"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, qs, type AdminReport, type Paged } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Confirm, DataTable, Pager, Person, QueryState, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

/** Жалобы на сообщения общего чата. */
export default function ReportsSection() {
  const t = useTranslations("adminHub.community");
  const lang = useLocale();
  const qc = useQueryClient();
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<AdminReport | null>(null);
  const q = useQuery({ queryKey: ["admin-hub", "reports", status, page], queryFn: () => hubFetch<Paged<AdminReport>>(`/admin/reports${qs({ status, page })}`), refetchInterval: 60_000 });
  const resolve = useMutation({
    mutationFn: (p: { id: string; action: "dismiss" | "delete" }) => hubFetch(`/admin/reports/${p.id}/resolve`, { method: "POST", body: { action: p.action } }),
    onSettled: () => {
      setRemoving(null);
      void qc.invalidateQueries({ queryKey: ["admin-hub", "reports"] });
    },
  });
  return (
    <Card
      title={t("reports")}
      flush
      actions={
        <select className={s.input} value={status} onChange={(e) => { setStatus(e.target.value as "open" | "resolved"); setPage(1); }} aria-label={t("status")}>
          <option value="open">{t("open")}</option>
          <option value="resolved">{t("resolved")}</option>
        </select>
      }
    >
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} />
      {q.data && q.data.items.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noReports")}</p> : null}
      {q.data && q.data.items.length > 0 ? (
        <>
          <DataTable>
            <thead>
              <tr>
                <th>{t("author")}</th>
                <th>{t("message")}</th>
                <th>{t("reportedBy")}</th>
                <th>{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((r) => (
                <tr key={r.id}>
                  <td>{r.author ? <Person id={r.author.id} name={r.author.nickname || r.author.username} handle={r.author.username} avatarUrl={r.author.avatarUrl} /> : "—"}</td>
                  <td style={{ overflowWrap: "anywhere" }}>{r.content}</td>
                  <td>
                    {r.reporter ?? "—"}
                    <div className={cx(s.muted, s.small)}>{ago(r.createdAt, lang, "")}</div>
                  </td>
                  <td>
                    {r.status === "open" ? (
                      <div className={s.row}>
                        <button type="button" className={cx(s.btn, s.btnDanger, s.btnSm)} onClick={() => setRemoving(r)}>{t("delete")}</button>
                        <button type="button" className={cx(s.btn, s.btnSm)} disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, action: "dismiss" })}>{t("dismiss")}</button>
                      </div>
                    ) : (
                      <Badge tone={r.status === "deleted" ? "bad" : undefined}>{t(r.status === "deleted" ? "deleted" : "dismissed")}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <Pager page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />
        </>
      ) : null}
      <Confirm open={removing !== null} danger busy={resolve.isPending} confirmLabel={t("delete")} text={t("confirmDelete", { text: removing?.content.slice(0, 120) ?? "" })} onCancel={() => setRemoving(null)} onConfirm={() => removing && resolve.mutate({ id: removing.id, action: "delete" })} />
    </Card>
  );
}
