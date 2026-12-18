import type { BuildingDef, BuildingFx } from "./kingdomBuild";
import { drawTownhall } from "./kingdomBuildingsCivHall";
import { drawSmelter } from "./kingdomBuildingsCivSmelter";
import { drawApothecary } from "./kingdomBuildingsCivApoth";
import type { Sprite } from "./kingdomSprites";

/** Гражданские здания в новом стиле: ратуша, плавильня, аптека. Эффекты пишутся во время рисования и отдаются через fx(). */
const fxs = new Map<string, BuildingFx>();
const wrap = (key: string, fn: () => { sprite: Sprite; fx: BuildingFx }): BuildingDef => ({
  max: 1,
  draw: () => {
    const r = fn();
    fxs.set(key, r.fx);
    return r.sprite;
  },
  fx: () => fxs.get(key) ?? {},
});

export const CIV_DEFS: Record<string, BuildingDef> = {
  townhall: wrap("townhall", drawTownhall),
  smelter: wrap("smelter", drawSmelter),
  apothecary: wrap("apothecary", drawApothecary),
};
