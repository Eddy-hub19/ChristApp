/**
 * Перелётные птицы и орёл с горы. Птицы летят каждая сама по себе, петляя: путь считается по формуле,
 * поэтому клиенту хватает одного события на птицу; попадания считает только сервер.
 */
export const BIRDS = {
  /** Первая птица после входа и средняя пауза между следующими, мс. */
  firstMs: 6_000,
  everyMs: 3_200,
  max: 6,
  lifeMs: 17_000,
  /** С какого расстояния до игрока птицы появляются, ед. */
  from: 650,
  /** Скорость у каждой своя: от `speed` до `speed + spread`. */
  speed: 55,
  spread: 70,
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

/** Петляние поперёк курса: размах и частота зависят от номера. Та же формула есть на клиенте. */
export const birdAt = (b: Bird, T: number) => {
  const t = (T - b.born) / 1000;
  const speed = Math.hypot(b.vx, b.vy) || 1;
  const side = Math.sin(t * (0.9 + (b.id % 5) * 0.25) + b.id) * (24 + ((b.id * 37) % 48)) - Math.sin(b.id) * (24 + ((b.id * 37) % 48));
  return { x: b.x + b.vx * t - (b.vy / speed) * side, y: b.y + b.vy * t + (b.vx / speed) * side };
};

export class Flocks {
  list: Bird[] = [];
  /** Перья сбитых птиц, ждут, пока их подберут. */
  drops: Feathers[] = [];
  private nextId = 1;
  private nextAt = 0;

  /** Пора ли новой птице: вылетает по одной, со случайной стороны, мимо одного из игроков. */
  step(T: number, players: readonly { x: number; y: number }[]): Bird[] {
    this.list = this.list.filter((b) => T - b.born < BIRDS.lifeMs);
    this.drops = this.drops.filter((d) => T - d.born < BIRDS.dropMs);
    if (!players.length) {
      this.nextAt = 0;
      return [];
    }
    this.nextAt ||= T + BIRDS.firstMs;
    if (T < this.nextAt) return [];
    const id = this.nextId;
    this.nextAt = T + BIRDS.everyMs * (0.4 + noise(id) * 1.2);
    if (this.list.length >= BIRDS.max) return [];
    const at = players[Math.floor(noise(id + 0.1) * players.length)];
    const side = noise(id + 0.25) * Math.PI * 2;
    // пролетают не точно над головой, а кто где
    const miss = (noise(id + 0.75) - 0.5) * 520;
    const course = side + Math.PI + (noise(id + 0.4) - 0.5) * 0.5;
    const speed = BIRDS.speed + noise(id + 0.6) * BIRDS.spread;
    const bird: Bird = {
      id: this.nextId++,
      x: Math.round(at.x + Math.cos(side) * BIRDS.from - Math.sin(side) * miss),
      y: Math.round(at.y + Math.sin(side) * BIRDS.from + Math.cos(side) * miss),
      vx: Math.round(Math.cos(course) * speed),
      vy: Math.round(Math.sin(course) * speed),
      born: T,
    };
    this.list.push(bird);
    return [bird];
  }

  remove(id: number) {
    this.list = this.list.filter((b) => b.id !== id);
  }
}

/** Орёл с горы: прилетает, пикирует на малыша (или на игрока) и уносит добычу обратно в горы. */
export const EAGLE = {
  firstMs: 100_000,
  everyMs: 210_000,
  /** Откуда появляется (в сторону горы), ед. */
  from: 720,
  inSpeed: 190,
  carrySpeed: 75,
  leaveSpeed: 230,
  /** Сколько зависает над целью: время, чтобы отогнать, мс. */
  diveMs: 2_600,
  /** Сколько несёт добычу, пока не скроется, мс. */
  carryMs: 12_000,
  leaveMs: 5_000,
  radius: 28,
  hp: 2,
  grabRange: 90,
  /** Овечку игрока поднимает на `liftMs` и отпускает: ещё `fallMs` она падает и разбивается. */
  liftMs: 2_400,
  fallMs: 700,
} as const;

export const EAGLE_IN = 0;
export const EAGLE_DIVE = 1;
export const EAGLE_CARRY = 2;
export const EAGLE_LEAVE = 3;
export const EAGLE_DOWN = 4;

export interface Eagle {
  id: number;
  st: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Конец текущего состояния. */
  until: number;
  hp: number;
  /** Цель: id малыша или -1-слот игрока. */
  target: number;
}
