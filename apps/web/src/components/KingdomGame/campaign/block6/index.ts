/**
 * Блок 6 кампании (глава 14 «Хранитель болот», внутренние главы 71-80): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block6.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 7, points });

export const BLOCK6_CHAPTERS: readonly ChapterDef[] = [
  { id: 71, rubies: 560, goals: [zp(0), zp(1), zp(2)] },
  { id: 72, rubies: 570, goals: [zp(3), zp(4), zp(5)] },
  { id: 73, rubies: 580, goals: [zp(7, 6, 8)] },
  { id: 74, rubies: 590, goals: [zp(10, 9, 11)] },
  { id: 75, rubies: 600, goals: [zp(12), zp(13), zp(14)] },
  { id: 76, rubies: 610, goals: [zp(16, 17, 15)] },
  { id: 77, rubies: 620, goals: [zp(20, 18, 19)] },
  { id: 78, rubies: 630, goals: [zp(21), zp(22), zp(23)] },
  { id: 79, rubies: 640, goals: [zp(24), zp(25), zp(26)] },
  { id: 80, rubies: 900, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK6_PLACES: readonly ChapterPlace[] = [
  at(71, 840, 4500),
  at(72, 770, 4540),
  at(73, 700, 4580),
  at(74, 630, 4620),
  at(75, 560, 4660),
  at(76, 490, 4700),
  at(77, 420, 4740),
  at(78, 350, 4780),
  at(79, 280, 4820),
  at(80, 210, 4860),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK6_PLACES);
  return { chapters: BLOCK6_CHAPTERS, nodes: BLOCK6_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
