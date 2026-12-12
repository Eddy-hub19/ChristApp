import { describe, expect, it } from "vitest";
import { kingdomInviteUrl, parseKingdomCode } from "./kingdomApi";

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
});
