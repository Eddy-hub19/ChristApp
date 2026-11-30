/**
 * Карта «Снежная деревня» (FLOCK_MAPS, id 13): глубокий снег сеткой cell x cell. У каждой ячейки глубина 0..1 (float, только на сервере) и
 * уровень 0..levels (целое: round(глубина * levels)); на клиент уходит и там считается только уровень. Скорость клетки умножается на
 * snowFactor(уровень) = 1 - maxSlow * уровень / levels. Клетки пробивают снег: под клеткой глубина убывает со скоростью clearPerSec в радиусе
 * radius * brushK (чем больше клетка, тем шире тропа). Тропы общие для всей арены и НЕ зарастают (снегопад на клиенте только картинка).
 * Изменения уровней копятся и уходят пачкой (drain) в виде чисел idx * 8 + уровень; полная сетка - строкой цифр (encode) в welcome.
 * Клиент зеркалит те же формулы (flockSnow.ts); сервер авторитетен.
 */
export interface SnowCfg {
  cell: number;
  levels: number;
  maxSlow: number;
  clearPerSec: number;
  brushK: number;
  cottageClear: number;
  cottageRing: number;
  cottageRingLevel: number;
}

/** Уровень 0..levels кодируется в 3 бита пачки (idx * 8 + уровень): levels не больше 7. */
export const SNOW_MAX_LEVELS = 7;

export function snowGridSize(world: number, cell: number): number {
  return Math.ceil(world / cell);
}

/** Индекс ячейки под точкой (с зажимом по краям мира). */
export function snowIndex(cell: number, n: number, x: number, y: number): number {
  const cx = Math.min(n - 1, Math.max(0, Math.floor(x / cell)));
  const cy = Math.min(n - 1, Math.max(0, Math.floor(y / cell)));
  return cy * n + cx;
}

/** Множитель скорости на снегу данного уровня: 1 - чисто, 1 - maxSlow - самый глубокий. Формула дублируется на клиенте. */
export function snowFactor(level: number, levels: number, maxSlow: number): number {
  return 1 - (maxSlow * Math.min(levels, Math.max(0, level))) / levels;
}

export class SnowGrid {
  readonly n: number;
  /** Глубина 0..1 (только сервер). */
  private readonly depth: Float32Array;
  /** Уровень 0..levels: именно его знает клиент. */
  readonly level: Uint8Array;
  private readonly dirty = new Set<number>();

  constructor(
    readonly world: number,
    readonly cfg: SnowCfg,
  ) {
    this.n = snowGridSize(world, cfg.cell);
    this.depth = new Float32Array(this.n * this.n).fill(1);
    this.level = new Uint8Array(this.n * this.n).fill(cfg.levels);
  }

  private levelOf(d: number): number {
    return Math.max(0, Math.min(this.cfg.levels, Math.round(d * this.cfg.levels)));
  }

  private setDepth(i: number, d: number, track: boolean) {
    const v = Math.max(0, Math.min(1, d));
    this.depth[i] = v;
    const lv = this.levelOf(v);
    if (lv !== this.level[i]) {
      this.level[i] = lv;
      if (track) this.dirty.add(i);
    }
  }

  levelAt(x: number, y: number): number {
    return this.level[snowIndex(this.cfg.cell, this.n, x, y)];
  }

  factorAt(x: number, y: number): number {
    return snowFactor(this.levelAt(x, y), this.cfg.levels, this.cfg.maxSlow);
  }

  /** Расчистка вокруг домика (до начала игры, в dirty не попадает: клиент получает полную сетку в welcome). */
  carveCottage(x: number, y: number, r: number) {
    const { cell, cottageClear, cottageRing, cottageRingLevel, levels } = this.cfg;
    const reach = r + cottageRing + cell;
    const i0 = Math.max(0, Math.floor((x - reach) / cell));
    const i1 = Math.min(this.n - 1, Math.floor((x + reach) / cell));
    const j0 = Math.max(0, Math.floor((y - reach) / cell));
    const j1 = Math.min(this.n - 1, Math.floor((y + reach) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot((i + 0.5) * cell - x, (j + 0.5) * cell - y) - r;
        const idx = j * this.n + i;
        if (d < cottageClear) this.setDepth(idx, 0, false);
        else if (d < cottageRing) this.setDepth(idx, Math.min(this.depth[idx], cottageRingLevel / levels), false);
      }
    }
  }

  /** Пробивает снег под клеткой (центр x, y, радиус r) за dt секунд. Возвращает, сколько ячеек поменяли уровень. */
  clearAround(x: number, y: number, r: number, dt: number): number {
    const { cell, brushK, clearPerSec } = this.cfg;
    const br = Math.max(cell * 0.6, r * brushK);
    const i0 = Math.max(0, Math.floor((x - br) / cell));
    const i1 = Math.min(this.n - 1, Math.floor((x + br) / cell));
    const j0 = Math.max(0, Math.floor((y - br) / cell));
    const j1 = Math.min(this.n - 1, Math.floor((y + br) / cell));
    const step = clearPerSec * dt;
    let changed = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const idx = j * this.n + i;
        if (this.depth[idx] <= 0) continue;
        // ячейка зацеплена кистью, если ближайшая к клетке точка ячейки не дальше br (клетка на стыке ячеек расчищает все соседние)
        const ex = Math.max(0, Math.abs((i + 0.5) * cell - x) - cell / 2);
        const ey = Math.max(0, Math.abs((j + 0.5) * cell - y) - cell / 2);
        if (ex * ex + ey * ey > br * br) continue;
        const before = this.level[idx];
        this.setDepth(idx, this.depth[idx] - step, true);
        if (this.level[idx] !== before) changed++;
      }
    }
    return changed;
  }

  /** Накопленные изменения уровней: числа idx * 8 + уровень (и сбрасывает накопитель). */
  drain(): number[] {
    if (this.dirty.size === 0) return [];
    const out: number[] = [];
    for (const i of this.dirty) out.push(i * 8 + this.level[i]);
    this.dirty.clear();
    return out;
  }

  hasDirty(): boolean {
    return this.dirty.size > 0;
  }

  /** Полная сетка строкой цифр уровней (n*n символов) для welcome. */
  encode(): string {
    let s = '';
    for (let i = 0; i < this.level.length; i++) s += String.fromCharCode(48 + this.level[i]);
    return s;
  }

  /** Для welcome: всё, что клиенту нужно, чтобы считать скорость и рисовать снег теми же формулами. */
  welcome() {
    return { g: this.cfg.cell, n: this.n, lv: this.cfg.levels, ms: this.cfg.maxSlow, d: this.encode() };
  }
}

/** Первая точка пересечения отрезка a->b с кругом (c, r): доля 0..1 или null. Начало внутри круга - null (такой круг пропускаем). */
export function segmentCircleHit(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number): number | null {
  const dx = bx - ax;
  const dy = by - ay;
  const fx = ax - cx;
  const fy = ay - cy;
  if (fx * fx + fy * fy <= r * r) return null;
  const a = dx * dx + dy * dy;
  if (a <= 1e-9) return null;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

/** Ближайшая к отрезку a->b точка к центру c: доля 0..1 и расстояние (для попадания по клетке). */
export function segmentClosest(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): { u: number; dist: number } {
  const sx = bx - ax;
  const sy = by - ay;
  const len2 = sx * sx + sy * sy;
  const u = len2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * sx + (cy - ay) * sy) / len2)) : 0;
  return { u, dist: Math.hypot(ax + sx * u - cx, ay + sy * u - cy) };
}
