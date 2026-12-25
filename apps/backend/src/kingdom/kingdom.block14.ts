/**
 * Блок 14 кампании: глава 22 «Город часовщиков» (внутренние главы 151-160). Зона 15 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 15, points });

export const BLOCK14_CHAPTERS: readonly ChapterDef[] = [
  { id: 151, rubies: 1100, goals: [zp(0), zp(1), zp(2)] },
  { id: 152, rubies: 1110, goals: [zp(3, 4), zp(5)] },
  { id: 153, rubies: 1120, goals: [zp(6, 7, 8)] },
  { id: 154, rubies: 1130, goals: [zp(9), zp(10), zp(11)] },
  { id: 155, rubies: 1140, goals: [zp(12, 13), zp(14)] },
  { id: 156, rubies: 1150, goals: [zp(15), zp(16), zp(17)] },
  { id: 157, rubies: 1160, goals: [zp(18, 19, 20)] },
  { id: 158, rubies: 1170, goals: [zp(21, 22, 23)] },
  { id: 159, rubies: 1180, goals: [zp(24), zp(25), zp(26)] },
  { id: 160, rubies: 1800, goals: [zp(27), zp(28), zp(29)] },
];
