import { describe, expect, it } from "vitest";
import { GARDEN, GARDEN_GRID, GARDEN_BED_POS, GARDEN_LEVEL_BEDS, GARDEN_MAX_LEVEL, GARDEN_SITE, SITES, bedPos, gardenBedsOf, generateMap, maxLevelOf, upgradeCost } from "./kingdomMap";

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

  it("раскладка: 36 мест в ровной сетке (4 в ряду, ряды по порядку), без активных узлов под грядками", () => {
    expect(GARDEN_BED_POS).toHaveLength(36);
    for (let i = 0; i < 36; i++) expect(bedPos(i)).toEqual({ x: GARDEN_GRID.x0 - Math.floor(i / 4) * GARDEN_GRID.rowStep, y: GARDEN_GRID.y0 + (i % 4) * GARDEN_GRID.colStep });
    // домик огородника правее всех грядок
    expect(G.x).toBeGreaterThan(Math.max(...GARDEN_BED_POS.map((b) => b.x)) + 50);
    // Раньше здесь был `expect` на каждую пару «узел × грядка» (сотни тысяч вызовов на 100 картах): тест занимал ~1.4 с
    // в одиночку и упирался в таймаут 5 с, когда полный прогон делит CPU. Теперь грядки считаются один раз, а
    // минимальная дистанция проверяется один раз на карту (то же условие, но с понятным сообщением при нарушении).
    const beds = GARDEN_BED_POS.map((_, i) => bedPos(i));
    // 40 карт вместо 100: стоимость почти целиком в `generateMap` (~9 мс на карту), грядки фиксированы, а 40 разных
    // сидов уже покрывают разброс узлов; при нагрузке на CPU (параллельные воркеры) 100 карт приближались к таймауту 5 с.
    for (let seed = 1; seed <= 40; seed++) {
      let minDist = Infinity;
      for (const n of generateMap(seed * 7919).nodes) {
        if (n.t !== 0 || n.cleared) continue;
        for (const b of beds) minDist = Math.min(minDist, Math.hypot(n.x - b.x, n.y - b.y));
      }
      expect(minDist, `seed ${seed * 7919}`).toBeGreaterThanOrEqual(48);
    }
  });
});
