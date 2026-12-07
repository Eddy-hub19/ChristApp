import { describe, expect, it } from "vitest";
import { QUIZ_QUESTIONS, QUIZ_ROUND_HARD, QUIZ_ROUND_SIZE, buildQuizRound, type QuizLang } from "./quizData";

const LANGS: QuizLang[] = ["ru", "ua", "en"];

describe("quizData", () => {
  it("has enough questions with a valid answer index and 4 options in each language", () => {
    expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(QUIZ_ROUND_SIZE);
    for (const item of QUIZ_QUESTIONS) {
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.answer).toBeLessThan(4);
      for (const lang of LANGS) {
        expect(item.q[lang].trim()).not.toBe("");
        expect(new Set(item.options[lang]).size).toBe(4);
      }
    }
  });

  it("has hard questions and each round mixes them in", () => {
    expect(QUIZ_QUESTIONS.filter((item) => item.d === 2).length).toBeGreaterThanOrEqual(QUIZ_ROUND_HARD);
    for (const lang of LANGS) expect(buildQuizRound(lang).filter((r) => r.hard)).toHaveLength(QUIZ_ROUND_HARD);
  });

  it("builds a round with unique questions and the correct answer kept after shuffling", () => {
    for (const lang of LANGS) {
      const round = buildQuizRound(lang);
      expect(round).toHaveLength(QUIZ_ROUND_SIZE);
      expect(new Set(round.map((r) => r.q)).size).toBe(QUIZ_ROUND_SIZE);
      for (const r of round) {
        const source = QUIZ_QUESTIONS.find((item) => item.q[lang] === r.q)!;
        expect(r.options[r.answer]).toBe(source.options[lang][source.answer]);
      }
    }
  });
});
