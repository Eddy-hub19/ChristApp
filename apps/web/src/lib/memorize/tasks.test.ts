import { describe, expect, it } from "vitest";
import { buildCloze, buildGuessRef, buildOrder, firstLetters, isOrderCorrect, makeRng, numberOptions, pickTask, shuffle } from "./tasks";

const TEXT = "Господь - Пастырь мой; я ни в чем не буду нуждаться. Он покоит меня на злачных пажитях.";

describe("buildCloze", () => {
  it("скрытые слова входят в варианты, слов не теряется, пропуски по порядку", () => {
    for (let seed = 1; seed < 30; seed++) {
      const c = buildCloze(TEXT, 1, makeRng(seed));
      expect(c.blanks.length).toBeGreaterThanOrEqual(1);
      expect(c.blanks).toEqual([...c.blanks].sort((a, b) => a - b));
      expect(c.answers).toEqual(c.blanks.map((i) => c.words[i]));
      for (const a of c.answers) expect(c.options).toContain(a);
      expect(c.options.length).toBeLessThanOrEqual(c.answers.length + 2);
    }
  });
  it("с ростом ступени скрывается не меньше слов", () => {
    expect(buildCloze(TEXT, 5, makeRng(3)).blanks.length).toBeGreaterThanOrEqual(buildCloze(TEXT, 0, makeRng(3)).blanks.length);
  });
  it("короткий стих: скрывается хотя бы одно слово", () => {
    expect(buildCloze("Иисус заплакал.", 0, makeRng(1)).blanks.length).toBe(1);
  });
});

describe("buildOrder", () => {
  it("перемешивание не теряет и не дублирует слова и отличается от исходного", () => {
    for (let seed = 1; seed < 30; seed++) {
      const { words, shuffled } = buildOrder(TEXT, makeRng(seed));
      expect([...shuffled].sort()).toEqual([...words].sort());
      expect(shuffled).not.toEqual(words);
    }
  });
  it("проверка порядка терпима к пунктуации и регистру", () => {
    const { words } = buildOrder("Бог есть любовь.", makeRng(1));
    expect(isOrderCorrect(words, ["бог", "есть", "любовь"])).toBe(true);
    expect(isOrderCorrect(words, ["есть", "бог", "любовь"])).toBe(false);
    expect(isOrderCorrect(words, ["бог", "есть"])).toBe(false);
  });
});

describe("firstLetters / pickTask / shuffle", () => {
  it("первые буквы слов, знаки препинания пропускаются", () => {
    expect(firstLetters("«Бог» есть любовь.")).toEqual(["Б", "е", "л"]);
  });
  it("задание по ступени из конфига; ручной выбор главнее", () => {
    const cfg = { 0: ["read" as const], 3: ["order" as const] };
    expect(pickTask(0, cfg as never, makeRng(1))).toBe("read");
    expect(pickTask(5, cfg as never, makeRng(1))).toBe("order");
    expect(pickTask(0, cfg as never, makeRng(1), "write")).toBe("write");
  });
  it("shuffle не меняет исходный массив", () => {
    const a = [1, 2, 3, 4];
    shuffle(a, makeRng(2));
    expect(a).toEqual([1, 2, 3, 4]);
  });
});

describe("угадай ссылку", () => {
  it("числовые варианты уникальны, в пределах и содержат правильный", () => {
    for (let seed = 1; seed < 30; seed++) {
      const o = numberOptions(3, 12, makeRng(seed));
      expect(new Set(o).size).toBe(o.length);
      expect(o).toContain(3);
      expect(o.every((n) => n >= 1 && n <= 12)).toBe(true);
    }
    expect(numberOptions(1, 1, makeRng(1))).toEqual([1]);
  });
  it("книги: 4 разных, среди них правильная, названия на языке интерфейса", () => {
    const t = buildGuessRef({ bookId: "JHN", chapter: 3, verseStart: 16 }, "ru", makeRng(5));
    expect(t.bookOptions).toHaveLength(4);
    expect(new Set(t.bookOptions.map((b) => b.id)).size).toBe(4);
    expect(t.bookOptions.find((b) => b.id === "JHN")?.name).toBe("Иоанна");
    expect(t.chapterOptions).toContain(3);
    expect(t.verseOptions).toContain(16);
  });
});
