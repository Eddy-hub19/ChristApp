"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, qs, type MessengerStats, type Paged, type PublicMessage } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { AreaChart, BarList, Card, Confirm, DataTable, Pager, Person, QueryState, Stat, ago, cx, fmt, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

function PublicChat() {
  const t = useTranslations("adminHub.community");
  const lang = useLocale();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<PublicMessage | null>(null);
  const [reason, setReason] = useState("");
  const term = useDebounced(search.trim(), 400);
  const q = useQuery({ queryKey: ["admin-hub", "public-chat", term, page], queryFn: () => hubFetch<Paged<PublicMessage>>(`/admin/chat/public${qs({ q: term, page })}`) });
  const remove = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/chat/public/${id}`, { method: "DELETE", reason: reason.trim() }),
    onSettled: () => {
      setRemoving(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["admin-hub", "public-chat"] });
    },
  });
  return (
    <Card title={t("publicChat")} flush actions={<input className={s.input} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("search")} aria-label={t("search")} />}>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />
      {q.data && q.data.items.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noMessages")}</p> : null}
      {q.data && q.data.items.length > 0 ? (
        <>
          <DataTable>
            <thead>
              <tr>
                <th>{t("author")}</th>
                <th>{t("message")}</th>
                <th>{t("when")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((m) => (
                <tr key={m.id}>
                  <td><Person id={m.sender.id} name={m.sender.nickname || m.sender.username} handle={m.sender.username} avatarUrl={m.sender.avatarUrl} /></td>
                  <td style={{ overflowWrap: "anywhere" }}>{m.content || <span className={s.muted}>[{m.type}]</span>}</td>
                  <td>{ago(m.createdAt, lang, "")}</td>
                  <td><button type="button" className={cx(s.btn, s.btnDanger, s.btnSm)} onClick={() => setRemoving(m)}>{t("delete")}</button></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <Pager page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />
        </>
      ) : null}
      <Confirm
        open={removing !== null}
        danger
        busy={remove.isPending}
        confirmLabel={t("delete")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing.id)}
        text={
          <>
            {t("confirmDelete", { text: removing?.content?.slice(0, 120) ?? "" })}
            <input className={s.input} style={{ width: "100%", marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t("reasonOptional")} aria-label={t("reasonOptional")} />
          </>
        }
      />
    </Card>
  );
}

/** Мессенджер: агрегаты по чатам и модерация общего чата. */
export default function MessengerSection() {
  const t = useTranslations("adminHub.community");
  const { can } = useAdminAccess();
  const q = useQuery({ queryKey: ["admin-hub", "messenger"], queryFn: () => hubFetch<MessengerStats>("/admin/messenger"), staleTime: 60_000 });
  const d = q.data;
  return (
    <>
      {d ? (
        <>
          <div className={s.statGrid}>
            <Stat label={t("direct")} value={d.rooms.direct} />
            <Stat label={t("groups")} value={d.rooms.groups} />
            <Stat label={t("messages")} value={fmt(d.messages)} />
            <Stat label={t("senders")} value={d.senders.d7} sub={t("senders30", { count: d.senders.d30 })} />
            <Stat label={t("files")} value={fmt(d.files.count)} />
            <Stat label={t("storage")} value={`${(d.files.bytes / 1024 / 1024).toFixed(1)} MB`} sub={t("sized", { count: d.files.sized })} />
            <Stat label={t("openReports")} value={d.openReports} />
          </div>
          <div className={s.cols2}>
            <Card title={t("perDay")}>{d.perDay.length ? <AreaChart data={d.perDay.map((x) => ({ label: x.day, value: x.count }))} /> : <p className={cx(s.muted, s.small)}>{t("noMessages")}</p>}</Card>
            <Card title={t("byType")}>{d.byType30d.length ? <BarList rows={d.byType30d.map((x) => ({ label: x.type, value: x.count }))} /> : <p className={cx(s.muted, s.small)}>{t("noMessages")}</p>}</Card>
          </div>
          <p className={cx(s.muted, s.small)}>{t("privacy")}</p>
        </>
      ) : (
        <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />
      )}
      {can("chat.moderate") ? <PublicChat /> : null}
    </>
  );
}
