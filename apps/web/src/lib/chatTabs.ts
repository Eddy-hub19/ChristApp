import type { ChatListItem } from "@/components/ChatList/ChatList";

export const CHAT_TABS = ["personal", "channels", "frequent"] as const;
export type ChatTab = (typeof CHAT_TABS)[number];

/** Выбор помним только в памяти: при переходах по приложению вкладка остаётся, новый запуск открывает «Личные». */
let chosen: ChatTab | null = null;

export function loadChatTab(): ChatTab {
  // ссылка /chat?tab=channels открывает нужную вкладку
  const v = new URLSearchParams(globalThis.location?.search).get("tab") ?? chosen;
  return CHAT_TABS.find((tab) => tab === v) ?? "personal";
}

export function saveChatTab(tab: ChatTab) {
  chosen = tab;
}

/** Строки вкладки без повторов. «Частые» - уже готовый список людей по убыванию активности. */
export function chatsForTab(items: ChatListItem[], tab: ChatTab, frequent: ChatListItem[]): ChatListItem[] {
  const list = tab === "frequent" ? frequent : items.filter((item) => (item.kind === "channel") === (tab === "channels"));
  return [...new Map(list.map((item) => [item.id, item])).values()];
}
