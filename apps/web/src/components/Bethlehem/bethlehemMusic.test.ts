import { describe, expect, it } from "vitest";
import { SONGS } from "./bethlehemMusic";

describe("рождественские песни", () => {
  it("мелодия укладывается в такты и на каждый есть бас", () => {
    expect(SONGS).toHaveLength(2);
    for (const s of SONGS) {
      const total = s.melody.reduce((sum, [, e]) => sum + e, 0);
      expect(total % s.bar).toBe(0);
    }
    const joy = SONGS[0];
    expect(joy.melody.reduce((sum, [, e]) => sum + e, 0) / joy.bar).toBe(joy.bass.length);
  });
});
