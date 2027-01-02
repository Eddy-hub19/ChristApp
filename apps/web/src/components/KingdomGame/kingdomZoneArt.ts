/**
 * Реестр оформления сюжетных зон (блоки 3+): зона -> пол, кусочки, свет, тьма. Новая зона = новый модуль и одна запись здесь.
 */
import type { InteriorDef } from "./kingdomMap";
import type { Piece } from "./kingdomFort";
import type { MineLight } from "./kingdomMine";
import type { KingdomWorld } from "./kingdomWorld";
import { ISLE_GROUND, drawIsleFloor, isleDark, isleLights, islePieces } from "./kingdomCastaway";
import { swampArt } from "./kingdomSwamp";
import { wardenArt } from "./kingdomWarden";
import { sunkenArt } from "./kingdomSunken";
import { desertArt } from "./kingdomDesert";
import { tombArt } from "./kingdomTomb";
import { frostArt } from "./kingdomFrost";
import { forgeArt } from "./kingdomForge";
import { skyArt } from "./kingdomSky";
import { spiritArt } from "./kingdomSpirit";
import { clockArt } from "./kingdomClock";
import { starsArt } from "./kingdomStars";
import { fortressArt } from "./kingdomFortress";
import { dawnArt } from "./kingdomDawn";
import { EARTH as WARREN_EARTH, drawWarrenFloor, warrenDark, warrenLights, warrenPieces } from "./kingdomWarren";

export interface ZoneArt {
  floor: (c: CanvasRenderingContext2D, P: (x: number, y: number) => { X: number; Y: number }, z: number, world: KingdomWorld, def: InteriorDef, now: number, W: number, H: number) => void;
  pieces: (world: KingdomWorld, def: InteriorDef) => Piece[];
  lights: (world: KingdomWorld, def: InteriorDef) => MineLight[];
  dark: (world: KingdomWorld, def: InteriorDef) => number;
  /** Цвет земли участка: им карта мира рисует остров этой зоны. */
  ground?: (section: number) => string;
  /** Поверх сцены и темноты (туман): `scr` переводит точку мира в экранную. */
  over?: (c: CanvasRenderingContext2D, W: number, H: number, world: KingdomWorld, def: InteriorDef, now: number, scr: (x: number, y: number) => { X: number; Y: number }, z: number) => void;
}

export const ZONE_ART: Record<number, ZoneArt> = {
  4: { floor: drawIsleFloor, pieces: islePieces, lights: isleLights, dark: isleDark, ground: (s) => ISLE_GROUND[s] },
  5: { floor: drawWarrenFloor, pieces: warrenPieces, lights: warrenLights, dark: warrenDark, ground: (s) => WARREN_EARTH[s] },
  6: swampArt,
  7: wardenArt,
  8: sunkenArt,
  9: desertArt,
  10: tombArt,
  11: frostArt,
  12: forgeArt,
  13: skyArt,
  14: spiritArt,
  15: clockArt,
  16: starsArt,
  17: fortressArt,
  18: dawnArt,
};
