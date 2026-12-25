/**
 * Блок 16 кампании (глава 24 «Крепость Тёмного Короля», внутренние главы 171-180): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block16.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 17, points });

export const BLOCK16_CHAPTERS: readonly ChapterDef[] = [
  { id: 171, rubies: 1300, goals: [zp(0), zp(1), zp(2)] },
  { id: 172, rubies: 1310, goals: [zp(3, 4), zp(5)] },
  { id: 173, rubies: 1320, goals: [zp(7, 8, 6)] },
  { id: 174, rubies: 1330, goals: [zp(9), zp(10), zp(11)] },
  { id: 175, rubies: 1340, goals: [zp(13, 12), zp(14)] },
  { id: 176, rubies: 1350, goals: [zp(15), zp(16), zp(17)] },
  { id: 177, rubies: 1360, goals: [zp(18, 19, 20)] },
  { id: 178, rubies: 1370, goals: [zp(21, 22, 23)] },
  { id: 179, rubies: 1380, goals: [zp(24), zp(25), zp(26)] },
  { id: 180, rubies: 2000, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK16_PLACES: readonly ChapterPlace[] = [
  at(171, 2700, 3900),
  at(172, 2715, 3870),
  at(173, 2730, 3840),
  at(174, 2745, 3810),
  at(175, 2760, 3780),
  at(176, 2775, 3750),
  at(177, 2790, 3720),
  at(178, 2805, 3690),
  at(179, 2820, 3660),
  at(180, 2835, 3630),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK16_PLACES);
  return { chapters: BLOCK16_CHAPTERS, nodes: BLOCK16_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
