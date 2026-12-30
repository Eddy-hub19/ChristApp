"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, EyeOff } from "lucide-react";
import { formatUnreadCount } from "@/lib/formatUnread";
import styles from "./HiddenChatsGroup.module.scss";

const KEY = "christapp:chats:hiddenOpen";
const ANIM_MS = 360;

/** Компактная кнопка «Скрытые чаты» и сворачиваемый список под ней. По умолчанию свёрнут. */
export default function HiddenChatsGroup({ count, unread, children }: { count: number; unread: number; children: ReactNode }) {
  const t = useTranslations("chat.hiddenChats");
  const [open, setOpen] = useState(false);
  /* Анимируем только по нажатию: при загрузке список не должен «раскрываться» сам. */
  const [animating, setAnimating] = useState(false);
  const timer = useRef<number | null>(null);

  useLayoutEffect(() => {
    try {
      setOpen(window.localStorage.getItem(KEY) === "1");
    } catch {
      /* хранилище недоступно - группа свёрнута */
    }
  }, []);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    setAnimating(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnimating(false), ANIM_MS);
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* выбор действует до перезагрузки */
    }
  };

  return (
    <>
      <div className={styles.divider}>
        <button type="button" className={`${styles.chip} ${open ? "" : styles.chipCollapsed}`} onClick={toggle} aria-expanded={open} aria-controls="hidden-chats">
          <EyeOff size={13} aria-hidden />
          <span>{t("title", { count })}</span>
          {unread > 0 ? (
            <span className={styles.unread} aria-label={t("unread", { count: unread })}>
              {formatUnreadCount(unread)}
            </span>
          ) : null}
          <ChevronDown className={styles.chevron} size={14} aria-hidden />
        </button>
      </div>
      <div id="hidden-chats" className={styles.body} data-collapsed={open ? undefined : ""} data-animating={animating ? "" : undefined}>
        <div className={styles.inner}>{children}</div>
      </div>
    </>
  );
}
