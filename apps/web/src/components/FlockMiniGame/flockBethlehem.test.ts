import { describe, expect, it } from "vitest";
import { groundOf } from "./flockGround";
import { fenceStyleOf } from "./flockFence";
import { BETHLEHEM_MAP_ID, mapTheme, MAP_PALETTES } from "./flockMaps";
import { SHEPHERD_SKIN, skinOf } from "./flockSkins";
import { BETHLEHEM_CAVE_R, BETHLEHEM_LANES } from "./flockBethlehem";

describe("Снежный Вифлеем", () => {
  it("карта 14 имеет палитру, землю и ограду", () => {
    expect(BETHLEHEM_MAP_ID).toBe(14);
    expect(MAP_PALETTES[14]).toBeDefined();
    expect(groundOf(14)).toBe("bethlehem");
    expect(fenceStyleOf(14)).toBe("snow");
  });

  it("палитра не зависит от темы приложения", () => {
    const base = { dark: true, bg: "#000", bgOut: "#000", grid: "#000", tuft: "#000" } as Parameters<typeof mapTheme>[0];
    expect(mapTheme(base, 14).bg).toBe(mapTheme({ ...base, dark: false }, 14).bg);
  });

  it("пастух - отдельный скин вне лобби", () => {
    expect(SHEPHERD_SKIN).toBe(82);
    expect(skinOf(SHEPHERD_SKIN).deco).toBe("shepherd");
  });

  it("улицы симметричны, пещера по центру", () => {
    expect(BETHLEHEM_LANES).toEqual([0.25, 0.5, 0.75]);
    expect(BETHLEHEM_CAVE_R).toBeGreaterThan(0);
  });
});
