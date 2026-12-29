export type TaskTrigger = 'schedule' | 'startup' | 'manual';

export type TaskRun = { at: number; durationMs: number; ok: boolean; error: string | null; trigger: TaskTrigger };

export type TaskState = {
  id: string;
  intervalMs: number;
  /** Задачу можно безопасно запустить вручную. */
  manual: boolean;
  running: boolean;
  stopped: boolean;
  /** Почему задача не запланирована в этом процессе (например, не настроено хранилище). */
  unavailable: string | null;
  nextRunAt: number | null;
  lastRunAt: number | null;
  lastDurationMs: number | null;
  lastOk: boolean | null;
  lastSuccessAt: number | null;
  lastError: string | null;
  lastErrorAt: number | null;
  runs: number;
  successes: number;
  failures: number;
  /** Последние запуски, новые первыми. */
  history: TaskRun[];
};

export type TaskStatus = 'running' | 'stopped' | 'unavailable' | 'pending' | 'error' | 'overdue' | 'ok';

export type RunNowResult = 'started' | 'busy' | 'unknown' | 'not_allowed';

export type ScheduleOptions = {
  /** Первый запуск после старта, мс (0 - сразу). Без значения первый запуск через интервал. */
  firstRunMs?: number;
  manual?: boolean;
};

export const TASK_HISTORY_LIMIT = 20;

export function taskStatus(t: TaskState, now: number): TaskStatus {
  if (t.unavailable) return 'unavailable';
  if (t.running) return 'running';
  if (t.stopped) return 'stopped';
  if (t.lastOk === false) return 'error';
  if (t.nextRunAt !== null && now - t.nextRunAt > t.intervalMs * 2 + 10_000) return 'overdue';
  return t.lastRunAt === null ? 'pending' : 'ok';
}

type Entry = {
  state: TaskState;
  fn: (() => unknown) | null;
  /** Ошибка, о которой задача сообщила сама во время текущего запуска. */
  reported: string | null;
};

export type SavedTask = Pick<TaskState, 'runs' | 'successes' | 'failures' | 'lastRunAt' | 'lastDurationMs' | 'lastOk' | 'lastSuccessAt' | 'lastError' | 'lastErrorAt' | 'history'>;

/** Прибавляет прошлое к текущему: свежие значения (этого запуска процесса) важнее сохранённых. */
function merge(s: TaskState, old: SavedTask) {
  s.runs += old.runs;
  s.successes += old.successes;
  s.failures += old.failures;
  s.lastRunAt ??= old.lastRunAt;
  s.lastDurationMs ??= old.lastDurationMs;
  s.lastOk ??= old.lastOk;
  s.lastSuccessAt ??= old.lastSuccessAt;
  s.lastError ??= old.lastError;
  s.lastErrorAt ??= old.lastErrorAt;
  const known = new Set(s.history.map((r) => r.at));
  s.history = [...s.history, ...old.history.filter((r) => !known.has(r.at))].sort((a, b) => b.at - a.at).slice(0, TASK_HISTORY_LIMIT);
}

/** Только тип ошибки: в тексте могут быть данные пользователей. */
const kindOf = (e: unknown) => (e instanceof Error ? e.constructor.name : 'Error');

/**
 * Планировщик и реестр фоновых задач процесса: когда задача запускалась, чем закончилась, когда следующий запуск.
 * Один запуск задачи одновременно: пока идёт предыдущий, ни по расписанию, ни вручную новый не начинается.
 * Только память процесса: после перезапуска история начинается заново.
 */
export class BackgroundTasks {
  private readonly tasks = new Map<string, Entry>();
  /** Куда сохранять запуски; до подключения они копятся в `unsaved`. */
  private sink: ((state: TaskState, run: TaskRun) => void) | null = null;
  private unsaved: Array<[string, TaskRun]> = [];
  private saved = new Map<string, SavedTask>();

  /** Подключить хранилище: накопленное до этого (запуски при старте) уходит в него сразу. */
  persistTo(sink: (state: TaskState, run: TaskRun) => void) {
    this.sink = sink;
    // счётчики берём текущие (уже с восстановленным прошлым), а не на момент запуска - иначе старое затрётся
    for (const [id, run] of this.unsaved) {
      const e = this.tasks.get(id);
      if (e) sink({ ...e.state, history: [] }, run);
    }
    this.unsaved = [];
  }

