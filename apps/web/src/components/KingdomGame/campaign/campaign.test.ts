import { describe, expect, it } from "vitest";
import { CAMPAIGN_DONE, CHAPTERS, SITES, TERRITORIES } from "../kingdomMap";
import { clampCamera, centerOn, EDGE_PAD, fitZoom, lerpCamera, MAX_ZOOM, minZoomFor, startZoomFor, toScreen, toWorldPt, visibleRect, zoomAt } from "./campaignCamera";
import { FRONTIER, FRONTIER_G, iso, lastMapChapter, MAP_NODES, MAP_SEGMENTS, MAP_TERRITORIES, mapSites, nearRoadG, nodeOf, ROUTE_END, roadPoly, smoothRoad, WORLD_BOUNDS } from "./campaignConfig";
import { campaignFinished, completedCount, hasBoss, nodeState, normChapter, progressPercent, segmentGold, siteBuilt, siteGhost, territoryOpen } from "./campaignProgress";
import { buildProps, ROAD_CLEAR, seedOf } from "./campaignScene";

describe("конфигурация мира карты", () => {
  it("узлы привязаны к настоящим островам и лежат внутри них", () => {
    expect(MAP_NODES.map((n) => n.chapter)).toEqual([1, 2]);
    for (const n of MAP_NODES) {
      const R = TERRITORIES[n.territory].rect;
      expect(n.gx).toBeGreaterThan(R.x0 + 60);
      expect(n.gx).toBeLessThan(R.x1 - 60);
      expect(n.gy).toBeGreaterThan(R.y0 + 60);
      expect(n.gy).toBeLessThan(R.y1 - 60);
      expect(TERRITORIES[n.territory].chapter).toBeLessThanOrEqual(n.chapter);
      expect(nodeOf(n.chapter)).toBe(n);
    }
    expect(lastMapChapter).toBe(2);
  });

  it("узел главы стоит рядом с площадкой её здания и не накрывает другие площадки", () => {
    for (const n of MAP_NODES) {
      const own = SITES.filter((s) => s.chapter === n.chapter);
      expect(Math.min(...own.map((s) => Math.hypot(s.x - n.gx, s.y - n.gy)))).toBeLessThan(260);
      for (const s of SITES) if (s.territory === n.territory) expect(Math.hypot(s.x - n.gx, s.y - n.gy)).toBeGreaterThan(70);
    }
  });

  it("площадки карты - настоящие площадки игры только готовых глав", () => {
    const sites = mapSites();
    expect(sites.length).toBeGreaterThan(0);
    for (const s of sites) {
      expect(SITES[s.id]).toBe(s);
      expect(s.chapter).toBeLessThanOrEqual(lastMapChapter);
      expect(MAP_TERRITORIES).toContain(s.territory);
    }
  });

  it("дорога идёт цепочкой от точки к точке, по мосту, и заканчивается у границы готовой карты", () => {
    expect(MAP_SEGMENTS[0].g[0]).toMatchObject({ x: MAP_NODES[0].gx, y: MAP_NODES[0].gy });
    expect(MAP_SEGMENTS[0].g[MAP_SEGMENTS[0].g.length - 1]).toMatchObject({ x: MAP_NODES[1].gx, y: MAP_NODES[1].gy });
    expect(MAP_SEGMENTS[1].g[0]).toMatchObject({ x: MAP_NODES[1].gx, y: MAP_NODES[1].gy });
    expect(MAP_SEGMENTS[1].toFrontier).toBe(true);
    expect(MAP_SEGMENTS[1].g[MAP_SEGMENTS[1].g.length - 1]).toMatchObject(FRONTIER_G);
    // мост на остров главы 2 (между островами 0 и 1) перекрыт путевой точкой
    const b = TERRITORIES[1].bridge!.rect;
    expect(MAP_SEGMENTS[0].g.some((p) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1)).toBe(true);
    // дорога не проходит через площадки зданий
    for (const seg of MAP_SEGMENTS) for (const p of roadPoly(seg).filter((_, i) => i % 3 === 0)) for (const s of mapSites()) {
      const q = iso(s.x, s.y);
      expect(Math.hypot(q.x - p.x, (q.y - p.y) * 2)).toBeGreaterThan(30);
    }
  });

  it("сглаживание сохраняет концы; конец маршрута между последней точкой и краем", () => {
    const p = smoothRoad(MAP_SEGMENTS[0].g);
    expect(p[0]).toEqual(iso(MAP_NODES[0].gx, MAP_NODES[0].gy));
    expect(p[p.length - 1]).toEqual(iso(MAP_NODES[1].gx, MAP_NODES[1].gy));
    expect(ROUTE_END.y).toBeGreaterThan(MAP_NODES[1].y);
    expect(ROUTE_END.y).toBeLessThan(FRONTIER.y);
  });

  it("рамка мира накрывает готовые и ближайшие острова с водой по краям", () => {
    for (const id of MAP_TERRITORIES) {
      const R = TERRITORIES[id].rect;
      for (const [gx, gy] of [[R.x0, R.y0], [R.x1, R.y1], [R.x1, R.y0], [R.x0, R.y1]]) {
        const p = iso(gx, gy);
        expect(p.x).toBeGreaterThan(WORLD_BOUNDS.x0);
        expect(p.x).toBeLessThan(WORLD_BOUNDS.x1);
        expect(p.y).toBeGreaterThan(WORLD_BOUNDS.y0);
        expect(p.y).toBeLessThan(WORLD_BOUNDS.y1);
      }
    }
  });
});

