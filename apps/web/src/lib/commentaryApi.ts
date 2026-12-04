import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

const API_URL = getHttpApiBase();

export type CommentaryChapterIndex = {
  hasIntro: boolean;
  /** Диапазоны стихов [с, по], у которых есть толкование. */
  ranges: Array<[number, number]>;
};

export type CommentaryItem = {
  verseStart: number;
  verseEnd: number | null;
  reference: string | null;
  quote: string | null;
  paragraphs: string[];
  sourceUrl: string;
};

async function getJson<T>(path: string): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error("Not authenticated");
  const res = await apiFetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Commentary request failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Лёгкий индекс: у каких стихов главы есть толкование (текст не грузится). */
export function getCommentaryChapterIndex(bookNumber: number, chapter: number) {
  return getJson<CommentaryChapterIndex>(`/commentary/chapter/${bookNumber}/${chapter}`);
}

/** Текст толкования - только когда пользователь открыл стих. verse = 0 - введение к главе. */
export function getVerseCommentary(bookNumber: number, chapter: number, verse: number) {
  return getJson<{ items: CommentaryItem[] }>(
    `/commentary/verse/${bookNumber}/${chapter}/${verse}`,
  );
}