  /** Счётчики и история прошлых запусков процесса (до перезапуска). */
  restore(id: string, saved: SavedTask) {
    const e = this.tasks.get(id);
    if (e) merge(e.state, saved);
    else this.saved.set(id, saved);
  }

  private entry(id: string, intervalMs: number): Entry {
    let e = this.tasks.get(id);
    if (!e) {
      e = {
        fn: null,
        reported: null,
        state: {
          id, intervalMs, manual: false, running: false, stopped: false, unavailable: null, nextRunAt: null,
          lastRunAt: null, lastDurationMs: null, lastOk: null, lastSuccessAt: null, lastError: null, lastErrorAt: null,
          runs: 0, successes: 0, failures: 0, history: [],
        },
      };
      this.tasks.set(id, e);
      const saved = this.saved.get(id);
      if (saved) merge(e.state, saved);
      this.saved.delete(id);
    }
    e.state.intervalMs = intervalMs;
    return e;
  }

  /** Ставит задачу на расписание и возвращает функцию остановки (таймеры не держат процесс). */
  schedule(id: string, intervalMs: number, fn: () => unknown, opts: ScheduleOptions = {}): () => void {
    const e = this.entry(id, intervalMs);
    const s = e.state;
    e.fn = fn;
    s.manual = opts.manual ?? false;
    s.stopped = false;
    s.unavailable = null;

    let first: ReturnType<typeof setTimeout> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const startInterval = () => {
      s.nextRunAt = Date.now() + intervalMs;
      timer = setInterval(() => {
        s.nextRunAt = Date.now() + intervalMs;
        void this.execute(e, 'schedule');
      }, intervalMs);
      timer.unref?.();
    };

    if (opts.firstRunMs === 0) {
      startInterval();
      void this.execute(e, 'startup');
    } else if (opts.firstRunMs !== undefined) {
      s.nextRunAt = Date.now() + opts.firstRunMs;
      first = setTimeout(() => {
        startInterval();
        void this.execute(e, 'startup');
      }, opts.firstRunMs);
      first.unref?.();
    } else {
      startInterval();
    }

    return () => {
      if (first) clearTimeout(first);
      if (timer) clearInterval(timer);
      first = timer = null;
      s.stopped = true;
      s.nextRunAt = null;
    };
  }

  /** Задача известна, но в этом процессе не запускается. */
  markUnavailable(id: string, intervalMs: number, reason: string) {
    this.entry(id, intervalMs).state.unavailable = reason;
  }

  /**
   * Задачи сами перехватывают свои ошибки (чтобы не ронять процесс), поэтому сообщают о них здесь.
   * Вне запуска по реестру (тот же метод вызван из игрового кода) вызов ничего не делает.
   */
  fail(id: string, error: unknown) {
    const e = this.tasks.get(id);
    if (e?.state.running) e.reported = kindOf(error);
  }

  runNow(id: string): RunNowResult {
    const e = this.tasks.get(id);
    if (!e) return 'unknown';
    if (!e.state.manual || !e.fn || e.state.stopped || e.state.unavailable) return 'not_allowed';
    if (e.state.running) return 'busy';
    void this.execute(e, 'manual');
    return 'started';
  }

  private async execute(e: Entry, trigger: TaskTrigger): Promise<void> {
    const s = e.state;
    if (s.running || !e.fn) return;
    s.running = true;
    e.reported = null;
    const t0 = Date.now();
    let error: string | null = null;
    try {
      await e.fn();
    } catch (err) {
      error = kindOf(err);
    }
    error ??= e.reported;
    const durationMs = Date.now() - t0;
    s.running = false;
    s.runs++;
    s.lastRunAt = t0;
    s.lastDurationMs = durationMs;
    s.lastOk = error === null;
    if (error === null) {
      s.successes++;
      s.lastSuccessAt = t0;
    } else {
      s.failures++;
      s.lastError = error;
      s.lastErrorAt = Date.now();
    }
    const run: TaskRun = { at: t0, durationMs, ok: error === null, error, trigger };
    s.history = [run, ...s.history].slice(0, TASK_HISTORY_LIMIT);
    if (this.sink) this.sink({ ...s, history: [] }, run);
    else if (this.unsaved.length < 100) this.unsaved.push([s.id, run]);
  }

  snapshot(): TaskState[] {
    return [...this.tasks.values()].map(({ state }) => ({ ...state, history: [...state.history] }));
  }
}

export const backgroundTasks = new BackgroundTasks();
