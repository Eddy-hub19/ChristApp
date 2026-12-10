import { describe, expect, it } from "vitest";
import { formatDuration } from "./formatTop";

const u = { h: "ч", m: "мин", s: "с" };
describe("formatDuration", () => {
  it("shows seconds under a minute", () => {
    expect(formatDuration(0, u)).toBe("0 с");
    expect(formatDuration(45_900, u)).toBe("45 с");
  });
  it("shows minutes under an hour", () => {
    expect(formatDuration(12 * 60_000 + 5000, u)).toBe("12 мин");
  });
  it("shows hours with optional minutes", () => {
    expect(formatDuration(3 * 3600_000 + 20 * 60_000, u)).toBe("3 ч 20 мин");
    expect(formatDuration(2 * 3600_000, u)).toBe("2 ч");
  });
  it("clamps negatives", () => {
    expect(formatDuration(-5, u)).toBe("0 с");
  });
});
