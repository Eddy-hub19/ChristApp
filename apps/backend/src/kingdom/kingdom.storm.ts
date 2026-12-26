/**
 * Шторм главы 11 (41): настоящее событие на палубе перед крушением. Чистая логика без комнаты.
 * Задачи на палубе: течь (заделать), парус (спустить, один раз), груз (закрепить). Вода из незаделанных течей приближает удар о риф.
 * Проиграть нельзя: шторм всегда заканчивается крушением, хорошая работа только отодвигает его до полного времени.
 */
export const STORM = {
  ms: 80_000,
  /** Последние мс: впереди виден риф. */
  reefMs: 12_000,
  /** Удар о риф: команды не принимаются, потом берег. */
  crashMs: 3500,
  taskEveryMs: 6500,
  maxTasks: 4,
  /** Дальность работы на палубе. */
  reach: 46,
  /** Прибавка воды в трюме за секунду от одной открытой течи, % (в одиночной игре меньше). */
  floodPerS: 1.1,
  floodSolo: 0.55,
  /** Сколько длится работа по видам задач, мс: течь, парус, груз. */
  work: [3000, 5000, 3000],
  /** Точки палубы (v поперёк, u от кормы). */
  spots: [
    [-30, 60], [32, 200], [-34, 290], [28, 400],
    [24, 186],
    [-30, 130], [30, 100],
  ],
} as const;

/** Вид задачи. */
export const LEAK = 0;
export const SAIL = 1;
export const CARGO = 2;
const LEAK_SPOTS = [0, 1, 2, 3];
const SAIL_SPOT = 4;
const CARGO_SPOTS = [5, 6];

export interface StormTask {
  id: number;
  kind: number;
  spot: number;
  /** Накопленная работа, мс. */
  done: number;
  /** Кто работает (номера мест). */
  by: Set<number>;
}

/**
 * Переход перед штормом: сначала игроки сами ведут корабль по открытому морю. Считается только путь под ходом за пределами бухты,
 * поэтому шторм не начинается сразу после отплытия и не приходит, пока корабль стоит.
 */
export const PASSAGE = {
  /** Сколько пройти за бухтой, ед. мира (под парусом это чуть больше полминуты). */
  distance: 2000,
  /** Медленнее этого корабль считается стоящим, ед./с. */
  minSpeed: 6,
} as const;

export class Passage {
  sailed = 0;

  step(dt: number, speed: number, inBay: boolean) {
    if (!inBay && Math.abs(speed) >= PASSAGE.minSpeed) this.sailed += (Math.abs(speed) * dt) / 1000;
  }

  /** Пройденная часть пути, 0..100. */
  get pct(): number {
    return Math.min(100, Math.floor((this.sailed / PASSAGE.distance) * 100));
  }

  get ready(): boolean {
    return this.sailed >= PASSAGE.distance;
  }
}

export class Storm {
  t = 0;
  flood = 0;
  crashAt = -1;
  tasks: StormTask[] = [];
  private next = 1200;
  private seq = 0;
  private sailDone = false;
  fixed = 0;

  constructor(private readonly solo: boolean) {}

  get crashing(): boolean {
    return this.crashAt >= 0;
  }

  get left(): number {
    return Math.max(0, STORM.ms - this.t);
  }

  /** Кто-то взялся за задачу (из прежней задачи уходит). */
  take(slot: number, id: number): boolean {
    const task = this.tasks.find((x) => x.id === id);
    if (!task || this.crashing) return false;
    for (const x of this.tasks) x.by.delete(slot);
    task.by.add(slot);
    return true;
  }

  private spawn() {
    this.seq++;
    const busy = new Set(this.tasks.map((x) => x.spot));
    // порядок видов фиксирован: сначала течь, затем парус, потом вперемешку
    const kind = !this.sailDone && this.seq === 2 ? SAIL : this.seq % 3 === 0 ? CARGO : LEAK;
    const pool = kind === SAIL ? [SAIL_SPOT] : kind === CARGO ? CARGO_SPOTS : LEAK_SPOTS;
    const free = pool.filter((s) => !busy.has(s));
    if (!free.length) return;
    this.tasks.push({ id: this.seq, kind, spot: free[this.seq % free.length], done: 0, by: new Set() });
  }

  /**
   * Шаг шторма. `near(slot, spot)` - стоит ли игрок у точки. Возвращает 'sail', когда спущен парус,
   * и 'crash', когда пора выбрасывать на берег.
   */
  step(dt: number, near: (slot: number, spot: number) => boolean): 'sail' | 'crash' | undefined {
    if (this.crashing) {
      this.crashAt += dt;
      return this.crashAt >= STORM.crashMs ? 'crash' : undefined;
    }
    this.t += dt;
    let out: 'sail' | undefined;
    this.next -= dt;
    if (this.next <= 0 && this.left > STORM.reefMs / 2) {
      this.next = STORM.taskEveryMs;
      if (this.tasks.length < STORM.maxTasks) this.spawn();
    }
    for (const task of this.tasks) {
      for (const slot of [...task.by]) if (!near(slot, task.spot)) task.by.delete(slot);
      task.done += dt * task.by.size;
    }
    for (const task of this.tasks.filter((x) => x.done >= STORM.work[x.kind])) {
      this.fixed++;
      if (task.kind === SAIL) {
        this.sailDone = true;
        out = 'sail';
      }
    }
    this.tasks = this.tasks.filter((x) => x.done < STORM.work[x.kind]);
    const leaks = this.tasks.filter((x) => x.kind === LEAK).length;
    this.flood = Math.min(100, this.flood + (leaks * (this.solo ? STORM.floodSolo : STORM.floodPerS) * dt) / 1000);
    if (this.t >= STORM.ms || this.flood >= 100) {
      this.crashAt = 0;
      this.tasks = [];
    }
    return out;
  }

  /** Для клиента: [осталось мс, вода %, удар (мс или -1), задачи [id, вид, точка, готовность %]]. */
  view(): [number, number, number, number[][]] {
    return [Math.round(this.left), Math.round(this.flood), Math.round(this.crashAt), this.tasks.map((x) => [x.id, x.kind, x.spot, Math.round((x.done / STORM.work[x.kind]) * 100)])];
  }
}
