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

describe("индикатор набора (мир)", () => {
  it("Ty задаёт точки/текст, Ch и стоп убирают", async () => {
    const { KingdomWorld } = await import("./kingdomWorld");
    const w = Object.create(KingdomWorld.prototype) as any;
    w.typing = new Map();
    w.bubbles = new Map();
    w.chat = [];
    w.applyEvent(["Ty", 1, 1, ""], 100);
    expect(w.typing.get(1)).toMatchObject({ mode: 1, text: "" });
    w.applyEvent(["Ty", 1, 2, "привет"], 400);
    expect(w.typing.get(1)).toMatchObject({ mode: 2, text: "привет", since: 100 });
    w.applyEvent(["Ty", 1, 0, ""], 500);
    expect(w.typing.has(1)).toBe(false);
    w.applyEvent(["Ty", 0, 1, ""], 600);
    w.applyEvent(["Ch", 0, "hi"], 700);
    expect(w.typing.has(0)).toBe(false);
  });
});
