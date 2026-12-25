/**
 * Блок 9 кампании: глава 17 «Гробница Золотого Руна» (внутренние главы 101-110). Зона 10 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 10, points });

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
