/**
 * Перелётные птицы: низко проносятся мимо игроков, их можно сбить из лука.
 * Летят по прямой, поэтому клиенту хватает одного события на птицу; попадания считает только сервер.
 */
export const BIRDS = {
  /** Первая стая после входа и паузы между стаями, мс. */
  firstMs: 8_000,
  everyMs: 11_000,
  max: 5,
  lifeMs: 17_000,
  /** С какого расстояния до игрока птицы появляются, ед. */
  from: 650,
  speed: 80,
  radius: 16,
  /** Сколько стрел дают подобранные перья (идут на оперение). */
  arrows: 2,
  /** Перья на земле: сколько падают, с какого расстояния подбираются и сколько лежат, мс. */
  fallMs: 900,
  pickRadius: 40,
  dropMs: 40_000,
} as const;

export interface Feathers {
  id: number;
  x: number;
  y: number;
  born: number;
}

export interface Bird {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
}

/** Свой псевдослучайный ряд: не сдвигает случайности остального мира. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

export const birdAt = (b: Bird, T: number) => ({ x: b.x + (b.vx * (T - b.born)) / 1000, y: b.y + (b.vy * (T - b.born)) / 1000 });

export class Flocks {
  list: Bird[] = [];
  /** Перья сбитых птиц, ждут, пока их подберут. */
  drops: Feathers[] = [];
  private nextId = 1;
  private nextAt = 0;

  /** Пора ли новой стае: возвращает появившихся птиц (1-3) рядом с одним из игроков. */
  step(T: number, players: readonly { x: number; y: number }[]): Bird[] {
    this.list = this.list.filter((b) => T - b.born < BIRDS.lifeMs);
    this.drops = this.drops.filter((d) => T - d.born < BIRDS.dropMs);
    if (!players.length) {
      this.nextAt = 0;
      return [];
    }
    this.nextAt ||= T + BIRDS.firstMs;
    if (T < this.nextAt) return [];
    this.nextAt = T + BIRDS.everyMs * (0.7 + noise(this.nextId) * 0.8);
    const count = Math.min(BIRDS.max - this.list.length, 1 + Math.floor(noise(this.nextId + 0.5) * 3));
    if (count <= 0) return [];
    const at = players[this.nextId % players.length];
    const side = noise(this.nextId + 0.25) * Math.PI * 2;
    // пролетают не точно над головой, а чуть в стороне
    const miss = (noise(this.nextId + 0.75) - 0.5) * 220;
    const out: Bird[] = [];
    for (let i = 0; i < count; i++) {
      const lane = miss + (i - (count - 1) / 2) * 46;
      const x = at.x + Math.cos(side) * (BIRDS.from + i * 34) - Math.sin(side) * lane;
      const y = at.y + Math.sin(side) * (BIRDS.from + i * 34) + Math.cos(side) * lane;
      out.push({ id: this.nextId++, x: Math.round(x), y: Math.round(y), vx: Math.round(-Math.cos(side) * BIRDS.speed), vy: Math.round(-Math.sin(side) * BIRDS.speed), born: T });
    }
    this.list.push(...out);
    return out;
  }

  remove(id: number) {
    this.list = this.list.filter((b) => b.id !== id);
  }
}
