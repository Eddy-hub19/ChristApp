/**
 * Большие главы: только способ показать 30 существующих глав на карте. Внутренние номера глав, сохранения, награды и условия не меняются:
 * прогресс по-прежнему считается по `current` (номер текущей маленькой главы), а большая глава - вычисляемая группа подряд идущих глав.
 *
 * Как добавить: допишите запись в ARCS (глава `from..to` включительно, без пропусков и пересечений) и тексты `chapters.arcs.N.*` в переводах.
 */
import { CAMPAIGN_DONE, CHAPTERS } from "../kingdomMap";
import { normChapter, type NodeState } from "./campaignProgress";

export interface Arc {
  /** Номер большой главы (1..). */
  n: number;
  /** Первая и последняя входящие главы (подглавы). */
  from: number;
  to: number;
  /** Подглава, у которой стоит маркер на карте (тип места, где идёт этот этап). */
  anchor: number;
}

export const ARCS: readonly Arc[] = [
  { n: 1, from: 1, to: 4, anchor: 1 },
  { n: 2, from: 5, to: 6, anchor: 6 },
  { n: 3, from: 7, to: 10, anchor: 7 },
  { n: 4, from: 11, to: 15, anchor: 15 },
  { n: 5, from: 16, to: 18, anchor: 17 },
  { n: 6, from: 19, to: 21, anchor: 19 },
  { n: 7, from: 22, to: 25, anchor: 25 },
  { n: 8, from: 26, to: 27, anchor: 27 },
  { n: 9, from: 28, to: 30, anchor: 30 },
];

export const arcOf = (chapter: number): Arc | undefined => ARCS.find((a) => chapter >= a.from && chapter <= a.to);

export const arcChapters = (a: Arc): number[] => Array.from({ length: a.to - a.from + 1 }, (_, i) => a.from + i);

/** Состояние большой главы: пройдена, когда пройдена её последняя подглава; текущая - когда текущая подглава внутри неё. */
export function arcState(a: Arc, current: number): NodeState {
  const cur = normChapter(current);
  if (cur > a.to) return "done";
  if (cur >= a.from) return "current";
  return "locked";
}

/** Сколько подглав завершено (0..размер). */
export const arcDoneCount = (a: Arc, current: number) => Math.max(0, Math.min(a.to, normChapter(current) - 1) - a.from + 1);
export const arcSize = (a: Arc) => a.to - a.from + 1;

/** Большая глава, которая сейчас идёт (после конца кампании - последняя). */
export const currentArc = (current: number): Arc => arcOf(Math.min(normChapter(current), CAMPAIGN_DONE - 1)) ?? ARCS[ARCS.length - 1];

// ------------------------------------------------------------------------------------------------ нумерация и счётчики

/** Номер подглавы для показа: «2.3» (большая глава 2, третья подглава). Глава вне ARCS показывается своим числом (тест не даст забыть запись). */
export function subLabel(chapter: number): string {
  const a = arcOf(chapter);
  return a ? `${a.n}.${chapter - a.from + 1}` : String(chapter);
}

/** Сколько больших глав пройдено и сколько всего. Всё считается от ARCS: новые главы и подглавы подхватываются без правок. */
export const arcsDone = (current: number) => ARCS.filter((a) => arcState(a, current) === "done").length;
export const arcsTotal = () => ARCS.length;
/** Сколько подглав (внутренних глав) пройдено и сколько всего. */
export const subsDone = (current: number) => Math.max(0, Math.min(CHAPTERS.length, normChapter(current) - 1));
export const subsTotal = () => CHAPTERS.length;
