"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { adminProcessesQueryOptions, type AdminTask, type AdminTaskStatus } from "@/lib/queries/adminQueries";
import AdminFlockMap from "../AdminFlockMap";
import { Badge, Card, QueryState, Stat, ago, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

const TONE: Record<AdminTaskStatus, "ok" | "bad" | "warn" | undefined> = { ok: "ok", error: "bad", overdue: "warn", pending: undefined };

/** Известные задачи имеют название и назначение; неизвестная показывается по идентификатору. */
const KNOWN = new Set(["radio-sync", "puzzle-images", "flock-daily", "flock-achievements", "flock-quests"]);

function useTaskText() {
  const t = useTranslations("adminHub.proc");
  const lang = useLocale();
  const every = (ms: number) => {
    const sec = Math.round(ms / 1000);
    return t("every", { value: sec < 90 ? t("sec", { n: sec }) : sec < 5400 ? t("min", { n: Math.round(sec / 60) }) : t("hour", { n: Math.round(sec / 3600) }) });
  };
  const name = (id: string) => (KNOWN.has(id) ? t(`task.${id}.n`) : id);
  const purpose = (id: string) => (KNOWN.has(id) ? t(`task.${id}.d`) : "");
  const when = (iso: string | null) => (iso ? ago(iso, lang, t("never")) : t("never"));
  const next = (task: AdminTask) => {
    if (!task.nextRunAt) return "—";
    const diff = new Date(task.nextRunAt).getTime() - Date.now();
    return diff <= 0 ? t("st.pending") : t("min", { n: Math.max(1, Math.round(diff / 60_000)) });
  };
  return { t, every, name, purpose, when, next };
}

function TaskTable({ tasks }: { tasks: AdminTask[] }) {
  const { t, every, name, purpose, when, next } = useTaskText();
  const status = (x: AdminTask) => <Badge tone={TONE[x.status]}>{t(`st.${x.status}`)}</Badge>;
  return (
    <>
      <div className={cx(s.tableWrap, s.taskTable)}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>{t("cols.name")}</th><th>{t("cols.status")}</th><th>{t("cols.last")}</th><th>{t("cols.next")}</th><th>{t("cols.error")}</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((x) => (
              <tr key={x.id}>
                <td>
                  <div className={s.twoLine}>
                    <span>{name(x.id)}</span>
                    <span className={cx(s.muted, s.small)}>{purpose(x.id)} · {every(x.intervalMs)}</span>
                  </div>
                </td>
                <td>{status(x)}</td>
                <td className={s.muted}>{when(x.lastRunAt)}{x.lastDurationMs != null ? ` · ${t("took", { ms: fmt(x.lastDurationMs) })}` : ""}</td>
                <td className={s.muted}>{next(x)}</td>
                <td className={x.lastError ? s.errCell : s.muted}>{x.lastError ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={s.taskCards}>
        {tasks.map((x) => (
          <div key={x.id} className={s.taskCard}>
            <div className={s.row}>
              <strong>{name(x.id)}</strong>
              <span className={s.grow} />
              {status(x)}
            </div>
            <span className={cx(s.muted, s.small)}>{purpose(x.id)} · {every(x.intervalMs)}</span>
            <span className={cx(s.muted, s.small)}>{t("cols.last")}: {when(x.lastRunAt)} · {t("cols.next")}: {next(x)}</span>
            {x.lastError ? <span className={cx(s.errCell, s.small)}>{x.lastError}</span> : null}
          </div>
        ))}
      </div>
    </>
  );
}

/** «Процессы»: фоновые задачи (статус, последний и следующий запуск, ошибки) и состояние игровых серверов. Только чтение, кроме выбора карты «Отары». */
export default function ProcessesSection() {
  const t = useTranslations("adminHub.proc");
  const q = useQuery(adminProcessesQueryOptions(true));
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const { flock, kingdoms } = d.games;
  return (
    <>
      <Card title={t("tasks")} flush>
        {d.tasks.length === 0 ? <div className={s.state}>{t("empty")}</div> : <TaskTable tasks={d.tasks} />}
      </Card>

      <Card title={t("games")}>
        <div className={s.row} style={{ flexDirection: "column", alignItems: "stretch", gap: 14 }}>
          <div>
            <h3 className={s.groupTitle} style={{ margin: "0 0 8px" }}>{t("flock")}</h3>
            {flock.arenas.length === 0 ? (
              <span className={cx(s.muted, s.small)}>{t("noArenas")}</span>
            ) : (
              <div className={s.statGrid}>
                {flock.arenas.map((a) => (
                  <Stat key={a.id} label={t("arena", { id: a.id })} value={t("arenaLine", { humans: a.humans, bots: a.bots })} sub={a.lateMs != null ? t("late", { ms: Math.round(a.lateMs) }) : undefined} />
                ))}
              </div>
            )}
          </div>
          <AdminFlockMap arenas={flock.arenas} maps={flock.maps} />
          <div>
            <h3 className={s.groupTitle} style={{ margin: "0 0 8px" }}>{t("kingdoms")}</h3>
            <div className={s.statGrid}>
              <Stat label={t("kRooms")} value={kingdoms.rooms} />
              <Stat label={t("kActive")} value={kingdoms.active} />
              <Stat label={t("kPlayers")} value={kingdoms.players} />
            </div>
          </div>
        </div>
      </Card>
    </>
  );
}
