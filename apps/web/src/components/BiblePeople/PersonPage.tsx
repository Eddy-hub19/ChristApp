"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { personById } from "@/content/biblePeople/catalog";
import { loadPerson } from "@/content/biblePeople/load";
import { refHref, refLabel } from "@/content/biblePeople/refs";
import type { PeopleLang, Person, Ref, SourceKind } from "@/content/biblePeople/types";
import Portrait from "./Portrait";
import PersonQuiz from "./PersonQuiz";
import { withOpened, withQuizResult } from "./progress";
import { useProgress } from "./useProgress";
import ShareButton from "@/components/ShareButton/ShareButton";
import { sharePaths } from "@/lib/share/links";
import s from "./BiblePeople.module.scss";

const SECTIONS = ["biography", "context", "family", "timeline", "character", "lessons", "related", "passages", "quiz"] as const;
const GROUPS = ["parents", "siblings", "spouses", "children", "other"] as const;

export default function PersonPage({ id }: { id: string }) {
  const t = useTranslations("biblePeople");
  const lang = useLocale() as PeopleLang;
  const entry = personById(id)!;
  const { progress, ready, update } = useProgress();
  const [person, setPerson] = useState<Person | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);
  /** Где читали: после перехода к стиху и «назад» возвращаемся на то же место. */
  const scrollKey = `biblePeople:scroll:${id}`;
  /** Читалка по этому параметру возвращает кнопкой «назад» сюда. */
  const suffix = `&from=${id}`;

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadPerson(id, lang).then(
      (p) => alive && setPerson(p),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [id, lang]);

  useEffect(() => {
    if (ready) update((all) => withOpened(all, id));
  }, [ready, id, update]);

  const loaded = person !== null;
  useEffect(() => {
    if (!loaded) return;
    const saved = Number(sessionStorage.getItem(scrollKey));
    if (saved) scroller.current?.scrollTo({ top: saved });
    // только при первой загрузке этого персонажа, не при смене языка
  }, [loaded, scrollKey]);

  const remember = () => sessionStorage.setItem(scrollKey, String(scroller.current?.scrollTop ?? 0));
  const goTo = (section: string) => document.getElementById(`sec-${section}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const refs = (list: Ref[]) =>
    list.length ? (
      <span className={s.refs}>
        {list.map((r) => (
          <Link key={r} href={`${refHref(r)}${suffix}`} className={s.ref} onClick={remember}>
            {refLabel(r, lang)}
          </Link>
        ))}
      </span>
    ) : null;

  const kind = (k: SourceKind) => (
    <span className={s.kind} data-kind={k}>
      {t(`kind.${k}`)}
    </span>
  );

  const section = (key: (typeof SECTIONS)[number], children: ReactNode) => (
    <section id={`sec-${key}`} className={s.section}>
      <h2>{t(`section.${key}`)}</h2>
      {children}
    </section>
  );

  const header = (
    <header className={s.header}>
      <Link href="/bible/people" className={s.back} aria-label={t("back")}>
        <ChevronLeft size={22} aria-hidden />
      </Link>
      <h1>{entry.name[lang]}</h1>
      <ShareButton path={sharePaths.person(id)} title={entry.name[lang]} />
    </header>
  );

  if (!person) {
    return (
      <div className={s.page}>
        {header}
        <p className={s.empty} role="status">
          {failed ? t("loadError") : t("loading")}
        </p>
      </div>
    );
  }

  const { data, text } = person;
  const audio = data.audio?.[lang];

  return (
    <div className={s.page} ref={scroller}>
      {header}

      <div className={s.hero}>
        <Portrait spec={entry.portrait} className={s.heroArt} />
        <p className={s.tagline}>{entry.tagline[lang]}</p>
        {data.meaning && text.meaning ? (
          <div className={s.block}>
            <h3>{t("meaning")}</h3>
            <p>{text.meaning}</p>
            {refs(data.meaning.refs)}
          </div>
        ) : null}
        <p className={s.summary}>{text.summary}</p>
        {audio ? <audio controls preload="none" src={audio} className={s.audio} /> : null}
      </div>

      <nav className={s.nav} aria-label={t("contents")}>
        {SECTIONS.filter((k) => k === "quiz" || data[k].length).map((k) => (
          <button key={k} type="button" onClick={() => goTo(k)}>
            {t(`section.${k}`)}
          </button>
        ))}
      </nav>

      {section(
        "biography",
        data.biography.map((b) => (
          <article key={b.id} className={s.block}>
            <h3>{text.biography[b.id].title}</h3>
            <p>{text.biography[b.id].text}</p>
            {refs(b.refs)}
          </article>
        )),
      )}

      {section(
        "context",
        data.context.map((c) => (
          <article key={c.id} className={s.block}>
            {kind(c.kind)}
            <h3>{text.context[c.id].title}</h3>
            <p>{text.context[c.id].text}</p>
            {refs(c.refs)}
          </article>
        )),
      )}

      {data.family.length
        ? section(
            "family",
            <div className={s.family}>
              {GROUPS.map((g) => {
                const members = data.family.filter((f) => f.group === g);
                return members.length ? (
                  <div key={g} className={s.block}>
                    <h3>{t(`family.${g}`)}</h3>
                    {members.map((f) => (
                      <div key={f.id} className={s.member}>
                        <b>{text.family[f.id].name}</b>
                        <p>{text.family[f.id].note}</p>
                        {refs(f.refs)}
                      </div>
                    ))}
                  </div>
                ) : null;
              })}
            </div>,
          )
        : null}

      {section(
        "timeline",
        <>
          <div className={s.keys}>
            <h3>{t("keyEvents")}</h3>
            {data.timeline
              .filter((e) => e.key)
              .map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    setOpen(e.id);
                    document.getElementById(`ev-${e.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  {text.timeline[e.id].title}
                </button>
              ))}
          </div>
          <ol className={s.timeline}>
            {data.timeline.map((e) => {
              const words = text.timeline[e.id];
              const expanded = open === e.id;
              return (
                <li key={e.id} id={`ev-${e.id}`} data-key={e.key || undefined}>
                  <button type="button" className={s.event} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : e.id)}>
                    <span>
                      {words.when ? <small>{words.when}</small> : null}
                      <b>{words.title}</b>
                    </span>
                    <ChevronDown size={18} aria-hidden />
                  </button>
                  {expanded ? <p className={s.eventText}>{words.text}</p> : null}
                  {refs(e.refs)}
                </li>
              );
            })}
          </ol>
        </>,
      )}

      {section(
        "character",
        data.character.map((c) => (
          <article key={c.id} className={s.block}>
            {kind(c.kind)}
            <h3>{text.character[c.id].title}</h3>
            <p>{text.character[c.id].text}</p>
            {refs(c.refs)}
          </article>
        )),
      )}

      {section(
        "lessons",
        data.lessons.map((l) => (
          <article key={l.id} className={s.block}>
            <span className={s.kind} data-kind={l.type}>
              {t(`lesson.${l.type}`)}
            </span>
            <h3>{text.lessons[l.id].title}</h3>
            <p>{text.lessons[l.id].text}</p>
            {refs(l.refs)}
          </article>
        )),
      )}

      {section(
        "related",
        <ul className={s.related}>
          {data.related.map((r) => {
            const card = personById(r.id);
            const words = text.related[r.id];
            return (
              <li key={r.id} className={s.block}>
                {card ? (
                  <Link href={`/bible/people/${card.id}`} className={s.relatedLink}>
                    <Portrait spec={card.portrait} className={s.relatedArt} />
                    <b>{words.name}</b>
                    <ChevronRight size={18} aria-hidden />
                  </Link>
                ) : (
                  <b>{words.name}</b>
                )}
                <p>{words.note}</p>
                {refs(r.refs)}
              </li>
            );
          })}
        </ul>,
      )}

      {section(
        "passages",
        <ul className={s.passages}>
          {data.passages.map((p) => (
            <li key={p.id}>
              <Link href={`${refHref(p.ref)}${suffix}`} className={s.passage} onClick={remember}>
                <span>
                  <b>{text.passages[p.id].title}</b>
                  <small>{refLabel(p.ref, lang)}</small>
                </span>
                <ChevronRight size={18} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>,
      )}

      {section(
        "quiz",
        <PersonQuiz
          key={id}
          person={person}
          best={progress[id]?.quizTotal ? progress[id].quizBest : undefined}
          onFinish={(score, total) => update((all) => withQuizResult(all, id, score, total))}
          refSuffix={suffix}
          shareId={id}
          shareName={entry.name[lang]}
        />,
      )}
    </div>
  );
}
