"use client";

import { useTranslations, useLocale } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { FACES, feedbackFetch, fileUrl, type MyFeedback } from "@/lib/feedback";
import { CATEGORY_STYLE, useFeedbackError } from "./FeedbackForm";
import s from "./Feedback.module.scss";

export default function MyFeedbackList({ account }: { account: string }) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const errorText = useFeedbackError();
  const query = useQuery({ queryKey: ["feedback", "mine", account], queryFn: () => feedbackFetch<MyFeedback[]>("/mine") });
  const date = new Intl.DateTimeFormat(locale === "ua" ? "uk" : locale, { day: "numeric", month: "long", year: "numeric" });

  if (query.isPending) return <p className={s.privacy}>{t("loading")}</p>;
  if (query.isError) return <p className={s.error}>{errorText(query.error)}</p>;
  if (!query.data.length) return <p className={s.privacy}>{t("mineEmpty")}</p>;

  return (
    <div className={s.form}>
      {query.data.map((f) => (
        <article key={f.id} className={s.history}>
          <header>
            <time dateTime={f.createdAt}>{date.format(new Date(f.createdAt))}</time>
            {f.section ? <span>{t(`sections.${f.section}`)}</span> : null}
            {f.rating ? <span aria-label={t(`faces.${f.rating}`)}>{FACES[f.rating - 1]}</span> : null}
          </header>
          {f.items.map((item) => {
            const { icon: Icon, color } = CATEGORY_STYLE[item.category];
            return (
              <div key={item.id} className={s.historyItem} style={{ "--tone": color } as React.CSSProperties}>
                <span className={s.categoryIcon} title={t(`categories.${item.category}`)}>
                  <Icon size={14} aria-hidden />
                </span>
                <div>
                  <p>{item.text}</p>
                  <span className={s.status} data-status={item.status}>
                    {t(`statuses.${item.status}`)}
                  </span>
                  {item.reply ? (
                    <p className={s.reply}>
                      <b>{t("reply")}</b> {item.reply}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
          {f.attachments.length ? (
            <div className={s.shots}>
              {f.attachments.map((a) => (
                <a key={a.id} className={s.shot} href={fileUrl(a.url)} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fileUrl(a.url)} alt={t("screenshot")} loading="lazy" />
                </a>
              ))}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}
