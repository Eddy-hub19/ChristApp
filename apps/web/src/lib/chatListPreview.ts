import { chatMessagePreview, type ChatMessagePreviewInput } from "@/lib/chatMessagePreview";
import type { PreviewTranslator } from "@/lib/mediaPreviewLabel";

/** Последнее сообщение строки списка. Подпись строится при отрисовке, поэтому всегда на текущем языке. */
export type ChatListLast = ChatMessagePreviewInput & {
  sender?: string;
  own?: boolean;
};

export function chatListPreview(last: ChatListLast, t: PreviewTranslator, youLabel: string, showSender: boolean): string {
  // для медиа сервер кладёт в content свою подпись - берём подпись по типу
  const isMedia = Boolean(last.type && last.type !== "TEXT");
  const body = chatMessagePreview({ ...last, content: isMedia ? "" : last.content }, t).replace(/\s+/g, " ").trim();
  if (!body) return "";
  if (showSender) return last.sender ? `${last.sender}: ${body}` : body;
  return last.own ? `${youLabel}: ${body}` : body;
}
