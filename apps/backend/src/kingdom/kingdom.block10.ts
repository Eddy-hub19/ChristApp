/**
 * Блок 10 кампании: глава 18 «Ледяные горы» (внутренние главы 111-120). Зона 11 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 11, points });

export const BLOCK10_CHAPTERS: readonly ChapterDef[] = [
  { id: 111, rubies: 900, goals: [zp(0), zp(1), zp(2)] },
  { id: 112, rubies: 910, goals: [zp(4, 3), zp(5)] },
  { id: 113, rubies: 920, goals: [zp(6, 7, 8)] },
  { id: 114, rubies: 930, goals: [zp(9), zp(10), zp(11)] },
  { id: 115, rubies: 940, goals: [zp(12, 13), zp(14)] },
  { id: 116, rubies: 950, goals: [zp(15), zp(16), zp(17)] },
  { id: 117, rubies: 960, goals: [zp(18, 19, 20)] },
  { id: 118, rubies: 970, goals: [zp(21, 22, 23)] },
  { id: 119, rubies: 980, goals: [zp(24), zp(25), zp(26)] },
  { id: 120, rubies: 1400, goals: [zp(27), zp(28), zp(29)] },
];
