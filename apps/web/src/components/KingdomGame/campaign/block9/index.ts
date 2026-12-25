/**
 * Блок 9 кампании (глава 17 «Гробница Золотого Руна», внутренние главы 101-110): лениво грузится, когда сервер открыл блок. Зеркало `kingdom.block9.ts`.
 */
import type { ChapterDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

const zp = (...points: number[]) => ({ kind: "zp" as const, zone: 10, points });

export const BLOCK9_CHAPTERS: readonly ChapterDef[] = [
  { id: 101, rubies: 850, goals: [zp(0), zp(1), zp(2)] },
  { id: 102, rubies: 860, goals: [zp(4, 3), zp(5)] },
  { id: 103, rubies: 870, goals: [zp(7, 8, 6)] },
  { id: 104, rubies: 880, goals: [zp(9), zp(10), zp(11)] },
  { id: 105, rubies: 890, goals: [zp(13, 12), zp(14)] },
  { id: 106, rubies: 900, goals: [zp(15), zp(16), zp(17)] },
  { id: 107, rubies: 910, goals: [zp(18, 19, 20)] },
  { id: 108, rubies: 920, goals: [zp(23, 21, 22)] },
  { id: 109, rubies: 930, goals: [zp(24), zp(25), zp(26)] },
  { id: 110, rubies: 1300, goals: [zp(27), zp(28), zp(29)] },
];

const at = (chapter: number, x: number, y: number): ChapterPlace => ({ chapter, at: [x, y], cam: { focus: [x, y], zoom: 0.6 } });

export const BLOCK9_PLACES: readonly ChapterPlace[] = [
  at(101, 1330, 4650),
  at(102, 1310, 4620),
  at(103, 1290, 4590),
  at(104, 1270, 4560),
  at(105, 1250, 4530),
  at(106, 1230, 4500),
  at(107, 1210, 4470),
  at(108, 1190, 4440),
  at(109, 1170, 4410),
  at(110, 1150, 4380),
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK9_PLACES);
  return { chapters: BLOCK9_CHAPTERS, nodes: BLOCK9_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
