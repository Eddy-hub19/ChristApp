import { describe, expect, it } from "vitest";
import { PROMO_POSTERS, dayNumber, posterForDay } from "./promoPoster";

describe("promoPoster", () => {
  it("постер дня стабилен и не повторяет вчерашний", () => {
    for (let d = 20001; d < 20400; d++) {
      expect(posterForDay(d)).toBe(posterForDay(d));
      expect(posterForDay(d).id).not.toBe(posterForDay(d - 1).id);
    }
  });
  it("со временем показываются все постеры", () => {
    const seen = new Set<string>();
    for (let d = 20000; d < 20100; d++) seen.add(posterForDay(d).id);
    expect(seen.size).toBe(PROMO_POSTERS.length);
  });
  it("номер дня меняется в местную полночь", () => {
    expect(dayNumber(new Date(2026, 11, 14, 23, 59))).toBe(dayNumber(new Date(2026, 11, 14, 0, 1)));
    expect(dayNumber(new Date(2026, 11, 15, 0, 1))).toBe(dayNumber(new Date(2026, 11, 14, 12)) + 1);
  });
});
