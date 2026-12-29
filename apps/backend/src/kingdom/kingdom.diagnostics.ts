/**
 * Счётчики игрового сервера королевства для админ-панели. Только наблюдение: на ход игры не влияют.
 * Живут в памяти процесса и начинаются заново после перезапуска.
 */
const TICKS = 600;
/** Размер снимка меряем не каждый раз: сериализация ради статистики не должна стоить заметного CPU. */
const SIZE_EVERY = 25;
const RECONNECT_MS = 2 * 60_000;

export type RoomDiag = { snapshots: number; snapshotBytes: number | null; saves: number; saveFailures: number; lastSaveAt: number | null; lastFailureAt: number | null; reconnects: number };

const emptyRoom = (): RoomDiag => ({ snapshots: 0, snapshotBytes: null, saves: 0, saveFailures: 0, lastSaveAt: null, lastFailureAt: null, reconnects: 0 });

export class KingdomDiagnostics {
  private ticks: number[] = [];
  private tickAt = 0;
  private rooms = new Map<string, RoomDiag>();
  private leftAt = new Map<string, number>();
  private enterErrorCount = 0;
  private snapshotTimes: number[] = [];
  readonly startedAt: number;

  constructor(private readonly now: () => number = Date.now) {
    this.startedAt = now();
  }

  room(code: string): RoomDiag {
    let r = this.rooms.get(code);
    if (!r) {
      r = emptyRoom();
      this.rooms.set(code, r);
    }
    return r;
  }

  tick(ms: number) {
    this.ticks[this.tickAt] = ms;
    this.tickAt = (this.tickAt + 1) % TICKS;
  }

  snapshot(code: string, snap: unknown) {
    const r = this.room(code);
    if (r.snapshots++ % SIZE_EVERY === 0) r.snapshotBytes = Buffer.byteLength(JSON.stringify(snap));
    const t = this.now();
    this.snapshotTimes.push(t);
    while (this.snapshotTimes.length && t - this.snapshotTimes[0] > 10_000) this.snapshotTimes.shift();
  }

  saved(code: string) {
    const r = this.room(code);
    r.saves++;
    r.lastSaveAt = this.now();
  }

  saveFailed(code: string) {
    const r = this.room(code);
    r.saveFailures++;
    r.lastFailureAt = this.now();
  }

  entered(code: string, uid: string, replaced: boolean) {
    const key = `${code}:${uid}`;
    const left = this.leftAt.get(key);
    if (replaced || (left !== undefined && this.now() - left <= RECONNECT_MS)) this.room(code).reconnects++;
    this.leftAt.delete(key);
  }

  left(code: string, uid: string) {
    this.leftAt.set(`${code}:${uid}`, this.now());
    if (this.leftAt.size > 2000) this.leftAt.delete(this.leftAt.keys().next().value as string);
  }

  enterError() {
    this.enterErrorCount++;
  }

  summary() {
    const rooms = [...this.rooms.values()];
    const sum = (k: 'saves' | 'saveFailures' | 'reconnects') => rooms.reduce((a, r) => a + r[k], 0);
    const sizes = rooms.map((r) => r.snapshotBytes).filter((v): v is number => v !== null);
    const last = Math.max(0, ...rooms.map((r) => r.lastSaveAt ?? 0));
    const t = this.now();
    const recent = this.snapshotTimes.filter((x) => t - x <= 10_000).length;
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      since: this.startedAt,
      tickAvgMs: this.ticks.length ? round(this.ticks.reduce((a, b) => a + b, 0) / this.ticks.length) : null,
      tickMaxMs: this.ticks.length ? round(Math.max(...this.ticks)) : null,
      snapshotBytes: sizes.length ? Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length) : null,
      snapshotsPerSec: round(recent / 10),
      saves: sum('saves'),
      saveFailures: sum('saveFailures'),
      lastSaveAt: last || null,
      reconnects: sum('reconnects'),
      enterErrors: this.enterErrorCount,
    };
  }
}
