import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CAMPAIGN_DONE } from "../kingdomMap";
import { centerOn, minZoomFor } from "./campaignCamera";
import { CHAPTER_PLACES, WORLD_BOUNDS, cameraOf } from "./campaignConfig";
import { CampaignWorldRenderer } from "./campaignWorldRenderer";

/** Пустой 2D-контекст: считаем вызовы рисования, ничего не растеризуя (тест гоняет весь код отрисовки всех глав). */
function fakeCtx(cv: { width: number; height: number }, stats: { calls: number; zeroDraw: number }): CanvasRenderingContext2D {
  const target: Record<string, unknown> = {};
  return new Proxy(target, {
    get(t, k: string) {
      if (k === "canvas") return cv;
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
      if (k === "createPattern") return () => ({ setTransform() {} });
      if (k === "measureText") return () => ({ width: 10 });
      if (k === "getImageData") return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
      if (k === "createImageData") return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
      if (k in t) return t[k];
      return (...a: unknown[]) => {
        stats.calls++;
        if (k === "ellipse" && ((a[2] as number) < 0 || (a[3] as number) < 0)) throw new Error(`ellipse radius ${a[2]} ${a[3]}`);
        if (k === "arc" && (a[2] as number) < 0) throw new Error(`arc radius ${a[2]}`);
        if (k === "drawImage") {
          const src = a[0] as { width?: number; height?: number };
          if (src && (src.width === 0 || src.height === 0)) stats.zeroDraw++;
        }
      };
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const stats = { calls: 0, zeroDraw: 0 };
const made: { width: number; height: number }[] = [];

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = {
    hidden: false,
    createElement: () => {
      const cv: { width: number; height: number; getContext: () => unknown } = { width: 300, height: 150, getContext: () => fakeCtx(cv, stats) };
      made.push(cv);
      return cv;
    },
  };
  g.DOMMatrix = class {
    translate() {
      return this;
    }
    scale() {
      return this;
    }
  };
  g.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
});
afterAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  delete g.document;
  delete g.DOMMatrix;
  delete g.window;
});

const view = { w: 390, h: 700 };
function makeRenderer() {
  const cv = { width: 0, height: 0, getContext: () => null } as unknown as HTMLCanvasElement;
  (cv as unknown as { getContext: () => unknown }).getContext = () => fakeCtx(cv, stats);
  const r = new CampaignWorldRenderer(cv);
  r.resize(view.w, view.h, 1);
  return r;
}
const st = (cur: number, extra: object = {}) => ({ seed: 11, cur, solo: true, reduced: true, fx: 2 as const, ...extra });

describe("отрисовка карты всех глав (пустой canvas)", () => {
  it("каждая глава: кадр на обзорном и на детальном масштабе без ошибок", () => {
    const r = makeRenderer();
    for (let cur = 1; cur <= CAMPAIGN_DONE; cur++) {
      r.setState(st(cur));
      r.draw(centerOn(view, 0, 0, minZoomFor(view, WORLD_BOUNDS)), 1000);
      for (const ch of [Math.min(cur, 30), Math.max(1, Math.min(cur, 30) - 3)]) {
        const c = cameraOf(ch);
        r.draw(centerOn(view, c.focus.x, c.focus.y, c.zoom, 0.4), 2000 + cur);
        r.draw(centerOn(view, c.focus.x, c.focus.y, 0.3, 0.4), 3000 + cur);
      }
    }
    r.dispose();
    expect(stats.zeroDraw).toBe(0);
    expect(stats.calls).toBeGreaterThan(50_000);
  });

  it("с настоящим сохранением: уровни, жители, звери; подземные сцены", () => {
    const r = makeRenderer();
    const snapshot = { seed: 5, sites: [[0, 2], [1, 3], [2, 1], [5, 2]] as const, res: [[1, 0, 0, 0], [2, 1, 0, 0], [3, 0, 0, 3]] as const, beasts: 7, fort: 3, rewarded: [1, 2] };
    r.setState(st(CAMPAIGN_DONE, { snapshot }));
    for (const ch of [1, 6, 15, 23, 25, 27, 28, 29, 30]) {
      const c = cameraOf(ch);
      r.draw(centerOn(view, c.focus.x, c.focus.y, c.zoom, 0.4), 5000);
    }
    for (const scene of ["mine", "temple"] as const) {
      r.setScene(scene);
      r.draw(centerOn(view, 0, 0, 0.5), 6000);
      r.draw(centerOn(view, 0, 0, 1.0), 6100);
    }
    r.setScene(null);
    r.dispose();
    expect(stats.zeroDraw).toBe(0);
  });

  it("повторное открытие и закрытие не накапливает ресурсы: dispose освобождает свои слои", () => {
    const before = made.length;
    for (let i = 0; i < 4; i++) {
      const r = makeRenderer();
      r.setState(st(12));
      const c = cameraOf(12);
      r.draw(centerOn(view, c.focus.x, c.focus.y, 0.4, 0.4), 100);
      expect(r.cachePixels).toBeGreaterThan(0);
      r.dispose();
      expect(r.cachePixels).toBe(0);
    }
    expect(made.length).toBeGreaterThan(before);
  });

  it("анимация золота и тумана идёт при смене главы и заканчивается", () => {
    const r = makeRenderer();
    // золото на карте идёт по дорогам между большими главами: 6 -> 7 - граница главы 2 и 3
    r.setState(st(6, { reduced: false }));
    r.draw(centerOn(view, 0, 0, 0.3), 0);
    r.setState(st(7, { reduced: false }));
    expect(r.animating).toBe(true);
    for (let t = 0; t < 8000; t += 100) r.draw(centerOn(view, 0, 0, 0.3), t);
    expect(r.animating).toBe(false);
    r.dispose();
    expect(CHAPTER_PLACES.length).toBeGreaterThan(0);
  });
});
