import { DOODLE_MAX_CLIMB_PER_SEC, DOODLE_RUBY_RUN_CAP, DOODLE_WIN_SCORE, DoodleRunTracker } from './doodle-rewards';

describe('DoodleRunTracker', () => {
  it('pays rubies once per collected gem and caps them per run', () => {
    const t = new DoodleRunTracker();
    let now = 1_000_000;
    expect(t.update('u', 0, 0, true, now).newRubies).toBe(0);
    now += 1000;
    expect(t.update('u', 300, 2, true, now).newRubies).toBe(2);
    now += 1000;
    expect(t.update('u', 500, 2, true, now).newRubies).toBe(0);
    now += 1000;
    expect(t.update('u', 1000, 99, true, now).newRubies).toBe(Math.min(DOODLE_RUBY_RUN_CAP, 26) - 2);
  });

  it('gives the win only for a plausible climb, once per run', () => {
    const t = new DoodleRunTracker();
    let now = 5_000_000;
    t.update('u', 0, 0, true, now);
    let score = 0;
    let wins = 0;
    // 150 очков в секунду - реалистично; 50 000 за ~333 с
    for (let i = 0; i < 400 && wins === 0; i++) {
      now += 1000;
      score += 150;
      if (t.update('u', score, 0, true, now).win) wins++;
    }
    expect(score).toBeGreaterThanOrEqual(DOODLE_WIN_SCORE);
    expect(wins).toBe(1);
    now += 1000;
    expect(t.update('u', score + 150, 0, true, now).win).toBe(false);
  });

  it('rejects an impossible climb (cheat) - no rubies, no win', () => {
    const t = new DoodleRunTracker();
    const now = 9_000_000;
    t.update('c', 0, 0, true, now);
    const r = t.update('c', DOODLE_WIN_SCORE, 50, true, now + 1000);
    expect(r).toEqual({ newRubies: 0, win: false });
    expect(DOODLE_MAX_CLIMB_PER_SEC).toBeGreaterThan(0);
  });

  it('starts a new run after death', () => {
    const t = new DoodleRunTracker();
    let now = 1;
    t.update('u', 0, 0, true, now);
    now += 1000;
    t.update('u', 400, 1, false, now);
    now += 1000;
    expect(t.update('u', 10, 1, true, now).newRubies).toBe(1);
  });
});
