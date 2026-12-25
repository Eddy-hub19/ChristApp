import { describe, expect, it } from "vitest";
import { ANGELS, angelAt, FLOCK, onGround, shepherdAt } from "./bethlehemScene";

const at = (i: number, u: number) => u - FLOCK.walk * 0.35 + i * FLOCK.lag;

describe("пастухи", () => {
  it.each([0.72, 0.9, 1.22])("при размере луга %f приходят и стоят рядом, не заходя на островок", (extent) => {
    for (let i = 0; i < 4; i++) {
      for (let u = 0; u < FLOCK.walk * 2 + FLOCK.look; u += 250) {
        const m = shepherdAt(i, at(i, u), extent);
        expect(onGround(m.x, m.y, extent, 1)).toBe(false);
      }
    }
  });

  it("движутся без скачков: идут, стоят, уходят", () => {
    for (let i = 0; i < 4; i++) {
      expect(shepherdAt(i, at(i, FLOCK.walk - 200), 0.72).walking).toBe(true);
      expect(shepherdAt(i, at(i, FLOCK.walk + 1000), 0.72).walking).toBe(false);
      for (let u = 0; u < FLOCK.walk * 2 + FLOCK.look - 100; u += 50) {
        const a = shepherdAt(i, at(i, u), 0.72), b = shepherdAt(i, at(i, u + 50), 0.72);
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(2);
      }
    }
  });
});

describe("ангелы", () => {
  it("слетаются сверху, трубят и улетают", () => {
    for (let i = 0; i < 3; i++) {
      const start = angelAt(i, i * ANGELS.lag);
      const playing = angelAt(i, i * ANGELS.lag + ANGELS.fly + 1000);
      expect(start.dy).toBeLessThan(playing.dy - 250);
      expect(start.playing).toBe(false);
      expect(playing.playing).toBe(true);
      expect(playing.alpha).toBe(1);
    }
  });
});
