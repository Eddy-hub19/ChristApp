/** Налаштування «Королівства отари». Усі числа - у світових одиницях (клієнт рахує ті самі формули з `kingdomMap.ts`). */
export const KINGDOM = {
  /** Квадратний світ WORLD x WORLD; на клієнті малюється як ізометрія. */
  world: 1600,
  tickHz: 10,
  /** Версія генератора карти: зміна формул = нова версія (клієнт і сервер мусять збігатися). */
  mapVersion: 1,
  /** Скільки кімнат одночасно в памʼяті, далі - `busy` (захист решти сервісів). */
  maxRooms: 60,
  autosaveMs: 60_000,
  /** Скільки збережених королівств може мати користувач (власних і де він гість). */
  maxKingdomsPerUser: 10,
  /** Максимальна довжина назви королівства. */
  nameMax: 24,
  /** Скільки кімната живе в памʼяті після виходу обох (мережа блимнула - повертаються без перезавантаження з БД). */
  unloadGraceMs: 30_000,
  /** Знімок без змін усе одно шлемо раз на стільки мс (клієнт розуміє, що звʼязок живий). */
  keepaliveMs: 2000,

  player: {
    speed: 120,
    /** Ввід без оновлення довше за стільки мс вважається покинутим (вкладку згорнули): овечка зупиняється. Клієнт шле keepalive частіше. */
    inputTimeoutMs: 1500,
    radius: 18,
    /** Отступ от края острова: ближе овечки не заходят (по краю стоит забор). Дзеркало: PLAYER_BORDER на клиенте. */
    border: 46,
    /** Початкова місткість рюкзака. */
    capacity: 12,
    gatherRange: 52,
    /** Інтервал між ударами по дереву/каменю. */
    gatherMs: 450,
    deliverRange: 72,
    deliverMs: 160,
    attackRange: 58,
    attackMs: 700,
    attackDamage: 1,
    /** Меч: ручний змах (кнопка) б'є всіх вовків у секторі; перезарядка спільна з автоударом. */
    swingRange: 88,
    swingMs: 450,
    swingArc: 2.1,
    /** Скільки одиниць падає з рюкзака після укусу вовка. */
    biteLoss: 3,
    biteStunMs: 1200,
    /** Здоров'я в половинках сердець (5 сердець = 10): кожне зіткнення з вовком віднімає biteDamage. */
    maxHp: 10,
    biteDamage: 1,
    /** Смерть: через стільки мс овечка оживає на точці появи без ресурсів, зі збитим hp = max. */
    respawnMs: 3000,
    /** Повільне відновлення: після regenCalmMs без укусів +1 половинка кожні regenMs. */
    regenCalmMs: 10000,
    regenMs: 15000,
    biteKnockback: 46,
  },

  node: {
    treeRes: 5,
    rockRes: 6,
    treeRegenMs: 45_000,
    rockRegenMs: 60_000,
    bushRes: 4,
    oreRes: 5,
    bushRegenMs: 40_000,
    oreRegenMs: 70_000,
    /** Фруктові дерева/кущі: плодів за урожай, відновлення (мітка часу, дерево не знищується), інтервал збору (не залежить від інструментів). */
    appleRes: 3,
    pearRes: 3,
    berryRes: 4,
    appleRegenMs: 50_000,
    pearRegenMs: 55_000,
    berryRegenMs: 35_000,
    fruitGatherMs: 350,
  },

  wolf: {
    /** Одночасно в MVP; жорстка стеля `hardMax` за ТЗ - 8. */
    max: 3,
    hardMax: 8,
    hp: 4,
    speed: 74,
    radius: 20,
    biteRange: 34,
    biteCooldownMs: 1600,
    spawnEveryMs: 20_000,
    firstSpawnMs: 25_000,
    lifetimeMs: 70_000,
    aggroRange: 700,
    /** Хвилі за главою: до глави 5 як у MVP (3 вовки раз на 20 с); глави 5-6 - хвилі по 2 вовки до 6 одночасно; після кампанії рідше. */
    waves: [
      { fromChapter: 1, max: 3, everyMs: 20_000, count: 1 },
      { fromChapter: 5, max: 6, everyMs: 28_000, count: 2 },
      { fromChapter: 7, max: 4, everyMs: 40_000, count: 1 },
    ],
  },

  /** Місткість рюкзака: +storageCapacityBonus за побудований склад і за кожен його наступний рівень. */
  storageCapacityBonus: 4,
  /** Кузня: інтервал добування множиться на forgeGatherMul (рівень 1) і ще на forgeLevelMul за кожен наступний рівень; шкода +1 з кузнею і ще +1 на 3-му рівні. */
  forgeGatherMul: 0.8,
  forgeLevelMul: 0.88,
} as const;

