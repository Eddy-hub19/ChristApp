/**
 * Блок 4 кампании: глава 12 «Королевство кроликов» (внутренние главы 51-60). Нора Варрен - интерьерная зона 5 (kingdom.config.ts),
 * правила глав - в kingdom.story.ts. Цели - точки осмотра зоны (`zp`).
 */
import type { ChapterDef } from './kingdom.config';

const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: 5, points });

export const BLOCK4_CHAPTERS: readonly ChapterDef[] = [
  { id: 51, rubies: 380, goals: [zp(0), zp(1), zp(2)] },
  { id: 52, rubies: 390, goals: [zp(3), zp(4), zp(5)] },
  { id: 53, rubies: 400, goals: [zp(6), zp(7), zp(8)] },
  { id: 54, rubies: 410, goals: [zp(9, 10), zp(11)] },
  { id: 55, rubies: 420, goals: [zp(12, 13, 14)] },
  { id: 56, rubies: 430, goals: [zp(16, 15, 17)] },
  { id: 57, rubies: 440, goals: [zp(18), zp(19), zp(20)] },
  { id: 58, rubies: 450, goals: [zp(21, 22), zp(23)] },
  { id: 59, rubies: 460, goals: [zp(24), zp(25), zp(26)] },
  { id: 60, rubies: 600, goals: [zp(27), zp(28), zp(29)] },
];
