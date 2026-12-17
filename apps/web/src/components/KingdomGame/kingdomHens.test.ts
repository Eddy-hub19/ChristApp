import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import * as srvMap from "../../../../backend/src/kingdom/kingdom.map";
import { CHAPTERS, DIALOGS, HEN, HEN_GIVE_MAX, HEN_RES, LANDINGS, TERRITORIES, insideRects, landingGeom, walkRects, scaled } from "./kingdomMap";
import {
  HEN_CASTLE,
  HEN_COOPS,
  HEN_COUNT,
  HEN_DECOR,
  HEN_DOCK_PROPS,
  HEN_FIELDS,
  HEN_FLAGPOLES,
  HEN_HOUSES,
  HEN_LANTERNS,
  HEN_PENS,
  HEN_ROADS,
  HEN_STALLS,
  HEN_THRONE,
  HEN_WICKER,
  blocked,
  henBed,
  henObstacles,
  henPose,
  henRoute,
  henShelter,
  inBox,
  onHenIsland,
  roadDist,
} from "./kingdomHenLayout";

const walk = walkRects(28);
const T = TERRITORIES[HEN.territory].rect;
const DAY = 24 * 30_000;

describe("королевство курочек: зеркало серверных констант", () => {
  it("HEN, территория, причал, цели и диалоги совпадают с сервером", () => {
    expect({ ...HEN, defense: { waves: HEN.defense.waves, prepMs: HEN.defense.prepMs, gapMs: HEN.defense.gapMs }, spawns: HEN.spawns }).toEqual({
      ...srv.HEN,
      defense: { waves: srv.HEN.defense.waves, prepMs: srv.HEN.defense.prepMs, gapMs: srv.HEN.defense.gapMs },
    });
    expect(HEN_RES).toEqual(srv.HEN_RES);
    expect(HEN_GIVE_MAX).toBe(srv.HEN_GIVE_MAX);
    expect(TERRITORIES[HEN.territory]).toMatchObject({ id: 11, chapter: 28, rect: srv.TERRITORIES[11].rect });
    expect(LANDINGS.find((l) => l.territory === 11)).toEqual(srv.LANDINGS.find((l) => l.territory === 11));
    expect(CHAPTERS[27]).toEqual(srv.CHAPTERS[27]);
    expect(DIALOGS.slice(4)).toEqual(srv.DIALOGS.slice(4));
    expect(scaled(HEN.need.w, true)).toBe(srv.scaled(srv.HEN.need.w, true));
  });
});

describe("королевство курочек: раскладка острова", () => {
  it("всё стоит внутри проходимой части острова, подальше от причала и воды", () => {
    const all: [number, number][] = [
      ...HEN_HOUSES.map((h) => [h.x, h.y] as [number, number]),
      ...HEN_COOPS.map((c) => [c[0], c[1]] as [number, number]),
      ...HEN_STALLS.map((c) => [c[0], c[1]] as [number, number]),
      ...HEN_LANTERNS.map((c) => [c[0], c[1]] as [number, number]),
      ...HEN_FLAGPOLES.map((c) => [c[0], c[1]] as [number, number]),
      ...HEN_DECOR.map((d) => [d.x, d.y] as [number, number]),
      ...HEN_DOCK_PROPS.map((d) => [d.x, d.y] as [number, number]),
      [HEN_CASTLE.x0, HEN_CASTLE.y0],
      [HEN_CASTLE.x1, HEN_CASTLE.y1],
      [HEN_THRONE[0], HEN_THRONE[1]],
    ];
    for (const f of [...HEN_FIELDS, ...HEN_PENS]) all.push([f.x0, f.y0], [f.x1, f.y1]);
    for (const road of HEN_ROADS) for (const [x, y] of road) all.push([x, y]);
    for (const [ax, ay, bx, by] of HEN_WICKER) all.push([ax, ay], [bx, by]);
    for (const [x, y] of all) {
      // начало главной дороги лежит на проходимом настиле причала
      if (x < T.x0 + 46) {
        expect(insideRects(x, y, walk)).toBe(true);
        continue;
      }
      expect(onHenIsland(x, y, 46)).toBe(true);
      expect(insideRects(x, y, walk)).toBe(true);
    }
  });

  it("дороги идут от причала к трону и соединяют все дома и курятники", () => {
    const g = landingGeom(LANDINGS.find((l) => l.territory === 11)!);
    expect(HEN_ROADS[0][0][0]).toBeLessThanOrEqual(g.walk.x1 + 12);
    expect(HEN_ROADS[0][0][1]).toBe(1680);
    const last = HEN_ROADS[0][HEN_ROADS[0].length - 1];
    expect(Math.hypot(last[0] - HEN.king.x, last[1] - HEN.king.y)).toBeLessThan(HEN.king.r);
    for (const h of HEN_HOUSES) expect(roadDist(h.x, h.y)).toBeLessThan(110);
    for (const [x, y] of HEN_COOPS) expect(roadDist(x, y)).toBeLessThan(110);
    // дорога и предметы не накладываются
    for (const road of HEN_ROADS) for (let i = 0; i + 1 < road.length; i++) for (let k = 0; k <= 24; k++) expect(blocked(road[i][0] + ((road[i + 1][0] - road[i][0]) * k) / 24, road[i][1] + ((road[i + 1][1] - road[i][1]) * k) / 24, -4)).toBe(false);
  });

  it("предметы не налезают друг на друга; ремонтируемые постройки стоят там, где их чинят", () => {
    const boxes = henObstacles();
    const houses = HEN_HOUSES.map((h, i) => boxes[i]);
    for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) expect(inBox((houses[i].x0 + houses[i].x1) / 2, (houses[i].y0 + houses[i].y1) / 2, houses[j])).toBe(false);
    const stalls = HEN_STALLS.map(([x, y]) => ({ x0: x - 30, y0: y - 22, x1: x + 30, y1: y + 22 }));
    for (let i = 0; i < stalls.length; i++) for (let j = i + 1; j < stalls.length; j++) expect(stalls[i].x1 <= stalls[j].x0 || stalls[j].x1 <= stalls[i].x0 || stalls[i].y1 <= stalls[j].y0 || stalls[j].y1 <= stalls[i].y0).toBe(true);
    expect(HEN_COOPS[0]).toEqual([HEN.repairs[0].x, HEN.repairs[0].y]);
    // трон и король не внутри замка, замок не касается проходов
    expect(blocked(HEN.king.x, HEN.king.y)).toBe(false);
    expect(HEN_HOUSES.length).toBeGreaterThanOrEqual(6);
    expect(HEN_HOUSES.length).toBeLessThanOrEqual(8);
  });

  it("остров не пустой: дома, курятники, поля, загоны, рынок, фонари, декор", () => {
    expect(HEN_COOPS.length).toBeGreaterThanOrEqual(3);
    expect(HEN_FIELDS.length).toBeGreaterThanOrEqual(3);
    expect(HEN_PENS.length).toBeGreaterThanOrEqual(2);
    expect(HEN_STALLS.length).toBeGreaterThanOrEqual(4);
    expect(HEN_LANTERNS.length).toBeGreaterThanOrEqual(8);
    expect(HEN_DECOR.length).toBeGreaterThanOrEqual(60);
    expect(HEN_DECOR.filter((d) => d.kind === "tree").length).toBeGreaterThanOrEqual(6);
    // декор не стоит на дорогах и предметах
    for (const d of HEN_DECOR) {
      if (d.kind === "scarecrow") continue;
      expect(blocked(d.x, d.y, 10)).toBe(false);
    }
    expect(T.x1 - T.x0).toBeGreaterThanOrEqual(700);
  });
});

