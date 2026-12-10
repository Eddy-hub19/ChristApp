import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOODLE_SKIN_KEYS, DOODLE_SKIN_PRICE, PAID_DOODLE_SKINS, parseDoodleSkin, specFor, usableSkin } from "./doodleSheep";

describe("скины овечки в Дудле", () => {
  it("обычная плюс три платных по 20 рубинов, ключи совпадают с сервером", () => {
    expect(DOODLE_SKIN_KEYS).toEqual(["default", ...PAID_DOODLE_SKINS]);
    expect(PAID_DOODLE_SKINS).toHaveLength(3);
    expect(DOODLE_SKIN_PRICE).toBe(20);
    const server = readFileSync(join(__dirname, "../../../../backend/src/flock/doodle-skins.ts"), "utf8");
    for (const key of PAID_DOODLE_SKINS) expect(server).toContain(`'${key}'`);
    expect(server).toContain("DOODLE_SKIN_PRICE = 20");
  });

  it("мордочка обычной овечки светлая, а не почти чёрная", () => {
    const hex = specFor("default").face.replace("#", "");
    const lum = (parseInt(hex.slice(0, 2), 16) * 299 + parseInt(hex.slice(2, 4), 16) * 587 + parseInt(hex.slice(4, 6), 16) * 114) / 1000;
    expect(lum).toBeGreaterThan(150);
  });

  it("неизвестный или некупленный скин сводится к обычному", () => {
    expect(parseDoodleSkin("royal")).toBe("royal");
    expect(parseDoodleSkin("hack")).toBe("default");
    expect(parseDoodleSkin(null)).toBe("default");
    expect(usableSkin("royal", [])).toBe("default");
    expect(usableSkin("royal", ["royal"])).toBe("royal");
    expect(usableSkin("default", [])).toBe("default");
  });
});
