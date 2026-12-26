/** Статистика времени глав с сервера: [время мс, начало, конец]; 0 - неизвестно. `f` - первое прохождение, `a` - повторное. */
export type ChapterRun = [ms: number, start: number, end: number];
export type ChapterTimes = Record<number, { f: ChapterRun; a?: ChapterRun }>;

/**
 * Итог большой главы по её подглавам. Начало берётся только у первой подглавы, конец только у последней (неизвестное не
 * подменяется соседним); `partial` - у части пройденных подглав времени нет.
 */
export function arcRun(times: ChapterTimes, chapters: readonly number[], key: "f" | "a", current: number): { run: ChapterRun; partial: boolean } | null {
  let ms = 0;
  let known = false;
  let partial = false;
  for (const c of chapters) {
    const r = times[c]?.[key];
    if (r) known = true;
    ms += r?.[0] ?? 0;
    if (key === "f" && c < current && !r?.[0]) partial = true;
  }
  if (!known) return null;
  return { run: [ms, times[chapters[0]]?.[key]?.[1] ?? 0, times[chapters[chapters.length - 1]]?.[key]?.[2] ?? 0], partial };
}
