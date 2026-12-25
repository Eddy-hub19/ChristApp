import createSocket from "socket.io-client";
import { getDirectApiOrigin, getSocketPath } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";

/** Минимальный контракт сокета: тот же интерфейс у настоящего socket.io и у фейка в тестовом стенде. */
export interface BSock {
  on(ev: string, fn: (...a: never[]) => void): unknown;
  off(ev: string, fn?: (...a: never[]) => void): unknown;
  emit(ev: string, ...a: unknown[]): unknown;
  disconnect(): unknown;
}
export type GiftTuple = [number, number, number, number];
/** Свой дар: [id, записка]. */
export type MineTuple = [number, string | null];
export type PlaceRes = { ok: true; gift: GiftTuple; left: number } | { ok: false; error: string };
export interface InitMsg {
  open: boolean;
  extent: number;
  gifts: GiftTuple[];
  left: number;
  mine?: MineTuple[];
  stats: { gifts: number; users: number };
}

export async function connectBethlehem(): Promise<BSock | null> {
  let token = getAuthToken();
  if (!token) token = await ensureAccessToken();
  if (!token) return null;
  return createSocket(`${getDirectApiOrigin()}/bethlehem`, {
    path: getSocketPath(),
    auth: (cb: (data: object) => void) => cb({ token: getAuthToken() ?? token }),
    transports: ["websocket"],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  }) as unknown as BSock;
}
