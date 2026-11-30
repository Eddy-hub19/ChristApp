"use client";

import { useTranslations } from "next-intl";
import { ChatBackgroundLayer, useChatBackgroundPrefs } from "@/components/ChatBackground/ChatBackground";
import { RowChevron } from "./PrefsScreen";
import { normalizeFontPrefs } from "@/lib/chatFonts";
import { useAuth } from "@/hooks/useAuth";
import base from "@/components/BubbleStyleSettings/BubbleStyleSettings.module.scss";
import styles from "./ChatPrefs.module.scss";

/** Строка «Фон чату» в «Налаштування»: справа текущий фон по умолчанию с миниатюрой. */
export function ChatBackgroundRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("chatBackground");
  const prefs = useChatBackgroundPrefs();
  const def = prefs.def ?? { id: "default" as const, dim: 0 };
  return (
    <button type="button" className={base.row} data-prefs-row="background" onClick={onOpen} aria-haspopup="dialog">
      <span className={base.rowTitle}>{t("title")}</span>
      <span className={base.current}>
        <span className={base.currentName}>{t(`items.${def.id}`)}</span>
        <span className={styles.thumb}>
          <ChatBackgroundLayer id={def.id} dim={def.dim} />
        </span>
      </span>
      <RowChevron />
    </button>
  );
}

/** Строка «Розмір тексту»: справа текущий размер и мини-«Aa». */
export function FontRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("fontSettings");
  const { user } = useAuth();
  const p = normalizeFontPrefs(user?.fontPrefs);
  const summary = t(`sizes.${p.size}`);
  return (
    <button type="button" className={base.row} onClick={onOpen} aria-haspopup="dialog">
      <span className={base.rowIcon} aria-hidden>
        <span style={{ fontWeight: 600, fontSize: 19, letterSpacing: "-0.02em" }}>Aa</span>
      </span>
      <span className={base.rowTitle}>{t("title")}</span>
      <span className={base.current}>
        <span className={base.currentName}>{summary}</span>
        <span aria-hidden style={{ fontWeight: 700, fontSize: 16, color: "var(--foreground)" }}>
          Aa
        </span>
      </span>
      <RowChevron />
    </button>
  );
}

/** Строка «Редактировать профиль» в «Налаштування»: ник, @username, о себе. */
export function ProfileEditRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("profile");
  return (
    <button type="button" className={base.row} onClick={onOpen}>
      <span className={base.rowIcon} aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </span>
      <span className={base.rowTitle}>{t("menuEdit")}</span>
      <span className={base.current}>
        <span className={base.currentName}>{t("menuEditHint")}</span>
      </span>
      <RowChevron />
    </button>
  );
}
