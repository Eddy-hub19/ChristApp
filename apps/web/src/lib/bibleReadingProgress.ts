import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Синхронно з BibleReader / prefetch таба «Біблія». */
export const BIBLE_LAST_READ_STORAGE_KEY = "lastRead";

/** Унікальні ключі «книга|глава», зараховані після дочитування до кінця. */
export const BIBLE_READ_CHAPTERS_STORAGE_KEY = "bibleReadChaptersV1";

/** Подія в тому ж вікні (storage не спрацьовує в тій самій вкладці). */
export const BIBLE_READING_PROGRESS_CHANGED_EVENT =
  "christapp:bible-reading-progress";

/** Протестантський канон, усього глав (для кільця й «залишилось до кола»). */
export const TOTAL_BIBLE_CHAPTERS = 1189;

export type BibleLastRead = {
  bookId: string;
  chapter: number;
  bookName?: string;
};

function parseLastRead(raw: string | null): BibleLastRead | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BibleLastRead>;
    if (!parsed?.bookId || typeof parsed.chapter !== "number") return null;
    return {
      bookId: String(parsed.bookId),
      chapter: parsed.chapter,
      bookName:
        typeof parsed.bookName === "string" ? parsed.bookName : undefined,
    };
  } catch {
    return null;
  }
}

export function readBibleLastReadFromStorage(): BibleLastRead | null {
  if (typeof window === "undefined") return null;
  return parseLastRead(
    window.localStorage.getItem(BIBLE_LAST_READ_STORAGE_KEY),
  );
}

function readChapterKeysFromStorage(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BIBLE_READ_CHAPTERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

/** Набор «книга|глава» прочитанных глав. */
export function getReadChapterKeySet(): Set<string> {
  return new Set(readChapterKeysFromStorage());
}

export function getReadChaptersCount(): number {
  return readChapterKeysFromStorage().length;
}

export function getBibleReadingProgressFraction(): number {
  const n = getReadChaptersCount();
  if (n <= 0) return 0;
  return Math.min(1, n / TOTAL_BIBLE_CHAPTERS);
}

let lastSyncedSig = "";
let syncTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Отправляет серверу свой прогресс чтения (число глав и последнее место) для профиля: с задержкой, одним запросом и только если
 * что-то изменилось. Ошибки сети молча игнорируются: следующая отправка повторит.
 */
export function syncBibleProgressToServer(delayMs = 3000): void {
  if (typeof window === "undefined") return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    syncTimer = null;
    const chapters = getReadChaptersCount();
    const last = readBibleLastReadFromStorage();
    const body = {
      chapters: Math.min(TOTAL_BIBLE_CHAPTERS, chapters),
      ...(last && /^[A-Za-z0-9]{3}$/.test(last.bookId) && last.chapter >= 1 ? { lastBook: last.bookId, lastChapter: last.chapter } : {}),
    };
    const sig = JSON.stringify(body);
    if (sig === lastSyncedSig || (chapters === 0 && !last)) return;
    try {
      const token = getAuthToken();
      if (!token) return;
      const res = await apiFetch(`${getHttpApiBase()}/users/me/bible-progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (res.ok) lastSyncedSig = sig;
    } catch {
      // оффлайн: отправим при следующем изменении или входе
    }
  }, delayMs);
}

export function chapterProgressKey(bookId: string, chapter: number): string {
  return `${bookId}|${chapter}`;
}

export function markBibleChapterCompleted(
  bookId: string,
  chapter: number,
): boolean {
  if (typeof window === "undefined") return false;
  const key = chapterProgressKey(bookId, chapter);
  const keys = readChapterKeysFromStorage();
  if (keys.includes(key)) return false;
  keys.push(key);
  try {
    window.localStorage.setItem(
      BIBLE_READ_CHAPTERS_STORAGE_KEY,
      JSON.stringify(keys),
    );
    window.dispatchEvent(new Event(BIBLE_READING_PROGRESS_CHANGED_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function getBibleReadingProgressSnapshot(): {
  readCount: number;
  fraction: number;
  lastRead: BibleLastRead | null;
  remainingToFullCanon: number;
} {
  const readCount = getReadChaptersCount();
  return {
    readCount,
    fraction: getBibleReadingProgressFraction(),
    lastRead: readBibleLastReadFromStorage(),
    remainingToFullCanon: Math.max(0, TOTAL_BIBLE_CHAPTERS - readCount),
  };
}
