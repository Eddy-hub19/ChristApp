"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, type AdminFlag, type AdminFlags, type FlagAudience } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Confirm, QueryState, ago, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

const AUDIENCES: FlagAudience[] = ["all", "admins", "testers", "users", "percent", "none"];
const LANGS = ["ru", "ua", "en"] as const;

type Save = (flag: string, body: Record<string, unknown>, danger: boolean) => void;

/** Одна строка флага: кому открыт раздел (или главы выше порога). */
function FlagCard({ flag, names, onSave }: { flag: AdminFlag; names: Map<string, string>; onSave: Save }) {
  const t = useTranslations("adminHub.flags");
  const lang = useLocale();
  const chapters = flag.key === "kingdom.chapters";
  const [audience, setAudience] = useState<FlagAudience>(flag.audience);
  const [percent, setPercent] = useState(String(flag.percent || 10));
  const [users, setUsers] = useState(flag.userIds.map((id) => names.get(id) ?? id).join(", "));
  const [chapter, setChapter] = useState(flag.value === null ? "" : String(flag.value));
  const restricted = flag.audience !== "all" && (!chapters || flag.value !== null);
  const id = flag.key.replace(".", "_");
  return (
    <Card title={t(`key.${id}.n`)} actions={<Badge tone={restricted ? "warn" : "ok"}>{restricted ? t(`aud.${flag.audience}`) : t("open")}</Badge>}>
      <p className={cx(s.muted, s.small)}>{t(`key.${id}.d`)}</p>
      <div className={s.formGrid}>
        {chapters ? (
          <label className={s.field}>
            {t("lastChapter")}
            <input className={s.input} inputMode="numeric" value={chapter} onChange={(e) => setChapter(e.target.value.replace(/\D/g, ""))} placeholder={t("noLimit")} />
          </label>
        ) : null}
        <label className={s.field}>
          {chapters ? t("beyond") : t("audience")}
          <select className={s.input} value={audience} onChange={(e) => setAudience(e.target.value as FlagAudience)}>
            {AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {t(`aud.${a}`)}
              </option>
            ))}
          </select>
        </label>
        {audience === "percent" ? (
          <label className={s.field}>
            {t("percent")}
            <input className={s.input} inputMode="numeric" value={percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, "").slice(0, 3))} />
          </label>
        ) : null}
        {audience === "users" ? (
          <label className={s.field}>
            {t("users")}
            <textarea className={s.textarea} rows={2} value={users} onChange={(e) => setUsers(e.target.value)} />
          </label>
        ) : null}
      </div>
      <div className={s.row} style={{ marginTop: 10 }}>
        <button type="button" className={cx(s.btn, s.btnPrimary, s.btnSm)} onClick={() => onSave(flag.key, { audience, percent: Number(percent), userIds: users.split(/[\s,]+/).filter(Boolean), value: chapter ? Number(chapter) : null }, audience === "none")}>
          {t("save")}
        </button>
        {flag.updatedAt ? <span className={cx(s.muted, s.small)}>{t("changed", { when: ago(flag.updatedAt, lang, "") })}</span> : null}
      </div>
    </Card>
  );
}

function MaintenanceCard({ flag, onSave }: { flag: AdminFlag; onSave: Save }) {
  const t = useTranslations("adminHub.flags");
  const on = flag.value === 1;
  const [message, setMessage] = useState<Record<string, string>>(flag.message ?? {});
  return (
    <Card title={t("key.maintenance.n")} actions={<Badge tone={on ? "bad" : "ok"}>{on ? t("on") : t("off")}</Badge>}>
      <p className={cx(s.muted, s.small)}>{t("key.maintenance.d")}</p>
      <div className={s.formGrid}>
        {LANGS.map((l) => (
          <label key={l} className={s.field}>
            {t("message", { lang: l.toUpperCase() })}
            <textarea className={s.textarea} rows={2} maxLength={300} value={message[l] ?? ""} onChange={(e) => setMessage({ ...message, [l]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className={s.row} style={{ marginTop: 10 }}>
        <button type="button" className={cx(s.btn, on ? s.btnPrimary : s.btnDanger, s.btnSm)} onClick={() => onSave("maintenance", { value: on ? 0 : 1, message }, !on)}>
          {on ? t("turnOff") : t("turnOn")}
        </button>
        {on ? (
          <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => onSave("maintenance", { value: 1, message }, false)}>
            {t("save")}
          </button>
        ) : null}
      </div>
    </Card>
  );
}

/** Управление приложением без деплоя: разделы, главы, режим обслуживания. */
export default function FlagsSection() {
  const t = useTranslations("adminHub.flags");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hub", "flags"], queryFn: () => hubFetch<AdminFlags>("/admin/flags") });
  const [pending, setPending] = useState<{ flag: string; body: Record<string, unknown>; danger: boolean } | null>(null);
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: (p: { flag: string; body: Record<string, unknown> }) => hubFetch(`/admin/flags/${p.flag}`, { method: "PUT", body: p.body, reason: reason.trim() }),
    onSuccess: () => {
      setPending(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["admin-hub", "flags"] });
      void qc.invalidateQueries({ queryKey: ["app-status"] });
    },
  });
  const ask: Save = (flag, body, danger) => {
    save.reset();
    setPending({ flag, body, danger });
  };
  if (!q.data) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={5} />;
  const names = new Map(q.data.users.map((u) => [u.id, u.username]));
  const version = (f: AdminFlag) => `${f.key}:${f.updatedAt ?? ""}`;
  const error = save.error?.message;
  return (
    <>
      {q.data.flags.filter((f) => f.key === "maintenance").map((f) => (
        <MaintenanceCard key={version(f)} flag={f} onSave={ask} />
      ))}
      <div className={s.cols2}>
        {q.data.flags.filter((f) => f.key !== "maintenance").map((f) => (
          <FlagCard key={version(f)} flag={f} names={names} onSave={ask} />
        ))}
      </div>
      <Confirm
        open={pending !== null}
        danger={pending?.danger}
        busy={save.isPending || reason.trim().length < 3}
        confirmLabel={t("apply")}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && save.mutate(pending)}
        text={
          <>
            {t(pending?.flag === "maintenance" && pending.body.value === 1 ? "confirmMaintenance" : "confirm")}
            <input className={s.input} style={{ width: "100%", marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t("reason")} aria-label={t("reason")} />
            {error ? (
              <span className={s.errText} role="alert">
                {t(error === "users_not_found" ? "usersNotFound" : "failed")}
              </span>
            ) : null}
          </>
        }
      />
    </>
  );
}
