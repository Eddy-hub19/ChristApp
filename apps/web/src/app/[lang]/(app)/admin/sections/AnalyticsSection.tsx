"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";
import { hubFetch, qs, type AnalyticsData } from "@/lib/queries/adminHubQueries";
import { AreaChart, Card, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Preset = "today" | "yesterday" | "7" | "30" | "90" | "custom";
const PRESETS: Preset[] = ["today", "yesterday", "7", "30", "90", "custom"];
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

function rangeOf(p: Preset, from: string, to: string): Record<string, string> {
  const now = new Date();
  if (p === "today") return { from: ymd(now), to: ymd(now) };
  if (p === "yesterday") {
    const y = new Date(now.getTime() - 86_400_000);
    return { from: ymd(y), to: ymd(y) };
  }
  if (p === "custom") return from && to ? { from, to } : { days: "30" };
  return { days: p };
}

export default function AnalyticsSection() {
  const t = useTranslations("adminHub");
  const [preset, setPreset] = useState<Preset>("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState({ from: "", to: "" });
  const params = rangeOf(preset, applied.from, applied.to);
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
      <div className={s.toolbar}>
        <div className={s.chips} role="group" aria-label={t("an.title")}>
          {PRESETS.map((p) => (
            <button key={p} type="button" className={s.chip} aria-pressed={preset === p} onClick={() => setPreset(p)}>
              {t(`an.p.${p}`)}
            </button>
          ))}
        </div>
        {preset === "custom" ? (
          <>
            <input className={s.input} type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label={t("c.from")} />
            <input className={s.input} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label={t("c.to")} />
            <button type="button" className={s.btnPrimary} disabled={!from || !to || to < from} onClick={() => setApplied({ from, to })}>
              {t("an.apply")}
            </button>
          </>
        ) : null}
      </div>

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
            {(d?.unavailable ?? ["sectionPopularity", "gameSessions", "sessionDuration", "dailyActiveHistory"]).map((k) => (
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
