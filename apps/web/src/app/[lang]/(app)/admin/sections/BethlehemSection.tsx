"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { hubFetch, type GamesBethlehem } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import AdminBethlehemSettings from "../AdminBethlehemSettings";
import { AreaChart, BarList, Card, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

/** «Вифлеем»: дары, участники, ограничения и сезонные даты. */
export default function BethlehemSection() {
  const t = useTranslations("adminHub.games");
  const { can } = useAdminAccess();
  const q = useQuery({ queryKey: ["admin-hub", "games-bethlehem"], queryFn: () => hubFetch<GamesBethlehem>("/admin/games/bethlehem"), refetchInterval: 30_000 });
  const d = q.data;
  return (
    <>
      {d ? (
        <>
          <div className={s.statGrid}>
            <Stat label={t("onSceneNow")} value={d.connected} dot />
            <Stat label={t("gifts")} value={d.total} sub={t("hidden", { count: d.hidden })} />
            <Stat label={t("participants")} value={d.participants} />
            <Stat label={t("limit")} value={d.limits.perUser} sub={t("noteLimit", { count: d.limits.noteLength })} />
          </div>
          <div className={s.cols2}>
            <Card title={t("giftsByDay")}>
              {d.perDay.length ? <AreaChart data={d.perDay.map((x) => ({ label: x.day, value: x.c }))} /> : <p className={cx(s.muted, s.small)}>{t("empty")}</p>}
            </Card>
            <Card title={t("giftsByKind")}>
              {d.byKind.length ? <BarList rows={d.byKind.map((x) => ({ label: x.kind, value: x.count }))} /> : <p className={cx(s.muted, s.small)}>{t("empty")}</p>}
            </Card>
          </div>
        </>
      ) : (
        <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} />
      )}
      {can("games.manage") ? <AdminBethlehemSettings /> : null}
    </>
  );
}
