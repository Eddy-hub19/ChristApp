"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { hubFetch, type AdminRadioTrack } from "@/lib/queries/adminHubQueries";
import { Card, Confirm, DataTable, QueryState, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

const duration = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** Радио: очередь эфира, прослушивания и управление. Треки загружаются на самой странице радио. */
export default function RadioSection() {
  const t = useTranslations("adminHub.content");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hub", "radio-tracks"], queryFn: () => hubFetch<AdminRadioTrack[]>("/api/radio/tracks") });
  const [removing, setRemoving] = useState<AdminRadioTrack | null>(null);
  const act = useMutation({
    mutationFn: (p: { path: string; method: "POST" | "DELETE" }) => hubFetch(`/api/radio${p.path}`, { method: p.method }),
    onSettled: () => {
      setRemoving(null);
      void qc.invalidateQueries({ queryKey: ["admin-hub", "radio-tracks"] });
    },
  });
  return (
    <Card title={t("radio")} flush actions={<div className={s.row}><Link href="/music" className={cx(s.btn, s.btnSm)}>{t("openRadio")}</Link><button type="button" className={cx(s.btn, s.btnSm)} disabled={act.isPending} onClick={() => act.mutate({ path: "/skip", method: "POST" })}>{t("skip")}</button></div>}>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />
      {act.isError ? <p className={s.errText} style={{ padding: "8px 14px" }} role="alert">{t("failed")}</p> : null}
      {q.data && q.data.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noTracks")}</p> : null}
      {q.data && q.data.length > 0 ? (
        <DataTable>
          <thead>
            <tr>
              <th>{t("track")}</th>
              <th>{t("length")}</th>
              <th>{t("listens")}</th>
              <th>{t("likes")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {q.data.map((x) => (
              <tr key={x.id}>
                <td style={{ overflowWrap: "anywhere" }}>{x.title}<div className={cx(s.muted, s.small)}>{x.artist}</div></td>
                <td>{duration(x.durationSec)}</td>
                <td>{fmt(x.listens ?? 0)}</td>
                <td>{fmt(x.likes ?? 0)}</td>
                <td>
                  <div className={s.row}>
                    <button type="button" className={cx(s.btn, s.btnSm)} disabled={act.isPending} onClick={() => act.mutate({ path: `/tracks/${x.id}/play-now`, method: "POST" })}>{t("playNow")}</button>
                    <button type="button" className={cx(s.btn, s.btnSm)} disabled={act.isPending} onClick={() => act.mutate({ path: `/tracks/${x.id}/play-next`, method: "POST" })}>{t("playNext")}</button>
                    <button type="button" className={cx(s.btn, s.btnDanger, s.btnSm)} onClick={() => setRemoving(x)}>{t("delete")}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      ) : null}
      <Confirm open={removing !== null} danger busy={act.isPending} confirmLabel={t("delete")} text={t("confirmTrack", { title: removing?.title ?? "" })} onCancel={() => setRemoving(null)} onConfirm={() => removing && act.mutate({ path: `/tracks/${removing.id}`, method: "DELETE" })} />
    </Card>
  );
}
