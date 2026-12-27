/**
 * Сюжетные зоны блоков 3+ (острова, норы, болота...): правила глав поверх интерьерной системы (kingdom.config.ts INTERIORS).
 * Одна запись = одна большая глава: диапазон внутренних глав, куда игроков переносит сюжет, какие точки запускают волны врагов,
 * какие открываются только после победы, какие нужно осматривать строго по порядку, какие требуют другую точку.
 * Логика - в kingdom.room.ts (`stepStory`, `inspectStory`); клиент зеркалит только диапазоны (STORY_RANGES в kingdomMap.ts).
 */
export interface WaveRule {
  /** Вокруг какой точки зоны рождаются противники. */
  at: number;
  n: number;
  nSolo: number;
  rounds: number;
  /** Состав по раундам (боссы): число врагов, здоровье каждого; здоровье от `BIG_HP` - крупный противник. Тогда `n`, `nSolo`, `rounds` игнорируются. */
  plan?: readonly { n: number; nSolo: number; hp: number }[];
}
/** Здоровье, с которого противник сюжетной зоны считается крупным (босс): сильнее кусает, медленнее и шире. */
export const BIG_HP = 30;
export interface StoryMob {
  hp: number;
  speed: number;
  aggro: number;
  leash: number;
  biteRange: number;
  biteMs: number;
  dmg: number;
  /** Оглушение от укуса, мс (по умолчанию KINGDOM.player.biteStunMs). */
  stun?: number;
}
export interface StoryZone {
  zone: number;
  /** Главы, в которые сюжет держит игроков в зоне (выход закрыт). */
  from: number;
  to: number;
  /** Веха `ms`, после которой сюжет переносит в зону (нет - переносит сразу с главы `from`). */
  gate?: number;
  /** Точка -> сколько мс работы она требует: стоять рядом, вдвоём вдвое быстрее. */
  hold?: Record<number, number>;
  /** Точка -> волна, которую она запускает. */
  waves?: Record<number, WaveRule>;
  /** Точка -> точка, которая должна быть осмотрена, а волна побеждена. */
  after?: Record<number, number>;
  /** Точка -> точка, которая должна быть осмотрена раньше. */
  needs?: Record<number, number>;
  /** Последовательности точек: осматривать строго по порядку, ошибка гасит всё. */
  orders?: readonly { seq: readonly number[]; /** Время на всю последовательность, мс (нет - без ограничения). */ limit?: number }[];
  mob: StoryMob;
}

// stun меньше паузы между укусами: с обычными 1200 мс два краба держали овечку оглушённой до самой гибели
const crab: StoryMob = { hp: 5, speed: 112, aggro: 260, leash: 520, biteRange: 30, biteMs: 1000, dmg: 1, stun: 350 };
const mold: StoryMob = { hp: 6, speed: 100, aggro: 250, leash: 520, biteRange: 30, biteMs: 1100, dmg: 1 };

/** Глава 11 «Кораблекрушение»: костёр, валун, лебёдка, сундук, линза и плот - работа с удержанием; гнездо крабов и Король крабов (15), ночная вахта (25: три волны), маяки по порядку, сигнал перед плотом. */
const CH11: StoryZone = {
  zone: 4,
  from: 41,
  to: 50,
  gate: 16,
  hold: { 2: 4000, 7: 8000, 11: 8000, 14: 5000, 19: 6000, 29: 14_000 },
  waves: { 15: { at: 15, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 5 }, { n: 1, nSolo: 1, hp: 40 }] }, 25: { at: 25, n: 5, nSolo: 3, rounds: 3 } },
  after: { 16: 15, 26: 25 },
  needs: { 29: 28 },
  orders: [{ seq: [23, 21, 24, 22] }],
  mob: crab,
};

/** Глава 12 «Королевство кроликов»: гонка по флагам на время (12-14), лунные грядки по порядку (16, 15, 17), плесневики в тёмных ходах (19), улики -> обвинение, совет по порядку. */
const CH12: StoryZone = {
  zone: 5,
  from: 51,
  to: 60,
  waves: { 19: { at: 19, n: 4, nSolo: 2, rounds: 2 } },
  after: { 20: 19 },
  needs: { 22: 21, 23: 22, 25: 24, 26: 25, 29: 28 },
  orders: [{ seq: [12, 13, 14], limit: 9000 }, { seq: [16, 15, 17] }],
  mob: mold,
};

const leech: StoryMob = { hp: 6, speed: 104, aggro: 260, leash: 520, biteRange: 30, biteMs: 1050, dmg: 1 };

