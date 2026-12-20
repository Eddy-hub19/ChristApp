import { describe, expect, it } from "vitest";
import { GARDEN, GARDEN_BED_POS, GARDEN_LEVEL_BEDS, GARDEN_MAX_LEVEL, GARDEN_SITE, SITES, bedPos, gardenBedsOf, generateMap, maxLevelOf, upgradeCost } from "./kingdomMap";

const G = SITES[GARDEN_SITE];

describe("огород: уровни на клиенте (зеркало сервера)", () => {
  it("грядки и цены по заданию", () => {
    expect(GARDEN_LEVEL_BEDS).toEqual([12, 18, 24, 36]);
    expect([1, 2, 3, 4].map(gardenBedsOf)).toEqual([12, 18, 24, 36]);
    expect(GARDEN.beds).toBe(36);
    expect(maxLevelOf("garden")).toBe(GARDEN_MAX_LEVEL);
    expect(upgradeCost(G, 2)).toEqual([["w", 30], ["s", 15]]);
    expect(upgradeCost(G, 3)).toEqual([["w", 60], ["s", 30]]);
    expect(upgradeCost(G, 4)).toEqual([["w", 100], ["s", 50], ["i", 15]]);
  });

  it("раскладка: 36 мест, первые 12 на прежних местах, без активных узлов под грядками", () => {
    expect(GARDEN_BED_POS).toHaveLength(36);
    for (let i = 0; i < 12; i++) expect(bedPos(i)).toEqual({ x: G.x - 90 + (i % 4) * 60, y: G.y + 70 + Math.floor(i / 4) * 44 });
    for (let seed = 1; seed <= 100; seed++) {
      for (const n of generateMap(seed * 7919).nodes) {
        if (n.t !== 0 || n.cleared) continue;
        for (let i = 0; i < 36; i++) expect(Math.hypot(n.x - bedPos(i).x, n.y - bedPos(i).y)).toBeGreaterThanOrEqual(48);
      }
    }
  });
});
