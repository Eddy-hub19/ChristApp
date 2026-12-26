export const Weather = { Clear: 0, Cloudy: 1, Rain: 2, Storm: 3 } as const;
export type WeatherKind = (typeof Weather)[keyof typeof Weather];
export type WeatherRow = [kind: WeatherKind, from: WeatherKind, start: number, end: number];
export type SavedWeather = [...WeatherRow, lightningAt: number];
type WeatherUpdate = { kind: 'change'; row: WeatherRow } | { kind: 'lightning'; at: number; variant: number };

const duration: Record<WeatherKind, [number, number]> = {
  [Weather.Clear]: [165_000, 290_000],
  [Weather.Cloudy]: [30_000, 90_000],
  [Weather.Rain]: [45_000, 120_000],
  [Weather.Storm]: [30_000, 60_000],
};

function pick(seed: number, time: number, salt: number): number {
  let n = (seed ^ Math.floor(time) ^ Math.imul(salt, 0x9e3779b9)) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 0x100000000;
}

function state(seed: number, start: number, kind: WeatherKind, from: WeatherKind): SavedWeather {
  const [min, max] = duration[kind];
  const end = start + Math.round(min + (max - min) * pick(seed, start, 1));
  return [kind, from, start, end, kind === Weather.Storm ? start + 7_500 + Math.round(pick(seed, start, 2) * 6_000) : 0];
}

export class KingdomWeather {
  private current: SavedWeather | undefined;

  constructor(private readonly seed: number) {}

  restore(raw: SavedWeather | undefined, now: number) {
    if (!Array.isArray(raw) || raw.length !== 5 || !raw.every(Number.isFinite)) return;
    const [kind, from, start, end, next] = raw;
    if (!(kind in duration) || !(from in duration) || start < 0 || start > now || end < now || end - start > duration[kind][1]) return;
    this.current = [kind, from, start, end, kind === Weather.Storm && next > 0 ? next : 0];
  }

  save(now: number): SavedWeather {
    this.current ??= state(this.seed, now, Weather.Clear, Weather.Clear);
    return [...this.current];
  }

  view(now: number): WeatherRow {
    const [kind, from, start, end] = this.save(now);
    return [kind, from, start, end];
  }

  /** Режим тестировщика: сменить погоду сразу. */
  force(kind: WeatherKind, now: number): WeatherRow {
    const from = this.current?.[0] ?? Weather.Clear;
    this.current = state(this.seed, now, kind, from);
    return this.view(now);
  }

  step(now: number): WeatherUpdate | undefined {
    const current = this.current ??= state(this.seed, now, Weather.Clear, Weather.Clear);
    if (now >= current[3]) {
      const roll = pick(this.seed, current[3], 3);
      const next = current[0] === Weather.Clear ? Weather.Cloudy
        : current[0] !== Weather.Cloudy || roll < 0.2 ? Weather.Clear
        : roll < 0.78 ? Weather.Rain : Weather.Storm;
      this.current = state(this.seed, now, next, current[0]);
      return { kind: 'change', row: this.view(now) };
    }
    if (current[0] === Weather.Storm && current[4] > 0 && now >= current[4]) {
      current[4] = now + 9_000 + Math.round(pick(this.seed, now, 4) * 9_000);
      return { kind: 'lightning', at: now, variant: Math.floor(pick(this.seed, now, 5) * 3) };
    }
  }
}
