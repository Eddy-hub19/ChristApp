"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import SkinPreview from "@/components/FlockMiniGame/FlockSkinPreview";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { WINTER_SKIN_IDS } from "@/lib/rubies";
import { Badge, Card, QueryState } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Settings = { enabled: boolean; off: number[]; prices: Record<number, number> };
const KEY = ["admin-hub", "winter-skins"];

/** Коллекция «Зимняя сказка 2027»: продажа всей коллекции и отдельных скинов, цены (одни на обе игры). */
export default function AdminWinterSkinsCard() {
  const t = useTranslations("adminHub.winterSkins");
  const flock = useTranslations("flock");
  const qc = useQueryClient();
  const canManage = useAdminAccess().can("economy.manage");
  const q = useQuery({ queryKey: KEY, queryFn: () => hubFetch<Settings>("/admin/winter-skins"), staleTime: 10_000 });
  const [draft, setDraft] = useState<Settings | null>(null);
  const save = useMutation({
    mutationFn: (body: Settings) => hubFetch<Settings>("/admin/winter-skins", { method: "PUT", body }),
    onSuccess: (next) => {
      qc.setQueryData(KEY, next);
      setDraft(null);
    },
  });
  const v = draft ?? q.data;
  const invalid = !!v && WINTER_SKIN_IDS.some((id) => !Number.isInteger(v.prices[id]) || v.prices[id] < 1 || v.prices[id] > 100_000);

  return (
    <>
      <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} />
      {v ? (
        <Card
          title={t("title")}
          actions={canManage ? (
            <button type="button" className={s.btnPrimary} disabled={!draft || invalid || save.isPending} onClick={() => draft && save.mutate(draft)}>
              {t("save")}
            </button>
          ) : undefined}
        >
          <div className={s.row}>
            <label>
              <input type="checkbox" checked={v.enabled} disabled={!canManage} onChange={(e) => setDraft({ ...v, enabled: e.target.checked })} /> {t("collection")}
            </label>
            <Badge tone={v.enabled ? "ok" : "bad"}>{t(v.enabled ? "selling" : "stopped")}</Badge>
          </div>
          {WINTER_SKIN_IDS.map((id) => (
            <div key={id} className={s.row}>
              <SkinPreview skinId={id} size={44} />
              <label>
                <input type="checkbox" checked={!v.off.includes(id)} disabled={!canManage} onChange={(e) => setDraft({ ...v, off: e.target.checked ? v.off.filter((x) => x !== id) : [...v.off, id] })} />{" "}
                {flock(`skins.${id}`)}
              </label>
              <input type="number" min={1} max={100000} step={1} aria-label={t("price")} value={Number.isNaN(v.prices[id]) ? "" : v.prices[id]} disabled={!canManage} onChange={(e) => setDraft({ ...v, prices: { ...v.prices, [id]: e.target.value === "" ? NaN : Number(e.target.value) } })} />
              <span>{t("price")}</span>
            </div>
          ))}
          <p>{t("note")}</p>
        </Card>
      ) : null}
    </>
  );
}
