/**
 * Большие главы: только способ показать 30 существующих глав на карте. Внутренние номера глав, сохранения, награды и условия не меняются:
 * прогресс по-прежнему считается по `current` (номер текущей маленькой главы), а большая глава - вычисляемая группа подряд идущих глав.
 *
 * Как добавить: большие главы нового блока дописываются в его запись в `CLIENT_BLOCKS` (`campaignBlocks.ts`; `from..to` включительно, без пропусков и пересечений) вместе с текстами `chapters.arcs.N.*` в переводах. Все счётчики принимают `end` - последнюю доступную главу (её сообщает сервер); по умолчанию это конец блока 1.
 */
import { CLIENT_BLOCKS, DEFAULT_END } from "./campaignBlocks";
import { normChapter, type NodeState } from "./campaignProgress";

export interface Arc {
  /** Номер большой главы (1..). */
  n: number;
  /** Первая и последняя входящие главы (подглавы). */
  from: number;
  to: number;
  /** Подглава, у которой стоит маркер на карте (тип места, где идёт этот этап). */
  anchor: number;
  /**
   * Первая подглава большой главы, от которой считаются номера подглав («10.3»). По умолчанию `from`. Нужна, когда большая глава
   * показана на карте двумя территориями (маркеры «10» и «10.1»): номера подглав остаются сквозными.
   */
  subFrom?: number;
}

/** Ключ арки в переводах и состоянии: `10.1` -> `10_1` (точка в ключе next-intl означала бы вложенность). */
export const arcKey = (a: Pick<Arc, "n">) => String(a.n).replace(".", "_");
/** Номер большой главы целиком (обе территории главы 10 - это «10»). */
export const arcBig = (a: Pick<Arc, "n">) => Math.floor(a.n);
/** Конец большой главы: после этой подглавы следующая принадлежит другой большой главе. */
export const endsBigArc = (chapter: number) => {
  const a = arcOf(chapter);
  return !!a && a.to === chapter && !ARCS.some((o) => o.from === chapter + 1 && arcBig(o) === arcBig(a));
};

/** Большие главы всех блоков реестра (данные блока - в `campaignBlocks.ts`). Для показа доступного игроку используйте `visibleArcs`. */
export const ARCS: readonly Arc[] = CLIENT_BLOCKS.flatMap((b) => [...b.arcs]);

export const arcOf = (chapter: number): Arc | undefined => ARCS.find((a) => chapter >= a.from && chapter <= a.to);

/** Последняя подглава большой главы, которой принадлежит `chapter` (обе территории главы 10 - одна большая). */
export const bigArcEnd = (chapter: number): number => {
  const a = arcOf(chapter);
  return a ? Math.max(...ARCS.filter((o) => arcBig(o) === arcBig(a)).map((o) => o.to)) : chapter;
};

export const arcChapters = (a: Arc): number[] => Array.from({ length: a.to - a.from + 1 }, (_, i) => a.from + i);

/** Состояние большой главы: пройдена, когда пройдена её последняя подглава; текущая - когда текущая подглава внутри неё. */
export function arcState(a: Arc, current: number, end = DEFAULT_END): NodeState {
  const cur = normChapter(current, end);
  if (cur > a.to) return "done";
  if (cur >= a.from) return "current";
  return "locked";
}

/** Сколько подглав завершено (0..размер). */
export const arcDoneCount = (a: Arc, current: number, end = DEFAULT_END) => Math.max(0, Math.min(a.to, normChapter(current, end) - 1) - a.from + 1);
export const arcSize = (a: Arc) => a.to - a.from + 1;

/** Большая глава, которая сейчас идёт (после конца кампании - последняя). */
export const currentArc = (current: number, end = DEFAULT_END): Arc => arcOf(Math.min(normChapter(current, end), end)) ?? visibleArcs(end).slice(-1)[0] ?? ARCS[ARCS.length - 1];

/** Большие главы, целиком доступные при последней доступной главе `end`. Будущие не попадают сюда совсем. */
export const visibleArcs = (end = DEFAULT_END): readonly Arc[] => ARCS.filter((a) => a.to <= end);

// ------------------------------------------------------------------------------------------------ нумерация и счётчики

/** Номер подглавы для показа: «2.3» (большая глава 2, третья подглава). Глава вне ARCS показывается своим числом (тест не даст забыть запись). */
export function subLabel(chapter: number): string {
  const a = arcOf(chapter);
  return a ? `${arcBig(a)}.${chapter - (a.subFrom ?? a.from) + 1}` : String(chapter);
}

/** Сколько больших глав пройдено и сколько всего. Всё считается от ARCS: новые главы и подглавы подхватываются без правок. */
export const arcsDone = (current: number, end = DEFAULT_END) => {
  const parts = visibleArcs(end);
  return new Set(parts.map(arcBig)).size - new Set(parts.filter((a) => arcState(a, current, end) !== "done").map(arcBig)).size;
};
/** Большие главы считаются целиком: две территории главы 10 - одна глава. */
export const arcsTotal = (end = DEFAULT_END) => new Set(visibleArcs(end).map(arcBig)).size;
/** Сколько подглав (внутренних глав) пройдено и сколько доступно. Считается от доступного конца, а не от числа 30. */
export const subsDone = (current: number, end = DEFAULT_END) => Math.max(0, Math.min(end, normChapter(current, end) - 1));
export const subsTotal = (end = DEFAULT_END) => end;
