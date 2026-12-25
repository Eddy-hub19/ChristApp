/**
 * Блок 13 кампании (глава 21 «Лес духов», внутренние главы 141-150): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block13.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 14, points });

export const BLOCK13_CHAPTERS: readonly ChapterDef[] = [
  { id: 141, rubies: 1050, goals: [zp(0), zp(1), zp(2)] },
  { id: 142, rubies: 1060, goals: [zp(3, 4), zp(5)] },
  { id: 143, rubies: 1070, goals: [zp(7, 6, 8)] },
  { id: 144, rubies: 1080, goals: [zp(9), zp(10), zp(11)] },
  { id: 145, rubies: 1090, goals: [zp(13, 12), zp(14)] },
  { id: 146, rubies: 1100, goals: [zp(15), zp(16), zp(17)] },
  { id: 147, rubies: 1110, goals: [zp(18, 19, 20)] },
  { id: 148, rubies: 1120, goals: [zp(21, 22, 23)] },
  { id: 149, rubies: 1130, goals: [zp(24), zp(25), zp(26)] },
  { id: 150, rubies: 1700, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK13_PLACES: readonly ChapterPlace[] = [
  at(141, 2100, 4200),
  at(142, 2075, 4170),
  at(143, 2050, 4140),
  at(144, 2025, 4110),
  at(145, 2000, 4080),
  at(146, 1975, 4050),
  at(147, 1950, 4020),
  at(148, 1925, 3990),
  at(149, 1900, 3960),
  at(150, 1875, 3930),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK13_PLACES);
  return { chapters: BLOCK13_CHAPTERS, nodes: BLOCK13_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
