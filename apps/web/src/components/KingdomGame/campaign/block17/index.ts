/**
 * Блок 17 кампании (глава 25 «Рассвет», внутренние главы 181-190): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block17.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 18, points });

export const BLOCK17_CHAPTERS: readonly ChapterDef[] = [
  { id: 181, rubies: 1400, goals: [zp(0), zp(1), zp(2)] },
  { id: 182, rubies: 1410, goals: [zp(3, 4), zp(5)] },
  { id: 183, rubies: 1420, goals: [zp(6, 8, 7)] },
  { id: 184, rubies: 1430, goals: [zp(9), zp(10), zp(11)] },
  { id: 185, rubies: 1440, goals: [zp(12, 13), zp(14)] },
  { id: 186, rubies: 1450, goals: [zp(15), zp(16), zp(17)] },
  { id: 187, rubies: 1460, goals: [zp(18, 19, 20)] },
  { id: 188, rubies: 1470, goals: [zp(21, 22, 23)] },
  { id: 189, rubies: 1480, goals: [zp(24), zp(25), zp(26)] },
  { id: 190, rubies: 5000, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK17_PLACES: readonly ChapterPlace[] = [
  at(181, 2900, 3800),
  at(182, 2885, 3770),
  at(183, 2870, 3740),
  at(184, 2855, 3710),
  at(185, 2840, 3680),
  at(186, 2825, 3650),
  at(187, 2810, 3620),
  at(188, 2795, 3590),
  at(189, 2780, 3560),
  at(190, 2765, 3530),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK17_PLACES);
  return { chapters: BLOCK17_CHAPTERS, nodes: BLOCK17_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
