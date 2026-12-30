/**
 * Развлечения и косметика королевства: единая конфигурация для сервера. Цены - в economy/economy.defaults.ts
 * (их меняет администратор), здесь только состав и правила.
 */

/** Порядок задаёт биты масок `own` и `wear`; клиент повторяет его в kingdomFun.ts. */
export const FUN_IDS = ['scarf', 'glasses', 'cape', 'patch', 'swing', 'dance', 'guitar', 'flute'] as const;
export type FunId = (typeof FUN_IDS)[number];
export const isFunId = (v: unknown): v is FunId => FUN_IDS.includes(v as FunId);
export const funBit = (id: FunId) => 1 << FUN_IDS.indexOf(id);
export const funMask = (ids: readonly string[] = []) => ids.reduce((m, id) => (isFunId(id) ? m | funBit(id) : m), 0);

/** Надеваемые предметы и их слоты: в одном слоте - одна вещь. */
export const WEAR_SLOT: Partial<Record<FunId, 'head' | 'face' | 'neck' | 'back'>> = { scarf: 'neck', glasses: 'face', cape: 'back', patch: 'head' };

export const SWING = { cost: 8, max: 4, reach: 120, ahead: 90, gap: 150, seat: 26, maxAmp: 3 } as const;
/** `sit` меньше этого значения - овечка на качелях (id = -sit - SWING_SIT). */
export const SWING_SIT = 1_000_000;
export type Swing = [id: number, x: number, y: number, rotation: number];

/** Виды выступлений: 1 танец, 2 гитара, 3 флейта. */
export const ACT = { dance: 1, guitar: 2, flute: 3 } as const;
/** Музыка: общий темп 100 ударов в минуту, такт 4/4, цикл 8 тактов - у всех партий одинаково. */
export const MUSIC = { barMs: 2400, tunes: 3, joinRange: 700 } as const;

export const CARPET = {
  durationMs: 60_000,
  cooldownMs: 180_000,
  /** Пикс/с; от скорости ходьбы не зависит. */
  speed: 240,
  inviteMs: 20_000,
  riseMs: 1500,
  near: 170,
  seat: 20,
} as const;
/** 0 нет ковра, 1 приглашение, 2 взлёт, 3 полёт, 4 заход на посадку, 5 опускается. */
export type CarpetPhase = 0 | 1 | 2 | 3 | 4 | 5;
