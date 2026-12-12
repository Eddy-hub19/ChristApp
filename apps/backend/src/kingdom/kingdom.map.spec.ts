import { generateMap, mapHash } from './kingdom.map';
import { SITES, SPAWN, KINGDOM } from './kingdom.config';

/** Золоті значення: той самий тест лежить у apps/web (kingdomMap.test.ts). Змінили генератор - міняйте обидва й `mapVersion`. */
export const GOLDEN = { seed: 12345, count: 58, hash: 110642337 };

describe('kingdom map', () => {
  it('однаковий seed дає однакову карту, різний - різну', () => {
    expect(generateMap(7)).toEqual(generateMap(7));
    expect(mapHash(generateMap(7))).not.toBe(mapHash(generateMap(8)));
  });

  it('золота карта: кількість і хеш збігаються з клієнтом', () => {
    const m = generateMap(GOLDEN.seed);
    expect(m.nodes.length).toBe(GOLDEN.count);
    expect(mapHash(m)).toBe(GOLDEN.hash);
  });

  it('вузли в межах світу й не на майданчиках/спавні', () => {
    for (const seed of [1, 2, 99, 12345, 777777]) {
      for (const n of generateMap(seed).nodes) {
        expect(n.x).toBeGreaterThan(0);
        expect(n.y).toBeGreaterThan(0);
        expect(n.x).toBeLessThan(KINGDOM.world);
        expect(n.y).toBeLessThan(KINGDOM.world);
        expect(Math.hypot(n.x - SPAWN.x, n.y - SPAWN.y)).toBeGreaterThanOrEqual(130);
        for (const s of SITES) expect(Math.hypot(n.x - s.x, n.y - s.y)).toBeGreaterThanOrEqual(120);
      }
    }
  });
});
