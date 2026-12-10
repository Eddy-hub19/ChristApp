import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Баланс валюты текущего человека (backend: GET /flock/wallet, ничего не начисляет). */
export type Wallet = { rubies: number; emeralds: number };

export async function fetchWallet(): Promise<Wallet> {
  const res = await apiFetch(`${getHttpApiBase()}/flock/wallet`, {
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as Partial<Wallet>;
  return { rubies: Math.max(0, Number(data.rubies) || 0), emeralds: Math.max(0, Number(data.emeralds) || 0) };
}
