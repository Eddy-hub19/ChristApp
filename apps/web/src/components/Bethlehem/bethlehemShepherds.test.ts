import { describe, expect, it } from "vitest";
import { FLOCK, shepherdAt } from "./bethlehemScene";

const at = (i: number, u: number) => u - FLOCK.walk * 0.35 + i * FLOCK.lag;

describe("пастухи", () => {
  it("идут к яслям с разных сторон, стоят и уходят без скачков", () => {
    const starts = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const from = shepherdAt(i, at(i, 0));
      starts.add(`${Math.round(from.x)}:${Math.round(from.y)}`);
      expect(shepherdAt(i, at(i, FLOCK.walk - 200)).walking).toBe(true);
      expect(shepherdAt(i, at(i, FLOCK.walk + 1000)).walking).toBe(false);
      for (let u = 0; u < FLOCK.walk * 2 + FLOCK.look - 100; u += 50) {
        const a = shepherdAt(i, at(i, u)), b = shepherdAt(i, at(i, u + 50));
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(2);
      }
    }
    expect(starts.size).toBe(4);
  });
});
