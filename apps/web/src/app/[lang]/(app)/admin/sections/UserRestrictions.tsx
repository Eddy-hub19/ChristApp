"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { AdminHttpError } from "@/lib/queries/adminQueries";
import { hubFetch, type HubRestriction, type HubRestrictionKind } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Confirm, cx, shortDate } from "../hub/ui";
import s from "../hub/hub.module.scss";

const KINDS: HubRestrictionKind[] = ["ban", "chat_mute", "games"];
/** Сроки в часах; 0 - бессрочно. */
const TERMS = [1, 24, 72, 168, 720, 0] as const;

/** Блокировка и временные ограничения аккаунта: наложить, снять, история. Причина обязательна и попадает в журнал. */
export default function UserRestrictions({ userId, history, canEdit, onChanged }: { userId: string; history: HubRestriction[]; canEdit: boolean; onChanged: () => void }) {
  const t = useTranslations("adminHub.users.restrict");
  const lang = useLocale();
  const [kind, setKind] = useState<HubRestrictionKind>("chat_mute");
  const [hours, setHours] = useState<number>(24);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<null | { add: true } | { revoke: string }>(null);

  const done = () => {
    setPending(null);
    setReason("");
    onChanged();
  };
  const add = useMutation({
    mutationFn: () => hubFetch(`/admin/users/${userId}/restrictions`, { method: "POST", body: { kind, hours: hours || null }, reason: reason.trim() }),
    onSuccess: done,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/users/${userId}/restrictions/${id}`, { method: "DELETE", reason: reason.trim() }),
    onSuccess: done,
  });
  const error = add.error ?? revoke.error;
  const code = error instanceof AdminHttpError ? error.message : "";

  return (
    <Card title={t("title")}>
      {canEdit ? (
        <div className={s.row} style={{ marginBottom: history.length ? 12 : 0 }}>
          <select className={s.select} value={kind} onChange={(e) => setKind(e.target.value as HubRestrictionKind)} aria-label={t("kind")}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{t(`kinds.${k}`)}</option>
            ))}
          </select>
          <select className={s.select} value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label={t("term")}>
            {TERMS.map((h) => (
              <option key={h} value={h}>{t(`terms.h${h}`)}</option>
            ))}
          </select>
          <button type="button" className={s.btnDanger} onClick={() => { add.reset(); revoke.reset(); setReason(""); setPending({ add: true }); }}>
            {t("apply")}
          </button>
        </div>
      ) : null}
      {history.length === 0 ? (
        <p className={cx(s.muted, s.small)}>{t("none")}</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
          {history.map((r) => (
            <li key={r.id} className={s.row} style={{ alignItems: "flex-start" }}>
              <div className={s.grow}>
                <div className={s.row}>
                  <Badge tone={r.active ? "bad" : undefined}>{t(`kinds.${r.kind}`)}</Badge>
                  <span className={cx(s.muted, s.small)}>
                    {shortDate(r.createdAt, lang)} - {r.until ? shortDate(r.until, lang) : t("terms.h0")}
                    {r.revokedAt ? ` · ${t("revoked", { name: r.revokedBy ?? "?" })}` : ""}
                  </span>
                </div>
                <div className={s.small} style={{ overflowWrap: "anywhere" }}>{r.reason}{r.createdBy ? <span className={s.muted}> · {r.createdBy}</span> : null}</div>
              </div>
              {canEdit && r.active ? (
                <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => { add.reset(); revoke.reset(); setReason(""); setPending({ revoke: r.id }); }}>
                  {t("lift")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Confirm
        open={!!pending}
        danger={!!pending && "add" in pending}
        text={
          <>
            {pending && "add" in pending ? t("confirmAdd", { kind: t(`kinds.${kind}`), term: t(`terms.h${hours}`) }) : t("confirmLift")}
            <input className={s.input} style={{ width: "100%", marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t("reason")} aria-label={t("reason")} />
            {error ? <p className={s.errText}>{t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.generic")}</p> : null}
          </>
        }
        confirmLabel={pending && "add" in pending ? t("apply") : t("lift")}
        busy={add.isPending || revoke.isPending || reason.trim().length < 3}
        onConfirm={() => (pending && "add" in pending ? add.mutate() : pending && revoke.mutate(pending.revoke))}
        onCancel={() => setPending(null)}
      />
    </Card>
  );
}
