/**
 * Блок 3 кампании: глава 11 «Кораблекрушение» (внутренние главы 41-50). Остров потерпевших - интерьерная зона 4 (kingdom.config.ts, ISLE).
 * Цели - точки осмотра зоны (`zp`); волны крабов, маяки по порядку и вынужденная высадка - в kingdom.room.ts.
 */
import { ISLE, type ChapterDef } from './kingdom.config';

const Z = 4;
const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: Z, points });

export const BLOCK3_CHAPTERS: readonly ChapterDef[] = [
  { id: 41, rubies: 290, goals: [{ kind: 'ms', id: ISLE.storm }, zp(0, 1), zp(2)] },
  { id: 42, rubies: 300, goals: [zp(3), zp(4), zp(5)] },
  { id: 43, rubies: 310, goals: [zp(6), zp(7, 8)] },
  { id: 44, rubies: 320, goals: [zp(9, 10), zp(11)] },
  { id: 45, rubies: 330, goals: [zp(12, 13), zp(14)] },
  { id: 46, rubies: 340, goals: [zp(15), zp(16), zp(17)] },
  { id: 47, rubies: 350, goals: [zp(18), zp(19), zp(20)] },
  { id: 48, rubies: 360, goals: [zp(21, 22, 23, 24)] },
  { id: 49, rubies: 370, goals: [zp(25), zp(26), zp(27)] },
  { id: 50, rubies: 500, goals: [zp(28), zp(29)] },
];
