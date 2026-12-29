import { parseBibleKey } from "./cards";
import { sharePaths } from "./links";
import type { ShareRef } from "./registry";

/** Что показывать для `/bible/<книга>?chapter=&verse=`: книгу, главу, стих (или отрывок) либо выпавшую в «Открой Писание». */
export function bibleShareTarget(book: string, query: { chapter?: string; verse?: string; share?: string }): { ref: ShareRef; path: string } {
  const code = book.toUpperCase();
  const chapter = /^\d{1,3}$/.test(query.chapter ?? "") ? Number(query.chapter) : null;
  if (!chapter || !parseBibleKey(`${code}-${chapter}`)) {
    return { ref: { kind: "book", key: code }, path: `/bible/${encodeURIComponent(book)}` };
  }
  const verse = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(query.verse ?? "");
  if (verse && Number(verse[1]) > 0 && parseBibleKey(`${code}-${chapter}-${Number(verse[1])}`)) {
    const from = Number(verse[1]);
    const to = verse[2] && Number(verse[2]) > from && Number(verse[2]) <= 176 ? Number(verse[2]) : undefined;
    return { ref: { kind: "verse", key: `${code}-${chapter}-${from}${to ? `-${to}` : ""}` }, path: sharePaths.verse(code, chapter, from, to) };
  }
  if (query.share === "random") {
    return { ref: { kind: "random", key: `${code}-${chapter}` }, path: sharePaths.randomChapter(code, chapter) };
  }
  return { ref: { kind: "chapter", key: `${code}-${chapter}` }, path: sharePaths.chapter(code, chapter) };
}
