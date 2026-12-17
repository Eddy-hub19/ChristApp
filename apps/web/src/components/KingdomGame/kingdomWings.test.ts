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

describe("анимация добычи", () => {
  it("swingLift: удар в начале цикла, замах наверху, плавный возврат", async () => {
    const { swingLift } = await import("./kingdomTools");
    expect(swingLift(0)).toBe(0);
    expect(swingLift(1)).toBeCloseTo(0, 6);
    expect(swingLift(0.8)).toBeCloseTo(1, 6);
    for (let u = 0; u < 1; u += 0.01) expect(Math.abs(swingLift(u + 0.01) - swingLift(u))).toBeLessThan(0.2);
  });

  it("workPose: инструмент виден между ударами, исчезает после остановки, боя или ухода", async () => {
    const { KingdomWorld } = await import("./kingdomWorld");
    const w = Object.create(KingdomWorld.prototype) as any;
    const p: any = { online: true, hp: 10, boat: 0, cart: 0, flying: false, sit: 0, swingAt: -1e9, shotAt: -1e9, guard: false, moving: false, x: 0, y: 0, workKind: 0, workAt: -1e9, workStart: -1e9, workPeriod: 500, workX: 30, workY: 0 };
    expect(w.workPose(p, 0)).toBeNull();
    w.startWork(p, 1, 30, 0, 1000);
    expect(w.workPose(p, 1250)?.kind).toBe(1);
    w.startWork(p, 1, 30, 0, 1500);
    expect(p.workPeriod).toBeCloseTo(500, 0);
    expect(w.workPose(p, 1500 + 500 * 1.4 + 300)).toBeNull();
    p.swingAt = 1700;
    expect(w.workPose(p, 1800)).toBeNull();
    p.swingAt = -1e9;
    p.moving = true;
    p.x = 400;
    expect(w.workPose(p, 1800)).toBeNull();
  });
});
