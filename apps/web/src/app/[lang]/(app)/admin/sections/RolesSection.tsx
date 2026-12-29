"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { useAdminAccess, type AdminRole, type Permission } from "@/lib/queries/adminAccess";
import { hubFetch, qs, type HubUser, type Paged } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Confirm, DataTable, Person, QueryState, cx, useDebounced } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Staff = { user: { id: string; username: string; nickname: string | null; avatarUrl: string | null }; role: AdminRole; locked: boolean };
type RolesData = { roles: { id: AdminRole; permissions: Permission[] }[]; staff: Staff[] };
type Change = { userId: string; name: string; role: AdminRole | null };

/** Сотрудники и их роли. Назначает только тот, у кого есть `roles.manage`; сервер проверяет это сам. */
export default function RolesSection() {
  const t = useTranslations("adminHub.roles");
  const qc = useQueryClient();
  const canManage = useAdminAccess().can("roles.manage");
  const q = useQuery({ queryKey: ["admin-hub", "roles"], queryFn: () => hubFetch<RolesData>("/admin/roles"), staleTime: 15_000 });
  const [search, setSearch] = useState("");
  const found = useDebounced(search.trim());
  const users = useQuery({
    queryKey: ["admin-hub", "roles-search", found],
    queryFn: () => hubFetch<Paged<HubUser>>(`/admin/users${qs({ search: found, pageSize: 5 })}`),
    enabled: canManage && found.length >= 2,
  });
  const [change, setChange] = useState<Change | null>(null);
  const [reason, setReason] = useState("");
  const close = () => {
    setChange(null);
    setReason("");
  };
  const save = useMutation({
    mutationFn: (c: Change) => hubFetch(`/admin/roles/${c.userId}`, { method: "POST", body: { role: c.role }, reason: reason.trim() }),
    onSuccess: () => {
      close();
      setSearch("");
      void qc.invalidateQueries({ queryKey: ["admin-hub", "roles"] });
      void qc.invalidateQueries({ queryKey: ["admin-hub", "users"] });
    },
  });
  const d = q.data;
  if (!d) return <QueryState loading={q.isLoading} error={q.isError} onRetry={() => void q.refetch()} rows={4} />;
  const assignable = d.roles.map((r) => r.id);

  const roleSelect = (userId: string, name: string, current: string) => (
    <select className={s.select} value={current} aria-label={`${t("role")}: ${name}`} onChange={(e) => setChange({ userId, name, role: (e.target.value || null) as AdminRole | null })}>
      <option value="">{t("none")}</option>
      {assignable.map((id) => (
        <option key={id} value={id}>{t(`name.${id}`)}</option>
      ))}
    </select>
  );

  return (
    <>
      {canManage ? (
        <Card title={t("assign")}>
          <label className={s.searchWrap}>
            <Search size={14} aria-hidden />
            <input className={s.input} type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search")} aria-label={t("search")} autoComplete="off" />
          </label>
          {users.data?.items.map((u) => (
            <div key={u.id} className={s.row} style={{ marginTop: 10 }}>
              <span className={s.grow}><Person id={u.id} name={u.nickname?.trim() || u.username} handle={u.username} avatarUrl={u.avatarUrl} /></span>
              {d.staff.some((x) => x.user.id === u.id && x.locked) ? <Badge tone="accent">{t("locked")}</Badge> : roleSelect(u.id, u.username, u.role === "user" ? "" : u.role)}
            </div>
          ))}
        </Card>
      ) : null}

      <Card title={t("staff")} flush>
        <div className={s.tableWrap}>
          <DataTable>
            <thead>
              <tr><th>{t("member")}</th><th>{t("role")}</th></tr>
            </thead>
            <tbody>
              {d.staff.map((x) => {
                const name = x.user.nickname?.trim() || x.user.username;
                return (
                  <tr key={x.user.id}>
                    <td><Person id={x.user.id} name={name} handle={x.user.username} avatarUrl={x.user.avatarUrl} /></td>
                    <td>{canManage && !x.locked ? roleSelect(x.user.id, x.user.username, x.role) : <Badge tone="accent">{t(`name.${x.role}`)}{x.locked ? ` · ${t("locked")}` : ""}</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </div>
      </Card>

      <Card title={t("matrix")}>
        {d.roles.map((r) => (
          <div key={r.id} style={{ marginBottom: 10 }}>
            <strong>{t(`name.${r.id}`)}</strong>
            <div className={cx(s.muted, s.small)}>{r.permissions.filter((p) => p !== "panel.access").map((p) => t(`perm.${p.replace(".", "_")}`)).join(" · ")}</div>
          </div>
        ))}
      </Card>

      <Confirm
        open={!!change}
        danger={change?.role === null}
        text={
          change ? (
            <>
              {change.role ? t("confirmSet", { name: change.name, role: t(`name.${change.role}`) }) : t("confirmRemove", { name: change.name })}
              <input className={s.input} style={{ width: "100%", marginTop: 10 }} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t("reason")} aria-label={t("reason")} />
              {save.error ? <p className={s.errText}>{t("failed")}</p> : null}
            </>
          ) : null
        }
        confirmLabel={t("apply")}
        busy={save.isPending || reason.trim().length < 3}
        onConfirm={() => change && save.mutate(change)}
        onCancel={() => { close(); save.reset(); }}
      />
    </>
  );
}
