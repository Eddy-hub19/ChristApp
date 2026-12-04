import { queryKeys } from "@/lib/queryKeys";
import {
  getCommentaryChapterIndex,
  getVerseCommentary,
} from "@/lib/commentaryApi";

/** Толкования не меняются: держим в кеше неделю и не перезапрашиваем при фокусе. */
const COMMENTARY_GC_MS = 7 * 24 * 60 * 60 * 1000;

export function commentaryChapterQueryOptions(book: number, chapter: number) {
  return {
    queryKey: queryKeys.commentary.chapter(book, chapter),
    queryFn: () => getCommentaryChapterIndex(book, chapter),
    staleTime: Infinity,
    gcTime: COMMENTARY_GC_MS,
  };
}

export function verseCommentaryQueryOptions(
  book: number,
  chapter: number,
  verse: number,
) {
  return {
    queryKey: queryKeys.commentary.verse(book, chapter, verse),
    queryFn: () => getVerseCommentary(book, chapter, verse),
    staleTime: Infinity,
    gcTime: COMMENTARY_GC_MS,
  };
}
