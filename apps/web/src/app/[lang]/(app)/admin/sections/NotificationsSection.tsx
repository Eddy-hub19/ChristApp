"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Send } from "lucide-react";
import { AdminHttpError } from "@/lib/queries/adminQueries";
import { hubFetch, qs, type AuditItem, type Paged } from "@/lib/queries/adminHubQueries";
import AdminAnnouncements from "../AdminAnnouncements";
import AdminWhatsNewToggle from "../AdminWhatsNewToggle";
import { Badge, Card, Confirm, QueryState, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Recipients = { enabled: boolean; devices: number; users: number };
type SendResult = { sent: number; failed: number; removed?: number };
const COOLDOWN_MS = 60_000;

export default function NotificationsSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/chat");
  const [confirm, setConfirm] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const rec = useQuery({ queryKey: ["admin-hub", "push-recipients"], queryFn: () => hubFetch<Recipients>("/admin/push/broadcast"), staleTime: 30_000 });
  const history = useQuery({
    queryKey: ["admin-hub", "audit", "broadcast"],
    queryFn: () => hubFetch<Paged<AuditItem>>(`/admin/audit${qs({ path: "push/broadcast", pageSize: 10 })}`),
    staleTime: 30_000,
  });
  const send = useMutation({
    mutationFn: () => hubFetch<SendResult>("/admin/push/broadcast", { method: "POST", body: { title: title.trim(), body: body.trim(), ...(url.trim() ? { url: url.trim() } : {}) } }),
    onSuccess: () => {
      setLockedUntil(Date.now() + COOLDOWN_MS);
      setTitle("");
      setBody("");
      void qc.invalidateQueries({ queryKey: ["admin-hub", "audit"] });
    },
    onSettled: () => setConfirm(false),
  });

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  const locked = lockedUntil > now;
  const valid = title.trim().length > 0 && title.length <= 80 && body.trim().length > 0 && body.length <= 300 && (!url.trim() || (url.startsWith("/") && !url.startsWith("//")));
  const err = send.error instanceof AdminHttpError ? send.error : null;
  const errText = !err ? null : err.status === 429 ? t("notif.cooldown") : /push_broadcast_disabled/.test(err.message) ? "push_broadcast_disabled" : err.message || String(err.status);

  return (
    <>
      <div className={s.cols3}>
        <Card title={t("notif.compose")}>
          <div className={s.grid}>
            <label className={s.field}>
              {t("notif.t")} ({title.length}/80)
              <input className={s.input} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className={s.field}>
              {t("notif.b")} ({body.length}/300)
              <textarea className={s.textarea} value={body} maxLength={300} rows={3} onChange={(e) => setBody(e.target.value)} />
            </label>
            <label className={s.field}>
              {t("notif.url")}
              <input className={s.input} value={url} maxLength={200} onChange={(e) => setUrl(e.target.value)} placeholder="/chat" />
            </label>
            <div className={s.row}>
              <span className={s.muted}>{t("notif.recipients")}:</span>
              {rec.data ? <Badge tone={rec.data.enabled ? "accent" : "warn"}>{t("notif.allDevices", { count: rec.data.devices })}</Badge> : <span className={s.skeleton} style={{ width: 120 }} />}
            </div>
            <div className={s.row}>
              <button type="button" className={s.btnPrimary} disabled={!valid || send.isPending || locked || !rec.data?.enabled} onClick={() => setConfirm(true)}>
                <Send size={14} aria-hidden /> {send.isPending ? t("notif.sending") : locked ? `${t("notif.send")} (${Math.ceil((lockedUntil - now) / 1000)}s)` : t("notif.send")}
              </button>
            </div>
            {send.isSuccess ? <p className={s.okText}>{t("notif.result", { sent: send.data.sent, failed: send.data.failed })}</p> : null}
            {errText ? <p className={s.errText}>{errText}</p> : null}
          </div>
        </Card>
        <Card title={t("notif.preview")}>
          <div style={{ border: "1px solid var(--a-line)", borderRadius: 12, padding: 12, display: "flex", gap: 10, background: "var(--a-bg)" }}>
            <Bell size={20} aria-hidden style={{ flex: "none", color: "var(--a-accent)", marginTop: 2 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 650, overflowWrap: "anywhere" }}>{title || t("notif.t")}</div>
              <div className={s.muted} style={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{body || t("notif.b")}</div>
              <div className={cx(s.muted, s.small, s.mono)} style={{ marginTop: 6 }}>Christ App · {url || "/chat"}</div>
            </div>
          </div>
        </Card>
      </div>

      <Card title={t("notif.history")} flush>
        <QueryState loading={history.isLoading} error={history.isError} empty={!!history.data && history.data.items.length === 0} onRetry={() => void history.refetch()} rows={2} />
        {history.data && history.data.items.length > 0 ? (
          <table className={s.table}>
            <tbody>
              {history.data.items.map((e) => (
                <tr key={e.id}>
                  <td>{ago(e.createdAt, lang, "")}</td>
                  <td>{e.actorName}</td>
                  <td><Badge tone={e.status < 400 ? "ok" : "bad"}>{e.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <p className={cx(s.muted, s.small)} style={{ margin: 0, padding: "8px 14px" }}>{t("notif.historyNote")}</p>
      </Card>

      <h2 className={s.cardTitle} style={{ fontSize: 14 }}>{t("notif.more")}</h2>
      <div className={s.cols2}>
        <AdminAnnouncements />
        <AdminWhatsNewToggle />
      </div>

      <Confirm open={confirm} text={t("notif.confirm", { count: rec.data?.devices ?? 0 })} confirmLabel={t("notif.send")} busy={send.isPending} onConfirm={() => send.mutate()} onCancel={() => setConfirm(false)} />
    </>
  );
}
