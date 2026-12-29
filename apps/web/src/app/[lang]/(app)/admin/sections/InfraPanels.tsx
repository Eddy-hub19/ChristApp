"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, type InfraAlert, type InfraCurrent, type InfraHistory, type InfraPoint } from "@/lib/queries/adminHubQueries";
import { AreaChart, Badge, Card, DataTable, QueryState, Stat, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

const RANGES = [1, 6, 24, 168] as const;
const SERIES: Array<{ key: keyof InfraPoint; unit: "pct" | "ms" | "count" }> = [
  { key: "cpu", unit: "pct" },
  { key: "mem", unit: "pct" },
  { key: "disk", unit: "pct" },
  { key: "req", unit: "count" },
  { key: "p95", unit: "ms" },
  { key: "c5xx", unit: "count" },
  { key: "sockets", unit: "count" },
  { key: "online", unit: "count" },
];

const gbOfMb = (mb: number | null) => (mb === null ? null : mb >= 1024 ? `${fmt(Math.round((mb / 1024) * 10) / 10)} GB` : `${fmt(Math.round(mb))} MB`);

/** HTTP, игры, контейнеры, история показателей и тревоги - то, чего нет в общей сводке сервера. */
export default function InfraPanels() {
  const t = useTranslations("adminHub.infra");
  const lang = useLocale();
  const [hours, setHours] = useState<(typeof RANGES)[number]>(24);
  const now = useQuery({ queryKey: ["admin-hub", "infra"], queryFn: () => hubFetch<InfraCurrent>("/admin/infra"), refetchInterval: 30_000 });
  const history = useQuery({ queryKey: ["admin-hub", "infra-history", hours], queryFn: () => hubFetch<InfraHistory>(`/admin/infra/history?hours=${hours}`), refetchInterval: 60_000 });
  const alerts = useQuery({ queryKey: ["admin-hub", "infra-alerts"], queryFn: () => hubFetch<InfraAlert[]>("/admin/infra/alerts"), refetchInterval: 60_000 });

  const at = (iso: string) => new Date(iso).toLocaleString(lang === "ua" ? "uk" : lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const d = now.data;
  const host = d && (d.host.state === "ok" || d.host.state === "stale") ? d.host.data : null;
  const alertName = (code: string, detail: string | null) => `${t.has(`alert.${code}`) ? t(`alert.${code}`) : code}${detail ? `: ${detail}` : ""}`;

  return (
    <>
      <QueryState loading={now.isLoading} error={now.isError} onRetry={() => void now.refetch()} rows={3} />
      {d ? (
        <>
          <h2 className={s.groupTitle}>{t("http")}</h2>
          <div className={s.statGrid}>
            <Stat label={t("requests")} value={d.http.requests} />
            <Stat label={t("avg")} value={d.http.avgMs === null ? "—" : `${d.http.avgMs} ms`} />
            <Stat label="P95" value={d.http.p95Ms === null ? "—" : `${d.http.p95Ms} ms`} />
            <Stat label="P99" value={d.http.p99Ms === null ? "—" : `${d.http.p99Ms} ms`} />
            <Stat label="4xx" value={d.http.c4xx} />
            <Stat label="5xx" value={d.http.c5xx} />
          </div>

          <h2 className={s.groupTitle}>{t("games")}</h2>
          <div className={s.statGrid}>
            <Stat label={t("flock")} value={d.games.flock.humans} sub={t("flockSub", { arenas: d.games.flock.arenas, bots: d.games.flock.bots })} />
            <Stat label={t("kingdom")} value={d.games.kingdom.players} sub={t("kingdomSub", { active: d.games.kingdom.active, rooms: d.games.kingdom.rooms })} />
            <Stat label={t("version")} value={d.version.app ?? "—"} sub={d.version.commit ?? undefined} />
            <Stat label={t("deploy")} value={host?.deploy.at ? at(host.deploy.at) : "—"} sub={host?.deploy.sha?.slice(0, 8)} />
          </div>

          <h2 className={s.groupTitle}>{t("host")}</h2>
          {d.host.state !== "ok" ? <p className={cx(s.small, s.muted)}>{t(`hostState.${d.host.state}`)}</p> : null}
          {host ? (
            <>
              <div className={s.statGrid}>
                <Stat label={t("hostCpu")} value={host.cpuPct === null ? "—" : `${host.cpuPct}%`} />
                <Stat label={t("hostRam")} value={host.memory ? gbOfMb(host.memory.usedMb) : "—"} sub={host.memory ? `/ ${gbOfMb(host.memory.totalMb)}` : undefined} />
                <Stat label={t("hostDisk")} value={host.disk ? `${host.disk.usedGb} GB` : "—"} sub={host.disk ? `/ ${host.disk.totalGb} GB` : undefined} />
                <Stat label={t("images")} value={gbOfMb(host.docker.imagesMb) ?? "—"} />
                <Stat label={t("buildCache")} value={gbOfMb(host.docker.buildCacheMb) ?? "—"} />
                <Stat label={t("volumes")} value={gbOfMb(host.docker.volumesMb) ?? "—"} />
                <Stat label={t("logs")} value={gbOfMb(host.docker.logsMb) ?? "—"} />
              </div>
              {host.containers.length ? (
                <Card title={t("containers")} flush>
                  <div className={s.tableWrap}>
                    <DataTable>
                      <thead>
                        <tr><th>{t("name")}</th><th>{t("state")}</th><th>{t("health")}</th><th>{t("restarts")}</th></tr>
                      </thead>
                      <tbody>
                        {host.containers.map((c) => (
                          <tr key={c.name}>
                            <td className={s.mono}>{c.name}</td>
                            <td><Badge tone={c.state === "running" ? "ok" : /migrate/.test(c.name) ? undefined : "bad"}>{c.state}</Badge></td>
                            <td>{c.health ?? "—"}</td>
                            <td>{c.restarts}</td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>
                  </div>
                </Card>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      <div className={s.row}>
        <h2 className={s.groupTitle}>{t("history")}</h2>
        <span className={s.grow} />
        <div className={s.chips} role="group">
          {RANGES.map((h) => (
            <button key={h} type="button" className={s.chip} aria-pressed={hours === h} onClick={() => setHours(h)}>{t(`range.h${h}`)}</button>
          ))}
        </div>
      </div>
      <QueryState loading={history.isLoading} error={history.isError} onRetry={() => void history.refetch()} />
      {history.data && history.data.points.length < 2 ? <p className={cx(s.small, s.muted)}>{t("historyEmpty")}</p> : null}
      {history.data && history.data.points.length >= 2 ? (
        <div className={s.grid}>
          {SERIES.map(({ key, unit }) => {
            const data = history.data.points.flatMap((p) => (typeof p[key] === "number" ? [{ label: at(p.at), value: p[key] as number }] : []));
            if (!data.length) return null;
            return (
              <Card key={key} title={t(`series.${key}`)}>
                <AreaChart data={data} height={90} format={(n) => (unit === "pct" ? `${n}%` : unit === "ms" ? `${n} ms` : fmt(n))} />
              </Card>
            );
          })}
        </div>
      ) : null}

      <Card title={t("alerts")}>
        {d?.alerts.length ? (
          <ul style={{ listStyle: "none", margin: "0 0 12px", padding: 0, display: "grid", gap: 6 }}>
            {d.alerts.map((a) => (
              <li key={a.key} className={s.row}>
                <Badge tone={a.level === "bad" ? "bad" : "warn"}>{t("now")}</Badge>
                <span>{alertName(a.code, a.detail)}</span>
                {a.value !== null ? <span className={s.muted}>{fmt(a.value)}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {alerts.data?.length ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {alerts.data.map((a) => (
              <li key={a.id} className={cx(s.small, s.row)}>
                <Badge tone={a.closedAt ? undefined : a.level === "bad" ? "bad" : "warn"}>{a.level === "bad" ? t("critical") : t("warning")}</Badge>
                <span>{alertName(a.code, a.detail)}</span>
                <span className={s.muted}>{at(a.openedAt)} — {a.closedAt ? at(a.closedAt) : t("ongoing")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cx(s.small, s.muted)}>{t("noAlerts")}</p>
        )}
      </Card>
    </>
  );
}
