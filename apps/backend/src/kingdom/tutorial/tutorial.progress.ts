/** Личный прогресс обучения: только то, что клиенту разрешено сохранить. Наград и рубинов здесь нет. */
export interface TutorialProgress {
  done: string[];
  skipped: string[];
  seen: string[];
  active: string | null;
  step: number;
  hints: boolean;
}

export const EMPTY_TUTORIAL: TutorialProgress = { done: [], skipped: [], seen: [], active: null, step: 0, hints: true };

const ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const MAX_IDS = 200;
const MAX_STEP = 50;

const ids = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID_RE.test(x)))].slice(0, MAX_IDS) : [];

export function sanitizeProgress(raw: unknown): TutorialProgress {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const active = typeof o.active === 'string' && ID_RE.test(o.active) ? o.active : null;
  const step = typeof o.step === 'number' && Number.isInteger(o.step) ? Math.max(0, Math.min(MAX_STEP, o.step)) : 0;
  return { done: ids(o.done), skipped: ids(o.skipped), seen: ids(o.seen), active, step: active ? step : 0, hints: o.hints !== false };
}