export type ResType = 'wood' | 'stone' | 'food' | 'iron';
/** Короткі коди типів у рюкзаку й мережі. */
export const RES_CODE: Record<ResType, string> = { wood: 'w', stone: 's', food: 'f', iron: 'i' };

export type BuildingType = 'house' | 'storage' | 'sawmill' | 'farm' | 'bakery' | 'forge' | 'tower' | 'castle' | 'market';

export interface SiteDef {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  /** Скільки яких ресурсів треба здати для першого рівня. */
  cost: Partial<Record<ResType, number>>;
  /** З якої глави майданчик відкритий (територія майданчика відкривається тоді ж). */
  chapter: number;
  /** Територія, де стоїть майданчик. */
  territory: number;
}

/**
 * Фіксовані будівельні майданчики. Порядок і id НЕЗМІННІ: у збережених королівствах стан лежить за id (0 і 1 були в MVP).
 * Нові - лише в кінець.
 */
export const SITES: readonly SiteDef[] = [
  { id: 0, type: 'house', x: 690, y: 760, cost: { wood: 8 }, chapter: 1, territory: 0 },
  { id: 1, type: 'storage', x: 900, y: 880, cost: { wood: 6, stone: 4 }, chapter: 2, territory: 0 },
  { id: 2, type: 'sawmill', x: 2000, y: 540, cost: { wood: 10, stone: 6 }, chapter: 2, territory: 1 },
  { id: 3, type: 'house', x: 560, y: 880, cost: { wood: 12, stone: 4 }, chapter: 2, territory: 0 },
  { id: 4, type: 'farm', x: 700, y: 2040, cost: { wood: 14, stone: 4 }, chapter: 3, territory: 2 },
  { id: 5, type: 'bakery', x: 920, y: 2040, cost: { wood: 10, stone: 8, food: 4 }, chapter: 3, territory: 2 },
  { id: 6, type: 'forge', x: 2000, y: 1280, cost: { wood: 8, stone: 16 }, chapter: 4, territory: 3 },
  { id: 7, type: 'tower', x: 1040, y: 690, cost: { stone: 10, wood: 6, iron: 4 }, chapter: 5, territory: 0 },
  { id: 8, type: 'tower', x: 620, y: 1070, cost: { stone: 10, wood: 6, iron: 4 }, chapter: 5, territory: 0 },
  { id: 9, type: 'castle', x: 800, y: 520, cost: { wood: 20, stone: 24, iron: 10, food: 8 }, chapter: 6, territory: 0 },
  { id: 10, type: 'house', x: 480, y: 700, cost: { wood: 14, stone: 6 }, chapter: 8, territory: 0 },
  { id: 11, type: 'house', x: 1090, y: 1000, cost: { wood: 16, stone: 8 }, chapter: 8, territory: 0 },
  { id: 12, type: 'market', x: 1180, y: 800, cost: { wood: 18, stone: 12, iron: 4 }, chapter: 9, territory: 0 },
];

/** Максимум рівня будівлі. */
export const MAX_LEVEL = 3;

/** Ціна переходу на рівень `level` (2..3): від ціни першого рівня. */
export function upgradeCost(def: SiteDef, level: number): [ResType, number][] {
  return (Object.entries(def.cost) as [ResType, number][]).map(([t, n]) => [t, Math.ceil(n * 0.6 * level)]);
}

/** Точка появи двох овечок. */
export const SPAWN = { x: 800, y: 820 } as const;

