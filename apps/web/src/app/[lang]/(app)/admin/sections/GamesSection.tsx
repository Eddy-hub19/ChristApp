"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { hubFetch, type GamesOverview } from "@/lib/queries/adminHubQueries";
import { Card, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

/** Центр «Игры»: кто играет сейчас и сколько людей приходило; у крупных игр - своя страница. */
export default function GamesSection() {
  const t = useTranslations("adminHub.games");
  const q = useQuery({ queryKey: ["admin-hub", "games"], queryFn: () => hubFetch<GamesOverview>("/admin/games"), refetchInterval: 30_000 });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const open = (tab: string) => <Link href={`/admin?tab=${tab}`} className={cx(s.btn, s.btnSm)}>{t("open")}</Link>;

  return (
    <div className={s.cols2}>
      <Card title={t("flock")} actions={open("flock")}>
        <div className={s.statGrid}>
          <Stat label={t("playingNow")} value={d.now.flock} dot />
          <Stat label={t("week")} value={d.reach.flock.week} />
          <Stat label={t("month")} value={d.reach.flock.month} />
          <Stat label={t("everPlayed")} value={d.flockPlayers} />
        </div>
      </Card>
      <Card title="Sheep Kingdom" actions={open("kingdoms")}>
        <div className={s.statGrid}>
          <Stat label={t("playingNow")} value={d.now.kingdom} dot />
          <Stat label={t("week")} value={d.reach.kingdom.week} />
          <Stat label={t("month")} value={d.reach.kingdom.month} />
          <Stat label={t("kingdoms")} value={d.kingdoms} />
        </div>
      </Card>
      <Card title={t("bethlehem")} actions={open("bethlehem")}>
        <div className={s.statGrid}>
          <Stat label={t("onSceneNow")} value={d.now.bethlehem} dot />
          <Stat label={t("gifts")} value={d.bethlehemGifts} />
        </div>
      </Card>
      <Card title={t("others")}>
        <div className={s.statGrid}>
          <Stat label={t("quizPlayers")} value={d.quiz.players} />
          <Stat label={t("quizGames")} value={d.quiz.games} sub={t("quizWins", { count: d.quiz.wins })} />
          <Stat label={t("memorize")} value={d.memorizePlayers} />
          <Stat label={t("puzzleImages")} value={d.puzzleImages} />
        </div>
        <p className={cx(s.small, s.muted)} style={{ margin: "10px 0 0" }}>{t("localNote")}</p>
      </Card>
    </div>
  );
}
