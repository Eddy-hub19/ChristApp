"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Badge, Card, QueryState, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Decor = { snow: boolean; garland: boolean };

/** Сезонное оформление для всех пользователей. */
export default function DecorSection() {
  const t = useTranslations("adminHub.content");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hub", "decor"], queryFn: () => hubFetch<Decor>("/admin/decor") });
  const save = useMutation({
    mutationFn: (next: Decor) => hubFetch<Decor>("/admin/decor", { method: "PUT", body: next }),
    onSuccess: (data) => {
      qc.setQueryData(["admin-hub", "decor"], data);
      void qc.invalidateQueries({ queryKey: ["app-status"] });
    },
  });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={2} />;
  return (
    <div className={s.cols2}>
      {(["snow", "garland"] as const).map((k) => (
        <Card key={k} title={t(`${k}.n`)} actions={<Badge tone={d[k] ? "ok" : undefined}>{d[k] ? t("on") : t("off")}</Badge>}>
          <p className={cx(s.muted, s.small)}>{t(`${k}.d`)}</p>
          <button type="button" className={cx(s.btn, s.btnSm)} disabled={save.isPending} onClick={() => save.mutate({ ...d, [k]: !d[k] })}>{d[k] ? t("turnOff") : t("turnOn")}</button>
        </Card>
      ))}
      {save.isError ? <p className={s.errText} role="alert">{t("failed")}</p> : null}
    </div>
  );
}
