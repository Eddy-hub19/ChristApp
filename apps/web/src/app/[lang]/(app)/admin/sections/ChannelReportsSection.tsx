import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Card, Confirm, DataTable, QueryState, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

type ChannelReport = {
  id: string;
  postId: string;
  reason: string;
  postText: string;
  channel: { username: string; title: string };
  reporter: { username: string } | null;
};

/** Жалобы на каналы и публикации: отклонить или удалить то, на что жаловались. */
export default function ChannelReportsSection() {
  const t = useTranslations("adminHub.community");
  const qc = useQueryClient();
  const [removing, setRemoving] = useState<ChannelReport | null>(null);
  const q = useQuery({ queryKey: ["admin-hub", "channel-reports"], queryFn: () => hubFetch<ChannelReport[]>("/admin/channel-reports"), refetchInterval: 60_000 });
  const resolve = useMutation({
    mutationFn: (p: { id: string; action: "dismiss" | "delete" }) => hubFetch(`/admin/channel-reports/${p.id}/resolve`, { method: "POST", body: { action: p.action } }),
    onSettled: () => {
      setRemoving(null);
      void qc.invalidateQueries({ queryKey: ["admin-hub", "channel-reports"] });
    },
  });

  return (
    <Card title={t("channelReports")} flush>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} />
      {q.data && q.data.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noReports")}</p> : null}
      {q.data && q.data.length > 0 ? (
        <DataTable>
          <thead>
            <tr>
              <th>{t("channel")}</th>
              <th>{t("target")}</th>
              <th>{t("reason")}</th>
              <th>{t("status")}</th>
            </tr>
          </thead>
          <tbody>
            {q.data.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/channels/${r.channel.username}${r.postId ? `?post=${r.postId}` : ""}`}>{r.channel.title}</Link>
                </td>
                <td style={{ overflowWrap: "anywhere" }}>{r.postId ? r.postText || "📎" : `@${r.channel.username}`}</td>
                <td style={{ overflowWrap: "anywhere" }}>
                  {r.reason || "—"}
                  <div className={cx(s.muted, s.small)}>{r.reporter?.username}</div>
                </td>
                <td>
                  <div className={s.row}>
                    <button type="button" className={cx(s.btn, s.btnDanger, s.btnSm)} onClick={() => setRemoving(r)}>{t("delete")}</button>
                    <button type="button" className={cx(s.btn, s.btnSm)} disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, action: "dismiss" })}>{t("dismiss")}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}
      <Confirm open={removing !== null} danger busy={resolve.isPending} confirmLabel={t("delete")} text={t("confirmChannelDelete")} onCancel={() => setRemoving(null)} onConfirm={() => removing && resolve.mutate({ id: removing.id, action: "delete" })} />
    </Card>
  );
}
