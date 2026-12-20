import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_DONE, CHAPTERS } from "../kingdomMap";
import { EDGE_PAD, centerOn, clampCamera, fitZoom, lerpCamera, minZoomFor, MAX_ZOOM, toScreen, toWorldPt, visibleRect, zoomAt } from "./campaignCamera";
import { FRONTIER, MAP_NODES, MAP_SEGMENTS, ROUTE_END, TERRITORIES, WORLD_BOUNDS, artUrl, lastMapChapter, mapChapterIds, placeholderCount, smoothPath, tileRect } from "./campaignConfig";
import { campaignFinished, completedCount, hasBoss, nodeState, normChapter, progressPercent, segmentGold, territoryRevealed } from "./campaignProgress";

describe("конфигурация карты", () => {
  it("главы идут подряд с 1 без пропусков и дублей, у каждой уникальная территория и клетка", () => {
    expect(mapChapterIds()).toEqual(TERRITORIES.map((_, i) => i + 1));
    expect(new Set(TERRITORIES.map((t) => t.id)).size).toBe(TERRITORIES.length);
    expect(new Set(TERRITORIES.map((t) => `${t.col}:${t.row}`)).size).toBe(TERRITORIES.length);
    expect(new Set(MAP_NODES.map((n) => `${n.x}:${n.y}`)).size).toBe(MAP_NODES.length);
  });

  it("каждая нарисованная глава существует в сюжетной конфигурации игры", () => {
    for (const t of TERRITORIES) expect(CHAPTERS[t.chapter - 1]?.id).toBe(t.chapter);
  });

  it("соседние территории стоят рядом по сетке; точка лежит внутри своего тайла и не ближе 150 мю к другим точкам", () => {
    const sorted = [...TERRITORIES].sort((a, b) => a.chapter - b.chapter);
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      expect(Math.abs(a.col - b.col) + Math.abs(a.row - b.row), `${a.id}->${b.id}`).toBe(1);
    }
    for (const t of TERRITORIES) {
      const r = tileRect(t);
      expect(t.node.x, t.id).toBeGreaterThan(r.x0 + 40);
      expect(t.node.x, t.id).toBeLessThan(r.x1 - 40);
      expect(t.node.y, t.id).toBeGreaterThan(r.y0 + 40);
      expect(t.node.y, t.id).toBeLessThan(r.y1 - 40);
      for (const o of TERRITORIES) if (o !== t) expect(Math.hypot(o.node.x - t.node.x, o.node.y - t.node.y)).toBeGreaterThan(150);
    }
  });

  it("все шесть территорий готовы: есть тайлы, нет плейсхолдеров, пути к файлам корректны", () => {
    expect(placeholderCount()).toBe(0);
    for (const t of TERRITORIES) expect(artUrl(t), t.id).toBe(`/campaign-map/territories/${t.artFile}`);
    expect(new Set(TERRITORIES.map((t) => t.artFile)).size).toBe(TERRITORIES.length);
  });

  it("файлы тайлов лежат в public/campaign-map и не пустые", () => {
    for (const t of TERRITORIES) {
      const p = fileURLToPath(new URL(`../../../../public/campaign-map/territories/${t.artFile}`, import.meta.url));
      expect(existsSync(p), t.artFile).toBe(true);
      expect(statSync(p).size, t.artFile).toBeGreaterThan(20_000);
      expect(statSync(p).size, t.artFile).toBeLessThan(450_000);
    }
  });

  it("дорога: по отрезку на главу, непрерывная цепочка, конец маршрута уходит за край готовой карты (в море)", () => {
    expect(MAP_SEGMENTS.map((s) => s.from)).toEqual(mapChapterIds());
    MAP_SEGMENTS.forEach((s, i) => {
      expect(s.d.startsWith("M")).toBe(true);
      expect(s.d + (s.seaD ?? "")).not.toMatch(/NaN|undefined/);
      expect(s.points[0]).toMatchObject({ x: MAP_NODES[i].x, y: MAP_NODES[i].y });
      const next = MAP_NODES[i + 1];
      if (next) expect(s.points[s.points.length - 1]).toMatchObject({ x: next.x, y: next.y });
    });
    const last = MAP_SEGMENTS[MAP_SEGMENTS.length - 1];
    expect(last.toFrontier).toBe(true);
    expect(last.seaPoints?.[last.seaPoints.length - 1]).toEqual(FRONTIER);
    // последняя глава не соединяется ни с одной нарисованной точкой, а маркер продолжения лежит за пределами мастера
    expect(FRONTIER.x).toBeGreaterThan(Math.max(...TERRITORIES.map((t) => tileRect(t).x1)));
    expect(lastMapChapter).toBe(TERRITORIES.length);
    expect(ROUTE_END.x).toBeGreaterThan(MAP_NODES[MAP_NODES.length - 1].x);
  });

  it("границы мира включают все тайлы, точки и маркер продолжения", () => {
    for (const n of MAP_NODES) {
      expect(n.x).toBeGreaterThan(WORLD_BOUNDS.x0);
      expect(n.x).toBeLessThan(WORLD_BOUNDS.x1);
      expect(n.y).toBeGreaterThan(WORLD_BOUNDS.y0);
      expect(n.y).toBeLessThan(WORLD_BOUNDS.y1);
    }
    expect(FRONTIER.x).toBeLessThan(WORLD_BOUNDS.x1);
    expect(FRONTIER.y).toBeLessThan(WORLD_BOUNDS.y1);
  });

  it("smoothPath: пусто, одна точка, много точек", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M1 2");
    expect(smoothPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 10 }]).match(/C/g)).toHaveLength(2);
  });
});

