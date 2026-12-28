import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";

/** Состояние платных фонов с сервера (GET /backgrounds). */
export type BackgroundsState = {
  /** Смарагды игрока. */
  emeralds: number;
  /** Цена иллюстрированного фона в смарагдах. */
  price: number;
  /** Рубины игрока и цена градиентного фона в рубинах. */
  rubies: number;
  rubyPrice: number;
  /** Доступные платные фоны: купленные или все (у админа). */
  owned: string[];
  admin: boolean;
};

/** Ошибка сервера с машинным кодом (`not_enough`, `already_owned`, `invalid_background`). */
export class BackgroundsError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code ?? `backgrounds request failed: ${status}`);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new BackgroundsError(401, null);
  const res = await apiFetch(`${getHttpApiBase()}/backgrounds${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string } & Record<string, unknown>;
    throw new BackgroundsError(res.status, typeof body.code === "string" ? body.code : null, body);
  }
  return (await res.json()) as T;
}

export const fetchBackgroundsState = () => call<BackgroundsState>("");
export const buyBackgroundRequest = (id: string) => call<BackgroundsState>(`/${encodeURIComponent(id)}/buy`, { method: "POST" });
