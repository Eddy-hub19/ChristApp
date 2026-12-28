import { describe, expect, it } from "vitest";
import { buildKingdomInviteMessage, parseKingdomInvite } from "./kingdomInviteMessage";

describe("kingdomInviteMessage", () => {
  it("собирает и разбирает приглашение", () => {
    expect(parseKingdomInvite(buildKingdomInviteMessage("ABC234"))).toEqual({ code: "ABC234" });
  });
  it("чужой или битый текст не приглашение", () => {
    for (const s of ["привет", "[[kingdom-invite:abc]]", "[[flock-invite:1]]", "", null]) expect(parseKingdomInvite(s)).toBeNull();
  });
});
