import { buildProfileStats, parseBibleProgress } from './profile-stats';

describe('parseBibleProgress', () => {
  it('accepts a valid progress with a last place', () => {
    expect(
      parseBibleProgress({ chapters: 24, lastBook: 'jhn', lastChapter: 3 }),
    ).toEqual({
      chapters: 24,
      lastBook: 'JHN',
      lastChapter: 3,
    });
  });
  it('accepts progress without a place', () => {
    expect(parseBibleProgress({ chapters: 0 })).toEqual({
      chapters: 0,
      lastBook: null,
      lastChapter: null,
    });
  });
  it('rejects nonsense', () => {
    expect(parseBibleProgress(null)).toBeNull();
    expect(parseBibleProgress({ chapters: 1190 })).toBeNull();
    expect(parseBibleProgress({ chapters: -1 })).toBeNull();
    expect(parseBibleProgress({ chapters: 1.5 })).toBeNull();
    expect(
      parseBibleProgress({ chapters: 5, lastBook: 'GENESIS', lastChapter: 1 }),
    ).toBeNull();
    expect(
      parseBibleProgress({ chapters: 5, lastBook: 'GEN', lastChapter: 0 }),
    ).toBeNull();
  });
});

describe('buildProfileStats', () => {
  it('sums kingdoms and takes the furthest chapter', () => {
    const s = buildProfileStats({ bibleChaptersRead: 0, quizGames: 0, quizWins: 0, bibleLastBook: null, bibleLastChapter: null, bibleLastReadAt: null, flockProfile: null }, 0, 0, 0, 0, [
      { chapter: 4, playMs: 1000 },
      { chapter: 9, playMs: 500 },
    ]);
    expect(s.kingdom).toEqual({ kingdoms: 2, chapter: 9, playMs: 1500 });
  });
  const base = {
    bibleChaptersRead: 24,
    quizGames: 9,
    quizWins: 4,
    bibleLastBook: null,
    bibleLastChapter: null,
    bibleLastReadAt: null,
    flockProfile: null,
  };
  it('fills zeros for a user without flock profile or reading place', () => {
    const s = buildProfileStats(base, 7, 12, 3);
    expect(s).toMatchObject({
      streak: 7,
      bibleChapters: 24,
      bibleTotal: 1189,
      bibleLast: null,
      savedVerses: 12,
      friends: 3,
      rubies: 0,
      quiz: { games: 9, wins: 4 },
    });
    expect(s.flock).toEqual({
      games: 0,
      bestMass: 0,
      eaten: 0,
      coliseumWins: 0,
      topMs: 0,
    });
  });
  it('reports memorized verses, never negative, zero by default', () => {
    expect(buildProfileStats(base, 0, 0, 0).memorizedVerses).toBe(0);
    expect(buildProfileStats(base, 0, 0, 0, 7).memorizedVerses).toBe(7);
    expect(buildProfileStats(base, 0, 0, 0, -3).memorizedVerses).toBe(0);
  });
  it('converts bigint topMs to a number', () => {
    const s = buildProfileStats(
      {
        ...base,
        flockProfile: {
          rubies: 42,
          games: 2,
          bestMass: 9,
          eaten: 4,
          coliseumWins: 1,
          topMs: BigInt(65000),
        },
      },
      0,
      0,
      0,
    );
    expect(s.flock.topMs).toBe(65000);
    expect(s.rubies).toBe(42);
  });
  it('exposes the last reading place', () => {
    const at = new Date('2026-12-07T10:00:00Z');
    const s = buildProfileStats(
      {
        ...base,
        bibleLastBook: 'PSA',
        bibleLastChapter: 23,
        bibleLastReadAt: at,
      },
      0,
      0,
      0,
    );
    expect(s.bibleLast).toEqual({
      book: 'PSA',
      chapter: 23,
      at: at.toISOString(),
    });
  });
});
