/** Tutorial Engine: чистые переходы состояния, без React и сети. Вызывается из тика HUD, своего цикла нет. */
import { INTRO_ID, TUTORIALS, tutorialById } from "./catalog";
import type { Facts, Progress, Step, Tutorial } from "./types";

export interface EngineState {
  progress: Progress;
  /** Факты на начало текущего шага: действие засчитывается только после этого момента. */
  base: Facts | null;
  /** Индекс просматриваемого шага («Назад»), null - текущий. */
  look: number | null;
  /** Повторный просмотр из справочника: прогресс не меняется. */
  replay: { id: string; step: number; base?: Facts } | null;
}

export const createEngine = (progress: Progress): EngineState => ({ progress, base: null, look: null, replay: null });

const add = (list: string[], id: string) => (list.includes(id) ? list : [...list, id]);

export interface View {
  tutorial: Tutorial;
  step: Step;
  index: number;
  total: number;
  /** Ждём действия игрока: «Далее» недоступна (в повторе шаг можно пропустить). */
  waiting: boolean;
  canBack: boolean;
  replay: boolean;
  last: boolean;
}

const againDone = (step: Step) => step.again?.done ?? step.done;

/** В повторе задание даётся, только если его можно выполнить заново: построенное уже не построить. */
const repeatable = (step: Step, base?: Facts) => {
  const done = againDone(step);
  return !!done && (!base || !done(base, base));
};

export function viewOf(s: EngineState): View | null {
  if (s.replay) {
    const t = tutorialById(s.replay.id);
    if (!t) return null;
    const index = Math.min(s.replay.step, t.steps.length - 1);
    return { tutorial: t, step: t.steps[index], index, total: t.steps.length, waiting: repeatable(t.steps[index], s.replay.base), canBack: index > 0, replay: true, last: index === t.steps.length - 1 };
  }
  const t = tutorialById(s.progress.active);
  if (!t || !s.base) return null;
  const current = Math.min(s.progress.step, t.steps.length - 1);
  const index = Math.min(s.look ?? current, current);
  const step = t.steps[index];
  return { tutorial: t, step, index, total: t.steps.length, waiting: index === current && !!step.done, canBack: index > 0, replay: false, last: index === t.steps.length - 1 };
}

/** Переход к следующему шагу (пропуская неприменимые); за последним туториал считается пройденным. */
function advance(s: EngineState, t: Tutorial, facts: Facts, from: number): EngineState {
  let step = from;
  while (step < t.steps.length && t.steps[step].when && !t.steps[step].when!(facts)) step++;
  const p = s.progress;
  if (step >= t.steps.length) return { ...s, look: null, base: null, progress: { ...p, done: add(p.done, t.id), skipped: p.skipped.filter((x) => x !== t.id), active: null, step: 0 } };
  return { ...s, look: null, base: facts, progress: { ...p, step } };
}

const known = (p: Progress, id: string) => p.done.includes(id) || p.skipped.includes(id) || p.seen.includes(id);

function begin(s: EngineState, t: Tutorial, facts: Facts): EngineState {
  return advance({ ...s, progress: { ...s.progress, seen: add(s.progress.seen, t.id), active: t.id, step: 0 } }, t, facts, 0);
}

export interface TickOpts {
  /** Учебная поляна: идёт только «Глава 0». */
  training: boolean;
  /** Сейчас не время для новых объяснений (диалог сюжета, карта, финал). */
  busy?: boolean;
  /** Режим тестировщика: «Главу 0» можно смотреть и в обычном королевстве. */
  tester?: boolean;
}

