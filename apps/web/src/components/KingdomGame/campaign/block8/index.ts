/**
 * Блок 8 кампании (глава 16 «Пустыня миражей», внутренние главы 91-100): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block8.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 9, points });

export const BLOCK8_CHAPTERS: readonly ChapterDef[] = [
  { id: 91, rubies: 750, goals: [zp(0), zp(1), zp(2)] },
  { id: 92, rubies: 760, goals: [zp(3), zp(4), zp(5)] },
  { id: 93, rubies: 770, goals: [zp(8, 6, 7)] },
  { id: 94, rubies: 780, goals: [zp(9), zp(10), zp(11)] },
  { id: 95, rubies: 790, goals: [zp(12), zp(13), zp(14)] },
  { id: 96, rubies: 800, goals: [zp(15, 16, 17)] },
  { id: 97, rubies: 810, goals: [zp(18), zp(19), zp(20)] },
  { id: 98, rubies: 820, goals: [zp(21), zp(22), zp(23)] },
  { id: 99, rubies: 830, goals: [zp(25, 26, 24)] },
  { id: 100, rubies: 1100, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK8_PLACES: readonly ChapterPlace[] = [
  at(91, 730, 4290),
  at(92, 790, 4330),
  at(93, 850, 4370),
  at(94, 910, 4410),
  at(95, 970, 4450),
  at(96, 1030, 4490),
  at(97, 1090, 4530),
  at(98, 1150, 4570),
  at(99, 1210, 4610),
  at(100, 1270, 4650),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK8_PLACES);
  return { chapters: BLOCK8_CHAPTERS, nodes: BLOCK8_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
