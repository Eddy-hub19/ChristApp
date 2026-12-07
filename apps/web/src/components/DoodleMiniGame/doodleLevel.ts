/**
 * Doodle: детерминированная генерация карты. Один seed -> одна и та же карта у всех игроков партии:
 * платформы, пружины, рубины и движущиеся платформы определяются только seed и номером платформы, а не действиями игрока.
 * Координаты «пространства уровня»: стартовая платформа на y = 0, вверх — отрицательные y.
 */

export const WORLD_W = 320;

/** Выигрыш: на этом счёте игрок получает изумруды (сервер проверяет и выдаёт, см. DOODLE_WIN_SCORE на бэкенде). */
export const DOODLE_WIN_SCORE = 50_000;

export type PlatformKind = "solid" | "breakable" | "moving";

export type LevelCfg = {
  /** С какого счёта уровень начинается. */
  from: number;
  wMin: number;
  wMax: number;
  /** Расстояние между платформами по вертикали (макс. ниже высоты прыжка ~108). */
  gapMin: number;
  gapMax: number;
  /** Шансы (0..1) на платформу: ломающуюся, движущуюся; на пружину / рубин на платформе. */
  breakable: number;
  moving: number;
  spring: number;
  ruby: number;
  /** Скорость и размах движущихся платформ. */
  moveSpeed: number;
  moveAmp: number;
};

/** 10 уровней сложности; чем выше, тем уже платформы, шире просветы, больше ломающихся и движущихся. */
export const DOODLE_LEVELS: readonly LevelCfg[] = [
  { from: 0, wMin: 66, wMax: 80, gapMin: 46, gapMax: 68, breakable: 0, moving: 0, spring: 0.07, ruby: 0.07, moveSpeed: 0, moveAmp: 0 },
  { from: 800, wMin: 62, wMax: 76, gapMin: 48, gapMax: 72, breakable: 0.12, moving: 0, spring: 0.08, ruby: 0.07, moveSpeed: 0, moveAmp: 0 },
  { from: 2000, wMin: 58, wMax: 74, gapMin: 50, gapMax: 76, breakable: 0.16, moving: 0.1, spring: 0.08, ruby: 0.07, moveSpeed: 0.9, moveAmp: 46 },
  { from: 4000, wMin: 56, wMax: 70, gapMin: 52, gapMax: 80, breakable: 0.2, moving: 0.14, spring: 0.09, ruby: 0.08, moveSpeed: 1.1, moveAmp: 56 },
  { from: 7000, wMin: 54, wMax: 68, gapMin: 54, gapMax: 82, breakable: 0.24, moving: 0.18, spring: 0.09, ruby: 0.08, moveSpeed: 1.3, moveAmp: 64 },
  { from: 11000, wMin: 50, wMax: 64, gapMin: 56, gapMax: 84, breakable: 0.28, moving: 0.2, spring: 0.1, ruby: 0.08, moveSpeed: 1.5, moveAmp: 72 },
  { from: 16000, wMin: 48, wMax: 62, gapMin: 58, gapMax: 86, breakable: 0.3, moving: 0.24, spring: 0.1, ruby: 0.09, moveSpeed: 1.7, moveAmp: 80 },
  { from: 24000, wMin: 46, wMax: 58, gapMin: 60, gapMax: 88, breakable: 0.32, moving: 0.26, spring: 0.11, ruby: 0.09, moveSpeed: 1.9, moveAmp: 88 },
  { from: 35000, wMin: 44, wMax: 56, gapMin: 60, gapMax: 90, breakable: 0.34, moving: 0.3, spring: 0.11, ruby: 0.1, moveSpeed: 2.1, moveAmp: 94 },
  { from: 50000, wMin: 42, wMax: 52, gapMin: 62, gapMax: 90, breakable: 0.36, moving: 0.32, spring: 0.12, ruby: 0.1, moveSpeed: 2.3, moveAmp: 100 },
];

export function levelIndexForScore(score: number): number {
  let idx = 0;
  for (let i = 0; i < DOODLE_LEVELS.length; i += 1) if (score >= DOODLE_LEVELS[i].from) idx = i;
  return idx;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Строка (id партии) -> 32-битный seed (FNV-1a). */
export function seedFromString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type GenPlatform = {
  id: number;
  /** Левый край (у движущейся — центр хода). */
  x: number;
  y: number;
  w: number;
  kind: PlatformKind;
  /** Движение: размах, угловая скорость (рад/с) и фаза. */
  amp: number;
  speed: number;
  phase: number;
  /** Пружина на платформе: смещение её центра от левого края платформы; -1 — нет. */
  spring: number;
  /** Рубин над платформой: смещение центра от левого края; -1 — нет. */
  ruby: number;
};

/** Последовательный генератор платформ вверх от стартовой (y = 0). Один seed — один и тот же поток платформ. */
export class LevelGen {
  private readonly rnd: () => number;
  private y = 0;
  private id = 0;
  private prevKind: PlatformKind = "solid";

  constructor(seed: number) {
    this.rnd = mulberry32(seed);
  }

  next(): GenPlatform {
    const rnd = this.rnd;
    const lv = DOODLE_LEVELS[levelIndexForScore(-this.y)];
    const gap = lv.gapMin + rnd() * (lv.gapMax - lv.gapMin);
    this.y -= gap;
    const w = Math.round(lv.wMin + rnd() * (lv.wMax - lv.wMin));
    const x = rnd() * (WORLD_W - w);
    const roll = rnd();
    let kind: PlatformKind = "solid";
    // две ломающиеся подряд не бывает: всегда есть надёжный путь наверх
    if (roll < lv.breakable && this.prevKind !== "breakable") kind = "breakable";
    else if (roll < lv.breakable + lv.moving) kind = "moving";
    const amp = kind === "moving" ? Math.min(lv.moveAmp, Math.max(0, Math.min(x, WORLD_W - w - x))) + 0 : 0;
    // движущейся платформе нужно место для хода: центр ближе к середине мира
    const cx = kind === "moving" ? Math.max(lv.moveAmp * 0.6, Math.min(WORLD_W - w - lv.moveAmp * 0.6, x)) : x;
    const springRoll = rnd();
    const rubyRoll = rnd();
    const phase = rnd() * Math.PI * 2;
    this.prevKind = kind;
    const id = this.id++;
    return {
      id,
      x: cx,
      y: Math.round(this.y),
      w,
      kind,
      amp: kind === "moving" ? Math.min(lv.moveAmp * 0.6, amp || lv.moveAmp * 0.6) : 0,
      speed: kind === "moving" ? lv.moveSpeed : 0,
      phase,
      // пружина — только на надёжной платформе
      spring: kind === "solid" && springRoll < lv.spring ? Math.round(w * (0.3 + 0.4 * rnd())) : -1,
      ruby: rubyRoll < lv.ruby ? Math.round(w * (0.2 + 0.6 * rnd())) : -1,
    };
  }
}

/** Левый край платформы в момент timeSec (для движущейся — по синусоиде; общие часы дают одинаковую картину у обоих игроков). */
export function platformX(p: Pick<GenPlatform, "x" | "amp" | "speed" | "phase" | "kind">, timeSec: number): number {
  if (p.kind !== "moving") return p.x;
  return p.x + Math.sin(timeSec * p.speed + p.phase) * p.amp;
}

/** Ключ партии -> seed: у обоих игроков комнаты одинаковый (roomId + номер партии + время её старта, их присылает сервер). */
export function matchSeed(roomId: string, round: number, startedAt: number): number {
  return seedFromString(`${roomId}:${round}:${startedAt}`);
}
