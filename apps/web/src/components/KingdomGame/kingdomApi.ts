import type { ChapterTimes } from "./campaign/campaignTimes";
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

import type { CampaignSnapshot } from "./campaign/campaignData";

export interface KingdomListItem {
  code: string;
  name: string;
  mode: "solo" | "coop";
  owner: boolean;
  chapter: number;
  /** Последняя доступная королевству глава; нет у старого сервера (тогда конец блока 1). */
  end?: number;
  /** Последняя глава, которую показывает карта; нет у старого сервера. */
  top?: number;
  partner: string | null;
  updatedAt: string;
  /** Запрос на удаление/сброс, ждущий согласия: `by` - кто просит. */
  pending: { action: "delete" | "reset"; by: "me" | "partner" } | null;
  /** Время игры/прохождения: ms (null - неизвестно), done - пройдено, partial - счёт с момента обновления. */
  play?: { ms: number | null; done: boolean; partial: boolean };
  times?: ChapterTimes;
  /** Сводка сохранения для карты глав: здания и уровни, жители, противники, награды (нет у старых ответов). */
  map?: CampaignSnapshot;
  /** Этап зимней ёлки (для карты мира). */
  winterTree?: number;
}
export interface KingdomList {
  limit: number;
  rooms: KingdomListItem[];
  /** Маска действующих зимних возможностей; нет - сезона нет. */
  season?: number;
}

export const fetchKingdomList = () => call<KingdomList>("/list");

export interface KingdomInviteState {
  name: string;
  role: "owner" | "guest" | null;
  accepted: boolean;
  solo: boolean;
}
/** `null` - такого королевства больше нет. */
export async function fetchKingdomInvite(code: string): Promise<KingdomInviteState | null> {
  try {
    return await call<KingdomInviteState>(`/invite/${encodeURIComponent(code)}`);
  } catch (e) {
    if (e instanceof Error && e.message === "kingdom 404") return null;
    throw e;
  }
}

export class KingdomRequestError extends Error {
  constructor(status: number, readonly code?: string) {
    super(`kingdom ${status}`);
  }
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error("unauthorized");
  const res = await apiFetch(`${getHttpApiBase()}/kingdom${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { code?: unknown; message?: { code?: unknown } } | null;
    const code = data?.code ?? data?.message?.code;
    throw new KingdomRequestError(res.status, typeof code === "string" ? code : undefined);
  }
  return (await res.json()) as T;
}

export type RemoveStatus = { status: "done" | "pending" };
export const renameKingdom = (code: string, name: string) => send<{ ok: boolean }>("PATCH", `/${code}`, { name });
export const deleteKingdom = (code: string) => send<RemoveStatus>("POST", `/${code}/delete`);
export const resetKingdom = (code: string) => send<RemoveStatus>("POST", `/${code}/reset`);
export const cancelKingdomRequest = (code: string) => send<{ ok: boolean }>("POST", `/${code}/cancel`);
export const leaveKingdom = (code: string) => send<RemoveStatus>("POST", `/${code}/leave`);
/** Доступные облики (бесплатные + купленные в «Отаре») и выбранный. Не трогает экономику «Отары» (в отличие от /flock/me). */
export const selectKingdomSkin = (skin: number) => send<{ selected: number }>("POST", "/skins", { skin });
export const fetchKingdomSkins = () => call<{ skins: number[]; selected: number }>("/skins");

export function kingdomInviteUrl(origin: string, locale: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/${locale}/games/kingdom?room=${encodeURIComponent(code)}`;
}

export function parseKingdomCode(raw: string | null | undefined): string | null {
  const c = (raw ?? "").trim().toUpperCase();
  return /^[A-Z2-9]{6}$/.test(c) ? c : null;
}

export interface KingdomShopState {
  rubies: number;
  emeralds: number;
  vip: boolean;
  wingsOwned: boolean;
  wingsPrice: number;
  speedLvl: number;
  body: number;
  bodies: number[];
  speedPrice: number[];
  bodyPrice: number[];
  /** `price` - сколько спишется сейчас; `upgrade` - скин куплен в «Отаре», это доплата за королевство. */
  skins: { id: number; price: number; owned: boolean; upgrade?: boolean }[];
  vipSkins: number[];
  /** Доступный потолок скорости (4 - после 30-й главы). */
  speedMax?: number;
  parrotOwned?: boolean;
  parrotPrice?: number;
  fun?: { id: string; price: number; owned: boolean }[];
  wear?: string[];
  carpet?: { premium: boolean; readyIn: number; flyMs: number; cooldownMs: number };
  /** Коллекция «Легенды океана». */
  ocean?: { id: number; price: number; owned: boolean }[];
}
export const fetchKingdomShop = () => call<KingdomShopState>("/shop");
export const buyKingdomFun = (id: string, price: number) => send<{ rubies: number }>("POST", "/shop/fun", { id, price });
export const setKingdomWear = (wear: string[]) => send<{ wear: string[] }>("POST", "/shop/wear", { wear });
// цена с кнопки уходит на сервер: если администратор успел её изменить, покупка не пройдёт
export const buyKingdomParrot = (price: number) => send<{ rubies: number }>("POST", "/shop/parrot", { price });
export const buyKingdomOceanSkin = (skin: number, price: number) => send<{ rubies: number; skinId: number }>("POST", "/shop/ocean", { skin, price });
export const buyKingdomSpeed = (price: number) => send<{ rubies: number; speedLvl: number }>("POST", "/shop/speed", { price });
export const buyKingdomWings = (price: number) => send<{ emeralds: number; wingsOwned: boolean }>("POST", "/shop/wings", { price });
export const buyKingdomBody = (body: number, select = false, price?: number) => send<{ rubies?: number; body: number; bodies?: number[] }>("POST", "/shop/body", { body, select, price });
export const buyKingdomSkin = (skin: number, price: number) => send<{ rubies: number; skinId: number }>("POST", "/shop/skin", { skin, price });
export const fetchKingdomRewards = () => call<{ rewards: Record<number, number>; secret: number; total: number }>("/rewards");

export interface KingdomAchievement {
  id: string;
  rubies: number;
  unlocked: boolean;
}

export const fetchKingdomAchievements = () => call<{ achievements: KingdomAchievement[] }>("/achievements").then((r) => r.achievements);
