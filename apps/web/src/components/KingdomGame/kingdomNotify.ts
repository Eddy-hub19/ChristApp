/** Уведомления о сообщениях напарника: короткая очередь и настройка «показывать». */
export const NOTE_MS = 6000;
export const NOTE_OUT_MS = 300;
export const NOTE_MAX = 3;

export interface ChatNote {
  id: number;
  name: string;
  skin: number;
  text: string;
}

/** Новое уведомление снизу; лишние (самые старые) уходят. */
export const pushNote = (list: readonly ChatNote[], note: ChatNote): ChatNote[] => [...list, note].slice(-NOTE_MAX);

const KEY = "kingdom.chatNotify";

export function loadChatNotify(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

export function storeChatNotify(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* приватный режим: настройка живёт до перезагрузки */
  }
}