/** Звідки приходять вовки на базовому острові (краї світу, усередині меж). */
export const WOLF_SPAWNS: readonly { x: number; y: number }[] = [
  { x: 120, y: 120 },
  { x: 1480, y: 140 },
  { x: 140, y: 1480 },
  { x: 1480, y: 1480 },
];

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface TerritoryDef {
  id: number;
  /** З якої глави територія відкрита. */
  chapter: number;
  rect: Rect;
  /** Міст до території: настил (візуальний прямокутник) і з якої території він іде. */
  bridge?: { rect: Rect; axis: 'x' | 'y'; from: number };
  /** Звідки приходять вовки, коли гравці на цій території. */
  spawns: readonly { x: number; y: number }[];
}

/**
 * Території. 0 - початковий острів (як у MVP, координати не міняти!), далі - маленькі острови з мостами; відкриваються з главою.
 * Нові - лише в кінець.
 */
export const TERRITORIES: readonly TerritoryDef[] = [
  { id: 0, chapter: 1, rect: { x0: 0, y0: 0, x1: 1600, y1: 1600 }, spawns: WOLF_SPAWNS },
  {
    id: 1,
    chapter: 2,
    rect: { x0: 1760, y0: 220, x1: 2360, y1: 820 },
    bridge: { rect: { x0: 1600, y0: 480, x1: 1760, y1: 600 }, axis: 'x', from: 0 },
    spawns: [{ x: 2300, y: 280 }, { x: 2300, y: 760 }],
  },
  {
    id: 2,
    chapter: 3,
    rect: { x0: 500, y0: 1760, x1: 1100, y1: 2360 },
    bridge: { rect: { x0: 700, y0: 1600, x1: 820, y1: 1760 }, axis: 'y', from: 0 },
    spawns: [{ x: 560, y: 2300 }, { x: 1040, y: 2300 }],
  },
  {
    id: 3,
    chapter: 4,
    rect: { x0: 1760, y0: 980, x1: 2360, y1: 1580 },
    bridge: { rect: { x0: 1940, y0: 820, x1: 2060, y1: 980 }, axis: 'y', from: 1 },
    spawns: [{ x: 2300, y: 1040 }, { x: 2300, y: 1520 }],
  },
  {
    id: 4,
    chapter: 7,
    rect: { x0: 1760, y0: 1740, x1: 2360, y1: 2340 },
    bridge: { rect: { x0: 1940, y0: 1580, x1: 2060, y1: 1740 }, axis: 'y', from: 3 },
    spawns: [{ x: 2300, y: 1800 }, { x: 2300, y: 2280 }],
  },
];

/** Цілі глав. build - побудувати майданчик, gather - сумарно добути/забрати ресурс, kills - вбити вовків, boss - вбити вожака. */
export type GatherRes = 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b';
export type GoalDef =
  | { kind: 'build'; site: number }
  | { kind: 'gather'; res: GatherRes; need: number }
  | { kind: 'kills'; need: number }
  | { kind: 'boss' }
  /** Сложить на склад N фруктов (счётчик за главу). */
  | { kind: 'deposit'; need: number }
  /** Здание `site` достигло уровня `level`. */
  | { kind: 'level'; site: number; level: number }
  /** Население королевства (жителей всего). */
  | { kind: 'pop'; need: number }
  /** Маленьких овечек выросло за главу. */
  | { kind: 'grown'; need: number }
  /** Обменов на рынке за главу. */
  | { kind: 'trade'; need: number }
  /** На складе лежит не меньше N предметов всего. */
  | { kind: 'stock'; need: number }
  /** Инструмент `tool` (0 меч, 1 топор, 2 кирка, 3 рюкзак) достиг уровня `level`. */
  | { kind: 'tool'; tool: number; level: number };

export interface ChapterDef {
  id: number;
  /** Нагорода кожному гравцю за завершення (рубіни), раз на (гравець, глава). */
  rubies: number;
  goals: readonly GoalDef[];
}

