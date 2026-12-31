"use client";

import { useDeferredValue, useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ArchiveRestore, ArrowLeft, Bell, Check, ChevronDown, Hammer, Megaphone, MoreHorizontal, Reply, Send, SlidersHorizontal, X } from "lucide-react";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import ImageViewer from "@/components/ImageViewer/ImageViewer";
import { CATEGORIES, FACES, fileUrl, PRIORITIES, SECTIONS, STATUSES, type Category, type FeedbackFile, type Priority, type Section, type Status } from "@/lib/feedback";
import { hubFetch, qs, type Paged } from "@/lib/queries/adminHubQueries";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { Pager, QueryState, cx } from "../hub/ui";
import h from "../hub/hub.module.scss";
import s from "./FeedbackSection.module.scss";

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
type Campaign = { id: string; startsAt: string; seen: number; state: "scheduled" | "active" | "finished" | "cancelled" };

const KEY = ["admin-hub", "feedback"] as const;
const TABS = ["all", "new", "work", "done", "archive"] as const;
type Tab = (typeof TABS)[number];
const TAB_PARAMS: Record<Tab, { view: string; status?: Status }> = {
  all: { view: "all" },
  new: { view: "unread" },
  work: { view: "all", status: "in_progress" },
  done: { view: "all", status: "done" },
  archive: { view: "archived" },
};
const GROUP_ORDER: readonly Category[] = ["like", "bug", "dislike", "idea", "other"];
const NO_FILTERS = { category: "", status: "", priority: "", section: "", rating: "", sort: "new" };

