import { defaultTranslationForLang, isAllowedTranslation } from "@/lib/bibleTranslations";
import { parseBibleKey } from "./cards";
import { sharePaths } from "./links";
import type { ShareRef } from "./registry";

/** Что показывать для `/bible/<книга>?chapter=&verse=&tr=`: книгу, главу, стих (или отрывок) либо выпавшую в «Открой Писание». */
export function bibleShareTarget(
  book: string,
  query: { chapter?: string; verse?: string; share?: string; tr?: string },
  lang: string,
): { ref: ShareRef; path: string } {
  const code = book.toUpperCase();
  const chapter = /^\d{1,3}$/.test(query.chapter ?? "") ? Number(query.chapter) : null;
  if (!chapter || !parseBibleKey(`${code}-${chapter}`)) {
    return { ref: { kind: "book", key: code }, path: `/bible/${encodeURIComponent(book)}` };
  }
  const tr = query.tr && isAllowedTranslation(query.tr) ? query.tr : undefined;
  const suffix = tr && tr !== defaultTranslationForLang(lang) ? `_${tr}` : "";
  const verse = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(query.verse ?? "");
  const parsed = verse ? parseBibleKey(`${code}-${chapter}-${Number(verse[1])}${verse[2] ? `-${Number(verse[2])}` : ""}`) : null;
  if (parsed?.from) {
    const range = parsed.to ? `-${parsed.to}` : "";
    return { ref: { kind: "verse", key: `${code}-${chapter}-${parsed.from}${range}${suffix}` }, path: sharePaths.verse(code, chapter, parsed.from, parsed.to, tr) };
  }
  if (query.share === "random") {
    return { ref: { kind: "random", key: `${code}-${chapter}${suffix}` }, path: sharePaths.randomChapter(code, chapter, tr) };
  }
  return { ref: { kind: "chapter", key: `${code}-${chapter}${suffix}` }, path: sharePaths.chapter(code, chapter, tr) };
}
