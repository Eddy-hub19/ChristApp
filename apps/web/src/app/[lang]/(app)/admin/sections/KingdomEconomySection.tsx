"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { subLabel } from "@/components/KingdomGame/campaign/campaignArcs";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Badge, Card, DataTable, QueryState, shortDate } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import AdminWinterSkinsCard from "./AdminWinterSkinsCard";

type Group = "skin" | "ocean" | "upgrade" | "item" | "fun" | "vip" | "reward";
type Overview = {
  items: { key: string; group: Group; def: number; min: number; max: number; value: number }[];
  rewardTotal: number;
  rewardTarget: number;
  history: { id: string; key: string; oldValue: number; newValue: number; actor: string; createdAt: string }[];
};

const GROUPS: Group[] = ["skin", "ocean", "upgrade", "item", "fun", "vip", "reward"];

/** Экономика Sheep Kingdom: цены магазина, награды кампании и история изменений. Значения хранит и проверяет сервер. */
export default function KingdomEconomySection() {
  const t = useTranslations("adminHub.economy");
  const root = useTranslations();
  const lang = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-hub", "kingdom-economy"], queryFn: () => hubFetch<Overview>("/admin/kingdom-economy"), staleTime: 10_000 });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const canManage = useAdminAccess().can("economy.manage");
  const [allRewards, setAllRewards] = useState(false);
  const d = q.data;

  const save = useMutation({
    mutationFn: (changes: Record<string, number>) => hubFetch<Overview>("/admin/kingdom-economy", { method: "PUT", body: { changes } }),
    onSuccess: (next) => {
      qc.setQueryData(["admin-hub", "kingdom-economy"], next);
      setDraft({});
    },
  });

  const label = (key: string) => {
    const [kind, id] = key.split(":");
    if (kind === "skin") return root(`flock.skins.${id}`);
    if (kind === "ocean") return root(`kingdom.shop.skinName.${id}`);
    if (kind === "fun") return root(`kingdom.shop.funNames.${id}`);
    if (kind === "speed") return t("speed", { n: id });
    if (kind === "body") return t(id === "1" ? "bodySlim" : "bodyStrong");
    if (kind === "reward") return id === "secret" ? t("secret") : t("chapter", { n: subLabel(Number(id)) });
    return t(kind);
  };

  const items = d?.items ?? [];
  const valueOf = (key: string, value: number) => (draft[key] === undefined ? value : Number(draft[key]));
  const changed = items.filter((i) => draft[i.key] !== undefined && valueOf(i.key, i.value) !== i.value);
  const invalid = changed.some((i) => draft[i.key].trim() === "" || !Number.isInteger(valueOf(i.key, i.value)) || valueOf(i.key, i.value) < i.min || valueOf(i.key, i.value) > i.max);
  const total = items.filter((i) => i.group === "reward").reduce((a, i) => a + valueOf(i.key, i.value), 0);
  const rewardsBroken = !!d && changed.some((i) => i.group === "reward") && total !== d.rewardTarget;
  const unit = (g: Group) => (g === "vip" ? t("emeralds") : t("rubies"));

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} />
      <AdminWinterSkinsCard />
      {d ? (
        <>
          <Card
            title={t("title")}
            actions={canManage ? (
              <button type="button" className={s.btnPrimary} disabled={!changed.length || invalid || rewardsBroken || save.isPending} onClick={() => save.mutate(Object.fromEntries(changed.map((i) => [i.key, valueOf(i.key, i.value)])))}>
                {t("save", { n: changed.length })}
              </button>
            ) : undefined}
          >
            <div className={s.row}>
              <span>{t("total")}</span>
              <Badge tone={total === d.rewardTarget ? "ok" : "bad"}>
                {total} / {d.rewardTarget}
              </Badge>
              {changed.length ? (
                <button type="button" className={s.btn} onClick={() => setDraft({})}>
                  {t("cancel")}
                </button>
              ) : null}
            </div>
            {rewardsBroken ? <p className={s.muted}>{t("totalMismatch", { need: d.rewardTarget })}</p> : null}
            {save.isError ? <p role="alert">{t("error")}</p> : null}
          </Card>
          {GROUPS.map((g) => {
            const list = items.filter((i) => i.group === g && (g !== "reward" || allRewards || i.value > 0 || draft[i.key] !== undefined));
            return (
              <Card
                key={g}
                title={`${t(`groups.${g}`)} · ${unit(g)}`}
                actions={
                  g === "reward" ? (
                    <button type="button" className={s.btn} aria-pressed={allRewards} onClick={() => setAllRewards((v) => !v)}>
                      {t(allRewards ? "onlyPaid" : "allChapters")}
                    </button>
                  ) : undefined
                }
              >
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8 }}>
                  {list.map((i) => (
                    <label key={i.key} className={s.field}>
                      <span>
                        {label(i.key)}
                        {i.value !== i.def ? ` · ${t("default", { n: i.def })}` : ""}
                      </span>
                      <input className={s.input} readOnly={!canManage} type="number" inputMode="numeric" min={i.min} max={i.max} step={1} value={draft[i.key] ?? i.value} onChange={(e) => setDraft((v) => ({ ...v, [i.key]: e.target.value }))} />
                    </label>
                  ))}
                </div>
              </Card>
            );
          })}
          <Card title={t("history")} flush>
            {d.history.length === 0 ? (
              <p className={s.muted} style={{ padding: 12 }}>
                {t("noHistory")}
              </p>
            ) : (
              <div className={s.tableWrap}>
                <DataTable>
                  <thead>
                    <tr>
                      <th>{t("when")}</th>
                      <th>{t("who")}</th>
                      <th>{t("what")}</th>
                      <th>{t("was")}</th>
                      <th>{t("now")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.history.map((h) => (
                      <tr key={h.id}>
                        <td>{shortDate(h.createdAt, lang)}</td>
                        <td>{h.actor}</td>
                        <td>{label(h.key)}</td>
                        <td>{h.oldValue}</td>
                        <td>{h.newValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
