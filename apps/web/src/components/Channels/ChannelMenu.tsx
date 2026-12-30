import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Settings, type LucideIcon } from "lucide-react";
import s from "./Channels.module.scss";

export type MenuItem = { key: string; label: string; icon: LucideIcon; run: () => void; danger?: boolean };

/** Управление каналом в одном меню. */
export default function ChannelMenu({ items }: { items: MenuItem[] }) {
  const t = useTranslations("channels");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    // фон-перехватчик тут не годится: внутри шапки с размытием он не накрыл бы остальную страницу
    const onOutside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onOutside);
    };
  }, [open]);
  return (
    <span className={s.menu} ref={root}>
      <button type="button" className={s.round} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label={t("manage")} title={t("manage")}>
        <Settings size={18} aria-hidden />
      </button>
      {open ? (
        <span className={s.menuList} role="menu">
          {items.map(({ key, label, icon: Icon, run, danger }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              data-danger={danger || undefined}
              onClick={() => {
                setOpen(false);
                run();
              }}
            >
              <Icon size={16} aria-hidden /> {label}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
