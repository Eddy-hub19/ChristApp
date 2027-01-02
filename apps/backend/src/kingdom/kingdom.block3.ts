/**
 * Блок 3 кампании: глава 11 «Кораблекрушение» (внутренние главы 41-50). Остров потерпевших - интерьерная зона 4 (kingdom.config.ts, ISLE).
 * Цели - точки осмотра зоны (`zp`); волны крабов, маяки по порядку и вынужденная высадка - в kingdom.room.ts.
 */
import { ISLE, type ChapterDef } from './kingdom.config';

/** Кроличий корабль после главы 12: куда везёт (зона Варрена) и сколько длится путь. */
export const RABBIT_SHIP = { to: 5, ms: 12_000 } as const;

const Z = 4;
const zp = (...points: number[]) => ({ kind: 'zp' as const, zone: Z, points });

export const BLOCK3_CHAPTERS: readonly ChapterDef[] = [
  { id: 41, goals: [{ kind: 'ms', id: ISLE.storm }, zp(0, 1), zp(2)] },
  { id: 42, goals: [zp(3), zp(4), zp(5)] },
  { id: 43, goals: [zp(6), zp(7, 8)] },
  { id: 44, goals: [zp(9, 10), zp(11)] },
  { id: 45, goals: [zp(12, 13), zp(14)] },
  { id: 46, goals: [zp(15), zp(16), zp(17)] },
  { id: 47, goals: [zp(18), zp(19), zp(20)] },
  { id: 48, goals: [zp(21, 22, 23, 24)] },
  { id: 49, goals: [zp(25), zp(26), zp(27)] },
  { id: 50, goals: [zp(28), zp(29)] },
];
