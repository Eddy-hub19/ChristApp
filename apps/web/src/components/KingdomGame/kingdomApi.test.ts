import { describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/apiFetch";
import { buyKingdomSkin, kingdomInviteUrl, parseKingdomCode } from "./kingdomApi";

vi.mock("@/lib/apiFetch", () => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getAuthToken: () => "test-token" }));

describe("kingdomApi", () => {
  it("код комнаты: 6 символов без похожих (0/O/1/I), регистр не важен", () => {
    expect(parseKingdomCode("abc234")).toBe("ABC234");
    expect(parseKingdomCode(" XYZ789 ")).toBe("XYZ789");
    expect(parseKingdomCode("ABC10O")).toBeNull();
    expect(parseKingdomCode("ABC23")).toBeNull();
    expect(parseKingdomCode(null)).toBeNull();
  });
  it("ссылка-приглашение", () => {
    expect(kingdomInviteUrl("https://x.app/", "ua", "ABC234")).toBe("https://x.app/ua/games/kingdom?room=ABC234");
  });

  it.each(["not_enough", "skin_not_for_sale"])("сохраняет причину ошибки покупки %s", async (code) => {
    vi.mocked(apiFetch).mockResolvedValueOnce(Response.json({ code }, { status: 400 }));
    await expect(buyKingdomSkin(57, 100)).rejects.toMatchObject({ message: "kingdom 400", code });
  });
});
