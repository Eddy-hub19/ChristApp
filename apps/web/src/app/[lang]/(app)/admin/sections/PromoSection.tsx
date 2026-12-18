"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Plus, Search, Trash2, Users } from "lucide-react";
import { AdminHttpError } from "@/lib/queries/adminQueries";
import { hubFetch, qs, type Paged, type PromoRow, type PromoTotals, type PromoRedemptions } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Confirm, Drawer, Pager, Person, QueryState, cx, fmt, shortDate, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

const STATUSES = ["all", "active", "inactive", "expired", "exhausted"] as const;
const TONE = { active: "ok", inactive: undefined, expired: "warn", exhausted: "warn" } as const;
const PAGE_SIZE = 25;
const genCode = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
};

type Draft = { id?: string; code: string; rewardType: "rubies" | "emeralds"; amount: string; maxUses: string; expiresAt: string; note: string };
const EMPTY: Draft = { code: "", rewardType: "rubies", amount: "10", maxUses: "", expiresAt: "", note: "" };

export default function PromoSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<PromoRow | null>(null);
  const [viewing, setViewing] = useState<PromoRow | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const q = useDebounced(search.trim());

  const list = useQuery({
    queryKey: ["admin-hub", "promo", { q, status, page }],
    queryFn: () => hubFetch<Paged<PromoRow> & { totals: PromoTotals }>(`/admin/promo-codes${qs({ search: q, status: status === "all" ? "" : status, page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin-hub", "promo"] });

  const save = useMutation({
    mutationFn: (d: Draft) => {
      const body = {
        maxUses: d.maxUses.trim() ? Number(d.maxUses) : null,
        expiresAt: d.expiresAt ? new Date(`${d.expiresAt}T23:59:59`).toISOString() : null,
        note: d.note.trim() || null,
      };
      return d.id
        ? hubFetch(`/admin/promo-codes/${d.id}`, { method: "PATCH", body })
        : hubFetch("/admin/promo-codes", { method: "POST", body: { ...body, code: d.code, rewardType: d.rewardType, amount: Number(d.amount) } });
    },
    onSuccess: () => {
      setDraft(null);
      refresh();
    },
  });
  const toggle = useMutation({ mutationFn: (p: PromoRow) => hubFetch(`/admin/promo-codes/${p.id}`, { method: "PATCH", body: { active: !p.active } }), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (p: PromoRow) => hubFetch(`/admin/promo-codes/${p.id}`, { method: "DELETE" }),
    onSuccess: () => {
      setRemoving(null);
      refresh();
    },
  });

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {}
  };
  const msg = (e: unknown) => {
    if (!(e instanceof AdminHttpError)) return String(e);
    if (e.status === 429) return t("c.rateLimited");
    if (/code_exists/.test(e.message)) return t("promo.errExists");
    if (/promo_used/.test(e.message)) return t("promo.errUsed");
    if (/invalid_code/.test(e.message)) return t("promo.errCode");
    return e.message || String(e.status);
  };
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const validDraft = !!draft && (draft.id || /^[A-Za-z0-9_-]{3,32}$/.test(draft.code)) && Number.isInteger(Number(draft.amount)) && Number(draft.amount) >= 1 && Number(draft.amount) <= 10000 && (!draft.maxUses.trim() || (Number.isInteger(Number(draft.maxUses)) && Number(draft.maxUses) >= 1));

  return (
    <>
      <div className={s.toolbar}>
        <label className={s.searchWrap}>
          <Search size={14} aria-hidden />
          <input className={s.input} type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("promo.code")} aria-label={t("c.search")} />
        </label>
        <div className={s.chips} role="group">
          {STATUSES.map((id) => (
            <button key={id} type="button" className={s.chip} aria-pressed={status === id} onClick={() => { setStatus(id); setPage(1); }}>
              {id === "all" ? t("c.all") : t(`promo.s.${id}`)}
            </button>
          ))}
        </div>
        <span className={s.grow} />
        <button type="button" className={s.btnPrimary} onClick={() => setDraft({ ...EMPTY, code: genCode() })}>
          <Plus size={14} aria-hidden /> {t("promo.new")}
        </button>
      </div>

      {list.data ? (
        <div className={s.promoTotals}>
          <span>{t("promo.codes")}: <b>{fmt(list.data.totals.codes)}</b></span>
          <span>{t("promo.activations")}: <b>{fmt(list.data.totals.activations)}</b></span>
          <span>{t("promo.issuedRubies")}: <b>{fmt(list.data.totals.rubies)}</b></span>
          <span>{t("promo.issuedEmeralds")}: <b>{fmt(list.data.totals.emeralds)}</b></span>
        </div>
      ) : null}

      <Card flush>
        <QueryState loading={list.isLoading} error={list.isError} empty={!!list.data && list.data.items.length === 0} onRetry={() => void list.refetch()} />
        {list.data && list.data.items.length > 0 ? (
          <div className={s.tableWrap} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("promo.code")}</th><th>{t("promo.reward")}</th><th className={s.num}>{t("promo.uses")}</th><th>{t("promo.expires")}</th><th>{t("c.status")}</th><th>{t("promo.note")}</th><th />
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className={s.row} style={{ gap: 6, flexWrap: "nowrap" }}>
                        <span className={s.mono} style={{ fontSize: 13, fontWeight: 600 }}>{p.code}</span>
                        <button type="button" className={cx(s.btn, s.btnIcon, s.btnSm, s.btnGhost)} onClick={() => void copy(p.code)} aria-label={t("c.copy")} title={t("c.copy")}>
                          {copied === p.code ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
                        </button>
                      </span>
                    </td>
                    <td>{p.amount} {t(`promo.${p.rewardType}`)}</td>
                    <td className={s.num}>{p.uses}{p.maxUses !== null ? ` / ${p.maxUses}` : ` / ∞`}</td>
                    <td className={s.muted}>{p.expiresAt ? shortDate(p.expiresAt, lang) : t("promo.noExpiry")}</td>
                    <td><Badge tone={TONE[p.status]}>{t(`promo.s.${p.status}`)}</Badge></td>
                    <td className={cx(s.muted, s.ellipsis)}>{p.note}</td>
                    <td>
                      <span className={s.row} style={{ gap: 4, flexWrap: "nowrap", justifyContent: "flex-end" }}>
                        <button type="button" className={cx(s.btn, s.btnIcon, s.btnSm)} onClick={() => setViewing(p)} aria-label={t("promo.view")} title={t("promo.view")}><Users size={13} aria-hidden /></button>
                        <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => setDraft({ id: p.id, code: p.code, rewardType: p.rewardType, amount: String(p.amount), maxUses: p.maxUses === null ? "" : String(p.maxUses), expiresAt: p.expiresAt ? p.expiresAt.slice(0, 10) : "", note: p.note ?? "" })}>{t("c.edit")}</button>
                        <button type="button" className={cx(s.btn, s.btnSm)} disabled={toggle.isPending} onClick={() => toggle.mutate(p)}>{p.active ? t("promo.deactivate") : t("promo.activate")}</button>
                        <button type="button" className={cx(s.btnDanger, s.btnIcon, s.btnSm)} onClick={() => setRemoving(p)} aria-label={t("c.delete")}><Trash2 size={13} aria-hidden /></button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {list.data ? <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} /> : null}
      </Card>
      {toggle.error ? <p className={s.errText}>{msg(toggle.error)}</p> : null}

      {draft ? (
        <div className={s.overlay} onMouseDown={(e) => e.target === e.currentTarget && setDraft(null)}>
          <form className={s.dialog} onSubmit={(e) => { e.preventDefault(); if (validDraft) save.mutate(draft); }} style={{ width: "min(520px,100%)" }}>
            <h3 className={s.dialogTitle}>{draft.id ? t("promo.editTitle") : t("promo.new")}</h3>
            <div className={s.formGrid}>
              <label className={s.field} style={{ gridColumn: "1 / -1" }}>
                {t("promo.code")}
                <span className={s.row} style={{ flexWrap: "nowrap" }}>
                  <input className={cx(s.input, s.mono)} value={draft.code} disabled={!!draft.id} maxLength={32} onChange={(e) => set({ code: e.target.value.toUpperCase() })} />
                  {!draft.id ? <button type="button" className={s.btn} onClick={() => set({ code: genCode() })}>{t("promo.generate")}</button> : null}
                </span>
              </label>
              <label className={s.field}>
                {t("promo.reward")}
                <select className={s.select} value={draft.rewardType} disabled={!!draft.id} onChange={(e) => set({ rewardType: e.target.value as Draft["rewardType"] })}>
                  <option value="rubies">{t("promo.rubies")}</option>
                  <option value="emeralds">{t("promo.emeralds")}</option>
                </select>
              </label>
              <label className={s.field}>
                {t("promo.amount")}
                <input className={s.input} type="number" min={1} max={10000} value={draft.amount} disabled={!!draft.id} onChange={(e) => set({ amount: e.target.value })} />
              </label>
              <label className={s.field}>
                {t("promo.maxUses")}
                <input className={s.input} type="number" min={1} value={draft.maxUses} placeholder={t("promo.unlimited")} onChange={(e) => set({ maxUses: e.target.value })} />
              </label>
              <label className={s.field}>
                {t("promo.expires")}
                <input className={s.input} type="date" value={draft.expiresAt} onChange={(e) => set({ expiresAt: e.target.value })} />
              </label>
              <label className={s.field} style={{ gridColumn: "1 / -1" }}>
                {t("promo.note")}
                <input className={s.input} value={draft.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} />
              </label>
            </div>
            {draft.id ? <p className={cx(s.muted, s.small)} style={{ margin: 0 }}>{t("promo.lockedNote")}</p> : null}
            {save.error ? <p className={s.errText}>{msg(save.error)}</p> : null}
            <div className={s.dialogActions}>
              <button type="button" className={s.btn} onClick={() => setDraft(null)}>{t("c.cancel")}</button>
              <button type="submit" className={s.btnPrimary} disabled={!validDraft || save.isPending}>{draft.id ? t("c.save") : t("c.create")}</button>
            </div>
          </form>
        </div>
      ) : null}

      <Drawer open={!!viewing} onClose={() => setViewing(null)} title={viewing ? <span className={s.mono} style={{ fontSize: 14, fontWeight: 600 }}>{viewing.code}</span> : null}>
        {viewing ? <Redemptions promo={viewing} lang={lang} /> : null}
      </Drawer>

      <Confirm open={!!removing} danger text={<>{removing ? t("promo.deleteConfirm", { code: removing.code }) : null}{remove.error ? <p className={s.errText}>{msg(remove.error)}</p> : null}</>} confirmLabel={t("c.delete")} busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing)} onCancel={() => { setRemoving(null); remove.reset(); }} />
    </>
  );
}

/** Кто и когда активировал код; постранично, новые сверху. */
function Redemptions({ promo, lang }: { promo: PromoRow; lang: string }) {
  const t = useTranslations("adminHub");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["admin-hub", "promo", "redemptions", promo.id, page],
    queryFn: () => hubFetch<PromoRedemptions>(`/admin/promo-codes/${promo.id}/redemptions${qs({ page, pageSize: 20 })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  return (
    <>
      <div className={s.promoTotals}>
        <span>{t("promo.reward")}: <b>{promo.amount} {t(`promo.${promo.rewardType}`)}</b></span>
        <span>{t("promo.uses")}: <b>{promo.uses}{promo.maxUses !== null ? ` / ${promo.maxUses}` : ""}</b></span>
        <span>{t("promo.issued")}: <b>{fmt(promo.uses * promo.amount)} {t(`promo.${promo.rewardType}`)}</b></span>
      </div>
      <Card flush>
        <QueryState loading={q.isLoading} error={q.isError} empty={!!q.data && q.data.items.length === 0} onRetry={() => void q.refetch()} rows={4} />
        {q.data && q.data.items.length > 0 ? (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th>{t("promo.who")}</th><th>{t("promo.when")}</th></tr>
              </thead>
              <tbody>
                {q.data.items.map((r) => (
                  <tr key={r.userId}>
                    <td><Person id={r.userId} name={r.name ?? r.userId.slice(0, 8)} handle={r.handle ?? undefined} avatarUrl={r.avatarUrl} /></td>
                    <td className={s.muted}>{new Date(r.at).toLocaleString(lang === "ua" ? "uk" : lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {q.data ? <Pager page={page} pageSize={20} total={q.data.total} onPage={setPage} /> : null}
      </Card>
    </>
  );
}