/** Глави 1-10. Глава `CHAPTERS.length + 1` означає «кампанію пройдено» (вільна гра). */
export const CHAPTERS: readonly ChapterDef[] = [
  { id: 1, rubies: 5, goals: [{ kind: 'build', site: 0 }] },
  { id: 2, rubies: 8, goals: [{ kind: 'build', site: 1 }, { kind: 'build', site: 2 }, { kind: 'build', site: 3 }] },
  { id: 3, rubies: 10, goals: [{ kind: 'build', site: 4 }, { kind: 'build', site: 5 }, { kind: 'gather', res: 'f', need: 10 }] },
  { id: 4, rubies: 12, goals: [{ kind: 'build', site: 6 }, { kind: 'gather', res: 'i', need: 8 }] },
  { id: 5, rubies: 15, goals: [{ kind: 'build', site: 7 }, { kind: 'build', site: 8 }, { kind: 'kills', need: 6 }] },
  { id: 6, rubies: 25, goals: [{ kind: 'build', site: 9 }, { kind: 'boss' }] },
  // Этап 2 (главы 7-10). Всё добывается возобновляемо: плоды (метка роста), еда, железо; ничего невосстановимого.
  {
    id: 7,
    rubies: 18,
    goals: [
      { kind: 'gather', res: 'a', need: 8 },
      { kind: 'gather', res: 'p', need: 6 },
      { kind: 'gather', res: 'b', need: 6 },
      { kind: 'deposit', need: 12 },
      { kind: 'level', site: 1, level: 2 },
    ],
  },
  {
    id: 8,
    rubies: 20,
    goals: [{ kind: 'build', site: 10 }, { kind: 'build', site: 11 }, { kind: 'pop', need: 12 }, { kind: 'grown', need: 2 }, { kind: 'level', site: 0, level: 2 }],
  },
  { id: 9, rubies: 22, goals: [{ kind: 'build', site: 12 }, { kind: 'trade', need: 4 }, { kind: 'stock', need: 40 }] },
  {
    id: 10,
    rubies: 25,
    goals: [
      { kind: 'level', site: 6, level: 2 },
      { kind: 'tool', tool: 0, level: 2 },
      { kind: 'tool', tool: 1, level: 1 },
      { kind: 'tool', tool: 2, level: 1 },
      { kind: 'tool', tool: 3, level: 2 },
    ],
  },
];
/** Глава, на которой после замка появляется вожак (исторически - последняя глава кампании). */
export const BOSS_CHAPTER = 6;

/** Виробництво: будівля раз на interval мс кладе 1 одиницю у свій склад (до stockCap); швидше з жителями й рівнем. */
export const PRODUCTION: Partial<Record<BuildingType, { res: ResType; everyMs: number }>> = {
  sawmill: { res: 'wood', everyMs: 12_000 },
  farm: { res: 'food', everyMs: 14_000 },
  bakery: { res: 'food', everyMs: 20_000 },
};

export const STOCK_CAP = 8;
export const MAX_VILLAGERS = 10;

/** Жители: вместимость дома `base + level`, замок даёт `castle` мест; детёныш растёт `growMs`, новый житель раз в `birthMs`, если на складе есть еда. */
export const POP = {
  houseBase: 2,
  castle: 2,
  birthMs: 45_000,
  growMs: 90_000,
  /** Сколько единиц еды (еда, затем плоды) уходит со склада на одного нового жителя. */
  birthCost: 2,
  /** Здоровье по возрасту (в половинках сердец): задел под урон волков (этап 3). */
  hpAdult: 4,
  hpKid: 2,
  /** Одновременно живут (отображаются и считаются «активными») не больше стольких. */
  active: 10,
} as const;
/** Плоды: код -> сколько половинок сердца лечит. */
export const FRUIT_HEAL: Record<string, number> = { a: 2, p: 2, b: 1 };

/** Рынок: фиксированные курсы. Цена в «монетах», партия `lot` штук отдаётся, получаешь floor(lot * цена_отдаваемого * keepPct / 100 / цена_получаемого). */
export const MARKET = {
  lot: 5,
  /** Сколько процентов стоимости возвращается при обмене (остальное - комиссия рынка). */
  keepPct: 80,
  maxLots: 10,
  value: { w: 1, s: 2, f: 2, i: 4, a: 1, p: 1, b: 1 } as Record<string, number>,
} as const;
/** Сколько штук `to` даёт `lots` партий `from` (0 - обмен невозможен). */
export function marketGet(from: string, to: string, lots: number): number {
  const vf = MARKET.value[from];
  const vt = MARKET.value[to];
  if (!vf || !vt || from === to) return 0;
  return Math.floor((MARKET.lot * lots * vf * MARKET.keepPct) / (100 * vt));
}

