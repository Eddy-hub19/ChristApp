import { isOldTestamentBook } from "@/lib/bibleBooks";

/** Логика «Открой Писание»: фильтр книг, случайный выбор и математика колеса (без DOM). */
export type RandomFilter = "all" | "old" | "new";
export type WheelBook = { id: string; name: string; chapters: number };

export const SPIN_MS = 4000;
/** Полных оборотов до остановки. */
const TURNS = 5;
/** Доля времени на разгон. */
const ACCEL = 0.18;

export function filterBooks<T extends WheelBook>(books: T[], filter: RandomFilter): T[] {
  if (filter === "all") return books;
  return books.filter((b) => isOldTestamentBook(b.id) === (filter === "old"));
}

/** Сначала равновероятная книга, затем равновероятная глава из неё. `random` возвращает [0, 1). */
export function pickChapter(books: WheelBook[], random: () => number = Math.random) {
  if (!books.length) return null;
  const index = Math.floor(random() * books.length);
  const chapter = 1 + Math.floor(random() * books[index].chapters);
  return { index, book: books[index], chapter };
}

const mod = (v: number, m: number) => ((v % m) + m) % m;

/**
 * Угол поворота по часовой, при котором сектор `index` окажется под верхним указателем.
 * `offset` - сдвиг внутри сектора в долях его ширины (-0.5..0.5), чтобы колесо не вставало всегда по центру.
 */
export function targetRotation(current: number, index: number, count: number, offset = 0): number {
  const sector = 360 / count;
  const center = (index + 0.5 + offset) * sector;
  return current + TURNS * 360 + mod(-center - current, 360);
}

/** Какой сектор сейчас под указателем. */
export function sectorAt(rotation: number, count: number): number {
  return Math.floor(mod(-rotation, 360) / (360 / count)) % count;
}

/** Пройденный путь 0..1: короткий линейный разгон и долгое плавное торможение (скорость непрерывна). */
export function spinProgress(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const total = ACCEL / 2 + (1 - ACCEL) / 3;
  if (t < ACCEL) return (t * t) / (2 * ACCEL) / total;
  const left = (1 - t) / (1 - ACCEL);
  return (ACCEL / 2 + ((1 - ACCEL) / 3) * (1 - left ** 3)) / total;
}
