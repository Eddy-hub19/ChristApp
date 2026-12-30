"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { formatUnreadCount } from "@/lib/formatUnread";
import type { ChatListItem } from "./ChatList";
import styles from "./PersonalChatsGroup.module.scss";

const KEY = "christapp:chats:personalCollapsed";
const ANIM_MS = 360;
const PREVIEW_AVATARS = 4;

/**
 * Сворачивает список личных чатов в одну карточку «Все чаты». Список остаётся смонтированным, а данные приходят
 * сверху, поэтому сообщения и счётчики обновляются и в свёрнутом виде.
 */
export default function PersonalChatsGroup({ chats, enabled, children }: { chats: ChatListItem[]; enabled: boolean; children: ReactNode }) {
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
  const unread = chats.reduce((sum, chat) => sum + (typeof chat.unread === "number" ? chat.unread : chat.unread ? 1 : 0), 0);

  return (
    <>
      {enabled ? (
        <button type="button" className={`${styles.card} ${collapsed ? styles.cardCollapsed : ""}`} onClick={toggle} aria-expanded={!collapsed} aria-controls="chat-tab-panel">
          <span className={styles.avatars} aria-hidden>
            {chats.slice(0, PREVIEW_AVATARS).map((chat) => (
              <span key={chat.id} className={styles.avatar}>
                <AvatarWithFallback
                  src={chat.avatarImage}
                  initials={chat.avatarInitials ?? "?"}
                  colorSeed={chat.id}
                  width={34}
                  height={34}
                  imageClassName={styles.avatarImage}
                  fallbackClassName={styles.avatarInitials}
                />
              </span>
            ))}
          </span>
          <span className={styles.info}>
            <span className={styles.title}>{t("title")}</span>
            <span className={styles.count}>{t("count", { count: chats.length })}</span>
          </span>
          {unread > 0 ? (
            <span className={styles.unread} aria-label={t("unread", { count: unread })}>
              {formatUnreadCount(unread)}
            </span>
          ) : null}
          <ChevronDown className={styles.chevron} size={18} aria-hidden />
        </button>
      ) : null}
      <div className={styles.body} data-collapsed={collapsed ? "" : undefined} data-animating={animating ? "" : undefined}>
        <div className={styles.inner}>{children}</div>
      </div>
    </>
  );
}
