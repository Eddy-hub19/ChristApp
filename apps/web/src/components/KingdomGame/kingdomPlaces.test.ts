import { describe, expect, it } from "vitest";
import { TERRITORIES } from "./kingdomMap";
import { PLACE_NAMES, placeAt } from "./kingdomPlaces";

describe("названия территорий", () => {
  it("у каждой территории есть имя на трёх языках", () => {
    expect(PLACE_NAMES).toHaveLength(TERRITORIES.length);
    for (const n of PLACE_NAMES) expect(n.ru && n.ua && n.en).toBeTruthy();
  });

  it("на острове определяется он сам, на мосту и в воде - ничего", () => {
    expect(placeAt(800, 800)).toBe(0);
    expect(placeAt(2000, 1280)).toBe(3);
    expect(placeAt(1680, 540)).toBeNull();
    expect(placeAt(-5000, -5000)).toBeNull();
  });
});
