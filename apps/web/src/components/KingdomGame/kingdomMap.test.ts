import { TEMPLE_TRAPS, trapState, pitAt } from "./kingdomMap";
import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import * as srvMap from "../../../../backend/src/kingdom/kingdom.map";
import { CART, CART_LEVELS, CART_TAKE_LEVEL, CHEST, BARRACKS_HOUSING, BOSS_CHAPTER, CAMPAIGN_DONE, GUARD_COST, GUARD_HP, GUARD_MAX, LAIRS, LAIR_RADIUS, RESCUE_MS, SIEGE_CHAPTER, STRUCT_HP, WOLF_TYPES, guardPatrol, residentPos, wolfKindOf, FRUIT_HEAL, MARKET, POP, SOLID_RADIUS, marketGet, popCapOf } from "./kingdomMap";
import { ALPHA_VIEW, CAMPAIGN_TOTAL, TRAP, JOBS, NEEDS, WELL, WELL_SITE, WATER_CODE, jobSlots, CLOCK, dayOf, hourOf, isMarketOpen, isNightHour, outdoorK } from "./kingdomMap";
import { CAMP, FISH_CODES, POT_CODE, RECIPES } from "./kingdomMap";
import * as isle from "../../../../backend/src/kingdom/kingdom.island";
import { FERRY, FOX_ISLE, GARDEN, MUSH, bedPos, bedStage, captivePos, mushroomSpots, waitPos } from "./kingdomMap";
import { BOAT, BOAT_DOCK, CLUES, FISH, NAV, ROD, distToWater, waterPoint } from "./kingdomMap";
import { STORAGE_CAP, STORE_RES, TOOL_COST, TOOL_KEYS, towerRange, toolCost } from "./kingdomMap";
import { ARMORY, maxLevelOf } from "./kingdomMap";
import { APOTHECARY, APOTHECARY_SITE, HERB, MEDICINES, MEDICINE_HEAL, STORE_CATEGORY, herbSpots } from "./kingdomMap";
import { CAVE_BEAR, CAVE_MOB, DIALOGS, GOLD_SPOTS, INTERIORS, INTERIOR_MAX, checkpointOf, interiorAt, interiorWalk } from "./kingdomMap";
import { CHAPTERS, LEGACY_NODE_COUNT, SITES, TERRITORIES, generateMap, insideRects, mapHash, moveWithin, nodeActive, scaled, screenToWorldAngle, siteCost, toIso, upgradeCost, villagersOf, walkRects } from "./kingdomMap";
import { boatObstacles, landingGeom, openLandings } from "./kingdomMap";
import { fenceGaps } from "./kingdomSprites";

/** Те же числа, что в apps/backend kingdom.map.spec.ts: карта и данные должны совпадать с сервером. */
const LEGACY_HASHES: Record<number, number> = {
  1: 3983128892, 2: 3792322156, 99: 3359461601, 4242: 2619337774, 12345: 110642337, 777777: 3754691425, 987654321: 2578541959,
};

