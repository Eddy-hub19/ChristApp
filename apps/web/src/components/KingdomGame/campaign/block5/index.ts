/**
 * Блок 5 кампании (глава 13 «Проклятые болота», внутренние главы 61-70): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block5.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 6, points });

export const BLOCK5_CHAPTERS: readonly ChapterDef[] = [
  { id: 61, rubies: 470, goals: [zp(0), zp(1), zp(2)] },
  { id: 62, rubies: 480, goals: [zp(3), zp(4), zp(5)] },
  { id: 63, rubies: 490, goals: [zp(6), zp(7), zp(8)] },
  { id: 64, rubies: 500, goals: [zp(10, 9, 11)] },
  { id: 65, rubies: 510, goals: [zp(13, 12, 14)] },
  { id: 66, rubies: 520, goals: [zp(15), zp(16), zp(17)] },
  { id: 67, rubies: 530, goals: [zp(18), zp(19), zp(20)] },
  { id: 68, rubies: 540, goals: [zp(21, 22, 23)] },
  { id: 69, rubies: 550, goals: [zp(24), zp(25), zp(26)] },
  { id: 70, rubies: 700, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK5_PLACES: readonly ChapterPlace[] = [
  at(61, 900, 4100),
  at(62, 840, 4190),
  at(63, 780, 4280),
  at(64, 720, 4370),
  at(65, 660, 4460),
  at(66, 600, 4550),
  at(67, 540, 4640),
  at(68, 480, 4730),
  at(69, 420, 4820),
  at(70, 360, 4910),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK5_PLACES);
  return { chapters: BLOCK5_CHAPTERS, nodes: BLOCK5_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
