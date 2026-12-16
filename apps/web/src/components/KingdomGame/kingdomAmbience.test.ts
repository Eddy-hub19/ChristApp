import { describe, expect, it } from "vitest";
import { CART_FULL_SPEED, cartSound, nearestBank, spatialMix } from "./kingdomAmbience";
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
  it("тележка: тихо и приглушённо, быстрее - чуть громче, выше и чаще", () => {
    const slow = cartSound(CART_FULL_SPEED * 0.2);
    const fast = cartSound(CART_FULL_SPEED * 2);
    expect(fast.volume).toBeGreaterThan(slow.volume);
    expect(fast.rate).toBeGreaterThan(slow.rate);
    expect(fast.gap[1]).toBeLessThan(slow.gap[1]);
    expect(fast.lowpass).toBeGreaterThan(slow.lowpass);
    // мягче прежнего: прежняя громкость 0.45, верхи срезаны ниже 2.5 кГц, тон не выше оригинала
    expect(fast.volume).toBeLessThan(0.3);
    expect(fast.lowpass).toBeLessThanOrEqual(2000);
    expect(fast.rate).toBeLessThan(1);
  });
});
