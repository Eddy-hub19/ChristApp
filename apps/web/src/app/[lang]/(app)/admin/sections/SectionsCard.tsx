"use client";

import { useTranslations } from "next-intl";
import type { AnalyticsData } from "@/lib/queries/adminHubQueries";
import { BarList, Card, QueryState, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

/** Сколько разных людей пользовалось разделом за период. */
export default function SectionsCard({ data }: { data: AnalyticsData | undefined }) {
  const t = useTranslations("adminHub.an");
  return (
    <Card title={t("sections")}>
      {!data ? (
        <QueryState loading rows={3} />
      ) : data.sections.length === 0 ? (
        <p className={cx(s.muted, s.small)}>{t("collecting")}</p>
      ) : (
        <BarList rows={data.sections.map((x) => ({ label: t.has(`section.${x.section}`) ? t(`section.${x.section}`) : x.section, value: x.users }))} />
      )}
    </Card>
  );
}