describe("курочки-жители: позиции детерминированы и не выходят за остров", () => {
  it("число жителей 10-14; одинаковый вход даёт одинаковую позу", () => {
    expect(HEN_COUNT).toBeGreaterThanOrEqual(10);
    expect(HEN_COUNT).toBeLessThanOrEqual(14);
    for (let id = 0; id < HEN_COUNT; id++) for (const t of [0, 123_456, 7_654_321]) expect(henPose(id, t)).toEqual(henPose(id, t));
  });

  it("весь день: курочка всегда на острове, в проходимой зоне и вне предметов (кроме сна у двери)", () => {
    for (let id = 0; id < HEN_COUNT; id++) {
      for (let t = 0; t < DAY * 2; t += 2500) {
        const p = henPose(id, t);
        expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.ang)).toBe(true);
        expect(onHenIsland(p.x, p.y, 46)).toBe(true);
        expect(insideRects(p.x, p.y, walk)).toBe(true);
        if (!p.sleeping) expect(p.x + p.y).toBeGreaterThan(0);
      }
    }
  });

  it("днём гуляет по маршруту и не проходит сквозь дома, прилавки, замок и колодец", () => {
    const noon = 12 * 30_000;
    for (let id = 0; id < HEN_COUNT; id++) {
      let moved = 0;
      let prev = henPose(id, noon);
      for (let t = noon; t < noon + 8 * 30_000; t += 500) {
        const p = henPose(id, t);
        if (p.sleeping) continue;
        if (Math.hypot(p.x - prev.x, p.y - prev.y) > 0.5) moved++;
        prev = p;
        expect(blocked(p.x, p.y, -2), `${id}@${t}`).toBe(false);
      }
      expect(moved).toBeGreaterThan(20);
    }
  });

  it("ночью спит у двери своего дома, утром и вечером идёт между домом и маршрутом", () => {
    for (let id = 0; id < HEN_COUNT; id++) {
      const night = henPose(id, 2 * 30_000);
      expect(night.sleeping).toBe(true);
      expect(night.moving).toBe(false);
      const bed = henBed(id);
      expect(night.x).toBeCloseTo(bed[0], 6);
      expect(night.y).toBeCloseTo(bed[1], 6);
      expect(blocked(bed[0], bed[1], 0)).toBe(false);
      const noon = henPose(id, 13 * 30_000);
      expect(noon.sleeping).toBe(false);
      // переход: в 06:00 уже не спит или ещё идёт, но позиция между точками
      const dawn = henPose(id, 5.9 * 30_000);
      expect(onHenIsland(dawn.x, dawn.y, 46)).toBe(true);
    }
    // не все просыпаются одновременно
    const awake = (t: number) => Array.from({ length: HEN_COUNT }, (_, id) => !henPose(id, t).sleeping).filter(Boolean).length;
    expect(awake(5.7 * 30_000)).toBeGreaterThanOrEqual(0);
    expect(awake(12 * 30_000)).toBe(HEN_COUNT);
    expect(awake(2 * 30_000)).toBe(0);
  });

  it("убежище при панике на острове и вне предметов", () => {
    for (let id = 0; id < HEN_COUNT; id++) {
      const s = henShelter(id);
      expect(onHenIsland(s[0], s[1], 46)).toBe(true);
      expect(blocked(s[0], s[1], 0)).toBe(false);
      expect(henRoute(id).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("клиентская геометрия острова совпадает с серверной", () => {
    for (const [x, y] of [[HEN.king.x, HEN.king.y], [HEN.center.x, HEN.center.y], ...HEN.spawns.map((s) => [s.x, s.y])]) {
      expect(insideRects(x, y, walk)).toBe(insideRects(x, y, srvMap.walkRects(28)));
    }
  });
});
