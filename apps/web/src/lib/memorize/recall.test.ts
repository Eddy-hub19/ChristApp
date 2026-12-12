import { describe, expect, it } from "vitest";
import { compareRecall, normalizeWords } from "./recall";

const T = { accuracy: 0.85, near: 0.65 };
const VERSE = "Ибо так возлюбил Бог мир, что отдал Сына Своего Единородного, дабы всякий верующий в Него, не погиб, но имел жизнь вечную.";

describe("normalizeWords", () => {
  it("игнорирует регистр, знаки препинания, кавычки и лишние пробелы", () => {
    expect(normalizeWords("  «Бог»,   ЕСТЬ любовь! ")).toEqual(["бог", "есть", "любовь"]);
  });
  it("ё и е считаются одной буквой", () => {
    expect(normalizeWords("Её всё")).toEqual(normalizeWords("Ее все"));
  });
  it("дефисы и тире как пробел; апострофы не разрывают слово", () => {
    expect(normalizeWords("кто-то — где-нибудь")).toEqual(["кто", "то", "где", "нибудь"]);
    expect(normalizeWords("м'яч")).toEqual(normalizeWords("мяч").map(() => "мяч"));
    expect(normalizeWords("м’яч")).toEqual(["мяч"]);
  });
});

describe("compareRecall", () => {
  it("точный ответ с другой пунктуацией и регистром - верно", () => {
    const r = compareRecall(VERSE, "ибо так возлюбил бог мир что отдал сына своего единородного дабы всякий верующий в него не погиб но имел жизнь вечную", T);
    expect(r.verdict).toBe("correct");
    expect(r.exact).toBe(true);
    expect(r.words.every((w) => w.ok)).toBe(true);
  });
  it("ё/е не считается ошибкой", () => {
    expect(compareRecall("Всё могу", "все могу", T).verdict).toBe("correct");
  });
  it("одно пропущенное слово в длинном стихе - верно с подсветкой пропуска", () => {
    const r = compareRecall(VERSE, VERSE.replace("вечную", "").replace(".", ""), T);
    expect(r.verdict).toBe("correct");
    expect(r.exact).toBe(false);
    expect(r.words.filter((w) => !w.ok).map((w) => w.word)).toEqual(["вечную."]);
  });
  it("почти верно и неверно по порогам", () => {
    const near = compareRecall("а б в г д е ж з и к", "а б в г д е ж з х х", T); // 8/10 -> между порогами
    expect(near.verdict).toBe("near");
    expect(compareRecall("а б в г д е ж з и к", "а б в г д", T).verdict).toBe("wrong");
    expect(compareRecall(VERSE, "", T).verdict).toBe("wrong");
  });
  it("слова не по порядку не засчитываются, лишние слова снижают точность", () => {
    expect(compareRecall("один два три четыре", "четыре три два один", T).verdict).toBe("wrong");
    expect(compareRecall("один два", "один два три четыре пять шесть", T).verdict).not.toBe("correct");
  });
  it("дефисное слово в эталоне подсвечивается как одно слово показа", () => {
    const r = compareRecall("кто-то пришёл", "кто пришел", T);
    expect(r.words.map((w) => w.word)).toEqual(["кто-то", "пришёл"]);
    expect(r.words[0].ok).toBe(false);
    expect(r.words[1].ok).toBe(true);
  });
});
