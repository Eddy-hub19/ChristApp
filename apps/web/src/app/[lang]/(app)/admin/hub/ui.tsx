"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ChevronLeft, ChevronRight, X } from "lucide-react";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import s from "./hub.module.scss";

export const cx = (...a: Array<string | false | null | undefined>) => a.filter(Boolean).join(" ");
export const fmt = (n: number) => new Intl.NumberFormat("ru-RU").format(n).replace(/\u00a0/g, " ");

/**
 * Таблица, которая на телефоне превращается в карточки: каждой ячейке проставляется подпись из заголовка колонки
 * (`data-label`), а стили в hub.module.scss раскладывают строку карточкой. На десктопе это обычная таблица.
 */
export function DataTable({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLTableElement>(null);
  // после каждого рендера: строки приходят от родителя и меняются; дешёвый проход по уже отрисованным ячейкам
  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    const heads = Array.from(table.querySelectorAll("thead th")).map((h) => h.textContent?.trim() ?? "");
    table.querySelectorAll("tbody tr").forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        const label = heads[i] ?? "";
        if (td.getAttribute("data-label") !== label) td.setAttribute("data-label", label);
      });
    });
  });
  return (
    <table ref={ref} className={cx(s.table, className)}>
      {children}
    </table>
  );
}

export function Card({ title, actions, children, flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={s.card}>
      {title || actions ? (
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>{title}</h2>
          {actions}
        </div>
      ) : null}
      <div className={flush ? s.cardBodyFlush : s.cardBody}>{children}</div>
    </section>
  );
}

/** Компактная метрика. `value === undefined` - данные недоступны: показываем явную пометку, а не 0. */
export function Stat({ label, value, sub, loading, dot }: { label: string; value?: number | string | null; sub?: string; loading?: boolean; dot?: boolean }) {
  const t = useTranslations("adminHub.c");
  return (
    <div className={s.stat}>
      <span className={s.statLabel}>{label}</span>
      {loading ? (
        <span className={s.skeleton} style={{ width: 56, height: 22 }} />
      ) : value === undefined || value === null ? (
        <span className={s.statNA}>{t("unavailable")}</span>
      ) : (
        <span className={s.statValue}>
          {dot ? <span className={s.statDot} aria-hidden /> : null}
          {typeof value === "number" ? fmt(value) : value}
        </span>
      )}
      {sub ? <span className={s.statSub}>{sub}</span> : null}
    </div>
  );
}

export function Badge({ tone, children }: { tone?: "ok" | "bad" | "warn" | "accent"; children: ReactNode }) {
  const toneClass = tone === "ok" ? s.bOk : tone === "bad" ? s.bBad : tone === "warn" ? s.bWarn : tone === "accent" ? s.bAccent : "";
  return <span className={cx(s.badge, toneClass)}>{children}</span>;
}

export function Person({ id, name, handle, avatarUrl, size = 28 }: { id: string; name: string; handle?: string; avatarUrl: string | null; size?: number }) {
  return (
    <div className={s.userCell}>
      <AvatarWithFallback
        src={avatarUrl}
        initials={name.slice(0, 1).toUpperCase()}
        colorSeed={id}
        width={size}
        height={size}
        imageClassName={s.avatar}
        fallbackClassName={s.avatarFb}
        fallbackTint="always"
        loading="lazy"
      />
      <span className={s.twoLine}>
        <span className={s.ellipsis}>{name}</span>
        {handle ? <span className={cx(s.muted, s.small, s.ellipsis)}>@{handle}</span> : null}
      </span>
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const t = useTranslations("adminHub.c");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className={s.pager}>
      <span>{t("total", { count: fmt(total) })}</span>
      <span className={s.row}>
        <button type="button" className={cx(s.btn, s.btnIcon, s.btnSm)} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("prev")}>
          <ChevronLeft size={14} aria-hidden />
        </button>
        <span>{t("page", { page, pages })}</span>
        <button type="button" className={cx(s.btn, s.btnIcon, s.btnSm)} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("next")}>
          <ChevronRight size={14} aria-hidden />
        </button>
      </span>
    </div>
  );
}

