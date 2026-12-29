"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Send } from "lucide-react";
import { hubFetch, qs, type BroadcastAudience, type BroadcastPreview, type BroadcastRow, type Paged } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import AdminAnnouncements from "../AdminAnnouncements";
import AdminWhatsNewToggle from "../AdminWhatsNewToggle";
import { Badge, Card, Confirm, DataTable, Pager, QueryState, ago, cx, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

const AUDIENCES: BroadcastAudience[] = ["all", "admins", "testers", "premium", "active", "users"];
const KNOWN_ERRORS = ["push_broadcast_disabled", "push_not_configured", "users_not_found", "invalid_schedule", "invalid_url", "interrupted"];
const TONE = { sent: "ok", failed: "bad", scheduled: "accent", sending: "warn", canceled: undefined } as const;
/** Один id на черновик: повторное нажатие или повтор запроса не отправят уведомление второй раз. */
const newRequestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export default function NotificationsSection() {
  const t = useTranslations("adminHub.notif");
  const lang = useLocale();
  const qc = useQueryClient();
  const { can } = useAdminAccess();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/chat");
  const [audience, setAudience] = useState<BroadcastAudience>("all");
  const [users, setUsers] = useState("");
  const [push, setPush] = useState(true);
  const [banner, setBanner] = useState(false);
  const [bannerHours, setBannerHours] = useState("24");
  const [when, setWhen] = useState("");
  const [requestId, setRequestId] = useState(newRequestId);
  const [confirm, setConfirm] = useState(false);
  const [canceling, setCanceling] = useState<BroadcastRow | null>(null);
  const [page, setPage] = useState(1);

  const userIds = users.split(/[\s,]+/).filter(Boolean);
  const names = useDebounced(userIds.join(","), 500);
  const preview = useQuery({
    queryKey: ["admin-hub", "broadcast-preview", audience, audience === "users" ? names : ""],
    queryFn: () => hubFetch<BroadcastPreview>("/admin/broadcasts/preview", { method: "POST", body: { audience, userIds: names.split(",").filter(Boolean) } }),
    enabled: audience !== "users" || names.length > 0,
    retry: false,
  });
  const history = useQuery({
    queryKey: ["admin-hub", "broadcasts", page],
    queryFn: () => hubFetch<Paged<BroadcastRow>>(`/admin/broadcasts${qs({ page })}`),
    refetchInterval: 30_000,
  });

  const banners = banner && audience === "all";
  const content = { title: title.trim(), body: body.trim(), url: url.trim() };
  const send = useMutation({
    mutationFn: () =>
      hubFetch<BroadcastRow>("/admin/broadcasts", {
        method: "POST",
        body: { ...content, requestId, audience, userIds, push, bannerHours: banners ? Number(bannerHours) : 0, scheduledAt: when ? new Date(when).toISOString() : undefined },
      }),
    onSuccess: (row) => {
      setRequestId(newRequestId());
      if (row.status !== "failed") {
        setTitle("");
        setBody("");
        setWhen("");
      }
      void qc.invalidateQueries({ queryKey: ["admin-hub", "broadcasts"] });
    },
    onSettled: () => setConfirm(false),
  });
  const test = useMutation({ mutationFn: () => hubFetch<{ devices: number; sent: number }>("/admin/broadcasts/test", { method: "POST", body: content }) });
  const cancel = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/broadcasts/${id}/cancel`, { method: "POST" }),
    onSettled: () => {
      setCanceling(null);
      void qc.invalidateQueries({ queryKey: ["admin-hub", "broadcasts"] });
    },
  });

  const errorText = (code: string) => t(`errors.${KNOWN_ERRORS.find((k) => code.includes(k)) ?? "other"}`);
  const filled = content.title.length > 0 && content.body.length > 0 && (!content.url || (content.url.startsWith("/") && !content.url.startsWith("//")));
  const valid = filled && (push || banners) && (audience !== "users" || userIds.length > 0);
  const failure = send.error?.message ?? test.error?.message ?? (audience === "users" ? preview.error?.message : undefined) ?? (send.data?.status === "failed" ? (send.data.error ?? "") : undefined);

  return (
    <>
      {can("notifications.send") ? (
        <div className={s.cols3}>
          <Card title={t("compose")}>
            <div className={s.grid}>
              <label className={s.field}>
                {t("t")} ({title.length}/80)
                <input className={s.input} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className={s.field}>
                {t("b")} ({body.length}/300)
                <textarea className={s.textarea} value={body} maxLength={300} rows={3} onChange={(e) => setBody(e.target.value)} />
              </label>
              <div className={s.formGrid}>
                <label className={s.field}>
                  {t("url")}
                  <input className={s.input} value={url} maxLength={200} onChange={(e) => setUrl(e.target.value)} placeholder="/chat" />
                </label>
                <label className={s.field}>
                  {t("audience")}
                  <select className={s.input} value={audience} onChange={(e) => setAudience(e.target.value as BroadcastAudience)}>
                    {AUDIENCES.map((a) => (
                      <option key={a} value={a}>
                        {t(`aud.${a}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={s.field}>
                  {t("schedule")}
                  <input type="datetime-local" className={s.input} value={when} onChange={(e) => setWhen(e.target.value)} />
                  <span className={cx(s.muted, s.small)}>{t("scheduleHint")}</span>
                </label>
              </div>
              {audience === "users" ? (
                <label className={s.field}>
                  {t("users")}
                  <textarea className={s.textarea} value={users} rows={2} onChange={(e) => setUsers(e.target.value)} />
                </label>
              ) : null}
              <div className={s.row}>
                <label className={s.row}>
                  <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> {t("push")}
                </label>
                <label className={s.row}>
                  <input type="checkbox" checked={banners} disabled={audience !== "all"} onChange={(e) => setBanner(e.target.checked)} /> {t("banner")}
                </label>
                {banners ? (
                  <label className={s.row}>
                    {t("bannerHours")}
                    <input className={s.input} style={{ width: 72 }} inputMode="numeric" value={bannerHours} onChange={(e) => setBannerHours(e.target.value.replace(/\D/g, "").slice(0, 3))} />
                  </label>
                ) : null}
              </div>
              {audience !== "all" ? <span className={cx(s.muted, s.small)}>{t("bannerAll")}</span> : null}
              {push && preview.data ? (
                <div className={s.row}>
                  <Badge tone={preview.data.enabled ? "accent" : "warn"}>{t("reach", { users: preview.data.users, devices: preview.data.devices, total: preview.data.audienceUsers })}</Badge>
                  {preview.data.enabled ? null : <span className={s.errText}>{t("errors.push_not_configured")}</span>}
                </div>
              ) : null}
              <div className={s.row}>
                <button type="button" className={cx(s.btn, s.btnPrimary)} disabled={!valid || send.isPending} onClick={() => setConfirm(true)}>
                  <Send size={14} aria-hidden /> {send.isPending ? t("sending") : when ? t("plan") : t("send")}
                </button>
                <button type="button" className={s.btn} disabled={!filled || test.isPending} onClick={() => test.mutate()}>
                  {t("test")}
                </button>
              </div>
              {test.data ? <p className={s.okText}>{t("testResult", { sent: test.data.sent, devices: test.data.devices })}</p> : null}
              {failure !== undefined ? (
                <p className={s.errText} role="alert">
                  {errorText(failure)}
                </p>
              ) : null}
            </div>
          </Card>
          <Card title={t("preview")}>
            <div style={{ border: "1px solid var(--a-line)", borderRadius: 12, padding: 12, display: "flex", gap: 10, background: "var(--a-bg)" }}>
              <Bell size={20} aria-hidden style={{ flex: "none", color: "var(--a-accent)", marginTop: 2 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 650, overflowWrap: "anywhere" }}>{title || t("t")}</div>
                <div className={s.muted} style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{body || t("b")}</div>
                <div className={cx(s.muted, s.small, s.mono)} style={{ marginTop: 6 }}>Christ App · {url || "/chat"}</div>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      <Card title={t("history")} flush>
        <QueryState loading={history.isLoading} error={history.isError} onRetry={() => void history.refetch()} rows={3} />
        {history.data && history.data.items.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("empty")}</p> : null}
        {history.data && history.data.items.length > 0 ? (
          <>
            <DataTable>
              <thead>
                <tr>
                  <th>{t("colWhen")}</th>
                  <th>{t("colText")}</th>
                  <th>{t("colAud")}</th>
                  <th>{t("colStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      {b.status === "scheduled" ? new Date(b.scheduledAt).toLocaleString(lang) : ago(b.sentAt ?? b.scheduledAt, lang, "")}
                      <div className={cx(s.muted, s.small)}>{b.author}</div>
                    </td>
                    <td style={{ overflowWrap: "anywhere" }}>
                      {b.title}
                      <div className={cx(s.muted, s.small)}>{b.body}</div>
                    </td>
                    <td>
                      {t(`aud.${b.audience}`)}
                      {b.selected ? ` (${b.selected})` : ""}
                      <div className={cx(s.muted, s.small)}>{[b.push ? t("push") : "", b.bannerHours ? t("banner") : ""].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td>
                      <Badge tone={TONE[b.status]}>{t(`status.${b.status}`)}</Badge>
                      {b.status === "sent" && b.push ? <div className={cx(s.muted, s.small)}>{t("stats", { sent: b.sent, failed: b.failed, removed: b.removed })}</div> : null}
                      {b.error ? <div className={s.errText}>{errorText(b.error)}</div> : null}
                      {b.status === "scheduled" && can("notifications.send") ? (
                        <div>
                          <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => setCanceling(b)}>
                            {t("cancel")}
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <Pager page={history.data.page} pageSize={history.data.pageSize} total={history.data.total} onPage={setPage} />
          </>
        ) : null}
        <p className={cx(s.muted, s.small)} style={{ margin: 0, padding: "8px 14px" }}>{t("noOpens")}</p>
      </Card>

      {can("notifications.send") ? (
        <>
          <h2 className={s.cardTitle} style={{ fontSize: 14 }}>{t("more")}</h2>
          <div className={s.cols2}>
            <AdminAnnouncements />
            <AdminWhatsNewToggle />
          </div>
        </>
      ) : null}

      <Confirm
        open={confirm}
        text={when ? t("confirmLater", { title: content.title, when: new Date(when).toLocaleString(lang) }) : t("confirmNow", { title: content.title, users: push ? (preview.data?.users ?? 0) : 0 })}
        confirmLabel={when ? t("plan") : t("send")}
        busy={send.isPending}
        onConfirm={() => send.mutate()}
        onCancel={() => setConfirm(false)}
      />
      <Confirm open={canceling !== null} danger text={canceling ? t("cancelConfirm", { title: canceling.title }) : ""} confirmLabel={t("cancel")} busy={cancel.isPending} onConfirm={() => canceling && cancel.mutate(canceling.id)} onCancel={() => setCanceling(null)} />
    </>
  );
}
