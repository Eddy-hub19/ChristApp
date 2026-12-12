import { BIBLE_BOOKS, bookDisplayName } from "@/lib/bibleBooks";
import { displayWords, normalizeWords } from "./recall";
import type { MemorizeTask } from "./api";

/** Детерминированный генератор (mulberry32): задания воспроизводимы в тестах, в приложении сидом служит Math.random. */
export type Rng = () => number;
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Выбор типа задания для ступени: ручной выбор пользователя главнее, иначе из конфига сервера. */
export function pickTask(level: number, tasksByLevel: Record<string, MemorizeTask[]>, rng: Rng, manual?: MemorizeTask | null): MemorizeTask {
  if (manual) return manual;
  const keys = Object.keys(tasksByLevel).map(Number).sort((a, b) => a - b);
  const key = keys.filter((k) => k <= level).pop() ?? keys[0];
  const list = tasksByLevel[String(key)] ?? ["read"];
  return list[Math.floor(rng() * list.length)] ?? "read";
}

// ---------- «Вставь слова» ----------
export type ClozeTask = { words: string[]; blanks: number[]; answers: string[]; options: string[] };

const wordCore = (w: string) => normalizeWords(w).join("");

/** Скрывает часть слов (по ступени: чем выше, тем больше). Варианты: скрытые слова + пара лишних, перемешано. */
export function buildCloze(text: string, level: number, rng: Rng): ClozeTask {
  const words = displayWords(text);
  const share = Math.min(0.4, 0.15 + level * 0.07);
  const want = Math.max(1, Math.min(6, Math.round(words.length * share)));
  const long = words.map((w, i) => ({ w, i })).filter((x) => wordCore(x.w).length >= 4);
  const pool = long.length >= want ? long : words.map((w, i) => ({ w, i }));
  const chosen = shuffle(pool, rng).slice(0, Math.min(want, pool.length)).map((x) => x.i).sort((a, b) => a - b);
  const answers = chosen.map((i) => words[i]);
  const taken = new Set(chosen);
  const seen = new Set(answers.map(wordCore));
  const distractors: string[] = [];
  for (const { w } of shuffle(words.map((w, i) => ({ w, i })).filter((x) => !taken.has(x.i)), rng)) {
    const core = wordCore(w);
    if (core.length >= 3 && !seen.has(core)) {
      seen.add(core);
      distractors.push(w);
      if (distractors.length >= 2) break;
    }
  }
  return { words, blanks: chosen, answers, options: shuffle([...answers, ...distractors], rng) };
}

// ---------- «Первые буквы» ----------
export function firstLetters(text: string): string[] {
  return displayWords(text).map((w) => {
    const m = w.match(/[\p{L}\p{N}]/u);
    return m ? m[0] : w;
  });
}

// ---------- «Собери из слов» ----------
/** Слова в случайном порядке, отличном от исходного (если слов больше одного и не все одинаковые). Ничего не теряется. */
export function buildOrder(text: string, rng: Rng): { words: string[]; shuffled: string[] } {
  const words = displayWords(text);
  const distinct = new Set(words.map(wordCore)).size > 1;
  let shuffled = shuffle(words, rng);
  for (let tries = 0; distinct && tries < 8 && shuffled.every((w, i) => w === words[i]); tries++) shuffled = shuffle(words, rng);
  return { words, shuffled };
}

export function isOrderCorrect(expected: string[], chosen: string[]): boolean {
  const a = expected.map(wordCore);
  const b = chosen.map(wordCore);
  return a.length === b.length && a.every((w, i) => w === b[i]);
}

// ---------- «Угадай ссылку» ----------
/** Число и его соседи: один правильный вариант + до `count-1` близких в пределах 1..max, перемешано. */
export function numberOptions(correct: number, max: number, rng: Rng, count = 4): number[] {
  const out = new Set<number>([correct]);
  const upper = Math.max(max, correct);
  const spread = Math.max(count, 4);
  let guard = 0;
  while (out.size < Math.min(count, upper) && guard++ < 60) {
    const n = correct + Math.round((rng() * 2 - 1) * spread);
    if (n >= 1 && n <= upper) out.add(n);
  }
  for (let n = 1; out.size < Math.min(count, upper) && n <= upper; n++) out.add(n);
  return shuffle([...out], rng);
}

export type RefTask = { bookOptions: { id: string; name: string }[]; chapterOptions: number[]; verseOptions: number[] };

export function buildGuessRef(ref: { bookId: string; chapter: number; verseStart: number }, lang: string, rng: Rng, chapterCount?: number): RefTask {
  const others = shuffle(BIBLE_BOOKS.filter((b) => b.id !== ref.bookId), rng).slice(0, 3);
  const correct = BIBLE_BOOKS.find((b) => b.id === ref.bookId);
  const books = shuffle([...(correct ? [correct] : []), ...others], rng).map((b) => ({ id: b.id, name: bookDisplayName(b.id, lang) }));
  return {
    bookOptions: books,
    chapterOptions: numberOptions(ref.chapter, chapterCount ?? Math.max(ref.chapter + 5, 10), rng),
    verseOptions: numberOptions(ref.verseStart, Math.max(ref.verseStart + 6, 12), rng),
  };
}
