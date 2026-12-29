"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { adminOverviewQueryOptions, type AdminLevel, type AdminOverview } from "@/lib/queries/adminQueries";
import { QueryState, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";
import InfraPanels from "./InfraPanels";

type Tone = AdminLevel | "none";
const tone = (v: number | null | undefined, t?: { warn: number; bad: number }): Tone => (v == null || !t ? "none" : v >= t.bad ? "bad" : v >= t.warn ? "warn" : "ok");

/** Карточка показателя: подпись, значение, необязательный индикатор заполненности (0-100) и цвет статуса. Нет значения - «Недоступно». */
function Metric({ label, value, sub, pct, level = "none" }: { label: string; value: string | null; sub?: string; pct?: number | null; level?: Tone }) {
  const t = useTranslations("adminHub.health");
  return (
    <div className={cx(s.metric, s[`tone_${level}`])}>
      <span className={s.metricHead}>
        {label}
        <span className={s.statDot} aria-hidden />
      </span>
      {value === null ? <span className={s.statNA}>{t("na")}</span> : <span className={s.metricValue}>{value}</span>}
      {pct != null ? (
        <span className={s.meter} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
          <span className={s.meterFill} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
        </span>
      ) : null}
      {sub ? <span className={s.statSub}>{sub}</span> : null}
    </div>
  );
}

function useFormat() {
  const t = useTranslations("adminHub.health.v");
  const gb = (v: number) => t("gb", { value: fmt(Math.round(v * 10) / 10) });
  const mb = (v: number) => (v >= 1024 ? gb(v / 1024) : t("mb", { value: fmt(Math.round(v)) }));
  const uptime = (sec: number) => {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return d > 0 ? t("dh", { d, h }) : h > 0 ? t("hm", { h, m }) : t("m", { m });
  };
  const age = (hours: number) => (hours < 1 ? t("minutesAgo", { value: Math.max(1, Math.round(hours * 60)) }) : hours < 48 ? t("hoursAgo", { value: Math.round(hours) }) : t("daysAgo", { value: Math.round(hours / 24) }));
  return { t, gb, mb, uptime, age };
}

function Issues({ o }: { o: AdminOverview }) {
  const t = useTranslations("adminHub.health");
  if (!o.verdict.issues.length) return null;
  return (
    <section aria-label={t("problems")}>
      <ul className={s.issues}>
        {o.verdict.issues.map((i) => (
          <li key={i.code} className={cx(s.issue, s[`issue_${i.level}`])}>
            {i.level === "bad" ? <XCircle size={18} color="var(--a-bad)" aria-hidden /> : <AlertTriangle size={18} color="var(--a-warn)" aria-hidden />}
            <div>
              <div className={s.issueTitle}>{t(`issues.${i.code}.t`, { value: Math.round(i.value ?? 0) })}</div>
              <div className={s.issueFix}>{t(`issues.${i.code}.f`)}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Backups({ o }: { o: AdminOverview }) {
  const { mb, age } = useFormat();
  const tt = useTranslations("adminHub.health");
  const th = o.thresholds.backupAgeHours;
  const b = o.backups;
  if (b.state !== "ok") {
    const key = b.state === "empty" ? "empty" : b.state === "no_access" ? "noAccess" : "notConfigured";
    return <Metric label={tt("m.backupLast")} value={tt(`backup.${key}`)} sub={tt(`backup.${key}Hint`)} level="warn" />;
  }
  const lvl = tone(b.latest.ageHours, th);
  return (
    <>
      <Metric label={tt("m.backupLast")} value={new Date(b.latest.at).toLocaleString()} level={lvl} />
      <Metric label={tt("m.backupAge")} value={age(b.latest.ageHours)} level={lvl} />
      <Metric label={tt("m.backupSize")} value={mb(b.latest.sizeMb)} />
      <Metric label={tt("m.backupCount")} value={String(b.count)} />
    </>
  );
}

/** «Состояние сервисов»: общий статус, проблемы с рекомендациями, затем компактные карточки показателей. Только чтение. */
export default function HealthSection() {
  const t = useTranslations("adminHub.health");
  const { t: v, mb, gb, uptime } = useFormat();
  const q = useQuery(adminOverviewQueryOptions(true));
  const o = q.data;
  if (!o) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const th = o.thresholds;
  const srv = o.server;
  const db = o.db;
  const Icon = o.verdict.level === "ok" ? CheckCircle2 : o.verdict.level === "warn" ? AlertTriangle : XCircle;
  const dbConn = db.connections.available ? db.connections : null;
  const dbSize = db.size.available ? db.size : null;
  const disk = srv.disk.available ? srv.disk : null;
  const net = srv.net.available ? srv.net : null;

  return (
    <>
      <div className={cx(s.banner, s[`banner_${o.verdict.level}`])} role="status">
        <Icon size={18} aria-hidden />
        <span>{t(`status.${o.verdict.level}`)}</span>
        <span className={s.grow} />
        <span className={cx(s.small, s.muted)} style={{ fontWeight: 400 }}>{t("updated", { time: new Date(o.generatedAt).toLocaleTimeString() })}</span>
      </div>
      <Issues o={o} />

      <h2 className={s.groupTitle}>{t("g.server")}</h2>
      <div className={s.statGrid}>
        <Metric label={t("m.cpu")} value={v("pct", { value: Math.round(srv.cpu.loadPct) })} pct={srv.cpu.loadPct} level={tone(srv.cpu.loadPct, th.cpuLoadPct)} />
        <Metric label={t("m.ram")} value={srv.memory.usedPct == null ? null : v("pct", { value: Math.round(srv.memory.usedPct) })} sub={v("of", { used: mb(srv.memory.usedMb), total: mb(srv.memory.totalMb) })} pct={srv.memory.usedPct} level={tone(srv.memory.usedPct, th.memoryPct)} />
        <Metric label={t("m.disk")} value={disk ? v("pct", { value: Math.round(disk.usedPct) }) : null} sub={disk ? v("of", { used: gb(disk.usedGb), total: gb(disk.totalGb) }) : undefined} pct={disk?.usedPct} level={tone(disk?.usedPct, th.diskPct)} />
        <Metric label={t("m.net")} value={net ? v("net", { rx: fmt(net.rxKbps), tx: fmt(net.txKbps) }) : null} />
        <Metric label={t("m.uptime")} value={uptime(srv.uptimeSec)} />
      </div>

      <h2 className={s.groupTitle}>{t("g.db")}</h2>
      <div className={s.statGrid}>
        <Metric label={t("m.dbState")} value={db.ok ? v("up") : v("down")} level={db.ok ? "ok" : "bad"} />
        <Metric label={t("m.dbRtt")} value={db.rttMs == null ? null : v("ms", { value: db.rttMs })} level={tone(db.rttMs, th.dbRttMs)} />
        <Metric label={t("m.dbSize")} value={dbSize ? mb(dbSize.mb) : null} />
        <Metric label={t("m.dbConn")} value={dbConn ? v("of", { used: dbConn.used, total: dbConn.max }) : null} pct={dbConn?.usedPct} level={tone(dbConn?.usedPct, th.dbConnectionsPct)} />
      </div>

      <h2 className={s.groupTitle}>{t("g.app")}</h2>
      <div className={s.statGrid}>
        <Metric label={t("m.online")} value={v("users", { count: o.realtime.onlineUsers })} />
        <Metric label={t("m.sockets")} value={fmt(o.realtime.sockets)} />
        <Metric label={t("m.err1h")} value={fmt(o.errors.lastHour)} level={tone(o.errors.lastHour, th.errorsLastHour) === "none" ? "ok" : tone(o.errors.lastHour, th.errorsLastHour)} />
        <Metric label={t("m.err24h")} value={fmt(o.errors.last24h)} />
        <Metric label={t("m.version")} value={srv.app.version} />
        <Metric label={t("m.commit")} value={srv.app.commit} />
      </div>

      <h2 className={s.groupTitle}>{t("g.backups")}</h2>
      <div className={s.statGrid}>
        <Backups o={o} />
      </div>

      <InfraPanels />
    </>
  );
}
