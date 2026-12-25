/**
 * Блок 10 кампании (глава 18 «Ледяные горы», внутренние главы 111-120): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block10.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 11, points });

export const BLOCK10_CHAPTERS: readonly ChapterDef[] = [
  { id: 111, rubies: 900, goals: [zp(0), zp(1), zp(2)] },
  { id: 112, rubies: 910, goals: [zp(4, 3), zp(5)] },
  { id: 113, rubies: 920, goals: [zp(6, 7, 8)] },
  { id: 114, rubies: 930, goals: [zp(9), zp(10), zp(11)] },
  { id: 115, rubies: 940, goals: [zp(12, 13), zp(14)] },
  { id: 116, rubies: 950, goals: [zp(15), zp(16), zp(17)] },
  { id: 117, rubies: 960, goals: [zp(18, 19, 20)] },
  { id: 118, rubies: 970, goals: [zp(21, 22, 23)] },
  { id: 119, rubies: 980, goals: [zp(24), zp(25), zp(26)] },
  { id: 120, rubies: 1400, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK10_PLACES: readonly ChapterPlace[] = [
  at(111, 1500, 4500),
  at(112, 1525, 4465),
  at(113, 1550, 4430),
  at(114, 1575, 4395),
  at(115, 1600, 4360),
  at(116, 1625, 4325),
  at(117, 1650, 4290),
  at(118, 1675, 4255),
  at(119, 1700, 4220),
  at(120, 1725, 4185),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK10_PLACES);
  return { chapters: BLOCK10_CHAPTERS, nodes: BLOCK10_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
