import { MOVED_SITE_SPOTS, SITES, SOLID_RADIUS } from './kingdom.config';
import { generateMap } from './kingdom.map';

const storage = SITES[1];
const house = SITES[11];

describe('расположение домов на главном острове', () => {
  it('дом №11 не стоит перед складом и держится рядом с другими домами', () => {
    expect(house.type).toBe('house');
    expect(Math.hypot(house.x - storage.x, house.y - storage.y)).toBeGreaterThan(350);
    const others = SITES.filter((s) => s.type === 'house' && s.id !== 11);
    expect(Math.min(...others.map((s) => Math.hypot(s.x - house.x, s.y - house.y)))).toBeLessThan(200);
  });
  it('участок дома не пересекается с другими зданиями и логовами', () => {
    for (const s of SITES) {
      if (s.id === 11 || s.territory !== 0) continue;
      const min = SOLID_RADIUS[s.type] + SOLID_RADIUS.house + 20;
      expect(Math.hypot(s.x - house.x, s.y - house.y)).toBeGreaterThan(min);
    }
  });
  it('на новом и старом месте узлы расчищены (нет деревьев и камней под домом и перед складом)', () => {
    for (const seed of [1, 42, 12345, 987654]) {
      const m = generateMap(seed);
      for (const spot of [house, ...MOVED_SITE_SPOTS]) {
        const bad = m.nodes.filter((n) => n.t === 0 && !n.cleared && Math.hypot(n.x - spot.x, n.y - spot.y) < 110);
        expect(bad).toEqual([]);
      }
    }
  });
});
