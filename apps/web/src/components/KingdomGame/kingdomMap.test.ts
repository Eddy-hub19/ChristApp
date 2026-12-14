import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import { BOSS_CHAPTER, CAMPAIGN_DONE, FRUIT_HEAL, MARKET, POP, SOLID_RADIUS, marketGet, popCapOf } from "./kingdomMap";
import { STORAGE_CAP, STORE_RES, TOOL_COST, TOOL_KEYS, towerRange, toolCost } from "./kingdomMap";
import { CHAPTERS, LEGACY_NODE_COUNT, SITES, TERRITORIES, generateMap, insideRects, mapHash, moveWithin, nodeActive, scaled, screenToWorldAngle, siteCost, toIso, upgradeCost, villagersOf, walkRects } from "./kingdomMap";

/** Те же числа, что в apps/backend kingdom.map.spec.ts: карта и данные должны совпадать с сервером. */
const LEGACY_HASHES: Record<number, number> = {
  1: 3983128892, 2: 3792322156, 99: 3359461601, 4242: 2619337774, 12345: 110642337, 777777: 3754691425, 987654321: 2578541959,
};

describe("kingdomMap", () => {
  it("старые узлы (0..57) как в MVP для любых seed - сохранённые королевства не меняются", () => {
    for (const [seed, hash] of Object.entries(LEGACY_HASHES)) expect(mapHash(generateMap(Number(seed)), LEGACY_NODE_COUNT)).toBe(hash);
  });

  it("золотая полная карта совпадает с серверной", () => {
    const m = generateMap(12345);
    expect(m.nodes.length).toBe(145);
    expect(mapHash(m)).toBe(3777999724);
    // острова этапа 1 не сдвинулись: фруктовый остров дописан в конец
    expect(mapHash(m, 121)).toBe(3800798427);
  });

  it("зеркало данных: площадки, территории, главы (контрольные суммы как на сервере)", () => {
    expect(SITES.length).toBe(13);
    expect(SITES.map((s) => s.type)).toEqual(["house", "storage", "sawmill", "house", "farm", "bakery", "forge", "tower", "tower", "castle", "house", "house", "market"]);
    expect(TERRITORIES.map((t) => t.chapter)).toEqual([1, 2, 3, 4, 7]);
    expect(CHAPTERS.map((c) => c.rubies)).toEqual([5, 8, 10, 12, 15, 25, 18, 20, 22, 25]);
    expect(CHAPTERS.flatMap((c) => c.goals).length).toBe(14 + 5 + 5 + 3 + 5);
    expect(upgradeCost(SITES[0], 2)).toEqual([["w", 10]]);
    expect(upgradeCost(SITES[9], 3).map(([, n]) => n)).toEqual([36, 44, 18, 15]);
  });

  it("все узлы внутри зоны ходьбы своей территории, закрытые территории неактивны", () => {
    const walk = walkRects(99);
    for (const seed of [1, 99, 12345]) {
      for (const n of generateMap(seed).nodes) {
        expect(insideRects(n.x, n.y, walk)).toBe(true);
        expect(nodeActive(n, 1)).toBe(n.t === 0 && !n.cleared);
      }
    }
  });

  it("зона ходьбы: остров как в MVP, мост открывает путь", () => {
    expect(walkRects(1)).toEqual([{ x0: 46, y0: 46, x1: 1554, y1: 1554 }]);
    expect(moveWithin(walkRects(1), 1550, 540, 1600, 540)).toEqual([1550, 540]);
    expect(moveWithin(walkRects(2), 1550, 540, 1600, 540)).toEqual([1600, 540]);
    expect(moveWithin(walkRects(1), 1550, 540, 1600, 560)).toEqual([1550, 560]); // скольжение вдоль края
  });

  it("жители: 2 за дом 1 уровня, +1 за уровень, +2 за замок, максимум 10", () => {
    const h = (level: number) => ({ type: "house" as const, built: true, level });
    expect(villagersOf([h(1)])).toBe(2);
    expect(villagersOf([h(1), h(3)])).toBe(6);
    expect(villagersOf([h(3), h(3), { type: "castle", built: true, level: 1 }, { type: "house", built: true, level: 3 }])).toBe(10);
    expect(villagersOf([{ type: "house", built: false, level: 1 }])).toBe(0);
  });

  it("джойстик вверх по экрану двигает мир вверх в изометрии", () => {
    const a = screenToWorldAngle(0, -1);
    const { sx, sy } = toIso(Math.cos(a), Math.sin(a));
    expect(Math.abs(sx)).toBeLessThan(1e-9);
    expect(sy).toBeLessThan(0);
  });

  it("вправо по экрану = вправо в проекции для любого угла", () => {
    for (let deg = 0; deg < 360; deg += 30) {
      const dx = Math.cos((deg * Math.PI) / 180);
      const dy = Math.sin((deg * Math.PI) / 180);
      const a = screenToWorldAngle(dx, dy);
      const p = toIso(Math.cos(a), Math.sin(a));
      expect(Math.sign(p.sx) * Math.sign(dx) >= 0 || Math.abs(dx) < 1e-9).toBe(true);
      expect(Math.sign(p.sy) * Math.sign(dy) >= 0 || Math.abs(dy) < 1e-9).toBe(true);
    }
  });

  it("одиночный режим: масштаб стоимости и целей 0.6 (зеркало сервера)", () => {
    expect(scaled(10, false)).toBe(10);
    expect(scaled(10, true)).toBe(6);
    expect(scaled(1, true)).toBe(1);
    expect(siteCost(SITES[0], true)).toEqual([["w", 5]]);
    expect(upgradeCost(SITES[0], 2, true)[0][1]).toBe(scaled(Math.ceil(8 * 0.6 * 2), true));
  });
});

