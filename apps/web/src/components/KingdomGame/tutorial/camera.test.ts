import { describe, expect, it } from "vitest";
import { insets, lessonShot, LESSON_ZOOM, LESSON_ZOOM_SMALL } from "./camera";

const me = { x: 100, y: 100 };
const mentor = { x: 200, y: 140 };

describe("камера обучения", () => {
  it("в разговоре держит в центре игрока и наставника", () => {
    const s = lessonShot({ talk: true, me, mentor, mark: null, w: 1280, h: 760, box: null });
    expect([s.x, s.y]).toEqual([150, 120]);
    expect(s.zoom).toBe(LESSON_ZOOM);
    expect(s.dim).toBe(true);
  });

  it("на задании следует за игроком и не затемняет", () => {
    const s = lessonShot({ talk: false, me, mentor, mark: { x: 900, y: 900 }, w: 390, h: 780, box: null });
    expect([s.x, s.y]).toEqual([100, 100]);
    expect(s.zoom).toBe(LESSON_ZOOM_SMALL);
    expect(s.dim).toBe(false);
  });

  it("на задании близкую цель держит в кадре вместе с игроком", () => {
    const s = lessonShot({ talk: false, me, mentor, mark: { x: 300, y: 100 }, w: 1280, h: 760, box: null });
    expect([s.x, s.y]).toEqual([200, 100]);
  });

  it("далёкий объект в разговоре показывает самого", () => {
    const s = lessonShot({ talk: true, me, mentor, mark: { x: 900, y: 900 }, w: 1280, h: 760, box: null });
    expect([s.x, s.y]).toEqual([900, 900]);
  });

  it("отступает от окна наставника: снизу, сверху и сбоку", () => {
    expect(insets({ left: 0, top: 560, right: 390, bottom: 780 }, 390, 780)).toEqual({ top: 0, bottom: 220, right: 0 });
    expect(insets({ left: 60, top: 8, right: 330, bottom: 190 }, 390, 780)).toEqual({ top: 190, bottom: 0, right: 0 });
    expect(insets({ left: 440, top: 100, right: 840, bottom: 380 }, 844, 390)).toEqual({ top: 0, bottom: 0, right: 404 });
  });
});
