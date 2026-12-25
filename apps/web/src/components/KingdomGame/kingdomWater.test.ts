import { afterEach, describe, expect, it, vi } from "vitest";
import { ISO_X, ISO_Y } from "./kingdomMap";
import { drawRiver } from "./kingdomWater";
import type { KingdomWorld } from "./kingdomWorld";

class TestPath {
  moveTo() {}
  lineTo() {}
  closePath() {}
}

afterEach(() => vi.unstubAllGlobals());

describe("river rendering", () => {
  it.each([
    { chapter: 18, hour: 12, riverAt: 1000, now: 4000 },
    { chapter: 31, hour: 12, riverAt: 0, now: 9000 },
    { chapter: 31, hour: 0, riverAt: 0, now: 9000 },
  ])("does not outline water rectangles ($chapter, hour $hour, riverAt $riverAt)", ({ chapter, hour, riverAt, now }) => {
    vi.stubGlobal("Path2D", TestPath);
    const stroke = vi.fn();
    const fill = vi.fn();
    const quadraticCurveTo = vi.fn();
    const ctx = {
      stroke, fill, quadraticCurveTo,
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
      clip() {}, setLineDash() {}, ellipse() {}, fillRect() {},
    } as unknown as CanvasRenderingContext2D;
    const world = { chapter, riverAt, hour: () => hour, wake: [] } as unknown as KingdomWorld;
    const zoom = 0.6;
    const cx = chapter === 18 ? 1550 : 4900;
    const cy = chapter === 18 ? 2850 : 2030;
    const P = (x: number, y: number) => ({
      X: 195 + ((x - cx) - (y - cy)) * ISO_X * zoom,
      Y: 422 + ((x - cx) + (y - cy)) * ISO_Y * zoom,
    });
    drawRiver(ctx, P, zoom, 390, 844, world, now);
    // Water geometry still gets filled, and natural ripple strokes remain.
    expect(fill.mock.calls.some(([path]) => path instanceof TestPath)).toBe(true);
    expect(quadraticCurveTo).toHaveBeenCalled();
    expect(stroke).toHaveBeenCalled();
    // Neither temporary flood paths nor permanent navigation rectangles should be outlined.
    expect(stroke.mock.calls.every((args) => args.length === 0)).toBe(true);
  });
});
