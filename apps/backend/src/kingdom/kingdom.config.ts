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
    /** Скільки одиниць падає з рюкзака після укусу вовка. */
    biteLoss: 3,
    biteStunMs: 1200,
    biteKnockback: 46,
  },

  node: {
    treeRes: 5,
    rockRes: 6,
    treeRegenMs: 45_000,
    rockRegenMs: 60_000,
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
  },

  /** Бонус до місткості рюкзака від побудованого складу. */
  storageCapacityBonus: 4,
} as const;

export type ResType = 'wood' | 'stone' | 'food' | 'iron';
/** Короткі коди типів у рюкзаку й мережі. */
export const RES_CODE: Record<ResType, string> = { wood: 'w', stone: 's', food: 'f', iron: 'i' };

export type BuildingType = 'house' | 'storage';

export interface SiteDef {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  /** Скільки яких ресурсів треба здати. */
  cost: Partial<Record<ResType, number>>;
  /** З якої глави майданчик відкритий. */
  chapter: number;
}

/** Фіксовані будівельні майданчики (рівні для обох гравців, не залежать від seed). */
export const SITES: readonly SiteDef[] = [
  { id: 0, type: 'house', x: 690, y: 760, cost: { wood: 8 }, chapter: 1 },
  { id: 1, type: 'storage', x: 900, y: 880, cost: { wood: 6, stone: 4 }, chapter: 2 },
];

/** Точка появи двох овечок. */
export const SPAWN = { x: 800, y: 820 } as const;

/** Звідки приходять вовки (краї світу, усередині меж). */
export const WOLF_SPAWNS: readonly { x: number; y: number }[] = [
  { x: 120, y: 120 },
  { x: 1480, y: 140 },
  { x: 140, y: 1480 },
  { x: 1480, y: 1480 },
];

export interface ChapterDef {
  id: number;
  /** Нагорода кожному гравцю за завершення (рубіни), раз на (гравець, глава). */
  rubies: number;
  /** Чи глава реалізована в цій версії. */
  ready: boolean;
}

export const CHAPTERS: readonly ChapterDef[] = [
  { id: 1, rubies: 5, ready: true },
  { id: 2, rubies: 8, ready: false },
  { id: 3, rubies: 10, ready: false },
  { id: 4, rubies: 12, ready: false },
  { id: 5, rubies: 15, ready: false },
  { id: 6, rubies: 25, ready: false },
];
