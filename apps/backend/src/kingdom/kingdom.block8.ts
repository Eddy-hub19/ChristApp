/**
 * Блок 8 кампании: глава 16 «Пустыня миражей» (внутренние главы 91-100). Зона 9 (kingdom.config.ts INTERIORS), правила - kingdom.story.ts.
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 9, points });

export const BLOCK8_CHAPTERS: readonly ChapterDef[] = [
  { id: 91, rubies: 750, goals: [zp(0), zp(1), zp(2)] },
  { id: 92, rubies: 760, goals: [zp(3), zp(4), zp(5)] },
  { id: 93, rubies: 770, goals: [zp(8, 6, 7)] },
  { id: 94, rubies: 780, goals: [zp(9), zp(10), zp(11)] },
  { id: 95, rubies: 790, goals: [zp(12), zp(13), zp(14)] },
  { id: 96, rubies: 800, goals: [zp(15, 16, 17)] },
  { id: 97, rubies: 810, goals: [zp(18), zp(19), zp(20)] },
  { id: 98, rubies: 820, goals: [zp(21), zp(22), zp(23)] },
  { id: 99, rubies: 830, goals: [zp(25, 26, 24)] },
  { id: 100, rubies: 1100, goals: [zp(27), zp(28), zp(29)] },
];
