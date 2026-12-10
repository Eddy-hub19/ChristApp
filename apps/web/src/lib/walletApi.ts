import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Баланс валюты текущего человека (backend: GET /flock/wallet, ничего не начисляет). */
export type Wallet = { rubies: number; emeralds: number; giftedToday: boolean };

export async function fetchWallet(): Promise<Wallet> {
  const res = await apiFetch(`${getHttpApiBase()}/flock/wallet`, {
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as Partial<Wallet>;
  return { rubies: Math.max(0, Number(data.rubies) || 0), emeralds: Math.max(0, Number(data.emeralds) || 0), giftedToday: Boolean(data.giftedToday) };
}

/** Код ошибки подарка из ответа сервера (not_enough, gift_limit, not_friends ...) или null. */
export class GiftError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? "gift failed");
  }
}

/** Подарить другу 1 рубин из своего баланса (не чаще раза в сутки). */
export async function giftRuby(userId: string): Promise<{ rubies: number }> {
  const res = await apiFetch(`${getHttpApiBase()}/flock/gift/${encodeURIComponent(userId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: unknown; message?: { code?: unknown } };
    const code = typeof body.code === "string" ? body.code : typeof body.message?.code === "string" ? body.message.code : null;
    throw new GiftError(code);
  }
  return res.json() as Promise<{ rubies: number }>;
}
