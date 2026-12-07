import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { syncBibleProgressToServer } from "@/lib/bibleReadingProgress";

/**
 * Серия дней подряд. Источник правды - сервер (`POST /users/me/streak`); здесь только запись визита и локальный кэш, чтобы огонёк
 * рисовался сразу и без сети. Кэш привязан к пользователю: на общем браузере чужая серия не показывается.
 * Старый ключ localStorage (`christapp_daily_streak_v1`) переносится на сервер один раз и затем удаляется.
 */
const LEGACY_KEY = "christapp_daily_streak_v1";
const CACHE_KEY = "christapp_streak_cache_v2";
/** Событие для экранов, которые показывают серию: кэш обновился ответом сервера. */
export const APP_STREAK_CHANGED_EVENT = "christapp:streak-changed";

type Cache = { userId: string; ymd: string; streak: number; countedToday: boolean };

export function getLocalYmd(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function readCache(userId: string | undefined): Cache | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<Cache>;
    if (c.userId !== userId || typeof c.ymd !== "string" || typeof c.streak !== "number") return null;
    return { userId, ymd: c.ymd, streak: Math.max(0, c.streak), countedToday: Boolean(c.countedToday) };
  } catch {
    return null;
  }
}

function writeCache(c: Cache) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    // quota / private mode
  }
  window.dispatchEvent(new Event(APP_STREAK_CHANGED_EVENT));
}

/** Старая серия из браузера (для разового переноса на сервер). */
function readLegacySeed(): { lastYmd: string; count: number } | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { lastVisitYmd?: unknown; streak?: unknown };
    if (typeof p.lastVisitYmd !== "string" || typeof p.streak !== "number" || p.streak < 1) return null;
    return { lastYmd: p.lastVisitYmd, count: p.streak };
  } catch {
    return null;
  }
}

let inFlight: Promise<number> | null = null;

/**
 * Вызывать после авторизации (можно часто): за календарный день на сервер уходит один запрос, остальное берётся из кэша.
 * Возвращает актуальную серию; при ошибке сети - то, что в кэше (сервер засчитает визит при следующем заходе).
 */
export function recordDailyVisit(userId: string): Promise<number> {
  if (typeof window === "undefined") return Promise.resolve(0);
  // заодно (редко и дёшево) сообщаем серверу прогресс чтения Библии для профиля
  syncBibleProgressToServer(8000);
  const today = getLocalYmd();
  const cached = readCache(userId);
  if (cached && cached.ymd === today && cached.countedToday) return Promise.resolve(cached.streak);
  if (inFlight) return inFlight;
  const seed = readLegacySeed();
  inFlight = (async () => {
    try {
      const res = await apiFetch(`${getHttpApiBase()}/users/me/streak`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAuthToken() ?? ""}` },
        body: JSON.stringify({ ymd: today, ...(seed ? { seed } : {}) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { streak: number; countedToday: boolean };
      writeCache({ userId, ymd: today, streak: data.streak, countedToday: data.countedToday });
      try {
        window.localStorage.removeItem(LEGACY_KEY); // перенесено на сервер
      } catch {
        // ignore
      }
      return data.streak;
    } catch {
      return cached?.streak ?? 0;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Серия для UI из кэша: вчерашний результат ещё живёт (цепочка не оборвана), позавчерашний - уже нет. */
export function getAppStreak(userId: string | undefined): number {
  const c = readCache(userId);
  if (!c || c.streak < 1) return 0;
  if (c.ymd === getLocalYmd()) return c.streak;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return c.ymd === getLocalYmd(y) ? c.streak : 0;
}

/** Сегодняшний день уже засчитан сервером (огонёк яркий). */
export function hasVisitedToday(userId: string | undefined): boolean {
  const c = readCache(userId);
  return Boolean(c && c.countedToday && c.ymd === getLocalYmd());
}
