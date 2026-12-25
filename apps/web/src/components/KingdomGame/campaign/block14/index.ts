/**
 * Блок 14 кампании (глава 22 «Город часовщиков», внутренние главы 151-160): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block14.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 15, points });

export const BLOCK14_CHAPTERS: readonly ChapterDef[] = [
  { id: 151, rubies: 1100, goals: [zp(0), zp(1), zp(2)] },
  { id: 152, rubies: 1110, goals: [zp(3, 4), zp(5)] },
  { id: 153, rubies: 1120, goals: [zp(6, 7, 8)] },
  { id: 154, rubies: 1130, goals: [zp(9), zp(10), zp(11)] },
  { id: 155, rubies: 1140, goals: [zp(12, 13), zp(14)] },
  { id: 156, rubies: 1150, goals: [zp(15), zp(16), zp(17)] },
  { id: 157, rubies: 1160, goals: [zp(18, 19, 20)] },
  { id: 158, rubies: 1170, goals: [zp(21, 22, 23)] },
  { id: 159, rubies: 1180, goals: [zp(24), zp(25), zp(26)] },
  { id: 160, rubies: 1800, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK14_PLACES: readonly ChapterPlace[] = [
  at(151, 2300, 4100),
  at(152, 2320, 4065),
  at(153, 2340, 4030),
  at(154, 2360, 3995),
  at(155, 2380, 3960),
  at(156, 2400, 3925),
  at(157, 2420, 3890),
  at(158, 2440, 3855),
  at(159, 2460, 3820),
  at(160, 2480, 3785),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK14_PLACES);
  return { chapters: BLOCK14_CHAPTERS, nodes: BLOCK14_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
