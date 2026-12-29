"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, type GamePerson, type GamesFlock } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import AdminFlockMap from "../AdminFlockMap";
import { Card, DataTable, Person, QueryState, Stat, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

/** Классическая «Отара»: арены и карты, задания, достижения, награды и рекорды. */
export default function FlockSection() {
  const t = useTranslations("adminHub.games");
  const tq = useTranslations("flock.quests.items");
  const tm = useTranslations("flock.mapNames");
  const lang = useLocale();
  const { can } = useAdminAccess();
  const q = useQuery({ queryKey: ["admin-hub", "games-flock"], queryFn: () => hubFetch<GamesFlock>("/admin/games/flock"), refetchInterval: 10_000 });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;

  const minutes = (sec: number | null) => (sec === null ? "—" : t("min", { value: Math.max(1, Math.round(sec / 60)) }));
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === "ua" ? "uk" : lang, { hour: "2-digit", minute: "2-digit" });
  const map = (id: number | undefined) => {
    const key = MAP_KEYS[id ?? 0] ?? MAP_KEYS[0];
    return tm.has(key) ? tm(key) : key;
  };
  const board = (title: string, rows: { user: GamePerson; value: number }[], format: (v: number) => string) => (
    <Card title={title}>
      {rows.length === 0 ? <p className={cx(s.muted, s.small)}>{t("empty")}</p> : (
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {rows.map((r, i) => (
            <li key={r.user.id} className={s.row} style={{ flexWrap: "nowrap" }}>
              <span className={cx(s.muted, s.small)} style={{ width: 18 }}>{i + 1}</span>
              <span className={s.grow}><Person id={r.user.id} name={r.user.nickname?.trim() || r.user.username} handle={r.user.username} avatarUrl={r.user.avatarUrl} /></span>
              <strong>{format(r.value)}</strong>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );

  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("playingNow")} value={d.arenas.reduce((a, x) => a + x.humans, 0)} dot />
        <Stat label={t("arenas")} value={d.arenas.length} />
        <Stat label={t("sessionNow")} value={minutes(d.sessions.currentAvgSec)} />
        <Stat label={t("sessionAvg")} value={minutes(d.sessions.completedAvgSec)} sub={t("sessionsCount", { count: d.sessions.completed })} />
        <Stat label={t("everPlayed")} value={d.players} />
        <Stat label={t("gamesPlayed")} value={d.games} />
      </div>

      <Card title={t("server")} flush>
        {d.arenas.length === 0 ? <div className={s.state}>{t("noArenas")}</div> : (
          <div className={s.tableWrap}>
            <DataTable>
              <thead>
                <tr><th>{t("arena")}</th><th>{t("map")}</th><th>{t("people")}</th><th>{t("bots")}</th><th>Hz</th><th>{t("late")}</th><th>{t("started")}</th><th>{t("mapChange")}</th></tr>
              </thead>
              <tbody>
                {d.arenas.map((a) => (
                  <tr key={a.id}>
                    <td>#{a.id}{a.mode === "circle" ? ` · ${t("circle")}` : ""}</td>
                    <td>{map(a.mapId)}</td>
                    <td>{a.humans}</td>
                    <td>{a.bots}</td>
                    <td>{a.hz}</td>
                    <td>{a.lateMs === null ? "—" : t("ms", { value: Math.round(a.lateMs) })}</td>
                    <td className={s.muted}>{a.startedAt ? time(a.startedAt) : "—"}</td>
                    <td className={s.muted}>{a.mapChangesAt ? time(a.mapChangesAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
      </Card>

      {can("games.manage") ? (
        <Card title={t("rotation")}>
          <AdminFlockMap arenas={d.arenas} maps={d.maps} />
        </Card>
      ) : null}

      <div className={s.cols2}>
        <Card title={t("quests")}>
          {d.quests.length === 0 ? <p className={cx(s.muted, s.small)}>{t("empty")}</p> : (
            <dl className={s.kv} style={{ gridTemplateColumns: "1fr auto" }}>
              {d.quests.map((x) => (
                <div key={x.id} style={{ display: "contents" }}>
                  <dt>{tq.has(`${x.id}.short`) ? tq(`${x.id}.short`) : x.id}</dt>
                  <dd>{t("claimed", { claimed: x.claimed, assigned: x.assigned })}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
        <Card title={t("achievements")}>
          {d.achievements.length === 0 ? <p className={cx(s.muted, s.small)}>{t("empty")}</p> : (
            <dl className={s.kv} style={{ gridTemplateColumns: "1fr auto" }}>
              {d.achievements.map((x) => (
                <div key={x.key} style={{ display: "contents" }}>
                  <dt className={s.mono}>{x.key}</dt>
                  <dd>{t("players", { count: x.players })} · {fmt(x.rubies)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      <Card title={t("rewards")}>
        <div className={s.statGrid}>
          <Stat label={t("teamRewards")} value={d.teamRewards7d.count} sub={t("rubies", { count: d.teamRewards7d.rubies })} />
          <Stat label={t("coliseum")} value={d.coliseumWins7d} />
          <Stat label={t("streaks")} value={d.streaks} />
        </div>
      </Card>

      <div className={s.cols3}>
        {board(t("recordsToday"), d.records, fmt)}
        {board(t("topMass"), d.topMass, fmt)}
        {board(t("topTime"), d.topTime, minutes)}
      </div>
    </>
  );
}

/** Номер = id карты на сервере (тот же порядок, что в игре). */
const MAP_KEYS = ["meadow", "grove", "frost", "volcano", "lake", "night", "sky", "coliseum", "candy", "treasure", "terraces", "terraces", "swamp", "snowvillage", "bethlehem", "snowfight"] as const;
