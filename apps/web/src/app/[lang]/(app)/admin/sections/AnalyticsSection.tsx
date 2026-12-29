"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";
import { hubFetch, qs, type AnalyticsData } from "@/lib/queries/adminHubQueries";
import { AreaChart, Card, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { usePeriod } from "../hub/period";
import SectionsCard from "./SectionsCard";

export default function AnalyticsSection() {
  const t = useTranslations("adminHub");
  const { params, picker } = usePeriod();
  const q = useQuery({
    queryKey: ["admin-hub", "analytics", params],
    queryFn: () => hubFetch<AnalyticsData>(`/admin/analytics${qs(params)}`),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const d = q.data;
  const sum = (k: "registrations" | "messages" | "kingdoms" | "watchRooms") => d?.series.reduce((a, x) => a + x[k], 0);
  const series = (k: "registrations" | "messages" | "senders" | "kingdoms" | "watchRooms") => d?.series.map((x) => ({ label: x.day, value: x[k] })) ?? [];
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? undefined : `${v}%`);

  return (
    <>
      {picker}

      {q.isError ? <QueryState error onRetry={() => void q.refetch()} /> : null}

      <div className={s.statGrid}>
        <Stat label={t("an.dau")} value={d?.current.dau} loading={q.isLoading} />
        <Stat label={t("an.wau")} value={d?.current.wau} loading={q.isLoading} />
        <Stat label={t("an.mau")} value={d?.current.mau} loading={q.isLoading} />
        <Stat label={t("an.registrations")} value={sum("registrations")} loading={q.isLoading} />
        <Stat label={t("an.messages")} value={sum("messages")} loading={q.isLoading} />
        <Stat label={t("an.kingdoms")} value={sum("kingdoms")} loading={q.isLoading} />
        <Stat label={t("an.watch")} value={sum("watchRooms")} loading={q.isLoading} />
      </div>

      <div className={s.cols2}>
        <Card title={t("an.registrations")}>{d ? <AreaChart height={150} data={series("registrations")} /> : <QueryState loading rows={3} />}</Card>
        <Card title={t("an.messages")}>{d ? <AreaChart height={150} color="var(--a-ok)" data={series("messages")} /> : <QueryState loading rows={3} />}</Card>
        <Card title={t("an.activeDaily")}>
          {d ? (
            d.activeSince ? (
              <>
                <AreaChart height={150} data={d.series.flatMap((x) => (x.active === null ? [] : [{ label: x.day, value: x.active }]))} />
                <p className={cx(s.muted, s.small)} style={{ margin: "8px 0 0" }}>{t("an.collectedSince", { date: d.activeSince })}</p>
              </>
            ) : (
              <p className={cx(s.muted, s.small)}>{t("an.collecting")}</p>
            )
          ) : (
            <QueryState loading rows={3} />
          )}
        </Card>
        <SectionsCard data={d} />
        <Card title={t("an.senders")}>{d ? <AreaChart height={150} color="var(--a-warn)" data={series("senders")} /> : <QueryState loading rows={3} />}</Card>
        <Card title={`${t("an.kingdoms")} / ${t("an.watch")}`}>
          {d ? (
            <>
              <AreaChart height={70} data={series("kingdoms")} />
              <div style={{ height: 8 }} />
              <AreaChart height={70} color="var(--a-bad)" data={series("watchRooms")} />
            </>
          ) : (
            <QueryState loading rows={3} />
          )}
        </Card>
      </div>

      <div className={s.cols2}>
        <Card title={t("an.retention")}>
          <div className={s.statGrid}>
            <Stat label="D1" value={pct(d?.retention.d1)} loading={q.isLoading} sub={d && d.retention.d1 === null ? t("an.noData") : undefined} />
            <Stat label="D7" value={pct(d?.retention.d7)} loading={q.isLoading} sub={d && d.retention.d7 === null ? t("an.noData") : undefined} />
            <Stat label="D30" value={pct(d?.retention.d30)} loading={q.isLoading} sub={d && d.retention.d30 === null ? t("an.noData") : undefined} />
          </div>
          <p className={cx(s.muted, s.small)} style={{ margin: "10px 0 0" }}>
            {t("an.retNote")} {d ? t("an.cohort", { count: d.retention.cohort }) : ""}
          </p>
        </Card>
        <Card title={t("an.unavailable")}>
          <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {(d?.unavailable ?? ["gameSessions", "sessionDuration", "gameModes"]).map((k) => (
              <li key={k} className={s.muted}>
                {t.has(`an.u.${k}`) ? t(`an.u.${k}`) : k}
              </li>
            ))}
          </ul>
          <p className={cx(s.muted, s.small)} style={{ margin: "10px 0 0", display: "flex", gap: 6 }}>
            <AlertCircle size={14} aria-hidden style={{ flex: "none", marginTop: 2 }} />
            {t("an.ga")}
          </p>
        </Card>
      </div>
    </>
  );
}
