/**
 * Блок 2 кампании (глава 10 «За горизонтом», внутренние главы 31-40): ресурсы, которые грузятся лениво,
 * только когда сервер открыл блок. Зеркало `kingdom.block2.ts`; паритет проверяет block2.test.ts.
 */
import { SHIPWRIGHTS_NEED, SHIPWRIGHT_JOB, SHIP_CODES, SHIP_NEEDS, type ChapterDef, type GoalDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

/** Вехи главы 10 (зеркало MS сервера). */
export const MS = { temple: 1, mapFound: 2, mapGiven: 3, studied: 4, mentions: 5, site: 6, plan: 7 } as const;

export const BLOCK2_CHAPTERS: readonly ChapterDef[] = [
  { id: 31, rubies: 200, goals: [{ kind: "ms", id: MS.temple }, { kind: "explore", zone: 3 }, { kind: "ms", id: MS.mapFound }, { kind: "ms", id: MS.mapGiven }] },
  { id: 32, rubies: 210, goals: [{ kind: "ms", id: MS.studied }, { kind: "ms", id: MS.mentions }, { kind: "ms", id: MS.site }, { kind: "ms", id: MS.plan }] },
  { id: 33, rubies: 220, goals: [{ kind: "build", site: 21 }, { kind: "build", site: 22 }, { kind: "build", site: 23 }] },
  { id: 34, rubies: 230, goals: [{ kind: "job", job: SHIPWRIGHT_JOB, need: SHIPWRIGHTS_NEED }, ...(SHIP_CODES.map((code) => ({ kind: "depot", code, need: SHIP_NEEDS[code] })) as GoalDef[])] },
  { id: 35, rubies: 240, goals: [{ kind: "ship", stage: 4 }] },
  { id: 36, rubies: 250, goals: [{ kind: "ship", stage: 8 }] },
];

/** Места глав на карте: 31 - у храма (архив), 32 - у ратуши (карта изучается там). Остальные главы блока добавляются по этапам. */
export const BLOCK2_PLACES: readonly ChapterPlace[] = [
  { chapter: 31, at: [4830, 1530], cam: { focus: [4830, 1450], zoom: 1.0 } },
  { chapter: 32, at: [900, 1270], cam: { focus: [860, 1180], zoom: 0.95 } },
  { chapter: 33, at: [-130, 2300], cam: { focus: [-300, 2300], zoom: 0.8 } },
  { chapter: 34, at: [-520, 2280], cam: { focus: [-420, 2300], zoom: 0.8 } },
  { chapter: 35, at: [-440, 2330], cam: { focus: [-420, 2330], zoom: 0.75 } },
  { chapter: 36, at: [-380, 2400], cam: { focus: [-400, 2380], zoom: 0.75 } },
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK2_PLACES);
  return { chapters: BLOCK2_CHAPTERS, nodes: BLOCK2_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
