import type { ChatListItem } from "@/components/ChatList/ChatList";

export const CHAT_TABS = ["personal", "channels", "frequent"] as const;
export type ChatTab = (typeof CHAT_TABS)[number];

const KEY = "christapp:chat:tab";

export function loadChatTab(): ChatTab {
  try {
    const v = localStorage.getItem(KEY);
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

/** Строки вкладки без повторов. «Частые» идут в порядке рейтинга, остальные - как в общем списке. */
export function chatsForTab(items: ChatListItem[], tab: ChatTab, frequentIds: readonly string[]): ChatListItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  if (tab === "frequent") return [...new Set(frequentIds)].flatMap((id) => byId.get(id) ?? []);
  return [...byId.values()].filter((item) => (item.kind === "channel") === (tab === "channels"));
}
