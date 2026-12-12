import { MEMORIZE_CONFIG as C } from './memorize.config';

/** Максимальная ступень: после неё верный ответ = «выучен». */
export const MAX_LEVEL = C.intervalsDays.length;

/** YYYY-MM-DD для момента в часовом поясе (невалидный пояс -> UTC). */
export function dayKey(at: Date, tz = 'UTC'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Смещение пояса от UTC (мс) на момент at. */
function offsetMs(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** Начало календарного дня (00:00) в поясе tz для момента at, сдвинутое на days дней. */
export function startOfDayPlus(at: Date, days: number, tz = 'UTC'): Date {
  const safe = isValidTimeZone(tz) ? tz : 'UTC';
  const [y, m, d] = dayKey(at, safe).split('-').map(Number);
  // локальная полночь нужного дня -> UTC (две итерации: учитывает смену смещения при переходе на летнее время)
  const guess = Date.UTC(y, m - 1, d + days, 0, 0, 0);
  let t = guess - offsetMs(new Date(guess), safe);
  t = guess - offsetMs(new Date(t), safe);
  return new Date(t);
}

export type VerseState = { level: number; successes: number; failures: number; learnedAt: Date | null; dueAt: Date | null };

export type AnswerResult = VerseState & { becameLearned: boolean };

/**
 * Результат ответа по ступеням (Лейтнер): верно - ступень +1, срок через intervalsDays[ступень-1] дней от начала сегодняшнего дня
 * (то есть «завтра», «через 2 дня»...); верный ответ на последней ступени - «выучен». Ошибка - ступень падает на failDrop[ступень],
 * стих сразу снова в очереди (dueAt = now).
 */
export function applyAnswer(state: VerseState, correct: boolean, now: Date, tz = 'UTC'): AnswerResult {
  if (state.learnedAt) return { ...state, becameLearned: false };
  if (correct) {
    if (state.level >= MAX_LEVEL) {
      return { level: MAX_LEVEL, successes: state.successes + 1, failures: state.failures, learnedAt: now, dueAt: null, becameLearned: true };
    }
    const level = state.level + 1;
    return {
      level,
      successes: state.successes + 1,
      failures: state.failures,
      learnedAt: null,
      dueAt: startOfDayPlus(now, C.intervalsDays[level - 1], tz),
      becameLearned: false,
    };
  }
  const drop = C.failDrop[Math.min(state.level, C.failDrop.length - 1)] ?? 1;
  return {
    level: Math.max(0, state.level - drop),
    successes: state.successes,
    failures: state.failures + 1,
    learnedAt: null,
    dueAt: now,
    becameLearned: false,
  };
}

/** Серия дней: тот же день - без изменений, вчера - +1, иначе - с единицы. */
export function nextStreak(prev: { streak: number; bestStreak: number; lastDay: string | null }, today: string, tz = 'UTC') {
  if (prev.lastDay === today) return prev;
  const yesterday = dayKey(startOfDayPlus(new Date(`${today}T12:00:00Z`), -1, 'UTC'), 'UTC');
  const streak = prev.lastDay === yesterday ? prev.streak + 1 : 1;
  void tz;
  return { streak, bestStreak: Math.max(prev.bestStreak, streak), lastDay: today };
}

// ---------- валидация ссылки ----------
export const BOOK_IDS = new Set([
  'GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL',
  'MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV',
]);
export const ALLOWED_TRANSLATIONS = new Set(['UBIO', 'UKRK', 'CUV23', 'SYNOD', 'NRT', 'RBS2', 'BTI', 'KJV', 'NKJV', 'ESV', 'NASB']);
/** Самая длинная глава Библии - Псалом 118 (176 стихов); глав в книге не больше 150 (Псалмы). */
export const MAX_CHAPTER = 150;
export const MAX_VERSE = 176;

export type VerseRef = { translation: string; bookId: string; chapter: number; verseStart: number; verseEnd: number };

/** Возвращает код ошибки или null. Существование стиха в самой главе проверяет клиент (он загружает текст), сервер не держит текст Библии. */
export function validateRef(ref: Partial<VerseRef>): string | null {
  if (typeof ref.translation !== 'string' || !ALLOWED_TRANSLATIONS.has(ref.translation)) return 'invalid_translation';
  if (typeof ref.bookId !== 'string' || !BOOK_IDS.has(ref.bookId)) return 'invalid_book';
  const { chapter, verseStart, verseEnd } = ref;
  if (!Number.isInteger(chapter) || (chapter as number) < 1 || (chapter as number) > MAX_CHAPTER) return 'invalid_chapter';
  if (!Number.isInteger(verseStart) || !Number.isInteger(verseEnd)) return 'invalid_verse';
  if ((verseStart as number) < 1 || (verseEnd as number) > MAX_VERSE || (verseEnd as number) < (verseStart as number)) return 'invalid_verse';
  if ((verseEnd as number) - (verseStart as number) + 1 > C.maxRangeVerses) return 'range_too_long';
  return null;
}

export function rangesOverlap(a: { verseStart: number; verseEnd: number }, b: { verseStart: number; verseEnd: number }): boolean {
  return a.verseStart <= b.verseEnd && b.verseStart <= a.verseEnd;
}
