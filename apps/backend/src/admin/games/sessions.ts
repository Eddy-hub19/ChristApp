const KEEP = 500;

/** Длительность игровых сессий с момента запуска сервера: кто сейчас играет и сколько длились завершённые. */
export class GameSessions {
  private active = new Map<string, number>();
  private done: number[] = [];

  start(userId: string, now = Date.now()) {
    if (!this.active.has(userId)) this.active.set(userId, now);
  }

  stop(userId: string, now = Date.now()) {
    const from = this.active.get(userId);
    if (from === undefined) return;
    this.active.delete(userId);
    this.done.push(now - from);
    if (this.done.length > KEEP) this.done.shift();
  }

  /** Полный список играющих сейчас: пропавшие закрываются, новые открываются. */
  sync(userIds: string[], now = Date.now()) {
    const current = new Set(userIds);
    for (const id of [...this.active.keys()]) if (!current.has(id)) this.stop(id, now);
    for (const id of current) this.start(id, now);
  }

  summary(now = Date.now()) {
    const avg = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length / 1000) : null);
    return { playing: this.active.size, currentAvgSec: avg([...this.active.values()].map((t) => now - t)), completed: this.done.length, completedAvgSec: avg(this.done) };
  }
}
