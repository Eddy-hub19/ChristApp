import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Settings, type LucideIcon } from "lucide-react";
import s from "./Channels.module.scss";

export type MenuItem = { key: string; label: string; icon: LucideIcon; run: () => void; danger?: boolean };

/** Управление каналом в одном меню. */
export default function ChannelMenu({ items }: { items: MenuItem[] }) {
  const t = useTranslations("channels");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <span className={s.menu}>
      <button type="button" className={s.round} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label={t("manage")} title={t("manage")}>
        <Settings size={18} aria-hidden />
      </button>
      {open ? (
        <>
          <span className={s.menuBackdrop} onClick={() => setOpen(false)} />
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
        </>
      ) : null}
    </span>
  );
}
