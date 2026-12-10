import bank from './questions.json';

export type QuizLang = 'ru' | 'ua' | 'en';
type Loc<T> = Record<QuizLang, T>;

type BankItem = {
  d: 1 | 2;
  q: Loc<string>;
  options: Loc<[string, string, string, string]>;
  answer: number;
};
const BANK = bank as BankItem[];

/** Дуэль на скорость: вопросов за партию, из них сложных. */
export const DUEL_QUESTIONS = 10;
export const DUEL_HARD = 7;
/** Время на вопрос и пауза на показ верного ответа. */
export const QUESTION_MS = 15_000;
export const REVEAL_MS = 2_500;
/** Очки: верный ответ + бонус за скорость (линейно от максимума до нуля за QUESTION_MS). */
export const POINTS_BASE = 100;
export const POINTS_SPEED = 100;
export const IDLE_TTL_MS = 24 * 60 * 60 * 1000;

export type QuizPhase = 'lobby' | 'playing' | 'finished';

type Pick = { choice: number; ms: number };

type Q = {
  q: Loc<string>;
  options: Loc<string[]>;
  answer: number;
};

type Session = {
  roomId: string;
  players: string[];
  phase: QuizPhase;
  ready: Record<string, boolean>;
  present: Record<string, boolean>;
  questions: Q[];
  index: number;
  startedAt: number;
  revealing: boolean;
  picks: Record<string, Pick | undefined>;
  scores: Record<string, number>;
  correct: Record<string, number>;
  /** Суммарное время верных ответов, мс: при равенстве очков побеждает быстрый. */
  timeMs: Record<string, number>;
  timer: ReturnType<typeof setTimeout> | null;
  lastTouch: number;
};

type Emit = (userId: string, event: string, payload: unknown) => void;

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Партия: DUEL_HARD сложных и остальные лёгкие, вперемешку; варианты перемешаны одинаково во всех языках. */
export function buildDuelQuestions(rand: () => number = Math.random): Q[] {
  const hard = shuffle(
    BANK.filter((b) => b.d === 2),
    rand,
  ).slice(0, DUEL_HARD);
  const easy = shuffle(
    BANK.filter((b) => b.d === 1),
    rand,
  ).slice(0, DUEL_QUESTIONS - hard.length);
  return shuffle([...hard, ...easy], rand).map((item) => {
    const order = shuffle([0, 1, 2, 3], rand);
    const pick = (l: QuizLang) => order.map((i) => item.options[l][i]);
    return {
      q: item.q,
      options: { ru: pick('ru'), ua: pick('ua'), en: pick('en') },
      answer: order.indexOf(item.answer),
    };
  });
}

export function pointsFor(ms: number): number {
  const left = Math.max(0, 1 - ms / QUESTION_MS);
  return POINTS_BASE + Math.round(POINTS_SPEED * left);
}

/**
 * Серверная дуэль «Библейская викторина»: оба отвечают на одни и те же вопросы, побеждает набравший больше очков
 * (верно + быстрее). Верный ответ уходит клиентам только после ответа обоих или таймаута; время считает сервер.
 */
export class QuizManager {
  private readonly sessions = new Map<string, Session>();

  constructor(
    private readonly emit: Emit,
    private readonly rng: () => number = Math.random,
    private readonly now: () => number = Date.now,
    /** Партия доиграна до конца (один раз за партию): для статистики побед в профиле. */
    private readonly onFinish?: (result: {
      players: string[];
      winner: string | null;
    }) => void,
  ) {}

  private find(roomId: string, players: [string, string], userId: string) {
    if (!players.includes(userId) || players[0] === players[1]) return null;
    let s = this.sessions.get(roomId);
    if (!s) {
      s = {
        roomId,
        players: [...players],
        phase: 'lobby',
        ready: Object.fromEntries(players.map((p) => [p, false])),
        present: Object.fromEntries(players.map((p) => [p, false])),
        questions: [],
        index: 0,
        startedAt: 0,
        revealing: false,
        picks: {},
        scores: Object.fromEntries(players.map((p) => [p, 0])),
        correct: Object.fromEntries(players.map((p) => [p, 0])),
        timeMs: Object.fromEntries(players.map((p) => [p, 0])),
        timer: null,
        lastTouch: this.now(),
      };
      this.sessions.set(roomId, s);
    }
    s.lastTouch = this.now();
    return s;
  }

  sync(roomId: string, players: [string, string], userId: string) {
    const s = this.find(roomId, players, userId);
    if (!s) return;
    s.present[userId] = true;
    this.broadcast(s);
  }

  setPresence(
    roomId: string,
    players: [string, string],
    userId: string,
    present: boolean,
  ) {
    const s = this.find(roomId, players, userId);
    if (!s || s.present[userId] === present) return;
    s.present[userId] = present;
    this.broadcast(s);
  }

  userDisconnected(userId: string) {
    for (const s of this.sessions.values()) {
      if (s.players.includes(userId) && s.present[userId]) {
        s.present[userId] = false;
        this.broadcast(s);
      }
    }
  }

  /** «Готов» в лобби; после финала повторное «готов» открывает реванш. */
  setReady(
    roomId: string,
    players: [string, string],
    userId: string,
    ready: boolean,
  ) {
    const s = this.find(roomId, players, userId);
    if (!s || s.phase === 'playing') return;
    if (s.phase === 'finished') {
      if (!ready) return;
      this.reset(s);
    }
    s.ready[userId] = ready;
    if (s.players.every((p) => s.ready[p])) this.start(s);
    else this.broadcast(s);
  }

