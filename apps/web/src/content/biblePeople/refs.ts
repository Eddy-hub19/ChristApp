import { bookDisplayName, canonicalChapterCount } from "@/lib/bibleBooks";
import type { PeopleLang, Ref } from "./types";

const REF_RE = /^([1-3A-Z][A-Z]{2}) (\d{1,3})(?::(\d{1,3})(?:-(\d{1,3}))?)?$/;

export type ParsedRef = { book: string; chapter: number; verse?: number; verseTo?: number };

export function parseRef(ref: Ref): ParsedRef | null {
  const m = REF_RE.exec(ref);
  if (!m) return null;
  const [, book, c, v, to] = m;
  const chapter = Number(c);
  const max = canonicalChapterCount(book);
  if (!max || chapter < 1 || chapter > max) return null;
  const verse = v ? Number(v) : undefined;
  const verseTo = to ? Number(to) : undefined;
  if (verse === 0 || (verseTo !== undefined && verseTo <= verse!)) return null;
  return { book, chapter, verse, verseTo };
}

/** Адрес существующей читалки: перевод она берёт из сохранённого выбора пользователя. */
export function refHref(ref: Ref): string {
  const p = parseRef(ref);
  if (!p) return "/bible";
  return `/bible/${p.book}?chapter=${p.chapter}${p.verse ? `&verse=${p.verse}` : ""}`;
}

export function refLabel(ref: Ref, lang: PeopleLang): string {
  const p = parseRef(ref);
  if (!p) return ref;
  const verses = p.verse ? `:${p.verse}${p.verseTo ? `-${p.verseTo}` : ""}` : "";
  return `${bookDisplayName(p.book, lang)} ${p.chapter}${verses}`;
}
