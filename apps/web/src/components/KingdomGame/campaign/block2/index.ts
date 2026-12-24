/**
 * Блок 2 кампании (глава 10 «За горизонтом», внутренние главы 31-40): ресурсы, которые грузятся лениво,
 * только когда сервер открыл блок. Зеркало `kingdom.block2.ts`; паритет проверяет block2.test.ts.
 */
import { HOLD_NEEDS, SHIPWRIGHTS_NEED, SHIPWRIGHT_JOB, SHIP_CODES, SHIP_NEEDS, type ChapterDef, type GoalDef } from "../../kingdomMap";
import { nodeOf, registerPlaces, type ChapterPlace } from "../campaignConfig";
import type { BlockAssets } from "../campaignBlocks";

/** Вехи главы 10 (зеркало MS сервера). */
export const MS = { temple: 1, mapFound: 2, mapGiven: 3, studied: 4, mentions: 5, site: 6, plan: 7, helm: 8, trial: 9, back: 10, fix1: 11, fix2: 12, farewell: 13, gate: 14, voyage: 15 } as const;

export const BLOCK2_CHAPTERS: readonly ChapterDef[] = [
  { id: 31, rubies: 200, goals: [{ kind: "ms", id: MS.temple }, { kind: "explore", zone: 3 }, { kind: "ms", id: MS.mapFound }, { kind: "ms", id: MS.mapGiven }] },
  { id: 32, rubies: 210, goals: [{ kind: "ms", id: MS.studied }, { kind: "ms", id: MS.mentions }, { kind: "ms", id: MS.site }, { kind: "ms", id: MS.plan }] },
  { id: 33, rubies: 220, goals: [{ kind: "build", site: 21 }, { kind: "build", site: 22 }, { kind: "build", site: 23 }] },
  { id: 34, rubies: 230, goals: [{ kind: "job", job: SHIPWRIGHT_JOB, need: SHIPWRIGHTS_NEED }, ...(SHIP_CODES.map((code) => ({ kind: "depot", code, need: SHIP_NEEDS[code] })) as GoalDef[])] },
  { id: 35, rubies: 240, goals: [{ kind: "ship", stage: 4 }] },
  { id: 36, rubies: 250, goals: [{ kind: "ship", stage: 8 }] },
  { id: 37, rubies: 260, goals: [{ kind: "hold", code: "f", need: HOLD_NEEDS.f }, { kind: "hold", code: "q", need: HOLD_NEEDS.q }, { kind: "hold", code: "m", need: HOLD_NEEDS.m }, { kind: "hold", code: "k", need: HOLD_NEEDS.k }] },
  { id: 38, rubies: 270, goals: [{ kind: "ms", id: MS.helm }, { kind: "ms", id: MS.trial }, { kind: "ms", id: MS.back }, { kind: "ms", id: MS.fix1 }, { kind: "ms", id: MS.fix2 }] },
  { id: 39, rubies: 280, goals: [{ kind: "hold", code: "f", need: HOLD_NEEDS.f }, { kind: "hold", code: "q", need: HOLD_NEEDS.q }, { kind: "hold", code: "m", need: HOLD_NEEDS.m }, { kind: "ms", id: MS.farewell }] },
  { id: 40, rubies: 400, goals: [{ kind: "ms", id: MS.gate }, { kind: "ms", id: MS.voyage }] },
];

/** Места глав на карте: 31 - у храма (архив), 32 - у ратуши (карта изучается там). 37 - у корабля, 38 - в бухте, 39 - у причала, 40 - у ворот горизонта. */
export const BLOCK2_PLACES: readonly ChapterPlace[] = [
  { chapter: 31, at: [4830, 1530], cam: { focus: [4830, 1450], zoom: 1.0 } },
  { chapter: 32, at: [900, 1270], cam: { focus: [860, 1180], zoom: 0.95 } },
  { chapter: 33, at: [-130, 2300], cam: { focus: [-300, 2300], zoom: 0.8 } },
  { chapter: 34, at: [-520, 2280], cam: { focus: [-420, 2300], zoom: 0.8 } },
  { chapter: 35, at: [-440, 2330], cam: { focus: [-420, 2330], zoom: 0.75 } },
  { chapter: 36, at: [-380, 2400], cam: { focus: [-400, 2380], zoom: 0.75 } },
  { chapter: 37, at: [-300, 2640], cam: { focus: [-300, 2660], zoom: 0.7 } },
  { chapter: 38, at: [-420, 2900], cam: { focus: [-420, 2900], zoom: 0.6 } },
  { chapter: 39, at: [-200, 2700], cam: { focus: [-220, 2740], zoom: 0.7 } },
  { chapter: 40, at: [-620, 3000], cam: { focus: [-560, 2980], zoom: 0.6 } },
];

export default function load(): BlockAssets {
  registerPlaces(BLOCK2_PLACES);
  return { chapters: BLOCK2_CHAPTERS, nodes: BLOCK2_PLACES.map((pl) => nodeOf(pl.chapter)!) };
}
