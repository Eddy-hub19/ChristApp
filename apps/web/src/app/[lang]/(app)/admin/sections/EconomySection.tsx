"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { hubFetch, qs, type AdminLedger } from "@/lib/queries/adminHubQueries";
import { Card, DataTable, Pager, Person, QueryState, ago, cx, fmt, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

/** Валюты: все начисления и списания из журналов рубинов и изумрудов. */
export default function EconomySection() {
  const t = useTranslations("adminHub.economyHub");
  const lang = useLocale();
  const [currency, setCurrency] = useState<"ruby" | "emerald">("ruby");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim(), 400);
  const q = useQuery({ queryKey: ["admin-hub", "ledger", currency, term, reason, page], queryFn: () => hubFetch<AdminLedger>(`/admin/ledger${qs({ currency, q: term, reason, page })}`) });
  const d = q.data;
  return (
    <>
      <div className={s.toolbar}>
        <select className={s.input} value={currency} onChange={(e) => { setCurrency(e.target.value as "ruby" | "emerald"); setReason(""); setPage(1); }} aria-label={t("currency")}>
          <option value="ruby">{t("ruby")}</option>
          <option value="emerald">{t("emerald")}</option>
        </select>
        <input className={s.input} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("searchUser")} aria-label={t("searchUser")} />
        <select className={s.input} value={reason} onChange={(e) => { setReason(e.target.value); setPage(1); }} aria-label={t("reason")}>
          <option value="">{t("allReasons")}</option>
          {[...new Set([...(d?.summary.map((x) => x.reason) ?? []), ...(reason ? [reason] : [])])].map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>
      {d?.summary.length ? (
        <Card title={t("summary")} flush>
          <DataTable>
            <thead>
              <tr>
                <th>{t("reason")}</th>
                <th>{t("operations")}</th>
                <th>{t("total")}</th>
              </tr>
            </thead>
            <tbody>
              {d.summary.map((x) => (
                <tr key={x.reason}>
                  <td className={s.mono}>{x.reason}</td>
                  <td>{fmt(x.count)}</td>
                  <td>{signed(x.sum)}</td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Card>
      ) : null}
      <Card title={t("ledger")} flush>
        <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />
        {d && d.items.length === 0 ? <p className={cx(s.muted, s.small)} style={{ padding: "12px 14px", margin: 0 }}>{t("noOperations")}</p> : null}
        {d && d.items.length > 0 ? (
          <>
            <DataTable>
              <thead>
                <tr>
                  <th>{t("user")}</th>
                  <th>{t("change")}</th>
                  <th>{t("balance")}</th>
                  <th>{t("reason")}</th>
                  <th>{t("when")}</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((x) => (
                  <tr key={x.id}>
                    <td><Person id={x.user.id} name={x.user.nickname || x.user.username} handle={x.user.username} avatarUrl={x.user.avatarUrl} /></td>
                    <td>{signed(x.delta)}</td>
                    <td>{fmt(x.balanceAfter)}</td>
                    <td style={{ overflowWrap: "anywhere" }}>
                      <span className={s.mono}>{x.reason}</span>
                      {x.note || x.byAdmin ? <div className={cx(s.muted, s.small)}>{[x.byAdmin ? t("byAdmin") : "", x.note ?? ""].filter(Boolean).join(" · ")}</div> : null}
                    </td>
                    <td>{ago(x.createdAt, lang, "")}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <Pager page={d.page} pageSize={d.pageSize} total={d.total} onPage={setPage} />
          </>
        ) : null}
      </Card>
    </>
  );
}
