import { queryKeys } from "@/lib/queryKeys";
import { getSavedVerses, getVerseHighlights } from "@/lib/versesApi";

export function savedVersesQueryKey() {
  return queryKeys.verses.saved();
}

export function fetchSavedVersesForQuery() {
  return getSavedVerses();
}

export function verseHighlightsQueryKey() {
  return queryKeys.verses.highlights();
}

export function fetchVerseHighlightsForQuery() {
  return getVerseHighlights();
}
