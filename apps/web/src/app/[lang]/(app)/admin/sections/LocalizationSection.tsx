"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { coverage, type Dict } from "../localization";
import { Card, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

const LANGS = ["ru", "ua", "en"] as const;
type Lang = (typeof LANGS)[number];

async function load() {
  const read = async (l: Lang) => {
    const [app, admin] = await Promise.all([import(`../../../../../../messages/${l}.json`), import(`../../../../../../messages/admin/${l}.json`)]);
    const merged: Dict = { ...(app.default as Dict), adminHub: admin.default };
    return [l, merged] as const;
  };
  return coverage(Object.fromEntries(await Promise.all(LANGS.map(read))) as Record<Lang, Dict>);
}

/** Переводы интерфейса: чего не хватает в RU, UA и EN. Тексты правятся в репозитории. */
export default function LocalizationSection() {
  const t = useTranslations("adminHub.content");
  const q = useQuery({ queryKey: ["admin-hub", "localization"], queryFn: load, staleTime: Infinity });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={3} />;
  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("keys")} value={d.total} />
        {LANGS.map((l) => (
          <Stat key={l} label={t("missing", { lang: l.toUpperCase() })} value={d.missing[l].length} />
        ))}
      </div>
      {LANGS.filter((l) => d.missing[l].length).map((l) => (
        <Card key={l} title={t("missing", { lang: l.toUpperCase() })}>
          <div className={s.mono} style={{ maxHeight: 320, overflow: "auto", overflowWrap: "anywhere" }}>
            {d.missing[l].slice(0, 500).map((k) => (
              <div key={k}>{k}</div>
            ))}
          </div>
        </Card>
      ))}
      <p className={cx(s.muted, s.small)}>{t("localizationNote")}</p>
    </>
  );
}
