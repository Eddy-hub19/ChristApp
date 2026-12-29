"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, type GamesKingdom, type KingdomRoomDiag } from "@/lib/queries/adminHubQueries";
import { Badge, Card, DataTable, QueryState, Stat, ago, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

const kb = (bytes: number | null) => (bytes === null ? "—" : `${fmt(Math.round((bytes / 1024) * 10) / 10)} KB`);
const ms = (v: number | null) => (v === null ? "—" : `${v} ms`);
const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());

/** Состояние игрового сервера Sheep Kingdom, комнаты в памяти и прохождение глав. */
export function KingdomServer() {
  const t = useTranslations("adminHub.games");
  const lang = useLocale();
  const q = useQuery({ queryKey: ["admin-hub", "games-kingdom"], queryFn: () => hubFetch<GamesKingdom>("/admin/games/kingdom"), refetchInterval: 10_000 });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} />;
  const when = (at: string | null) => (at ? ago(at, lang, "—") : "—");

  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("inactive")} value={d.inactive} />
        <Stat label={t("population")} value={d.population} />
        <Stat label={t("buildings")} value={d.buildings} />
        <Stat label={t("zones")} value={d.zonesOpened} />
        <Stat label={t("stock")} value={d.stock} />
        <Stat label={t("rewardsIssued")} value={d.rewards.count} sub={t("rubies", { count: d.rewards.rubies })} />
        <Stat label={t("saveSize")} value={kb(d.stateBytes)} />
        <Stat label={t("lastSave")} value={when(d.lastSavedAt)} />
      </div>

      <Card title={t("server")}>
        <div className={s.statGrid}>
          <Stat label={t("roomsLoaded")} value={d.server.rooms} sub={t("roomsActive", { count: d.server.active })} />
          <Stat label="WebSocket" value={d.server.sockets} />
          <Stat label={t("tick")} value={ms(d.server.tickAvgMs)} sub={t("tickMax", { value: ms(d.server.tickMaxMs) })} />
          <Stat label={t("snapshot")} value={kb(d.server.snapshotBytes)} sub={t("perSec", { value: d.server.snapshotsPerSec })} />
          <Stat label={t("saves")} value={d.server.saves} sub={t("saveFailures", { count: d.server.saveFailures })} />
          <Stat label={t("lastOkSave")} value={when(iso(d.server.lastSaveAt))} />
          <Stat label={t("reconnects")} value={d.server.reconnects} />
          <Stat label={t("enterErrors")} value={d.server.enterErrors} />
          <Stat label={t("sessionAvg")} value={d.sessions.completedAvgSec === null ? "—" : t("min", { value: Math.max(1, Math.round(d.sessions.completedAvgSec / 60)) })} sub={t("sessionsCount", { count: d.sessions.completed })} />
        </div>
        <p className={cx(s.small, s.muted)} style={{ margin: "10px 0 0" }}>{t("sinceRestart", { time: new Date(d.server.since).toLocaleString(lang === "ua" ? "uk" : lang) })}</p>
      </Card>

      {d.loaded.length ? (
        <Card title={t("loadedRooms")} flush>
          <div className={s.tableWrap}>
            <DataTable>
              <thead>
                <tr><th>{t("code")}</th><th>{t("chapter")}</th><th>{t("people")}</th><th>Hz</th><th>{t("snapshot")}</th><th>{t("saves")}</th><th>{t("lastOkSave")}</th></tr>
              </thead>
              <tbody>
                {d.loaded.map((r) => (
                  <tr key={r.code}>
                    <td className={s.mono}>{r.code}</td>
                    <td>{r.chapter}</td>
                    <td>{r.online}</td>
                    <td>{r.hz}</td>
                    <td>{kb(r.snapshotBytes)}</td>
                    <td>{r.saves}{r.saveFailures ? <> · <Badge tone="bad">{t("saveFailures", { count: r.saveFailures })}</Badge></> : null}</td>
                    <td>{when(iso(r.lastSaveAt))}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        </Card>
      ) : null}

      <Card title={t("chapters")} flush>
        {d.chapters.length === 0 ? <div className={s.state}>{t("empty")}</div> : (
          <div className={s.tableWrap}>
            <DataTable>
              <thead>
                <tr><th>{t("chapter")}</th><th>{t("there")}</th><th>{t("completed")}</th><th>{t("avgTime")}</th></tr>
              </thead>
              <tbody>
                {d.chapters.map((c) => (
                  <tr key={c.chapter}>
                    <td>{c.chapter}</td>
                    <td>{c.current}</td>
                    <td>{c.completed}</td>
                    <td>{c.avgMinutes === null ? "—" : t("minSamples", { value: c.avgMinutes, count: c.samples })}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
      </Card>
    </>
  );
}

/** Диагностика одного королевства (в боковой панели). */
export function KingdomDiagnosticsCard({ code }: { code: string }) {
  const t = useTranslations("adminHub.games");
  const lang = useLocale();
  const q = useQuery({ queryKey: ["admin-hub", "kingdom-room", code], queryFn: () => hubFetch<KingdomRoomDiag>(`/admin/games/kingdom/rooms/${code}`), refetchInterval: 10_000 });
  const d = q.data;
  return (
    <Card title={t("diagnostics")}>
      {!d ? <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} /> : (
        <>
          <dl className={s.kv}>
            <dt>{t("lastSave")}</dt><dd>{ago(d.savedAt, lang, "—")}</dd>
            <dt>{t("saveSize")}</dt><dd>{kb(d.save.bytes)} · v{d.save.version ?? "?"}</dd>
            <dt>{t("completed")}</dt><dd>{d.save.done.length ? d.save.done.join(", ") : "—"}</dd>
            <dt>{t("playTime")}</dt><dd>{d.save.playMinutes === null ? "—" : t("min", { value: d.save.playMinutes })}</dd>
            <dt>{t("population")}</dt><dd>{d.save.residents} · {t("guards", { count: d.save.guards })}</dd>
            <dt>{t("buildings")}</dt><dd>{d.save.built} / {d.save.sites}</dd>
            <dt>{t("stock")}</dt><dd>{fmt(d.save.stock)}</dd>
            {d.save.chapterTimes.length ? (<><dt>{t("avgTime")}</dt><dd>{d.save.chapterTimes.map((c) => `${c.chapter}: ${t("min", { value: c.minutes })}`).join(" · ")}</dd></>) : null}
            <dt>{t("positions")}</dt><dd>{d.save.players.length ? d.save.players.map((p) => `${p.name} (${Math.round(p.x)}, ${Math.round(p.y)})`).join(" · ") : "—"}</dd>
            <dt>{t("inMemory")}</dt>
            <dd>{d.live ? `${t("yes")} · ${d.live.online} · ${d.live.hz} Hz · ${t("saveFailures", { count: d.live.saveFailures })} · ${t("reconnects")}: ${d.live.reconnects}` : t("no")}</dd>
          </dl>
        </>
      )}
    </Card>
  );
}
