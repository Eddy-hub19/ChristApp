"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, qs, type AdminPremium } from "@/lib/queries/adminHubQueries";
import { Badge, Card, DataTable, Pager, Person, QueryState, Stat, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

export default function PremiumSection() {
  const t = useTranslations("adminHub.economyHub");
  const lang = useLocale();
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["admin-hub", "premium", page], queryFn: () => hubFetch<AdminPremium>(`/admin/premium${qs({ page })}`) });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("premiumUsers")} value={d.total} />
      </div>
      <p className={cx(s.muted, s.small)}>{t("premiumNote")}</p>
      <div className={s.cols2}>
        <Card title={t("premiumList")} flush>
          {d.items.length ? (
            <>
              <DataTable>
                <tbody>
                  {d.items.map((u) => (
                    <tr key={u.id}>
                      <td><Person id={u.id} name={u.nickname || u.username} handle={u.username} avatarUrl={u.avatarUrl} /></td>
                      <td className={s.muted}>{ago(u.lastSeenAt, lang, "—")}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <Pager page={d.page} pageSize={d.pageSize} total={d.total} onPage={setPage} />
            </>
          ) : (
            <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("nobody")}</p>
          )}
        </Card>
        <Card title={t("history")} flush>
          {d.history.length ? (
            <DataTable>
              <tbody>
                {d.history.map((h) => (
                  <tr key={h.id}>
                    <td>{ago(h.createdAt, lang, "")}</td>
                    <td><Badge tone={h.granted ? "ok" : "bad"}>{h.granted ? t("granted") : t("revoked")}</Badge> {h.target}</td>
                    <td className={s.muted} style={{ overflowWrap: "anywhere" }}>{h.actor}{h.reason ? ` · ${h.reason}` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          ) : (
            <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noHistory")}</p>
          )}
        </Card>
      </div>
    </>
  );
}
