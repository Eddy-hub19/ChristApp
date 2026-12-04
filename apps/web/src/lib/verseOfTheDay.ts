/** Стих дня: одинаковый для всех пользователей в один и тот же календарный день (по локальной дате). */
export type VerseOfTheDayRef = { bookId: string; chapter: number; verse: number };

const RAW: ReadonlyArray<readonly [string, number, number]> = [
  ["JHN", 3, 16], ["PSA", 23, 1], ["PHP", 4, 13], ["ROM", 8, 28], ["JER", 29, 11],
  ["PRO", 3, 5], ["ISA", 41, 10], ["MAT", 11, 28], ["PSA", 46, 1], ["ROM", 12, 2],
  ["JOS", 1, 9], ["1CO", 13, 4], ["GAL", 5, 22], ["EPH", 2, 8], ["HEB", 11, 1],
  ["PSA", 119, 105], ["MAT", 6, 33], ["2TI", 1, 7], ["PSA", 27, 1], ["ISA", 40, 31],
  ["ROM", 5, 8], ["1JN", 4, 19], ["JHN", 14, 6], ["JHN", 14, 27], ["MAT", 5, 16],
  ["PSA", 121, 1], ["PSA", 37, 4], ["PRO", 16, 3], ["LAM", 3, 22], ["MIC", 6, 8],
  ["DEU", 31, 6], ["1PE", 5, 7], ["JAS", 1, 5], ["COL", 3, 23], ["2CO", 5, 17],
  ["PHP", 4, 6], ["PHP", 4, 7], ["1TH", 5, 16], ["PSA", 91, 1], ["PSA", 34, 8],
  ["PSA", 62, 1], ["PSA", 118, 24], ["ROM", 15, 13], ["ROM", 8, 38], ["EPH", 6, 10],
  ["MAT", 28, 20], ["JHN", 1, 1], ["JHN", 8, 12], ["JHN", 10, 10], ["JHN", 15, 5],
  ["JHN", 13, 34], ["ACT", 1, 8], ["1CO", 10, 13], ["2CO", 12, 9], ["GAL", 2, 20],
  ["EPH", 3, 20], ["HEB", 12, 1], ["HEB", 13, 8], ["JAS", 4, 8], ["1JN", 1, 9],
  ["REV", 21, 4], ["GEN", 1, 1], ["EXO", 14, 14], ["NUM", 6, 24], ["DEU", 6, 5],
  ["JOS", 24, 15], ["1SA", 16, 7], ["2CH", 7, 14], ["JOB", 19, 25], ["PSA", 1, 1],
  ["PSA", 19, 1], ["PSA", 51, 10], ["PSA", 73, 26], ["PSA", 103, 2], ["PSA", 139, 14],
  ["PRO", 18, 10], ["ECC", 3, 1], ["ISA", 26, 3], ["ISA", 53, 5], ["JER", 33, 3],
  ["HAB", 3, 19], ["ZEP", 3, 17], ["MAL", 3, 10], ["MAT", 7, 7], ["MAT", 22, 37],
  ["LUK", 1, 37], ["LUK", 6, 31], ["JHN", 16, 33], ["ROM", 10, 9], ["ROM", 6, 23],
  ["1CO", 15, 58], ["2CO", 4, 18], ["PHP", 1, 6], ["1TI", 4, 12], ["2TI", 3, 16],
  ["TIT", 3, 5],
];

export const VERSES_OF_THE_DAY: VerseOfTheDayRef[] = RAW.map(
  ([bookId, chapter, verse]) => ({ bookId, chapter, verse }),
);

/** Номер дня по локальной дате (полночь у пользователя - новый стих). */
export function localDayNumber(date: Date = new Date()): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
}

export function getVerseOfTheDay(date: Date = new Date()): VerseOfTheDayRef {
  const list = VERSES_OF_THE_DAY;
  return list[localDayNumber(date) % list.length];
}

const DISMISS_KEY = "verseOfTheDayDismissedDay";

export function isVerseOfTheDayDismissedToday(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === String(localDayNumber());
  } catch {
    return false;
  }
}

export function dismissVerseOfTheDayForToday(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(localDayNumber()));
  } catch {
    /* localStorage недоступен - карточка скроется до перезагрузки */
  }
}
