/**
 * Блок 12 кампании: глава 20 «Небесный архипелаг» (внутренние главы 131-140). Зона 13 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 13, points });

export const BLOCK12_CHAPTERS: readonly ChapterDef[] = [
  { id: 131, rubies: 1000, goals: [zp(0), zp(1), zp(2)] },
  { id: 132, rubies: 1010, goals: [zp(3, 4), zp(5)] },
  { id: 133, rubies: 1020, goals: [zp(8, 6, 7)] },
  { id: 134, rubies: 1030, goals: [zp(9), zp(10), zp(11)] },
  { id: 135, rubies: 1040, goals: [zp(12, 13), zp(14)] },
  { id: 136, rubies: 1050, goals: [zp(15), zp(16), zp(17)] },
  { id: 137, rubies: 1060, goals: [zp(18, 19, 20)] },
  { id: 138, rubies: 1070, goals: [zp(21, 22, 23)] },
  { id: 139, rubies: 1080, goals: [zp(24), zp(25), zp(26)] },
  { id: 140, rubies: 1600, goals: [zp(27), zp(28), zp(29)] },
];
