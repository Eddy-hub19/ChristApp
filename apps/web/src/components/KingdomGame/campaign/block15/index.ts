/**
 * Блок 15 кампании (глава 23 «Звёздная обсерватория», внутренние главы 161-170): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block15.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 16, points });

export const BLOCK15_CHAPTERS: readonly ChapterDef[] = [
  { id: 161, rubies: 1200, goals: [zp(0), zp(1), zp(2)] },
  { id: 162, rubies: 1210, goals: [zp(3, 4), zp(5)] },
  { id: 163, rubies: 1220, goals: [zp(8, 6, 7)] },
  { id: 164, rubies: 1230, goals: [zp(9), zp(10), zp(11)] },
  { id: 165, rubies: 1240, goals: [zp(12, 13), zp(14)] },
  { id: 166, rubies: 1250, goals: [zp(15), zp(16), zp(17)] },
  { id: 167, rubies: 1260, goals: [zp(18, 19, 20)] },
  { id: 168, rubies: 1270, goals: [zp(21, 22, 23)] },
  { id: 169, rubies: 1280, goals: [zp(24), zp(25), zp(26)] },
  { id: 170, rubies: 1900, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK15_PLACES: readonly ChapterPlace[] = [
  at(161, 2500, 4000),
  at(162, 2480, 3970),
  at(163, 2460, 3940),
  at(164, 2440, 3910),
  at(165, 2420, 3880),
  at(166, 2400, 3850),
  at(167, 2380, 3820),
  at(168, 2360, 3790),
  at(169, 2340, 3760),
  at(170, 2320, 3730),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK15_PLACES);
  return { chapters: BLOCK15_CHAPTERS, nodes: BLOCK15_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
