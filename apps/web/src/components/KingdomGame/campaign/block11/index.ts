/**
 * Блок 11 кампании (глава 19 «Вулканическая кузница», внутренние главы 121-130): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block11.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 12, points });

export const BLOCK11_CHAPTERS: readonly ChapterDef[] = [
  { id: 121, rubies: 950, goals: [zp(0), zp(1), zp(2)] },
  { id: 122, rubies: 960, goals: [zp(3, 4), zp(5)] },
  { id: 123, rubies: 970, goals: [zp(6, 7, 8)] },
  { id: 124, rubies: 980, goals: [zp(9), zp(10), zp(11)] },
  { id: 125, rubies: 990, goals: [zp(12, 13), zp(14)] },
  { id: 126, rubies: 1000, goals: [zp(15), zp(16), zp(17)] },
  { id: 127, rubies: 1010, goals: [zp(18, 19, 20)] },
  { id: 128, rubies: 1020, goals: [zp(21, 22, 23)] },
  { id: 129, rubies: 1030, goals: [zp(24), zp(25), zp(26)] },
  { id: 130, rubies: 1500, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK11_PLACES: readonly ChapterPlace[] = [
  at(121, 1700, 4400),
  at(122, 1670, 4375),
  at(123, 1640, 4350),
  at(124, 1610, 4325),
  at(125, 1580, 4300),
  at(126, 1550, 4275),
  at(127, 1520, 4250),
  at(128, 1490, 4225),
  at(129, 1460, 4200),
  at(130, 1430, 4175),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK11_PLACES);
  return { chapters: BLOCK11_CHAPTERS, nodes: BLOCK11_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