export function tick(s: EngineState, f: Facts, o: TickOpts): EngineState {
  if (s.replay) {
    const { base, step } = s.replay;
    if (!base) return { ...s, replay: { ...s.replay, base: f } };
    const current = tutorialById(s.replay.id)?.steps[step];
    return current && repeatable(current, base) && againDone(current)!(f, base) ? next(s, f) : s;
  }
  const p = s.progress;
  if (o.training) {
    if (p.done.includes(INTRO_ID) || p.skipped.includes(INTRO_ID)) return s;
    if (p.active !== INTRO_ID) return begin(s, tutorialById(INTRO_ID)!, f);
  }
  const t = tutorialById(p.active);
  if (t) {
    // учебная глава прервана (вышли с поляны): не тащим её в настоящее королевство
    if (!o.training && !o.tester && t.id === INTRO_ID) return { ...s, base: null, progress: { ...p, active: null, step: 0 } };
    if (!s.base) {
      // вход в игру или переподключение: шаг восстанавливается, отсчёт действия начинается заново
      if (!o.training && !t.unlock(f)) return { ...s, progress: { ...p, active: null, step: 0, seen: p.seen.filter((x) => x !== t.id) } };
      return advance(s, t, f, p.step);
    }
    const step = t.steps[p.step];
    if (!step) return advance(s, t, f, t.steps.length);
    if ((step.done && step.done(f, s.base)) || (step.when && !step.when(f))) return advance(s, t, f, p.step + 1);
    return s;
  }
  if (p.active) return { ...s, progress: { ...p, active: null, step: 0 } };
  if (o.training || o.busy || !p.hints) return s;
  const fresh = TUTORIALS.find((q) => q.id !== INTRO_ID && !known(p, q.id) && q.unlock(f));
  return fresh ? begin(s, fresh, f) : s;
}

/** Старое сохранение без записи об обучении: всё уже доступное помечаем знакомым, чтобы не засыпать подсказками. */
export function seedKnown(p: Progress, f: Facts): Progress {
  if (f.chapter <= 1) return p;
  const ids = TUTORIALS.filter((t) => t.id !== INTRO_ID && t.unlock(f)).map((t) => t.id);
  return { ...p, seen: [...new Set([...p.seen, ...ids])], skipped: add(p.skipped, INTRO_ID) };
}

export function next(s: EngineState, f: Facts): EngineState {
  if (s.replay) {
    const t = tutorialById(s.replay.id);
    return t && s.replay.step + 1 < t.steps.length ? { ...s, replay: { id: t.id, step: s.replay.step + 1 } } : { ...s, replay: null };
  }
  const t = tutorialById(s.progress.active);
  if (!t) return s;
  if (s.look !== null && s.look < s.progress.step) return { ...s, look: s.look + 1 >= s.progress.step ? null : s.look + 1 };
  // шаг с действием кнопкой не проходится
  if (t.steps[s.progress.step]?.done) return s;
  return advance(s, t, f, s.progress.step + 1);
}

export function back(s: EngineState): EngineState {
  if (s.replay) return { ...s, replay: { id: s.replay.id, step: Math.max(0, s.replay.step - 1) } };
  return { ...s, look: Math.max(0, (s.look ?? s.progress.step) - 1) };
}

export type SkipKind = "this" | "intro" | "all";

/** Пропуск меняет только прогресс обучения: задания, награды и мир не трогаются. */
export function skip(s: EngineState, kind: SkipKind): EngineState {
  if (s.replay) return { ...s, replay: null };
  let p = s.progress;
  const active = p.active;
  if (active) p = { ...p, skipped: add(p.skipped, active), active: null, step: 0 };
  if (kind === "intro") p = { ...p, skipped: add(p.skipped, INTRO_ID) };
  if (kind === "all") p = { ...p, hints: false };
  return { ...s, base: null, look: null, progress: p };
}

export const replay = (s: EngineState, id: string): EngineState => (tutorialById(id) ? { ...s, replay: { id, step: 0 } } : s);

export const setHints = (s: EngineState, hints: boolean): EngineState => ({ ...s, progress: { ...s.progress, hints } });

/** Справочник: только то, что игрок уже встречал или что открыто сейчас (без спойлеров). */
export function available(p: Progress, f: Facts | null): Tutorial[] {
  return TUTORIALS.filter((t) => t.id === INTRO_ID || known(p, t.id) || p.active === t.id || (!!f && t.unlock(f)));
}

/** Новая учебная поляна: её ещё не трогали, поэтому «Глава 0» начинается с первого шага. */
export const restartIntro = (s: EngineState): EngineState =>
  s.progress.active === INTRO_ID ? { ...s, base: null, look: null, progress: { ...s.progress, step: 0 } } : s;

export const introPending = (p: Progress) => p.hints && !p.done.includes(INTRO_ID) && !p.skipped.includes(INTRO_ID);
