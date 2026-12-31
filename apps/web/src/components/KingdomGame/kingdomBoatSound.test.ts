import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOAT_FULL_SPEED, boatSound } from "./kingdomAmbience";

describe("звук лодки", () => {
  it("в покое только плеск и редкий скрип, на ходу растёт волна", () => {
    const still = boatSound(0);
    const half = boatSound(BOAT_FULL_SPEED / 2);
    const full = boatSound(BOAT_FULL_SPEED * 3);
    expect(still.move).toBe(0);
    expect(half.move).toBeGreaterThan(0);
    expect(full.move).toBeGreaterThan(half.move);
    expect(full.rest).toBeLessThan(still.rest);
    expect(full.creakGap[0]).toBeLessThan(still.creakGap[0]);
  });

  it("все записи лежат в проекте", () => {
    for (const name of ["boat-rest", "boat-move", "boat-creak1", "boat-creak2", "boat-creak3"]) {
      expect(existsSync(join(process.cwd(), "public/kingdom/audio/effects", `${name}.mp3`))).toBe(true);
    }
  });
});
