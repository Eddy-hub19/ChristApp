import { describe, expect, it } from "vitest";
import { CAMPAIGN_DONE, CHAPTERS, INTERIORS, SITES, TERRITORIES } from "../kingdomMap";
import { clampCamera, centerOn, EDGE_PAD, fitZoom, lerpCamera, MAX_ZOOM, minZoomFor, startZoomFor, toScreen, toWorldPt, visibleRect, zoomAt } from "./campaignCamera";
import { CHAPTER_PLACES, MAP_NODES, SCENE_INTERIOR, WORLD_BOUNDS, cameraOf, nodeOf, sceneBounds } from "./campaignConfig";
import { buildWelcome, confirmedBy, createMapWorld, siteLevels } from "./campaignData";
import { bossState, campaignFinished, completedCount, hasBoss, nodeState, normChapter, progressPercent, segmentGold, siteState, territoryOpen } from "./campaignProgress";
import { OBSTACLES, pointAlong, routeBetween, routeSegments } from "./campaignRoute";
import { buildProps, seedOf } from "./campaignScene";

describe("конфигурация: все главы", () => {
  it("по одной точке на каждую из глав игры, по порядку", () => {
    expect(CHAPTER_PLACES.length).toBe(CHAPTERS.length);
    expect(MAP_NODES.map((n) => n.chapter)).toEqual(CHAPTERS.map((c) => c.id));
    for (const n of MAP_NODES) expect(nodeOf(n.chapter)).toBe(n);
  });

  it("точка главы лежит на своём острове (или на воде у морской главы) и остров открывается не позже главы", () => {
    for (const n of MAP_NODES) {
      if (n.water) continue;
      const R = TERRITORIES[n.territory].rect;
      expect(n.gx, `глава ${n.chapter}`).toBeGreaterThan(R.x0);
      expect(n.gx).toBeLessThan(R.x1);
      expect(n.gy).toBeGreaterThan(R.y0);
      expect(n.gy).toBeLessThan(R.y1);
      expect(TERRITORIES[n.territory].chapter, `глава ${n.chapter}`).toBeLessThanOrEqual(n.chapter);
    }
  });

  it("точки не накладываются друг на друга", () => {
    for (const a of MAP_NODES) for (const b of MAP_NODES) if (a.chapter < b.chapter) expect(Math.hypot(a.gx - b.gx, a.gy - b.gy), `${a.chapter}/${b.chapter}`).toBeGreaterThan(60);
  });

  it("у каждой главы есть композиция камеры; сюжетные сцены ссылаются на настоящие интерьеры игры", () => {
    for (const n of MAP_NODES) {
      const c = cameraOf(n.chapter);
      expect(Number.isFinite(c.focus.x + c.focus.y + c.zoom)).toBe(true);
    }
    for (const sc of Object.keys(SCENE_INTERIOR) as (keyof typeof SCENE_INTERIOR)[]) {
      expect(INTERIORS[SCENE_INTERIOR[sc]]).toBeTruthy();
      const b = sceneBounds(sc);
      expect(b.x1).toBeGreaterThan(b.x0);
      expect(b.y1).toBeGreaterThan(b.y0);
    }
    expect(CHAPTER_PLACES.filter((p) => p.scene).map((p) => [p.chapter, p.scene])).toEqual([
      [27, "mine"],
      [30, "temple"],
    ]);
  });

  it("рамка мира накрывает все территории", () => {
    for (const t of TERRITORIES) {
      expect(WORLD_BOUNDS.x1).toBeGreaterThan(t.rect.x1 / 2);
    }
    expect(WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0).toBeGreaterThan(WORLD_BOUNDS.y1 - WORLD_BOUNDS.y0);
  });
});

describe("маршрут", () => {
  const segs = routeSegments();
  it("цепочка 1 -> 2 -> ... -> последняя без разрывов", () => {
    expect(segs.length).toBe(CHAPTERS.length - 1);
    segs.forEach((s, i) => {
      expect(s.from).toBe(i + 1);
      expect(s.to).toBe(i + 2);
      expect(s.len).toBeGreaterThan(0);
    });
    for (let i = 0; i < segs.length; i++) {
      const a = pointAlong(segs[i], 0);
      const n = nodeOf(i + 1)!;
      expect(Math.hypot(a.x - n.x, a.y - n.y), `начало ${i + 1}`).toBeLessThan(40);
      const b = pointAlong(segs[i], 1);
      const m = nodeOf(i + 2)!;
      expect(Math.hypot(b.x - m.x, b.y - m.y), `конец ${i + 2}`).toBeLessThan(40);
    }
  });

  it("между островами: мосты - по суше, море - морскими участками; точка на отрезке всегда конечна", () => {
    const seaCount = segs.filter((s) => s.parts.some((p) => p.kind === "sea")).length;
    expect(seaCount).toBeGreaterThan(0);
    expect(routeBetween(1, 2).parts.every((p) => p.kind === "land")).toBe(true);
    for (const s of segs) for (const f of [0, 0.3, 0.77, 1]) expect(Number.isFinite(pointAlong(s, f).x)).toBe(true);
  });

  it("сухопутная дорога не лежит на зданиях", () => {
    for (const s of segs) {
      for (const p of s.parts) {
        if (p.kind !== "land") continue;
        // не проверяем концы: точка главы стоит рядом со зданием
        for (const q of p.g.slice(3, -3)) {
          for (const o of OBSTACLES) if (o.r > 0) expect(Math.hypot(q[0] - o.x, q[1] - o.y), `отрезок ${s.id}`).toBeGreaterThan(o.r * 0.55);
        }
      }
    }
  });
});

