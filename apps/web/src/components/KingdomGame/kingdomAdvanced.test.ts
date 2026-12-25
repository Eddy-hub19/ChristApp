import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
import { OCEAN_SKIN_IDS } from "./kingdomCostumes";
import * as web from "./kingdomMap";

describe("пакет после 30-й главы: клиент совпадает с сервером", () => {
  it("склад, сумка, сундуки, лодки и колокольчик", () => {
    expect(web.ADVANCED_CHAPTER).toBe(srv.ADVANCED_CHAPTER);
    expect(web.STORAGE_CAP).toEqual(srv.STORAGE_CAP);
    expect(web.siteMaxLevel("storage", 30)).toBe(srv.siteMaxLevel("storage", 30));
    expect(web.siteMaxLevel("storage", 31)).toBe(srv.siteMaxLevel("storage", 31));
    expect(web.BAG_MAX_LEVEL).toBe(srv.TOOLS.bagMaxLevel);
    expect(web.BAG_BONUS).toEqual(srv.TOOLS.bagBonus);
    expect(web.CHEST.levels).toEqual(srv.CHEST.levels);
    expect(web.CHEST.flyLevel).toBe(srv.CHEST.flyLevel);
    expect(web.BOAT.levels).toEqual(srv.BOAT.levels);
    expect(web.NECKBELL.cost).toEqual(srv.NECKBELL.cost);
  });

  it("скины «Легенды океана»: те же ID и названия на трёх языках", () => {
    // магазин тянет Prisma, поэтому читаем его список как текст
    const shop = readFileSync(new URL("../../../../backend/src/kingdom/kingdom.shop.ts", import.meta.url), "utf8");
    const list = shop.slice(shop.indexOf("OCEAN_SKINS"), shop.indexOf("isOceanSkin"));
    const ids = [...list.matchAll(/id: (\d+)/g)].map((m) => Number(m[1]));
    expect([...OCEAN_SKIN_IDS]).toEqual(ids);
    for (const m of [ru, ua, en]) {
      const names = m.kingdom.shop.skinName as Record<string, string>;
      for (const id of ids) expect(names[String(id)]).toBeTruthy();
    }
  });
});
