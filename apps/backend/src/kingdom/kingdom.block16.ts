/**
 * Блок 16 кампании: глава 24 «Крепость Тёмного Короля» (внутренние главы 171-180). Зона 17 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 17, points });

export const BLOCK16_CHAPTERS: readonly ChapterDef[] = [
  { id: 171, rubies: 1300, goals: [zp(0), zp(1), zp(2)] },
  { id: 172, rubies: 1310, goals: [zp(3, 4), zp(5)] },
  { id: 173, rubies: 1320, goals: [zp(7, 8, 6)] },
  { id: 174, rubies: 1330, goals: [zp(9), zp(10), zp(11)] },
  { id: 175, rubies: 1340, goals: [zp(13, 12), zp(14)] },
  { id: 176, rubies: 1350, goals: [zp(15), zp(16), zp(17)] },
  { id: 177, rubies: 1360, goals: [zp(18, 19, 20)] },
  { id: 178, rubies: 1370, goals: [zp(21, 22, 23)] },
  { id: 179, rubies: 1380, goals: [zp(24), zp(25), zp(26)] },
  { id: 180, rubies: 2000, goals: [zp(27), zp(28), zp(29)] },
];
