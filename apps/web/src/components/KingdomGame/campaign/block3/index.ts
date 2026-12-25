/**
 * Блок 3 кампании (глава 11 «Кораблекрушение», внутренние главы 41-50): лениво грузится, когда сервер открыл блок.
 * Зеркало `kingdom.block3.ts`. Остров потерпевших - интерьерная зона 4; на карте кампании главы идут цепочкой по морю за воротами горизонта.
 */
import { ISLE, type ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const Z = 4;
const zp = (...points: number[]) => ({ kind: "zp" as const, zone: Z, points });

export const BLOCK3_CHAPTERS: readonly ChapterDef[] = [
  { id: 41, rubies: 290, goals: [{ kind: "ms", id: ISLE.storm }, zp(0, 1), zp(2)] },
  { id: 42, rubies: 300, goals: [zp(3), zp(4), zp(5)] },
  { id: 43, rubies: 310, goals: [zp(6), zp(7, 8)] },
  { id: 44, rubies: 320, goals: [zp(9, 10), zp(11)] },
  { id: 45, rubies: 330, goals: [zp(12, 13), zp(14)] },
  { id: 46, rubies: 340, goals: [zp(15), zp(16), zp(17)] },
  { id: 47, rubies: 350, goals: [zp(18), zp(19), zp(20)] },
  { id: 48, rubies: 360, goals: [zp(21, 22, 23, 24)] },
  { id: 49, rubies: 370, goals: [zp(25), zp(26), zp(27)] },
  { id: 50, rubies: 500, goals: [zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

/** Цепочка точек по морю за воротами горизонта. */
export const BLOCK3_PLACES: readonly ChapterPlace[] = [
  at(41, -760, 3080),
  at(42, -900, 3200),
  at(43, -1000, 3340),
  at(44, -1100, 3480),
  at(45, -1180, 3620),
  at(46, -1260, 3760),
  at(47, -1180, 3900),
  at(48, -1080, 4020),
  at(49, -960, 4120),
  at(50, -820, 4200),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK3_PLACES);
  return { chapters: BLOCK3_CHAPTERS, nodes: BLOCK3_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
