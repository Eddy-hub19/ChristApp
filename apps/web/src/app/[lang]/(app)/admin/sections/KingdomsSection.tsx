"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Eye, Search, Trophy } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { hubFetch, qs, type KingdomRow, type KingdomStats, type Paged } from "@/lib/queries/adminHubQueries";
import { BarList, Badge, Card, Drawer, Pager, Person, QueryState, Stat, ago, cx, shortDate, useDebounced, DataTable } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { KingdomDiagnosticsCard, KingdomServer } from "./KingdomServer";

const PAGE_SIZE = 20;
const CHAPTERS = Array.from({ length: 31 }, (_, i) => i + 1);

export default function KingdomsSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const canObserve = useAdminAccess().can("games.manage");
  const observeLink = (code: string) => (
    <Link className={cx(s.btn, s.btnSm)} href={`/admin/observe/${code}`} onClick={(e) => e.stopPropagation()}>
      <Eye size={12} aria-hidden />
      {t("king.observe")}
    </Link>
  );
  const [search, setSearch] = useState("");
  const [chapter, setChapter] = useState("");
  const [mode, setMode] = useState("");
  const [activity, setActivity] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<KingdomRow | null>(null);
  const [copied, setCopied] = useState(false);
  const q = useDebounced(search.trim());

  const stats = useQuery({ queryKey: ["admin-hub", "kingdom-stats"], queryFn: () => hubFetch<KingdomStats>("/admin/kingdoms/stats"), staleTime: 60_000 });
  const list = useQuery({
    queryKey: ["admin-hub", "kingdoms", { q, chapter, mode, activity, page }],
    queryFn: () => hubFetch<Paged<KingdomRow>>(`/admin/kingdoms${qs({ search: q, chapter, mode, activity, page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
  });
  const st = stats.data;
  const f = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const people = (k: KingdomRow) => [k.owner, ...(k.guest ? [k.guest] : [])];
  const nm = (u: { nickname: string | null; username: string }) => u.nickname?.trim() || u.username;
  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("king.total")} value={st?.total} loading={stats.isLoading} />
        <Stat label={t("king.live")} value={st?.live} loading={stats.isLoading} dot />
        <Stat label={t("king.week")} value={st?.activeWeek} loading={stats.isLoading} />
        <Stat label={t("king.solo")} value={st?.solo} loading={stats.isLoading} />
        <Stat label={t("king.coop")} value={st?.coop} loading={stats.isLoading} />
        <Stat label={t("king.done")} value={st?.campaignDone} loading={stats.isLoading} />
      </div>

      <KingdomServer />

      <div className={s.cols3}>
        <Card title={t("king.title")} flush>
          <div className={s.cardBody}>
            <div className={s.toolbar}>
              <label className={s.searchWrap}>
                <Search size={14} aria-hidden />
                <input className={s.input} type="search" value={search} onChange={(e) => f(setSearch)(e.target.value)} placeholder={t("king.search")} aria-label={t("c.search")} />
              </label>
              <select className={s.select} value={chapter} onChange={(e) => f(setChapter)(e.target.value)} aria-label={t("king.allChapters")}>
                <option value="">{t("king.allChapters")}</option>
                {CHAPTERS.map((n) => <option key={n} value={n}>{t("king.chapter", { n })}</option>)}
              </select>
              <select className={s.select} value={mode} onChange={(e) => f(setMode)(e.target.value)} aria-label={t("king.allModes")}>
                <option value="">{t("king.allModes")}</option>
                <option value="solo">{t("king.solo")}</option>
                <option value="coop">{t("king.coop")}</option>
              </select>
              <select className={s.select} value={activity} onChange={(e) => f(setActivity)(e.target.value)} aria-label={t("king.a.all")}>
                <option value="">{t("king.a.all")}</option>
                <option value="live">{t("king.a.live")}</option>
                <option value="week">{t("king.a.week")}</option>
                <option value="stale">{t("king.a.stale")}</option>
              </select>
            </div>
          </div>
          <QueryState loading={list.isLoading} error={list.isError} empty={!!list.data && list.data.items.length === 0} onRetry={() => void list.refetch()} />
          {list.data && list.data.items.length > 0 ? (
            <div className={s.tableWrap} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
              <DataTable>
                <thead>
                  <tr>
                    <th>{t("king.name")}</th><th>{t("king.owner")}</th><th>{t("king.mode")}</th><th className={s.num}>{t("king.chapterShort")}</th>
                    <th className={s.num}>{t("king.residents")}</th><th className={s.num}>{t("king.buildings")}</th><th>{t("king.created")}</th><th>{t("king.activity")}</th>{canObserve ? <th aria-label={t("king.observe")} /> : null}
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((k) => (
                    <tr key={k.id} className={s.clickRow} onClick={() => setOpen(k)}>
                      <td>
                        <span className={s.twoLine}>
                          <span className={s.ellipsis}>{k.name || t("king.noName")} {k.campaignDone ? <Trophy size={12} aria-label={t("king.done")} style={{ color: "var(--a-warn)", verticalAlign: "-1px" }} /> : null}</span>
                          <span className={cx(s.mono, s.muted)}>{k.id}</span>
                        </span>
                      </td>
                      <td><Person id={k.owner.id} name={nm(k.owner)} handle={k.owner.username} avatarUrl={k.owner.avatarUrl} /></td>
                      <td><Badge tone={k.mode === "solo" ? undefined : "accent"}>{k.mode === "solo" ? t("king.solo") : `${t("king.coop")}${k.guest ? " · 2" : ""}`}</Badge></td>
                      <td className={s.num}>{k.chapter}</td>
                      <td className={s.num}>{k.residents}</td>
                      <td className={s.num}>{k.buildings}</td>
                      <td className={s.muted}>{shortDate(k.createdAt, lang)}</td>
                      <td>{k.live ? <Badge tone="ok"><span className={s.dot} />{t("king.a.live")}</Badge> : <span className={cx(s.muted, s.small)}>{ago(k.updatedAt, lang, "")}</span>}</td>
                      {canObserve ? <td>{observeLink(k.id)}</td> : null}
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          ) : null}
          {list.data ? <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} /> : null}
        </Card>

        <Card title={t("king.byChapter")}>
          {st ? <BarList rows={st.byChapter.map((c) => ({ label: t("king.chapter", { n: c.chapter }), value: c.count }))} /> : <QueryState loading={stats.isLoading} error={stats.isError} rows={4} />}
          <p className={cx(s.muted, s.small)} style={{ margin: "10px 0 0" }}>{t("king.liveNote")}</p>
                  </Card>
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={<strong>{open ? open.name || t("king.noName") : ""}</strong>}>
        {open ? (
          <>
            <div className={s.row}>
              <Badge tone={open.mode === "solo" ? undefined : "accent"}>{open.mode === "solo" ? t("king.solo") : t("king.coop")}</Badge>
              {open.live ? <Badge tone="ok"><span className={s.dot} />{t("king.a.live")}</Badge> : null}
              {open.campaignDone ? <Badge tone="warn"><Trophy size={11} aria-hidden />{t("king.done")}</Badge> : null}
              {canObserve ? observeLink(open.id) : null}
            </div>
            <dl className={s.kv}>
              <dt>{t("king.code")}</dt>
              <dd className={s.row}><span className={s.mono}>{open.id}</span><button type="button" className={cx(s.btn, s.btnSm)} onClick={() => void copy(open.id)}>{copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}{copied ? t("c.copied") : t("c.copy")}</button></dd>
              <dt>{t("king.chapterShort")}</dt><dd>{open.chapter}</dd>
              <dt>{t("king.created")}</dt><dd>{shortDate(open.createdAt, lang)}</dd>
              <dt>{t("king.activity")}</dt><dd>{ago(open.updatedAt, lang, "")}</dd>
            </dl>
            <div className={s.statGrid}>
              <Stat label={t("king.residents")} value={open.residents} />
              <Stat label={t("king.buildings")} value={open.buildings} />
              <Stat label={t("king.players")} value={open.players} />
            </div>
            <Card title={t("king.members")}>
              <div className={s.grid}>
                {people(open).map((p, i) => (
                  <div key={p.id} className={s.row}>
                    <Person id={p.id} name={nm(p)} handle={p.username} avatarUrl={p.avatarUrl} size={32} />
                    {i === 0 ? <Badge tone="accent">{t("king.owner")}</Badge> : null}
                  </div>
                ))}
              </div>
            </Card>
            <KingdomDiagnosticsCard code={open.id} />
            <p className={cx(s.muted, s.small)} style={{ margin: 0 }}>{t("king.readonly")}</p>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