describe("kingdomMap", () => {
  it("синхронизирует действующие причалы и восстанавливает береговые заборы", () => {
    for (let chapter = 1; chapter <= 30; chapter++) {
      expect(openLandings(chapter)).toEqual(srvMap.openLandings(chapter));
      expect(boatObstacles(chapter, true)).toEqual(srvMap.boatObstacles(chapter, true));
    }
    for (const l of openLandings(30)) {
      const [a, b] = landingGeom(l).gap;
      expect(fenceGaps(l.territory, true, true)).toContainEqual({ edge: l.edge, a, b });
    }
    for (const l of srv.RETIRED_LANDINGS) {
      const gaps = fenceGaps(l.territory, true, true);
      expect(gaps.some((g) => g.edge === l.edge && g.a <= l.at && l.at <= g.b)).toBe(false);
    }
  });
  it("старые узлы (0..57) как в MVP для любых seed - сохранённые королевства не меняются", () => {
    for (const [seed, hash] of Object.entries(LEGACY_HASHES)) expect(mapHash(generateMap(Number(seed)), LEGACY_NODE_COUNT)).toBe(hash);
  });

  it("золотая полная карта совпадает с серверной", () => {
    const m = generateMap(12345);
    expect(m.nodes.length).toBe(249);
    expect(mapHash(m)).toBe(3293499225);
    // острова этапа 1 и 2 не сдвинулись: новые острова дописаны в конец
    expect(mapHash(m, 121)).toBe(3800798427);
    expect(mapHash(m, 145)).toBe(3777999724);
  });

  it("1.2 этап 3А: щитовик, альфа, ловушка и глава 16 совпадают с сервером", () => {
    expect(WOLF_TYPES.alpha.hp).toBe(srv.WOLF_TYPES.alpha.hp);
    expect(WOLF_TYPES.shield).toMatchObject({ code: srv.WOLF_TYPES.shield.code, hp: srv.WOLF_TYPES.shield.hp, speed: srv.WOLF_TYPES.shield.speed, dmg: srv.WOLF_TYPES.shield.dmg });
    expect(wolfKindOf(srv.WOLF_TYPES.shield.code)).toBe("shield");
    expect(TRAP.triggerX).toBe(srv.TRAP.triggerX);
    expect(TRAP.shieldArc).toBeCloseTo(srv.TRAP.shieldArc, 6);
    expect(ALPHA_VIEW).toMatchObject({ radius: srv.ALPHA.radius, dashDist: srv.ALPHA.dashDist, dashWidth: srv.ALPHA.dashWidth });
    expect(CHAPTERS.length).toBe(srv.CHAPTERS.length);
    expect(CAMPAIGN_DONE).toBe(srv.CHAPTERS.length + 1);
    expect(CAMPAIGN_TOTAL).toBe(srv.CAMPAIGN_TOTAL);
  });

  it("1.2: потребности, профессии и колодец совпадают с сервером", () => {
    expect(CART).toEqual(srv.CART);
    expect(CART_LEVELS).toEqual(srv.CART_LEVELS);
    expect(CART_TAKE_LEVEL).toBe(srv.CART_TAKE_LEVEL);
    expect(CHEST).toEqual(srv.CHEST);
    expect(NEEDS).toEqual(srv.NEEDS);
    expect(JOBS).toEqual(srv.JOBS);
    expect(WELL).toEqual(srv.WELL);
    expect(WELL_SITE).toBe(srv.WELL_SITE);
    expect(WATER_CODE).toBe(srv.WATER_CODE);
    expect(FRUIT_HEAL).toEqual(srv.FRUIT_HEAL);
    for (const n of [1, 2, 3]) expect(jobSlots(n)).toBe(srv.jobSlots(n));
    expect(SITES[WELL_SITE]).toMatchObject({ type: "well", x: srv.SITES[WELL_SITE].x, y: srv.SITES[WELL_SITE].y });
    expect(POP).toMatchObject({ hpAdult: srv.POP.hpAdult, hpKid: srv.POP.hpKid });
  });

  it("зеркало данных: площадки, территории, главы (контрольные суммы как на сервере)", () => {
    expect(SITES.length).toBe(24);
    expect(SITES.map((s) => s.type)).toEqual(["house", "storage", "sawmill", "house", "farm", "bakery", "forge", "tower", "tower", "castle", "house", "house", "market", "barracks", "well", "dock", "garden", "armory", "apothecary", "townhall", "smelter", "bigpier", "shipyard", "shipstore"]);
    expect(TERRITORIES.map((t) => t.chapter)).toEqual([1, 2, 3, 4, 7, 13, 15, 18, 23, 24, 27, 28, 29, 33]);
    expect(CHAPTERS.map((c) => c.rubies)).toEqual([5, 8, 10, 12, 15, 25, 18, 20, 22, 25, 28, 30, 32, 35, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100, 150, 160, 170, 180, 190, 300]);
    expect(CHAPTERS.flatMap((c) => c.goals).length).toBe(srv.CHAPTERS.flatMap((c) => c.goals).length);
    expect(CHAPTERS.length).toBe(30);
    expect(upgradeCost(SITES[0], 2)).toEqual([["w", 10]]);
    expect(upgradeCost(SITES[9], 3).map(([, n]) => n)).toEqual([36, 44, 18, 15]);
  });

  it("оружейная: площадка, цена, лимиты и радиус как на сервере", () => {
    const a = SITES[17];
    const b = srv.SITES[17];
    expect([a.type, a.x, a.y, a.chapter, a.territory]).toEqual([b.type, b.x, b.y, b.chapter, b.territory]);
    expect(Object.entries(a.cost).sort()).toEqual([["i", 5], ["s", 10], ["w", 20]]);
    expect(ARMORY).toEqual(srv.ARMORY);
    expect(SOLID_RADIUS.armory).toBe(srv.SOLID_RADIUS.armory);
    expect(maxLevelOf("armory")).toBe(srv.maxLevelOf("armory"));
  });

  it("зеркало этапа 3Б: русло, лодка, рыбалка, улики, глава 18", () => {
    expect(NAV).toEqual(srv.NAV);
    expect(BOAT_DOCK).toEqual(srv.BOAT_DOCK);
    expect(BOAT).toEqual(srv.BOAT);
    expect(ROD).toEqual(srv.ROD);
    expect(FISH).toEqual({ range: srv.FISH.range, windowMs: srv.FISH.windowMs, moveCancel: srv.FISH.moveCancel });
    expect(CLUES).toEqual(srv.CLUES);
    expect(CHAPTERS).toEqual(srv.CHAPTERS);
    expect(CAMPAIGN_DONE).toBe(srv.CHAPTERS.length + 1);
    expect(TERRITORIES.map((t) => [t.id, t.chapter, t.rect, !!t.bridge])).toEqual(srv.TERRITORIES.map((t) => [t.id, t.chapter, t.rect, !!t.bridge]));
    expect(Object.fromEntries(STORE_RES.map((r) => [r.code, r.chapter]))).toEqual(Object.fromEntries(Object.entries(srv.STORE_RES).map(([c, v]) => [c, v.unlockChapter])));
    expect(JOBS).toEqual(srv.JOBS);
    expect(NEEDS).toEqual(srv.NEEDS);
    expect(MARKET).toEqual(srv.MARKET);
    expect(FRUIT_HEAL).toEqual(srv.FRUIT_HEAL);
    expect(waterPoint(1200, 2000).inside).toBe(true);
    expect(waterPoint(100, 100).inside).toBe(false);
    expect(distToWater(1200, 2000)).toBe(0);
    for (const [x, y] of [[1000, 1500], [1330, 1520], [500, 500], [1700, 2400]]) expect(distToWater(x, y)).toBe(srv.distToWater(x, y));
  });

  it("зеркало этапа 3В: остров лисиц, перевозка, огород, грибы", () => {
    expect(FERRY).toEqual(srv.FERRY);
    expect(FOX_ISLE.safe).toEqual(srv.FOX_ISLE.safe);
    expect(FOX_ISLE.zones).toEqual(srv.FOX_ISLE.zones);
    expect(FOX_ISLE.fortress).toEqual(srv.FOX_ISLE.fortress);
    expect(FOX_ISLE.homeMs).toBe(srv.FOX_ISLE.homeMs);
    expect({ ...GARDEN, tools: undefined, crop: undefined }).toEqual({ beds: srv.GARDEN.beds, cols: srv.GARDEN.cols, reach: srv.GARDEN.reach, yield: srv.GARDEN.yield, wetMs: srv.GARDEN.wetMs, growMs: srv.GARDEN.growMs, wool: srv.GARDEN.wool, regrowMs: srv.GARDEN.regrowMs, herbCrop: srv.GARDEN.herbCrop, tools: undefined, crop: undefined });
    expect(GARDEN.tools).toEqual(srv.GARDEN.tools);
    expect(GARDEN.crop).toEqual(srv.GARDEN.crop);
    expect(MUSH).toEqual(srv.MUSH);
    for (const seed of [1, 99, 12345]) expect(mushroomSpots(generateMap(seed).nodes)).toEqual(isle.mushroomSpots(srvMap.generateMap(seed).nodes));
    for (let i = 0; i < 36; i++) expect(bedPos(i)).toEqual(isle.bedPos(i));
    for (const id of [1, 7, 33, 120]) {
      for (const c of [1, 2, 3]) expect(captivePos(id, c)).toEqual(isle.captivePos(id, c));
      expect(waitPos(id)).toEqual(isle.waitPos(id));
    }
    for (const g of [0, 20_000, 80_000, 160_000, 300_000]) expect(bedStage(2, g)).toBe(isle.bedStage(2, g));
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

describe("этап 3: зеркало серверного конфига", () => {
  it("виды волков, логова, стражники, здоровье строений совпадают с сервером", () => {
    for (const k of Object.keys(srv.WOLF_TYPES) as (keyof typeof srv.WOLF_TYPES)[]) {
      const a = WOLF_TYPES[k];
      const b = srv.WOLF_TYPES[k];
      expect([a.code, a.hp, a.speed, a.dmg]).toEqual([b.code, b.hp, b.speed, b.dmg]);
    }
    expect(LAIRS).toEqual(srv.LAIRS);
    expect([LAIR_RADIUS, RESCUE_MS, GUARD_MAX]).toEqual([srv.LAIR.radius, srv.RAID.rescueMs, srv.GUARD.max]);
    expect([...GUARD_HP]).toEqual([...srv.GUARD.hp]);
    expect(GUARD_COST).toEqual(srv.GUARD.hireCost);
    expect(STRUCT_HP).toEqual(srv.STRUCT_HP);
    expect(SIEGE_CHAPTER).toBe(srv.SIEGE.chapter);
    expect(BARRACKS_HOUSING).toBe(srv.BARRACKS_HOUSING);
    expect(popCapOf([{ type: "barracks", built: true, level: 1 }])).toBe(3);
    expect(wolfKindOf(1)).toBe("boss");
    expect(wolfKindOf(3)).toBe("kidnapper");
  });
  it("позиции жителей и патруль стражников совпадают с сервером до последнего знака", () => {
    for (const id of [1, 2, 7, 19]) {
      for (const T of [0, 1234, 55_000, 3_600_000]) {
        const kid = id % 2 === 0;
        for (const hour of [0, 3, 5.9, 6.3, 12, 20.6, 21.4, 23.5]) {
          const a = { ...residentPos(id, kid, 690, 760, 0, 1000, 400, 0, T, hour) };
          const b = { ...srvMap.residentPos(id, kid, 690, 760, 0, 1000, 400, 0, T, hour) };
          expect(a).toEqual(b);
        }
        expect({ ...guardPatrol(id, T, 1060, 470) }).toEqual({ ...srvMap.guardPatrol(id, T, 1060, 470) });
      }
    }
    expect(lairRouteSafe()).toBe(true);
  });
  it("игровые часы совпадают с сервером: сутки, рынок, ночь, расписание жителей", () => {
    expect(CLOCK).toEqual({ dayMs: srv.CLOCK.dayMs, startHour: srv.CLOCK.startHour, marketOpen: srv.CLOCK.marketOpen, marketClose: srv.CLOCK.marketClose, nightFrom: srv.CLOCK.nightFrom, nightTo: srv.CLOCK.nightTo });
    for (const ms of [0, 1, 215_000, 360_000, 719_999, 720_000, 5_000_000]) {
      expect(hourOf(ms)).toBe(srv.hourOf(ms));
      expect(dayOf(ms)).toBe(srv.dayOf(ms));
    }
    for (let h = 0; h < 24; h += 0.25) {
      expect(isMarketOpen(h)).toBe(srv.isMarketOpen(h));
      expect(isNightHour(h)).toBe(srv.isNightHour(h));
      for (const id of [1, 2, 5, 9, 33]) expect(outdoorK(h, id)).toBe(srvMap.outdoorK(h, id));
    }
  });
  it("зона ходьбы: тёмные острова открываются главами 13 и 15", () => {
    expect(insideRects(LAIRS[1].x, LAIRS[1].y, walkRects(12))).toBe(false);
    expect(insideRects(LAIRS[1].x, LAIRS[1].y, walkRects(13))).toBe(true);
    expect(insideRects(2800, 1300, walkRects(14))).toBe(false);
    expect(insideRects(2800, 1300, walkRects(15))).toBe(true);
    expect(popCapOf(SITES.filter((d) => d.type === "house").map((d) => ({ type: d.type, built: true, level: 1 })))).toBeGreaterThanOrEqual(12);
  });
});
describe("костёр и готовка: клиентские копии = серверные", () => {
  it("CAMP / RECIPES / POT_CODE / FISH_CODES совпадают с сервером", () => {
    const { clear: _clear, ...srvCamp } = srv.CAMP;
    void _clear;
    expect(CAMP).toEqual(srvCamp);
    expect(RECIPES).toEqual(srv.RECIPES);
    expect(POT_CODE).toBe(srv.POT_CODE);
    expect(FISH_CODES).toEqual(srv.FISH_CODES);
  });
});
describe("аптекарская лавка: зеркало сервера", () => {
  it("площадка, цена, глава и радиус совпадают", () => {
    expect(APOTHECARY_SITE).toBe(srv.APOTHECARY_SITE);
    expect(SITES[APOTHECARY_SITE]).toMatchObject({ type: "apothecary", x: srv.SITES[srv.APOTHECARY_SITE].x, y: srv.SITES[srv.APOTHECARY_SITE].y, chapter: 26, territory: 0 });
    expect(SITES[APOTHECARY_SITE].cost).toEqual({ w: 120, s: 80, i: 20 });
    expect(srv.SITES[srv.APOTHECARY_SITE].cost).toEqual({ wood: 120, stone: 80, iron: 20 });
    expect(SOLID_RADIUS.apothecary).toBe(srv.SOLID_RADIUS.apothecary);
    expect(maxLevelOf("apothecary")).toBe(srv.maxLevelOf("apothecary"));
  });

  it("рецепты, лечение, время, лимиты и коды склада совпадают", () => {
    expect(MEDICINES).toEqual(srv.MEDICINES);
    expect(MEDICINE_HEAL).toEqual(srv.MEDICINE_HEAL);
    expect(APOTHECARY).toEqual(srv.APOTHECARY);
    expect(HERB).toEqual(srv.HERB);
    for (const code of ["H", "Y", "D", "K"]) {
      expect(STORE_RES.find((r) => r.code === code)?.chapter).toBe(srv.STORE_RES[code].unlockChapter);
      expect(STORE_CATEGORY[code]).toBe(srv.STORE_CATEGORY[code]);
    }
    // лекарства не считаются едой: в таблицах еды их нет
    for (const code of ["Y", "D", "K"]) {
      expect(FRUIT_HEAL[code]).toBeUndefined();
      expect(NEEDS.foodGain[code]).toBeUndefined();
    }
  });

  it("лечебные травы: места совпадают с серверными и не лежат у зданий", () => {
    for (const seed of [1, 31, 99, 4242, 12345]) {
      const map = generateMap(seed);
      const spots = herbSpots(map.nodes);
      expect(spots).toEqual(isle.herbSpots(srvMap.generateMap(seed).nodes));
      expect(spots.length).toBeGreaterThanOrEqual(HERB.count - 4);
      for (const sp of spots) for (const d of SITES) if (d.territory === 0) expect(Math.hypot(d.x - sp.x, d.y - sp.y)).toBeGreaterThan(100);
    }
  });

  it("карта: узлы под лавкой выключены так же, как на сервере", () => {
    for (const seed of [1, 4242]) {
      const mine = generateMap(seed).nodes.map((n) => !!n.cleared);
      const theirs = srvMap.generateMap(seed).nodes.map((n) => !!n.cleared);
      expect(mine).toEqual(theirs);
    }
  });
});
describe("интерьерные зоны (шахта)", () => {
  it("зеркало сервера: шахта, враги, медведь, диалоги, цели", () => {
    expect(INTERIORS).toEqual(srv.INTERIORS);
    expect(INTERIOR_MAX).toBe(srv.INTERIOR_MAX);
    expect(CAVE_MOB).toEqual(srv.CAVE_MOB);
    expect(CAVE_BEAR).toEqual(srv.CAVE_BEAR);
    expect(GOLD_SPOTS).toEqual(srv.GOLD_SPOTS);
    expect(DIALOGS).toEqual(srv.DIALOGS);
    expect(CHAPTERS.map((c) => c.goals)).toEqual(srv.CHAPTERS.map((c) => c.goals));
  });

  it("геометрия: участки подряд, зона вне островов, контрольные точки внутри открытых участков", () => {
    const def = INTERIORS[0];
    expect(def.sections.length).toBeGreaterThanOrEqual(4);
    for (const s of def.sections) {
      for (const r of s.walk) {
        const cx = (r.x0 + r.x1) / 2;
        const cy = (r.y0 + r.y1) / 2;
        expect(interiorAt(cx, cy)).toBe(def.id);
        for (const t of TERRITORIES) expect(insideRects(cx, cy, [t.rect])).toBe(false);
      }
    }
    expect(interiorAt(def.entrance.x, def.entrance.y)).toBe(-1);
    const closed = walkRects(27, false, false, [[1, 0]]);
    const opened = walkRects(27, false, false, [[15, 0]]);
    expect(opened.length).toBeGreaterThan(closed.length);
    expect(interiorWalk(27, [[1, 0]]).length).toBe(def.sections[0].walk.length);
    for (const m of [1, 3, 7, 15]) {
      const cp = checkpointOf(def, m);
      expect(insideRects(cp.x, cp.y, interiorWalk(27, [[m, 0]]))).toBe(true);
    }
  });
});

function lairRouteSafe() {
  return srvMap.lairRoute(0, 1).length === 5;
}

it("keeps temple trap timing and bridge collision in sync", () => {
  expect(TEMPLE_TRAPS).toEqual(srv.TEMPLE_TRAPS);
  for (let t = 0; t <= 8400; t += 100) {
    for (const trap of TEMPLE_TRAPS) expect(trapState(trap.off, t)).toBe(srv.trapState(trap.off, t));
  }
  for (const bridge of srv.TEMPLE_BRIDGES) {
    expect(pitAt((bridge.x0 + bridge.x1) / 2, bridge.y0)).toBe(false);
    expect(pitAt((bridge.x0 + bridge.x1) / 2, bridge.y0 - 1)).toBe(true);
  }
});
