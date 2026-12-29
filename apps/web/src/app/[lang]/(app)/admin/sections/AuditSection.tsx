"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { hubFetch, qs, type AuditItem, type Paged } from "@/lib/queries/adminHubQueries";
import { Badge, Card, DataTable, Drawer, Pager, QueryState, ago, cx, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

const PAGE_SIZE = 25;
const json = (v: unknown) => (v === null || v === undefined ? "—" : JSON.stringify(v, null, 2));

/** Журнал административных действий. Только чтение: записи нельзя изменить даже на уровне БД. */
export default function AuditSection() {
  const t = useTranslations("adminHub.audit");
  const lang = useLocale();
  const [actor, setActor] = useState("");
  const [what, setWhat] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AuditItem | null>(null);
  const a = useDebounced(actor.trim());
  const w = useDebounced(what.trim());
  const q = useQuery({
    queryKey: ["admin-hub", "audit", "all", { a, w, page }],
    queryFn: () => hubFetch<Paged<AuditItem>>(`/admin/audit${qs({ actor: a, path: w, page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const field = (value: string, set: (v: string) => void, label: string) => (
    <label className={s.searchWrap}>
      <Search size={14} aria-hidden />
      <input className={s.input} type="search" value={value} onChange={(e) => { set(e.target.value); setPage(1); }} placeholder={label} aria-label={label} autoComplete="off" />
    </label>
  );
  return (
    <>
      <div className={s.toolbar}>
        {field(actor, setActor, t("actor"))}
        {field(what, setWhat, t("action"))}
      </div>
      <Card flush>
        <QueryState loading={q.isLoading} error={q.isError} empty={!!q.data && q.data.items.length === 0} onRetry={() => void q.refetch()} />
        {q.data && q.data.items.length > 0 ? (
          <div className={s.tableWrap} style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            <DataTable>
              <thead>
                <tr><th>{t("when")}</th><th>{t("who")}</th><th>{t("what")}</th><th>{t("reason")}</th><th>{t("result")}</th></tr>
              </thead>
              <tbody>
                {q.data.items.map((e) => (
                  <tr key={e.id} className={s.clickRow} onClick={() => setOpen(e)}>
                    <td className={s.muted} title={new Date(e.createdAt).toLocaleString()}>{ago(e.createdAt, lang, "")}</td>
                    <td>{e.actorName}</td>
                    <td>
                      <button type="button" className={cx(s.mono, s.ellipsis)} style={{ all: "unset", cursor: "pointer" }} onClick={() => setOpen(e)}>{e.action ?? `${e.method} ${e.path}`}</button>
                    </td>
                    <td className={cx(s.muted, s.ellipsis)}>{e.reason ?? "—"}</td>
                    <td><Badge tone={e.status < 400 ? "ok" : "bad"}>{e.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : null}
        {q.data ? <Pager page={page} pageSize={PAGE_SIZE} total={q.data.total} onPage={setPage} /> : null}
      </Card>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.action ?? ""}>
        {open ? (
          <>
            <dl className={s.kv}>
              <dt>{t("when")}</dt><dd>{new Date(open.createdAt).toLocaleString()}</dd>
              <dt>{t("who")}</dt><dd>{open.actorName}</dd>
              <dt>{t("request")}</dt><dd className={s.mono}>{open.method} {open.path}</dd>
              <dt>{t("target")}</dt><dd className={s.mono}>{[open.targetType, open.targetId].filter(Boolean).join(" ") || "—"}</dd>
              <dt>{t("reason")}</dt><dd>{open.reason ?? "—"}</dd>
              <dt>{t("result")}</dt><dd>{open.status}</dd>
            </dl>
            <Card title={t("before")}><pre className={s.mono} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>{json(open.before)}</pre></Card>
            <Card title={t("after")}><pre className={s.mono} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>{json(open.after)}</pre></Card>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
