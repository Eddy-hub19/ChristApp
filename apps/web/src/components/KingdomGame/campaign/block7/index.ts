/**
 * Блок 7 кампании (глава 15 «Затонувший город», внутренние главы 81-90): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block7.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 8, points });

export const BLOCK7_CHAPTERS: readonly ChapterDef[] = [
  { id: 81, rubies: 660, goals: [zp(0), zp(1), zp(2)] },
  { id: 82, rubies: 670, goals: [zp(3), zp(4), zp(5)] },
  { id: 83, rubies: 680, goals: [zp(7, 6, 8)] },
  { id: 84, rubies: 690, goals: [zp(9), zp(10), zp(11)] },
  { id: 85, rubies: 700, goals: [zp(12), zp(13), zp(14)] },
  { id: 86, rubies: 710, goals: [zp(16, 15, 17)] },
  { id: 87, rubies: 720, goals: [zp(18), zp(19), zp(20)] },
  { id: 88, rubies: 730, goals: [zp(22, 21, 23)] },
  { id: 89, rubies: 740, goals: [zp(24), zp(25), zp(26)] },
  { id: 90, rubies: 1000, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK7_PLACES: readonly ChapterPlace[] = [
  at(81, 30, 4560),
  at(82, 100, 4530),
  at(83, 170, 4500),
  at(84, 240, 4470),
  at(85, 310, 4440),
  at(86, 380, 4410),
  at(87, 450, 4380),
  at(88, 520, 4350),
  at(89, 590, 4320),
  at(90, 660, 4290),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK7_PLACES);
  return { chapters: BLOCK7_CHAPTERS, nodes: BLOCK7_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
