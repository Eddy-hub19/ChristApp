import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import type { KingdomListItem } from "./kingdomApi";

/** Режим тестировщика: HTTP-часть лобби. Права проверяет сервер, клиент только спрашивает, что показать. */
export interface TesterState {
  tester: boolean;
  limit?: number;
  rooms?: KingdomListItem[];
  last?: number;
  events?: string[];
}

export interface TestInfo {
  story: { chapter: number; goals: { kind: string; have: number; need: number }[]; flags: Record<string, unknown> };
  scenario: { chapter: number; event?: string } | null;
  last: number;
  events: { id: string; chapter: number }[];
  territories: number[];
  zone: number | null;
  points: number[];
  perks: { skin: number; speed: number; body: number; wings: boolean; parrot: boolean; rubies: number; owned: string[] };
  god: boolean;
  checkpoint: boolean;
  diag: { hz: number; objects: number; x: number; y: number; hour: number; players: number };
  walk: { x0: number; y0: number; x1: number; y1: number }[];
}

async function call<T>(method: "GET" | "POST", path: string): Promise<T | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await apiFetch(`${getHttpApiBase()}/kingdom/tester${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const fetchTester = () => call<TesterState>("GET", "");
export const removeTestKingdom = (code: string) => call<{ status: string }>("POST", `/${code}/delete`);
