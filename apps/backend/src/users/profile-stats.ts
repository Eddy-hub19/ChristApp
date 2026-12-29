/** Всего глав в протестантском каноне: потолок для присланного клиентом прогресса. */
export const MAX_BIBLE_CHAPTERS = 1189;
const BOOK_RE = /^[A-Z0-9]{3}$/;

export type BibleProgressInput = {
  chapters: number;
  lastBook: string | null;
  lastChapter: number | null;
};

/** Проверка тела `POST /users/me/bible-progress`; null - некорректно. Число глав - целое 0..1189, место - код USFM + глава 1..200. */
export function parseBibleProgress(body: unknown): BibleProgressInput | null {
  if (!body || typeof body !== 'object') return null;
  const { chapters, lastBook, lastChapter } = body as Record<string, unknown>;
  if (
    typeof chapters !== 'number' ||
    !Number.isInteger(chapters) ||
    chapters < 0 ||
    chapters > MAX_BIBLE_CHAPTERS
  ) {
    return null;
  }
  if (lastBook === undefined || lastBook === null) {
    return { chapters, lastBook: null, lastChapter: null };
  }
  const book =
    typeof lastBook === 'string' ? lastBook.trim().toUpperCase() : '';
  if (!BOOK_RE.test(book)) return null;
  if (
    typeof lastChapter !== 'number' ||
    !Number.isInteger(lastChapter) ||
    lastChapter < 1 ||
    lastChapter > 200
  ) {
    return null;
  }
  return { chapters, lastBook: book, lastChapter };
}

export type ProfileStats = {
  streak: number;
  bibleChapters: number;
  bibleTotal: number;
  bibleLast: { book: string; chapter: number; at: string } | null;
  savedVerses: number;
  /** Выучено стихов (карточки заучивания в статусе «выучен», диапазон считается по числу стихов). */
  memorizedVerses: number;
  friends: number;
  /** Баланс рубінів: показується в профілі кожного. */
  rubies: number;
  /** «Библейская викторина»: доигранных партий и побед. */
  quiz: { games: number; wins: number };
  flock: {
    games: number;
    bestMass: number;
    eaten: number;
    coliseumWins: number;
    /** Сколько миллисекунд человек провёл на вершине арены за всё время. */
    topMs: number;
  };
  /** «Королевство отары»: сколько королевств, самая дальняя глава и время в игре по всем. */
  kingdom: { kingdoms: number; chapter: number; playMs: number };
};

type StatsRow = {
  quizGames: number;
  quizWins: number;
  bibleChaptersRead: number;
  bibleLastBook: string | null;
  bibleLastChapter: number | null;
  bibleLastReadAt: Date | null;
  flockProfile: {
    rubies: number;
    games: number;
    bestMass: number;
    eaten: number;
    coliseumWins: number;
    topMs: bigint | number;
  } | null;
};

/** Публичная сводка профиля из строки пользователя и посчитанных отдельно серии, стихов и друзей. */
export function buildProfileStats(
  row: StatsRow,
  streak: number,
  savedVerses: number,
  friends: number,
  memorizedVerses = 0,
  kingdoms: readonly { chapter: number; playMs: number }[] = [],
): ProfileStats {
  const last =
    row.bibleLastBook && row.bibleLastChapter && row.bibleLastReadAt
      ? {
          book: row.bibleLastBook,
          chapter: row.bibleLastChapter,
          at: row.bibleLastReadAt.toISOString(),
        }
      : null;
  const f = row.flockProfile;
  return {
    streak,
    bibleChapters: Math.min(
      MAX_BIBLE_CHAPTERS,
      Math.max(0, row.bibleChaptersRead),
    ),
    bibleTotal: MAX_BIBLE_CHAPTERS,
    bibleLast: last,
    savedVerses,
    memorizedVerses: Math.max(0, memorizedVerses),
    friends,
    rubies: Math.max(0, f?.rubies ?? 0),
    quiz: {
      games: Math.max(0, row.quizGames),
      wins: Math.max(0, row.quizWins),
    },
    flock: {
      games: f?.games ?? 0,
      bestMass: f?.bestMass ?? 0,
      eaten: f?.eaten ?? 0,
      coliseumWins: f?.coliseumWins ?? 0,
      topMs: Number(f?.topMs ?? 0),
    },
    kingdom: {
      kingdoms: kingdoms.length,
      chapter: kingdoms.reduce((max, k) => Math.max(max, k.chapter), 0),
      playMs: kingdoms.reduce((sum, k) => sum + k.playMs, 0),
    },
  };
}
