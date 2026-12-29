"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { adminProcessesQueryOptions, type AdminTask, type AdminTaskStatus } from "@/lib/queries/adminQueries";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import AdminFlockMap from "../AdminFlockMap";
import { Badge, Card, Confirm, Drawer, QueryState, Stat, ago, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { useAdminAccess } from "@/lib/queries/adminAccess";

const TONE: Record<AdminTaskStatus, "ok" | "bad" | "warn" | "accent" | undefined> = { ok: "ok", error: "bad", overdue: "warn", pending: undefined, running: "accent", stopped: "warn", unavailable: undefined };

/** Известные задачи имеют название и назначение; неизвестная показывается по идентификатору. */
const KNOWN = new Set(["radio-sync", "puzzle-images", "flock-daily", "flock-achievements", "flock-quests", "refresh-sessions", "task-history-cleanup", "error-log-cleanup", "metrics-sample", "activity-sample"]);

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
    if (diff <= 0) return t("now");
    const sec = Math.round(diff / 1000);
    return sec < 90 ? t("in", { value: t("sec", { n: sec }) }) : sec < 5400 ? t("in", { value: t("min", { n: Math.round(sec / 60) }) }) : t("in", { value: t("hour", { n: Math.round(sec / 3600) }) });
  };
  return { t, every, name, purpose, when, next };
}

function TaskTable({ tasks, onRun, onHistory }: { tasks: AdminTask[]; onRun: (id: string) => void; onHistory: (id: string) => void }) {
  const { t, every, name, purpose, when, next } = useTaskText();
  const canRun = useAdminAccess().can("system.manage");
  const actions = (x: AdminTask) => (
    <div className={s.row} style={{ flexWrap: "nowrap" }}>
      <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => onHistory(x.id)}>{t("history")}</button>
      {canRun && x.manual && x.status !== "stopped" && x.status !== "unavailable" ? (
        <button type="button" className={cx(s.btn, s.btnSm)} disabled={x.status === "running"} onClick={() => onRun(x.id)}>{t("run")}</button>
      ) : null}
    </div>
  );
  const status = (x: AdminTask) => <Badge tone={TONE[x.status]}>{t(`st.${x.status}`)}</Badge>;
  return (
    <>
      <div className={cx(s.tableWrap, s.taskTable)}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>{t("cols.name")}</th><th>{t("cols.status")}</th><th>{t("cols.last")}</th><th>{t("cols.next")}</th><th>{t("cols.runs")}</th><th>{t("cols.error")}</th><th>{t("cols.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((x) => (
              <tr key={x.id}>
                <td style={{ whiteSpace: "normal", minWidth: 220 }}>
                  <div className={s.twoLine}>
                    <span>{name(x.id)}</span>
                    <span className={cx(s.muted, s.small)}>{purpose(x.id)} · {every(x.intervalMs)}</span>
                  </div>
                </td>
                <td>{status(x)}</td>
                <td className={s.muted}>{when(x.lastRunAt)}{x.lastDurationMs != null ? ` · ${t("took", { ms: fmt(x.lastDurationMs) })}` : ""}</td>
                <td className={s.muted}>{next(x)}</td>
                <td className={s.muted}>{t("counts", { ok: x.successes, failed: x.failures })}</td>
                <td className={x.lastError ? s.errCell : s.muted}>{x.lastError ? `${x.lastError} · ${when(x.lastErrorAt)}` : "—"}</td>
                <td>{actions(x)}</td>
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
            <span className={cx(s.muted, s.small)}>{t("cols.runs")}: {t("counts", { ok: x.successes, failed: x.failures })}</span>
            {x.lastError ? <span className={cx(s.errCell, s.small)}>{x.lastError} · {when(x.lastErrorAt)}</span> : null}
            {actions(x)}
          </div>
        ))}
      </div>
    </>
  );
}

function TaskHistory({ task, onClose }: { task: AdminTask | null; onClose: () => void }) {
  const { t, name, when } = useTaskText();
  return (
    <Drawer open={!!task} title={task ? name(task.id) : ""} onClose={onClose}>
      {task ? (
        <>
          <p className={cx(s.muted, s.small)}>{t("lastSuccess")}: {when(task.lastSuccessAt)}</p>
          <p className={cx(s.muted, s.small)}>{t("memoryOnly")}</p>
          {task.history.length === 0 ? <div className={s.state}>{t("noHistory")}</div> : null}
          {task.history.map((r) => (
            <div key={r.at} className={s.row}>
              <Badge tone={r.ok ? "ok" : "bad"}>{r.ok ? t("result.ok") : t("result.fail")}</Badge>
              <span className={s.grow}>{when(r.at)} · {t("took", { ms: fmt(r.durationMs) })}{r.error ? ` · ${r.error}` : ""}</span>
              <span className={cx(s.muted, s.small)}>{t(`trigger.${r.trigger}`)}</span>
            </div>
          ))}
        </>
      ) : null}
    </Drawer>
  );
}

/** «Процессы»: фоновые задачи (статус, запуски, история, ручной запуск) и состояние игровых серверов. */
export default function ProcessesSection() {
  const t = useTranslations("adminHub.proc");
  const { name } = useTaskText();
  const { can } = useAdminAccess();
  const queryClient = useQueryClient();
  const q = useQuery(adminProcessesQueryOptions(true));
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/processes/${encodeURIComponent(id)}/run`, { method: "POST" }),
    onSuccess: () => setConfirmId(null),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminProcessesQueryOptions(true).queryKey }),
  });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const { flock, kingdoms } = d.games;
  return (
    <>
      <Card title={t("tasks")} flush>
        {d.tasks.length === 0 ? <div className={s.state}>{t("empty")}</div> : <TaskTable tasks={d.tasks} onRun={setConfirmId} onHistory={setHistoryId} />}
      </Card>

      <TaskHistory task={d.tasks.find((x) => x.id === historyId) ?? null} onClose={() => setHistoryId(null)} />
      <Confirm
        open={!!confirmId}
        text={<>{confirmId ? t("runConfirm", { name: name(confirmId) }) : null}{run.error ? <p className={s.errText}>{t("runFailed")}</p> : null}</>}
        confirmLabel={t("run")}
        busy={run.isPending}
        onConfirm={() => confirmId && run.mutate(confirmId)}
        onCancel={() => { setConfirmId(null); run.reset(); }}
      />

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
          {can("games.manage") ? <AdminFlockMap arenas={flock.arenas} maps={flock.maps} /> : null}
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
