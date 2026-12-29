/** Ограничитель записей об отказах: одна строка на (кто, что) за окно и общий потолок, чтобы перебором нельзя было раздуть журнал. */
export class DenialThrottle {
  private readonly seen = new Map<string, number>();
  private hourStart = 0;
  private inHour = 0;

  constructor(
    private readonly windowMs = 10 * 60_000,
    private readonly perHour = 200,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    if (now - this.hourStart >= 3_600_000) {
      this.hourStart = now;
      this.inHour = 0;
    }
    const last = this.seen.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    if (this.inHour >= this.perHour) return false;
    if (this.seen.size > 1000) this.seen.clear();
    this.seen.set(key, now);
    this.inHour++;
    return true;
  }
}
