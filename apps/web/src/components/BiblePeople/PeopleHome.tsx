"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronLeft, Search } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PEOPLE } from "@/content/biblePeople/catalog";
import type { PeopleLang } from "@/content/biblePeople/types";
import Portrait from "./Portrait";
import { statusOf } from "./progress";
import { filterPeople, type PeopleFilter } from "./search";
import { useProgress } from "./useProgress";
import s from "./BiblePeople.module.scss";

export default function PeopleHome() {
  const t = useTranslations("biblePeople");
  const lang = useLocale() as PeopleLang;
  const { progress, ready } = useProgress();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const list = filterPeople(PEOPLE, query, filter);
  const done = PEOPLE.filter((p) => statusOf(progress[p.id]) === "done").length;

  return (
    <div className={s.page}>
      <header className={s.header}>
        <Link href="/bible?tab=study" className={s.back} aria-label={t("back")}>
          <ChevronLeft size={22} aria-hidden />
        </Link>
        <h1>{t("title")}</h1>
      </header>

      <div className={s.progress}>
        <span>{ready ? t("studied", { done, total: PEOPLE.length }) : "\u00a0"}</span>
        <div role="progressbar" aria-label={t("title")} aria-valuemin={0} aria-valuemax={PEOPLE.length} aria-valuenow={done}>
          <i style={{ width: `${(done / PEOPLE.length) * 100}%` }} />
        </div>
      </div>

      <label className={s.search}>
        <Search size={18} aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
      </label>

      <div className={s.filters} role="group">
        {(["all", "old", "new"] as const).map((key) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {t(`filter.${key}`)}
          </button>
        ))}
      </div>

      {list.length ? (
        <ul className={s.grid}>
          {list.map((p) => {
            const status = statusOf(progress[p.id]);
            return (
              <li key={p.id}>
                <Link href={`/bible/people/${p.id}`} className={s.card}>
                  <Portrait spec={p.portrait} className={s.cardArt} />
                  {status !== "new" ? (
                    <span className={s.badge} data-status={status}>
                      {status === "done" ? <Check size={13} aria-hidden /> : null}
                      {t(`status.${status}`)}
                    </span>
                  ) : null}
                  <span className={s.cardBody}>
                    <b>{p.name[lang]}</b>
                    <small>{p.tagline[lang]}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={s.empty}>{t("empty")}</p>
      )}
    </div>
  );
}
