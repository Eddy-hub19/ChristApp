import { describe, expect, it } from "vitest";
import { nearestBank, spatialMix } from "./kingdomAmbience";
import { NAV } from "./kingdomMap";

describe("kingdomAmbience", () => {
  it("громкость падает с расстоянием и пропадает за радиусом", () => {
    const near = spatialMix({ x: 0, y: 0 }, { x: 50, y: 0 }, 500).gain;
    const far = spatialMix({ x: 0, y: 0 }, { x: 400, y: 0 }, 500).gain;
    expect(near).toBeGreaterThan(far);
    expect(spatialMix({ x: 0, y: 0 }, { x: 600, y: 0 }, 500).gain).toBe(0);
  });
  it("панорама зависит от стороны источника и ограничена [-1, 1]", () => {
    const right = spatialMix({ x: 0, y: 0 }, { x: 300, y: 0 }, 900).pan;
    const left = spatialMix({ x: 0, y: 0 }, { x: -300, y: 0 }, 900).pan;
    expect(right).toBeGreaterThan(0);
    expect(left).toBeLessThan(0);
    expect(Math.abs(spatialMix({ x: 0, y: 0 }, { x: 5000, y: -5000 }, 99999).pan)).toBeLessThanOrEqual(1);
  });
  it("река слышна с ближайшей точки берега, а не из центра", () => {
    const r = NAV[0];
    const bank = nearestBank({ x: r.x0 - 100, y: (r.y0 + r.y1) / 2 });
    expect(bank.x).toBe(r.x0);
  });
});
