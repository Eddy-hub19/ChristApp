/**
 * Небольшой кэш в памяти процесса: TTL + single-flight (параллельные вызовы с одним ключом делят один запрос)
 * + ограничение размера. Ошибки загрузчика не кэшируются. Redis не нужен: инстанс один.
 */
export class TtlCache<T> {
  private readonly values = new Map<string, { value: T; expiresAt: number }>();
  private readonly inflight = new Map<string, Promise<T>>();
  /** Поколение кэша: invalidate во время загрузки не даёт устаревшему результату осесть в кэше. */
  private generation = 0;

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 100,
    private readonly now: () => number = Date.now,
  ) {}

  async get(key: string, load: () => Promise<T>, isStillValid?: (value: T) => boolean): Promise<T> {
    const hit = this.values.get(key);
    if (hit && hit.expiresAt > this.now() && (!isStillValid || isStillValid(hit.value))) {
      return hit.value;
    }
    const pending = this.inflight.get(key);
    if (pending) return pending;

    const generation = this.generation;
    const run = load()
      .then((value) => {
        if (generation === this.generation) {
          if (this.values.size >= this.maxEntries) {
            const oldest = this.values.keys().next().value;
            if (oldest !== undefined) this.values.delete(oldest);
          }
          this.values.set(key, { value, expiresAt: this.now() + this.ttlMs });
        }
        return value;
      })
      .finally(() => {
        if (this.inflight.get(key) === run) this.inflight.delete(key);
      });
    this.inflight.set(key, run);
    return run;
  }

  /** Сбросить ключ (или всё), например после записи из админки. */
  invalidate(key?: string): void {
    this.generation++;
    if (key === undefined) {
      this.values.clear();
      this.inflight.clear();
    } else {
      this.values.delete(key);
      this.inflight.delete(key);
    }
  }
}
