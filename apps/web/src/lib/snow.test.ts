import { describe, expect, it } from "vitest";
import { fluriOptions, snowAllowedOnPath } from "./snow";

describe("snowAllowedOnPath", () => {
  it.each(["/chat", "/chat/room-1", "/profile", "/bible/john/3", "/cinema", "/music"])("снег есть: %s", (p) => {
    expect(snowAllowedOnPath(p)).toBe(true);
  });
  it.each(["/", "/register", "/register/", "/choose-nickname", "/offline", "/games", "/games/", "/games/flock", "/games/kingdom", "/admin", "/admin/"])("снега нет: %s", (p) => {
    expect(snowAllowedOnPath(p)).toBe(false);
  });
});

describe("fluriOptions", () => {
  it("меньше частиц на телефоне и слабом устройстве, DPR не выше 1.5", () => {
    const pc = fluriOptions({ width: 1440, cores: 8, memory: 8 });
    const phone = fluriOptions({ width: 390, cores: 8, memory: 8 });
    const weak = fluriOptions({ width: 390, cores: 4, memory: 4 });
    expect(pc.snow.particleCount).toBe(150);
    expect(phone.snow.particleCount).toBeLessThan(pc.snow.particleCount);
    expect(weak.snow.particleCount).toBeLessThan(phone.snow.particleCount);
    expect(pc.performance.maxDPR).toBeLessThanOrEqual(1.5);
  });
});
