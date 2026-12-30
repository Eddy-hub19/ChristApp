import type { ChatListItem } from "@/components/ChatList/ChatList";

export const CHAT_TABS = ["personal", "channels", "frequent"] as const;
export type ChatTab = (typeof CHAT_TABS)[number];

const KEY = "christapp:chat:tab";

export function loadChatTab(): ChatTab {
  try {
    // ссылка /chat?tab=channels открывает нужную вкладку
    const v = new URLSearchParams(globalThis.location?.search).get("tab") ?? localStorage.getItem(KEY);
    return CHAT_TABS.find((tab) => tab === v) ?? "personal";
  } catch {
    return "personal";
  }
}

export function saveChatTab(tab: ChatTab) {
  try {
    localStorage.setItem(KEY, tab);
  } catch {
    /* приватный режим: вкладка живёт до перезагрузки */
  }
}

/** Строки вкладки без повторов. «Частые» - уже готовый список людей по убыванию активности. */
export function chatsForTab(items: ChatListItem[], tab: ChatTab, frequent: ChatListItem[]): ChatListItem[] {
  const list = tab === "frequent" ? frequent : items.filter((item) => (item.kind === "channel") === (tab === "channels"));
  return [...new Map(list.map((item) => [item.id, item])).values()];
}
