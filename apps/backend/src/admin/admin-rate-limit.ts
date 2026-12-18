import { HttpException, HttpStatus } from '@nestjs/common';

/** Простой лимитер «не более `max` вызовов за `windowMs` на ключ» в памяти процесса (для критических админ-операций). */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, now = Date.now()): void {
    const fresh = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (fresh.length >= this.max) throw new HttpException('rate_limited', HttpStatus.TOO_MANY_REQUESTS);
    fresh.push(now);
    this.hits.set(key, fresh);
    if (this.hits.size > 500) for (const [k, v] of this.hits) if (v.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
  }
}