/** Вежа: дальність (рівень 1), приріст дальності за кожен наступний рівень, інтервал пострілу (мс), шкода = рівень. */
export const TOWER = { range: 280, rangePerLevel: 30, everyMs: 1400 } as const;

/** Дальність вежі за рівнем. */
export function towerRange(level: number): number {
  return TOWER.range + TOWER.rangePerLevel * Math.max(0, level - 1);
}

/** Реєстр ресурсів спільного складу: код -> з якої глави відкритий. Нові коди (a, p, b, h, r, c) поки лише зберігаються - їх виробництво це наступні етапи. */
export const STORE_RES: Record<string, { unlockChapter: number }> = {
  w: { unlockChapter: 1 },
  s: { unlockChapter: 1 },
  f: { unlockChapter: 3 },
  i: { unlockChapter: 4 },
  a: { unlockChapter: 7 },
  p: { unlockChapter: 7 },
  b: { unlockChapter: 7 },
  h: { unlockChapter: 7 },
  r: { unlockChapter: 7 },
  c: { unlockChapter: 17 },
};

/** Сумарна місткість спільного складу за рівнем будівлі «склад» (1..3). */
export const STORAGE_CAP: readonly number[] = [60, 120, 200];

/** Інструменти (кузня): індекс у `tools`. Ціна рівня L (1..3) - `cost[L-1]`, у кодах ресурсів; у соло через `scaled`. */
export type ToolCost = Partial<Record<'w' | 's' | 'f' | 'i', number>>;
export const TOOLS = {
  names: ['sword', 'axe', 'pick', 'bag'],
  maxLevel: 3,
  /** Ефекти: axe/pick - інтервал добування ×(1 - gatherCut*рівень); bag - +bagCapacity*рівень до рюкзака; sword - +1 шкоди за рівень. */
  gatherCut: 0.12,
  bagCapacity: 4,
  cost: [
    [{ s: 6, i: 2 }, { s: 10, i: 5 }, { s: 16, i: 10 }],
    [{ w: 8, s: 2 }, { w: 14, s: 4, i: 2 }, { w: 20, s: 8, i: 5 }],
    [{ w: 6, s: 6 }, { w: 10, s: 10, i: 3 }, { w: 16, s: 14, i: 6 }],
    [{ w: 10 }, { w: 16, s: 6, f: 4 }, { w: 24, s: 10, i: 4, f: 8 }],
  ] as readonly (readonly ToolCost[])[],
} as const;

/** Відпочинок у домі: перезарядка на гравця, мс. */
export const HOUSE_REST_COOLDOWN_MS = 20_000;

/** Вожак фіналу. */
export const BOSS = { hp: 24, speed: 58, radius: 36, biteRange: 46, escorts: 2 } as const;

/** Радіус «твердості» збудованої будівлі: овечки не заходять ближче (клієнт рахує так само). */
export const SOLID_RADIUS: Record<BuildingType, number> = {
  house: 64,
  storage: 72,
  sawmill: 70,
  farm: 70,
  bakery: 64,
  forge: 64,
  tower: 40,
  castle: 96,
  market: 70,
};

/** Режим гри: одиночна (один гравець) або кооператив (двоє). */
export type KingdomMode = 'solo' | 'coop';

/** Підлаштування під одного гравця: дешевше будувати, менше вовків, слабший вожак. Нагороди (рубіни) не змінюються. */
export const SOLO = { costMul: 0.6, needMul: 0.6, wolfMaxMul: 0.6, wolfEveryMul: 1.25, bossHpMul: 0.65, bossEscorts: 1 } as const;

/** Кількість (ціна, ціль «збери/вбий N») з урахуванням режиму: у соло 60% з округленням угору, не менше 1. */
export function scaled(n: number, solo: boolean): number {
  return solo ? Math.max(1, Math.ceil(n * SOLO.costMul)) : n;
}
