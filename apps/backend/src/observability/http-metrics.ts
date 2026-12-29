import type { NextFunction, Request, Response } from 'express';

export type HttpWindow = { requests: number; c4xx: number; c5xx: number; avgMs: number | null; p95Ms: number | null; p99Ms: number | null };

const RESERVOIR = 2000;

/** Счётчики HTTP за окно между замерами: количество, ошибки и время ответа. Только числа, без адресов. */
export class HttpMetrics {
  private requests = 0;
  private c4xx = 0;
  private c5xx = 0;
  private total = 0;
  private samples: number[] = [];

  record(status: number, ms: number, rand: () => number = Math.random) {
    this.requests++;
    if (status >= 500) this.c5xx++;
    else if (status >= 400) this.c4xx++;
    this.total += ms;
    // равновероятная выборка: память не растёт вместе с нагрузкой
    if (this.samples.length < RESERVOIR) this.samples.push(ms);
    else {
      const i = Math.floor(rand() * this.requests);
      if (i < RESERVOIR) this.samples[i] = ms;
    }
  }

  peek(): HttpWindow {
    const sorted = [...this.samples].sort((a, b) => a - b);
    const pct = (p: number) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]) : null);
    return { requests: this.requests, c4xx: this.c4xx, c5xx: this.c5xx, avgMs: this.requests ? Math.round(this.total / this.requests) : null, p95Ms: pct(95), p99Ms: pct(99) };
  }

  take(): HttpWindow {
    const out = this.peek();
    this.requests = this.c4xx = this.c5xx = this.total = 0;
    this.samples = [];
    return out;
  }

  middleware = (_req: Request, res: Response, next: NextFunction) => {
    const t0 = performance.now();
    res.once('finish', () => this.record(res.statusCode, performance.now() - t0));
    next();
  };
}

export const httpMetrics = new HttpMetrics();
