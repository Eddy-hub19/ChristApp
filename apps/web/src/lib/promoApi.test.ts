import { beforeEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
let failNetwork = false;
vi.mock("@/lib/apiFetch", () => ({ apiFetch: async (...a: unknown[]) => { if (failNetwork) throw new TypeError("fail"); return apiFetch(...a); } }));
vi.mock("@/lib/auth", () => ({ getAuthToken: () => "t" }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "http://api" }));

import { PromoError, redeemPromo } from "./promoApi";

const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const codeOf = async (p: Promise<unknown>) => p.then(() => null, (e: PromoError) => e.code);

describe("redeemPromo", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    failNetwork = false;
  });

  it("возвращает награду и баланс", async () => {
    apiFetch.mockResolvedValue(res(201, { rewardType: "rubies", amount: 25, rubies: 125 }));
    await expect(redeemPromo("ABC")).resolves.toMatchObject({ amount: 25, rubies: 125 });
    expect(apiFetch).toHaveBeenCalledWith("http://api/promo/redeem", expect.objectContaining({ method: "POST", body: JSON.stringify({ code: "ABC" }) }));
  });

  it.each([
    [404, { message: "promo_not_found" }, "promo_not_found"],
    [400, { message: "promo_not_found" }, "promo_not_found"],
    [410, { message: "promo_expired" }, "promo_expired"],
    [410, { message: "promo_inactive" }, "promo_inactive"],
    [410, { message: "promo_exhausted" }, "promo_exhausted"],
    [409, { message: "promo_already_used" }, "promo_already_used"],
    [400, { code: "emerald_cap" }, "emerald_cap"],
    [429, {}, "rate_limited"],
    [500, { message: "boom" }, "unknown"],
  ])("статус %s -> %s", async (status, body, code) => {
    apiFetch.mockResolvedValue(res(status as number, body));
    expect(await codeOf(redeemPromo("X"))).toBe(code);
  });

  it("сеть недоступна -> network", async () => {
    failNetwork = true;
    expect(await codeOf(redeemPromo("X"))).toBe("network");
  });
});