  answer(
    roomId: string,
    players: [string, string],
    userId: string,
    choice: unknown,
  ) {
    const s = this.find(roomId, players, userId);
    if (!s || s.phase !== 'playing' || s.revealing) return;
    if (
      !Number.isInteger(choice) ||
      (choice as number) < 0 ||
      (choice as number) > 3
    )
      return;
    if (s.picks[userId]) return;
    const ms = Math.min(QUESTION_MS, Math.max(0, this.now() - s.startedAt));
    s.picks[userId] = { choice: choice as number, ms };
    if (s.players.every((p) => s.picks[p])) this.reveal(s);
    else this.broadcast(s);
  }

  sweepIdle() {
    const cutoff = this.now() - IDLE_TTL_MS;
    for (const [key, s] of this.sessions) {
      if (s.lastTouch < cutoff) {
        if (s.timer) clearTimeout(s.timer);
        this.sessions.delete(key);
      }
    }
  }

  disposeAll() {
    for (const s of this.sessions.values()) if (s.timer) clearTimeout(s.timer);
    this.sessions.clear();
  }

  // ───────────── ход партии ─────────────

  private reset(s: Session) {
    if (s.timer) clearTimeout(s.timer);
    s.timer = null;
    s.phase = 'lobby';
    s.questions = [];
    s.index = 0;
    s.revealing = false;
    s.picks = {};
    for (const p of s.players) {
      s.ready[p] = false;
      s.scores[p] = 0;
      s.correct[p] = 0;
      s.timeMs[p] = 0;
    }
  }

  private start(s: Session) {
    s.phase = 'playing';
    s.questions = buildDuelQuestions(this.rng);
    s.index = 0;
    this.openQuestion(s);
  }

  private openQuestion(s: Session) {
    s.revealing = false;
    s.picks = {};
    s.startedAt = this.now();
    this.arm(s, QUESTION_MS, () => this.reveal(s));
    this.broadcast(s);
  }

  private arm(s: Session, ms: number, fn: () => void) {
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(fn, ms);
    s.timer.unref?.();
  }

  /** Показ верного ответа: начисляем очки, затем следующий вопрос или финал. */
  private reveal(s: Session) {
    if (s.phase !== 'playing' || s.revealing) return;
    s.revealing = true;
    const q = s.questions[s.index];
    for (const p of s.players) {
      const pick = s.picks[p];
      if (pick && pick.choice === q.answer) {
        s.scores[p] += pointsFor(pick.ms);
        s.correct[p] += 1;
        s.timeMs[p] += pick.ms;
      }
    }
    this.arm(s, REVEAL_MS, () => {
      if (s.index + 1 >= s.questions.length) {
        s.phase = 'finished';
        s.revealing = false;
        s.timer = null;
        for (const p of s.players) s.ready[p] = false;
        try {
          this.onFinish?.({
            players: [...s.players],
            winner: this.winnerOf(s),
          });
        } catch {
          // статистика не должна ломать игру
        }
        this.broadcast(s);
      } else {
        s.index += 1;
        this.openQuestion(s);
      }
    });
    this.broadcast(s);
  }

  private winnerOf(s: Session): string | null {
    const [a, b] = s.players;
    if (s.scores[a] !== s.scores[b]) return s.scores[a] > s.scores[b] ? a : b;
    if (s.correct[a] !== s.correct[b])
      return s.correct[a] > s.correct[b] ? a : b;
    return null;
  }

  private serialize(s: Session) {
    const q = s.phase === 'playing' ? s.questions[s.index] : null;
    const showAnswer = s.revealing && q;
    return {
      roomId: s.roomId,
      players: s.players,
      phase: s.phase,
      ready: s.ready,
      present: s.present,
      index: s.index,
      total: DUEL_QUESTIONS,
      question: q ? { q: q.q, options: q.options } : null,
      questionMs: QUESTION_MS,
      /** Сколько мс осталось на ответ (сервер считает; клиент ориентируется на serverTime). */
      leftMs:
        q && !s.revealing
          ? Math.max(0, QUESTION_MS - (this.now() - s.startedAt))
          : 0,
      answered: Object.fromEntries(
        s.players.map((p) => [p, Boolean(s.picks[p])]),
      ),
      reveal: showAnswer
        ? {
            answer: q.answer,
            picks: Object.fromEntries(
              s.players.map((p) => [
                p,
                s.picks[p]
                  ? {
                      choice: s.picks[p]!.choice,
                      ms: s.picks[p]!.ms,
                      right: s.picks[p]!.choice === q.answer,
                    }
                  : null,
              ]),
            ),
          }
        : null,
      scores: s.scores,
      correct: s.correct,
      winner: s.phase === 'finished' ? this.winnerOf(s) : null,
      serverTime: this.now(),
    };
  }

  /** Свой выбор до раскрытия видит только сам игрок; чужой - лишь факт ответа (answered). */
  private broadcast(s: Session) {
    const base = this.serialize(s);
    for (const p of s.players) {
      const mine = s.picks[p]?.choice ?? null;
      this.emit(p, 'quiz-session', { ...base, myChoice: mine });
    }
  }
}
