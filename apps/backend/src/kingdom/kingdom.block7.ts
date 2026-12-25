/**
 * Блок 7 кампании: глава 15 «Затонувший город» (внутренние главы 81-90). Зона 8 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 8, points });

export const BLOCK7_CHAPTERS: readonly ChapterDef[] = [
  { id: 81, rubies: 660, goals: [zp(0), zp(1), zp(2)] },
  { id: 82, rubies: 670, goals: [zp(3), zp(4), zp(5)] },
  { id: 83, rubies: 680, goals: [zp(7, 6, 8)] },
  { id: 84, rubies: 690, goals: [zp(9), zp(10), zp(11)] },
  { id: 85, rubies: 700, goals: [zp(12), zp(13), zp(14)] },
  { id: 86, rubies: 710, goals: [zp(16, 15, 17)] },
  { id: 87, rubies: 720, goals: [zp(18), zp(19), zp(20)] },
  { id: 88, rubies: 730, goals: [zp(22, 21, 23)] },
  { id: 89, rubies: 740, goals: [zp(24), zp(25), zp(26)] },
  { id: 90, rubies: 1000, goals: [zp(27), zp(28), zp(29)] },
];
