"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, qs, type AuditItem, type Paged } from "@/lib/queries/adminHubQueries";
import AdminTabBarSettings from "../AdminTabBarSettings";
import AdminPromoCards from "../AdminPromoCards";
import { Badge, Card, Pager, QueryState, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

const PAGE_SIZE = 15;

export default function SettingsSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const [page, setPage] = useState(1);
  const audit = useQuery({
    queryKey: ["admin-hub", "audit", "all", page],
    queryFn: () => hubFetch<Paged<AuditItem>>(`/admin/audit${qs({ page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  return (
    <>
      <div className={s.cols2}>
        <div className={s.grid}>
          <h2 className={s.cardTitle} style={{ fontSize: 14 }}>{t("sys.app")}</h2>
          <AdminTabBarSettings />
        </div>
        <div className={s.grid}>
          <h2 className={s.cardTitle} style={{ fontSize: 14 }}>{t("sys.promoCards")}</h2>
          <AdminPromoCards />
        </div>
      </div>
      <Card title={t("sys.audit")} flush>
        <p className={cx(s.muted, s.small)} style={{ margin: 0, padding: "8px 14px" }}>{t("sys.auditNote")}</p>
        <QueryState loading={audit.isLoading} error={audit.isError} empty={!!audit.data && audit.data.items.length === 0} onRetry={() => void audit.refetch()} rows={4} />
        {audit.data && audit.data.items.length > 0 ? (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th>{t("c.date")}</th><th>{t("sys.who")}</th><th>{t("sys.what")}</th><th>{t("sys.result")}</th></tr>
              </thead>
              <tbody>
                {audit.data.items.map((e) => (
                  <tr key={e.id}>
                    <td className={s.muted} title={new Date(e.createdAt).toLocaleString()}>{ago(e.createdAt, lang, "")}</td>
                    <td>{e.actorName}</td>
                    <td className={cx(s.mono, s.ellipsis)}>{e.method} {e.path}</td>
                    <td><Badge tone={e.status < 400 ? "ok" : "bad"}>{e.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {audit.data ? <Pager page={page} pageSize={PAGE_SIZE} total={audit.data.total} onPage={setPage} /> : null}
      </Card>
    </>
  );
}