describe("прогресс", () => {
  it("normChapter и завершённые главы: глава 26 значит 25 завершённых", () => {
    expect(normChapter(26)).toBe(26);
    expect(completedCount(26)).toBe(25);
    expect(completedCount(1)).toBe(0);
    expect(completedCount(CAMPAIGN_DONE)).toBe(CHAPTERS.length);
    expect(progressPercent(CAMPAIGN_DONE)).toBe(100);
    expect(campaignFinished(CAMPAIGN_DONE)).toBe(true);
    expect(normChapter(0)).toBe(1);
    expect(normChapter(Number.NaN)).toBe(1);
  });

  it("состояния точек: пройдена / текущая / закрыта", () => {
    for (const cur of [1, 2, 3, 26, CAMPAIGN_DONE]) {
      for (const n of MAP_NODES) expect(nodeState(n.chapter, cur)).toBe(n.chapter < cur ? "done" : n.chapter === cur ? "current" : "locked");
    }
  });

  it("золотая дорога доходит ровно до текущей точки", () => {
    const gold = (cur: number) => MAP_SEGMENTS.filter((s) => segmentGold(s, cur)).map((s) => s.from);
    expect(gold(1)).toEqual([]);
    expect(gold(2)).toEqual([1]);
    expect(gold(3)).toEqual([1, 2]);
  });

  it("туман: остров открыт, когда игрок дошёл до его главы и территория готова; готовые только 0 и 1", () => {
    expect(territoryOpen(0, 1)).toBe(true);
    expect(territoryOpen(1, 1)).toBe(false);
    expect(territoryOpen(1, 2)).toBe(true);
    // остров главы 3 нарисован, но до готовой территории остаётся под туманом даже у игрока на 10 главе
    expect(territoryOpen(2, 10)).toBe(false);
    expect(territoryOpen(3, CAMPAIGN_DONE)).toBe(false);
  });

  it("здание построено только у пройденной главы, либо у текущей при подтверждённом выполнении", () => {
    const house = SITES[0];
    expect(siteBuilt(house, 1)).toBe(false);
    expect(siteGhost(house, 1)).toBe(true);
    expect(siteBuilt(house, 1, (id) => id === 0)).toBe(true);
    expect(siteGhost(house, 1, (id) => id === 0)).toBe(false);
    expect(siteBuilt(house, 2)).toBe(true);
    const sawmill = SITES[2];
    expect(siteBuilt(sawmill, 2)).toBe(false);
    expect(siteBuilt(sawmill, 3)).toBe(true);
    expect(siteGhost(sawmill, 3)).toBe(false);
  });

  it("победа над противниками - по реальным целям главы", () => {
    expect(hasBoss(6)).toBe(true);
    expect(hasBoss(1)).toBe(false);
  });
});

