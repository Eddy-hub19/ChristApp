import { describe, expect, it } from "vitest";
import { snowAllowedOnPath } from "./snow";
import { snowParticleTarget } from "./snowfall";

describe("snowAllowedOnPath (белый список)", () => {
  it.each(["/chat", "/chat/", "/profile", "/profile/u-123", "/bible", "/bible/john", "/bible/john/3", "/bible/"])("снег есть: %s", (p) => {
    expect(snowAllowedOnPath(p)).toBe(true);
  });
  it.each([
    "/", "/register", "/choose-nickname", "/offline", "/reset-password", "/chat/room-1", "/chat/room-1/info",
    "/games", "/games/flock", "/app/catch", "/cinema", "/cinema/r1", "/cinema/join/tok", "/movie", "/movie/5", "/music",
    "/admin", "/dashboard", "/welcome", "/privacy", "/terms", "/settings", "/chats", "/profiles", "/biblex", "/new-section",
  ])("снега нет: %s", (p) => {
    expect(snowAllowedOnPath(p)).toBe(false);
  });
  it("пустой путь - без снега", () => {
    expect(snowAllowedOnPath(null)).toBe(false);
    expect(snowAllowedOnPath(undefined)).toBe(false);
    expect(snowAllowedOnPath("")).toBe(false);
  });
});

describe("snowParticleTarget", () => {
  it("меньше на телефоне и слабом устройстве", () => {
    const pc = snowParticleTarget({ width: 1440, cores: 8, memory: 8 });
    const phone = snowParticleTarget({ width: 390, cores: 8, memory: 8 });
    const weak = snowParticleTarget({ width: 390, cores: 4, memory: 4 });
    expect(phone).toBeLessThan(pc);
    expect(weak).toBeLessThan(phone);
    expect(pc).toBeLessThanOrEqual(100);
    expect(weak).toBeGreaterThanOrEqual(14);
  });
});
