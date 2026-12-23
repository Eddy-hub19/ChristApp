/**
 * Скользящее окно «не больше `max` событий за `windowMs`» на ключ. Ключ — пользователь (а не сокет),
 * поэтому несколько открытых вкладок одного человека делят один лимит и не обходят его.
 * Память ограничена: ключи с давними событиями вычищаются, размер карты не превышает `maxKeys`.
 */
export class UserRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 5000,
    private readonly now: () => number = Date.now,
  ) {}

  /** true — событие допущено (и засчитано), false — лимит исчерпан (не засчитывается). */
  allow(key: string): boolean {
    const t = this.now();
    const from = t - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((x) => x > from);
    if (list.length >= this.max) {
      this.hits.set(key, list);
      return false;
    }
    list.push(t);
    this.hits.delete(key); // обновляем порядок вставки: давно неактивные окажутся первыми
    this.hits.set(key, list);
    if (this.hits.size > this.maxKeys) this.sweep(from);
    return true;
  }

  private sweep(from: number) {
    for (const [key, list] of this.hits) {
      if (!list.length || list[list.length - 1] <= from) this.hits.delete(key);
    }
    if (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest !== undefined) this.hits.delete(oldest);
    }
  }
}