const useDate = () => {
  const lang = useLocale();
  return new Intl.DateTimeFormat(lang === "ua" ? "uk" : lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const nameOf = (u: Row["user"]) => u.nickname || u.username;

function Avatar({ user, size }: { user: Row["user"]; size: number }) {
  return (
    <AvatarWithFallback src={user.avatarUrl} initials={nameOf(user).slice(0, 1).toUpperCase()} colorSeed={user.id} width={size} height={size} imageClassName={s.avatar} fallbackClassName={s.avatar} fallbackTint="always" loading="lazy" />
  );
}

/** Маленькое выпадающее меню: закрывается выбором, повторным нажатием и щелчком мимо. */
function Menu({ label, trigger, className, panelClass, children }: { label: string; trigger: ReactNode; className: string; panelClass?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={s.menu}>
      <button type="button" className={className} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open ? (
        <>
          <span className={s.menuBack} onClick={() => setOpen(false)} />
          <span className={cx(s.menuPanel, panelClass)}>{children(() => setOpen(false))}</span>
        </>
      ) : null}
    </span>
  );
}

/** Когда всем показать плашку «оставьте отзыв»: сейчас или в выбранное время (по часам администратора). */
function Campaigns({ manage, onClose }: { manage: boolean; onClose: () => void }) {
  const t = useTranslations("adminHub.feedback");
  const qc = useQueryClient();
  const date = useDate();
  const [at, setAt] = useState("");
  const list = useQuery({ queryKey: [...KEY, "campaigns"], queryFn: () => hubFetch<Campaign[]>("/admin/feedback/campaigns"), refetchInterval: 60_000 });
  const invalidate = () => qc.invalidateQueries({ queryKey: [...KEY, "campaigns"] });
  const create = useMutation({
    mutationFn: (startsAt: string | null) => hubFetch("/admin/feedback/campaigns", { method: "POST", body: { startsAt } }),
    onSuccess: () => setAt(""),
    onSettled: invalidate,
  });
  const cancel = useMutation({ mutationFn: (id: string) => hubFetch(`/admin/feedback/campaigns/${id}/cancel`, { method: "POST" }), onSettled: invalidate });

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className={s.modalBack} onClick={onClose}>
      <div className={s.modal} role="dialog" aria-modal="true" aria-label={t("request")} onClick={(e) => e.stopPropagation()}>
        <header>
          <strong>{t("campaignTitle")}</strong>
          <button type="button" className={s.icon} onClick={onClose} aria-label={t("close")}>
            <X size={16} aria-hidden />
          </button>
        </header>
        <p className={cx(h.muted, h.small)}>{t("campaignHint")}</p>
        {manage ? (
          <div className={h.row}>
            <input className={h.input} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label={t("campaignTime")} />
            <button type="button" className={h.btnPrimary} disabled={!at || create.isPending} onClick={() => create.mutate(new Date(at).toISOString())}>
              {t("schedule")}
            </button>
            <button type="button" className={h.btn} disabled={create.isPending} onClick={() => window.confirm(t("confirmNow")) && create.mutate(null)}>
              {t("showNow")}
            </button>
          </div>
        ) : null}
        {create.isError || cancel.isError ? <p className={h.errText}>{t("failed")}</p> : null}
        {list.data?.map((c) => (
          <div key={c.id} className={s.campaign}>
            <span>{date.format(new Date(c.startsAt))}</span>
            <span className={cx(h.badge, c.state === "active" && h.bOk, c.state === "scheduled" && h.bAccent)}>{t(`states.${c.state}`)}</span>
            <span className={cx(h.muted, h.small)}>{t("seen", { count: c.seen })}</span>
            {manage && (c.state === "scheduled" || c.state === "active") ? (
              <button type="button" className={cx(h.btn, h.btnSm)} disabled={cancel.isPending} onClick={() => cancel.mutate(c.id)}>
                {t("cancel")}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemView({ item, manage, onPatch, onReply, onNotify, pending }: { item: Item; manage: boolean; onPatch: (body: Partial<Item>) => void; onReply: () => void; onNotify: () => void; pending: boolean }) {
  const t = useTranslations("adminHub.feedback");
  const tf = useTranslations("feedback");
  const [note, setNote] = useState<string | null>(null);

  return (
    <div className={s.item}>
      <p className={s.text}>{item.text}</p>
      {item.reply ? (
        <div className={s.answer}>
          <small>{t("reply")}</small>
          {item.reply}
        </div>
      ) : null}
      {note !== null ? (
        <div className={s.noteEdit}>
          <textarea className={h.textarea} rows={2} maxLength={2000} value={note} autoFocus placeholder={t("note")} onChange={(e) => setNote(e.target.value)} />
          <span className={h.row}>
            <button
              type="button"
              className={cx(h.btnPrimary, h.btnSm)}
              disabled={pending}
              onClick={() => {
                onPatch({ note });
                setNote(null);
              }}
            >
              {t("save")}
            </button>
            <button type="button" className={cx(h.btnGhost, h.btnSm)} onClick={() => setNote(null)}>
              {t("cancel")}
            </button>
          </span>
        </div>
      ) : item.note ? (
        <p className={s.note}>
          {t("note")}: {item.note}
        </p>
      ) : null}

      <div className={s.itemBar}>
        {manage ? (
          <Menu
            label={t("status")}
            className={cx(s.status, s[`st_${item.status}`])}
            trigger={
              <>
                {tf(`statuses.${item.status}`)} <ChevronDown size={12} aria-hidden />
              </>
            }
          >
            {(close) =>
              STATUSES.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => {
                    close();
                    onPatch({ status: x });
                  }}
                >
                  {tf(`statuses.${x}`)}
                  {x === item.status ? <Check size={13} aria-hidden /> : null}
                </button>
              ))
            }
          </Menu>
        ) : (
          <span className={cx(s.status, s[`st_${item.status}`])}>{tf(`statuses.${item.status}`)}</span>
        )}
        {item.priority !== "none" ? <span className={cx(s.priority, s[`pr_${item.priority}`])}>{t(`priorities.${item.priority}`)}</span> : null}
        {manage ? (
          <span className={s.actions}>
            <button type="button" className={s.action} onClick={onReply}>
              <Reply size={13} aria-hidden /> {t("replyAction")}
            </button>
            {item.status !== "in_progress" && item.status !== "done" ? (
              <button type="button" className={s.action} disabled={pending} onClick={() => onPatch({ status: "in_progress" })}>
                <Hammer size={13} aria-hidden /> {t("take")}
              </button>
            ) : null}
            {item.status !== "done" ? (
              <button type="button" className={s.action} disabled={pending} onClick={() => onPatch({ status: "done" })}>
                <Check size={13} aria-hidden /> {t("markDone")}
              </button>
            ) : (
              <button type="button" className={s.action} disabled={Boolean(item.notifiedAt) || pending} onClick={onNotify}>
                <Bell size={13} aria-hidden /> {t(item.notifiedAt ? "notified" : "notify")}
              </button>
            )}
            <Menu label={t("more")} className={s.icon} trigger={<MoreHorizontal size={16} aria-hidden />}>
              {(close) => (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      setNote(item.note);
                    }}
                  >
                    {t("note")}
                  </button>
                  <small>{t("priority")}</small>
                  {PRIORITIES.map((x) => (
                    <button
                      key={x}
                      type="button"
                      onClick={() => {
                        close();
                        onPatch({ priority: x });
                      }}
                    >
                      {t(`priorities.${x}`)}
                      {x === item.priority ? <Check size={13} aria-hidden /> : null}
                    </button>
                  ))}
                </>
              )}
            </Menu>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Выбранный отзыв: пункты по категориям и поле ответа снизу. */
function Detail({ row, manage, onBack, onItem, onRow }: { row: Row; manage: boolean; onBack: () => void; onItem: (id: string, patch: Partial<Item>) => void; onRow: (patch: { read?: boolean; archived?: boolean }) => void }) {
  const t = useTranslations("adminHub.feedback");
  const tf = useTranslations("feedback");
  const date = useDate();
  const qc = useQueryClient();
  const [target, setTarget] = useState(() => (row.items.find((i) => !i.reply) ?? row.items[0])?.id ?? "");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<number | null>(null);
  const invalidate = () => qc.invalidateQueries({ queryKey: KEY });
  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Item> }) => hubFetch(`/admin/feedback/items/${id}`, { method: "PATCH", body }),
    onSuccess: (_, { id, body }) => {
      onItem(id, body);
      if (body.reply !== undefined) setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([key]) => key !== id)));
    },
    onSettled: invalidate,
  });
  const notify = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/feedback/items/${id}/notify`, { method: "POST" }),
    onSuccess: (_, id) => onItem(id, { notifiedAt: new Date().toISOString() }),
    onSettled: invalidate,
  });

  const current = row.items.find((i) => i.id === target) ?? row.items[0];
  const draft = current ? (drafts[current.id] ?? current.reply) : "";
  const viewerImages = row.attachments.map((a) => ({ id: a.id, src: fileUrl(a.url), fileName: `feedback-${a.id}.jpg` }));
  const thumbs = (match: (a: FeedbackFile) => boolean) => {
    const list = row.attachments.map((a, index) => ({ a, index })).filter(({ a }) => match(a));
    return list.length ? (
      <div className={s.thumbs}>
        {list.map(({ a, index }) => (
          <button key={a.id} type="button" onClick={() => setPhoto(index)} aria-label={tf("screenshot")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(a.url)} alt="" width={84} height={84} loading="lazy" />
          </button>
        ))}
      </div>
    ) : null;
  };
  const groups = GROUP_ORDER.filter((c) => row.items.some((i) => i.category === c));

  return (
    <div className={s.detail}>
      <header className={s.detailHead}>
        <button type="button" className={cx(s.icon, s.back)} onClick={onBack} aria-label={t("back")}>
          <ArrowLeft size={18} aria-hidden />
        </button>
        <Avatar user={row.user} size={38} />
        <div className={s.who}>
          <strong>{nameOf(row.user)}</strong>
          <small>
            {[`@${row.user.username}`, date.format(new Date(row.createdAt)), row.section ? tf(`sections.${row.section}`) : "", row.updateVersion ? t("update", { version: row.updateVersion }) : "", row.appVersion ? t("appVersion", { version: row.appVersion }) : ""].filter(Boolean).join(" · ")}
          </small>
        </div>
        {row.rating ? (
          <span className={s.face} aria-label={tf(`faces.${row.rating}`)}>
            {FACES[row.rating - 1]}
          </span>
        ) : null}
        {manage ? (
          <>
            <button type="button" className={s.icon} onClick={() => onRow({ archived: !row.archivedAt })} aria-label={t(row.archivedAt ? "restore" : "archive")} title={t(row.archivedAt ? "restore" : "archive")}>
              {row.archivedAt ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />}
            </button>
            <Menu label={t("more")} className={s.icon} trigger={<MoreHorizontal size={16} aria-hidden />}>
              {(close) => (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onRow({ read: !row.readAt });
                  }}
                >
                  {t(row.readAt ? "markUnread" : "markRead")}
                </button>
              )}
            </Menu>
          </>
        ) : null}
      </header>

      <div className={s.body}>
        {groups.map((category) => (
          <section key={category} className={cx(s.group, s[`cat_${category}`])}>
            <h3>{tf(`categories.${category}`)}</h3>
            {row.items
              .filter((i) => i.category === category)
              .map((item) => (
                <ItemView
                  key={item.id}
                  item={item}
                  manage={manage}
                  pending={patch.isPending || notify.isPending}
                  onPatch={(body) => patch.mutate({ id: item.id, body })}
                  onNotify={() => notify.mutate(item.id)}
                  onReply={() => {
                    setTarget(item.id);
                    requestAnimationFrame(() => document.getElementById("feedback-reply")?.focus());
                  }}
                />
              ))}
            {thumbs((a) => a.category === category)}
          </section>
        ))}
        {thumbs((a) => !a.category || !groups.includes(a.category as Category))}
      </div>

      {patch.isError || notify.isError ? <p className={h.errText}>{t("failed")}</p> : null}
      {manage && current ? (
        <footer className={s.composer}>
          {row.items.length > 1 ? (
            <label className={s.target}>
              {t("replyTo")}
              <select value={current.id} onChange={(e) => setTarget(e.target.value)}>
                {row.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {tf(`categories.${i.category}`)}: {i.text.slice(0, 48)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div>
            <textarea id="feedback-reply" className={h.textarea} rows={2} maxLength={2000} value={draft} placeholder={t("replyPlaceholder")} onChange={(e) => setDrafts((d) => ({ ...d, [current.id]: e.target.value }))} />
            <button type="button" className={h.btnPrimary} disabled={patch.isPending || draft.trim() === current.reply} onClick={() => patch.mutate({ id: current.id, body: { reply: draft.trim() } })} aria-label={t("send")} title={t("send")}>
              <Send size={15} aria-hidden />
            </button>
          </div>
        </footer>
      ) : null}
      {photo !== null ? <ImageViewer images={viewerImages} index={photo} onIndexChange={setPhoto} onClose={() => setPhoto(null)} /> : null}
    </div>
  );
}

export default function FeedbackSection() {
  const t = useTranslations("adminHub.feedback");
  const tf = useTranslations("feedback");
  const date = useDate();
  const qc = useQueryClient();
  const { can } = useAdminAccess();
  const manage = can("feedback.manage");
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Row | null>(null);
  const [requesting, setRequesting] = useState(false);
  const q = useDeferredValue(search);
  const fromTab = TAB_PARAMS[tab];
  const params = { ...filters, q, page, view: fromTab.view, status: fromTab.status ?? filters.status };

  const stats = useQuery({ queryKey: [...KEY, "stats"], queryFn: () => hubFetch<Stats>("/admin/feedback/stats"), refetchInterval: 60_000 });
  const list = useQuery({ queryKey: [...KEY, "list", params], queryFn: () => hubFetch<Paged<Row>>(`/admin/feedback${qs(params)}`), refetchInterval: 60_000, placeholderData: (previous) => previous });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; read?: boolean; archived?: boolean }) => hubFetch(`/admin/feedback/${id}`, { method: "PATCH", body }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  // открытый отзыв остаётся на экране, даже если после изменения выпал из вкладки
  const selected = picked ? (list.data?.items.find((r) => r.id === picked.id) ?? picked) : null;
  const patchPicked = (change: (row: Row) => Row) => setPicked((row) => (row && selected ? change(selected) : row));
  const changeRow = (row: Row, patch: { read?: boolean; archived?: boolean }) => {
    const now = new Date().toISOString();
    setPicked({
      ...row,
      readAt: patch.read === undefined ? row.readAt : patch.read ? now : null,
      archivedAt: patch.archived === undefined ? row.archivedAt : patch.archived ? now : null,
    });
    update.mutate({ id: row.id, ...patch });
  };
  const open = (row: Row) => {
    if (manage && !row.readAt) changeRow(row, { read: true });
    else setPicked(row);
  };

  const reset = () => setPage(1);
  const filterCount = Object.entries(filters).filter(([k, v]) => v !== NO_FILTERS[k as keyof typeof NO_FILTERS]).length;
  const select = (name: keyof typeof filters, label: string, options: readonly (readonly [string, string])[]) => (
    <label className={h.field}>
      <span>{label}</span>
      <select
        className={h.select}
        value={filters[name]}
        disabled={name === "status" && Boolean(fromTab.status)}
        onChange={(e) => {
          setFilters((f) => ({ ...f, [name]: e.target.value }));
          reset();
        }}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const d = stats.data;

  return (
    <div className={s.root} data-open={selected ? "" : undefined}>
      <div className={s.top}>
        <nav className={s.tabs}>
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id);
                setPicked(null);
                reset();
              }}
            >
              {t(`tabs.${id}`)}
              {id === "new" && d?.unread ? <b>{d.unread}</b> : null}
            </button>
          ))}
        </nav>
        <button type="button" className={cx(h.btn, s.request)} onClick={() => setRequesting(true)}>
          <Megaphone size={14} aria-hidden /> {t("request")}
        </button>
      </div>

      <div className={s.tools}>
        <input
          className={h.input}
          type="search"
          value={search}
          maxLength={80}
          placeholder={t("search")}
          aria-label={t("search")}
          onChange={(e) => {
            setSearch(e.target.value);
            reset();
          }}
        />
        <Menu
          label={t("filters")}
          className={h.btn}
          panelClass={s.filterPanel}
          trigger={
            <>
              <SlidersHorizontal size={14} aria-hidden /> {t("filters")}
              {filterCount ? <b className={s.count}>{filterCount}</b> : null}
            </>
          }
        >
          {() => (
            <>
              {select("category", t("category"), [["", t("anyCategory")], ...CATEGORIES.map((x) => [x, tf(`categories.${x}`)] as const)])}
              {select("status", t("status"), [["", t("anyStatus")], ...STATUSES.map((x) => [x, tf(`statuses.${x}`)] as const)])}
              {select("priority", t("priority"), [["", t("anyPriority")], ...PRIORITIES.map((x) => [x, t(`priorities.${x}`)] as const)])}
              {select("section", t("section"), [["", t("anySection")], ...SECTIONS.map((x) => [x, tf(`sections.${x}`)] as const)])}
              {select("rating", t("rating"), [["", t("anyRating")], ...FACES.map((face, i) => [String(i + 1), face] as const)])}
              {select("sort", t("sort"), [["new", t("sortNew")], ["old", t("sortOld")], ["rating_low", t("sortLow")], ["rating_high", t("sortHigh")]])}
              <button type="button" disabled={!filterCount} onClick={() => setFilters(NO_FILTERS)}>
                {t("resetFilters")}
              </button>
            </>
          )}
        </Menu>
        {d ? (
          <p className={s.stats}>
            <span>{t("total")}: {d.total}</span>
            <span>{t("ideas")}: {d.ideas}</span>
            <span>{t("bugs")}: {d.bugs}</span>
            <span>{t("done")}: {d.done}</span>
            <span>{t("rating")}: {d.rating === null ? "—" : d.rating.toFixed(1)}</span>
          </p>
        ) : null}
      </div>

      <div className={s.panes}>
        <div className={s.list}>
          <QueryState loading={list.isLoading} error={list.isError} onRetry={() => void list.refetch()} rows={6} />
          {list.data && !list.data.items.length ? <p className={s.empty}>{t("empty")}</p> : null}
          {list.data?.items.map((r) => (
            <button key={r.id} type="button" className={s.row} aria-current={selected?.id === r.id || undefined} data-unread={!r.readAt || undefined} onClick={() => open(r)}>
              <Avatar user={r.user} size={36} />
              <span className={s.rowMain}>
                <span className={s.rowTop}>
                  <strong>{nameOf(r.user)}</strong>
                  <time dateTime={r.createdAt}>{date.format(new Date(r.createdAt))}</time>
                </span>
                <span className={s.rowBottom}>
                  <span className={s.preview}>{r.items[0]?.text}</span>
                </span>
                <span className={s.rowMeta}>
                  {t("items", { count: r.items.length })}
                  {r.rating ? <span>{FACES[r.rating - 1]}</span> : null}
                  {!r.readAt ? <b>{t("newBadge")}</b> : null}
                </span>
              </span>
            </button>
          ))}
          {list.data && list.data.total > list.data.pageSize ? <Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} /> : null}
        </div>

        {selected ? (
          <Detail
            key={selected.id}
            row={selected}
            manage={manage}
            onBack={() => setPicked(null)}
            onRow={(patch) => changeRow(selected, patch)}
            onItem={(id, patch) => patchPicked((row) => ({ ...row, items: row.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))}
          />
        ) : (
          <p className={cx(s.detail, s.placeholder)}>{t("pick")}</p>
        )}
      </div>

      {requesting ? <Campaigns manage={manage} onClose={() => setRequesting(false)} /> : null}
    </div>
  );
}