describe("склад и инструменты: зеркало серверного конфига", () => {
  it("реестр ресурсов и главы открытия совпадают", () => {
    expect(STORE_RES.map((r) => [r.code, r.chapter])).toEqual(Object.entries(srv.STORE_RES).map(([c, v]) => [c, v.unlockChapter]));
  });
  it("вместимость склада и цены инструментов совпадают", () => {
    expect([...STORAGE_CAP]).toEqual([...srv.STORAGE_CAP]);
    expect(TOOL_KEYS).toEqual(srv.TOOLS.names);
    TOOL_KEYS.forEach((k, i) => expect(TOOL_COST[k]).toEqual(srv.TOOLS.cost[i]));
  });
  it("дальность башни совпадает; цена в solo масштабируется", () => {
    for (const l of [1, 2, 3]) expect(towerRange(l)).toBe(srv.towerRange(l));
    expect(toolCost("sword", 0, true)).toEqual([["s", 4], ["i", 2]]);
    expect(toolCost("sword", 3, false)).toEqual([]);
  });
});

describe("этап 2: зеркало серверного конфига", () => {
  it("площадки, территории, главы и цели совпадают с сервером", () => {
    expect(SITES.map((s) => [s.id, s.type, s.x, s.y, s.chapter, s.territory])).toEqual(srv.SITES.map((s) => [s.id, s.type, s.x, s.y, s.chapter, s.territory]));
    expect(TERRITORIES.map((t) => [t.id, t.chapter, t.rect])).toEqual(srv.TERRITORIES.map((t) => [t.id, t.chapter, t.rect]));
    expect(CHAPTERS.map((c) => [c.id, c.rubies])).toEqual(srv.CHAPTERS.map((c) => [c.id, c.rubies]));
    expect(CHAPTERS.map((c) => c.goals)).toEqual(srv.CHAPTERS.map((c) => c.goals));
    expect(CAMPAIGN_DONE).toBe(srv.CHAPTERS.length + 1);
  });
  it("рынок, жители и плоды совпадают с сервером", () => {
    expect(MARKET.value).toEqual(srv.MARKET.value);
    expect([MARKET.lot, MARKET.keepPct, MARKET.maxLots]).toEqual([srv.MARKET.lot, srv.MARKET.keepPct, srv.MARKET.maxLots]);
    for (const a of Object.keys(MARKET.value)) for (const b of Object.keys(MARKET.value)) for (const l of [1, 3]) expect(marketGet(a, b, l)).toBe(srv.marketGet(a, b, l));
    expect(POP).toMatchObject({ houseBase: srv.POP.houseBase, castle: srv.POP.castle, birthMs: srv.POP.birthMs, growMs: srv.POP.growMs, birthCost: srv.POP.birthCost, active: srv.POP.active });
    expect(FRUIT_HEAL).toEqual(srv.FRUIT_HEAL);
    expect(SOLID_RADIUS).toEqual(srv.SOLID_RADIUS);
    expect(BOSS_CHAPTER).toBe(srv.BOSS_CHAPTER);
  });
  it("вместимость жилья: дом 2 + уровень, замок 2", () => {
    expect(popCapOf([{ type: "house", built: true, level: 1 }, { type: "house", built: true, level: 3 }, { type: "castle", built: true, level: 1 }, { type: "house", built: false, level: 1 }])).toBe(3 + 5 + 2);
  });
  it("фруктовые узлы: 24 на острове 4, только после старых индексов", () => {
    const m = generateMap(12345);
    const f = m.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.kind === "apple" || n.kind === "pear" || n.kind === "berry");
    expect(f.length).toBe(24);
    expect(f.every(({ n, i }) => n.t === 4 && i >= 121)).toBe(true);
  });
});
