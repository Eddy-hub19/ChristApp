import { bookDisplayName } from "@/lib/bibleBooks";
import type { MemorizeItem } from "@/lib/memorize/api";

export function refLabel(item: Pick<MemorizeItem, "bookId" | "chapter" | "verseStart" | "verseEnd">, lang: string): string {
  const range = item.verseEnd > item.verseStart ? `${item.verseStart}-${item.verseEnd}` : `${item.verseStart}`;
  return `${bookDisplayName(item.bookId, lang)} ${item.chapter}:${range}`;
}
