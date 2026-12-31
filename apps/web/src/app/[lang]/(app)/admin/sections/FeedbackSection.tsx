"use client";

import { useDeferredValue, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CATEGORIES, FACES, fileUrl, PRIORITIES, SECTIONS, STATUSES, type Category, type FeedbackFile, type Priority, type Section, type Status } from "@/lib/feedback";
import { hubFetch, qs, type Paged } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { Badge, Card, Pager, Person, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

type Item = { id: string; category: Category; text: string; status: Status; priority: Priority; note: string; reply: string; notifiedAt: string | null };
type Row = {
  id: string;
  createdAt: string;
  rating: number | null;
  section: Section | "";
  updateVersion: number | null;
  appVersion: string;
  readAt: string | null;
  archivedAt: string | null;
  user: { id: string; username: string; nickname: string | null; avatarUrl: string | null };
  items: Item[];
  attachments: FeedbackFile[];
};
type Stats = { total: number; unread: number; ideas: number; bugs: number; done: number; rating: number | null };

const KEY = ["admin-hub", "feedback"] as const;

function ItemEditor({ item, manage }: { item: Item; manage: boolean }) {
  const t = useTranslations("adminHub.feedback");
  const tf = useTranslations("feedback");
  const qc = useQueryClient();
  const [note, setNote] = useState(item.note);
  const [reply, setReply] = useState(item.reply);
  const invalidate = () => qc.invalidateQueries({ queryKey: KEY });
  const patch = useMutation({ mutationFn: (body: Partial<Item>) => hubFetch(`/admin/feedback/items/${item.id}`, { method: "PATCH", body }), onSettled: invalidate });
  const notify = useMutation({ mutationFn: () => hubFetch(`/admin/feedback/items/${item.id}/notify`, { method: "POST" }), onSettled: invalidate });

  return (
    <div style={{ borderTop: "1px solid color-mix(in srgb, currentColor 12%, transparent)", padding: "10px 0" }}>
      <div className={s.row}>
        <Badge tone="accent">{tf(`categories.${item.category}`)}</Badge>
        <select className={s.select} value={item.status} disabled={!manage || patch.isPending} onChange={(e) => patch.mutate({ status: e.target.value as Status })} aria-label={t("status")}>
          {STATUSES.map((x) => (
            <option key={x} value={x}>
              {tf(`statuses.${x}`)}
            </option>
          ))}
        </select>
        <select className={s.select} value={item.priority} disabled={!manage || patch.isPending} onChange={(e) => patch.mutate({ priority: e.target.value as Priority })} aria-label={t("priority")}>
          {PRIORITIES.map((x) => (
            <option key={x} value={x}>
              {t(`priorities.${x}`)}
            </option>
          ))}
        </select>
        {manage && item.status === "done" ? (
          <button type="button" className={cx(s.btn, s.btnSm)} disabled={Boolean(item.notifiedAt) || notify.isPending} onClick={() => notify.mutate()}>
            {t(item.notifiedAt ? "notified" : "notify")}
          </button>
        ) : null}
      </div>
      <p style={{ margin: "8px 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.text}</p>
      {manage ? (
        <details>
          <summary className={cx(s.small, s.muted)}>
            {t("noteAndReply")}
            {item.note || item.reply ? " •" : ""}
          </summary>
          <label className={s.field}>
            <span>{t("note")}</span>
            <textarea className={s.textarea} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <label className={s.field}>
            <span>{t("reply")}</span>
            <textarea className={s.textarea} rows={2} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />
          </label>
          <button type="button" className={cx(s.btn, s.btnSm, s.btnPrimary)} disabled={patch.isPending || (note === item.note && reply === item.reply)} onClick={() => patch.mutate({ note, reply })}>
            {t("save")}
          </button>
        </details>
      ) : null}
      {patch.isError || notify.isError ? <p className={s.errText}>{t("failed")}</p> : null}
    </div>
  );
}

export default function FeedbackSection() {
  const t = useTranslations("adminHub.feedback");
  const tf = useTranslations("feedback");
  const lang = useLocale();
  const qc = useQueryClient();
  const { can } = useAdminAccess();
  const manage = can("feedback.manage");
  const [filter, setFilter] = useState({ q: "", view: "all", category: "", status: "", priority: "", section: "", rating: "", sort: "new" });
  const [page, setPage] = useState(1);
  const q = useDeferredValue(filter.q);
  const params = { ...filter, q, page };

  const stats = useQuery({ queryKey: [...KEY, "stats"], queryFn: () => hubFetch<Stats>("/admin/feedback/stats"), refetchInterval: 60_000 });
  const list = useQuery({ queryKey: [...KEY, "list", params], queryFn: () => hubFetch<Paged<Row>>(`/admin/feedback${qs(params)}`), refetchInterval: 60_000, placeholderData: (previous) => previous });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; read?: boolean; archived?: boolean }) => hubFetch(`/admin/feedback/${id}`, { method: "PATCH", body }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  const set = (patch: Partial<typeof filter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const select = (name: keyof typeof filter, label: string, options: readonly (readonly [string, string])[]) => (
    <select className={s.select} value={filter[name]} onChange={(e) => set({ [name]: e.target.value })} aria-label={label}>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );
  const date = new Intl.DateTimeFormat(lang === "ua" ? "uk" : lang, { dateStyle: "medium", timeStyle: "short" });
  const d = stats.data;

  return (
    <>
      <div className={s.statGrid}>
        <Stat label={t("total")} value={d?.total} loading={stats.isLoading} />
        <Stat label={t("unread")} value={d?.unread} loading={stats.isLoading} />
        <Stat label={t("ideas")} value={d?.ideas} loading={stats.isLoading} />
        <Stat label={t("bugs")} value={d?.bugs} loading={stats.isLoading} />
        <Stat label={t("done")} value={d?.done} loading={stats.isLoading} />
        <Stat label={t("rating")} value={d ? (d.rating === null ? "—" : d.rating.toFixed(1)) : undefined} loading={stats.isLoading} />
      </div>

      <div className={s.toolbar}>
        <input className={s.input} type="search" value={filter.q} maxLength={80} placeholder={t("search")} aria-label={t("search")} onChange={(e) => set({ q: e.target.value })} />
        {select("view", t("view"), [["all", t("viewAll")], ["unread", t("viewUnread")], ["archived", t("viewArchived")]])}
        {select("category", t("category"), [["", t("anyCategory")], ...CATEGORIES.map((x) => [x, tf(`categories.${x}`)] as const)])}
        {select("status", t("status"), [["", t("anyStatus")], ...STATUSES.map((x) => [x, tf(`statuses.${x}`)] as const)])}
        {select("priority", t("priority"), [["", t("anyPriority")], ...PRIORITIES.map((x) => [x, t(`priorities.${x}`)] as const)])}
        {select("section", t("section"), [["", t("anySection")], ...SECTIONS.map((x) => [x, tf(`sections.${x}`)] as const)])}
        {select("rating", t("rating"), [["", t("anyRating")], ...FACES.map((face, i) => [String(i + 1), face] as const)])}
        {select("sort", t("sort"), [["new", t("sortNew")], ["old", t("sortOld")], ["rating_low", t("sortLow")], ["rating_high", t("sortHigh")]])}
      </div>

      <QueryState loading={list.isLoading} error={list.isError} onRetry={() => void list.refetch()} rows={4} />
      {list.data && !list.data.items.length ? <p className={s.muted}>{t("empty")}</p> : null}
      {list.data?.items.map((f) => (
        <Card
          key={f.id}
          title={<Person id={f.user.id} name={f.user.nickname || f.user.username} handle={f.user.username} avatarUrl={f.user.avatarUrl} size={34} />}
          actions={
            manage ? (
              <div className={s.row}>
                <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => update.mutate({ id: f.id, read: !f.readAt })}>
                  {t(f.readAt ? "markUnread" : "markRead")}
                </button>
                <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => update.mutate({ id: f.id, archived: !f.archivedAt })}>
                  {t(f.archivedAt ? "restore" : "archive")}
                </button>
              </div>
            ) : null
          }
        >
          <div className={cx(s.row, s.small, s.muted)}>
            {!f.readAt ? <Badge tone="warn">{t("newBadge")}</Badge> : null}
            <span>{date.format(new Date(f.createdAt))}</span>
            {f.rating ? <span aria-label={tf(`faces.${f.rating}`)}>{FACES[f.rating - 1]}</span> : null}
            {f.section ? <Badge>{tf(`sections.${f.section}`)}</Badge> : null}
            {f.updateVersion ? <span>{t("update", { version: f.updateVersion })}</span> : null}
            {f.appVersion ? <span>{t("appVersion", { version: f.appVersion })}</span> : null}
          </div>
          {f.items.map((item) => (
            <ItemEditor key={item.id} item={item} manage={manage} />
          ))}
          {f.attachments.length ? (
            <div className={s.row}>
              {f.attachments.map((a) => (
                <a key={a.id} href={fileUrl(a.url)} target="_blank" rel="noreferrer" title={a.category ? tf(`categories.${a.category}`) : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fileUrl(a.url)} alt={tf("screenshot")} width={72} height={72} style={{ objectFit: "cover", borderRadius: 8 }} loading="lazy" />
                </a>
              ))}
            </div>
          ) : null}
        </Card>
      ))}
      {list.data ? <Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} /> : null}
    </>
  );
}
