/**
 * Блок 4 кампании (глава 12 «Королевство кроликов», внутренние главы 51-60): лениво грузится, когда сервер открыл блок.
 * Зеркало `kingdom.block4.ts`. Нора Варрен - интерьерная зона 5; на карте кампании главы продолжают морскую цепочку на восток.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 5, points });

export const BLOCK4_CHAPTERS: readonly ChapterDef[] = [
  { id: 51, rubies: 380, goals: [zp(0), zp(1), zp(2)] },
  { id: 52, rubies: 390, goals: [zp(3), zp(4), zp(5)] },
  { id: 53, rubies: 400, goals: [zp(6), zp(7), zp(8)] },
  { id: 54, rubies: 410, goals: [zp(9, 10), zp(11)] },
  { id: 55, rubies: 420, goals: [zp(12, 13, 14)] },
  { id: 56, rubies: 430, goals: [zp(16, 15, 17)] },
  { id: 57, rubies: 440, goals: [zp(18), zp(19), zp(20)] },
  { id: 58, rubies: 450, goals: [zp(21, 22), zp(23)] },
  { id: 59, rubies: 460, goals: [zp(24), zp(25), zp(26)] },
  { id: 60, rubies: 600, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK4_PLACES: readonly ChapterPlace[] = [
  at(51, -640, 4300),
  at(52, -480, 4380),
  at(53, -300, 4440),
  at(54, -120, 4480),
  at(55, 60, 4500),
  at(56, 240, 4480),
  at(57, 420, 4440),
  at(58, 580, 4380),
  at(59, 720, 4300),
  at(60, 840, 4200),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK4_PLACES);
  return { chapters: BLOCK4_CHAPTERS, nodes: BLOCK4_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
