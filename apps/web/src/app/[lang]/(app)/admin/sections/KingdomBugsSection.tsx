"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Trash2, X } from "lucide-react";
import { hubFetch, qs, type Paged } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Drawer, Pager, QueryState, cx, shortDate } from "../hub/ui";
import s from "../hub/hub.module.scss";
import KingdomTestersCard from "./KingdomTestersCard";
import { useAdminAccess } from "@/lib/queries/adminAccess";

type BugStatus = "new" | "work" | "fixed";
type Bug = {
  id: string;
  username: string;
  userId: string | null;
  text: string;
  images: string[];
  status: BugStatus;
  roomCode: string;
  roomName: string;
  chapter: number;
  territory: number;
  interior: number;
  x: number;
  y: number;
  mode: string;
  version: string;
  device: string;
  createdAt: string;
  /** Отчёт из тестового режима: сценарий и параметры. */
  test: { scenario: { chapter: number; event?: string } | null; perks: unknown; god: boolean } | null;
};

const STATUSES: BugStatus[] = ["new", "work", "fixed"];
const CHAPTERS = Array.from({ length: 31 }, (_, i) => i + 1);
const PAGE_SIZE = 20;
const TONE: Record<BugStatus, "warn" | "accent" | "ok"> = { new: "warn", work: "accent", fixed: "ok" };

/** Уменьшенная версия картинки Cloudinary для списка (без изменения хранимого URL). */
const thumb = (url: string) => url.replace("/upload/", "/upload/w_160,h_120,c_fill,q_auto/");

