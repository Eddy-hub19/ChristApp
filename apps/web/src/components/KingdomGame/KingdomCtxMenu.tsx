"use client";

/**
 * Единая система контекстных действий: связанные действия объекта прячутся за одну кнопку. Открытым бывает только одно меню;
 * после выбора оно закрывается, а когда объект остаётся далеко, кнопка исчезает вместе со своим меню.
 */
import { Children, createContext, useCallback, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import game from "./KingdomGame.module.scss";
import own from "./KingdomCtxMenu.module.scss";

const Menus = createContext<{ open: string; setOpen: Dispatch<SetStateAction<string>> }>({ open: "", setOpen: () => {} });

export function CtxMenus({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState("");
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen("");
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [open]);
  return <Menus.Provider value={{ open, setOpen }}>{children}</Menus.Provider>;
}

/** Открыто ли меню `id` и как его переключить. Меню закрывается само, когда его владелец исчезает с экрана. */
export function useCtxMenu(id: string) {
  const { open, setOpen } = useContext(Menus);
  useEffect(() => () => setOpen((o) => (o === id ? "" : o)), [id, setOpen]);
  const set = useCallback((on: boolean) => setOpen((o) => (on ? id : o === id ? "" : o)), [id, setOpen]);
  return [open === id, set] as const;
}

interface Props {
  id: string;
  icon: ReactNode;
  label: string;
  /** Сетка значков вместо списка. */
  grid?: boolean;
  children: ReactNode;
}

export function CtxMenu({ id, icon, label, grid, children }: Props) {
  const t = useTranslations("kingdom");
  const [open, set] = useCtxMenu(id);
  return (
    <div className={own.wrap}>
      {open ? (
        <div className={`${own.menu} ${grid ? own.grid : ""}`} role="menu" aria-label={label} onPointerDown={(e) => e.stopPropagation()} onClick={() => set(false)}>
          {children}
          <button type="button" className={own.close} data-pad-back aria-label={t("close")}>
            ✕
          </button>
        </div>
      ) : null}
      <button type="button" className={game.act} aria-expanded={open} aria-haspopup="menu" onPointerDown={(e) => e.stopPropagation()} onClick={() => set(!open)}>
        <span aria-hidden>{icon}</span>
        <span>{label}</span>
      </button>
    </div>
  );
}

/** Одно действие остаётся обычной кнопкой, несколько складываются в меню. Дети - кнопки без обёрток-фрагментов. */
export function CtxGroup({ children, ...menu }: Omit<Props, "grid">) {
  const items = Children.toArray(children);
  return items.length < 2 ? <>{items}</> : <CtxMenu {...menu}>{items}</CtxMenu>;
}
