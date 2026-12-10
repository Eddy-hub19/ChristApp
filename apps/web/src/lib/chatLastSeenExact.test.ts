import { describe, expect, it } from "vitest";
import { formatLastSeenExact } from "./chatLastSeenFormat";

const labels = {
  justNow: () => "now",
  today: (t: string) => `today ${t}`,
  yesterday: (t: string) => `yesterday ${t}`,
  onDate: (d: string, t: string) => `${d} ${t}`,
};
const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo - 1, d, h, mi, 0).getTime();
const iso = (ms: number) => new Date(ms).toISOString();

describe("formatLastSeenExact", () => {
  const now = at(2026, 12, 10, 18, 0);
  it("меньше минуты - «только что»", () => {
    expect(formatLastSeenExact(iso(now - 30_000), now, "en", labels)).toBe("now");
  });
  it("сегодня - со временем", () => {
    expect(formatLastSeenExact(iso(at(2026, 12, 10, 14, 30)), now, "en", labels)).toMatch(/^today .*2:30|^today .*14:30/);
  });
  it("вчера, в том числе через полночь", () => {
    expect(formatLastSeenExact(iso(at(2026, 12, 9, 23, 50)), at(2026, 12, 10, 0, 10), "en", labels)).toMatch(/^yesterday /);
  });
  it("раньше - с датой; другой год - с годом", () => {
    expect(formatLastSeenExact(iso(at(2026, 12, 1, 9, 5)), now, "en", labels)).toMatch(/Dec/);
    expect(formatLastSeenExact(iso(at(2025, 3, 1, 9, 5)), now, "en", labels)).toMatch(/2025/);
  });
  it("мусор - пустая строка", () => {
    expect(formatLastSeenExact("x", now, "en", labels)).toBe("");
  });
});
