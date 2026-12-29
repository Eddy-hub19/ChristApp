import { LEGACY_NODE_COUNT, generateMap, insideRects, mapHash, nodeActive, walkRects } from './kingdom.map';
import { KINGDOM, LAIRS, SITES, SPAWN, TERRITORIES } from './kingdom.config';

/**
 * Золотые значения. Первые LEGACY_NODE_COUNT узлов - как в MVP: хеши ниже сняты со старого генератора для разных seed,
 * иначе у сохранённых королевств «переедут» деревья. Те же числа - в apps/web (kingdomMap.test.ts).
 */
export const LEGACY_HASHES: Record<number, number> = {
  1: 3983128892,
  2: 3792322156,
  99: 3359461601,
  4242: 2619337774,
  12345: 110642337,
  777777: 3754691425,
  987654321: 2578541959,
};

describe('kingdom map', () => {
  it('одинаковый seed даёт одинаковую карту, разный - разную', () => {
    expect(generateMap(7)).toEqual(generateMap(7));
    expect(mapHash(generateMap(7))).not.toBe(mapHash(generateMap(8)));
  });

  it('старые узлы (индексы 0..57) не изменились относительно MVP для любых seed', () => {
    for (const [seed, hash] of Object.entries(LEGACY_HASHES)) {
      const m = generateMap(Number(seed));
      expect(m.nodes.length).toBeGreaterThan(LEGACY_NODE_COUNT);
      expect(mapHash(m, LEGACY_NODE_COUNT)).toBe(hash);
      expect(m.nodes.slice(0, LEGACY_NODE_COUNT).every((n) => n.t === 0)).toBe(true);
    }
  });

  it('золотая полная карта: число узлов и хеш совпадают с клиентом', () => {
    const m = generateMap(12345);
    expect(m.base).toBe(GOLDEN_FULL.count);
    expect(mapHash(m)).toBe(GOLDEN_FULL.hash);
    // узлы островов 1-3 (этап 1) не сдвинулись: фруктовый остров дописан в конец
    expect(mapHash(m, GOLDEN_FULL.stage1Count)).toBe(GOLDEN_FULL.stage1Hash);
    // и узлы этапа 2 (до тёмных островов 5-6)
    expect(mapHash(m, GOLDEN_FULL.stage2Count)).toBe(GOLDEN_FULL.stage2Hash);
  });

  it('все узлы внутри своей территории и в зоне, где можно ходить; в закрытых территориях узлы неактивны', () => {
    for (const seed of [1, 2, 99, 12345, 777777]) {
      const m = generateMap(seed);
      const walk = walkRects(99);
      // добавочные узлы до назначения места выключены: их проверяет kingdom.resources.spec
      for (const n of m.nodes.slice(0, m.base)) {
        const T = TERRITORIES[n.t];
        expect(n.x).toBeGreaterThanOrEqual(T.rect.x0);
        expect(n.x).toBeLessThanOrEqual(T.rect.x1);
        expect(n.y).toBeGreaterThanOrEqual(T.rect.y0);
        expect(n.y).toBeLessThanOrEqual(T.rect.y1);
        // собирать можно только стоя у узла: он должен быть достижим внутри разрешённой зоны (в пределах радиуса добычи)
        expect(insideRects(n.x, n.y, walk)).toBe(true);
        expect(Math.hypot(n.x - SPAWN.x, n.y - SPAWN.y) >= 130 || n.t !== 0).toBe(true);
        expect(nodeActive(n, 1)).toBe(n.t === 0 && !n.cleared);
        if (n.t > 0 && !n.cleared) expect(nodeActive(n, T.chapter)).toBe(true);
      }
    }
  });

  it('новые участки: каждая территория получила ресурсы своего типа', () => {
    const m = generateMap(12345);
    const kinds = (t: number) => new Set(m.nodes.slice(0, m.base).filter((n) => n.t === t).map((n) => n.kind));
    expect(kinds(1)).toEqual(new Set(['tree']));
    expect(kinds(2)).toEqual(new Set(['bush', 'tree']));
    expect(kinds(3)).toEqual(new Set(['rock', 'ore']));
  });

  it('площадки не пересекаются с активными узлами и лежат в зоне ходьбы своей территории', () => {
    const walk = walkRects(99);
    for (const seed of [1, 99, 12345]) {
      const m = generateMap(seed);
      for (const s of SITES) {
        expect(insideRects(s.x, s.y, walk)).toBe(true);
        for (const n of m.nodes) {
          if (n.cleared) continue;
          if (s.id < 2 || n.t === s.territory) expect(Math.hypot(n.x - s.x, n.y - s.y)).toBeGreaterThanOrEqual(100);
        }
      }
    }
  });

  it('зона ходьбы: остров как в MVP, мосты соединяют острова', () => {
    const w1 = walkRects(1);
    expect(w1).toEqual([{ x0: 46, y0: 46, x1: 1554, y1: 1554 }]);
    const w2 = walkRects(2);
    expect(insideRects(1580, 540, w2)).toBe(true); // мост
    expect(insideRects(1600, 540, w1)).toBe(false);
    expect(insideRects(2000, 540, w2)).toBe(true); // новый остров
    expect(insideRects(2000, 540, w1)).toBe(false);
    expect(KINGDOM.player.border).toBe(46);
  });
});

/** Заполняется после появления клиентского зеркала (см. kingdomMap.test.ts); значения должны совпадать. */
export const GOLDEN_FULL = { count: 249, hash: 3293499225, stage1Count: 121, stage1Hash: 3800798427, stage2Count: 145, stage2Hash: 3777999724 };

describe('волчье логово: отдельная опасная зона', () => {
  it('базовое логово далеко от жилья, огорода и причала и внутри острова', () => {
    const L = LAIRS[0];
    const t = TERRITORIES[L.territory].rect;
    expect(L.x).toBeGreaterThan(t.x0 + 100);
    expect(L.y).toBeGreaterThan(t.y0 + 100);
    for (const s of SITES.filter((x) => x.territory === L.territory)) {
      expect(Math.hypot(s.x - L.x, s.y - L.y)).toBeGreaterThan(350);
    }
  });
});
