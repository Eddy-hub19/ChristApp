/**
 * Doodle: проверка наград. Счёт и кристаллы приходят от клиента, поэтому сервер им не верит на слово:
 * следит за темпом подъёма и числом кристаллов и выдаёт награду только за правдоподобный забег.
 */
export const DOODLE_WIN_SCORE = 50_000;
export const DOODLE_WIN_EMERALDS = 3;
/** Быстрее этого (очков в секунду) подняться нельзя: обычный прыжок ~120/с, пружина ~230/с. */
export const DOODLE_MAX_CLIMB_PER_SEC = 300;
/** Кристаллов за один забег и за сутки (рубин за кристалл). */
export const DOODLE_RUBY_RUN_CAP = 20;
export const DOODLE_RUBY_DAILY_CAP = 30;

type Run = { startAt: number; lastAt: number; lastScore: number; paidRubies: number; won: boolean; dead: boolean; suspicious: boolean };

export class DoodleRunTracker {
  private readonly runs = new Map<string, Run>();

  /** Новое состояние игрока; возвращает, сколько рубинов доплатить и выиграл ли он изумруды. */
  update(userId: string, score: number, rubies: number, alive: boolean, now: number): { newRubies: number; win: boolean } {
    let run = this.runs.get(userId);
    // новый забег: первая весть, после смерти или счёт «обнулился»
    if (!run || run.dead || (score < 100 && run.lastScore > 300)) {
      run = { startAt: now, lastAt: now, lastScore: 0, paidRubies: 0, won: false, dead: false, suspicious: false };
      this.runs.set(userId, run);
    }
    const dt = Math.max(0, now - run.lastAt) / 1000;
    // рост счёта быстрее физически возможного (с запасом на лаг) — забег не награждается
    if (score > run.lastScore + DOODLE_MAX_CLIMB_PER_SEC * (dt + 1) + 400) run.suspicious = true;
    run.lastAt = now;
    run.lastScore = Math.max(run.lastScore, score);
    if (!alive) run.dead = true;
    if (run.suspicious) return { newRubies: 0, win: false };
    const limit = Math.min(DOODLE_RUBY_RUN_CAP, Math.floor(score / 40) + 1);
    const claimed = Math.max(0, Math.min(Math.floor(rubies) || 0, limit));
    const newRubies = Math.max(0, claimed - run.paidRubies);
    run.paidRubies += newRubies;
    const elapsedSec = (now - run.startAt) / 1000;
    const win = !run.won && score >= DOODLE_WIN_SCORE && elapsedSec >= score / DOODLE_MAX_CLIMB_PER_SEC;
    if (win) run.won = true;
    return { newRubies, win };
  }

  drop(userId: string) {
    this.runs.delete(userId);
  }
}
