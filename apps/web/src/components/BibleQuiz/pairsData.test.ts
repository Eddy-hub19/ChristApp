import { describe, expect, it } from "vitest";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
import { BIBLE_BOOKS, bookDisplayName } from "@/lib/bibleBooks";
import {
  PAIRS_MAX_NAMESAKES,
  PAIRS_ROUND_SIZE,
  QUIZ_PAIRS,
  clearWrong,
  deranged,
  isDone,
  isNamesake,
  newGame,
  pick,
  pickPairs,
  restartGame,
  type PairsGame,
} from "./pairsData";

const LANGS = ["ru", "ua", "en"] as const;

/** Детерминированный генератор, чтобы проверять много разных раскладов. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe("данные пар", () => {
  it("не меньше 40 пар, id уникальны и стабильны", () => {
    expect(QUIZ_PAIRS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(QUIZ_PAIRS.map((p) => p.id)).size).toBe(QUIZ_PAIRS.length);
    for (const p of QUIZ_PAIRS) expect(p.id).toMatch(/^[a-z]+$/);
  });

  it("у каждой пары есть названия на ru, ua, en", () => {
    for (const p of QUIZ_PAIRS) for (const l of LANGS) expect(p.name[l]?.trim(), `${p.id} ${l}`).toBeTruthy();
  });

  it("книга каждой пары есть в каталоге Библии, названия берутся оттуда", () => {
    const ids = new Set(BIBLE_BOOKS.map((b) => b.id));
    for (const p of QUIZ_PAIRS) {
      expect(ids.has(p.book), `${p.id}: книги ${p.book} нет в каталоге`).toBe(true);
      for (const l of LANGS) expect(bookDisplayName(p.book, l)).not.toBe(p.book);
    }
  });

  it("есть и лёгкие, и сложные пары", () => {
    expect(QUIZ_PAIRS.filter((p) => p.d === 1).length).toBeGreaterThanOrEqual(PAIRS_ROUND_SIZE);
    expect(QUIZ_PAIRS.filter((p) => p.d === 2).length).toBeGreaterThanOrEqual(PAIRS_ROUND_SIZE);
  });

  it("тексты интерфейса есть на трёх языках", () => {
    const keys = ["title", "hint", "colLeft", "colRight", "progress", "wrong", "right", "rightSr", "wrongSr", "restart", "again", "doneTitle", "mistakes", "time"];
    for (const [l, m] of Object.entries({ ru, ua, en })) {
      for (const k of keys) expect((m.quiz.pairs as Record<string, string>)[k]?.trim(), `${l}.quiz.pairs.${k}`).toBeTruthy();
      expect(m.games.quiz.modePairs).toBeTruthy();
      expect(m.games.quiz.modePairsDesc).toBeTruthy();
    }
  });
});

describe("раунд", () => {
  it("4 пары без повторов, книги разные (ответ однозначен), одноимённых не больше предела", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const round = pickPairs(seeded(seed));
      expect(round).toHaveLength(PAIRS_ROUND_SIZE);
      expect(new Set(round.map((p) => p.id)).size).toBe(PAIRS_ROUND_SIZE);
      expect(new Set(round.map((p) => p.book)).size).toBe(PAIRS_ROUND_SIZE);
      expect(round.filter(isNamesake).length).toBeLessThanOrEqual(PAIRS_MAX_NAMESAKES);
      expect(round.filter((p) => p.d === 2).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("правая колонка независима и ни одна пара не стоит напротив друг друга", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const g = newGame(pickPairs(seeded(seed)), seeded(seed + 1000));
      expect([...g.right].sort()).toEqual([...g.left].sort());
      g.left.forEach((id, i) => expect(g.right[i]).not.toBe(id));
    }
  });

  it("deranged работает и для малых наборов", () => {
    for (const n of [2, 3, 4, 6]) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const out = deranged(ids, ids, seeded(n));
      ids.forEach((id, i) => expect(out[i]).not.toBe(id));
    }
  });
});

describe("механика", () => {
  const game = (): PairsGame => newGame(pickPairs(seeded(7)), seeded(8));

  it("нажатие подсвечивает выбор, повторное снимает", () => {
    let g = game();
    const a = g.left[0];
    g = pick(g, "left", a);
    expect(g.selected).toEqual({ side: "left", id: a });
    g = pick(g, "left", a);
    expect(g.selected).toBeNull();
    g = pick(g, "left", g.left[1]);
    g = pick(g, "left", g.left[2]);
    expect(g.selected).toEqual({ side: "left", id: g.left[2] });
  });

  it("верная пара блокируется и увеличивает счёт, повторное нажатие ничего не делает", () => {
    let g = game();
    const id = g.left[0];
    g = pick(pick(g, "left", id), "right", id);
    expect(g.matched).toEqual([id]);
    expect(g.mistakes).toBe(0);
    expect(g.selected).toBeNull();
    const again = pick(g, "left", id);
    expect(again).toBe(g);
    expect(pick(g, "right", id)).toBe(g);
  });

  it("неверная пара считается ошибкой, сбрасывает выбор и блокирует ввод до очистки", () => {
    let g = game();
    const [a, b] = g.left;
    g = pick(pick(g, "left", a), "right", b);
    expect(g.wrong).toEqual({ left: a, right: b });
    expect(g.selected).toBeNull();
    expect(g.mistakes).toBe(1);
    expect(g.matched).toEqual([]);
    expect(pick(g, "left", a)).toBe(g);
    g = clearWrong(g);
    expect(g.wrong).toBeNull();
    g = pick(pick(g, "left", a), "right", a);
    expect(g.matched).toEqual([a]);
  });

  it("можно начать с правой колонки", () => {
    let g = game();
    const id = g.left[1];
    g = pick(pick(g, "right", id), "left", id);
    expect(g.matched).toEqual([id]);
  });

  it("раунд завершается после последней пары", () => {
    let g = game();
    for (const id of g.left) {
      expect(isDone(g)).toBe(false);
      g = pick(pick(g, "left", id), "right", id);
    }
    expect(isDone(g)).toBe(true);
    expect(g.matched).toHaveLength(PAIRS_ROUND_SIZE);
  });

  it("«Начать заново» оставляет те же пары и обнуляет прогресс и ошибки", () => {
    let g = game();
    const [a, b] = g.left;
    g = clearWrong(pick(pick(g, "left", a), "right", b));
    g = pick(pick(g, "left", b), "right", b);
    const r = restartGame(g, seeded(99));
    expect(r.pairs.map((p) => p.id).sort()).toEqual(g.pairs.map((p) => p.id).sort());
    expect(r.matched).toEqual([]);
    expect(r.mistakes).toBe(0);
    expect(r.wrong).toBeNull();
    r.left.forEach((id, i) => expect(r.right[i]).not.toBe(id));
  });
});
