import { describe, expect, it } from "vitest";
import { lightningStrength, rainStrength, skyCover } from "./kingdomWeather";

describe("Weather fade", () => {
  it("interpolates cloud, rain and storm in both directions", () => {
    expect(skyCover([0, 0, 0, 1], 0)).toBe(0);
    expect(skyCover([1, 0, 0, 90_000], 3250)).toBeGreaterThan(0);
    expect(rainStrength([2, 1, 0, 90_000], 0)).toBe(0);
    expect(rainStrength([2, 1, 0, 90_000], 3250)).toBeCloseTo(0.32);
    expect(rainStrength([2, 1, 0, 90_000], 6500)).toBeCloseTo(0.64);
    expect(rainStrength([3, 2, 0, 90_000], 6500)).toBe(1);
    expect(rainStrength([0, 3, 0, 90_000], 3250)).toBe(0.5);
    expect(rainStrength([0, 3, 0, 90_000], 6500)).toBe(0);
  });

  it("eases lightning in and out as a single pulse", () => {
    expect(lightningStrength(-100)).toBe(0);
    expect(lightningStrength(0)).toBe(0);
    expect(lightningStrength(55)).toBeCloseTo(0.5);
    expect(lightningStrength(110)).toBe(1);
    expect(lightningStrength(410)).toBeCloseTo(0.5);
    expect(lightningStrength(710)).toBe(0);
  });
});
