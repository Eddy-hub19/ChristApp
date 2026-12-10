import axios from "axios";
import { BIBLE_BOOKS } from "@/lib/bibleBooks";

/** Основной источник текста Библии (задаётся NEXT_PUBLIC_BIBLE_API_URL) и публичный запасной. */
export const PRIMARY_BIBLE_API = (process.env.NEXT_PUBLIC_BIBLE_API_URL || "https://api.prayerpulse.io").replace(/\/$/, "");
export const FALLBACK_BIBLE_API = "https://bolls.life";

const PRIMARY_TIMEOUT_MS = 8_000;
const FALLBACK_TIMEOUT_MS = 20_000;
/** После сбоя основного источника минуту сразу идём в запасной, чтобы читалка не ждала таймаут на каждом запросе. */
const PRIMARY_COOLDOWN_MS = 60_000;

const NUM_BY_ID = new Map(BIBLE_BOOKS.map((b) => [b.id, b.num]));
const ID_BY_NUM = new Map(BIBLE_BOOKS.map((b) => [b.num, b.id]));

export type FallbackRequest = { url: string; transform?: (data: unknown) => unknown };

/**
 * Перевод запроса к основному API (`/bible/...`) в запрос к bolls.life, у которого тот же формат данных.
 * Различия: книги там нумерованы (1…66) вместо кодов USFM, а в списке книг нет поля `id`.
 */
export function toFallbackRequest(path: string, search = "", base = FALLBACK_BIBLE_API): FallbackRequest | null {
  const parts = path.replace(/^\/+/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] !== "bible") return null;
  const [, kind, translation, book, chapter] = parts;
  const tr = encodeURIComponent(translation ?? "");

  if (kind === "get-languages") return { url: `${base}/static/bolls/app/views/languages.json` };

  if (kind === "get-books" && translation) {
    return {
      url: `${base}/get-books/${tr}/`,
      transform: (data) =>
        Array.isArray(data)
          ? data.map((b: { bookid?: number }) => ({ ...b, id: ID_BY_NUM.get(Number(b.bookid)) }))
          : data,
    };
  }

  if (kind === "get-text" && translation && book && chapter) {
    const num = NUM_BY_ID.get(book) ?? (/^\d+$/.test(book) ? Number(book) : null);
    if (!num || !/^\d+$/.test(chapter)) return null;
    return { url: `${base}/get-text/${tr}/${num}/${chapter}/` };
  }

  if (kind === "search" && translation) {
    const q = new URLSearchParams(search.replace(/^\?/, "")).get("search");
    if (!q) return null;
    return { url: `${base}/search/${tr}/?search=${encodeURIComponent(q)}` };
  }

  return null;
}

let primaryDownUntil = 0;

/** Текст Библии не меняется: ответы запасного источника кэшируем, чтобы не упираться в его лимиты запросов. */
const FALLBACK_CACHE_TTL_MS = 60 * 60 * 1000;
const FALLBACK_CACHE_MAX = 600;
const fallbackCache = new Map<string, { at: number; data: unknown }>();

export function resetBibleUpstreamState() {
  primaryDownUntil = 0;
  fallbackCache.clear();
}

export type UpstreamResult = { status: number; data: unknown; source: "primary" | "fallback" };

type Get = (url: string, timeoutMs: number) => Promise<{ status: number; data: string }>;

const defaultGet: Get = async (url, timeout) => {
  const res = await axios.get<string>(url, {
    responseType: "text",
    validateStatus: () => true,
    timeout,
    maxRedirects: 3,
    headers: { Accept: "application/json, text/plain, */*", "User-Agent": "Mozilla/5.0 (compatible; ChristApp)" },
  });
  return { status: res.status, data: typeof res.data === "string" ? res.data : JSON.stringify(res.data) };
};

const parse = (text: string): unknown | undefined => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Запрос к Bible API: сначала основной источник, при сетевой ошибке, таймауте или 5xx - запасной (bolls.life).
 * 4xx основного источника возвращаются как есть (это ошибка запроса, а не недоступность).
 */
export async function fetchBibleUpstream(path: string, search = "", get: Get = defaultGet, now: () => number = Date.now): Promise<UpstreamResult> {
  const fallback = toFallbackRequest(path, search);

  if (!fallback || now() >= primaryDownUntil) {
    try {
      const res = await get(`${PRIMARY_BIBLE_API}${path}${search}`, PRIMARY_TIMEOUT_MS);
      const data = parse(res.data);
      if (res.status < 500 && (res.status >= 400 || data !== undefined)) {
        return { status: res.status, data: data ?? res.data, source: "primary" };
      }
    } catch {
      /* недоступен: пробуем запасной */
    }
    primaryDownUntil = now() + PRIMARY_COOLDOWN_MS;
  }

  if (!fallback) return { status: 502, data: { error: "Bible API unavailable" }, source: "primary" };
  const cached = fallbackCache.get(fallback.url);
  if (cached && now() - cached.at < FALLBACK_CACHE_TTL_MS) return { status: 200, data: cached.data, source: "fallback" };
  const res = await get(fallback.url, FALLBACK_TIMEOUT_MS);
  const data = parse(res.data);
  if (res.status < 200 || res.status >= 300 || data === undefined) {
    return { status: res.status >= 400 ? res.status : 502, data: { error: "Bible API unavailable" }, source: "fallback" };
  }
  const out = fallback.transform ? fallback.transform(data) : data;
  if (fallbackCache.size >= FALLBACK_CACHE_MAX) fallbackCache.delete(fallbackCache.keys().next().value as string);
  fallbackCache.set(fallback.url, { at: now(), data: out });
  return { status: 200, data: out, source: "fallback" };
}
