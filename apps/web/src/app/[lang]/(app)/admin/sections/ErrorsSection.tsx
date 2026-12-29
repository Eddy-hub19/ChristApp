"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Download, Search } from "lucide-react";
import { hubFetch, qs, type ErrorGroupDetail, type ErrorGroupList } from "@/lib/queries/adminHubQueries";
import { Badge, Card, DataTable, Drawer, Pager, QueryState, Stat, ago, cx, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

const SOURCES = ["api", "web", "ws", "task", "game", "save", "db"] as const;
const LEVELS = ["DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
const PERIODS = [0, 1, 24, 168] as const;
const PAGE_SIZE = 25;

const tone = (level: string) => (level === "FATAL" || level === "ERROR" ? "bad" : level === "WARN" ? "warn" : undefined);

export default function ErrorsSection() {
  const t = useTranslations("adminHub.errors");
  const lang = useLocale();
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("");
  const [level, setLevel] = useState("");
  const [hours, setHours] = useState(24);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState(false);
  const q = useDebounced(search.trim());
  const filters = { search: q, source, level, hours: hours || undefined };

  const list = useQuery({
    queryKey: ["admin-hub", "errors", { ...filters, page }],
    queryFn: () => hubFetch<ErrorGroupList>(`/admin/errors${qs({ ...filters, page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const set = <T,>(apply: (v: T) => void) => (v: T) => {
    apply(v);
    setPage(1);
  };
  const download = async () => {
    setExportFailed(false);
    try {
      const data = await hubFetch(`/admin/errors/export${qs(filters)}`);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `diagnostics-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportFailed(true);
    }
  };

  return (
    <>
      <div className={s.statGrid}>
        {(["FATAL", "ERROR", "WARN"] as const).map((l) => (
          <Stat key={l} label={`${l} · ${t("day")}`} value={list.data ? (list.data.last24h[l] ?? 0) : undefined} loading={list.isLoading} />
        ))}
      </div>

      <div className={s.toolbar}>
        <label className={s.searchWrap}>
          <Search size={14} aria-hidden />
          <input className={s.input} type="search" value={search} onChange={(e) => set(setSearch)(e.target.value)} placeholder={t("search")} aria-label={t("search")} autoComplete="off" spellCheck={false} />
        </label>
        <select className={s.select} value={source} onChange={(e) => set(setSource)(e.target.value)} aria-label={t("source")}>
          <option value="">{t("anySource")}</option>
          {SOURCES.map((v) => (
            <option key={v} value={v}>{t(`sources.${v}`)}</option>
          ))}
        </select>
        <select className={s.select} value={level} onChange={(e) => set(setLevel)(e.target.value)} aria-label={t("level")}>
          <option value="">{t("anyLevel")}</option>
          {LEVELS.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
        <select className={s.select} value={hours} onChange={(e) => set(setHours)(Number(e.target.value))} aria-label={t("period")}>
          {PERIODS.map((v) => (
            <option key={v} value={v}>{t(`periods.h${v}`)}</option>
          ))}
        </select>
        <button type="button" className={s.btn} onClick={() => void download()}>
          <Download size={14} aria-hidden /> {t("export")}
        </button>
      </div>
      {exportFailed ? <p className={s.errText}>{t("exportFailed")}</p> : null}

      <Card flush>
        <QueryState loading={list.isLoading} error={list.isError} empty={!!list.data && list.data.items.length === 0} onRetry={() => void list.refetch()} />
        {list.data && list.data.items.length > 0 ? (
          <div className={s.tableWrap} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            <DataTable>
              <thead>
                <tr>
                  <th>{t("level")}</th>
                  <th>{t("source")}</th>
                  <th>{t("message")}</th>
                  <th>{t("count")}</th>
                  <th>{t("lastSeen")}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((e) => (
                  <tr key={e.id} className={s.clickRow} onClick={() => setOpenId(e.id)}>
                    <td><Badge tone={tone(e.level)}>{e.level}</Badge></td>
                    <td className={s.muted}>{t(`sources.${e.source}`)}</td>
                    <td>
                      <button type="button" className={s.ellipsis} onClick={(ev) => { ev.stopPropagation(); setOpenId(e.id); }} style={{ all: "unset", cursor: "pointer", display: "block", maxWidth: 420, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {e.message}
                      </button>
                    </td>
                    <td>{e.count}</td>
                    <td className={cx(s.muted, s.small)}>{ago(e.lastSeenAt, lang, "-")}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : null}
        {list.data ? <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} /> : null}
      </Card>

      <ErrorDrawer id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function ErrorDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useTranslations("adminHub.errors");
  const lang = useLocale();
  const detail = useQuery({ queryKey: ["admin-hub", "error", id], queryFn: () => hubFetch<ErrorGroupDetail>(`/admin/errors/${id}`), enabled: !!id });
  const e = detail.data;
  const at = (iso: string) => new Date(iso).toLocaleString(lang === "ua" ? "uk" : lang);

  return (
    <Drawer open={!!id} onClose={onClose} title={e ? <span className={s.row}><Badge tone={tone(e.level)}>{e.level}</Badge>{t(`sources.${e.source}`)}</span> : t("message")}>
      <QueryState loading={detail.isLoading} error={detail.isError} onRetry={() => void detail.refetch()} />
      {e ? (
        <>
          <p style={{ margin: 0, overflowWrap: "anywhere" }}>{e.message}</p>
          <dl className={s.kv}>
            <dt>{t("context")}</dt><dd className={s.mono}>{e.context ?? "-"}</dd>
            <dt>{t("count")}</dt><dd>{e.count}</dd>
            <dt>{t("firstSeen")}</dt><dd>{at(e.firstSeenAt)}</dd>
            <dt>{t("lastSeen")}</dt><dd>{at(e.lastSeenAt)}</dd>
          </dl>
          <Card title="Stack trace">
            {e.stack ? <pre className={s.mono} style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11.5 }}>{e.stack}</pre> : <p className={cx(s.muted, s.small)}>{t("noStack")}</p>}
          </Card>
          <Card title={t("occurrences")}>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
              {e.occurrences.map((o, i) => (
                <li key={`${o.at}-${i}`} className={s.small} style={{ overflowWrap: "anywhere" }}>
                  <span className={s.muted}>{at(o.at)}</span>
                  {o.requestId ? <span className={s.mono}> · Request ID {o.requestId}</span> : null}
                  {o.userId ? <span className={s.mono}> · user {o.userId.slice(0, 8)}</span> : null}
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </Drawer>
  );
}
