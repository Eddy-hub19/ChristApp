import { useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export type Kind = "toy" | "gift" | "garland";
export const SLOTS: Record<Kind, number> = { toy: 5, gift: 1, garland: 1 };
export const DESIGNS: Record<Kind, readonly string[]> = {
  toy: ["ball-red", "ball-gold", "ball-blue", "ball-silver", "snowflake", "star", "angel", "bell", "bible", "cross", "sheep", "crown", "horse", "house", "bow"],
  gift: ["gift-red", "gift-blue", "gift-green", "gift-gold", "gift-purple", "gift-white"],
  garland: ["lights-warm", "lights-color", "beads-gold", "tinsel-silver"],
};
export const WISH_MAX = 300;

export type Point = { x: number; y: number };
export type Layout = Record<Kind, Point[]>;
export type TreeItem = { id: string; kind: Kind; design: string; zone: number; spot: number; wish: boolean };
export type MyItem = TreeItem & { slot: number; text: string; hidden: boolean };
export type Me = { showName: boolean; seenIntro: boolean; seenGreeting: boolean; items: MyItem[] };
export type Stats = { participants: number; toys: number; gifts: number; garlands: number; wishes: number };
export type EventState = {
  serverNow: string;
  phase: "off" | "upcoming" | "live" | "ended";
  startsAt: string;
  greetingAt: string;
  endsAt: string;
  me: Me | null;
  stats: Stats | null;
  layout: Layout | null;
  /** Насколько часы сервера впереди часов устройства, мс. */
  offset: number;
};
export type Owner = { name: string; avatarUrl: string | null };
export type ItemInfo = { mine: boolean; slot: number | null; wish: string; owner: Owner | null };
export type Wish = { id: string; design: string; wish: string; mine: boolean; author: Owner | null };
export type Placement = { kind: Kind; slot: number; design: string; zone?: number; x?: number; y?: number; wish?: string };

/** Откуда сцена берёт данные: сервер или локальный предпросмотр администратора. */
export type EventApi = {
  place: (p: Placement) => Promise<MyItem>;
  item: (id: string) => Promise<ItemInfo>;
  wishes: (cursor: string) => Promise<{ nextCursor: string | null; wishes: Wish[] }>;
  report: (id: string) => Promise<unknown>;
  updateMe: (patch: { showName?: boolean; seenIntro?: boolean; seenGreeting?: boolean }) => Promise<unknown>;
};

export async function newYearFetch<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await apiFetch(`${getHttpApiBase()}/new-year${path}`, {
    method,
    headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = (await res.json().catch(() => null)) as { message?: unknown } | null;
  if (!res.ok) throw new Error(typeof data?.message === "string" ? data.message : "failed");
  return data as T;
}

export async function fetchEventState(): Promise<EventState> {
  const sent = Date.now();
  const state = await newYearFetch<Omit<EventState, "offset">>("");
  // половина времени запроса - поправка на дорогу ответа
  return { ...state, offset: new Date(state.serverNow).getTime() + (Date.now() - sent) / 2 - Date.now() };
}

export const serverApi: EventApi = {
  place: (p) => newYearFetch("/items", "PUT", p),
  item: (id) => newYearFetch(`/items/${id}`),
  wishes: (cursor) => newYearFetch(`/wishes${cursor ? `?cursor=${cursor}` : ""}`),
  report: (id) => newYearFetch(`/wishes/${id}/report`, "POST"),
  updateMe: (patch) => newYearFetch("/me", "PATCH", patch),
};

export const newYearKeys = { state: ["new-year", "state"] as const, tree: ["new-year", "tree"] as const };

/* --- открыта ли сцена: кнопка на главном экране и хост живут в разных местах --- */
let open = false;
const listeners = new Set<() => void>();
export function setEventOpen(next: boolean) {
  open = next;
  listeners.forEach((l) => l());
}
export const useEventOpen = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => open,
    () => false,
  );
