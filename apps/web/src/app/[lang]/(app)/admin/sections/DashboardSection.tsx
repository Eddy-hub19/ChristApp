"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Castle, Search, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { adminOverviewBadgeQueryOptions } from "@/lib/queries/adminQueries";
import { hubFetch, qs, type AnalyticsData, type DashboardData } from "@/lib/queries/adminHubQueries";
import { AreaChart, Badge, Card, QueryState, Stat, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { useAdminAccess } from "@/lib/queries/adminAccess";

export const dashboardQuery = { queryKey: ["admin-hub", "dashboard"], queryFn: () => hubFetch<DashboardData>("/admin/dashboard"), staleTime: 30_000, refetchInterval: 60_000 };
export const analyticsQuery = (p: Record<string, string | number | undefined>) => ({
  queryKey: ["admin-hub", "analytics", p],
  queryFn: () => hubFetch<AnalyticsData>(`/admin/analytics${qs(p)}`),
  staleTime: 60_000,
});

/** «Обзор»: счётчики, два графика за 30 дней, общий статус сервисов, последние действия админов. */
export default function DashboardSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const { can } = useAdminAccess();
  const dash = useQuery(dashboardQuery);
  const an = useQuery({ ...analyticsQuery({ days: 30 }), enabled: can("analytics.view") });
  const health = useQuery({ ...adminOverviewBadgeQueryOptions(), enabled: can("system.view") }).data;
  const d = dash.data;
  const loading = dash.isLoading;
  const quick = ([
    { href: "/admin?tab=users", icon: Search, label: t("dash.qUsers"), permission: "users.view" as const },
    { href: "/admin?tab=notifications", icon: Bell, label: t("dash.qNotify"), permission: "notifications.view" as const },
    { href: "/admin?tab=promo", icon: Ticket, label: t("dash.qPromo"), permission: "promo.view" as const },
    { href: "/admin?tab=kingdoms", icon: Castle, label: t("dash.qKingdoms"), permission: "games.view" as const },
  ]).filter((x) => can(x.permission));

  return (
    <>
      <div className={s.row}>
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 650, letterSpacing: "-0.02em" }}>{t("dash.title")}</h1>
        <span className={cx(s.muted, s.small)}>{d ? t("dash.updated", { time: ago(d.generatedAt, lang, t("c.now")) }) : null}</span>
        <span className={s.grow} />
        {quick.map(({ href, icon: Icon, label }) => (
          <Link key={href} href={href} className={s.btn}>
            <Icon size={14} aria-hidden /> {label}
          </Link>
        ))}
      </div>

      {dash.isError ? <QueryState error onRetry={() => void dash.refetch()} /> : null}

      <div className={s.statGrid}>
        <Stat label={t("dash.users")} value={d?.users} loading={loading} sub={d ? `${t("dash.vip")}: ${d.vip}` : undefined} />
        <Stat label={t("dash.online")} value={d?.online} loading={loading} dot />
        <Stat label={t("dash.new24")} value={d?.new24h} loading={loading} />
        <Stat label={t("dash.new7")} value={d?.new7d} loading={loading} />
        <Stat label={t("dash.dau")} value={d?.dau} loading={loading} />
        <Stat label={t("dash.wau")} value={d?.wau} loading={loading} />
        <Stat label={t("dash.mau")} value={d?.mau} loading={loading} />
        <Stat label={t("dash.messages")} value={d?.messages} loading={loading} />
        <Stat label={t("dash.kingdoms")} value={d?.kingdoms} loading={loading} />
        <Stat label={t("dash.kingdomsLive")} value={d?.kingdomsActive} loading={loading} />
        <Stat label={t("dash.watchRooms")} value={d?.watchRooms} loading={loading} />
        <Stat label={t("dash.promoUses")} value={d?.promoUses} loading={loading} />
        <Stat label={t("dash.pushDevices")} value={d?.pushSubscriptions} loading={loading} />
        <Stat label={t("dash.announcements")} value={d?.announcements} loading={loading} />
      </div>

      {can("analytics.view") ? (
      <div className={s.cols2}>
        <Card title={t("dash.regChart")}>
          {an.data ? <AreaChart data={an.data.series.map((x) => ({ label: x.day, value: x.registrations }))} /> : <QueryState loading={an.isLoading} error={an.isError} rows={3} />}
        </Card>
        <Card title={t("dash.msgChart")}>
          {an.data ? <AreaChart color="var(--a-ok)" data={an.data.series.map((x) => ({ label: x.day, value: x.messages }))} /> : <QueryState loading={an.isLoading} error={an.isError} rows={3} />}
        </Card>
      </div>
      ) : null}

      <div className={s.cols2}>
        {can("system.view") ? (
        <Card title={t("dash.services")} actions={<Link href="/admin?tab=health" className={cx(s.btn, s.btnSm)}>{t("nav.health")}</Link>}>
          {health ? (
            <Badge tone={health === "ok" ? "ok" : health === "warn" ? "warn" : "bad"}>{t(`health.status.${health}`)}</Badge>
          ) : (
            <span className={s.skeleton} style={{ width: 120, display: "block" }} />
          )}
        </Card>
        ) : null}
        {can("audit.view") ? (
        <Card title={t("dash.recent")} flush>
          {d && d.recentAudit.length === 0 ? <div className={s.state}>{t("dash.noEvents")}</div> : null}
          {d ? (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {d.recentAudit.map((e) => (
                <li key={e.id} className={s.cardBody} style={{ display: "flex", gap: 8, alignItems: "center", borderBottom: "1px solid var(--a-line)" }}>
                  <Badge tone={e.status < 400 ? "ok" : "bad"}>{e.status}</Badge>
                  <span className={cx(s.mono, s.ellipsis, s.grow)}>{e.method} {e.path.replace("/admin/", "")}</span>
                  <span className={cx(s.muted, s.small)}>{e.actorName} · {ago(e.createdAt, lang, t("c.never"))}</span>
                </li>
              ))}
            </ul>
          ) : (
            <QueryState loading={loading} rows={3} />
          )}
        </Card>
        ) : null}
      </div>
    </>
  );
}