describe("сцена", () => {
  it("декор берётся из настоящего генератора игры, детерминирован и не лежит на дороге", () => {
    const seed = seedOf("ABC123");
    const a = buildProps(seed, 3);
    expect(buildProps(seed, 3)).toEqual(a);
    expect(a.length).toBeGreaterThan(20);
    for (const p of a) {
      expect(MAP_TERRITORIES).toContain(p.territory);
      if (p.kind !== "bush") expect(nearRoadG(p.gx, p.gy, ROAD_CLEAR - 1)).toBe(false);
    }
    // отсортировано по глубине
    for (let i = 1; i < a.length; i++) expect(a[i].y).toBeGreaterThanOrEqual(a[i - 1].y);
  });

  it("после первой главы у места добычи древесины остаются пни, до неё их нет", () => {
    const seed = seedOf("ROOM1");
    expect(buildProps(seed, 1).filter((p) => p.kind === "stump").length).toBe(0);
    expect(buildProps(seed, 2).filter((p) => p.kind === "stump").length).toBe(4);
  });

  it("сид зависит от кода комнаты", () => {
    expect(seedOf("A")).not.toBe(seedOf("B"));
    expect(seedOf(undefined)).toBe(seedOf(undefined));
  });
});

describe("камера", () => {
  const view = { w: 390, h: 700 };
  it("zoomAt держит мировую точку под пальцем", () => {
    const c = { x: -120, y: -80, z: 0.9 };
    const w = toWorldPt(c, 200, 300);
    const n = zoomAt(c, 1.4, 200, 300);
    const s = toScreen(n, w);
    expect(s.x).toBeCloseTo(200, 6);
    expect(s.y).toBeCloseTo(300, 6);
  });

  it("минимальный масштаб: весь мир в окне; стартовый крупнее, но не меньше минимума", () => {
    for (const v of [view, { w: 1280, h: 800 }, { w: 320, h: 640 }]) {
      const min = minZoomFor(v, WORLD_BOUNDS);
      expect(min).toBeLessThanOrEqual(fitZoom(v, WORLD_BOUNDS));
      expect(startZoomFor(v, WORLD_BOUNDS)).toBeGreaterThanOrEqual(min);
      expect(startZoomFor(v, WORLD_BOUNDS)).toBeLessThanOrEqual(MAX_ZOOM);
    }
  });

  it("clampCamera ограничивает масштаб и границы, не падает на нулевом окне", () => {
    const min = minZoomFor(view, WORLD_BOUNDS);
    expect(clampCamera({ x: 0, y: 0, z: 100 }, view, WORLD_BOUNDS).z).toBe(MAX_ZOOM);
    expect(clampCamera({ x: 0, y: 0, z: 0.0001 }, view, WORLD_BOUNDS).z).toBeCloseTo(min, 9);
    const far = clampCamera({ x: 99999, y: 99999, z: 1 }, view, WORLD_BOUNDS);
    expect(far.x).toBeLessThanOrEqual(-WORLD_BOUNDS.x0 + EDGE_PAD + 1e-9);
    const left = clampCamera({ x: -99999, y: -99999, z: 1 }, view, WORLD_BOUNDS);
    expect(left.x).toBeGreaterThanOrEqual(view.w - WORLD_BOUNDS.x1 - EDGE_PAD - 1e-9);
    expect(Number.isFinite(clampCamera({ x: 0, y: 0, z: 1 }, { w: 0, h: 0 }, WORLD_BOUNDS).x)).toBe(true);
  });

  it("при полном отдалении мир центрируется", () => {
    for (const v of [view, { w: 1280, h: 800 }]) {
      const z = minZoomFor(v, WORLD_BOUNDS);
      const c = clampCamera({ x: 500, y: 500, z }, v, WORLD_BOUNDS);
      expect(((WORLD_BOUNDS.x0 + WORLD_BOUNDS.x1) / 2) * c.z + c.x).toBeCloseTo(v.w / 2, 3);
    }
  });

  it("centerOn ставит точку в центр; visibleRect согласован с toWorldPt", () => {
    const c = centerOn(view, 300, 400, 1);
    expect(toScreen(c, { x: 300, y: 400 })).toEqual({ x: 195, y: 350 });
    const v = visibleRect(c, view, 0);
    expect(v.x0).toBeCloseTo(toWorldPt(c, 0, 0).x, 9);
    expect(v.y1).toBeCloseTo(toWorldPt(c, 390, 700).y, 9);
  });

  it("lerpCamera: концы и логарифмический масштаб", () => {
    const a = { x: 0, y: 0, z: 0.5 };
    const b = { x: 100, y: 50, z: 2 };
    expect(lerpCamera(a, b, 0)).toEqual(a);
    expect(lerpCamera(a, b, 1).z).toBeCloseTo(2, 9);
    expect(lerpCamera(a, b, 0.5).z).toBeCloseTo(1, 9);
  });
});
