/**
 * Блок 12 кампании (глава 20 «Небесный архипелаг», внутренние главы 131-140): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block12.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 13, points });

export const BLOCK12_CHAPTERS: readonly ChapterDef[] = [
  { id: 131, rubies: 1000, goals: [zp(0), zp(1), zp(2)] },
  { id: 132, rubies: 1010, goals: [zp(3, 4), zp(5)] },
  { id: 133, rubies: 1020, goals: [zp(8, 6, 7)] },
  { id: 134, rubies: 1030, goals: [zp(9), zp(10), zp(11)] },
  { id: 135, rubies: 1040, goals: [zp(12, 13), zp(14)] },
  { id: 136, rubies: 1050, goals: [zp(15), zp(16), zp(17)] },
  { id: 137, rubies: 1060, goals: [zp(18, 19, 20)] },
  { id: 138, rubies: 1070, goals: [zp(21, 22, 23)] },
  { id: 139, rubies: 1080, goals: [zp(24), zp(25), zp(26)] },
  { id: 140, rubies: 1600, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK12_PLACES: readonly ChapterPlace[] = [
  at(131, 1900, 4300),
  at(132, 1920, 4260),
  at(133, 1940, 4220),
  at(134, 1960, 4180),
  at(135, 1980, 4140),
  at(136, 2000, 4100),
  at(137, 2020, 4060),
  at(138, 2040, 4020),
  at(139, 2060, 3980),
  at(140, 2080, 3940),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK12_PLACES);
  return { chapters: BLOCK12_CHAPTERS, nodes: BLOCK12_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
