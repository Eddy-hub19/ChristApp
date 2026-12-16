import { describe, expect, it } from "vitest";
import { airOk, moveFlying, TERRITORIES, walkRects, WINGS } from "./kingdomMap";
import { wingPose, WING_MS } from "./kingdomWings";

describe("VIP-крылья (клиент)", () => {
  it("закрытая территория недоступна в воздухе, открытая - доступна", () => {
    const closed = TERRITORIES.find((t) => t.chapter > 1)!;
    const walk = walkRects(1);
    const cx = (closed.rect.x0 + closed.rect.x1) / 2;
    const cy = (closed.rect.y0 + closed.rect.y1) / 2;
    expect(airOk(1, walk, cx, cy)).toBe(false);
    expect(airOk(closed.chapter, walkRects(closed.chapter), cx, cy)).toBe(true);
  });

  it("полёт упирается в границу закрытой территории", () => {
    const closed = TERRITORIES.find((t) => t.chapter > 1)!;
    const walk = walkRects(1);
    let x = 1000;
    let y = 1000;
    const ang = Math.atan2((closed.rect.y0 + closed.rect.y1) / 2 - y, (closed.rect.x0 + closed.rect.x1) / 2 - x);
    for (let i = 0; i < 400; i++) [x, y] = moveFlying(1, walk, x, y, x + Math.cos(ang) * 30, y + Math.sin(ang) * 30);
    expect(airOk(1, walk, x, y)).toBe(true);
  });

  it("поза: взлёт и посадка плавные, затем покой", () => {
    expect(wingPose(true, 0, -1e9, 0).open).toBe(0);
    expect(wingPose(true, 0, -1e9, WING_MS).open).toBe(1);
    const mid = wingPose(false, -1e9, 0, WING_MS / 2);
    expect(mid.lift).toBeGreaterThan(0);
    expect(mid.lift).toBeLessThan(1);
    expect(wingPose(false, -1e9, 0, WING_MS * 2).active).toBe(false);
    expect(WINGS.maxMs).toBe(15000);
  });
});
