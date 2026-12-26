/**
 * Учёт игрового времени: общее время королевства и статистика глав. Чистые функции над сохранением - ими пользуются
 * и живая комната, и карточка лобби для выгруженной.
 */

/** Даты главы: [начало, конец], эпоха мс; 0 - неизвестно (или ещё не закончена). */
export type ChapterDates = [start: number, end: number];
/** Прохождение главы: [время мс, начало, конец]; 0 - неизвестно. */
export type ChapterRun = [ms: number, start: number, end: number];
/** `f` - первое прохождение, `a` - повторное (последнее). */
export type ChapterStats = Record<number, { f: ChapterRun; a?: ChapterRun }>;

export interface PlayFields {
  /** Общее время за всё существование королевства, мс. */
  tt?: number;
  /** Часть времени прошла, когда её ещё не считали. */
  tp?: boolean;
  /** Активное время по главам, мс (текущее прохождение). */
  cm?: Record<number, number>;
  /** Даты глав текущего прохождения. */
  cd?: Record<number, ChapterDates>;
  /** Первое прохождение глав, которые проходят повторно. */
  cf?: Record<number, ChapterRun>;
  /** Прежние счётчики: главы 1-30, завершённые блоки, текущий блок. */
  play?: number;
  playDone?: number;
  pb?: Record<number, number>;
  pc?: number;
}

const ms = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
const sum = (o: Record<number, number> | undefined) => Object.values(o ?? {}).reduce((s, v) => s + ms(v), 0);

/**
 * Общее время. В старых сохранениях `tt` нет, но время не потеряно: оно лежит в `play` (главы 1-30), `pb` (завершённые
 * блоки) и `pc` (текущий блок); `cm` - нижняя граница по главам. Ничего сверх записанного не придумываем.
 */
export function totalPlayOf(p: PlayFields): number {
  if (typeof p.tt === 'number') return ms(p.tt);
  return Math.max(Math.max(ms(p.play), ms(p.playDone)) + sum(p.pb) + ms(p.pc), sum(p.cm));
}

export function cleanDates(v: unknown): Record<number, ChapterDates> {
  const out: Record<number, ChapterDates> = {};
  for (const [c, d] of Object.entries((v ?? {}) as Record<string, unknown>)) if (Array.isArray(d)) out[Number(c)] = [ms(d[0]), ms(d[1])];
  return out;
}

export function cleanRuns(v: unknown): Record<number, ChapterRun> {
  const out: Record<number, ChapterRun> = {};
  for (const [c, r] of Object.entries((v ?? {}) as Record<string, unknown>)) if (Array.isArray(r)) out[Number(c)] = [ms(r[0]), ms(r[1]), ms(r[2])];
  return out;
}

export function chapterStatsOf(p: Pick<PlayFields, 'cm' | 'cd' | 'cf'>): ChapterStats {
  const out: ChapterStats = {};
  const current = new Set([...Object.keys(p.cm ?? {}), ...Object.keys(p.cd ?? {})].map(Number));
  for (const c of new Set([...current, ...Object.keys(p.cf ?? {}).map(Number)])) {
    const run: ChapterRun = [ms(p.cm?.[c]), ms(p.cd?.[c]?.[0]), ms(p.cd?.[c]?.[1])];
    const first = p.cf?.[c];
    const any = run.some(Boolean);
    if (first) out[c] = any ? { f: first, a: run } : { f: first };
    else if (any) out[c] = { f: run };
  }
  return out;
}

/**
 * Королевство начали заново: общее время и результаты пройденных глав остаются (следующее прохождение пойдёт как
 * повторное), незаконченная глава продолжает копить своё время.
 */
export function carryPlay<T extends PlayFields>(old: PlayFields & { chapter: number; done?: number[] }, fresh: T): T {
  const completed = (c: number) => c < old.chapter || !!old.done?.includes(c);
  const cf = cleanRuns(old.cf);
  const cm: Record<number, number> = {};
  const cd: Record<number, ChapterDates> = {};
  const all = new Set([...(old.done ?? []), ...Object.keys(old.cm ?? {}).map(Number), ...Object.keys(old.cd ?? {}).map(Number)]);
  for (const c of all) {
    if (completed(c)) cf[c] ??= [ms(old.cm?.[c]), ms(old.cd?.[c]?.[0]), ms(old.cd?.[c]?.[1])];
    else {
      if (old.cm?.[c]) cm[c] = old.cm[c];
      if (old.cd?.[c]) cd[c] = old.cd[c];
    }
  }
  return { ...fresh, tt: totalPlayOf(old), tp: old.tp || undefined, cm, cd, cf };
}