/** Глава 13 «Проклятые болота»: блуждающие огни по порядку на время (10, 9, 11), кочки по порядку (13, 12, 14), пиявки (15), травы, башня, сердце топи (27: три волны). */
const CH13: StoryZone = {
  zone: 6,
  from: 61,
  to: 70,
  waves: { 15: { at: 15, n: 4, nSolo: 2, rounds: 2 }, 27: { at: 27, n: 5, nSolo: 3, rounds: 3 } },
  after: { 16: 15, 28: 27 },
  needs: { 7: 6, 8: 7, 19: 18, 20: 19, 25: 24, 26: 25, 29: 28 },
  orders: [{ seq: [10, 9, 11], limit: 15000 }, { seq: [13, 12, 14] }],
  mob: leech,
};

const echo: StoryMob = { hp: 6, speed: 108, aggro: 280, leash: 620, biteRange: 30, biteMs: 1000, dmg: 1 };

/** Глава 14 «Хранитель болот»: корни (7, 6, 8), водное испытание на время (10, 9, 11), эхо-стражи (12; 24), зеркала (16, 17, 15), огни на время (20, 18, 19), три фазы Хранителя (27). */
const CH14: StoryZone = {
  zone: 7,
  from: 71,
  to: 80,
  waves: {
    12: { at: 12, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 5 }, { n: 4, nSolo: 2, hp: 6 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 6 }, { n: 5, nSolo: 3, hp: 7 }, { n: 6, nSolo: 3, hp: 8 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 8 }, { n: 1, nSolo: 1, hp: 40 }, { n: 1, nSolo: 1, hp: 56 }] },
  },
  after: { 13: 12, 25: 24, 28: 27 },
  needs: { 5: 4, 14: 13, 23: 22, 26: 25, 29: 28 },
  orders: [{ seq: [7, 6, 8] }, { seq: [10, 9, 11], limit: 10000 }, { seq: [16, 17, 15] }, { seq: [20, 18, 19], limit: 12000 }],
  mob: echo,
};

const eel: StoryMob = { hp: 6, speed: 118, aggro: 280, leash: 600, biteRange: 32, biteMs: 950, dmg: 1 };

/** Глава 15 «Затонувший город»: колокола по порядку на время (7, 6, 8), угри (12; 24), постаменты (16, 15, 17), огни на время (22, 21, 23), Левиафан-угорь (27). */
const CH15: StoryZone = {
  zone: 8,
  from: 81,
  to: 90,
  waves: {
    12: { at: 12, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 5 }, { n: 4, nSolo: 2, hp: 6 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 6 }, { n: 5, nSolo: 3, hp: 7 }, { n: 6, nSolo: 3, hp: 8 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 8 }, { n: 1, nSolo: 1, hp: 44 }] },
  },
  after: { 13: 12, 25: 24, 28: 27 },
  needs: { 10: 9, 11: 10, 19: 18, 20: 19, 26: 25, 29: 28 },
  orders: [{ seq: [7, 6, 8], limit: 12000 }, { seq: [16, 15, 17] }, { seq: [22, 21, 23], limit: 10000 }],
  mob: eel,
};

const scorpion: StoryMob = { hp: 7, speed: 110, aggro: 270, leash: 600, biteRange: 32, biteMs: 1000, dmg: 1 };

/** Глава 16 «Пустыня миражей»: настоящий мираж среди ложных (8, 6, 7), скорпионы (9), флаги в бурю на время (15, 16, 17), загадка сфинкса (25, 26, 24), Страж пустыни (27). */
const CH16: StoryZone = {
  zone: 9,
  from: 91,
  to: 100,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 6 }, { n: 4, nSolo: 2, hp: 7 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 8 }, { n: 1, nSolo: 1, hp: 48 }] },
  },
  after: { 10: 9, 28: 27 },
  needs: { 11: 10, 22: 21, 23: 22, 20: 19, 29: 28 },
  orders: [{ seq: [8, 6, 7] }, { seq: [15, 16, 17], limit: 9000 }, { seq: [25, 26, 24] }],
  mob: scorpion,
};

const mummy: StoryMob = { hp: 7, speed: 98, aggro: 260, leash: 600, biteRange: 30, biteMs: 1100, dmg: 1 };

/** Глава 17 «Гробница Золотого Руна»: рычаги по порядку (4, 3), руны (7, 8, 6), мумии (9; 24), чаши весов (13, 12), забег на время (18-20), звёзды (23, 21, 22), Хозяин гробницы (27). */
const CH17: StoryZone = {
  zone: 10,
  from: 101,
  to: 110,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 6 }, { n: 4, nSolo: 2, hp: 7 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 7 }, { n: 5, nSolo: 3, hp: 8 }, { n: 6, nSolo: 3, hp: 9 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 9 }, { n: 1, nSolo: 1, hp: 52 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 3, 11: 10, 14: 12, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [4, 3], limit: 8000 }, { seq: [7, 8, 6] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 8000 }, { seq: [23, 21, 22] }],
  mob: mummy,
};

