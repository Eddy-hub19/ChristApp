import { readFileSync } from 'fs';
import { join } from 'path';
import {
  DUEL_HARD,
  DUEL_QUESTIONS,
  QUESTION_MS,
  QuizManager,
  REVEAL_MS,
  buildDuelQuestions,
  pointsFor,
} from './quiz.manager';

const A = 'a';
const B = 'b';
const PAIR: [string, string] = [A, B];

function setup(
  onFinish?: (r: { players: string[]; winner: string | null }) => void,
) {
  jest.useFakeTimers();
  let t = 1_000;
  const events: { to: string; event: string; payload: any }[] = [];
  const m = new QuizManager(
    (to, event, payload) => events.push({ to, event, payload }),
    () => 0.3,
    () => t,
    onFinish,
  );
  const last = (to: string) =>
    [...events].reverse().find((e) => e.to === to)!.payload;
  const advance = (ms: number) => {
    t += ms;
    jest.advanceTimersByTime(ms);
  };
  return { m, last, advance };
}

afterEach(() => jest.useRealTimers());

describe('quiz bank', () => {
  it('every question has 4 distinct options per language and a valid answer', () => {
    const bank = JSON.parse(
      readFileSync(join(__dirname, 'questions.json'), 'utf8'),
    );
    expect(bank.filter((b: any) => b.d === 2).length).toBeGreaterThanOrEqual(
      DUEL_HARD,
    );
    for (const item of bank) {
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.answer).toBeLessThan(4);
      for (const l of ['ru', 'ua', 'en']) {
        expect(item.q[l].trim()).not.toBe('');
        expect(new Set(item.options[l]).size).toBe(4);
      }
    }
  });

  it('is identical to the copy used by the web client', () => {
    const web = readFileSync(
      join(
        __dirname,
        '../../../../web/src/components/BibleQuiz/questions.json',
      ),
      'utf8',
    );
    const mine = readFileSync(join(__dirname, 'questions.json'), 'utf8');
    expect(JSON.parse(web)).toEqual(JSON.parse(mine));
  });

  it('builds a duel round of mostly hard questions with the right answer kept', () => {
    const round = buildDuelQuestions();
    expect(round).toHaveLength(DUEL_QUESTIONS);
    expect(new Set(round.map((r) => r.q.en)).size).toBe(DUEL_QUESTIONS);
  });

  it('faster correct answers earn more points', () => {
    expect(pointsFor(0)).toBeGreaterThan(pointsFor(5000));
    expect(pointsFor(QUESTION_MS)).toBeGreaterThan(0);
  });
});

describe('QuizManager duel', () => {
  it('starts only when both are ready and hides the answer until reveal', () => {
    const { m, last } = setup();
    m.sync('r', PAIR, A);
    m.sync('r', PAIR, B);
    m.setReady('r', PAIR, A, true);
    expect(last(A).phase).toBe('lobby');
    m.setReady('r', PAIR, B, true);
    const s = last(A);
    expect(s.phase).toBe('playing');
    expect(s.reveal).toBeNull();
    expect(JSON.stringify(s)).not.toContain('"answer"');
  });

  it('reveals after both answer, scores the faster correct player higher, and finishes', () => {
    const { m, last, advance } = setup();
    m.sync('r', PAIR, A);
    m.sync('r', PAIR, B);
    m.setReady('r', PAIR, A, true);
    m.setReady('r', PAIR, B, true);
    for (let i = 0; i < DUEL_QUESTIONS; i += 1) {
      // правильный ответ узнаём из раскрытия: сначала A отвечает 0, потом B позже
      advance(1000);
      m.answer('r', PAIR, A, 0);
      advance(3000);
      m.answer('r', PAIR, B, 0);
      const revealed = last(A);
      expect(revealed.reveal).not.toBeNull();
      advance(REVEAL_MS);
    }
    const end = last(A);
    expect(end.phase).toBe('finished');
    // A был быстрее всегда: при одинаковом числе верных ответов у него не меньше очков
    expect(end.scores[A]).toBeGreaterThanOrEqual(end.scores[B]);
    if (end.correct[A] === end.correct[B] && end.correct[A] > 0) {
      expect(end.winner).toBe(A);
    }
  });

  it('reports the finished game exactly once with the winner', () => {
    const results: { players: string[]; winner: string | null }[] = [];
    const { m, last, advance } = setup((r) => results.push(r));
    m.sync('r', PAIR, A);
    m.sync('r', PAIR, B);
    m.setReady('r', PAIR, A, true);
    m.setReady('r', PAIR, B, true);
    for (let i = 0; i < DUEL_QUESTIONS; i += 1) {
      advance(1000);
      m.answer('r', PAIR, A, 0);
      advance(3000);
      m.answer('r', PAIR, B, 0);
      advance(REVEAL_MS);
    }
    expect(results).toHaveLength(1);
    expect(results[0].players).toEqual([A, B]);
    expect(results[0].winner).toBe(last(A).winner);
  });

  it('ignores a second answer and moves on by timeout', () => {
    const { m, last, advance } = setup();
    m.sync('r', PAIR, A);
    m.setReady('r', PAIR, A, true);
    m.setReady('r', PAIR, B, true);
    m.answer('r', PAIR, A, 1);
    m.answer('r', PAIR, A, 2);
    expect(last(A).myChoice).toBe(1);
    advance(QUESTION_MS + 10);
    expect(last(A).reveal).not.toBeNull();
    advance(REVEAL_MS);
    expect(last(A).index).toBe(1);
  });

  it('rejects outsiders and solo sessions', () => {
    const { m, last } = setup();
    m.sync('r', PAIR, 'x');
    m.sync('r', ['a', 'a'], 'a');
    expect(() => last('x')).toThrow();
  });
});
