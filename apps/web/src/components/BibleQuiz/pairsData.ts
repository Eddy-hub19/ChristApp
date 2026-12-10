import pairsBank from "./pairs.json";
import { bookDisplayName } from "@/lib/bibleBooks";
import type { QuizLang } from "./quizData";

/**
 * Пара «персонаж - книга Библии». `book` - код книги из каталога чтения (lib/bibleBooks), названия книг берутся оттуда;
 * `note` - пояснение выбранной привязки (не показывается игроку). Id стабильны: на них можно ссылаться.
 */
export type QuizPair = {
  id: string;
  book: string;
  /** 1 - известные, 2 - сложнее. */
  d: 1 | 2;
  name: Record<QuizLang, string>;
  note?: string;
};

export const QUIZ_PAIRS: readonly QuizPair[] = pairsBank as QuizPair[];

/** Пар в раунде (допустимо 3-6). */
export const PAIRS_ROUND_SIZE = 4;
/** Из них более сложных. */
export const PAIRS_ROUND_HARD = 2;
/** Не больше стольких пар, где имя персонажа совпадает с названием книги (Руфь - Руфь): иначе колонки легко спутать. */
export const PAIRS_MAX_NAMESAKES = 2;
/** Сколько красные карточки остаются на экране после неверной пары. */
export const PAIRS_WRONG_MS = 600;

export type Rand = () => number;

export function shuffle<T>(items: readonly T[], rand: Rand = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Имя персонажа совпадает с названием его книги хотя бы на одном языке. */
export function isNamesake(pair: QuizPair): boolean {
  return (["ru", "ua", "en"] as const).some((l) => pair.name[l].trim().toLowerCase() === bookDisplayName(pair.book, l).trim().toLowerCase());
}

/** Раунд: пары без повторов, разные книги (ответ однозначен), несколько сложных, ограниченное число одноимённых. */
export function pickPairs(rand: Rand = Math.random, pool: readonly QuizPair[] = QUIZ_PAIRS, size = PAIRS_ROUND_SIZE, hard = PAIRS_ROUND_HARD): QuizPair[] {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const hardPool = shuffle(pool.filter((p) => p.d === 2), rand);
    const easyPool = shuffle(pool.filter((p) => p.d === 1), rand);
    const picked: QuizPair[] = [];
    const books = new Set<string>();
    let namesakes = 0;
    const take = (list: QuizPair[], count: number) => {
      for (const p of list) {
        if (count <= 0) return;
        if (books.has(p.book)) continue;
        const same = isNamesake(p);
        if (same && namesakes >= PAIRS_MAX_NAMESAKES) continue;
        books.add(p.book);
        if (same) namesakes += 1;
        picked.push(p);
        count -= 1;
      }
    };
    take(hardPool, hard);
    take(easyPool, size - picked.length);
    if (picked.length === size) return shuffle(picked, rand);
  }
  throw new Error("quiz pairs: cannot build a round");
}

/** Порядок правой колонки: независимо перемешан и ни одна карточка не стоит напротив своей пары. */
export function deranged(ids: readonly string[], left: readonly string[], rand: Rand = Math.random): string[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const order = shuffle(ids, rand);
    if (order.every((id, i) => id !== left[i])) return order;
  }
  // страховка: циклический сдвиг гарантированно без совпадений
  return left.map((_, i) => left[(i + 1) % left.length]);
}

export type PairsGame = {
  /** Пары раунда (их набор не меняется при «Начать заново»). */
  pairs: QuizPair[];
  left: string[];
  right: string[];
  matched: string[];
  /** Выбранная карточка: колонка и id пары. */
  selected: { side: "left" | "right"; id: string } | null;
  /** Неверная пара, подсвеченная красным до сброса. */
  wrong: { left: string; right: string } | null;
  mistakes: number;
};

export function newGame(pairs: QuizPair[], rand: Rand = Math.random): PairsGame {
  const ids = pairs.map((p) => p.id);
  const left = shuffle(ids, rand);
  return { pairs, left, right: deranged(ids, left, rand), matched: [], selected: null, wrong: null, mistakes: 0 };
}

export function isDone(game: PairsGame): boolean {
  return game.matched.length === game.pairs.length;
}

/** Нажатие на карточку: выбор, снятие выбора, переключение внутри колонки или проверка пары. Совпавшие и время неверной пары блокируют ввод. */
export function pick(game: PairsGame, side: "left" | "right", id: string): PairsGame {
  if (game.wrong || game.matched.includes(id)) return game;
  const sel = game.selected;
  if (!sel || sel.side === side) {
    if (sel && sel.id === id) return { ...game, selected: null };
    return { ...game, selected: { side, id } };
  }
  const leftId = side === "right" ? sel.id : id;
  const rightId = side === "right" ? id : sel.id;
  if (leftId === rightId) return { ...game, matched: [...game.matched, leftId], selected: null };
  return { ...game, wrong: { left: leftId, right: rightId }, selected: null, mistakes: game.mistakes + 1 };
}

export function clearWrong(game: PairsGame): PairsGame {
  return game.wrong ? { ...game, wrong: null } : game;
}

/** «Начать заново»: тот же набор пар, новый порядок, счёт и ошибки с нуля. */
export function restartGame(game: PairsGame, rand: Rand = Math.random): PairsGame {
  return newGame(game.pairs, rand);
}