const wolf: StoryMob = { hp: 6, speed: 125, aggro: 300, leash: 620, biteRange: 28, biteMs: 900, dmg: 1 };

/** Глава 18 «Ледяные горы»: рычаги на время (4, 3), руны льда (6, 7, 8), волки (9; 24), два фонаря (12, 13), гонка по флагам (18-20), северное сияние (21-23), Снежный Дух (27). */
const CH18: StoryZone = {
  zone: 11,
  from: 111,
  to: 120,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 5 }, { n: 5, nSolo: 3, hp: 6 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 6 }, { n: 6, nSolo: 3, hp: 7 }, { n: 7, nSolo: 4, hp: 8 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 8 }, { n: 1, nSolo: 1, hp: 58 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 3, 11: 10, 14: 12, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [4, 3], limit: 7000 }, { seq: [6, 7, 8] }, { seq: [12, 13] }, { seq: [18, 19, 20], limit: 9000 }, { seq: [21, 22, 23], limit: 12000 }],
  mob: wolf,
};

const golem: StoryMob = { hp: 9, speed: 80, aggro: 240, leash: 560, biteRange: 32, biteMs: 1300, dmg: 1 };

/** Глава 19 «Вулканическая кузница»: рычаги клапанов (3, 4), три наковальни по порядку (6, 7, 8), големы (9; 24), горны (12, 13), забег по островкам (18-20), горны-звёзды (21-23), Огненный Кузнец (27). */
const CH19: StoryZone = {
  zone: 12,
  from: 121,
  to: 130,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 3, nSolo: 2, hp: 8 }, { n: 4, nSolo: 2, hp: 9 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 9 }, { n: 5, nSolo: 3, hp: 10 }, { n: 6, nSolo: 3, hp: 11 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 11 }, { n: 1, nSolo: 1, hp: 64 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 13, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 6000 }, { seq: [8, 6, 7] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 8000 }, { seq: [22, 21, 23], limit: 10000 }],
  mob: golem,
};

const harpy: StoryMob = { hp: 6, speed: 135, aggro: 320, leash: 640, biteRange: 28, biteMs: 850, dmg: 1 };

/** Глава 20 «Небесный архипелаг»: два рычага ветра (3, 4), стелы ветров (8, 6, 7), гарпии (9; 24), лампы (12, 13), прыжки по облакам (18-20), маяки (21-23), Король Бурь (27). */
const CH20: StoryZone = {
  zone: 13,
  from: 131,
  to: 140,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 5 }, { n: 5, nSolo: 3, hp: 6 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 6 }, { n: 6, nSolo: 3, hp: 7 }, { n: 8, nSolo: 4, hp: 7 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 8 }, { n: 1, nSolo: 1, hp: 70 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 13, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [8, 6, 7] }, { seq: [12, 13] }, { seq: [18, 19, 20], limit: 7000 }, { seq: [23, 22, 21], limit: 9000 }],
  mob: harpy,
};

const wisp2: StoryMob = { hp: 5, speed: 130, aggro: 280, leash: 600, biteRange: 26, biteMs: 800, dmg: 1 };

/** Глава 21 «Лес духов»: два фонаря духов (3, 4), стелы предков (7, 6, 8), тени (9; 24), лампы (13, 12), тропа огней (18-20), три костра (21-23), Древний Дух леса (27). */
const CH21: StoryZone = {
  zone: 14,
  from: 141,
  to: 150,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 5 }, { n: 5, nSolo: 3, hp: 5 }, { n: 6, nSolo: 3, hp: 6 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 6 }, { n: 6, nSolo: 3, hp: 7 }, { n: 7, nSolo: 4, hp: 7 }, { n: 8, nSolo: 4, hp: 8 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 7 }, { n: 1, nSolo: 1, hp: 76 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 12, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [7, 6, 8] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 7000 }, { seq: [22, 23, 21], limit: 9000 }],
  mob: wisp2,
};

const gear: StoryMob = { hp: 8, speed: 105, aggro: 260, leash: 580, biteRange: 30, biteMs: 1000, dmg: 1 };

/** Глава 22 «Город часовщиков»: два рычага ключа (3, 4), шестерни по порядку (6, 7, 8), автоматоны (9; 24), фонари (12, 13), забег по стрелкам (18-20), три циферблата (21-23), Главный Хронометр (27). */
const CH22: StoryZone = {
  zone: 15,
  from: 151,
  to: 160,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 7 }, { n: 5, nSolo: 3, hp: 8 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 8 }, { n: 6, nSolo: 3, hp: 9 }, { n: 7, nSolo: 4, hp: 10 }, { n: 8, nSolo: 4, hp: 10 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 10 }, { n: 1, nSolo: 1, hp: 82 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 13, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [8, 7, 6] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 7000 }, { seq: [23, 21, 22], limit: 8000 }],
  mob: gear,
};

