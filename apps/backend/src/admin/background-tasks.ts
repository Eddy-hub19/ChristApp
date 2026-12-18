export type TaskState = {
  id: string;
  intervalMs: number;
  lastRunAt: number | null;
  lastDurationMs: number | null;
  lastOk: boolean | null;
  lastError: string | null;
  lastErrorAt: number | null;
  runs: number;
  failures: number;
};

/** Реестр фоновых задач процесса: когда задача запускалась в последний раз и чем закончилась. Только память, без данных пользователей. */
class BackgroundTasks {
  private readonly tasks = new Map<string, TaskState>();

  private state(id: string, intervalMs: number): TaskState {
    let s = this.tasks.get(id);
    if (!s) {
      s = { id, intervalMs, lastRunAt: null, lastDurationMs: null, lastOk: null, lastError: null, lastErrorAt: null, runs: 0, failures: 0 };
      this.tasks.set(id, s);
    }
    return s;
  }

  /** Регистрирует задачу, чтобы она была видна в админке ещё до первого запуска. */
  register(id: string, intervalMs: number) {
    this.state(id, intervalMs);
  }

  snapshot(): TaskState[] {
    return [...this.tasks.values()].map((t) => ({ ...t }));
  }

  /**
   * Оборачивает тело периодической задачи: фиксирует время запуска, длительность и ошибку (только тип, без текста).
   * Поведение задачи не меняется: синхронная ошибка пробрасывается, асинхронная записывается и гасится (раньше она терялась как unhandled rejection).
   */
  track<T>(id: string, intervalMs: number, fn: () => T | Promise<T>): () => T | Promise<T | void> | void {
    const s = this.state(id, intervalMs);
    return () => {
      const t0 = Date.now();
      const done = (err?: unknown) => {
        s.runs++;
        s.lastRunAt = t0;
        s.lastDurationMs = Date.now() - t0;
        s.lastOk = err === undefined;
        if (err !== undefined) {
          s.failures++;
          s.lastError = err instanceof Error ? err.constructor.name : 'Error';
          s.lastErrorAt = Date.now();
        }
      };
      let r: T | Promise<T>;
      try {
        r = fn();
      } catch (e) {
        done(e ?? 'Error');
        throw e;
      }
      if (r && typeof (r as Promise<T>).then === 'function') {
        return (r as Promise<T>).then(
          (v) => {
            done();
            return v;
          },
          (e: unknown) => done(e ?? 'Error'),
        );
      }
      done();
      return r;
    };
  }
}

export const backgroundTasks = new BackgroundTasks();
