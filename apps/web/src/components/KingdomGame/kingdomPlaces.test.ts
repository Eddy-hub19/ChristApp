import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import { TERRITORIES } from "./kingdomMap";
import { PLACE_NAMES, placeAt } from "./kingdomPlaces";

describe("названия территорий", () => {
  it("у каждой территории есть имя на трёх языках", () => {
    expect(PLACE_NAMES).toHaveLength(TERRITORIES.length);
    for (const n of PLACE_NAMES) expect(n.ru && n.ua && n.en).toBeTruthy();
  });

  it("имена на карте те же, что в остальной игре", () => {
    for (const [lang, m] of Object.entries({ ru, ua, en })) {
      const names: Record<string, string> = { 0: m.kingdom.tester.home, ...m.kingdom.territories };
      for (const t of TERRITORIES) expect(PLACE_NAMES[t.id][lang as "ru" | "ua" | "en"]).toBe(names[t.id]);
    }
  });

  it("на острове определяется он сам, на мосту и в воде - ничего", () => {
    expect(placeAt(800, 800)).toBe(0);
    expect(placeAt(2000, 1280)).toBe(3);
    expect(placeAt(1680, 540)).toBeNull();
    expect(placeAt(-5000, -5000)).toBeNull();
  });
});
