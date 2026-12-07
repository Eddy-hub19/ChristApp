import { describe, expect, it } from "vitest";
import { DOODLE_LEVELS, LevelGen, WORLD_W, levelIndexForScore, matchSeed, platformX } from "./doodleLevel";

const take = (seed: number, n: number) => {
  const g = new LevelGen(seed);
  return Array.from({ length: n }, () => g.next());
};

describe("doodle level generator", () => {
  it("one seed gives the same map for both players", () => {
    expect(take(42, 400)).toEqual(take(42, 400));
    expect(take(42, 50)).not.toEqual(take(43, 50));
  });

  it("matchSeed is stable per room/round/start", () => {
    expect(matchSeed("r", 1, 100)).toBe(matchSeed("r", 1, 100));
    expect(matchSeed("r", 2, 100)).not.toBe(matchSeed("r", 1, 100));
  });

  it("platforms go up, stay inside the world and are reachable (gap below jump height)", () => {
    const list = take(7, 2000);
    let prev = 0;
    for (const p of list) {
      expect(p.y).toBeLessThan(prev);
      expect(prev - p.y).toBeLessThanOrEqual(92);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(WORLD_W + 1);
      prev = p.y;
    }
  });

  it("never two breakable platforms in a row; springs only on solid platforms", () => {
    const list = take(9, 3000);
    for (let i = 1; i < list.length; i += 1) {
      expect(list[i].kind === "breakable" && list[i - 1].kind === "breakable").toBe(false);
    }
    for (const p of list) if (p.spring >= 0) expect(p.kind).toBe("solid");
  });

  it("has springs, rubies and moving platforms on higher levels", () => {
    const list = take(5, 4000);
    expect(list.some((p) => p.spring >= 0)).toBe(true);
    expect(list.some((p) => p.ruby >= 0)).toBe(true);
    expect(list.some((p) => p.kind === "moving")).toBe(true);
  });

  it("levels are ordered and the last one starts at 50k", () => {
    for (let i = 1; i < DOODLE_LEVELS.length; i += 1) expect(DOODLE_LEVELS[i].from).toBeGreaterThan(DOODLE_LEVELS[i - 1].from);
    expect(levelIndexForScore(0)).toBe(0);
    expect(levelIndexForScore(49999)).toBe(DOODLE_LEVELS.length - 2);
    expect(levelIndexForScore(50000)).toBe(DOODLE_LEVELS.length - 1);
  });

  it("moving platform positions depend only on the shared clock", () => {
    const p = take(5, 4000).find((x) => x.kind === "moving")!;
    expect(platformX(p, 12.5)).toBe(platformX(p, 12.5));
    expect(platformX(p, 0)).not.toBe(platformX(p, 1.7));
  });
});
