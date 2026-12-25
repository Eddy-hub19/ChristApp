/**
 * Блок 15 кампании: глава 23 «Звёздная обсерватория» (внутренние главы 161-170). Зона 16 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 16, points });

export const BLOCK15_CHAPTERS: readonly ChapterDef[] = [
  { id: 161, rubies: 1200, goals: [zp(0), zp(1), zp(2)] },
  { id: 162, rubies: 1210, goals: [zp(3, 4), zp(5)] },
  { id: 163, rubies: 1220, goals: [zp(8, 6, 7)] },
  { id: 164, rubies: 1230, goals: [zp(9), zp(10), zp(11)] },
  { id: 165, rubies: 1240, goals: [zp(12, 13), zp(14)] },
  { id: 166, rubies: 1250, goals: [zp(15), zp(16), zp(17)] },
  { id: 167, rubies: 1260, goals: [zp(18, 19, 20)] },
  { id: 168, rubies: 1270, goals: [zp(21, 22, 23)] },
  { id: 169, rubies: 1280, goals: [zp(24), zp(25), zp(26)] },
  { id: 170, rubies: 1900, goals: [zp(27), zp(28), zp(29)] },
];
