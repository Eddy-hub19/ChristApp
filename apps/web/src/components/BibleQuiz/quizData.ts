import bank from "./questions.json";

export type QuizLang = "ru" | "ua" | "en";

/** Вопрос викторины: варианты в одном порядке для всех языков, `answer` - индекс верного. */
export type QuizQuestion = {
  q: Record<QuizLang, string>;
  options: Record<QuizLang, [string, string, string, string]>;
  answer: number;
  /** 1 - лёгкий, 2 - сложный. */
  d: 1 | 2;
};

/** Банк: `d` 1 - лёгкие, 2 - сложные. Копия лежит на сервере (backend/src/chat/quiz/questions.json), совпадение проверяет тест бэкенда. */
export const QUIZ_QUESTIONS: readonly QuizQuestion[] = bank as QuizQuestion[];

export const QUIZ_ROUND_SIZE = 20;
/** Из них сложных в одиночной партии. */
export const QUIZ_ROUND_HARD = 10;

export type QuizRound = { q: string; options: string[]; answer: number; hard: boolean };

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Партия: лёгкие и сложные вопросы вперемешку без повторов, варианты ответов перемешаны. */
export function buildQuizRound(lang: QuizLang, rand: () => number = Math.random): QuizRound[] {
  const hard = shuffle(QUIZ_QUESTIONS.filter((item) => item.d === 2), rand).slice(0, QUIZ_ROUND_HARD);
  const easy = shuffle(QUIZ_QUESTIONS.filter((item) => item.d === 1), rand).slice(0, QUIZ_ROUND_SIZE - hard.length);
  return shuffle([...hard, ...easy], rand).map((item) => {
    const order = shuffle([0, 1, 2, 3], rand);
    return {
      q: item.q[lang],
      options: order.map((i) => item.options[lang][i]),
      answer: order.indexOf(item.answer),
      hard: item.d === 2,
    };
  });
}

/** Итог партии: победа / поражение / ничья и подходящая мотивация. */
export function duelOutcome(state: { winner: string | null }, userId: string): "win" | "lose" | "draw" {
  if (!state.winner) return "draw";
  return state.winner === userId ? "win" : "lose";
}