const comet: StoryMob = { hp: 7, speed: 140, aggro: 300, leash: 640, biteRange: 26, biteMs: 800, dmg: 1 };

/** Глава 23 «Звёздная обсерватория»: два рычага линзы (3, 4), созвездия (8, 6, 7), кометы (9; 24), фонари (12, 13), бег под метеорами (18-20), три звезды (21-23), Пожиратель Звёзд (27). */
const CH23: StoryZone = {
  zone: 16,
  from: 161,
  to: 170,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 6 }, { n: 5, nSolo: 3, hp: 7 }, { n: 6, nSolo: 3, hp: 7 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 7 }, { n: 6, nSolo: 3, hp: 8 }, { n: 7, nSolo: 4, hp: 9 }, { n: 9, nSolo: 4, hp: 9 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 9 }, { n: 8, nSolo: 4, hp: 9 }, { n: 1, nSolo: 1, hp: 90 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 13, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [8, 6, 7] }, { seq: [12, 13] }, { seq: [18, 19, 20], limit: 6500 }, { seq: [22, 21, 23], limit: 8000 }],
  mob: comet,
};

const knight: StoryMob = { hp: 10, speed: 100, aggro: 280, leash: 600, biteRange: 32, biteMs: 1100, dmg: 1 };

/** Глава 24 «Крепость Тёмного Короля»: два рычага моста (3, 4), три печати по порядку (7, 8, 6), рыцари тьмы (9; 24), факелы (13, 12), бег под стрелами (18-20), три огня (21-23), Тёмный Король (27). */
const CH24: StoryZone = {
  zone: 17,
  from: 171,
  to: 180,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 4, nSolo: 2, hp: 8 }, { n: 5, nSolo: 3, hp: 9 }, { n: 6, nSolo: 3, hp: 9 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 9 }, { n: 6, nSolo: 3, hp: 10 }, { n: 7, nSolo: 4, hp: 11 }, { n: 8, nSolo: 4, hp: 12 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 11 }, { n: 8, nSolo: 4, hp: 11 }, { n: 1, nSolo: 1, hp: 100 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 12, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [7, 8, 6] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 6500 }, { seq: [21, 23, 22], limit: 8000 }],
  mob: knight,
};

const dawnEcho: StoryMob = { hp: 10, speed: 115, aggro: 300, leash: 640, biteRange: 30, biteMs: 950, dmg: 1 };

/** Глава 25 «Рассвет» (финал): два рычага зари (3, 4), три стелы по порядку (6, 8, 7), эхо былых врагов (9; 24), фонари (12, 13), финальный забег (18-20), три огня рассвета (21-23), Тень Короля в пять фаз (27). */
const CH25: StoryZone = {
  zone: 18,
  from: 181,
  to: 190,
  waves: {
    9: { at: 9, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 5, nSolo: 3, hp: 8 }, { n: 6, nSolo: 3, hp: 9 }, { n: 7, nSolo: 4, hp: 9 }] },
    24: { at: 24, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 9 }, { n: 7, nSolo: 4, hp: 10 }, { n: 8, nSolo: 4, hp: 11 }, { n: 9, nSolo: 5, hp: 12 }, { n: 10, nSolo: 5, hp: 12 }] },
    27: { at: 27, n: 0, nSolo: 0, rounds: 0, plan: [{ n: 6, nSolo: 3, hp: 10 }, { n: 1, nSolo: 1, hp: 60 }, { n: 8, nSolo: 4, hp: 11 }, { n: 2, nSolo: 1, hp: 70 }, { n: 1, nSolo: 1, hp: 120 }] },
  },
  after: { 10: 9, 25: 24, 28: 27 },
  needs: { 5: 4, 11: 10, 14: 13, 16: 15, 17: 16, 26: 25, 29: 28 },
  orders: [{ seq: [3, 4], limit: 5000 }, { seq: [6, 8, 7] }, { seq: [13, 12] }, { seq: [18, 19, 20], limit: 6000 }, { seq: [22, 21, 23], limit: 7500 }],
  mob: dawnEcho,
};

export const STORY_ZONES: readonly StoryZone[] = [CH11, CH12, CH13, CH14, CH15, CH16, CH17, CH18, CH19, CH20, CH21, CH22, CH23, CH24, CH25];

export const storyOfZone = (zone: number): StoryZone | undefined => STORY_ZONES.find((s) => s.zone === zone);
export const storyOfChapter = (chapter: number): StoryZone | undefined => STORY_ZONES.find((s) => chapter >= s.from && chapter <= s.to);