describe("прогресс", () => {
  it("normChapter и завершённые главы", () => {
    expect(normChapter(0)).toBe(1);
    expect(normChapter(NaN)).toBe(1);
    expect(normChapter(999)).toBe(CAMPAIGN_DONE);
    expect(completedCount(1)).toBe(0);
    expect(completedCount(CAMPAIGN_DONE)).toBe(CHAPTERS.length);
    expect(progressPercent(CAMPAIGN_DONE)).toBe(100);
    expect(campaignFinished(CAMPAIGN_DONE)).toBe(true);
    expect(campaignFinished(5)).toBe(false);
  });

  it("состояния точек: пройдена / текущая / закрыта", () => {
    expect(nodeState(3, 5)).toBe("done");
    expect(nodeState(5, 5)).toBe("current");
    expect(nodeState(6, 5)).toBe("locked");
  });

  it("золото дороги доходит до текущей точки, туман - по открытию территорий", () => {
    expect(segmentGold({ from: 4 }, 5)).toBe(true);
    expect(segmentGold({ from: 5 }, 5)).toBe(false);
    for (const t of TERRITORIES) {
      expect(territoryOpen(t.id, t.chapter)).toBe(true);
      expect(territoryOpen(t.id, t.chapter - 1)).toBe(t.chapter <= 1);
    }
  });

  it("здания: построено / призрак текущей главы / нет", () => {
    const s = SITES.find((x) => x.chapter === 3)!;
    const own = CHAPTERS[2].goals.some((g) => g.kind === "build" && g.site === s.id);
    expect(siteState(s.id, 1, 9)).toBe("built");
    expect(siteState(s.id, 0, 9)).toBe("none");
    if (own) expect(siteState(s.id, 0, 3)).toBe("ghost");
  });

  it("противники: у закрытой главы скрыты, у текущей живы, у пройденной повержены", () => {
    const boss = CHAPTER_PLACES.find((p) => p.boss)!;
    expect(hasBoss(boss.chapter)).toBe(true);
    expect(bossState(boss.chapter, boss.chapter - 1, boss.boss!.kind)).toBe("hidden");
    expect(bossState(boss.chapter, boss.chapter, boss.boss!.kind)).toBe("alive");
    expect(bossState(boss.chapter, boss.chapter, boss.boss!.kind, true)).toBe("defeated");
    expect(bossState(boss.chapter, boss.chapter + 1, boss.boss!.kind)).toBe("defeated");
  });
});

describe("данные сохранения", () => {
  it("подтверждено только пройденными главами: у новичка ничего, у прошедшего всё", () => {
    expect(confirmedBy(1).sites.size).toBe(0);
    expect(confirmedBy(CAMPAIGN_DONE).sites.size).toBeGreaterThan(5);
    expect(confirmedBy(CAMPAIGN_DONE).beasts).toBeGreaterThan(0);
  });

  it("уровни зданий: настоящие данные сервера важнее, старые сохранения без сводки не ломаются", () => {
    const base = siteLevels({ cur: CAMPAIGN_DONE });
    expect(base.length).toBe(SITES.length);
    const house = CHAPTERS.flatMap((c) => c.goals).find((g) => g.kind === "build");
    expect(house).toBeTruthy();
    const withSnap = siteLevels({ cur: CAMPAIGN_DONE, snapshot: { sites: [[0, 3]] } });
    expect(withSnap[0]).toBe(3);
    expect(siteLevels({ cur: 1, snapshot: { sites: [[0, 2]] } })[0]).toBe(2);
    expect(siteLevels({ cur: 1 }).every((l) => l === 0)).toBe(true);
  });

  it("мир для рисования собирается на любой главе, жители - только из сохранения", () => {
    for (const cur of [1, 2, 7, 15, 18, 24, 27, 28, 29, 30, CAMPAIGN_DONE]) {
      const w = createMapWorld({ cur, seed: 7 });
      expect(w.residents.length).toBe(0);
      expect(buildWelcome({ cur, seed: 7 }).chapter).toBe(cur);
    }
    const w = createMapWorld({ cur: 9, seed: 7, snapshot: { res: [[1, 0, 0, 0], [2, 1, 0, 0]] } });
    expect(w.residents.map((r) => r.id)).toEqual([1, 2]);
  });
});

describe("сцена", () => {
  it("декор берётся из настоящего генератора игры и детерминирован", () => {
    const a = buildProps(createMapWorld({ cur: 9, seed: seedOf("ABC123") }), 9);
    const b = buildProps(createMapWorld({ cur: 9, seed: seedOf("ABC123") }), 9);
    expect(a.length).toBeGreaterThan(100);
    expect(a).toEqual(b);
  });
  it("сид зависит от кода комнаты", () => {
    expect(seedOf("AAA111")).not.toBe(seedOf("BBB222"));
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