export default function KingdomBugsSection() {
  const t = useTranslations("adminHub");
  const lang = useLocale();
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [chapter, setChapter] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Bug | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const list = useQuery({
    queryKey: ["admin-hub", "kingdom-bugs", { status, chapter, page }],
    queryFn: () => hubFetch<Paged<Bug>>(`/admin/kingdom-bugs${qs({ status, chapter, page })}`),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-hub", "kingdom-bugs"] });
    void qc.invalidateQueries({ queryKey: ["admin-hub", "bug-count"] });
  };
  const setSt = useMutation({
    mutationFn: ({ id, st }: { id: string; st: BugStatus }) => hubFetch(`/admin/kingdom-bugs/${id}`, { method: "PATCH", body: { status: st } }),
    onSuccess: (_r, v) => {
      setOpen((o) => (o && o.id === v.id ? { ...o, status: v.st } : o));
      refresh();
    },
  });
  const del = useMutation({
    mutationFn: (id: string) => hubFetch(`/admin/kingdom-bugs/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setOpen(null);
      setConfirm(false);
      refresh();
    },
  });
  const canManage = useAdminAccess().can("games.manage");
  const reproduce = useMutation({
    mutationFn: (id: string) => hubFetch<{ code: string }>(`/admin/kingdom-testers/reproduce/${id}`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-hub", "kingdom-testers"] }),
  });
  const f = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const where = (b: Bug) => (b.interior >= 0 ? t("bugs.interior", { n: b.interior }) : b.territory >= 0 ? t("bugs.territory", { n: b.territory }) : "—");
  const close = () => {
    setOpen(null);
    setConfirm(false);
  };

  return (
    <>
      {canManage ? <KingdomTestersCard /> : null}
      <Card title={t("bugs.title")} flush>
        <div className={s.cardBody}>
          <div className={s.toolbar}>
            <select className={s.select} value={status} onChange={(e) => f(setStatus)(e.target.value)} aria-label={t("bugs.allStatuses")}>
              <option value="">{t("bugs.allStatuses")}</option>
              {STATUSES.map((v) => <option key={v} value={v}>{t(`bugs.status.${v}`)}</option>)}
            </select>
            <select className={s.select} value={chapter} onChange={(e) => f(setChapter)(e.target.value)} aria-label={t("king.allChapters")}>
              <option value="">{t("king.allChapters")}</option>
              {CHAPTERS.map((n) => <option key={n} value={n}>{t("king.chapter", { n })}</option>)}
            </select>
          </div>
        </div>
        <QueryState loading={list.isLoading} error={list.isError} empty={!!list.data && list.data.items.length === 0} onRetry={() => void list.refetch()} />
        {list.data && list.data.items.length > 0 ? (
          <div className={cx(s.tableWrap, s.bugTable)} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>{t("bugs.sender")}</th><th>{t("bugs.text")}</th><th>{t("bugs.shot")}</th><th className={s.num}>{t("king.chapterShort")}</th><th>{t("bugs.kingdom")}</th><th>{t("bugs.sent")}</th><th>{t("bugs.statusCol")}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((b) => (
                  <tr key={b.id} className={s.clickRow} onClick={() => setOpen(b)}>
                    <td>{b.username}</td>
                    <td><span className={s.ellipsis} style={{ maxWidth: 320, display: "inline-block" }}>{b.text || <span className={s.muted}>{t("bugs.noText")}</span>}</span></td>
                    <td>
                      {b.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb(b.images[0])} alt="" width={56} height={42} style={{ objectFit: "cover", borderRadius: 4, display: "block" }} loading="lazy" />
                      ) : <span className={s.muted}>—</span>}
                    </td>
                    <td className={s.num}>{b.chapter || "—"}</td>
                    <td>{b.roomName || b.roomCode || "—"}</td>
                    <td className={s.muted}>{shortDate(b.createdAt, lang)}</td>
                    <td><Badge tone={TONE[b.status]}>{t(`bugs.status.${b.status}`)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {list.data && list.data.items.length > 0 ? (
          <div className={s.bugCards} style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.data.items.map((b) => (
              <button key={b.id} type="button" className={s.bugCard} onClick={() => setOpen(b)}>
                <span className={s.bugCardTop}>
                  <span className={s.bugSender}>{b.username}</span>
                  <Badge tone={TONE[b.status]}>{t(`bugs.status.${b.status}`)}</Badge>
                </span>
                <span className={s.bugText}>{b.text || <span className={s.muted}>{t("bugs.noText")}</span>}</span>
                {b.images.length ? (
                  <span className={s.bugThumbs}>
                    {b.images.slice(0, 4).map((u) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={u} src={thumb(u)} alt="" width={64} height={48} loading="lazy" decoding="async" />
                    ))}
                    {b.images.length > 4 ? <span className={s.muted}>+{b.images.length - 4}</span> : null}
                  </span>
                ) : null}
                <span className={s.bugMeta}>
                  <span>{t("king.chapter", { n: b.chapter || 0 })}</span>
                  <span>{shortDate(b.createdAt, lang)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {list.data ? <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} /> : null}
      </Card>

      <Drawer open={!!open} onClose={close} title={open ? <span>{t("bugs.report")} · {open.username}</span> : null}>
        {open ? (
          <>
            {canManage ? <div className={s.row} role="group" aria-label={t("bugs.statusCol")}>
              {STATUSES.map((v) => (
                <button key={v} type="button" className={cx(s.btn, s.btnSm, s.statusBtn, v === "new" ? s.statusNew : v === "work" ? s.statusWork : s.statusFixed)} aria-pressed={open.status === v} disabled={setSt.isPending} onClick={() => setSt.mutate({ id: open.id, st: v })}>
                  {t(`bugs.status.${v}`)}
                </button>
              ))}
            </div> : null}
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{open.text || <span className={s.muted}>{t("bugs.noText")}</span>}</p>
            {open.images.length ? (
              <div className={s.row}>
                {open.images.map((u) => (
                  <button key={u} type="button" onClick={() => setZoom(u)} aria-label={t("bugs.enlarge")} style={{ padding: 0, border: 0, background: "none", cursor: "zoom-in" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(u)} alt="" width={128} height={96} style={{ objectFit: "cover", borderRadius: 6, display: "block" }} />
                  </button>
                ))}
              </div>
            ) : null}
            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px", margin: 0, fontSize: 13 }}>
              {([
                ...(open.test ? [["TEST MODE", JSON.stringify(open.test)]] : []),
                [t("bugs.sender"), `${open.username}${open.userId ? ` (${open.userId})` : ""}`],
                [t("bugs.kingdom"), `${open.roomName || "—"}${open.roomCode ? ` (${open.roomCode})` : ""}`],
                [t("king.chapterShort"), open.chapter || "—"],
                [t("bugs.where"), where(open)],
                [t("bugs.coords"), `${open.x}, ${open.y}`],
                [t("bugs.mode"), open.mode === "solo" ? t("king.solo") : t("king.coop")],
                [t("bugs.sent"), new Date(open.createdAt).toLocaleString(lang === "ua" ? "uk" : lang)],
                [t("bugs.version"), open.version || "—"],
                [t("bugs.device"), open.device || "—"],
              ] as Array<[string, string | number]>).map(([k, v]) => (
                <div key={k} style={{ display: "contents" }}>
                  <dt className={s.muted}>{k}</dt>
                  <dd style={{ margin: 0, wordBreak: "break-word" }}>{v}</dd>
                </div>
              ))}
            </dl>
            {open.test && canManage ? (
              <div className={s.row}>
                <button type="button" className={cx(s.btn, s.btnSm)} disabled={reproduce.isPending} onClick={() => reproduce.mutate(open.id)}>{t("testers.reproduce")}</button>
                {reproduce.data ? <span>{t("testers.reproduced", { code: reproduce.data.code })}</span> : null}
              </div>
            ) : null}
            {canManage ? (
            <div className={s.row}>
              {confirm ? (
                <>
                  <span>{t("bugs.confirmDelete")}</span>
                  <button type="button" className={cx(s.btnDanger, s.btnSm)} disabled={del.isPending} onClick={() => del.mutate(open.id)}>{t("bugs.delete")}</button>
                  <button type="button" className={cx(s.btn, s.btnSm)} onClick={() => setConfirm(false)}>{t("bugs.cancel")}</button>
                </>
              ) : (
                <button type="button" className={cx(s.btnDanger, s.btnSm)} onClick={() => setConfirm(true)}>
                  <Trash2 size={13} aria-hidden /> {t("bugs.delete")}
                </button>
              )}
            </div>
            ) : null}
          </>
        ) : null}
      </Drawer>

      {zoom ? (
        <div role="dialog" aria-modal="true" onClick={() => setZoom(null)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.88)", display: "grid", placeItems: "center", padding: 12, cursor: "zoom-out" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
          <button type="button" className={cx(s.btn, s.btnIcon)} onClick={() => setZoom(null)} aria-label={t("c.close")} style={{ position: "fixed", top: 12, right: 12 }}>
            <X size={16} aria-hidden />
          </button>
        </div>
      ) : null}
    </>
  );
}