/** Состояние загрузки/ошибки/пустоты для таблиц и блоков. */
export function QueryState({ loading, error, empty, onRetry, rows = 5 }: { loading?: boolean; error?: boolean; empty?: boolean; onRetry?: () => void; rows?: number }) {
  const t = useTranslations("adminHub.c");
  if (loading)
    return (
      <div className={s.cardBody} role="status" aria-label={t("loading")}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={s.skeleton} style={{ margin: "10px 0", width: `${90 - i * 7}%` }} />
        ))}
      </div>
    );
  if (error)
    return (
      <div className={s.stateErr} role="alert">
        <AlertCircle size={18} aria-hidden />
        {t("error")}
        {onRetry ? (
          <button type="button" className={s.btn} onClick={onRetry}>
            {t("retry")}
          </button>
        ) : null}
      </div>
    );
  if (empty) return <div className={s.state}>{t("empty")}</div>;
  return null;
}

/** Диалог подтверждения: фокус на отмене, Esc закрывает. */
export function Confirm({ open, title, text, confirmLabel, danger, busy, onConfirm, onCancel }: { open: boolean; title?: string; text: ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const t = useTranslations("adminHub.c");
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className={s.overlay} onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={s.dialog} role="alertdialog" aria-modal="true" aria-labelledby={id}>
        <h3 className={s.dialogTitle} id={id}>
          {title ?? t("confirm")}
        </h3>
        <div>{text}</div>
        <div className={s.dialogActions}>
          <button ref={cancelRef} type="button" className={s.btn} onClick={onCancel}>
            {t("cancel")}
          </button>
          <button type="button" className={danger ? s.btnDanger : s.btnPrimary} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Drawer({ open, title, onClose, children }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("adminHub.c");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={s.drawerOverlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={s.drawer} role="dialog" aria-modal="true" data-allow-select>
        <div className={s.drawerHead}>
          <div className={s.grow}>{title}</div>
          <button type="button" className={cx(s.btn, s.btnIcon, s.btnGhost)} onClick={onClose} aria-label={t("close")}>
            <X size={16} aria-hidden />
          </button>
        </div>
        <div className={s.drawerBody}>{children}</div>
      </aside>
    </div>
  );
}

/** Лёгкий SVG-график: линия + заливка по рядам, подсказка при наведении/касании. Без зависимостей. */
export function AreaChart({ data, height = 120, color = "var(--a-accent)", format = fmt }: { data: Array<{ label: string; value: number }>; height?: number; color?: string; format?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");
  const n = data.length;
  const w = 600;
  const pad = 4;
  const max = Math.max(1, ...data.map((d) => d.value));
  const x = (i: number) => (n <= 1 ? w / 2 : pad + (i * (w - pad * 2)) / (n - 1));
  const y = (v: number) => height - pad - (v / max) * (height - pad * 2 - 6);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = n ? `${line} L${x(n - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z` : "";
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - r.left) / r.width;
    setHover(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
  };
  const hv = hover !== null ? data[hover] : null;
  return (
    <div className={s.chartWrap}>
      {hv ? (
        <div className={s.tip} style={{ left: `${(x(hover!) / w) * 100}%` }}>
          {hv.label}: {format(hv.value)}
        </div>
      ) : null}
      <svg className={s.chart} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={data.length ? `${data[0].label} – ${data[n - 1].label}` : ""}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.25" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={w} y1={height * f} y2={height * f} stroke="var(--a-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        {n ? <path d={area} fill={`url(#${gid})`} /> : null}
        {n ? <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /> : null}
        {hv ? <line x1={x(hover!)} x2={x(hover!)} y1="0" y2={height} stroke="var(--a-muted)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="3 3" /> : null}
      </svg>
    </div>
  );
}

export function BarList({ rows }: { rows: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} className={s.barRow}>
          <span className={s.ellipsis}>{r.label}</span>
          <span className={s.barTrack}>
            <span className={s.barFill} style={{ width: `${(r.value / max) * 100}%`, display: "block" }} />
          </span>
          <span className={s.muted}>{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Относительное время «5 мин назад» без внешних библиотек. */
export function ago(iso: string | null, lang: string, never: string): string {
  if (!iso) return never;
  const diff = Date.now() - new Date(iso).getTime();
  const rtf = new Intl.RelativeTimeFormat(lang === "ua" ? "uk" : lang, { numeric: "auto" });
  const m = Math.round(diff / 60_000);
  if (m < 60) return rtf.format(-Math.max(m, 0), "minute");
  const h = Math.round(m / 60);
  if (h < 48) return rtf.format(-h, "hour");
  const d = Math.round(h / 24);
  if (d < 60) return rtf.format(-d, "day");
  return new Date(iso).toLocaleDateString(lang === "ua" ? "uk" : lang);
}

export const shortDate = (iso: string, lang: string) => new Date(iso).toLocaleDateString(lang === "ua" ? "uk" : lang, { day: "2-digit", month: "short", year: "2-digit" });
