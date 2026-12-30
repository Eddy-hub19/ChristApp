import { useTranslations } from "next-intl";
import { CHAT_TABS, type ChatTab } from "@/lib/chatTabs";
import styles from "./ChatTabs.module.scss";

/** Переключатель «Личные / Каналы / Частые»: стрелки влево-вправо переключают с клавиатуры. */
export default function ChatTabs({ tab, onSelect, unread }: { tab: ChatTab; onSelect: (tab: ChatTab) => void; unread: readonly ChatTab[] }) {
  const t = useTranslations("chat.tabs");
  const at = CHAT_TABS.indexOf(tab);
  return (
    <div
      className={styles.tabs}
      role="tablist"
      aria-label={t("aria")}
      onKeyDown={(event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = CHAT_TABS[(at + step + CHAT_TABS.length) % CHAT_TABS.length];
        onSelect(next);
        event.currentTarget.querySelector<HTMLButtonElement>(`#chat-tab-${next}`)?.focus();
      }}
    >
      <span className={styles.thumb} style={{ transform: `translateX(${at * 100}%)` }} aria-hidden />
      {CHAT_TABS.map((id) => (
        <button key={id} id={`chat-tab-${id}`} type="button" role="tab" aria-selected={id === tab} aria-controls="chat-tab-panel" tabIndex={id === tab ? 0 : -1} className={styles.tab} onClick={() => onSelect(id)}>
          {t(id)}
          {id !== tab && unread.includes(id) ? <span className={styles.dot} aria-hidden /> : null}
        </button>
      ))}
    </div>
  );
}
