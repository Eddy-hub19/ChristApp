"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { BIBLE_BOOKS } from "@/lib/bibleBooks";
import { hubFetch, type AdminBibleStats } from "@/lib/queries/adminHubQueries";
import { AreaChart, BarList, Card, QueryState, Stat, cx, fmt } from "../hub/ui";
import s from "../hub/hub.module.scss";

export default function BibleSection() {
  const t = useTranslations("adminHub.content");
  const lang = useLocale() as "ru" | "ua" | "en";
  const q = useQuery({ queryKey: ["admin-hub", "bible-stats"], queryFn: () => hubFetch<AdminBibleStats>("/admin/bible-stats"), staleTime: 60_000 });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const name = (id: string) => BIBLE_BOOKS.find((b) => b.id === id)?.names[lang] ?? id;
  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("reads30")} value={fmt(d.days.reduce((a, x) => a + x.reads, 0))} />
      </div>
      <div className={s.cols2}>
        <Card title={t("readsByDay")}>{d.days.length ? <AreaChart data={d.days.map((x) => ({ label: x.day, value: x.reads }))} /> : <p className={cx(s.muted, s.small)}>{t("noReads")}</p>}</Card>
        <Card title={t("topBooks")}>{d.books.length ? <BarList rows={d.books.map((x) => ({ label: name(x.bookId), value: x.reads }))} /> : <p className={cx(s.muted, s.small)}>{t("noReads")}</p>}</Card>
      </div>
      <p className={cx(s.muted, s.small)}>{t("bibleNote")}</p>
    </>
  );
}
