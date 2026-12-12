import { fetchFullChapter } from "@/lib/bibleApi";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import type { MemorizeRef } from "./api";

/** Текст стиха(ов) для заучивания: из обычного источника Библии, с кэшем в памяти и в localStorage (на случай недоступного источника). */
export class VerseTextUnavailable extends Error {
  constructor() {
    super("verse text unavailable");
  }
}

const memory = new Map<string, string>();
const STORAGE_PREFIX = "memorize-text:";

const keyOf = (r: MemorizeRef) => `${r.translation}|${r.bookId}|${r.chapter}|${r.verseStart}-${r.verseEnd}`;

export function joinVerses(rows: { verse: number; text: unknown }[], from: number, to: number): string | null {
  const parts: string[] = [];
  for (let v = from; v <= to; v++) {
    const row = rows.find((r) => Number(r.verse) === v);
    const text = row ? scripturePlainText(row.text) : "";
    if (!text) return null;
    parts.push(text);
  }
  return parts.join(" ");
}

function readStored(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

function writeStored(key: string, text: string) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, text);
  } catch {
    /* квота или приватный режим - кэш необязателен */
  }
}

export async function loadVerseText(ref: MemorizeRef): Promise<string> {
  const key = keyOf(ref);
  const cached = memory.get(key);
  if (cached) return cached;
  let text: string | null = null;
  try {
    const rows = (await fetchFullChapter(ref.bookId, ref.chapter, ref.translation)) as { verse: number; text: unknown }[];
    text = Array.isArray(rows) ? joinVerses(rows, ref.verseStart, ref.verseEnd) : null;
  } catch {
    text = null;
  }
  if (!text) text = readStored(key);
  if (!text) throw new VerseTextUnavailable();
  memory.set(key, text);
  writeStored(key, text);
  return text;
}
