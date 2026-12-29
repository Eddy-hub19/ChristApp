import { BackgroundTasks, TASK_HISTORY_LIMIT, taskStatus } from './background-tasks';

describe('BackgroundTasks', () => {
  let tasks: BackgroundTasks;
  const one = () => tasks.snapshot()[0];

  beforeEach(() => {
    jest.useFakeTimers({ now: 1_000_000 });
    tasks = new BackgroundTasks();
  });
  afterEach(() => jest.useRealTimers());

  it('знает время следующего запуска ещё до первого', () => {
    tasks.schedule('a', 60_000, () => undefined);
    expect(one().nextRunAt).toBe(1_060_000);
    expect(one().lastRunAt).toBeNull();
    expect(taskStatus(one(), Date.now())).toBe('pending');
  });

  it('учитывает запуск при старте и по расписанию', async () => {
    const fn = jest.fn();
    tasks.schedule('a', 60_000, fn, { firstRunMs: 0 });
    await jest.advanceTimersByTimeAsync(0);
    expect(one()).toMatchObject({ runs: 1, successes: 1, lastRunAt: 1_000_000 });
    await jest.advanceTimersByTimeAsync(60_000);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(one().history.map((r) => r.trigger)).toEqual(['schedule', 'startup']);
    expect(one().nextRunAt).toBe(1_120_000);
  });

  it('ошибку, перехваченную самой задачей, засчитывает как неуспех', async () => {
    tasks.schedule('a', 1000, () => tasks.fail('a', new TypeError('secret')));
    await jest.advanceTimersByTimeAsync(1000);
    expect(one()).toMatchObject({ failures: 1, successes: 0, lastError: 'TypeError', lastSuccessAt: null });
    expect(taskStatus(one(), Date.now())).toBe('error');
  });

  it('не запускает задачу параллельно', async () => {
    let finish = () => {};
    const fn = jest.fn(() => new Promise<void>((r) => (finish = r)));
    tasks.schedule('a', 1000, fn, { manual: true });
    expect(tasks.runNow('a')).toBe('started');
    expect(tasks.runNow('a')).toBe('busy');
    await jest.advanceTimersByTimeAsync(3000);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(taskStatus(one(), Date.now())).toBe('running');
    finish();
    await jest.advanceTimersByTimeAsync(0);
    expect(one().running).toBe(false);
  });

  it('ручной запуск только там, где разрешён; остановка и недоступность видны', () => {
    const stop = tasks.schedule('a', 1000, () => undefined);
    expect(tasks.runNow('a')).toBe('not_allowed');
    expect(tasks.runNow('b')).toBe('unknown');
    stop();
    expect(taskStatus(one(), Date.now())).toBe('stopped');
    expect(one().nextRunAt).toBeNull();
    tasks.markUnavailable('b', 1000, 'not_configured');
    expect(taskStatus(tasks.snapshot()[1], Date.now())).toBe('unavailable');
  });

  it('хранит ограниченную историю', async () => {
    tasks.schedule('a', 1000, () => undefined);
    await jest.advanceTimersByTimeAsync(1000 * (TASK_HISTORY_LIMIT + 5));
    expect(one().history).toHaveLength(TASK_HISTORY_LIMIT);
    expect(one().runs).toBe(TASK_HISTORY_LIMIT + 5);
  });

  it('после перезапуска прошлые счётчики не затираются запуском, прошедшим до восстановления', async () => {
    tasks.schedule('a', 1000, () => undefined, { firstRunMs: 0 });
    await jest.advanceTimersByTimeAsync(0);
    tasks.restore('a', { runs: 5, successes: 4, failures: 1, lastRunAt: 1, lastDurationMs: 1, lastOk: true, lastSuccessAt: 1, lastError: 'Error', lastErrorAt: 1, history: [] });
    const saved: number[] = [];
    tasks.persistTo((state) => saved.push(state.runs));
    expect(saved).toEqual([6]);
    expect(one()).toMatchObject({ runs: 6, successes: 5, failures: 1, lastRunAt: 1_000_000 });
  });
});
