"use client";

import { useCallback, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Crown, Search, ShieldCheck } from "lucide-react";
import { AdminHttpError, deleteAdminMember } from "@/lib/queries/adminQueries";
import { hubFetch, qs, type HubUser, type HubUserDetail, type Paged } from "@/lib/queries/adminHubQueries";
import AdminMemberRubies from "../AdminMemberRubies";
import AdminFlockMute from "../AdminFlockMute";
import AdminPasswordReset from "../AdminPasswordReset";
import { Badge, Card, Confirm, Drawer, Pager, Person, QueryState, Stat, ago, cx, shortDate, useDebounced, DataTable } from "../hub/ui";
import s from "../hub/hub.module.scss";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import UserRestrictions from "./UserRestrictions";

const FILTERS = ["all", "new", "online", "active", "inactive", "vip", "restricted", "disabled"] as const;
const ROLE_FILTERS = ["staff", "none", "super_admin", "admin", "moderator", "game_master", "support", "developer", "analyst", "tester"] as const;
const SORTS = ["new", "seen", "name"] as const;
const PAGE_SIZE = 25;

const nameOf = (u: { nickname: string | null; username: string }) => u.nickname?.trim() || u.username;

export default function UsersSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("new");
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useDebounced(search.trim());

  const list = useQuery({
    queryKey: ["admin-hub", "users", { q, filter, sort, page, role, from, to }],
    queryFn: () => hubFetch<Paged<HubUser>>(`/admin/users${qs({ search: q, filter: filter === "all" ? "" : filter, sort, page, pageSize: PAGE_SIZE, role, from, to })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  return (
    <>
      <div className={s.toolbar}>
        <label className={s.searchWrap}>
          <Search size={14} aria-hidden />
          <input className={s.input} type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("users.search")} aria-label={t("c.search")} autoComplete="off" spellCheck={false} />
        </label>
        <select className={s.select} value={sort} onChange={(e) => { setSort(e.target.value as (typeof SORTS)[number]); setPage(1); }} aria-label={t("users.s.new")}>
          {SORTS.map((id) => (
            <option key={id} value={id}>
              {t(`users.s.${id}`)}
            </option>
          ))}
        </select>
        <select className={s.select} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label={t("users.role")}>
          <option value="">{t("users.anyRole")}</option>
          {ROLE_FILTERS.map((id) => (
            <option key={id} value={id}>
              {id === "staff" || id === "none" ? t(`users.r.${id}`) : t(`roles.name.${id}`)}
            </option>
          ))}
        </select>
        <label className={cx(s.row, s.small, s.muted)} style={{ gap: 4 }}>
          {t("users.regFrom")}
          <input className={s.input} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        </label>
        <label className={cx(s.row, s.small, s.muted)} style={{ gap: 4 }}>
          {t("users.regTo")}
          <input className={s.input} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </label>
        <div className={s.chips} role="group">
          {FILTERS.map((id) => (
            <button key={id} type="button" className={s.chip} aria-pressed={filter === id} onClick={() => { setFilter(id); setPage(1); }}>
              {t(`users.f.${id}`)}
            </button>
          ))}
        </div>
      </div>

      <Card flush>
        <QueryState loading={list.isLoading} error={list.isError} empty={!!list.data && list.data.items.length === 0} onRetry={() => void list.refetch()} />
        {list.data && list.data.items.length > 0 ? (
          <div className={s.tableWrap} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            <DataTable>
              <thead>
                <tr>
                  <th>{t("users.user")}</th>
                  <th>Email</th>
                  <th>{t("users.id")}</th>
                  <th>{t("users.registered")}</th>
                  <th>{t("users.lastSeen")}</th>
                  <th>{t("users.role")}</th>
                  <th>{t("users.account")}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((u) => (
                  <tr key={u.id} className={s.clickRow} onClick={() => setOpenId(u.id)}>
                    <td>
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpenId(u.id); }} style={{ all: "unset", cursor: "pointer", minWidth: 0 }} aria-label={`${t("users.open")}: ${nameOf(u)}`}>
                        <Person id={u.id} name={nameOf(u)} handle={u.username} avatarUrl={u.avatarUrl} />
                      </button>
                    </td>
                    <td className={cx(s.ellipsis, s.muted)}>{u.email}</td>
                    <td className={s.mono}>{u.id.slice(0, 8)}</td>
                    <td className={s.muted}>{shortDate(u.createdAt, lang)}</td>
                    <td>
                      {u.online ? <Badge tone="ok"><span className={s.dot} />{t("users.online")}</Badge> : <span className={cx(s.muted, s.small)}>{ago(u.lastSeenAt, lang, t("c.never"))}</span>}
                    </td>
                    <td>
                      <span className={s.row} style={{ gap: 4, flexWrap: "nowrap" }}>
                        {u.role !== "user" ? <Badge tone="accent"><ShieldCheck size={11} aria-hidden />{t(`roles.name.${u.role}`)}</Badge> : <span className={cx(s.muted, s.small)}>{t("users.userRole")}</span>}
                        {u.isVip ? <Badge tone="warn"><Crown size={11} aria-hidden />VIP</Badge> : null}
                      </span>
                    </td>
                    <td>
                      {!u.isActive ? (
                        <Badge tone="bad">{t("users.disabled")}</Badge>
                      ) : u.restrictions.length ? (
                        <span className={s.row} style={{ gap: 4, flexWrap: "nowrap" }}>
                          {u.restrictions.map((k) => <Badge key={k} tone="bad">{t(`users.restrict.kinds.${k}`)}</Badge>)}
                        </span>
                      ) : (
                        <Badge tone="ok">{t("users.enabled")}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        ) : null}
        {list.data ? <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} /> : null}
      </Card>

      <UserDrawer id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function UserDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<null | "vip" | "tester" | "delete">(null);
  const [copied, setCopied] = useState(false);
  const [reason, setReason] = useState("");
  const { can } = useAdminAccess();
  const detail = useQuery({ queryKey: ["admin-hub", "user", id], queryFn: () => hubFetch<HubUserDetail>(`/admin/users/${id}`), enabled: !!id, staleTime: 10_000 });
  const u = detail.data;
  const done = useCallback(() => {
    setConfirm(null);
    void qc.invalidateQueries({ queryKey: ["admin-hub", "users"] });
    void qc.invalidateQueries({ queryKey: ["admin-hub", "user", id] });
  }, [qc, id]);
  const vip = useMutation({
    mutationFn: (next: boolean) => hubFetch(`/admin/members/${id}/vip`, { method: "POST", body: { vip: next }, reason: reason.trim() }),
    onSuccess: () => {
      setReason("");
      done();
    },
  });
  const testerQ = useQuery({ queryKey: ["admin-hub", "user-tester", id], queryFn: () => hubFetch<{ tester: boolean }>(`/admin/kingdom-testers/members/${id}`), enabled: !!id && can("games.view") });
  const isTester = testerQ.data?.tester === true;
  const tester = useMutation({
    mutationFn: (next: boolean) => hubFetch(`/admin/kingdom-testers/members/${id}`, { method: "POST", body: { tester: next } }),
    onSuccess: () => {
      done();
      void qc.invalidateQueries({ queryKey: ["admin-hub", "user-tester", id] });
      void qc.invalidateQueries({ queryKey: ["admin-hub", "kingdom-testers"] });
    },
  });
  const del = useMutation({
    mutationFn: () => deleteAdminMember(id as string),
    onSuccess: () => {
      done();
      onClose();
    },
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id ?? "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <Drawer open={!!id} onClose={onClose} title={u ? <Person id={u.id} name={nameOf(u)} handle={u.username} avatarUrl={u.avatarUrl} size={32} /> : <span className={s.skeleton} style={{ width: 140, display: "block" }} />}>
      <QueryState loading={detail.isLoading} error={detail.isError} onRetry={() => void detail.refetch()} />
      {u && id ? (
        <>
          <div className={s.row}>
            {u.online ? <Badge tone="ok"><span className={s.dot} />{t("users.online")}</Badge> : <Badge>{t("users.offline")}</Badge>}
            {u.isVip ? <Badge tone="warn"><Crown size={11} aria-hidden />VIP</Badge> : null}
            {u.role !== "user" ? <Badge tone="accent">{t(`roles.name.${u.role}`)}</Badge> : null}
            {u.isActive ? <Badge tone="ok">{t("users.enabled")}</Badge> : <Badge tone="bad">{t("users.disabled")}</Badge>}
          </div>
          <dl className={s.kv}>
            <dt>Email</dt><dd>{u.email}</dd>
            <dt>{t("users.id")}</dt>
            <dd className={s.row}><span className={s.mono}>{u.id}</span><button type="button" className={cx(s.btn, s.btnSm)} onClick={() => void copy()}>{copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}{copied ? t("c.copied") : t("users.copyId")}</button></dd>
            <dt>{t("users.registered")}</dt><dd>{shortDate(u.createdAt, lang)}</dd>
            <dt>{t("users.lastSeen")}</dt><dd>{u.online ? t("c.now") : ago(u.lastSeenAt, lang, t("c.never"))}</dd>
            <dt>Bio</dt><dd className={u.bio ? undefined : s.muted}>{u.bio || t("users.noBio")}</dd>
          </dl>
          <div className={s.statGrid}>
            <Stat label={t("users.messages")} value={u.counts.messages} />
            <Stat label={t("users.kingdoms")} value={u.counts.kingdoms} />
            <Stat label={t("users.devices")} value={u.counts.pushDevices} />
            <Stat label={t("users.promos")} value={u.counts.promos} />
            <Stat label={t("users.rubies")} value={u.wallet.rubies} />
            <Stat label={t("users.emeralds")} value={u.wallet.emeralds} />
            <Stat label={t("users.streak")} value={u.streakCount} />
            <Stat label={t("users.bible")} value={u.bibleChaptersRead} />
            <Stat label={t("users.quiz")} value={`${u.quizWins} / ${u.quizGames}`} />
          </div>

          {u.flock ? (
            <Card title={t("users.flockStats")}>
              <dl className={s.kv}>
                <dt>{t("users.flockGames")}</dt><dd>{u.flock.games}</dd>
                <dt>{t("users.flockBest")}</dt><dd>{u.flock.bestMass}</dd>
                <dt>{t("users.flockEaten")}</dt><dd>{u.flock.eaten}</dd>
                <dt>{t("users.flockTop")}</dt><dd>{Math.round(u.flock.topSeconds / 60)}</dd>
                <dt>{t("users.flockColiseum")}</dt><dd>{u.flock.coliseumWins}</dd>
              </dl>
            </Card>
          ) : null}

          <Card title={`${t("users.achievements")} (${u.achievements.length})`}>
            {u.achievements.length === 0 ? (
              <p className={cx(s.muted, s.small)}>{t("users.noAchievements")}</p>
            ) : (
              <div className={s.chips}>
                {u.achievements.map((a) => (
                  <Badge key={`${a.game}:${a.key}`}>
                    <span title={shortDate(a.createdAt, lang)}>{a.game === "flock" ? t("users.gameFlock") : t("users.gameKingdom")}: {a.key}</span>
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          <UserRestrictions userId={id} history={u.restrictionHistory} canEdit={can("users.moderate") && u.role !== "super_admin"} onChanged={done} />

          {u.adminHistory ? (
            <Card title={t("users.history")}>
              {u.adminHistory.length === 0 ? (
                <p className={cx(s.muted, s.small)}>{t("users.noHistory")}</p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
                  {u.adminHistory.map((h) => (
                    <li key={h.id} className={s.small} style={{ overflowWrap: "anywhere" }}>
                      <span className={s.muted}>{shortDate(h.createdAt, lang)} · {h.actorName} · </span>
                      <span className={s.mono}>{h.action ?? "-"}</span>
                      {h.status >= 400 ? <Badge tone="bad">{h.status}</Badge> : null}
                      {h.reason ? <span className={s.muted}> · {h.reason}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          <Card title={t("users.tools")}>
            <div className={s.row} style={{ marginBottom: 12 }}>
              {can("users.premium") ? (
              <button type="button" className={u.isVip ? s.btn : s.btnPrimary} onClick={() => setConfirm("vip")}>
                <Crown size={14} aria-hidden /> {u.isVip ? t("users.revokeVip") : t("users.grantVip")}
              </button>
              ) : null}
              {can("games.manage") ? (
              <button type="button" role="switch" aria-checked={isTester} className={isTester ? s.btnPrimary : s.btn} disabled={!testerQ.data || tester.isPending} onClick={() => setConfirm("tester")}>
                {t("testers.toggle")}: {t(isTester ? "testers.on" : "testers.off")}
              </button>
              ) : null}
            </div>
            {/* Существующие инструменты (рубины/изумруды, мут, ссылка на сброс пароля) используются как есть. */}
            <div className={s.grid}>
              {can("economy.view") ? <AdminMemberRubies memberId={id} readOnly={!can("economy.manage")} /> : null}
              {can("users.moderate") ? <AdminFlockMute memberId={id} /> : null}
              {can("users.moderate") ? <AdminPasswordReset memberId={id} /> : null}
            </div>
          </Card>

          {u.role === "user" && can("users.delete") ? (
            <Card title={t("users.danger")}>
              <button type="button" className={s.btnDanger} onClick={() => setConfirm("delete")}>
                {t("users.deleteBtn")}
              </button>
              {del.error ? <p className={s.errText}>{t("users.deleteFail")}{del.error instanceof AdminHttpError ? ` (${del.error.status})` : ""}</p> : null}
            </Card>
          ) : null}

          <Confirm
            open={confirm === "vip"}
            text={
              <>
                {t(u.isVip ? "users.vipConfirmOff" : "users.vipConfirmOn", { name: nameOf(u) })}
                <input className={s.input} style={{ width: "100%", marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t("roles.reason")} aria-label={t("roles.reason")} />
                {vip.error ? <p className={s.errText}>{t("roles.failed")}</p> : null}
              </>
            }
            confirmLabel={u.isVip ? t("users.revokeVip") : t("users.grantVip")}
            busy={vip.isPending || !reason.trim()}
            onConfirm={() => vip.mutate(!u.isVip)}
            onCancel={() => setConfirm(null)}
          />
          <Confirm
            open={confirm === "tester"}
            text={t(isTester ? "testers.confirmOff" : "testers.confirmOn", { name: nameOf(u) })}
            confirmLabel={t(isTester ? "testers.revoke" : "testers.grant")}
            busy={tester.isPending}
            onConfirm={() => tester.mutate(!isTester)}
            onCancel={() => setConfirm(null)}
          />
          <Confirm
            open={confirm === "delete"}
            danger
            text={t("users.deleteConfirm", { name: nameOf(u), username: u.username })}
            confirmLabel={t("users.deleteYes")}
            busy={del.isPending}
            onConfirm={() => del.mutate()}
            onCancel={() => setConfirm(null)}
          />
        </>
      ) : null}
    </Drawer>
  );
}
