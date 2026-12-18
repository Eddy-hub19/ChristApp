import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

export type PromoReward = { rewardType: "rubies" | "emeralds"; amount: number; rubies?: number; emeralds?: number };

/** Машинный код отказа: promo_not_found | promo_expired | promo_inactive | promo_exhausted | promo_already_used | emerald_cap | rate_limited | network | unknown. */
export class PromoError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

const KNOWN = new Set(["promo_not_found", "promo_expired", "promo_inactive", "promo_exhausted", "promo_already_used", "emerald_cap", "invalid_code"]);

/** Активация промокода игроком (POST /promo/redeem). Награда начисляется на сервере атомарно, повторно получить её нельзя. */
export async function redeemPromo(code: string): Promise<PromoReward> {
  let res: Response;
  try {
    res = await apiFetch(`${getHttpApiBase()}/promo/redeem`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getAuthToken() ?? ""}`, "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
  } catch {
    throw new PromoError("network");
  }
  if (!res.ok) {
    if (res.status === 429) throw new PromoError("rate_limited");
    const body = (await res.json().catch(() => ({}))) as { message?: unknown; code?: unknown };
    const raw = typeof body.code === "string" ? body.code : typeof body.message === "string" ? body.message : typeof (body.message as { code?: unknown } | undefined)?.code === "string" ? ((body.message as { code: string }).code) : "";
    throw new PromoError(KNOWN.has(raw) ? (raw === "invalid_code" ? "promo_not_found" : raw) : "unknown");
  }
  return (await res.json()) as PromoReward;
}
