import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";

const CACHE_KEY = "tabBarConfig";
const DEFAULT_START = "/chat";
const SEASONAL_START = "/bethlehem";

type Cfg = { bethlehem?: boolean; bethlehemEndsAt?: string | null };

/** Сезонная вкладка действует, если сервер её включил и срок (если задан) не вышел. */
function seasonal(c: Cfg | null | undefined, now = Date.now()): boolean {
  if (!c || c.bethlehem !== true) return false;
  if (c.bethlehemEndsAt) {
    const end = Date.parse(c.bethlehemEndsAt);
    if (Number.isFinite(end) && now > end) return false;
  }
  return true;
}

function readCache(): Cfg | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Cfg | null;
  } catch {
    return null;
  }
}

/**
 * Стартовая вкладка при обычном запуске: «Вифлеем», пока сезонная вкладка включена, иначе чаты.
 * Только для запуска без цели: глубокие ссылки, уведомления и возврат из фона сюда не попадают и не перенаправляются.
 * Сначала свежий ответ сервера (с коротким таймаутом), при сбое - последний известный из кэша.
 */
export async function resolveStartPath(): Promise<string> {
  const token = getAuthToken();
  if (token) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 1500);
      const res = await apiFetch(`${getHttpApiBase()}/app/tab-bar`, { headers: { Authorization: `Bearer ${token}` }, signal: ctl.signal });
      clearTimeout(timer);
      if (res.ok) return seasonal((await res.json()) as Cfg) ? SEASONAL_START : DEFAULT_START;
    } catch {
      /* нет сети или таймаут: берём кэш */
    }
  }
  return seasonal(readCache()) ? SEASONAL_START : DEFAULT_START;
}
