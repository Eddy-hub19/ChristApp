/**
 * Блок 11 кампании: глава 19 «Вулканическая кузница» (внутренние главы 121-130). Зона 12 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 12, points });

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
