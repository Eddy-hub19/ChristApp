"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

type Props = {
  title: string;
  /** Ключ localStorage: свёрнутость помнит этот браузер. */
  storageKey: string;
  classNames: { group: string; toggle: string; body: string };
  children: ReactNode;
};

/** Блок настроек со сворачиванием. Содержимое прячется через hidden, а не размонтируется: строки не теряют своё состояние. */
export default function CollapsibleGroup({ title, storageKey, classNames, children }: Props) {
  const bodyId = useId();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(storageKey) === "1");
    } catch {}
  }, [storageKey]);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {}
  };
  return (
    <section className={classNames.group}>
      <button type="button" className={classNames.toggle} onClick={toggle} aria-expanded={!collapsed} aria-controls={bodyId}>
        <span>{title}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className={classNames.body} id={bodyId} hidden={collapsed}>
        {children}
      </div>
    </section>
  );
}