describe("прогресс", () => {
  it("26-я глава текущая = 25 завершённых; кампания пройдена = все", () => {
    expect(completedCount(26)).toBe(25);
    expect(completedCount(1)).toBe(0);
    expect(completedCount(CAMPAIGN_DONE)).toBe(CHAPTERS.length);
    expect(completedCount(999)).toBe(CHAPTERS.length);
    expect(completedCount(NaN)).toBe(0);
    expect(campaignFinished(CAMPAIGN_DONE)).toBe(true);
    expect(campaignFinished(CAMPAIGN_DONE - 1)).toBe(false);
    expect(progressPercent(CAMPAIGN_DONE)).toBe(100);
    expect(progressPercent(1)).toBe(0);
    expect(normChapter(0)).toBe(1);
  });

  it("состояния точек: пройдена / текущая / закрыта, ровно одна текущая до финала", () => {
    for (const cur of [1, 3, 6, 7, 26, CAMPAIGN_DONE]) {
      const states = mapChapterIds().map((id) => nodeState(id, cur));
      expect(states.filter((s) => s === "current").length).toBeLessThanOrEqual(1);
      mapChapterIds().forEach((id) => expect(nodeState(id, cur)).toBe(id < cur ? "done" : id === cur ? "current" : "locked"));
    }
    expect(nodeState(6, 6)).toBe("current");
    expect(nodeState(6, 7)).toBe("done");
  });

  it("золотая дорога доходит ровно до текущей точки; туман скрывает только будущие территории", () => {
    const gold = (cur: number) => MAP_SEGMENTS.filter((s) => segmentGold(s, cur)).map((s) => s.from);
    expect(gold(1)).toEqual([]);
    expect(gold(4)).toEqual([1, 2, 3]);
    expect(gold(CAMPAIGN_DONE)).toEqual(mapChapterIds());
    expect(territoryRevealed(4, 4)).toBe(true);
    expect(territoryRevealed(5, 4)).toBe(false);
  });

  it("бой с боссом определяется по реальным целям главы (6), а не по догадке", () => {
    expect(hasBoss(6)).toBe(true);
    expect(hasBoss(1)).toBe(false);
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

  it("clampCamera ограничивает масштаб и границы, не падает на нулевом окне", () => {
    const min = minZoomFor(view, WORLD_BOUNDS);
    // телефон (портрет): мир накрывает окно, пустых полос нет; альбом: можно увидеть весь мир
    expect(min).toBeGreaterThanOrEqual(fitZoom(view, WORLD_BOUNDS));
    expect(minZoomFor({ w: 1280, h: 800 }, WORLD_BOUNDS)).toBeLessThanOrEqual(fitZoom({ w: 1280, h: 800 }, WORLD_BOUNDS));
    expect(clampCamera({ x: 0, y: 0, z: 100 }, view, WORLD_BOUNDS).z).toBe(MAX_ZOOM);
    expect(clampCamera({ x: 0, y: 0, z: 0.0001 }, view, WORLD_BOUNDS).z).toBeCloseTo(min, 9);
    const far = clampCamera({ x: 99999, y: 99999, z: 1 }, view, WORLD_BOUNDS);
    expect(far.x).toBeLessThanOrEqual(-WORLD_BOUNDS.x0 + EDGE_PAD + 1e-9);
    const left = clampCamera({ x: -99999, y: -99999, z: 1 }, view, WORLD_BOUNDS);
    expect(left.x).toBeGreaterThanOrEqual(view.w - WORLD_BOUNDS.x1 - EDGE_PAD - 1e-9);
    expect(Number.isFinite(clampCamera({ x: 0, y: 0, z: 1 }, { w: 0, h: 0 }, WORLD_BOUNDS).x)).toBe(true);
  });

  it("при полном отдалении на телефоне нет пустых полос: края мира не заходят внутрь окна (с допуском на запас)", () => {
    const z = minZoomFor(view, WORLD_BOUNDS);
    for (const [x, y] of [[500, 500], [-9999, -9999], [0, 0]]) {
      const c = clampCamera({ x, y, z }, view, WORLD_BOUNDS);
      const top = WORLD_BOUNDS.y0 * c.z + c.y;
      const bottom = WORLD_BOUNDS.y1 * c.z + c.y;
      expect(top).toBeLessThanOrEqual(EDGE_PAD + 1e-6);
      expect(bottom).toBeGreaterThanOrEqual(view.h - EDGE_PAD - 1e-6);
      expect(bottom - top).toBeGreaterThanOrEqual(view.h - 1e-6);
    }
  });

  it("на широком окне при полном отдалении мир центрируется", () => {
    const wide = { w: 1280, h: 800 };
    const z = minZoomFor(wide, WORLD_BOUNDS);
    const c = clampCamera({ x: 500, y: 500, z }, wide, WORLD_BOUNDS);
    expect(((WORLD_BOUNDS.x0 + WORLD_BOUNDS.x1) / 2) * c.z + c.x).toBeCloseTo(wide.w / 2, 3);
  });

  it("centerOn ставит точку в центр; visibleRect согласован с toWorldPt", () => {
    const c = centerOn(view, 300, 400, 1);
    const s = toScreen(c, { x: 300, y: 400 });
    expect(s).toEqual({ x: 195, y: 350 });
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
