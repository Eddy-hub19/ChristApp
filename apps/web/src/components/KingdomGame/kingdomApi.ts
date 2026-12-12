import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";

async function call<T>(path: string): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error("unauthorized");
  const res = await apiFetch(`${getHttpApiBase()}/kingdom${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`kingdom ${res.status}`);
  return (await res.json()) as T;
}

export interface MyKingdom {
  room: { code: string; owner: boolean; chapter: number; partner: string | null } | null;
}

export const fetchMyKingdom = () => call<MyKingdom>("/mine");
/** Доступные облики (бесплатные + купленные в «Отаре») и выбранный. Не трогает экономику «Отары» (в отличие от /flock/me). */
export const fetchKingdomSkins = () => call<{ skins: number[]; selected: number }>("/skins");

export function kingdomInviteUrl(origin: string, locale: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/${locale}/games/kingdom?room=${encodeURIComponent(code)}`;
}

export function parseKingdomCode(raw: string | null | undefined): string | null {
  const c = (raw ?? "").trim().toUpperCase();
  return /^[A-Z2-9]{6}$/.test(c) ? c : null;
}
