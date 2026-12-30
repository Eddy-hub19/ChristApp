"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import styles from "./PersonalChatsGroup.module.scss";

const KEY = "christapp:chats:personalCollapsed";
const ANIM_MS = 360;

/**
 * Сворачивает список личных чатов кнопкой-чипом. Список остаётся смонтированным, а данные приходят
 * сверху, поэтому сообщения и счётчики обновляются и в свёрнутом виде.
 */
export default function PersonalChatsGroup({ count, enabled, children }: { count: number; enabled: boolean; children: ReactNode }) {
  const t = useTranslations("chat.allChats");
  const [saved, setSaved] = useState(false);
  /* Анимируем только по нажатию: при смене вкладки и загрузке список не должен «раскрываться» сам. */
  const [animating, setAnimating] = useState(false);
  const timer = useRef<number | null>(null);

  // до первой отрисовки, чтобы свёрнутый список не мигал раскрытым
  useLayoutEffect(() => {
    try {
      setSaved(window.localStorage.getItem(KEY) === "1");
    } catch {
      /* хранилище недоступно - список раскрыт */
    }
  }, []);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);

  const toggle = () => {
    const next = !saved;
    setSaved(next);
    setAnimating(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnimating(false), ANIM_MS);
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* выбор действует до перезагрузки */
    }
  };

  const collapsed = enabled && saved;

  return (
    <>
      {enabled ? (
        <div className={styles.divider}>
          <button type="button" className={`${styles.chip} ${collapsed ? styles.chipCollapsed : ""}`} onClick={toggle} aria-expanded={!collapsed} aria-controls="chat-tab-panel">
            <span>{collapsed ? t("show", { count }) : t("hide")}</span>
            <ChevronDown className={styles.chevron} size={14} aria-hidden />
          </button>
        </div>
      ) : null}
      <div className={styles.body} data-collapsed={collapsed ? "" : undefined} data-animating={animating ? "" : undefined}>
        <div className={styles.inner}>{children}</div>
      </div>
    </>
  );
}
