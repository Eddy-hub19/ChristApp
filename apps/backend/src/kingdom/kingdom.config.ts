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
    /** Ходьба пешком. Зеркало: PLAYER_SPEED на клиенте. */
    speed: 144,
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
    /** Отталкивание от удара: столько мс овечка не слушается. Должно быть заметно короче паузы между укусами любого врага. */
    biteStunMs: 250,
    /** Неуязвимость после полученного урона (считается от удара, оглушение входит в неё). */
    invulnMs: 700,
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

export type BuildingType = 'house' | 'storage' | 'sawmill' | 'farm' | 'bakery' | 'forge' | 'tower' | 'castle' | 'market' | 'barracks' | 'well' | 'dock' | 'garden' | 'armory' | 'apothecary' | 'smelter' | 'townhall' | 'bigpier' | 'shipyard' | 'shipstore' | 'helperhouse';

export interface SiteDef {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  /** Скільки яких ресурсів треба здати для першого рівня. */
  cost: Partial<Record<ResType, number>>;
  /** Дополнительная цена предметами склада (код -> сколько), напр. шерсть 'l'; платится со склада вместе с `cost`. Только для зданий, строящихся со склада (ратуша). */
  extra?: Record<string, number>;
  /** З якої глави майданчик відкритий (територія майданчика відкривається тоді ж). */
  chapter: number;
  /** Територія, де стоїть майданчик. */
  territory: number;
}

/**
 * Фіксовані будівельні майданчики. Порядок і id НЕЗМІННІ: у збережених королівствах стан лежить за id (0 і 1 були в MVP).
 * Нові - лише в кінець.
 */
/** Прежние места перенесённых зданий (дом №11 - от склада к домам, домик огородника - к краю острова): узлы там по-прежнему расчищены, трава естественная. */
export const MOVED_SITE_SPOTS: readonly { x: number; y: number }[] = [{ x: 1090, y: 1000 }, { x: 1390, y: 1290 }];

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
  { id: 11, type: 'house', x: 400, y: 860, cost: { wood: 16, stone: 8 }, chapter: 8, territory: 0 },
  { id: 12, type: 'market', x: 1180, y: 800, cost: { wood: 18, stone: 12, iron: 4 }, chapter: 9, territory: 0 },
  { id: 13, type: 'barracks', x: 1060, y: 470, cost: { wood: 24, stone: 20, iron: 8 }, chapter: 12, territory: 0 },
  /** 1.2: колодец - постоянный источник воды (до появления реки). */
  { id: 14, type: 'well', x: 840, y: 680, cost: { wood: 6, stone: 6 }, chapter: 2, territory: 0 },
  /** 1.2, этап 3Б: причал на южном берегу у реки (нужен для удочки и лодки). */
  { id: 15, type: 'dock', x: 1330, y: 1520, cost: { wood: 20, stone: 8 }, chapter: 17, territory: 0 },
  /** 1.2, этап 3В: огород (грядки вокруг площадки) в свободном углу острова. */
  { id: 16, type: 'garden', x: 1535, y: 1210, cost: { wood: 18, stone: 6 }, chapter: 22, territory: 0 },
  { id: 17, type: 'armory', x: 1860, y: 1350, cost: { wood: 20, stone: 10, iron: 5 }, chapter: 24, territory: 3 },
  /** Аптекарская лавка (с главы 26): на главном острове у южного берега, вдали от зданий, огорода, причала и мостов. */
  { id: 18, type: 'apothecary', x: 1040, y: 1400, cost: { wood: 120, stone: 80, iron: 20 }, chapter: 26, territory: 0 },
  /** Великая ратуша (глава 26): в центре-юге главного острова, между складом, домами и аптечной лавкой; строится со склада (500 дерева, 350 камня, 150 железа + 50 шерсти). */
  { id: 19, type: 'townhall', x: 860, y: 1170, cost: { wood: 500, stone: 350, iron: 150 }, extra: { l: 50 }, chapter: 26, territory: 0 },
  /** Плавильня (глава 27): на востоке главного острова между огородом и рынком; строится со склада, как ратуша. */
  { id: 20, type: 'smelter', x: 1330, y: 1050, cost: { wood: 180, stone: 250, iron: 80 }, chapter: 27, territory: 0 },
  /** Глава 10 «За горизонтом», бухта (территория 13, с главы 33). Все три строятся со склада. Цены общие для кооператива, соло считается через `scaled`. */
  { id: 21, type: 'bigpier', x: -230, y: 2420, cost: { wood: 100, stone: 60 }, chapter: 33, territory: 13 },
  { id: 22, type: 'shipyard', x: -610, y: 2250, cost: { wood: 160, stone: 100, iron: 30 }, chapter: 33, territory: 13 },
  { id: 23, type: 'shipstore', x: -120, y: 2200, cost: { wood: 60, stone: 40 }, chapter: 33, territory: 13 },
  /** Домик помощника: открывается перед главой 26, где нужно накопить сотни ресурсов. */
  { id: 24, type: 'helperhouse', x: 600, y: 1270, cost: { wood: 40, stone: 30 }, chapter: 25, territory: 0 },
];
export const BIGPIER_SITE = 21;
export const SHIPYARD_SITE = 22;
export const SHIPSTORE_SITE = 23;
/** Оружейная (после главы 23): общий склад щитов, луков и стрел королевства; стоит рядом с кузницей на её острове. */
export const ARMORY_SITE = 17;
export const ARMORY = { maxBows: 12, maxShields: 12, maxArrows: 200 } as const;
export const APOTHECARY_SITE = 18;
export const TOWNHALL_SITE = 19;
export const SMELTER_SITE = 20;
/** Радиус вокруг ратуши, где узлы (деревья, камни) расчищаются и не растут травы. */
export const TOWNHALL_CLEAR = 170;
export const GARDEN_SITE = 16;
export const WELL_SITE = 14;
export const DOCK_SITE = 15;

/** Максимум рівня будівлі. */
export const MAX_LEVEL = 3;
/** Склад прокачивается до 5 уровня (1.2); остальные здания по-прежнему до `MAX_LEVEL`. */
export const STORAGE_MAX_LEVEL = 7;
/** Пакет «после 30-й главы»: новые уровни склада, рюкзака, лодки, сундуков, колокольчик. Открывается с этой внутренней главы. */
export const ADVANCED_CHAPTER = 31;
/** До `ADVANCED_CHAPTER` склад растёт только до 5 уровня (как раньше). */
export const STORAGE_BASE_MAX_LEVEL = 5;
/** Огород улучшается до 4 уровня: каждый уровень добавляет грядки (см. `GARDEN_LEVELS`). */
export const GARDEN_MAX_LEVEL = 4;
export const maxLevelOf = (type: BuildingType): number => (type === 'garden' ? GARDEN_MAX_LEVEL : type === 'storage' ? STORAGE_MAX_LEVEL : type === 'armory' || type === 'apothecary' || type === 'townhall' || type === 'smelter' || type === 'bigpier' || type === 'shipyard' || type === 'shipstore' || type === 'helperhouse' ? 1 : MAX_LEVEL);

/** Цена уровней склада 4 и 5 (уровни 2-3 считаются по общей формуле, как раньше). */
const STORAGE_TOP_COST: Record<number, [ResType, number][]> = {
  4: [['wood', 30], ['stone', 22], ['iron', 8]],
  5: [['wood', 60], ['stone', 44], ['iron', 20]],
  6: [['wood', 120], ['stone', 90], ['iron', 45]],
  7: [['wood', 200], ['stone', 150], ['iron', 80]],
};

/** Цена уровней огорода 2-4 (общий уровень королевства, списывается со склада). */
const GARDEN_UPGRADE_COST: Record<number, [ResType, number][]> = {
  2: [['wood', 30], ['stone', 15]],
  3: [['wood', 60], ['stone', 30]],
  4: [['wood', 100], ['stone', 50], ['iron', 15]],
};

/** Максимум уровня здания с учётом главы королевства. */
export const siteMaxLevel = (type: BuildingType, chapter: number): number => (type === 'storage' && chapter < ADVANCED_CHAPTER ? STORAGE_BASE_MAX_LEVEL : maxLevelOf(type));

/** Ціна переходу на рівень `level` (2..max): від ціни першого рівня. */
export function upgradeCost(def: SiteDef, level: number): [ResType, number][] {
  if (def.type === 'garden') return (GARDEN_UPGRADE_COST[level] ?? []).map(([t, n]) => [t, n]);
  if (def.type === 'storage' && STORAGE_TOP_COST[level]) return STORAGE_TOP_COST[level].map(([t, n]) => [t, n]);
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
  /** Отступ области ходьбы от края прямоугольника (по умолчанию `KINGDOM.player.border`). Берег с естественной линией может уходить вглубь, но не дальше этого. */
  inset?: number;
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
  // Этап 3: тёмный лес с логовом (с главы 13) и опасная земля вожака (с главы 15). Оба строго на восток/юг от соседа: забор и мосты общие.
  {
    id: 5,
    chapter: 13,
    rect: { x0: 2520, y0: 220, x1: 3120, y1: 820 },
    bridge: { rect: { x0: 2360, y0: 480, x1: 2520, y1: 600 }, axis: 'x', from: 1 },
    spawns: [{ x: 3060, y: 280 }, { x: 3060, y: 760 }],
  },
  {
    id: 6,
    chapter: 15,
    rect: { x0: 2520, y0: 980, x1: 3120, y1: 1580 },
    bridge: { rect: { x0: 2360, y0: 1180, x1: 2520, y1: 1300 }, axis: 'x', from: 3 },
    spawns: [{ x: 3060, y: 1040 }, { x: 3060, y: 1520 }],
  },
  // 1.2, этап 3Б: остров лисиц. Добраться можно только на лодке (моста нет); поселение и клетки - этап 3В.
  {
    id: 7,
    chapter: 18,
    rect: { x0: 1250, y0: 2700, x1: 1850, y1: 3300 },
    spawns: [],
  },
  // Главы 23-24: густой лес с медвежьей пещерой (на юг от острова лисиц, мост общий) и лисья крепость за ним.
  {
    id: 8,
    chapter: 23,
    rect: { x0: 1250, y0: 3460, x1: 1850, y1: 4060 },
    bridge: { rect: { x0: 1440, y0: 3300, x1: 1560, y1: 3460 }, axis: 'y', from: 7 },
    spawns: [],
  },
  {
    id: 9,
    chapter: 24,
    rect: { x0: 1250, y0: 4220, x1: 1850, y1: 4820 },
    bridge: { rect: { x0: 1440, y0: 4060, x1: 1560, y1: 4220 }, axis: 'y', from: 8 },
    spawns: [],
  },
  // Глава 27: горный остров с заброшенной шахтой. Моста нет: добраться можно по воде (разлив реки), причал - мини-причал с id 10 на южном берегу.
  {
    id: 10,
    chapter: 27,
    rect: { x0: 2520, y0: 1740, x1: 3120, y1: 2340 },
    spawns: [],
  },
  // Глава 28: королевство курочек. Большой остров (760x760) к востоку от горного и леса, моста нет: причал с id 11 на западном берегу.
  // Обычные волки здесь сами не появляются (spawns пуст): нападение - событие обороны (`HEN.defense`, точки `HEN.spawns`).
  {
    id: 11,
    chapter: 28,
    rect: { x0: 3440, y0: 1300, x1: 4200, y1: 2060 },
    spawns: [],
  },
  // Глава 29: древний остров с руинами исчезнувшей цивилизации и закрытым храмом. К востоку от острова курочек (разлив воды общий), моста нет:
  // причал с id 12 на западном берегу. Волки здесь не появляются (spawns пуст): стражи руин - `ANCIENT.guards`.
  {
    id: 12,
    chapter: 29,
    rect: { x0: 4440, y0: 1300, x1: 5200, y1: 2060 },
    spawns: [],
  },
  // Глава 33 (глава 10 «За горизонтом»): бухта на южном побережье. Мост от домашнего острова, волков нет. Берег рисуется естественной линией
  // внутри отступа `inset`, поэтому область ходьбы - прямоугольник меньше. Старые острова не тронуты.
  {
    id: 13,
    chapter: 33,
    rect: { x0: -760, y0: 1780, x1: 360, y1: 2560 },
    bridge: { rect: { x0: 100, y0: 1600, x1: 220, y1: 1780 }, axis: 'y', from: 0 },
    spawns: [],
    inset: 100,
  },
];

/**
 * Бухта: геометрия порта (все числа в игровых координатах). `basin` - глубокая вода перед берегом для большого корабля (разворот, подход к причалу),
 * она входит в воду разлива (`riverRects`) с главы 33. Причал выходит от кромки воды на юг; рядом с его корнем свободная площадка посадки.
 */
/**
 * Открытое море большого корабля: весь архипелаг и вода вокруг него. Восточнее `x1` лежат интерьерные зоны (шахта, храм и др.
 * хранятся в тех же координатах), поэтому дальше море не продолжается. На границе стоит стена тумана.
 */
export const SEA = { x0: -3200, y0: -1200, x1: 4180, y1: 6400 } as const;

export const BAY = {
  territory: 13,
  chapter: 33,
  basin: { x0: -1000, y0: 2560, x1: 460, y1: 3300 } as Rect,
  /** Большой причал: настил от берега (в бухте, где береговая линия вдавлена) в воду. */
  pier: { x: -130, y0: 2440, y1: 2800, half: 40, walkHalf: 30, shore: 2475, territory: 13, direction: 1 } as const,
  /** Площадка посадки и сбора отряда: свободный круг у корня причала (зданий и препятствий нет). */
  muster: { x: -130, y: 2400, r: 150 } as const,
  /** Стапель верфи: ось по y, нос корабля к воде (на юг). */
  slip: { x: -440, y0: 2130, y1: 2540, half: 62 } as const,
  /** Рабочие места корабелов вокруг верфи и склада: верстак, пила, канатная дорожка, штабель досок, склад. */
  stations: [
    { x: -520, y: 2155 }, { x: -360, y: 2175 }, { x: -330, y: 2300 }, { x: -540, y: 2380 }, { x: -230, y: 2230 },
  ] as readonly { x: number; y: number }[],
  /** Дверь домика корабелов: к ней идут вечером, там и ночуют. */
  bunk: { x: -640, y: 2130 } as const,
} as const;

/** Цілі глав. build - побудувати майданчик, gather - сумарно добути/забрати ресурс, kills - вбити вовків, boss - вбити вожака. */
export type StatGoal = 'zones' | 'freed' | 'wait' | 'loaded' | 'arr' | 'homed' | 'plant' | 'watered' | 'harvest' | 'wool' | 'crops' | 'gold' | 'ingot';
/** Что считает цель `have`: код предмета склада или 'food' (сумма съедобных кодов, см. `isFoodCode`). */
export type HaveRes = 'w' | 's' | 'i' | 'l' | 'food';
export type GatherRes = 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b';
export type GoalDef =
  | { kind: 'build'; site: number }
  | { kind: 'gather'; res: GatherRes; need: number }
  | { kind: 'kills'; need: number }
  | { kind: 'boss' }
  /** 1.2, этап 3В: счётчик за главу (см. STAT_GOALS) с нужным значением. */
  | { kind: 'stat'; key: StatGoal; need: number }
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
  | { kind: 'tool'; tool: number; level: number }
  /** Этап 3: убить N похитителей, освободить N жителей (любым способом), освободить N проклятых, пережить N волн осады, нанять N стражников, альфа-волк. */
  | { kind: 'protect'; need: number }
  | { kind: 'curefree'; need: number }
  | { kind: 'siege'; need: number }
  | { kind: 'guards'; need: number }
  | { kind: 'alpha' }
  /** 1.2, этап 3Б: найти место из `CLUES`, иметь удочку, поймать N рыб за главу, N еды на складе (запасы в дорогу), построить лодку, сесть в лодку. */
  | { kind: 'clue'; id: number }
  | { kind: 'rod' }
  | { kind: 'catch'; need: number }
  | { kind: 'provisions'; need: number }
  | { kind: 'boat' }
  | { kind: 'board' }
  /** Главы 23-25: побеждён сюжетный зверь (0 медведь, 1 король лисиц). */
  | { kind: 'beast'; id: number }
  /** Глава 24-25: этапы крепости (FORT_BIT): двор очищен, ворота открыты, клетки открыты, главный двор достигнут, все освобождённые дома. */
  | { kind: 'fort'; bit: number }
  /** Глава 26: на складе и в рюкзаках всего не меньше `need` (накопленное засчитывается, ничего не списывается; достигнутое остаётся засчитанным до конца главы). */
  | { kind: 'have'; res: HaveRes; need: number }
  /** Глава 26: улучшено зданий за главу (засчитывается само, когда улучшать больше нечего). */
  | { kind: 'upgrades'; need: number }
  /** Глава 27: интерьерная зона `zone` исследована целиком (все участки открыты и все точки осмотра осмотрены). */
  | { kind: 'explore'; zone: number }
  /** Глава 28: поговорить с королём курочек (игрок подошёл к нему на радиус). */
  | { kind: 'meet' }
  /** Глава 28: доставлено королевству курочек `need` единиц ресурса (передача осознанным действием у короля, со склада; 'f' - любая еда). */
  | { kind: 'deliver'; res: HenRes; need: number }
  /** Глава 28: восстановлено повреждённых построек курочек. */
  | { kind: 'repair'; need: number }
  /** Глава 28: поселение курочек защищено от волков. */
  | { kind: 'defend' }
  /** Глава 28: торговое соглашение заключено (флаг `tradePact`) и король рассказал легенду. */
  | { kind: 'pact' }
  /** Глава 29: исследованы все точки руин (надписи, фрески, колонны). */
  | { kind: 'ruins' }
  /** Глава 29: найдено `need` древних табличек (общие сюжетные предметы королевства, в рюкзак не попадают). */
  | { kind: 'tablets'; need: number }
  /** Глава 29: решены все древние загадки (механизм, каменные диски, нажимные плиты). */
  | { kind: 'riddles' }
  /** Глава 29: послание расшифровано у алтаря (три таблички и открытый алтарь). */
  | { kind: 'decipher' }
  /** Глава 29: вход в храм открыт (ворота разошлись). */
  | { kind: 'temple' }
  | { kind: 'templeStage'; section: number }
  | { kind: 'crown' }
  /** Блок 2 (глава 10 «За горизонтом»): сюжетная веха `id` (биты `ms` экспедиции, см. kingdom.expedition.ts). */
  | { kind: 'ms'; id: number }
  /** Блок 3 (глава 11+): осмотрены все точки `points` интерьерной зоны `zone` (прогресс - сколько осмотрено). */
  | { kind: 'zp'; zone: number; points: readonly number[] }
  /** Корабль построен до этапа `stage` включительно. */
  | { kind: 'ship'; stage: number }
  /** На верфи изготовлено `need` штук предмета `code` за главу. */
  | { kind: 'craft'; code: string; need: number }
  /** В трюме корабля лежит не меньше `need` единиц `code` (для групп: `food`, `med`, `tool`). */
  | { kind: 'hold'; code: string; need: number }
  /** Глава 34: на складе корабельных материалов верфи лежит не меньше `need` предметов с кодом `code` (в соло - через `scaled`). */
  | { kind: 'depot'; code: string; need: number }
  /** Глава 34: столько жителей работают по профессии `job`. */
  | { kind: 'job'; job: number; need: number };
/** Ресурсы, которые передают королевству курочек: дерево, камень, еда (любые съедобные коды склада), железо. */
export type HenRes = 'w' | 's' | 'f' | 'i';

export interface ChapterDef {
  id: number;
  /** Нагорода кожному гравцю за завершення (рубіни), раз на (гравець, глава). */
  goals: readonly GoalDef[];
}

/** Глави 1-10. Глава `CHAPTERS.length + 1` означає «кампанію пройдено» (вільна гра). */
export const CHAPTERS: readonly ChapterDef[] = [
  { id: 1, goals: [{ kind: 'build', site: 0 }] },
  { id: 2, goals: [{ kind: 'build', site: 1 }, { kind: 'build', site: 2 }, { kind: 'build', site: 3 }] },
  { id: 3, goals: [{ kind: 'build', site: 4 }, { kind: 'build', site: 5 }, { kind: 'gather', res: 'f', need: 10 }] },
  { id: 4, goals: [{ kind: 'build', site: 6 }, { kind: 'gather', res: 'i', need: 8 }] },
  { id: 5, goals: [{ kind: 'build', site: 7 }, { kind: 'build', site: 8 }, { kind: 'kills', need: 6 }] },
  { id: 6, goals: [{ kind: 'build', site: 9 }, { kind: 'boss' }] },
  // Этап 2 (главы 7-10). Всё добывается возобновляемо: плоды (метка роста), еда, железо; ничего невосстановимого.
  {
    id: 7,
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
    goals: [{ kind: 'build', site: 10 }, { kind: 'build', site: 11 }, { kind: 'build', site: 14 }, { kind: 'pop', need: 12 }, { kind: 'grown', need: 2 }, { kind: 'level', site: 0, level: 2 }],
  },
  { id: 9, goals: [{ kind: 'build', site: 12 }, { kind: 'trade', need: 4 }, { kind: 'stock', need: 40 }] },
  {
    id: 10,
    goals: [
      { kind: 'level', site: 6, level: 2 },
      { kind: 'tool', tool: 0, level: 2 },
      { kind: 'tool', tool: 1, level: 1 },
      { kind: 'tool', tool: 2, level: 1 },
      { kind: 'tool', tool: 3, level: 2 },
    ],
  },
  // Этап 3 (главы 11-15). Цели выполнимы без риска: события повторяются сами, жители не гибнут (ранение, плен -> проклятие -> освобождение).
  { id: 11, goals: [{ kind: 'protect', need: 3 }] },
  { id: 12, goals: [{ kind: 'build', site: 13 }, { kind: 'guards', need: 2 }, { kind: 'level', site: 7, level: 2 }] },
  { id: 13, goals: [{ kind: 'protect', need: 3 }] },
  { id: 14, goals: [{ kind: 'siege', need: 3 }, { kind: 'pop', need: 12 }] },
  { id: 15, goals: [{ kind: 'curefree', need: 3 }, { kind: 'alpha' }] },
  // 1.2, этап 3А: после «Великой ловушки» королевство пусто. Цели выполнимы без жителей: добыча руками.
  // Глава 16: вернуться домой, найти пустые дома, следы лисиц, берег и след корабля; запасы - подготовка к поискам.
  { id: 16, goals: [{ kind: 'clue', id: 0 }, { kind: 'clue', id: 1 }, { kind: 'clue', id: 2 }, { kind: 'clue', id: 3 }, { kind: 'clue', id: 4 }, { kind: 'gather', res: 'w', need: 30 }, { kind: 'gather', res: 's', need: 20 }, { kind: 'gather', res: 'f', need: 15 }] },
  { id: 17, goals: [{ kind: 'clue', id: 5 }, { kind: 'build', site: 15 }, { kind: 'rod' }, { kind: 'catch', need: 3 }, { kind: 'provisions', need: 12 }] },
  { id: 18, goals: [{ kind: 'boat' }, { kind: 'board' }] },
  // 1.2, этап 3В. 19: остров лисиц (разведка). 20: рынок, охрана, клетки. 21: перевозка. 22: возрождение, огород, шерсть.
  { id: 19, goals: [{ kind: 'clue', id: 9 }, { kind: 'clue', id: 10 }, { kind: 'clue', id: 11 }, { kind: 'clue', id: 12 }] },
  { id: 20, goals: [{ kind: 'clue', id: 13 }, { kind: 'clue', id: 14 }, { kind: 'stat', key: 'zones', need: 2 }, { kind: 'stat', key: 'freed', need: 2 }] },
  { id: 21, goals: [{ kind: 'stat', key: 'wait', need: 2 }, { kind: 'stat', key: 'loaded', need: 2 }, { kind: 'stat', key: 'arr', need: 1 }, { kind: 'stat', key: 'homed', need: 2 }] },
  { id: 22, goals: [{ kind: 'build', site: 16 }, { kind: 'stat', key: 'plant', need: 3 }, { kind: 'stat', key: 'watered', need: 3 }, { kind: 'stat', key: 'harvest', need: 3 }, { kind: 'stat', key: 'wool', need: 2 }, { kind: 'provisions', need: 20 }] },
  // 1.2, этап 4: лес, крепость, король лисиц. Все цели выполнимы после поражения: зверь лечится, игроки оживают у дома.
  { id: 23, goals: [{ kind: 'beast', id: 0 }] },
  { id: 24, goals: [{ kind: 'fort', bit: 1 }, { kind: 'fort', bit: 2 }, { kind: 'fort', bit: 4 }, { kind: 'fort', bit: 8 }] },
  { id: 25, goals: [{ kind: 'beast', id: 1 }, { kind: 'fort', bit: 16 }] },
  // Главы 26-30 (наследие древних). 26: процветание - накопленное засчитывается, улучшения, Великая ратуша.
  {
    id: 26,
    goals: [
      { kind: 'have', res: 'w', need: 300 },
      { kind: 'have', res: 's', need: 350 },
      { kind: 'have', res: 'food', need: 250 },
      { kind: 'have', res: 'i', need: 150 },
      { kind: 'have', res: 'l', need: 50 },
      { kind: 'catch', need: 30 },
      { kind: 'stat', key: 'crops', need: 60 },
      { kind: 'upgrades', need: 3 },
      { kind: 'build', site: 19 },
    ],
  },
  // Глава 27: золотая жила. Найти шахту (улика у входа), исследовать её (все участки и точки осмотра), победить пещерного медведя, плавильня, руда и слитки.
  {
    id: 27,
    goals: [
      { kind: 'explore', zone: 0 },
      { kind: 'beast', id: 2 },
      { kind: 'build', site: 20 },
      { kind: 'stat', key: 'gold', need: 150 },
      { kind: 'stat', key: 'ingot', need: 50 },
    ],
  },
  // Глава 28: пернатые соседи. Добраться до острова и встретить короля, помочь запасами (со склада, у короля), починить три постройки,
  // отбить волков и заключить торговое соглашение (его читает торговля ратуши).
  {
    id: 28,
    goals: [
      { kind: 'clue', id: 21 },
      { kind: 'meet' },
      { kind: 'deliver', res: 'w', need: 200 },
      { kind: 'deliver', res: 's', need: 150 },
      { kind: 'deliver', res: 'f', need: 150 },
      { kind: 'deliver', res: 'i', need: 30 },
      { kind: 'repair', need: 3 },
      { kind: 'defend' },
      { kind: 'pact' },
    ],
  },
  // Глава 29: следы исчезнувших. Добраться до древнего острова, осмотреть руины, найти три таблички (завал, механизм, стражи), решить загадки,
  // расшифровать послание у алтаря и открыть ворота храма. Подземный храм - глава 30.
  {
    id: 29,
    goals: [
      { kind: 'clue', id: 22 },
      { kind: 'ruins' },
      { kind: 'tablets', need: 3 },
      { kind: 'riddles' },
      { kind: 'decipher' },
      { kind: 'temple' },
    ],
  },
  {
    id: 30,
    goals: [
      { kind: 'templeStage', section: 1 },
      { kind: 'templeStage', section: 2 },
      { kind: 'templeStage', section: 3 },
      { kind: 'templeStage', section: 4 },
      { kind: 'templeStage', section: 5 },
      { kind: 'beast', id: 3 },
      { kind: 'crown' },
    ],
  },
];
/** Сколько глав в кампании целиком (остальные добавляются этапами 3Б, 3В и 4). */
export const CAMPAIGN_TOTAL = 30;
/** Глава, на которой после замка появляется вожак (исторически - последняя глава кампании). */
export const BOSS_CHAPTER = 6;

/** Виробництво: будівля раз на interval мс кладе 1 одиницю у свій склад (до stockCap); швидше з жителями й рівнем. */
export const PRODUCTION: Partial<Record<BuildingType, { res: ResType; everyMs: number }>> = {
  sawmill: { res: 'wood', everyMs: 12_000 },
  farm: { res: 'food', everyMs: 14_000 },
  bakery: { res: 'food', everyMs: 20_000 },
  /** Причал: только рыбаки (без них - ничего); в склад идёт карась. */
  dock: { res: 'food', everyMs: 16_000 },
  /** 3В: огород - шерсть (только стригали), склад - сбор плодов и грибов (собиратели), кузница - камень и железо (шахтёры). */
  garden: { res: 'food', everyMs: 18_000 },
  storage: { res: 'food', everyMs: 15_000 },
  forge: { res: 'stone', everyMs: 15_000 },
};
/** Код единицы выработки здания: счётчик `n` перебирает варианты (без случайности). */
export function prodCode(type: BuildingType, res: ResType, n: number, chapter: number): string {
  if (type === 'dock') return 'k';
  if (type === 'garden') return 'l';
  if (type === 'bakery') return 'r';
  if (type === 'storage') {
    const list = chapter >= 19 ? ['a', 'p', 'b', 'u'] : ['a', 'p', 'b'];
    return list[n % list.length];
  }
  if (type === 'forge') return n % 3 === 2 ? 'i' : 's';
  return RES_CODE[res];
}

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
/** Типы волков: общий механизм с параметрами (здоровье, скорость, урон в половинках сердец, укус, приоритет целей). Код `code` идёт по сети. */
export type WolfKind = 'normal' | 'fast' | 'kidnapper' | 'armored' | 'cursed' | 'alpha' | 'shield';
export type TargetClass = 'player' | 'resident' | 'guard' | 'structure';
export interface WolfType {
  code: number;
  hp: number;
  speed: number;
  dmg: number;
  biteRange: number;
  biteMs: number;
  /** Порядок предпочтения целей: первая группа, где есть кто-то в радиусе, и выбирается (ближайший в группе). */
  prefer: readonly TargetClass[];
}
export const WOLF_TYPES: Record<WolfKind, WolfType> = {
  normal: { code: 0, hp: 4, speed: 74, dmg: 1, biteRange: 34, biteMs: 1600, prefer: ['player', 'guard', 'resident', 'structure'] },
  fast: { code: 2, hp: 3, speed: 112, dmg: 1, biteRange: 32, biteMs: 1300, prefer: ['player', 'resident', 'guard', 'structure'] },
  kidnapper: { code: 3, hp: 5, speed: 82, dmg: 1, biteRange: 34, biteMs: 1600, prefer: ['resident', 'player', 'guard', 'structure'] },
  armored: { code: 4, hp: 9, speed: 58, dmg: 2, biteRange: 38, biteMs: 1900, prefer: ['structure', 'guard', 'player', 'resident'] },
  cursed: { code: 5, hp: 6, speed: 78, dmg: 1, biteRange: 34, biteMs: 1500, prefer: ['resident', 'player', 'guard', 'structure'] },
  alpha: { code: 6, hp: 120, speed: 66, dmg: 2, biteRange: 48, biteMs: 1500, prefer: ['player', 'guard', 'resident', 'structure'] },
  /** Волк со щитом: удары спереди (в секторе `TRAP.shieldArc`) блокируются, бить надо сбоку или со спины. */
  shield: { code: 7, hp: 14, speed: 60, dmg: 1, biteRange: 36, biteMs: 1700, prefer: ['player', 'guard', 'resident', 'structure'] },
};
/** Код (по сети) -> вид. Лидер главы 6 (boss) идёт кодом 1. */
export const WOLF_KIND_OF_CODE: Record<number, WolfKind> = { 0: 'normal', 2: 'fast', 3: 'kidnapper', 4: 'armored', 5: 'cursed', 6: 'alpha', 7: 'shield' };

/** Логова: куда уносят похищенных. Логово 1 на острове 5 (с главы 13), до этого - северо-западный угол базового острова (далеко от домов, огорода и причала; раньше было на (1400,1400) у огорода). Менять только вместе с зеркалом в kingdomMap.ts. */
export const LAIRS: readonly { x: number; y: number; territory: number; chapter: number }[] = [
  { x: 300, y: 300, territory: 0, chapter: 11 },
  { x: 2820, y: 520, territory: 5, chapter: 13 },
];
export const lairForChapter = (chapter: number) => (chapter >= LAIRS[1].chapter ? 1 : 0);
/** Радиус, где игрок освобождает пленных, и время «удержания» (мс). */
export const LAIR = { radius: 100, holdMs: 1500 } as const;

/** Похищения, ранения и осада. Все времена в мс; параметры по режимам - через `solo`. */
export const RAID = {
  /** Первая глава с похитителями. */
  fromChapter: 11,
  rescueMs: 90_000,
  /** Одновременно пленных (похищенных + проклятых): кооператив / одиночная. */
  maxCaptives: 2,
  maxCaptivesSolo: 1,
  /** Пауза между похищениями. */
  cooldownMs: 75_000,
  /** Как часто появляется похититель: в главах с целями про похищения (11, 13) и в остальных. */
  everyGoalMs: 70_000,
  everyMs: 180_000,
  /** Не похищаем, если здоровых жителей меньше. */
  minHealthy: 3,
  grabRange: 40,
  /** Предупреждение «!» перед захватом: волк стоит у жителя, удар мечом срывает захват. */
  windupMs: 3000,
  /** После сорванного захвата этот волк не пытается снова столько мс. */
  interruptedMs: 8000,
  /** Волк с жителем на руках бежит медленнее (доля обычной скорости; было 0.9). */
  carrierMul: 0.63,
  /** Иммунитет жителя от повторного похищения после спасения. */
  immuneMs: 60_000,
  /** Столько последних похищенных жителей не трогаем снова, пока есть другие. */
  recentKeep: 3,
  /** Время ранения и пауза до начала регенерации жителя, мс. */
  woundMs: 30_000,
  regenCalmMs: 8000,
  regenMs: 6000,
  /** Глава 15: раз в столько мс тёмная магия проклинает жителя (обучающее событие, пока цель не выполнена). */
  curseEveryMs: 50_000,
} as const;

/** Альфа-волк главы 15: со 60% здоровья призывает помощников и бьёт по площади с предупреждением (круг на земле), с 30% - ярость (быстрее, удары чаще). */
export const ALPHA = {
  /** Фазы по доле здоровья: 1 (>66%), 2 (33..66%), 3 (<33%, ярость). */
  phase2Frac: 0.66,
  phase3Frac: 0.33,
  rageSpeedMul: 1.25,
  firstSlamMs: 5000,
  /** Пауза между ударами по площади по фазам (мс). */
  slamEveryMs: [0, 0, 8000, 5500] as readonly number[],
  /** Сколько опасных зон за удар по фазам (одна на игрока + случайные рядом). */
  slamZones: [0, 0, 2, 3] as readonly number[],
  telegraphMs: 1300,
  radius: 96,
  /** Во сколько раз удар по площади сильнее обычного укуса. */
  slamMul: 2,
  /** Рывок: пауза по фазам, предупреждение, дальность, время рывка, урон (в укусах), ширина полосы. */
  dashEveryMs: [0, 9000, 7000, 5000] as readonly number[],
  dashTelegraphMs: 900,
  dashDist: 340,
  dashMs: 380,
  dashMul: 2,
  dashWidth: 54,
  /** Подкрепление при входе в фазу: быстрые волки и волки со щитами (кооператив / соло). */
  reinforce: { 2: { fast: 3, shield: 0 }, 3: { fast: 4, shield: 0 } } as Record<number, { fast: number; shield: number }>,
  reinforceSoloMul: 0.5,
  /** В ярости раз в столько мс приходят ещё два быстрых волка (пока живых волков меньше потолка). */
  rageReinforceMs: 22_000,
  rageReinforceMax: 9,
} as const;

/** 1.2, этап 3А: «Великая ловушка» главы 15. */
export const TRAP = {
  /** Ловушка срабатывает, когда игрок зашёл на проклятую землю глубже этой отметки по x. */
  triggerX: 2680,
  /** Сзади (у моста) нападают быстрые волки; впереди альфа; за ним волки со щитами. */
  behind: { x: 2570, y: 1280 },
  alphaAt: { x: 3000, y: 1280 },
  shieldAt: { x: 3070, y: 1280 },
  fast: 4,
  fastSolo: 2,
  /** Волков со щитами в ловушке нет (глава 15 упрощена); тип `shield` остаётся для других глав. */
  shields: 0,
  shieldsSolo: 0,
  /** Сектор блока щита (рад, полный угол спереди). */
  shieldArc: (Math.PI * 2) / 3,
  /** Лисицы начинают налёт через столько мс боя и уносят по жителю раз в `foxEveryMs`. */
  foxStartMs: 20_000,
  foxEveryMs: 3200,
  /** Нет живых игроков на проклятой земле дольше этого - бой сбрасывается (налёт продолжается). */
  resetMs: 8000,
  /** Старые королевства, уже прошедшие главу 15: налёт начнётся через столько мс после входа. */
  introMs: 6000,
} as const;

/** Игровые часы королевства: сутки 12 реальных минут, время идёт только пока в комнате есть игроки. Час 0..24. */
export const CLOCK = {
  dayMs: 720_000,
  /** Новое королевство начинается в 07:00 первого дня. */
  startHour: 7,
  /** Рынок открыт [open, close). */
  marketOpen: 8,
  marketClose: 23,
  /** Ночь (волки активнее, жители спят): [nightFrom, 24) и [0, nightTo). */
  nightFrom: 22,
  nightTo: 6,
  /** Во сколько раз реже/чаще обычные набеги днём и ночью. */
  dayWolfMul: 1.15,
  nightWolfMul: 0.7,
} as const;
export const CLOCK_START_MS = (CLOCK.startHour / 24) * CLOCK.dayMs;
export const hourOf = (clockMs: number): number => (((clockMs % CLOCK.dayMs) + CLOCK.dayMs) % CLOCK.dayMs / CLOCK.dayMs) * 24;
export const dayOf = (clockMs: number): number => Math.floor(clockMs / CLOCK.dayMs) + 1;
export const isMarketOpen = (hour: number): boolean => hour >= CLOCK.marketOpen && hour < CLOCK.marketClose;
export const isNightHour = (hour: number): boolean => hour >= CLOCK.nightFrom || hour < CLOCK.nightTo;

/** 1.2: потребности жителей. Считаются одним проходом раз в `everyMs` (без таймеров на жителя); голод и жажда не убивают: замедляют работу и взросление. */
export const NEEDS = {
  everyMs: 5000,
  /** Расход за проход (ночью вдвое меньше). */
  foodDrop: 0.45,
  waterDrop: 0.7,
  /** Ниже этого порога житель сам берёт еду/воду со склада. */
  hungry: 50,
  thirsty: 50,
  /** Ниже этого - «плохо»: работа вдвое медленнее, малыши не растут. */
  low: 25,
  start: 80,
  /** Сытость от еды со склада (порядок = приоритет). */
  foodGain: { r: 60, f: 40, o: 40, a: 35, p: 35, k: 30, b: 25, t: 40, v: 30, d: 30, u: 25, j: 35, m: 45, x: 70 } as Record<string, number>,
  waterGain: 50,
  slowMul: 0.5,
  /** Раз в столько мс клиент получает сводку сытости/воды/здоровья. */
  digestMs: 8000,
  /** Игрок отдаёт жителю: сытость от одной единицы - как со склада; воды +50. */
} as const;

/** Профессии взрослых овечек: id -> здание, где работают, и во сколько раз полезнее обычного жителя. Новые открываются вместе с механиками (рыбак, пастух...). */
export const JOBS: Record<number, { building: BuildingType; weight: number }> = {
  1: { building: 'sawmill', weight: 2.5 },
  2: { building: 'farm', weight: 2.5 },
  3: { building: 'bakery', weight: 2.5 },
  /** 1.2, этап 3Б: рыбак ловит рыбу у причала. */
  4: { building: 'dock', weight: 2.5 },
  /** 1.2, этап 3В: фермер и стригаль (огород), собиратель (склад), шахтёр (кузница). */
  5: { building: 'garden', weight: 2 },
  6: { building: 'garden', weight: 2.5 },
  7: { building: 'storage', weight: 2.5 },
  8: { building: 'forge', weight: 2.5 },
  /** Глава 10: корабел работает на верфи бухты и сам носит готовое на склад верфи. */
  9: { building: 'shipyard', weight: 2.5 },
};
/** Мест у профессии: 1 + уровень здания. */
export const jobSlots = (level: number): number => 1 + Math.max(1, level);

/** 1.2: эмоции. По сети идёт только номер (0..count-1); картинки берёт клиент. Лимит частоты на игрока. */
/** Текстовый чат: последние `keep` сообщений живут только в памяти комнаты. */
export const CHAT = { max: 250, keep: 50, cooldownMs: 700, typingTtlMs: 3500, typingGapMs: 200 } as const;
export const EMOTES = { count: 16, cooldownMs: 1200, showMs: 2600 } as const;

/** Колодец: за одно действие в рюкзак набирается до стольких единиц воды. */
export const WELL = { fill: 8 } as const;

/** Осада главы 14: размеры волн (кооператив), множитель для соло берётся из SOLO.wolfMaxMul, пауза между волнами, подготовка. */
export const SIEGE = { chapter: 14, waves: [3, 4, 5], prepMs: 20_000, gapMs: 8000 } as const;

/** Здоровье строений обороны: `base + perLevel * (уровень-1)`; сломанное строение возвращается к жизни при мире. */
export const STRUCT_HP = { tower: { base: 14, perLevel: 6 }, barracks: { base: 18, perLevel: 6 } } as const;
export const STRUCT_REPAIR = { calmMs: 8000, everyMs: 3000, reviveFrac: 0.5 } as const;

/** Стражники: максимум 3, параметры по уровню казармы (1..3). */
export const GUARD = {
  max: 3,
  hp: [6, 8, 10],
  dmg: [1, 2, 2],
  recoverMs: [30_000, 22_000, 15_000],
  atkMs: 900,
  atkRange: 46,
  speed: 84,
  /** Замечает волка в таком радиусе от себя и не уходит дальше leash от казармы. */
  senseRange: 280,
  leash: 520,
  /** Уходит лечиться, когда здоровья не больше доли. */
  retreatFrac: 0.34,
  hireCost: { w: 10, s: 6, i: 3 } as Record<string, number>,
} as const;
/** Места под стражников в казарме (жильё). */
export const BARRACKS_HOUSING = 3;

/** Еда, которой лечатся (половинки сердец): плоды, обычная еда, хлеб. Здоровье восстанавливается только едой. */
export const FRUIT_HEAL: Record<string, number> = { a: 2, p: 2, b: 1, f: 1, r: 4, k: 2, o: 3, g: 6, u: 1, v: 2, t: 3, d: 2, j: 2, m: 3, x: 5 };

/** Рынок: фиксированные курсы. Цена в «монетах», партия `lot` штук отдаётся, получаешь floor(lot * цена_отдаваемого * keepPct / 100 / цена_получаемого). */
export const MARKET = {
  lot: 5,
  /** Сколько процентов стоимости возвращается при обмене (остальное - комиссия рынка). */
  keepPct: 80,
  maxLots: 10,
  value: { w: 1, s: 2, f: 2, i: 4, a: 1, p: 1, b: 1, k: 2, o: 3, g: 4, u: 2, e: 1, v: 2, t: 2, d: 3, l: 4 } as Record<string, number>,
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
  /** Ягоды с кустов (территория 2, глава 3). */
  b: { unlockChapter: 3 },
  h: { unlockChapter: 7 },
  /** Хлеб из пекарни (глава 3). */
  r: { unlockChapter: 3 },
  c: { unlockChapter: 17 },
  /** 1.2: вода (колодец, позже река). */
  q: { unlockChapter: 2 },
  /** 1.2, этап 3Б: рыба - карась, окунь, золотая рыбка. */
  k: { unlockChapter: 17 },
  o: { unlockChapter: 17 },
  g: { unlockChapter: 17 },
  /** 3В: грибы (с 19), семена, овощи и шерсть (с 22). */
  u: { unlockChapter: 19 },
  e: { unlockChapter: 22 },
  v: { unlockChapter: 22 },
  t: { unlockChapter: 22 },
  d: { unlockChapter: 22 },
  l: { unlockChapter: 22 },
  /** Стрелы (кузница). */
  n: { unlockChapter: 4 },
  /** Костёр: готовые блюда (жареная и варёная рыба, уха) и казан (кузница). */
  j: { unlockChapter: 2 },
  m: { unlockChapter: 2 },
  x: { unlockChapter: 2 },
  z: { unlockChapter: 2 },
  /** Аптекарская лавка (с главы 26): лечебные травы, бинт, лечебный отвар, аптечка. */
  H: { unlockChapter: 26 },
  Y: { unlockChapter: 26 },
  D: { unlockChapter: 26 },
  K: { unlockChapter: 26 },
  /** Глава 27: золотая руда и золотые слитки (плавильня). В обмене на рынке и рубинах не участвуют. */
  G: { unlockChapter: 27 },
  B: { unlockChapter: 27 },
  /** Алмазы (секретная ветка «Алмазные врата»); не изумруды (валюта) и не кристаллы 'c'. */
  M: { unlockChapter: 1 },
  /** Глава 34: корабельные материалы верфи (доски, крепления, канат, парусина). В рюкзаке носятся, общий склад их не принимает (см. `SHIP_CODES`). */
  P: { unlockChapter: 34 },
  F: { unlockChapter: 34 },
  R: { unlockChapter: 34 },
  S: { unlockChapter: 34 },
  /** Волчья шерсть: падает с волков, из неё куют доспех. */
  W: { unlockChapter: 1 },
};
export const WATER_CODE = 'q';

/** Сумарна місткість спільного складу за рівнем будівлі «склад» (1..5). Старі склади (60/120/200 раніше) лише отримують більше місця. */
export const STORAGE_CAP: readonly number[] = [250, 500, 1000, 2000, 4000, 6000, 8000];
/** Рюкзак растёт от склада только до 3 уровня (как раньше): баланс переноски не меняется. */
export const STORAGE_BAG_LEVELS = 3;

/** Категории склада (показ): код -> категория. Неизвестные новые коды попадают в «редкие». */
export type StoreCategory = 'build' | 'food' | 'plants' | 'animal' | 'rare' | 'medicine' | 'metal';
export const STORE_CATEGORY: Record<string, StoreCategory> = { w: 'build', s: 'build', i: 'build', f: 'food', a: 'food', p: 'food', b: 'food', h: 'plants', r: 'food', c: 'rare', q: 'food', k: 'food', o: 'food', g: 'rare', u: 'food', e: 'plants', v: 'food', t: 'food', d: 'food', l: 'animal', n: 'build', j: 'food', m: 'food', x: 'food', z: 'build', H: 'plants', Y: 'medicine', D: 'medicine', K: 'medicine', G: 'metal', B: 'metal', M: 'rare', W: 'animal' };

/** Інструменти (кузня): індекс у `tools`. Ціна рівня L (1..3) - `cost[L-1]`, у кодах ресурсів; у соло через `scaled`. */
export type ToolCost = Partial<Record<'w' | 's' | 'f' | 'i', number>>;
export const TOOLS = {
  names: ['sword', 'axe', 'pick', 'bag'],
  maxLevel: 3,
  /** Рюкзак после `ADVANCED_CHAPTER` растёт ещё на два уровня. */
  bagMaxLevel: 5,
  /** Прибавка к рюкзаку по уровню сумки (0..5): уровни 1-3 как раньше (+4), 4-5 дают по +6. */
  bagBonus: [0, 4, 8, 12, 18, 24] as readonly number[],
  /** Ефекти: axe/pick - інтервал добування ×(1 - gatherCut*рівень); bag - +bagCapacity*рівень до рюкзака; sword - +1 шкоди за рівень. */
  gatherCut: 0.12,
  bagCapacity: 4,
  cost: [
    [{ s: 6, i: 2 }, { s: 10, i: 5 }, { s: 16, i: 10 }],
    [{ w: 8, s: 2 }, { w: 14, s: 4, i: 2 }, { w: 20, s: 8, i: 5 }],
    [{ w: 6, s: 6 }, { w: 10, s: 10, i: 3 }, { w: 16, s: 14, i: 6 }],
    [{ w: 10 }, { w: 16, s: 6, f: 4 }, { w: 24, s: 10, i: 4, f: 8 }, { w: 60, s: 24, i: 14, f: 20 }, { w: 100, s: 40, i: 28, f: 36 }],
  ] as readonly (readonly ToolCost[])[],
} as const;

/** Відпочинок у домі: перезарядка на гравця, мс. */
export const HOUSE_REST_COOLDOWN_MS = 20_000;

/** Вожак фіналу. */
export const BOSS = { hp: 24, speed: 58, radius: 36, biteRange: 46, escorts: 2 } as const;

/** Радіус «твердості» збудованої будівлі: овечки не заходять ближче (клієнт рахує так само). */
export const SOLID_RADIUS: Record<BuildingType, number> = {
  helperhouse: 56,
  house: 64,
  storage: 72,
  sawmill: 70,
  farm: 70,
  bakery: 64,
  forge: 64,
  tower: 40,
  castle: 96,
  market: 70,
  barracks: 72,
  well: 40,
  dock: 30,
  garden: 40,
  armory: 66,
  apothecary: 66,
  townhall: 100,
  smelter: 72,
  bigpier: 56,
  shipyard: 96,
  shipstore: 78,
};

/** Режим гри: одиночна (один гравець) або кооператив (двоє). */
export type KingdomMode = 'solo' | 'coop';

/** Підлаштування під одного гравця: дешевше будувати, менше вовків, слабший вожак. Нагороди (рубіни) не змінюються. */
export const SOLO = { costMul: 0.6, needMul: 0.6, wolfMaxMul: 0.6, wolfEveryMul: 1.25, bossHpMul: 0.65, bossEscorts: 1 } as const;

/** Кількість (ціна, ціль «збери/вбий N») з урахуванням режиму: у соло 60% з округленням угору, не менше 1. */
export function scaled(n: number, solo: boolean): number {
  return solo ? Math.max(1, Math.ceil(n * SOLO.costMul)) : n;
}

/** 1.2, этап 3Б: река (судоходный канал между островами), рыбалка, лодка, сюжетные места. */
/** VIP-крылья: полёт ускоряет ходьбу, ограничен по времени и перезаряжается после посадки. */
export const WINGS = { speedMul: 1.7, maxMs: 15000, cooldownMs: 40000, margin: 300 } as const;

export const NAV: Rect[] = [{ x0: 1100, y0: 1625, x1: 1740, y1: 2690 }];

/**
 * Разлив реки (после главы 17): вода заполняет промежутки между островами и обходит открытые острова полосой `halo`.
 * Геометрия выводится из `TERRITORIES` и главы (флагов в сохранении нет): старые королевства получают сеть сами. Клиент считает так же.
 */
export const RIVER = {
  chapter: 18,
  halo: 200,
  /** Запас вокруг настила моста, куда лодка не заходит (мост стоит над водой, под ним не проплыть). */
  bridgeClear: 40,
  /** Запас вокруг мини-причала при плавании. */
  landingClear: 30,
} as const;

/** Мини-причалы на берегах новой водной сети: настил выходит от края острова в воду; в заборе остаётся проём. */
export interface Landing {
  id: number;
  territory: number;
  edge: 'n' | 'e' | 's' | 'w';
  /** Координата вдоль края (x для n/s, y для e/w). */
  at: number;
}
export const LANDING = { len: 84, half: 26, walkHalf: 16, gap: 36 } as const;
export const LANDINGS: readonly Landing[] = [
  { id: 0, territory: 0, edge: 'e', at: 820 }, // восточный берег деревни, подход к рынку
  { id: 2, territory: 2, edge: 'e', at: 2040 }, // выход с фермы в основное русло
  { id: 3, territory: 4, edge: 'w', at: 2040 }, // доступ к фруктовым деревьям с воды
  /** Горный остров (глава 27): причал на южном берегу, прямая тропа ведёт на север к шахте. */
  { id: 10, territory: 10, edge: 's', at: 2820 },
  /** Остров курочек (глава 28): причал на западном берегу, дорога ведёт на восток к рынку и замку. */
  { id: 11, territory: 11, edge: 'w', at: 1680 },
  /** Древний остров (глава 29): причал на западном берегу, каменная дорога ведёт на восток к площади. */
  { id: 12, territory: 12, edge: 'w', at: 1680 },
];

/** Старые мини-причалы: используются при загрузке лодок из сохранений. */
export const RETIRED_LANDINGS: readonly Landing[] = [
  { id: 1, territory: 0, edge: 'e', at: 1290 },
  { id: 4, territory: 1, edge: 'w', at: 360 },
  { id: 5, territory: 3, edge: 'w', at: 1120 },
  { id: 6, territory: 5, edge: 's', at: 2800 },
  { id: 7, territory: 6, edge: 's', at: 2800 },
  { id: 8, territory: 7, edge: 'e', at: 3000 },
  { id: 9, territory: 8, edge: 'w', at: 3760 },
];
/** Причал: настил идёт от берега в воду вдоль оси y (x = `x`), по нему можно ходить (см. `walkRects`). */
export const PIER = { x: 1330, y0: 1548, y1: 1790, half: 26, walkHalf: 16, shore: 1600, territory: 0, direction: 1 } as const;
export const FOX_PIER = { x: 1500, y0: 2614, y1: 2756, half: 26, walkHalf: 16, shore: 2700, territory: 7, direction: -1 } as const;
export type Pier = typeof PIER | typeof FOX_PIER;
export const BOAT_CLEARANCE = 42;
const BERTH_OFFSET = PIER.half + BOAT_CLEARANCE + 2;
export const BOAT_BERTHS: readonly { x: number; y: number; ang: number }[] = [
  { x: PIER.x + BERTH_OFFSET, y: 1684, ang: Math.PI / 2 },
  { x: PIER.x - BERTH_OFFSET, y: 1684, ang: Math.PI / 2 },
  { x: PIER.x + BERTH_OFFSET, y: 1766, ang: Math.PI / 2 },
];
export const FOX_BERTHS = [
  { x: FOX_PIER.x + BERTH_OFFSET, y: 2650, ang: -Math.PI / 2 },
  { x: FOX_PIER.x - BERTH_OFFSET, y: 2650, ang: -Math.PI / 2 },
] as const;
export const BOAT_DOCK = { x: BOAT_BERTHS[0].x, y: BOAT_BERTHS[0].y } as const;
/** Несколько лодок: лимит на королевство, автовозврат брошенной лодки. */
export const BOATS = {
  max: 3,
  /** Пустая лодка вдали от причала без игроков поблизости возвращается через столько мс. */
  returnAfterMs: 15_000,
  /** Скорость самовозврата, ед/с. */
  returnSpeed: 230,
  /** Лодка считается стоящей на месте, если она не дальше этого от своего места швартовки. */
  atBerth: 24,
  /** Живой игрок ближе этого к лодке (или на острове лисиц) удерживает лодку: её не возвращают. */
  holdRange: 600,
} as const;
export const CART = {
  /** Тележка чуть быстрее пешехода: её польза - вместимость. */
  speedMul: 1.1,
  /** Разгон и торможение, пикс/с². */
  accel: 360,
  brake: 640,
  cap: 30,
  cost: { w: 20, i: 5 },
  millLevel: 2,
  radius: 32,
  pushOffset: 43,
  boardRange: 90,
  storeRange: 158,
} as const;

/** Уровни телеги (1-4): вместимость и цена улучшения до этого уровня (у 1-го - цена постройки CART.cost). Улучшение - в кузнице. */
export const CART_LEVELS: readonly { cap: number; cost: Record<string, number> }[] = [
  { cap: 30, cost: { w: 20, i: 5 } },
  { cap: 45, cost: { w: 30, i: 10 } },
  { cap: 60, cost: { w: 60, i: 25 } },
  { cap: 90, cost: { w: 100, i: 50 } },
];
export const CART_MAX_LEVEL = CART_LEVELS.length;
/** Вместимость телеги данного уровня (уровень вне диапазона прижимается). */
export const cartCapOf = (level: number): number => CART_LEVELS[Math.min(CART_MAX_LEVEL, Math.max(1, Math.floor(level) || 1)) - 1].cap;
/** С какого уровня можно забирать груз из телеги прямо в рюкзак (на 1-м - только выгрузка на склад). */
export const CART_TAKE_LEVEL = 2;

/** Переносной сундук: принадлежит королевству; делается на лесопилке из общего склада; не более max штук. */
export const CHEST = {
  cost: { w: 12, i: 3 } as Record<string, number>,
  cap: 24,
  /** Уровни сундука: вместимость и цена перехода на уровень (улучшается рядом с сундуком, ресурсы со склада). С II уровня с ним можно летать. */
  levels: [
    { cap: 24, cost: {} },
    { cap: 40, cost: { w: 30, i: 12 } },
    { cap: 64, cost: { w: 60, s: 24, i: 28 } },
  ] as readonly { cap: number; cost: Record<string, number> }[],
  flyLevel: 2,
  max: 4,
  /** Открыть, поднять, положить в него: не дальше от сундука. */
  reach: 90,
  /** Поставить: впереди овечки на столько. */
  placeDist: 36,
  /** Свободный круг вокруг места установки (до построек, воды и закрытых территорий) и расстояние до соседнего сундука. */
  radius: 16,
  gap: 44,
} as const;

export const BOAT = {
  speed: 150,
  /** Уровни обычной лодки (общие для всех лодок королевства): множитель скорости и цена перехода, улучшается у причала. */
  levels: [
    { speedMul: 1, cost: {} },
    { speedMul: 1.25, cost: { w: 80, s: 30, i: 20 } },
    { speedMul: 1.5, cost: { w: 160, i: 50, l: 24 } },
  ] as readonly { speedMul: number; cost: Record<string, number> }[],
  /** Скорость поворота корпуса, рад/с. */
  turn: 3.2,
  cost: { w: 30, s: 8, f: 6 } as Record<string, number>,
  /** Сесть можно не дальше от лодки; высадиться - если берег ближе. */
  boardRange: 140,
  shoreRange: 150,
  /** Пассажир сидит позади пилота. */
  passOffset: 34,
} as const;
/** Шейный колокольчик: куётся на лесопилке, по нажатию показывает напарнику, где ты. */
export const NECKBELL = { cost: { w: 5, i: 3, l: 2 } as Record<string, number>, activeMs: 30_000, cooldownMs: 45_000, askCooldownMs: 15_000 } as const;
export const ROD = { cost: { w: 4 } as Record<string, number> } as const;

/** Лук, стрелы и щит (куются в кузнице за ресурсы склада). Снаряжение личное, у каждого игрока своё. */
export const GEAR_BOW = 1;
export const GEAR_SHIELD = 2;
/** Доспех из волчьей шерсти (биты 4 и 8 - факел и колокольчик). */
export const GEAR_ARMOR = 16;
/** Доспех гасит треть урона: долг копится, как у щита. */
export const ARMOR = { cost: { W: 8, i: 6 } as Record<string, number>, block: 1 / 3 } as const;
/** Клочок шерсти с волка: лежит на земле, подбирается шагом; с вожака и босса их несколько. */
export const WOLF_WOOL = { code: 'W', perWolf: 1, perBoss: 3, pickRadius: 40, dropMs: 60_000, max: 30 } as const;
export const BOW = {
  cost: { w: 15, l: 5 } as Record<string, number>,
  /** Партия стрел: уходит на склад (код `ARROW_CODE`); из склада игрок берёт стрелы в колчан. */
  arrowBatch: 10,
  arrowCost: { w: 2, i: 1 } as Record<string, number>,
  quiverMax: 30,
  /** Урон стрелы в половинках сердец врага (HP волка/лисы), интервал между выстрелами. */
  damage: 3,
  shootMs: 1200,
  /** Скорость стрелы, ед/с, и предельная дальность полёта. */
  speed: 720,
  range: 460,
  /** Автонаведение: стреляет в ближайшего врага в этом конусе (рад, полный угол). */
  aimArc: 1.6,
  /** Радиус попадания по цели. */
  hitPad: 6,
} as const;
export const ARROW_CODE = 'n';
export const SHIELD = {
  cost: { w: 10, i: 5 } as Record<string, number>,
  /** Доля обычного урона, которую блокирует щит спереди; против особых атак боссов - `specialBlock` (урон не ниже 1). */
  block: 0.7,
  specialBlock: 0.35,
  /** Полный угол защищаемого сектора спереди. */
  arc: (Math.PI * 5) / 6,
  /** Множитель скорости при защите. */
  speedMul: 0.6,
} as const;
export const FISH = {
  /** Рыбачить можно, если вода (канал) не дальше этого радиуса: с берега, причала и лодки. */
  range: 130,
  biteMinMs: 2200,
  biteMaxMs: 6000,
  /** Сколько мс на подсечку после поклёвки. */
  windowMs: 1500,
  /** Забросивший отходит дальше этого - удочка вытаскивается. */
  moveCancel: 60,
  /** Вес улова: код -> вес. */
  species: [['k', 60], ['o', 32], ['g', 8]] as readonly (readonly [string, number])[],
} as const;
/** Сюжетные места: найти = подойти на `r`. Состояние хранится битами. */
/** `off` - место убрано из сюжета: не находится и не рисуется. Запись остаётся, чтобы id и биты сохранений не сдвигались. */
export const CLUES: readonly { id: number; chapter: number; x: number; y: number; r: number; off?: boolean }[] = [
  { id: 0, chapter: 16, x: 480, y: 700, r: 170 },
  { id: 1, chapter: 16, x: 1090, y: 1000, r: 170 },
  { id: 2, chapter: 16, x: 1200, y: 1250, r: 170 },
  { id: 3, chapter: 16, x: 1330, y: 1470, r: 140 },
  { id: 4, chapter: 16, x: 1480, y: 1520, r: 130 },
  { id: 5, chapter: 17, x: 1010, y: 2050, r: 130 },
  { id: 6, chapter: 18, x: 1420, y: 2150, r: 170, off: true },
  { id: 7, chapter: 18, x: 1550, y: 2560, r: 170, off: true },
  { id: 8, chapter: 18, x: 1550, y: 2830, r: 200, off: true },
  // этап 3В: остров лисиц
  { id: 9, chapter: 19, x: 1500, y: 2760, r: 120 },
  { id: 10, chapter: 19, x: 1560, y: 2860, r: 110 },
  { id: 11, chapter: 19, x: 1390, y: 3030, r: 130 },
  { id: 12, chapter: 19, x: 1530, y: 2800, r: 70 },
  { id: 13, chapter: 20, x: 1610, y: 2950, r: 120 },
  { id: 14, chapter: 20, x: 1560, y: 3180, r: 110 },
  // глава 23: следы медведя по лесной тропе и пещера; глава 24: вид на крепость
  { id: 15, chapter: 23, x: 1500, y: 3560, r: 110, off: true },
  { id: 16, chapter: 23, x: 1430, y: 3700, r: 110, off: true },
  { id: 17, chapter: 23, x: 1570, y: 3820, r: 110, off: true },
  { id: 18, chapter: 23, x: 1540, y: 3900, r: 120, off: true },
  { id: 19, chapter: 24, x: 1500, y: 4260, r: 150, off: true },
  // глава 27: вход в заброшенную шахту на горном острове
  { id: 20, chapter: 27, x: 2810, y: 1838, r: 120 },
  // глава 28: берег королевства курочек (причал и начало дороги)
  { id: 21, chapter: 28, x: 3440, y: 1680, r: 150 },
  // глава 29: берег древнего острова (причал и начало каменной дороги)
  { id: 22, chapter: 29, x: 4440, y: 1680, r: 150 },
];
/** Расстояние от точки до ближайшего канала (0 - внутри). */
export function distToWater(x: number, y: number): number {
  let best = Infinity;
  for (const r of NAV) {
    const cx = Math.max(r.x0, Math.min(r.x1, x));
    const cy = Math.max(r.y0, Math.min(r.y1, y));
    best = Math.min(best, Math.hypot(cx - x, cy - y));
  }
  return best;
}

/**
 * 1.2, этап 3В: остров лисиц (территория 7). Зоны содержания: 0 - рынок (охрана), 1 - клетки (охрана пленников), 2 - крепость (закрыта до следующих глав).
 * Состояния жителей RES_*: 5 ждёт перевозки, 6 в лодке, 7 идёт домой. Положение жителя в клетке - функция id (клиент считает так же).
 */
export const FOX_ISLE = {
  territory: 7,
  /** Куда причаливает лодка и где ждут освобождённые. */
  safe: { x: 1500, y: 2762, r: 90 },
  zones: [
    { id: 0, x: 1610, y: 2950, r: 130 },
    { id: 1, x: 1390, y: 3040, r: 120 },
  ],
  fortress: { x: 1560, y: 3220, r: 100 },
  /** Лисы-враги: kind 2 патрульный, 3 вооружённый стражник, 4 охранник пленников. zone -1 - без зоны (патруль). */
  foxes: [
    { kind: 3, zone: 0, x: 1580, y: 2930 },
    { kind: 3, zone: 0, x: 1650, y: 2990 },
    { kind: 4, zone: 1, x: 1370, y: 3020 },
    { kind: 4, zone: 1, x: 1420, y: 3070 },
    { kind: 2, zone: -1, x: 1480, y: 2860 },
    { kind: 2, zone: -1, x: 1560, y: 3090 },
  ] as readonly { kind: number; zone: number; x: number; y: number }[],
  hp: { 2: 6, 3: 8, 4: 10 } as Record<number, number>,
  hpSolo: 0.7,
  speed: 78,
  aggro: 150,
  leash: 260,
  hitRange: 34,
  hitEveryMs: 1300,
  dmg: 2,
  /** Освободить клетки можно вблизи центра зоны (радиус зоны + запас). */
  freeReach: 60,
  /** Жителю нужно столько мс, чтобы дойти от лодки до дома. */
  homeMs: 9000,
  /** Распределение жителей по местам содержания (по кругу, по порядку id): рынок, клетки, рынок, клетки, крепость. */
  cells: [1, 2, 1, 2, 3] as readonly number[],
} as const;
/** Лодка перевозит жителей: не больше столько за рейс; погрузка - вблизи места ожидания, высадка - у домашнего причала. */
export const FERRY = { cap: 6, loadRange: 200, homeRange: 190 } as const;

/** Уровни огорода: сколько грядок открыто на каждом (индекс = уровень - 1). */
export const GARDEN_LEVEL_BEDS: readonly number[] = [12, 18, 24, 36];
/** Сколько грядок открыто на уровне огорода (уровень вне диапазона прижимается к границам). */
export const gardenBedsOf = (level: number): number => GARDEN_LEVEL_BEDS[Math.min(GARDEN_LEVEL_BEDS.length, Math.max(1, Math.floor(level) || 1)) - 1];

/**
 * Места всех 36 грядок: единая ровная сетка, 4 грядки в ряду (вдоль y, шаг 44), ряды идут по x с шагом 58 (проход между рядами 25).
 * Индекс грядки не меняется между уровнями и сохранениями (растения привязаны к индексу), новые грядки открываются по порядку:
 * ряд 0 стоит у домика огородника (правый край), каждый следующий ряд - левее. Уровни 12/18/24/36 грядок = 3/4.5/6/9 рядов.
 * Сетка не заходит на ратушу, аптеку, плавильню и причал. Зеркало: kingdomMap.ts на клиенте.
 */
export const GARDEN_GRID = { x0: 1458, y0: 1144, rowStep: 58, colStep: 44, cols: 4 } as const;
function gardenBedLayout(): readonly { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 36; i++) out.push({ x: GARDEN_GRID.x0 - Math.floor(i / GARDEN_GRID.cols) * GARDEN_GRID.rowStep, y: GARDEN_GRID.y0 + (i % GARDEN_GRID.cols) * GARDEN_GRID.colStep });
  return out;
}

/** Прежняя раскладка грядок (до выравнивания в сетку): узлы там остаются расчищенными, как раньше. */
export const LEGACY_BED_POS: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 12; i++) out.push({ x: 1390 - 90 + (i % 4) * 60, y: 1290 + 70 + Math.floor(i / 4) * 44 });
  for (let r = 0; r < 3; r++) for (const x of [1240, 1180]) out.push({ x, y: 1290 + 70 + r * 44 });
  for (const y of [1272, 1228, 1184]) for (let c = 0; c < 6; c++) out.push({ x: 1000 + c * 60, y });
  return out;
})();

/** Огород: грядки (до `beds` на последнем уровне), рост считается по игровому времени комнаты и только пока грядка полита. */
export const GARDEN = {
  beds: 36,
  cols: 4,
  /** Дальность работы с грядкой от овечки (мир): сервер проверяет расстояние до самой грядки. */
  reach: 64,
  /** Сколько мс грядка остаётся политой. */
  wetMs: 60_000,
  /** Время роста до урожая (мс «мокрого» времени): морковь, картофель, помидоры. */
  growMs: [0, 150_000, 210_000, 270_000, 180_000] as readonly number[],
  /** Урожай и возврат семян за грядку: [урожай, семена]. */
  yield: [0, [3, 1], [4, 1], [3, 2], [3, 1]] as readonly (number | readonly number[])[],
  /** Коды урожая: 1 морковь v, 2 картофель t, 3 помидоры d, 4 лечебные травы H (с главы 26). */
  crop: ['', 'v', 't', 'd', 'H'] as readonly string[],
  /** Последняя культура, доступная в главе: травы появляются вместе с аптекарской лавкой. */
  herbCrop: 4,
  /** Семена даются бесплатно из «ящика», только если их нет ни у игроков, ни на складе, и нет посаженного. */
  freeSeeds: 3,
  /** Шерсть: сколько единиц даёт стрижка и через сколько мс отрастает. */
  wool: 2,
  regrowMs: 360_000,
  tools: { hoe: { w: 4, s: 2 }, can: { w: 4, s: 2 }, shears: { w: 3, s: 4 } } as Record<string, Record<string, number>>,
  /** Зеркало: рост фермерами - грядки считаются политыми, пока есть работающий фермер. */
} as const;

export const GARDEN_BED_POS: readonly { x: number; y: number }[] = gardenBedLayout();

/** Грибы: места в лесу (детерминированно от seed), срезанный гриб отрастает через regrowMs (общее время комнаты). */
export const MUSH = { count: 12, regrowMs: 240_000, range: 46, unlockChapter: 19 } as const;

/**
 * Глава 23: густой лес (территория 8) и медведь. Пещера на юге; медведь просыпается, когда игрок подходит к ней.
 * Урон в половинках сердец (у игрока 10). Опасные удары предупреждают заранее (красная зона на земле), все они проходят сквозь щит частично.
 */
export const FOREST = {
  territory: 8,
  /** Куда выходит игрок с моста. */
  entry: { x: 1500, y: 3520 },
  cave: { x: 1540, y: 3950 },
} as const;
export const BEAR = {
  hp: 100,
  hpSolo: 0.7,
  speed: 64,
  enrageSpeedMul: 1.28,
  radius: 34,
  /** Просыпается, когда игрок ближе к пещере; уходит домой и лечится, когда все дальше leash. */
  wake: 380,
  leash: 640,
  aggro: 460,
  /** Вторая фаза (ярость) при доле здоровья. */
  enrageFrac: 0.5,
  roarMs: 1100,
  /** Удар лапой: сектор, упреждение, урон, пауза. */
  swipe: { range: 88, arc: 1.7, windupMs: 650, dmg: 2, everyMs: 2300 },
  /** Рывок: упреждение, дальность, время, ширина, урон, паузы по фазам. */
  charge: { windupMs: 950, dist: 370, ms: 430, width: 52, dmg: 3, everyMs: [0, 9000, 6500] as readonly number[], minDist: 150 },
  /** Мощный удар по площади вокруг медведя; только в ярости (фаза 2). */
  slam: { windupMs: 1250, radius: 135, dmg: 3, everyMs: [0, 12000, 8500] as readonly number[] },
  /** Первая атака через столько мс после пробуждения. */
  firstMs: 1800,
  /** Лечение, если бой брошен или оба игрока погибли (доля макс. здоровья в секунду). */
  resetHealPerSec: 0.12,
} as const;

/**
 * Глава 23: маленькие медведи. Нападают первыми, большой медведь выходит из пещеры только когда все они побеждены.
 * Пещерный моб `kind` (клиент получает в `cm`, mode 1 - замах перед укусом). Числа черновые.
 */
export const BEAR_CUBS = {
  kind: 4,
  slot: -6,
  /** Места у пещеры (сдвиг от `FOREST.cave`); в соло появляются первые `countSolo`. */
  spots: [
    { dx: -90, dy: -30 },
    { dx: 90, dy: -30 },
    { dx: -50, dy: -110 },
    { dx: 50, dy: -110 },
  ],
  countSolo: 3,
  hp: 8,
  radius: 18,
  speed: 105,
  dmg: 1,
  biteRange: 30,
  windupMs: 450,
  biteMs: 1400,
} as const;

/**
 * Глава 24: лисья крепость (территория 9). Внешний двор с охраной, стена с воротами, главный двор (арена короля).
 * Ходить можно по `yard` всегда, по `court` и через ворота - когда ворота открыты (walkRects).
 */
export const FORT = {
  territory: 9,
  yard: { x0: 1296, y0: 4266, x1: 1804, y1: 4496 },
  court: { x0: 1296, y0: 4544, x1: 1804, y1: 4774 },
  /** Ворота в стене между дворами: проход полушириной half, открыть можно рядом (reach). */
  gate: { x: 1550, y: 4520, half: 52, reach: 140, wallHalf: 14 },
  /** Клетки: внешние (часть пленников, освобождаются после ворот) и внутренние (после короля). */
  cagesOuter: { x: 1370, y: 4400, r: 60 },
  cagesInner: { x: 1740, y: 4660, r: 60 },
  freeReach: 70,
  arena: { x: 1550, y: 4655 },
  /** Охрана внешнего двора (зона 2 в foxCleared): kind 2 патруль, 3 стражник, 5 со щитом, 6 лучник, 7 элита. */
  guards: [
    { kind: 3, x: 1440, y: 4330 },
    { kind: 3, x: 1660, y: 4330 },
    { kind: 5, x: 1470, y: 4420 },
    { kind: 5, x: 1630, y: 4420 },
    { kind: 6, x: 1340, y: 4310 },
    { kind: 6, x: 1760, y: 4310 },
    { kind: 7, x: 1550, y: 4450 },
    { kind: 2, x: 1550, y: 4320 },
  ] as readonly { kind: number; x: number; y: number }[],
  /** Игрок вошёл в главный двор: глубже этой черты (y) сразу после ворот. */
  courtY: 4560,
} as const;
/** Биты состояния крепости (`fort`): 1 двор очищен, 2 ворота открыты, 4 внешние клетки открыты, 8 главный двор достигнут, 16 все освобождённые дома. */
export const FORT_BIT = { yard: 1, gate: 2, cages: 4, court: 8, home: 16 } as const;
/** Лисы крепости: здоровье по видам (хозяйственный множитель одиночной игры - FOX_ISLE.hpSolo). */
export const FOX_KIND = { patrol: 2, guard: 3, jailer: 4, shield: 5, archer: 6, elite: 7 } as const;
export const FOX_FORT = {
  hp: { 5: 12, 6: 6, 7: 22 } as Record<number, number>,
  /** Щитовик: передний удар (сектор half-angle) режется до минимума. */
  shieldArc: Math.PI * 0.6,
  shieldCut: 0.3,
  /** Лучник: держит дистанцию, целится (линия), стреляет. */
  archer: { min: 170, max: 330, aimMs: 750, everyMs: 3300, speed: 340, range: 420, dmg: 1 },
  /** Элита: быстрее, сильнее, рывок с предупреждением. */
  elite: { speedMul: 1.3, dmg: 3, hitEveryMs: 1100, dashEveryMs: 6500, dashTelegraphMs: 750, dashDist: 230, dashMs: 320, dashWidth: 44 },
} as const;

/**
 * Глава 25: король лисиц. Три фазы по доле здоровья: 1 прямые атаки, рывки, призыв охраны; 2 ловушки и дальние атаки; 3 ярость.
 */
export const KING = {
  hp: 150,
  hpSolo: 0.7,
  speed: 70,
  radius: 32,
  /** Просыпается, когда игрок входит в главный двор; leash - от арены. */
  wake: 260,
  leash: 420,
  phase2Frac: 0.66,
  phase3Frac: 0.33,
  rageSpeedMul: 1.35,
  /** Множитель предупреждений в ярости (короче, но не меньше 600 мс). */
  rageTelegraphMul: 0.8,
  firstMs: 1800,
  roarMs: 1000,
  slash: { range: 94, arc: 1.9, windupMs: 560, dmg: 2, everyMs: [0, 2300, 2000, 1500] as readonly number[] },
  dash: { windupMs: 820, dist: 330, ms: 360, width: 50, dmg: 3, everyMs: [0, 8500, 9500, 6200] as readonly number[], minDist: 130 },
  /** Призыв: фаза 1 при выходе и каждые N мс, потолок живых помощников. */
  summon: { everyMs: 24_000, max: 4, count: 2, countSolo: 1, kinds: [3, 5, 6] as readonly number[] },
  /** Ловушки (фаза 2-3): число, радиус, упреждение, урон, пауза. */
  traps: { count: [0, 0, 3, 4] as readonly number[], radius: 66, windupMs: 1350, dmg: 2, everyMs: [0, 0, 9500, 7200] as readonly number[] },
  /** Дальние клинки веером (фаза 2-3). */
  shots: { count: [0, 0, 3, 5] as readonly number[], spread: 0.34, windupMs: 850, speed: 300, range: 520, dmg: 2, everyMs: [0, 0, 6800, 5200] as readonly number[] },
  /** Лечение, если оба игрока погибли или ушли. */
  resetHealPerSec: 0.15,
} as const;

/** Дальнобойный снаряд лис (стрела лучника, клинок короля). */
export const FOE_SHOT_RADIUS = 14;

/**
 * Костёр, казан и приготовление пищи. Время - игровое (идёт только пока в комнате есть игрок).
 * Рецепты расширяемы: достаточно добавить запись (код блюда должен быть в STORE_RES, FRUIT_HEAL и NEEDS.foodGain).
 */
export const CAMP = {
  max: 5,
  cost: { w: 5, s: 3 } as Record<string, number>,
  /** Дальность взаимодействия, расстояние постройки перед игроком, минимальный зазор до другого костра. */
  reach: 96,
  ahead: 58,
  minGap: 110,
  /** Одно дерево = 3 минуты огня; запас не больше fuelMaxMs. */
  fuelPerWoodMs: 180_000,
  fuelMaxMs: 1_800_000,
  /** Казан: цена ковки (кузница) и код предмета на складе. */
  potCost: { i: 5, w: 2 } as Record<string, number>,
  /** Сколько готовых блюд ждёт на костре. */
  readyMax: 6,
  /** Сидячие места вокруг огня. */
  sitRadius: 40,
  /** Свободное место вокруг: от зданий, мостов, причалов, лодочных мест, ворот и пещер. */
  clear: { site: 60, bridge: 60, pier: 80, berth: 90, fort: 150, cave: 170 },
} as const;
export const POT_CODE = 'z';
export interface RecipeDef {
  id: number;
  /** Код готового блюда на складе. */
  code: string;
  needsPot: boolean;
  ms: number;
  heal: number;
  /** Ингредиенты: любой из кодов, сколько штук. Рыба берётся от дешёвой к редкой. */
  inputs: readonly { codes: readonly string[]; n: number }[];
}
export const FISH_CODES: readonly string[] = ['k', 'o', 'g'];
export const RECIPES: readonly RecipeDef[] = [
  { id: 0, code: 'j', needsPot: false, ms: 10_000, heal: 2, inputs: [{ codes: FISH_CODES, n: 1 }] },
  { id: 1, code: 'm', needsPot: true, ms: 15_000, heal: 3, inputs: [{ codes: FISH_CODES, n: 1 }, { codes: ['q'], n: 1 }] },
  { id: 2, code: 'x', needsPot: true, ms: 25_000, heal: 5, inputs: [{ codes: FISH_CODES, n: 2 }, { codes: ['t'], n: 1 }, { codes: ['v'], n: 1 }, { codes: ['q'], n: 1 }] },
];

/** Лечебные травы: возобновляемые места на лугах, у деревьев и берегов (детерминированно от seed). Срезанная трава отрастает через regrowMs. */
export const HERB = { count: 14, regrowMs: 150_000, unlockChapter: 26, code: 'H' } as const;

/**
 * Аптекарская лавка: лекарства. Рецепт берёт ингредиенты с общего склада сразу на всю партию (атомарно), изготовление идёт по очереди
 * по игровому времени комнаты, готовое лежит в лавке, пока его не заберут в рюкзак или не отправят на склад.
 * Лечение в половинках сердец (у игрока 10, у взрослого жителя 4, у малыша 2).
 */
export interface MedicineDef {
  id: number;
  code: string;
  ms: number;
  heal: number;
  inputs: Record<string, number>;
}
export const MEDICINES: readonly MedicineDef[] = [
  { id: 0, code: 'Y', ms: 5_000, heal: 2, inputs: { l: 2 } },
  { id: 1, code: 'D', ms: 15_000, heal: 4, inputs: { H: 3, q: 1 } },
  { id: 2, code: 'K', ms: 10_000, heal: 8, inputs: { Y: 2, D: 1 } },
];
/** Код лекарства -> лечение (половинки сердец). */
export const MEDICINE_HEAL: Record<string, number> = Object.fromEntries(MEDICINES.map((m) => [m.code, m.heal]));
/** Очередь лавки: единиц в очереди не больше queueMax, готовых каждого вида не больше readyMax, за раз заказывают до maxBatch. */
export const APOTHECARY = { queueMax: 20, readyMax: 50, maxBatch: 10 } as const;

/** Глава 27: горный остров. `entrance` - вход в шахту (точка взаимодействия этапа 2б, `r` - радиус); подход с южного причала по тропе. */
export const MOUNTAIN = { territory: 10, chapter: 27 } as const;
export const MINE_ENTRANCE = { x: 2810, y: 1838, r: 78 } as const;

/**
 * Золотые месторождения. Добываются киркой (не ниже `pickLevel`), общий интервал удара медленнее руды (`swingMul`).
 * Запас месторождения `cap`; единицы возвращаются по одной раз в `regenMs` (заметно медленнее камня и железа), пока запас не полон.
 * Месторождения шахты (`area: 'mine'`) закрыты, пока флаг королевства `mineOpen` не выставлен (этап 2б).
 */
export const GOLD = { chapter: 27, regenMs: 240_000, swingMul: 1.5, pickLevel: 1, code: 'G', ingot: 'B' } as const;
export interface GoldSpot {
  x: number;
  y: number;
  area: 'surface' | 'mine';
  /** Запас месторождения (единиц руды). */
  cap: number;
}
/** Новые месторождения - только в конец (в сохранении запас лежит по индексу). Шахтные добавляет этап 2б. */
export const GOLD_SPOTS: readonly GoldSpot[] = [
  { x: 2690, y: 1900, area: 'surface', cap: 4 },
  { x: 2938, y: 1892, area: 'surface', cap: 4 },
  { x: 2612, y: 2004, area: 'surface', cap: 4 },
  { x: 3020, y: 1990, area: 'surface', cap: 4 },
  { x: 2700, y: 2132, area: 'surface', cap: 4 },
  { x: 2952, y: 2150, area: 'surface', cap: 4 },
  // этап 2б: шахта (доступны после победы над пещерным медведем, `mineOpen`)
  { x: 4770, y: 412, area: 'mine', cap: 5 },
  { x: 4900, y: 676, area: 'mine', cap: 5 },
  { x: 5200, y: 486, area: 'mine', cap: 5 },
  { x: 5400, y: 292, area: 'mine', cap: 6 },
  { x: 5560, y: 280, area: 'mine', cap: 6 },
  { x: 5770, y: 320, area: 'mine', cap: 6 },
  { x: 5400, y: 670, area: 'mine', cap: 6 },
  { x: 5600, y: 684, area: 'mine', cap: 6 },
  { x: 5770, y: 660, area: 'mine', cap: 6 },
  { x: 4300, y: 540, area: 'mine', cap: 4 },
];
export const goldSpots = (): readonly GoldSpot[] => GOLD_SPOTS;
/** Предел числа месторождений (проверка при загрузке сохранения). */
export const GOLD_MAX_SPOTS = 40;

/**
 * Плавильня: 3 золотой руды + 2 дерева (топливо) -> 1 слиток. Заказ списывает ингредиенты на всю партию со склада сразу (атомарно),
 * плавка идёт по игровому времени комнаты; готовые слитки лежат в плавильне, пока их не заберут в рюкзак или не отправят на склад.
 */
export const SMELTER = { ms: 12_000, ore: 3, fuel: 2, queueMax: 20, readyMax: 50, maxBatch: 10 } as const;

/** Съедобный код склада (для цели `have` «еда»): то же правило, что у запасов в дорогу (`provisions`). Вода не считается. */
export const isFoodCode = (code: string): boolean => code !== 'q' && (code in NEEDS.foodGain || code in FRUIT_HEAL);

/** Цена здания, строящегося со склада, в кодах предметов: ресурсы `cost` + `extra` (шерсть). Множитель режима применяет вызывающий через `scaled`. */
export function siteCostCodes(def: SiteDef): [string, number][] {
  const base = (Object.entries(def.cost) as [ResType, number][]).map(([t, n]) => [RES_CODE[t], n] as [string, number]);
  return [...base, ...Object.entries(def.extra ?? {})];
}
/** Здания, которые строятся не доставкой в рюкзаке, а разовой оплатой со склада (кнопка у площадки). */
export const STORE_BUILT: readonly BuildingType[] = ['townhall', 'smelter', 'bigpier', 'shipyard', 'shipstore'];

/**
 * Сюжетные диалоги (каркас для глав 26-30). Диалог = флаг королевства с тем же id (бит в `lore`, не больше 30): сервер выставляет флаг один раз
 * (`fireStory`), шлёт событие `Dg` и помнит, кто из игроков диалог уже закрыл (`ds` у игрока). Тексты - на клиенте: kingdom.dialogs.<key>.name / .<n>.
 * Новые диалоги - только в конец. Зеркало: DIALOGS в kingdomMap.ts.
 */
export interface DialogDef {
  id: number;
  key: string;
  /** Кто говорит (для портрета): traveler. */
  speaker: string;
  /** Сколько реплик. */
  lines: number;
}
export const DIALOGS: readonly DialogDef[] = [
  /** Глава 26: путешественник у Великой ратуши рассказывает о заброшенной золотой шахте. */
  { id: 0, key: 'traveler', speaker: 'traveler', lines: 4 },
  /** Глава 27: первый вход в шахту. */
  { id: 1, key: 'mineEnter', speaker: 'traveler', lines: 3 },
  /** Глава 27: пещерный медведь побеждён, шахта открыта для добычи. */
  { id: 2, key: 'bearDown', speaker: 'traveler', lines: 3 },
  /** Глава 27 завершена: соседнее королевство интересуется золотом. */
  { id: 3, key: 'neighbors', speaker: 'traveler', lines: 4 },
  /** Глава 28: король курочек при первой встрече (настороженно, но предлагает сотрудничество). */
  { id: 4, key: 'henMeet', speaker: 'king-hen', lines: 4 },
  /** Глава 28: король описывает беды поселения (запасы, постройки, волки); наступает после того, как кто-то закрыл первую встречу. */
  { id: 5, key: 'henProblems', speaker: 'king-hen', lines: 4 },
  /** Глава 28: помощь оказана, король заключает торговое соглашение (флаг `tradePact`). */
  { id: 6, key: 'henPact', speaker: 'king-hen', lines: 4 },
  /** Глава 28: легенда о древних; наступает после того, как кто-то закрыл диалог соглашения. */
  { id: 7, key: 'henLegend', speaker: 'king-hen', lines: 4 },
  /** Глава 29: послание расшифровано (три таблички соединены на алтаре): рассказ о храме и его стражах. */
  { id: 8, key: 'ancientDecipher', speaker: 'ancient', lines: 5 },
  /** Глава 29: ворота храма разошлись. */
  { id: 9, key: 'ancientTemple', speaker: 'ancient', lines: 3 },
  /** Глава 29 завершена: путешественник подводит итог и указывает на подземелье под храмом. */
  { id: 10, key: 'ancientEnd', speaker: 'traveler', lines: 4 },
  { id: 11, key: 'templeEntry', speaker: 'ancient', lines: 2 },
  { id: 12, key: 'templeHall', speaker: 'ancient', lines: 2 },
  { id: 13, key: 'ancientFinale', speaker: 'traveler', lines: 5 },
  /** Глава 39: вечер прощания у причала (по готовности каждого игрока). */
  { id: 14, key: 'farewell', speaker: 'traveler', lines: 4 },
  /** Глава 40: корабль вернулся из первого выхода за горизонт; королевство ждёт следующего плавания. */
  { id: 15, key: 'horizon', speaker: 'traveler', lines: 4 },
  /** Глава 41: шторм разбил корабль, королевство выброшено на остров. */
  { id: 16, key: 'isleStorm', speaker: 'traveler', lines: 4 },
  /** Глава 42: лагерь выживших найден. */
  { id: 17, key: 'isleCamp', speaker: 'traveler', lines: 4 },
  /** Глава 50: сигнал замечен, плот готов. */
  { id: 18, key: 'isleRescue', speaker: 'traveler', lines: 4 },
  /** Глава 51: спасённых привели в нору кроликов. */
  { id: 19, key: 'warrenArrive', speaker: 'traveler', lines: 4 },
  /** Глава 53: аудиенция у королевы кроликов. */
  { id: 20, key: 'warrenQueen', speaker: 'traveler', lines: 4 },
  /** Глава 60: дар кроликов и весть о болотах. */
  { id: 21, key: 'warrenGift', speaker: 'traveler', lines: 4 },
  { id: 22, key: 'swampArrive', speaker: 'traveler', lines: 4 },
  { id: 23, key: 'wardenArrive', speaker: 'traveler', lines: 4 },
  { id: 24, key: 'sunkenArrive', speaker: 'traveler', lines: 4 },
  { id: 25, key: 'desertArrive', speaker: 'traveler', lines: 4 },
  { id: 26, key: 'tombArrive', speaker: 'traveler', lines: 4 },
  { id: 27, key: 'frostArrive', speaker: 'traveler', lines: 4 },
  { id: 28, key: 'forgeArrive', speaker: 'traveler', lines: 4 },
  { id: 29, key: 'skyArrive', speaker: 'traveler', lines: 4 },
];
export const DIALOG_MAX = 30;
/** Маска всех известных диалогов. */
export const DIALOG_MASK = DIALOGS.reduce((m, d) => m | (1 << d.id), 0);
/** Диалоги, привязанные к состоянию мира: id -> условие по зданиям (см. `stepStory` в комнате). */
export const DIALOG_TRAVELER = 0;
export const DIALOG_FAREWELL = 14;
export const DIALOG_HORIZON = 15;
export const DIALOG_MINE_ENTER = 1;
export const DIALOG_BEAR_DOWN = 2;
export const DIALOG_NEIGHBORS = 3;
export const DIALOG_HEN_MEET = 4;
export const DIALOG_HEN_PROBLEMS = 5;
export const DIALOG_HEN_PACT = 6;
export const DIALOG_HEN_LEGEND = 7;
export const DIALOG_ANCIENT_DECIPHER = 8;
export const DIALOG_ANCIENT_TEMPLE = 9;
export const DIALOG_ANCIENT_END = 10;
export const DIALOG_ISLE_STORM = 16;
export const DIALOG_ISLE_CAMP = 17;
export const DIALOG_ISLE_RESCUE = 18;

// ------------------------------------------------------------------------------------------------ интерьерные зоны (шахта, позже храм)

/**
 * Интерьерная зона: отдельная локация далеко за пределами карты (координаты не пересекаются ни с чем), в которую игрока переносит вход.
 * Участки открываются последовательно (`open`: войти в круг `trigger` или осмотреть точку `inspect`), состояние хранится битовыми масками
 * (`zones[i] = [открытые участки, осмотренные точки]`). Смерть возвращает на контрольную точку последнего открытого участка.
 * Глава 30 (храм) добавляет запись в конец `INTERIORS` и пользуется теми же функциями (kingdom.interior.ts): код комнаты не копируется.
 */
export interface InteriorSection {
  id: number;
  /** Область ходьбы участка (целиком открывается вместе с участком; первый прямоугольник - проход из предыдущего участка). */
  walk: readonly Rect[];
  /** Чем открывается участок; null - открыт всегда (первый). */
  open: null | { kind: 'trigger'; x: number; y: number; r: number } | { kind: 'inspect'; point: number } | { kind: 'all'; points: readonly number[] };
  /** Закрытые проходы внутри участка (решётки): прямоугольник становится проходимым, когда осмотрена точка `point`. */
  gates?: readonly { rect: Rect; point: number }[];
  /** Контрольная точка: куда возвращает смерть, пока это последний открытый участок. */
  checkpoint: { x: number; y: number };
  /** Гулкость эха 0..1 (звук). */
  reverb: number;
}
export interface InteriorPoint {
  id: number;
  section: number;
  x: number;
  y: number;
  /** Дальность осмотра. */
  r: number;
  /**
   * Вид для рисунка и действия: шахта - tool, lever, cart, journal, drill; храм - fresco, statue, pedestal (кристальный постамент), chest (сундук, награда),
   * slab (скрытая плита тайной комнаты), lore (надпись), lever (рычаг решётки), seal (печать центрального зала, нужна победа над охраной), gate (врата финального зала).
   */
  kind: string;
}
export interface InteriorDef {
  id: number;
  /** Ключ локализации: kingdom.interior.<key>.*. */
  key: string;
  chapter: number;
  /** Вход снаружи и точка, куда выходит игрок. */
  entrance: { x: number; y: number; r: number; out: { x: number; y: number } };
  /** Куда переносит вход и где находится выход (круг). */
  spawn: { x: number; y: number };
  exit: { x: number; y: number; r: number };
  sections: readonly InteriorSection[];
  points: readonly InteriorPoint[];
  /** Радиус света фонаря вокруг игрока (мир), глубина тьмы 0..1. */
  light: number;
  dark: number;
  /** Дальность, с которой разрешено нажать «войти/выйти/осмотреть» сверх радиуса. */
  reach: number;
  /** Вход открыт только при условии (храм: ворота острова открыты, `templeOpen`). */
  needs?: 'templeOpen' | 'gateOpen';
  /** Зона внутри другой зоны (тайный архив в храме): вход находится в координатах родителя и доступен только оттуда. */
  parent?: number;
}
export const INTERIOR_MAX = 8;
/** Остров потерпевших (глава 11): зона 4. Всё, что правее `x` по карте, - сюжетная зона (для отбора противников). Правила глав - kingdom.story.ts. */
export const ISLE = {
  zone: 4,
  x: 11300,
  first: 41,
  last: 50,
  /** Веха «шторм» (бит `ms` экспедиции): корабль вышел из порта в главе 41, и начинается кораблекрушение. */
  storm: 16,
} as const;
export const TEMPLE_ENTRANCE = { x: 4830, y: 1450, r: 64 } as const;
export const TEMPLE_ZONE = 1;
export const INTERIORS: readonly InteriorDef[] = [
  {
    id: 0,
    key: 'mine',
    chapter: 27,
    entrance: { ...MINE_ENTRANCE, out: { x: 2810, y: 1930 } },
    spawn: { x: 4270, y: 450 },
    exit: { x: 4236, y: 450, r: 54 },
    sections: [
      // 0: у входа - рельсы, брошенная кирка, рычаг затвора
      { id: 0, walk: [{ x0: 4200, y0: 340, x1: 4640, y1: 560 }], open: null, checkpoint: { x: 4300, y: 450 }, reverb: 0.25 },
      // 1: тоннели с вагонетками; открывает рычаг затвора (точка 1)
      { id: 1, walk: [{ x0: 4620, y0: 410, x1: 4720, y1: 490 }, { x0: 4700, y0: 380, x1: 5120, y1: 520 }, { x0: 4840, y0: 500, x1: 4980, y1: 700 }, { x0: 5100, y0: 400, x1: 5320, y1: 500 }], open: { kind: 'inspect', point: 1 }, checkpoint: { x: 4700, y: 450 }, reverb: 0.55 },
      // 2: зал кристаллов с золотыми месторождениями; открывает проход, когда дойдёшь до обвалившейся крепи
      { id: 2, walk: [{ x0: 5300, y0: 410, x1: 5360, y1: 490 }, { x0: 5340, y0: 250, x1: 5800, y1: 700 }], open: { kind: 'trigger', x: 5290, y: 450, r: 60 }, checkpoint: { x: 5380, y: 470 }, reverb: 0.85 },
      // 3: каверна медведя; открывает лебёдка в конце зала (точка 5)
      { id: 3, walk: [{ x0: 5780, y0: 430, x1: 5880, y1: 530 }, { x0: 5860, y0: 290, x1: 6420, y1: 770 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 5900, y: 480 }, reverb: 1 },
    ],
    points: [
      { id: 0, section: 0, x: 4380, y: 372, r: 72, kind: 'tool' },
      { id: 1, section: 0, x: 4590, y: 450, r: 72, kind: 'lever' },
      { id: 2, section: 1, x: 4910, y: 650, r: 72, kind: 'cart' },
      { id: 3, section: 1, x: 5030, y: 410, r: 72, kind: 'drill' },
      { id: 4, section: 2, x: 5430, y: 330, r: 72, kind: 'journal' },
      { id: 5, section: 2, x: 5710, y: 470, r: 72, kind: 'lever' },
    ],
    light: 190,
    dark: 0.93,
    reach: 30,
  },
  // Глава 30: подземный храм. Шесть последовательных участков (x 5600..8960, y 780..1270; не пересекаются ни с картой, ни с шахтой, вне разлива реки).
  // Глава 30: подземный храм. Шесть последовательных участков (x 5600..8960, y 780..1270; не пересекаются ни с картой, ни с шахтой, вне разлива реки).
  {
    id: 1,
    key: 'temple',
    chapter: 30,
    needs: 'templeOpen',
    entrance: { ...TEMPLE_ENTRANCE, out: { x: 4830, y: 1492 } },
    spawn: { x: 5660, y: 1075 },
    exit: { x: 5626, y: 1075, r: 54 },
    sections: [
      // 0: первый зал: фрески и статуя; осмотреть все три - откроется зал механизмов
      { id: 0, walk: [{ x0: 5600, y0: 960, x1: 6000, y1: 1190 }], open: null, checkpoint: { x: 5700, y: 1075 }, reverb: 0.5 },
      // 1: зал механизмов: три кристальных постамента; тайная комната за скрытой плитой (точка 7)
      {
        id: 1,
        walk: [{ x0: 5980, y0: 1040, x1: 6080, y1: 1110 }, { x0: 6060, y0: 940, x1: 6460, y1: 1210 }, { x0: 6200, y0: 820, x1: 6340, y1: 925 }],
        gates: [{ rect: { x0: 6230, y0: 920, x1: 6310, y1: 946 }, point: 7 }],
        open: { kind: 'all', points: [0, 1, 2] },
        checkpoint: { x: 6110, y: 1075 },
        reverb: 0.7,
      },
      // 2: коридор ловушек: плиты с шипами, пропасть с мостом, решётка (рычаг, точка 10); открывается, когда активированы все три постамента
      {
        id: 2,
        walk: [{ x0: 6440, y0: 1040, x1: 6540, y1: 1110 }, { x0: 6520, y0: 990, x1: 6700, y1: 1160 }, { x0: 6680, y0: 990, x1: 6880, y1: 1160 }, { x0: 6860, y0: 990, x1: 7030, y1: 1160 }, { x0: 7050, y0: 990, x1: 7260, y1: 1160 }],
        gates: [{ rect: { x0: 7028, y0: 990, x1: 7052, y1: 1160 }, point: 10 }],
        open: { kind: 'all', points: [3, 4, 5] },
        checkpoint: { x: 6560, y: 1075 },
        reverb: 0.85,
      },
      // 3: покои стражей: открывается, когда дойдёшь до конца коридора; точка 12 - печать центрального зала (нужна победа над охраной)
      { id: 3, walk: [{ x0: 7230, y0: 1040, x1: 7330, y1: 1110 }, { x0: 7300, y0: 930, x1: 7700, y1: 1220 }], open: { kind: 'trigger', x: 7250, y: 1075, r: 30 }, checkpoint: { x: 7320, y: 1075 }, reverb: 1 },
      // 4: центральный зал: колонны, статуи, две пропасти с мостами; тайная комната за плитой (точка 15)
      {
        id: 4,
        walk: [{ x0: 7680, y0: 1040, x1: 7780, y1: 1110 }, { x0: 7760, y0: 900, x1: 8300, y1: 1250 }, { x0: 8210, y0: 780, x1: 8290, y1: 860 }],
        gates: [{ rect: { x0: 8220, y0: 856, x1: 8280, y1: 904 }, point: 15 }],
        open: { kind: 'inspect', point: 12 },
        checkpoint: { x: 7800, y: 1075 },
        reverb: 1,
      },
      // 5: финальный зал: только вход, арена и алтарь (бой с хранителем - следующий этап); открывают врата (точка 18)
      { id: 5, walk: [{ x0: 8280, y0: 1040, x1: 8380, y1: 1110 }, { x0: 8360, y0: 900, x1: 8960, y1: 1250 }], open: { kind: 'inspect', point: 18 }, checkpoint: { x: 8420, y: 1075 }, reverb: 1 },
    ],
    points: [
      { id: 0, section: 0, x: 5720, y: 975, r: 72, kind: 'fresco' },
      { id: 1, section: 0, x: 5800, y: 1182, r: 72, kind: 'statue' },
      { id: 2, section: 0, x: 5920, y: 975, r: 72, kind: 'fresco' },
      { id: 3, section: 1, x: 6150, y: 968, r: 64, kind: 'pedestal' },
      { id: 4, section: 1, x: 6260, y: 1198, r: 64, kind: 'pedestal' },
      { id: 5, section: 1, x: 6380, y: 968, r: 64, kind: 'pedestal' },
      { id: 6, section: 1, x: 6430, y: 1195, r: 40, kind: 'chest' },
      { id: 7, section: 1, x: 6190, y: 958, r: 50, kind: 'slab' },
      { id: 8, section: 1, x: 6245, y: 838, r: 40, kind: 'chest' },
      { id: 9, section: 1, x: 6310, y: 838, r: 40, kind: 'lore' },
      { id: 10, section: 2, x: 7000, y: 1002, r: 60, kind: 'lever' },
      { id: 11, section: 2, x: 7005, y: 1148, r: 40, kind: 'chest' },
      { id: 12, section: 3, x: 7640, y: 1075, r: 72, kind: 'seal' },
      { id: 13, section: 3, x: 7660, y: 950, r: 40, kind: 'chest' },
      { id: 14, section: 4, x: 7830, y: 935, r: 72, kind: 'statue' },
      { id: 15, section: 4, x: 8240, y: 925, r: 50, kind: 'slab' },
      { id: 16, section: 4, x: 8265, y: 805, r: 40, kind: 'chest' },
      { id: 17, section: 4, x: 8225, y: 800, r: 36, kind: 'lore' },
      { id: 18, section: 4, x: 8262, y: 1075, r: 72, kind: 'gate' },
      { id: 19, section: 5, x: 8515, y: 966, r: 38, kind: 'ward' },
      { id: 20, section: 5, x: 8825, y: 966, r: 38, kind: 'ward' },
      { id: 21, section: 5, x: 8765, y: 1190, r: 38, kind: 'ward' },
      { id: 22, section: 5, x: 8660, y: 1075, r: 42, kind: 'altar' },
      { id: 23, section: 4, x: 7860, y: 1200, r: 44, kind: 'armor' },
    ],
    light: 200,
    dark: 0.95,
    reach: 30,
  },
  // Тайное святилище алмазных врат: отдельная малая территория (x 9400..10320, y 760..1320; вне карты, шахты и храма). Один участок: коридор, зал колонн и арена.
  {
    id: 2,
    key: 'sanctum',
    chapter: 13,
    needs: 'gateOpen',
    entrance: { x: 3066, y: 520, r: 70, out: { x: 3020, y: 520 } },
    spawn: { x: 9460, y: 1055 },
    exit: { x: 9426, y: 1055, r: 54 },
    sections: [
      { id: 0, walk: [{ x0: 9400, y0: 1000, x1: 9720, y1: 1110 }, { x0: 9700, y0: 880, x1: 10010, y1: 1230 }, { x0: 9990, y0: 810, x1: 10320, y1: 1300 }], open: null, checkpoint: { x: 9460, y: 1055 }, reverb: 1 },
    ],
    points: [
      { id: 0, section: 0, x: 9830, y: 925, r: 60, kind: 'statue' },
      { id: 1, section: 0, x: 9830, y: 1185, r: 60, kind: 'statue' },
      { id: 2, section: 0, x: 10290, y: 1055, r: 60, kind: 'chest' },
    ],
    light: 260,
    dark: 0.55,
    reach: 30,
  },
  // Глава 31: тайный архив за скрытой дверью храма (x 10600..11120, y 900..1210; вне карты, шахты, храма и святилища). Два участка: прихожая и читальня.
  {
    id: 3,
    key: 'archive',
    chapter: 31,
    parent: 1,
    entrance: { x: 5900, y: 1175, r: 40, out: { x: 5880, y: 1140 } },
    spawn: { x: 10630, y: 1055 },
    exit: { x: 10612, y: 1055, r: 50 },
    sections: [
      { id: 0, walk: [{ x0: 10600, y0: 1000, x1: 10780, y1: 1110 }], open: null, checkpoint: { x: 10630, y: 1055 }, reverb: 0.7 },
      // 1: читальня; открывает рычаг у входа (точка 1)
      { id: 1, walk: [{ x0: 10760, y0: 1030, x1: 10860, y1: 1080 }, { x0: 10840, y0: 900, x1: 11120, y1: 1210 }], open: { kind: 'inspect', point: 1 }, checkpoint: { x: 10870, y: 1055 }, reverb: 0.9 },
    ],
    points: [
      { id: 0, section: 0, x: 10700, y: 1030, r: 56, kind: 'lore' },
      { id: 1, section: 0, x: 10750, y: 1085, r: 56, kind: 'lever' },
      { id: 2, section: 1, x: 10930, y: 940, r: 60, kind: 'fresco' },
      { id: 3, section: 1, x: 10930, y: 1170, r: 60, kind: 'lore' },
      { id: 4, section: 1, x: 11010, y: 1055, r: 60, kind: 'pedestal' },
      { id: 5, section: 1, x: 11090, y: 1055, r: 50, kind: 'chest' },
    ],
    light: 230,
    dark: 0.6,
    reach: 30,
  },
  {
    // Глава 11 «Кораблекрушение» (41-50): остров потерпевших. Вход снаружи недостижим (буря выбрасывает на берег), выход - спасательный плот в конце.
    id: 4,
    key: 'isle',
    chapter: 41,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 11560, y: 1500 },
    exit: { x: 14740, y: 1590, r: 60 },
    sections: [
      { id: 0, walk: [{ x0: 11420, y0: 1380, x1: 11900, y1: 1700 }, { x0: 11540, y0: 1280, x1: 11840, y1: 1420 }, { x0: 11760, y0: 1440, x1: 12040, y1: 1620 }], open: null, checkpoint: { x: 11560, y: 1500 }, reverb: 0.1 },
      { id: 1, walk: [{ x0: 11980, y0: 1440, x1: 12140, y1: 1560 }, { x0: 12060, y0: 1300, x1: 12200, y1: 1500 }, { x0: 12100, y0: 1260, x1: 12440, y1: 1400 }, { x0: 12360, y0: 1100, x1: 12700, y1: 1420 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 12030, y: 1500 }, reverb: 0.1 },
      { id: 2, walk: [{ x0: 12380, y0: 940, x1: 12520, y1: 1140 }, { x0: 12200, y0: 760, x1: 12640, y1: 980 }, { x0: 12100, y0: 600, x1: 12420, y1: 800 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 12450, y: 1090 }, reverb: 0.1 },
      { id: 3, walk: [{ x0: 12600, y0: 780, x1: 12880, y1: 900 }, { x0: 12820, y0: 600, x1: 13200, y1: 900 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 12660, y: 840 }, reverb: 0.7 },
      { id: 4, walk: [{ x0: 13160, y0: 680, x1: 13360, y1: 800 }, { x0: 13300, y0: 560, x1: 13720, y1: 900 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 13210, y: 740 }, reverb: 0.8 },
      { id: 5, walk: [{ x0: 13420, y0: 880, x1: 13580, y1: 1080 }, { x0: 13180, y0: 1040, x1: 13780, y1: 1560 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 13500, y: 940 }, reverb: 0.2 },
      { id: 6, walk: [{ x0: 13740, y0: 1180, x1: 13940, y1: 1320 }, { x0: 13880, y0: 1040, x1: 14240, y1: 1440 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 13800, y: 1250 }, reverb: 0.3 },
      { id: 7, walk: [{ x0: 14000, y0: 840, x1: 14140, y1: 1060 }, { x0: 13860, y0: 560, x1: 14320, y1: 880 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 14070, y: 1000 }, reverb: 0.1 },
      { id: 8, walk: [{ x0: 14280, y0: 620, x1: 14480, y1: 760 }, { x0: 14420, y0: 460, x1: 14780, y1: 900 }], open: { kind: 'inspect', point: 24 }, checkpoint: { x: 14330, y: 690 }, reverb: 0.1 },
      { id: 9, walk: [{ x0: 14520, y0: 860, x1: 14680, y1: 1200 }, { x0: 14340, y0: 1160, x1: 14780, y1: 1640 }], open: { kind: 'inspect', point: 27 }, checkpoint: { x: 14600, y: 940 }, reverb: 0.1 },
    ],
    points: [
      { id: 0, section: 0, x: 11500, y: 1610, r: 70, kind: 'wreck' },
      { id: 1, section: 0, x: 11720, y: 1650, r: 70, kind: 'crate' },
      { id: 2, section: 0, x: 11760, y: 1400, r: 70, kind: 'fire' },
      { id: 3, section: 1, x: 12080, y: 1480, r: 70, kind: 'tracks' },
      { id: 4, section: 1, x: 12200, y: 1330, r: 70, kind: 'journal' },
      { id: 5, section: 1, x: 12550, y: 1220, r: 70, kind: 'camp' },
      { id: 6, section: 2, x: 12180, y: 660, r: 70, kind: 'spring' },
      { id: 7, section: 2, x: 12440, y: 840, r: 70, kind: 'vines' },
      { id: 8, section: 2, x: 12580, y: 800, r: 70, kind: 'rock' },
      { id: 9, section: 3, x: 12760, y: 840, r: 70, kind: 'claws' },
      { id: 10, section: 3, x: 12940, y: 660, r: 70, kind: 'shell' },
      { id: 11, section: 3, x: 13120, y: 840, r: 70, kind: 'lever' },
      { id: 12, section: 4, x: 13400, y: 620, r: 70, kind: 'tide' },
      { id: 13, section: 4, x: 13640, y: 640, r: 70, kind: 'idol' },
      { id: 14, section: 4, x: 13600, y: 840, r: 70, kind: 'chest' },
      { id: 15, section: 5, x: 13480, y: 1340, r: 70, kind: 'nest' },
      { id: 16, section: 5, x: 13300, y: 1460, r: 70, kind: 'pearl' },
      { id: 17, section: 5, x: 13680, y: 1120, r: 70, kind: 'lever' },
      { id: 18, section: 6, x: 13960, y: 1300, r: 70, kind: 'stairs' },
      { id: 19, section: 6, x: 14040, y: 1140, r: 70, kind: 'lens' },
      { id: 20, section: 6, x: 14150, y: 1120, r: 70, kind: 'lamp' },
      { id: 21, section: 7, x: 13940, y: 660, r: 60, kind: 'beacon' },
      { id: 22, section: 7, x: 14100, y: 600, r: 60, kind: 'beacon' },
      { id: 23, section: 7, x: 14220, y: 720, r: 60, kind: 'beacon' },
      { id: 24, section: 7, x: 14060, y: 820, r: 60, kind: 'beacon' },
      { id: 25, section: 8, x: 14580, y: 640, r: 70, kind: 'watch' },
      { id: 26, section: 8, x: 14700, y: 520, r: 70, kind: 'dawn' },
      { id: 27, section: 8, x: 14700, y: 780, r: 70, kind: 'banner' },
      { id: 28, section: 9, x: 14480, y: 1300, r: 70, kind: 'signal' },
      { id: 29, section: 9, x: 14680, y: 1540, r: 70, kind: 'raft' },
    ],
    light: 260,
    dark: 0.12,
    reach: 30,
  },
  {
    id: 5,
    key: 'warren',
    chapter: 51,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 730 },
    exit: { x: 15024, y: 730, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 600, x1: 15400, y1: 860 }], open: null, checkpoint: { x: 15060, y: 730 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 650, x1: 15740, y1: 910 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 780 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 710, x1: 16080, y1: 970 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 840 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 770, x1: 16420, y1: 1030 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 900 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 710, x1: 16760, y1: 970 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 840 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 650, x1: 17100, y1: 910 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 780 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 600, x1: 17440, y1: 860 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 730 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 550, x1: 17780, y1: 810 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 680 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 500, x1: 18120, y1: 760 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 630 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 550, x1: 18460, y1: 810 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 680 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 680, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 790, r: 70, kind: 'scouts' },
      { id: 2, section: 0, x: 15310, y: 690, r: 70, kind: 'lantern' },
      { id: 3, section: 1, x: 15430, y: 730, r: 70, kind: 'map' },
      { id: 4, section: 1, x: 15540, y: 840, r: 70, kind: 'mushroom' },
      { id: 5, section: 1, x: 15650, y: 740, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 790, r: 70, kind: 'throne' },
      { id: 7, section: 2, x: 15880, y: 900, r: 70, kind: 'petition' },
      { id: 8, section: 2, x: 15990, y: 800, r: 70, kind: 'seal' },
      { id: 9, section: 3, x: 16110, y: 850, r: 70, kind: 'carrot' },
      { id: 10, section: 3, x: 16220, y: 960, r: 70, kind: 'rot' },
      { id: 11, section: 3, x: 16330, y: 860, r: 70, kind: 'vent' },
      { id: 12, section: 4, x: 16450, y: 790, r: 70, kind: 'flag' },
      { id: 13, section: 4, x: 16560, y: 900, r: 70, kind: 'flag' },
      { id: 14, section: 4, x: 16670, y: 800, r: 70, kind: 'flag' },
      { id: 15, section: 5, x: 16790, y: 730, r: 70, kind: 'bed' },
      { id: 16, section: 5, x: 16900, y: 840, r: 70, kind: 'bed' },
      { id: 17, section: 5, x: 17010, y: 740, r: 70, kind: 'bed' },
      { id: 18, section: 6, x: 17130, y: 680, r: 70, kind: 'torch' },
      { id: 19, section: 6, x: 17240, y: 790, r: 70, kind: 'nest' },
      { id: 20, section: 6, x: 17350, y: 690, r: 70, kind: 'cleared' },
      { id: 21, section: 7, x: 17470, y: 630, r: 70, kind: 'clue' },
      { id: 22, section: 7, x: 17580, y: 740, r: 70, kind: 'clue' },
      { id: 23, section: 7, x: 17690, y: 640, r: 70, kind: 'accuse' },
      { id: 24, section: 8, x: 17810, y: 580, r: 70, kind: 'table' },
      { id: 25, section: 8, x: 17920, y: 690, r: 70, kind: 'pact' },
      { id: 26, section: 8, x: 18030, y: 590, r: 70, kind: 'vote' },
      { id: 27, section: 9, x: 18150, y: 630, r: 70, kind: 'stage' },
      { id: 28, section: 9, x: 18260, y: 740, r: 70, kind: 'feast' },
      { id: 29, section: 9, x: 18370, y: 640, r: 70, kind: 'gift' },
    ],
    light: 240,
    dark: 0.5,
    reach: 30,
  },
  {
    id: 6,
    key: 'swamp',
    chapter: 61,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 1930 },
    exit: { x: 15024, y: 1930, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 1800, x1: 15400, y1: 2060 }], open: null, checkpoint: { x: 15060, y: 1930 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 1740, x1: 15740, y1: 2000 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 1870 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 1680, x1: 16080, y1: 1940 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 1810 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 1740, x1: 16420, y1: 2000 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 1870 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 1800, x1: 16760, y1: 2060 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 1930 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 1860, x1: 17100, y1: 2120 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 1990 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 1920, x1: 17440, y1: 2180 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 2050 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 1860, x1: 17780, y1: 2120 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 1990 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 1800, x1: 18120, y1: 2060 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 1930 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 1740, x1: 18460, y1: 2000 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 1870 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 1880, r: 70, kind: 'lantern' },
      { id: 1, section: 0, x: 15200, y: 1990, r: 70, kind: 'tracks' },
      { id: 2, section: 0, x: 15310, y: 1890, r: 70, kind: 'lore' },
      { id: 3, section: 1, x: 15430, y: 1820, r: 70, kind: 'door' },
      { id: 4, section: 1, x: 15540, y: 1930, r: 70, kind: 'journal' },
      { id: 5, section: 1, x: 15650, y: 1830, r: 70, kind: 'totem' },
      { id: 6, section: 2, x: 15770, y: 1760, r: 70, kind: 'spring' },
      { id: 7, section: 2, x: 15880, y: 1870, r: 70, kind: 'altar' },
      { id: 8, section: 2, x: 15990, y: 1770, r: 70, kind: 'lever' },
      { id: 9, section: 3, x: 16110, y: 1820, r: 70, kind: 'wisp' },
      { id: 10, section: 3, x: 16220, y: 1930, r: 70, kind: 'wisp' },
      { id: 11, section: 3, x: 16330, y: 1830, r: 70, kind: 'wisp' },
      { id: 12, section: 4, x: 16450, y: 1880, r: 70, kind: 'stone' },
      { id: 13, section: 4, x: 16560, y: 1990, r: 70, kind: 'stone' },
      { id: 14, section: 4, x: 16670, y: 1890, r: 70, kind: 'stone' },
      { id: 15, section: 5, x: 16790, y: 1940, r: 70, kind: 'mound' },
      { id: 16, section: 5, x: 16900, y: 2050, r: 70, kind: 'cleared' },
      { id: 17, section: 5, x: 17010, y: 1950, r: 70, kind: 'lever' },
      { id: 18, section: 6, x: 17130, y: 2000, r: 70, kind: 'door' },
      { id: 19, section: 6, x: 17240, y: 2110, r: 70, kind: 'cauldron' },
      { id: 20, section: 6, x: 17350, y: 2010, r: 70, kind: 'lore' },
      { id: 21, section: 7, x: 17470, y: 1940, r: 70, kind: 'herb' },
      { id: 22, section: 7, x: 17580, y: 2050, r: 70, kind: 'herb' },
      { id: 23, section: 7, x: 17690, y: 1950, r: 70, kind: 'herb' },
      { id: 24, section: 8, x: 17810, y: 1880, r: 70, kind: 'stele' },
      { id: 25, section: 8, x: 17920, y: 1990, r: 70, kind: 'stele' },
      { id: 26, section: 8, x: 18030, y: 1890, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 1820, r: 70, kind: 'mound' },
      { id: 28, section: 9, x: 18260, y: 1930, r: 70, kind: 'cleared' },
      { id: 29, section: 9, x: 18370, y: 1830, r: 70, kind: 'gift' },
    ],
    light: 230,
    dark: 0.55,
    reach: 30,
  },
  {
    id: 7,
    key: 'warden',
    chapter: 71,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 3130 },
    exit: { x: 15024, y: 3130, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 3000, x1: 15400, y1: 3260 }], open: null, checkpoint: { x: 15060, y: 3130 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 3060, x1: 15740, y1: 3320 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 3190 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 3000, x1: 16080, y1: 3260 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 3130 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 2940, x1: 16420, y1: 3200 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 3070 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 3000, x1: 16760, y1: 3260 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 3130 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 3060, x1: 17100, y1: 3320 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 3190 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 3000, x1: 17440, y1: 3260 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 3130 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 2940, x1: 17780, y1: 3200 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 3070 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 3000, x1: 18120, y1: 3260 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 3130 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 3060, x1: 18460, y1: 3320 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 3190 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 3080, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 3190, r: 70, kind: 'stele' },
      { id: 2, section: 0, x: 15310, y: 3090, r: 70, kind: 'lantern' },
      { id: 3, section: 1, x: 15430, y: 3140, r: 70, kind: 'stele' },
      { id: 4, section: 1, x: 15540, y: 3250, r: 70, kind: 'altar' },
      { id: 5, section: 1, x: 15650, y: 3150, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 3080, r: 70, kind: 'root' },
      { id: 7, section: 2, x: 15880, y: 3190, r: 70, kind: 'root' },
      { id: 8, section: 2, x: 15990, y: 3090, r: 70, kind: 'root' },
      { id: 9, section: 3, x: 16110, y: 3020, r: 70, kind: 'pool' },
      { id: 10, section: 3, x: 16220, y: 3130, r: 70, kind: 'pool' },
      { id: 11, section: 3, x: 16330, y: 3030, r: 70, kind: 'lever' },
      { id: 12, section: 4, x: 16450, y: 3080, r: 70, kind: 'echo' },
      { id: 13, section: 4, x: 16560, y: 3190, r: 70, kind: 'stele' },
      { id: 14, section: 4, x: 16670, y: 3090, r: 70, kind: 'door' },
      { id: 15, section: 5, x: 16790, y: 3140, r: 70, kind: 'mirror' },
      { id: 16, section: 5, x: 16900, y: 3250, r: 70, kind: 'mirror' },
      { id: 17, section: 5, x: 17010, y: 3150, r: 70, kind: 'mirror' },
      { id: 18, section: 6, x: 17130, y: 3080, r: 70, kind: 'torch' },
      { id: 19, section: 6, x: 17240, y: 3190, r: 70, kind: 'torch' },
      { id: 20, section: 6, x: 17350, y: 3090, r: 70, kind: 'torch' },
      { id: 21, section: 7, x: 17470, y: 3020, r: 70, kind: 'lore' },
      { id: 22, section: 7, x: 17580, y: 3130, r: 70, kind: 'lore' },
      { id: 23, section: 7, x: 17690, y: 3030, r: 70, kind: 'chest' },
      { id: 24, section: 8, x: 17810, y: 3080, r: 70, kind: 'echo' },
      { id: 25, section: 8, x: 17920, y: 3190, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 3090, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 3140, r: 70, kind: 'warden' },
      { id: 28, section: 9, x: 18260, y: 3250, r: 70, kind: 'oath' },
      { id: 29, section: 9, x: 18370, y: 3150, r: 70, kind: 'gift' },
    ],
    light: 240,
    dark: 0.6,
    reach: 30,
  },
  {
    id: 8,
    key: 'sunken',
    chapter: 81,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 4330 },
    exit: { x: 15024, y: 4330, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 4200, x1: 15400, y1: 4460 }], open: null, checkpoint: { x: 15060, y: 4330 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 4250, x1: 15740, y1: 4510 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 4380 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 4300, x1: 16080, y1: 4560 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 4430 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 4250, x1: 16420, y1: 4510 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 4380 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 4200, x1: 16760, y1: 4460 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 4330 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 4150, x1: 17100, y1: 4410 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 4280 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 4100, x1: 17440, y1: 4360 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 4230 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 4150, x1: 17780, y1: 4410 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 4280 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 4200, x1: 18120, y1: 4460 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 4330 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 4250, x1: 18460, y1: 4510 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 4380 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 4280, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 4390, r: 70, kind: 'lantern' },
      { id: 2, section: 0, x: 15310, y: 4290, r: 70, kind: 'lore' },
      { id: 3, section: 1, x: 15430, y: 4330, r: 70, kind: 'door' },
      { id: 4, section: 1, x: 15540, y: 4440, r: 70, kind: 'journal' },
      { id: 5, section: 1, x: 15650, y: 4340, r: 70, kind: 'statue' },
      { id: 6, section: 2, x: 15770, y: 4380, r: 70, kind: 'bell' },
      { id: 7, section: 2, x: 15880, y: 4490, r: 70, kind: 'bell' },
      { id: 8, section: 2, x: 15990, y: 4390, r: 70, kind: 'bell' },
      { id: 9, section: 3, x: 16110, y: 4330, r: 70, kind: 'lore' },
      { id: 10, section: 3, x: 16220, y: 4440, r: 70, kind: 'lore' },
      { id: 11, section: 3, x: 16330, y: 4340, r: 70, kind: 'chest' },
      { id: 12, section: 4, x: 16450, y: 4280, r: 70, kind: 'nest' },
      { id: 13, section: 4, x: 16560, y: 4390, r: 70, kind: 'lever' },
      { id: 14, section: 4, x: 16670, y: 4290, r: 70, kind: 'door' },
      { id: 15, section: 5, x: 16790, y: 4230, r: 70, kind: 'pedestal' },
      { id: 16, section: 5, x: 16900, y: 4340, r: 70, kind: 'pedestal' },
      { id: 17, section: 5, x: 17010, y: 4240, r: 70, kind: 'pedestal' },
      { id: 18, section: 6, x: 17130, y: 4180, r: 70, kind: 'stele' },
      { id: 19, section: 6, x: 17240, y: 4290, r: 70, kind: 'stele' },
      { id: 20, section: 6, x: 17350, y: 4190, r: 70, kind: 'door' },
      { id: 21, section: 7, x: 17470, y: 4230, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 4340, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 4240, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 4280, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 4390, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 4290, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 4330, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 4440, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 4340, r: 70, kind: 'gift' },
    ],
    light: 240,
    dark: 0.6,
    reach: 30,
  },
  {
    id: 9,
    key: 'desert',
    chapter: 91,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 5530 },
    exit: { x: 15024, y: 5530, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 5400, x1: 15400, y1: 5660 }], open: null, checkpoint: { x: 15060, y: 5530 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 5350, x1: 15740, y1: 5610 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 5480 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 5300, x1: 16080, y1: 5560 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 5430 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 5350, x1: 16420, y1: 5610 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 5480 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 5400, x1: 16760, y1: 5660 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 5530 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 5450, x1: 17100, y1: 5710 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 5580 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 5500, x1: 17440, y1: 5760 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 5630 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 5450, x1: 17780, y1: 5710 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 5580 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 5400, x1: 18120, y1: 5660 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 5530 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 5350, x1: 18460, y1: 5610 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 5480 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 5480, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 5590, r: 70, kind: 'table' },
      { id: 2, section: 0, x: 15310, y: 5490, r: 70, kind: 'lantern' },
      { id: 3, section: 1, x: 15430, y: 5430, r: 70, kind: 'pedestal' },
      { id: 4, section: 1, x: 15540, y: 5540, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 5440, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 5380, r: 70, kind: 'mirage' },
      { id: 7, section: 2, x: 15880, y: 5490, r: 70, kind: 'mirage' },
      { id: 8, section: 2, x: 15990, y: 5390, r: 70, kind: 'mirage' },
      { id: 9, section: 3, x: 16110, y: 5430, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 5540, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 5440, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 5480, r: 70, kind: 'stele' },
      { id: 13, section: 4, x: 16560, y: 5590, r: 70, kind: 'stele' },
      { id: 14, section: 4, x: 16670, y: 5490, r: 70, kind: 'chest' },
      { id: 15, section: 5, x: 16790, y: 5530, r: 70, kind: 'flag' },
      { id: 16, section: 5, x: 16900, y: 5640, r: 70, kind: 'flag' },
      { id: 17, section: 5, x: 17010, y: 5540, r: 70, kind: 'flag' },
      { id: 18, section: 6, x: 17130, y: 5580, r: 70, kind: 'plant' },
      { id: 19, section: 6, x: 17240, y: 5690, r: 70, kind: 'plant' },
      { id: 20, section: 6, x: 17350, y: 5590, r: 70, kind: 'lever' },
      { id: 21, section: 7, x: 17470, y: 5530, r: 70, kind: 'table' },
      { id: 22, section: 7, x: 17580, y: 5640, r: 70, kind: 'pact' },
      { id: 23, section: 7, x: 17690, y: 5540, r: 70, kind: 'gift' },
      { id: 24, section: 8, x: 17810, y: 5480, r: 70, kind: 'statue' },
      { id: 25, section: 8, x: 17920, y: 5590, r: 70, kind: 'rune' },
      { id: 26, section: 8, x: 18030, y: 5490, r: 70, kind: 'rune' },
      { id: 27, section: 9, x: 18150, y: 5430, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 5540, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 5440, r: 70, kind: 'gift' },
    ],
    light: 270,
    dark: 0.2,
    reach: 30,
  },
  {
    id: 10,
    key: 'tomb',
    chapter: 101,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 6730 },
    exit: { x: 15024, y: 6730, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 6600, x1: 15400, y1: 6860 }], open: null, checkpoint: { x: 15060, y: 6730 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 6660, x1: 15740, y1: 6920 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 6790 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 6600, x1: 16080, y1: 6860 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 6730 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 6540, x1: 16420, y1: 6800 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 6670 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 6600, x1: 16760, y1: 6860 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 6730 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 6660, x1: 17100, y1: 6920 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 6790 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 6600, x1: 17440, y1: 6860 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 6730 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 6540, x1: 17780, y1: 6800 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 6670 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 6600, x1: 18120, y1: 6860 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 6730 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 6660, x1: 18460, y1: 6920 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 6790 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 6680, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 6790, r: 70, kind: 'stele' },
      { id: 2, section: 0, x: 15310, y: 6690, r: 70, kind: 'torch' },
      { id: 3, section: 1, x: 15430, y: 6740, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 6850, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 6750, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 6680, r: 70, kind: 'rune' },
      { id: 7, section: 2, x: 15880, y: 6790, r: 70, kind: 'rune' },
      { id: 8, section: 2, x: 15990, y: 6690, r: 70, kind: 'rune' },
      { id: 9, section: 3, x: 16110, y: 6620, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 6730, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 6630, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 6680, r: 70, kind: 'pedestal' },
      { id: 13, section: 4, x: 16560, y: 6790, r: 70, kind: 'pedestal' },
      { id: 14, section: 4, x: 16670, y: 6690, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 6740, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 6850, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 6750, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 6680, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 6790, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 6690, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 6620, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 6730, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 6630, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 6680, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 6790, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 6690, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 6740, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 6850, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 6750, r: 70, kind: 'gift' },
    ],
    light: 240,
    dark: 0.62,
    reach: 30,
  },
  {
    id: 11,
    key: 'frost',
    chapter: 111,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 7930 },
    exit: { x: 15024, y: 7930, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 7800, x1: 15400, y1: 8060 }], open: null, checkpoint: { x: 15060, y: 7930 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 7740, x1: 15740, y1: 8000 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 7870 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 7800, x1: 16080, y1: 8060 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 7930 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 7860, x1: 16420, y1: 8120 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 7990 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 7800, x1: 16760, y1: 8060 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 7930 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 7740, x1: 17100, y1: 8000 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 7870 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 7800, x1: 17440, y1: 8060 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 7930 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 7860, x1: 17780, y1: 8120 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 7990 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 7800, x1: 18120, y1: 8060 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 7930 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 7740, x1: 18460, y1: 8000 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 7870 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 7880, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 7990, r: 70, kind: 'torch' },
      { id: 2, section: 0, x: 15310, y: 7890, r: 70, kind: 'bed' },
      { id: 3, section: 1, x: 15430, y: 7820, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 7930, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 7830, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 7880, r: 70, kind: 'rune' },
      { id: 7, section: 2, x: 15880, y: 7990, r: 70, kind: 'rune' },
      { id: 8, section: 2, x: 15990, y: 7890, r: 70, kind: 'rune' },
      { id: 9, section: 3, x: 16110, y: 7940, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 8050, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 7950, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 7880, r: 70, kind: 'lantern' },
      { id: 13, section: 4, x: 16560, y: 7990, r: 70, kind: 'lantern' },
      { id: 14, section: 4, x: 16670, y: 7890, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 7820, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 7930, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 7830, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 7880, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 7990, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 7890, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 7940, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 8050, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 7950, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 7880, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 7990, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 7890, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 7820, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 7930, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 7830, r: 70, kind: 'gift' },
    ],
    light: 230,
    dark: 0.5,
    reach: 30,
  },
  {
    id: 12,
    key: 'forge',
    chapter: 121,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 9130 },
    exit: { x: 15024, y: 9130, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 9000, x1: 15400, y1: 9260 }], open: null, checkpoint: { x: 15060, y: 9130 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 9060, x1: 15740, y1: 9320 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 9190 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 9060, x1: 16080, y1: 9320 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 9190 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 9000, x1: 16420, y1: 9260 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 9130 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 8940, x1: 16760, y1: 9200 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 9070 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 9000, x1: 17100, y1: 9260 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 9130 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 9060, x1: 17440, y1: 9320 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 9190 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 9000, x1: 17780, y1: 9260 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 9130 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 8940, x1: 18120, y1: 9200 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 9070 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 9000, x1: 18460, y1: 9260 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 9130 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 9080, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 9190, r: 70, kind: 'torch' },
      { id: 2, section: 0, x: 15310, y: 9090, r: 70, kind: 'crate' },
      { id: 3, section: 1, x: 15430, y: 9140, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 9250, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 9150, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 9140, r: 70, kind: 'pedestal' },
      { id: 7, section: 2, x: 15880, y: 9250, r: 70, kind: 'pedestal' },
      { id: 8, section: 2, x: 15990, y: 9150, r: 70, kind: 'pedestal' },
      { id: 9, section: 3, x: 16110, y: 9080, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 9190, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 9090, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 9020, r: 70, kind: 'lantern' },
      { id: 13, section: 4, x: 16560, y: 9130, r: 70, kind: 'lantern' },
      { id: 14, section: 4, x: 16670, y: 9030, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 9080, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 9190, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 9090, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 9140, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 9250, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 9150, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 9080, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 9190, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 9090, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 9020, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 9130, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 9030, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 9080, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 9190, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 9090, r: 70, kind: 'gift' },
    ],
    light: 250,
    dark: 0.55,
    reach: 30,
  },
  {
    id: 13,
    key: 'sky',
    chapter: 131,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 10330 },
    exit: { x: 15024, y: 10330, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 10200, x1: 15400, y1: 10460 }], open: null, checkpoint: { x: 15060, y: 10330 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 10140, x1: 15740, y1: 10400 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 10270 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 10200, x1: 16080, y1: 10460 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 10330 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 10260, x1: 16420, y1: 10520 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 10390 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 10260, x1: 16760, y1: 10520 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 10390 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 10200, x1: 17100, y1: 10460 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 10330 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 10140, x1: 17440, y1: 10400 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 10270 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 10200, x1: 17780, y1: 10460 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 10330 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 10260, x1: 18120, y1: 10520 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 10390 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 10200, x1: 18460, y1: 10460 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 10330 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 10280, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 10390, r: 70, kind: 'flag' },
      { id: 2, section: 0, x: 15310, y: 10290, r: 70, kind: 'plant' },
      { id: 3, section: 1, x: 15430, y: 10220, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 10330, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 10230, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 10280, r: 70, kind: 'stele' },
      { id: 7, section: 2, x: 15880, y: 10390, r: 70, kind: 'stele' },
      { id: 8, section: 2, x: 15990, y: 10290, r: 70, kind: 'stele' },
      { id: 9, section: 3, x: 16110, y: 10340, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 10450, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 10350, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 10340, r: 70, kind: 'lamp' },
      { id: 13, section: 4, x: 16560, y: 10450, r: 70, kind: 'lamp' },
      { id: 14, section: 4, x: 16670, y: 10350, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 10280, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 10390, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 10290, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 10220, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 10330, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 10230, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 10280, r: 70, kind: 'lantern' },
      { id: 22, section: 7, x: 17580, y: 10390, r: 70, kind: 'lantern' },
      { id: 23, section: 7, x: 17690, y: 10290, r: 70, kind: 'lantern' },
      { id: 24, section: 8, x: 17810, y: 10340, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 10450, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 10350, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 10280, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 10390, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 10290, r: 70, kind: 'gift' },
    ],
    light: 270,
    dark: 0.3,
    reach: 30,
  },
  {
    id: 14,
    key: 'spirit',
    chapter: 141,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 11530 },
    exit: { x: 15024, y: 11530, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 11400, x1: 15400, y1: 11660 }], open: null, checkpoint: { x: 15060, y: 11530 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 11460, x1: 15740, y1: 11720 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 11590 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 11340, x1: 16080, y1: 11600 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 11470 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 11400, x1: 16420, y1: 11660 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 11530 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 11460, x1: 16760, y1: 11720 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 11590 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 11400, x1: 17100, y1: 11660 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 11530 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 11340, x1: 17440, y1: 11600 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 11470 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 11400, x1: 17780, y1: 11660 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 11530 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 11460, x1: 18120, y1: 11720 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 11590 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 11400, x1: 18460, y1: 11660 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 11530 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 11480, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 11590, r: 70, kind: 'lantern' },
      { id: 2, section: 0, x: 15310, y: 11490, r: 70, kind: 'plant' },
      { id: 3, section: 1, x: 15430, y: 11540, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 11650, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 11550, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 11420, r: 70, kind: 'stele' },
      { id: 7, section: 2, x: 15880, y: 11530, r: 70, kind: 'stele' },
      { id: 8, section: 2, x: 15990, y: 11430, r: 70, kind: 'stele' },
      { id: 9, section: 3, x: 16110, y: 11480, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 11590, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 11490, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 11540, r: 70, kind: 'lamp' },
      { id: 13, section: 4, x: 16560, y: 11650, r: 70, kind: 'lamp' },
      { id: 14, section: 4, x: 16670, y: 11550, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 11480, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 11590, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 11490, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 11420, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 11530, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 11430, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 11480, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 11590, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 11490, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 11540, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 11650, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 11550, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 11480, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 11590, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 11490, r: 70, kind: 'gift' },
    ],
    light: 210,
    dark: 0.66,
    reach: 30,
  },
  {
    id: 15,
    key: 'clock',
    chapter: 151,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 12730 },
    exit: { x: 15024, y: 12730, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 12600, x1: 15400, y1: 12860 }], open: null, checkpoint: { x: 15060, y: 12730 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 12540, x1: 15740, y1: 12800 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 12670 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 12660, x1: 16080, y1: 12920 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 12790 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 12600, x1: 16420, y1: 12860 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 12730 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 12540, x1: 16760, y1: 12800 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 12670 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 12600, x1: 17100, y1: 12860 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 12730 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 12660, x1: 17440, y1: 12920 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 12790 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 12600, x1: 17780, y1: 12860 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 12730 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 12540, x1: 18120, y1: 12800 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 12670 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 12600, x1: 18460, y1: 12860 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 12730 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 12680, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 12790, r: 70, kind: 'lamp' },
      { id: 2, section: 0, x: 15310, y: 12690, r: 70, kind: 'crate' },
      { id: 3, section: 1, x: 15430, y: 12620, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 12730, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 12630, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 12740, r: 70, kind: 'pedestal' },
      { id: 7, section: 2, x: 15880, y: 12850, r: 70, kind: 'pedestal' },
      { id: 8, section: 2, x: 15990, y: 12750, r: 70, kind: 'pedestal' },
      { id: 9, section: 3, x: 16110, y: 12680, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 12790, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 12690, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 12620, r: 70, kind: 'lantern' },
      { id: 13, section: 4, x: 16560, y: 12730, r: 70, kind: 'lantern' },
      { id: 14, section: 4, x: 16670, y: 12630, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 12680, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 12790, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 12690, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 12740, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 12850, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 12750, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 12680, r: 70, kind: 'lamp' },
      { id: 22, section: 7, x: 17580, y: 12790, r: 70, kind: 'lamp' },
      { id: 23, section: 7, x: 17690, y: 12690, r: 70, kind: 'lamp' },
      { id: 24, section: 8, x: 17810, y: 12620, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 12730, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 12630, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 12680, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 12790, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 12690, r: 70, kind: 'gift' },
    ],
    light: 240,
    dark: 0.5,
    reach: 30,
  },
  {
    id: 16,
    key: 'stars',
    chapter: 161,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 13930 },
    exit: { x: 15024, y: 13930, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 13800, x1: 15400, y1: 14060 }], open: null, checkpoint: { x: 15060, y: 13930 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 13860, x1: 15740, y1: 14120 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 13990 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 13740, x1: 16080, y1: 14000 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 13870 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 13800, x1: 16420, y1: 14060 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 13930 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 13860, x1: 16760, y1: 14120 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 13990 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 13800, x1: 17100, y1: 14060 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 13930 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 13740, x1: 17440, y1: 14000 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 13870 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 13800, x1: 17780, y1: 14060 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 13930 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 13860, x1: 18120, y1: 14120 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 13990 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 13800, x1: 18460, y1: 14060 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 13930 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 13880, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 13990, r: 70, kind: 'lamp' },
      { id: 2, section: 0, x: 15310, y: 13890, r: 70, kind: 'plant' },
      { id: 3, section: 1, x: 15430, y: 13940, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 14050, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 13950, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 13820, r: 70, kind: 'stele' },
      { id: 7, section: 2, x: 15880, y: 13930, r: 70, kind: 'stele' },
      { id: 8, section: 2, x: 15990, y: 13830, r: 70, kind: 'stele' },
      { id: 9, section: 3, x: 16110, y: 13880, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 13990, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 13890, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 13940, r: 70, kind: 'lantern' },
      { id: 13, section: 4, x: 16560, y: 14050, r: 70, kind: 'lantern' },
      { id: 14, section: 4, x: 16670, y: 13950, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 13880, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 13990, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 13890, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 13820, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 13930, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 13830, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 13880, r: 70, kind: 'lamp' },
      { id: 22, section: 7, x: 17580, y: 13990, r: 70, kind: 'lamp' },
      { id: 23, section: 7, x: 17690, y: 13890, r: 70, kind: 'lamp' },
      { id: 24, section: 8, x: 17810, y: 13940, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 14050, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 13950, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 13880, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 13990, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 13890, r: 70, kind: 'gift' },
    ],
    light: 220,
    dark: 0.6,
    reach: 30,
  },
  {
    id: 17,
    key: 'fortress',
    chapter: 171,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 15130 },
    exit: { x: 15024, y: 15130, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 15000, x1: 15400, y1: 15260 }], open: null, checkpoint: { x: 15060, y: 15130 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 14940, x1: 15740, y1: 15200 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 15070 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 15060, x1: 16080, y1: 15320 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 15190 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 15000, x1: 16420, y1: 15260 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 15130 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 14940, x1: 16760, y1: 15200 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 15070 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 15000, x1: 17100, y1: 15260 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 15130 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 15060, x1: 17440, y1: 15320 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 15190 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 15000, x1: 17780, y1: 15260 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 15130 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 14940, x1: 18120, y1: 15200 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 15070 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 15000, x1: 18460, y1: 15260 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 15130 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 15080, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 15190, r: 70, kind: 'torch' },
      { id: 2, section: 0, x: 15310, y: 15090, r: 70, kind: 'banner' },
      { id: 3, section: 1, x: 15430, y: 15020, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 15130, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 15030, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 15140, r: 70, kind: 'seal' },
      { id: 7, section: 2, x: 15880, y: 15250, r: 70, kind: 'seal' },
      { id: 8, section: 2, x: 15990, y: 15150, r: 70, kind: 'seal' },
      { id: 9, section: 3, x: 16110, y: 15080, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 15190, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 15090, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 15020, r: 70, kind: 'torch' },
      { id: 13, section: 4, x: 16560, y: 15130, r: 70, kind: 'torch' },
      { id: 14, section: 4, x: 16670, y: 15030, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 15080, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 15190, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 15090, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 15140, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 15250, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 15150, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 15080, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 15190, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 15090, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 15020, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 15130, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 15030, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 15080, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 15190, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 15090, r: 70, kind: 'gift' },
    ],
    light: 230,
    dark: 0.68,
    reach: 30,
  },
  {
    id: 18,
    key: 'dawn',
    chapter: 181,
    entrance: { x: -9000, y: -9000, r: 0, out: { x: -130, y: 2300 } },
    spawn: { x: 15050, y: 16330 },
    exit: { x: 15024, y: 16330, r: 40 },
    sections: [
      { id: 0, walk: [{ x0: 15000, y0: 16200, x1: 15400, y1: 16460 }], open: null, checkpoint: { x: 15060, y: 16330 }, reverb: 0.5 },
      { id: 1, walk: [{ x0: 15340, y0: 16260, x1: 15740, y1: 16520 }], open: { kind: 'inspect', point: 2 }, checkpoint: { x: 15400, y: 16390 }, reverb: 0.5 },
      { id: 2, walk: [{ x0: 15680, y0: 16140, x1: 16080, y1: 16400 }], open: { kind: 'inspect', point: 5 }, checkpoint: { x: 15740, y: 16270 }, reverb: 0.5 },
      { id: 3, walk: [{ x0: 16020, y0: 16200, x1: 16420, y1: 16460 }], open: { kind: 'inspect', point: 8 }, checkpoint: { x: 16080, y: 16330 }, reverb: 0.5 },
      { id: 4, walk: [{ x0: 16360, y0: 16260, x1: 16760, y1: 16520 }], open: { kind: 'inspect', point: 11 }, checkpoint: { x: 16420, y: 16390 }, reverb: 0.5 },
      { id: 5, walk: [{ x0: 16700, y0: 16200, x1: 17100, y1: 16460 }], open: { kind: 'inspect', point: 14 }, checkpoint: { x: 16760, y: 16330 }, reverb: 0.5 },
      { id: 6, walk: [{ x0: 17040, y0: 16140, x1: 17440, y1: 16400 }], open: { kind: 'inspect', point: 17 }, checkpoint: { x: 17100, y: 16270 }, reverb: 0.5 },
      { id: 7, walk: [{ x0: 17380, y0: 16200, x1: 17780, y1: 16460 }], open: { kind: 'inspect', point: 20 }, checkpoint: { x: 17440, y: 16330 }, reverb: 0.5 },
      { id: 8, walk: [{ x0: 17720, y0: 16260, x1: 18120, y1: 16520 }], open: { kind: 'inspect', point: 23 }, checkpoint: { x: 17780, y: 16390 }, reverb: 0.5 },
      { id: 9, walk: [{ x0: 18060, y0: 16200, x1: 18460, y1: 16460 }], open: { kind: 'inspect', point: 26 }, checkpoint: { x: 18120, y: 16330 }, reverb: 0.5 },
    ],
    points: [
      { id: 0, section: 0, x: 15090, y: 16280, r: 70, kind: 'gate' },
      { id: 1, section: 0, x: 15200, y: 16390, r: 70, kind: 'flag' },
      { id: 2, section: 0, x: 15310, y: 16290, r: 70, kind: 'statue' },
      { id: 3, section: 1, x: 15430, y: 16340, r: 70, kind: 'lever' },
      { id: 4, section: 1, x: 15540, y: 16450, r: 70, kind: 'lever' },
      { id: 5, section: 1, x: 15650, y: 16350, r: 70, kind: 'door' },
      { id: 6, section: 2, x: 15770, y: 16220, r: 70, kind: 'stele' },
      { id: 7, section: 2, x: 15880, y: 16330, r: 70, kind: 'stele' },
      { id: 8, section: 2, x: 15990, y: 16230, r: 70, kind: 'stele' },
      { id: 9, section: 3, x: 16110, y: 16280, r: 70, kind: 'nest' },
      { id: 10, section: 3, x: 16220, y: 16390, r: 70, kind: 'lever' },
      { id: 11, section: 3, x: 16330, y: 16290, r: 70, kind: 'door' },
      { id: 12, section: 4, x: 16450, y: 16340, r: 70, kind: 'lantern' },
      { id: 13, section: 4, x: 16560, y: 16450, r: 70, kind: 'lantern' },
      { id: 14, section: 4, x: 16670, y: 16350, r: 70, kind: 'altar' },
      { id: 15, section: 5, x: 16790, y: 16280, r: 70, kind: 'chest' },
      { id: 16, section: 5, x: 16900, y: 16390, r: 70, kind: 'lore' },
      { id: 17, section: 5, x: 17010, y: 16290, r: 70, kind: 'lore' },
      { id: 18, section: 6, x: 17130, y: 16220, r: 70, kind: 'flag' },
      { id: 19, section: 6, x: 17240, y: 16330, r: 70, kind: 'flag' },
      { id: 20, section: 6, x: 17350, y: 16230, r: 70, kind: 'flag' },
      { id: 21, section: 7, x: 17470, y: 16280, r: 70, kind: 'torch' },
      { id: 22, section: 7, x: 17580, y: 16390, r: 70, kind: 'torch' },
      { id: 23, section: 7, x: 17690, y: 16290, r: 70, kind: 'torch' },
      { id: 24, section: 8, x: 17810, y: 16340, r: 70, kind: 'nest' },
      { id: 25, section: 8, x: 17920, y: 16450, r: 70, kind: 'lever' },
      { id: 26, section: 8, x: 18030, y: 16350, r: 70, kind: 'door' },
      { id: 27, section: 9, x: 18150, y: 16280, r: 70, kind: 'nest' },
      { id: 28, section: 9, x: 18260, y: 16390, r: 70, kind: 'altar' },
      { id: 29, section: 9, x: 18370, y: 16290, r: 70, kind: 'gift' },
    ],
    light: 260,
    dark: 0.45,
    reach: 30,
  },
];

// ------------------------------------------------------------------------------------------------ тайна алмазных врат

/**
 * Секретная ветка «Алмазные врата» (не зависит от 30 глав). Три ключа - дерево (территория 8), река (юг главного острова), камень (территория 6).
 * Состояние общее для королевства и хранится в `secret` сохранения; ключи не лежат в рюкзаке и складе. Зеркало: SECRET в kingdomMap.ts.
 */
export const SECRET = {
  /** Врата: на острове волчьего логова (территория 5, глава 13), у восточной границы за логовом (2820,520); проход вдоль x, фасад смотрит на +x. */
  gate: { x: 3066, y: 520, r: 86, territory: 5 },
  tree: { x: 1330, y: 3760, r: 52, hp: 26, territory: 8 },
  rock: { x: 2960, y: 1180, r: 46, hp: 20, territory: 6 },
  /** Место на воде: игрок стоит на южном берегу в радиусе `castR` от центра пятна. */
  fish: { x: 520, y: 1655, r: 96, castR: 150 },
  /** Радиус расчистки узлов (деревья, камни) вокруг врат и объектов-ключей. */
  clear: { gate: 130, object: 70, path: 46 },
  /** Каменная тропа от логова к вратам (ломаная, мировые координаты) и проём в заборе по восточному краю. */
  path: [[2890, 530], [2950, 512], [3000, 522], [3046, 520]] as readonly (readonly [number, number])[],
  fenceGap: 92,
  /** Расстояние осмотра врат. */
  reach: 120,
  sanctum: 2,
  arena: { x0: 9990, y0: 810, x1: 10310, y1: 1300 },
  center: { x: 10150, y: 1055 },
  spawn: { x: 10210, y: 1055 },
  chest: { x: 10290, y: 1055 },
  /** Награда за победу: рубины каждому участнику, остальное - на общий склад (код 'M' - алмазы, 'B' слитки, 'i' железо, 's' камень). */
  loot: { M: 15, B: 30, i: 100, s: 150 },
  /** Id награды и скина в KingdomReward. */
  rewardKey: 'secret:diamond',
  skin: 109,
} as const;
export const SECRET_KEY_TREE = 1;
/** Точка рядом с тропой к вратам (для расчистки узлов). */
export function nearSecretPath(x: number, y: number): boolean {
  const P = SECRET.path;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay] = P[i];
    const [bx, by] = P[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < SECRET.clear.path) return true;
  }
  return false;
}

export const SECRET_KEY_FISH = 2;
export const SECRET_KEY_ROCK = 4;
export const SECRET_KEYS_ALL = 7;
/** Алмазный хранитель (зверь 4): три фазы, во второй - три энергокристалла, пока жив хоть один, урон не проходит. */
export const DIAMOND_GUARDIAN = {
  hp: 250,
  radius: 50,
  speed: 62,
  rageSpeed: 98,
  shieldAt: 0.7,
  rageAt: 0.35,
  slash: { range: 122, arc: 125, dmg: 3 },
  slam: { radius: 116, dmg: 3 },
  wave: { range: 290, speed: 340, width: 25, arc: Math.PI * 0.57, dmg: 3 },
  rocks: { radius: 54, dmg: 3 },
  crack: { radius: 50, activeMs: 2200, dmg: 2 },
  crystal: { hp: 8, hpSolo: 0.6, radius: 26, spots: [{ x: 10150, y: 915 }, { x: 10250, y: 1130 }, { x: 10050, y: 1130 }] as readonly { x: number; y: number }[] },
} as const;

// ------------------------------------------------------------------------------------------------ глава 30: подземный храм

/**
 * Подземный храм (интерьер 1). Маски зоны хранят открытые участки и осмотренные точки.
 * Сервер и клиент используют одинаковые функции для цикла ловушек и геометрии пропастей.
 * Зеркало: TEMPLE в kingdomMap.ts.
 */
export const TEMPLE = {
  id: 1,
  chapter: 30,
  /** Урон в половинках сердец. Падение оставляет не меньше одного. */
  trapDmg: 2,
  fallDmg: 1,
  /** Цикл ловушки: покой, предупреждение (вспышка символа ~1 с), шипы (мс); период = сумма. */
  trap: { idleMs: 2400, teleMs: 1000, activeMs: 800 },
} as const;
export const TEMPLE_PERIOD = TEMPLE.trap.idleMs + TEMPLE.trap.teleMs + TEMPLE.trap.activeMs;
/** Плиты-ловушки (круглые, центр и радиус; сдвиг фазы `off` мс). Четыре пары перекрывают коридор по ширине. */
export const TEMPLE_TRAPS: readonly { id: number; x: number; y: number; r: number; off: number }[] = [
  { id: 0, x: 6610, y: 1032, r: 50, off: 0 },
  { id: 1, x: 6610, y: 1118, r: 50, off: 0 },
  { id: 2, x: 6930, y: 1032, r: 50, off: 1400 },
  { id: 3, x: 6930, y: 1118, r: 50, off: 1400 },
  { id: 4, x: 7080, y: 1032, r: 46, off: 2800 },
  { id: 5, x: 7080, y: 1118, r: 46, off: 2800 },
];
/** Пропасти (падение) и мосты через них (безопасная полоса). Мост перекрывает пропасть по длине. */
export const TEMPLE_PITS: readonly Rect[] = [
  { x0: 6700, y0: 990, x1: 6860, y1: 1160 },
  { x0: 7140, y0: 990, x1: 7210, y1: 1160 },
  { x0: 7900, y0: 900, x1: 8010, y1: 1250 },
  { x0: 8100, y0: 900, x1: 8180, y1: 1250 },
];
export const TEMPLE_BRIDGES: readonly Rect[] = [
  { x0: 6700, y0: 1050, x1: 6860, y1: 1100 },
  { x0: 7140, y0: 1050, x1: 7210, y1: 1100 },
  { x0: 7900, y0: 1050, x1: 8010, y1: 1100 },
  { x0: 8100, y0: 1050, x1: 8180, y1: 1100 },
];
/** Состояние ловушки в момент `t` (время комнаты, мс): 0 покой, 1 предупреждение, 2 шипы. */
export function trapState(off: number, t: number): 0 | 1 | 2 {
  const ph = (((t + off) % TEMPLE_PERIOD) + TEMPLE_PERIOD) % TEMPLE_PERIOD;
  const T = TEMPLE.trap;
  return ph < T.idleMs ? 0 : ph < T.idleMs + T.teleMs ? 1 : 2;
}
/** Точка над пропастью (не на мосту); `margin` расширяет пропасть (для безопасной позиции возврата). */
export function pitAt(x: number, y: number, margin = 0): boolean {
  for (const r of TEMPLE_PITS) {
    if (x < r.x0 - margin || x > r.x1 + margin || y < r.y0 - margin || y > r.y1 + margin) continue;
    if (TEMPLE_BRIDGES.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1)) continue;
    return true;
  }
  return false;
}
/** Охрана центрального зала (участок 3): фиксированная волна, просыпается, когда игрок заходит глубже `awakeX`. 2 голем, 3 часовой. */
export const TEMPLE_GUARDS = {
  awakeX: 7400,
  kinds: [3, 3, 2, 3, 3, 2] as readonly number[],
  spots: [{ x: 7560, y: 960 }, { x: 7560, y: 1190 }, { x: 7610, y: 1075 }, { x: 7480, y: 1000 }, { x: 7480, y: 1150 }, { x: 7620, y: 1000 }] as readonly { x: number; y: number }[],
} as const;
/** Сколько охранников в волне храма (в одиночной игре меньше). */
export function templeGuardCount(solo: boolean): number {
  const n = TEMPLE_GUARDS.kinds.length;
  return solo ? Math.max(2, Math.ceil(n * SOLO.wolfMaxMul)) : n;
}
/** Награды сундуков: точка -> [код предмета, число]. Предметы существующие: бинты, аптечки, стрелы (склад), железо, камень, кристаллы. Выдаются однократно (точка осмотрена). */
export const TEMPLE_CHESTS: Record<number, readonly (readonly [string, number])[]> = {
  6: [['Y', 2], ['s', 4]],
  8: [['K', 1], ['c', 2]],
  11: [['n', 8], ['i', 3]],
  13: [['Y', 2], ['i', 4]],
  16: [['K', 1], ['c', 3], ['n', 6]],
};
/** Подземный финал (для следующего этапа): арена финального зала, алтарь с короной под закрытой плитой, точка появления Древнего стража. */
export const BOSS_ARENA = { x: 8660, y: 1075, r: 170 } as const;
export const ALTAR = { x: 8660, y: 1075 } as const;
export const BOSS_SPAWN = { x: 8790, y: 1075 } as const;
export const TEMPLE_WARD_FIRST = 19;
export const TEMPLE_WARD_MASK = 7;
export const TEMPLE_CROWN_POINT = 22;
export const TEMPLE_BOSS_BIT = 8;
export const TEMPLE_ARENA = { x0: 8360, y0: 900, x1: 8960, y1: 1250 } as const;
export const TEMPLE_FINAL_LOOT = { B: 50, i: 150, s: 200 } as const;
export const TEMPLE_GUARDIAN = {
  hp: 350,
  radius: 49,
  speed: 67,
  rageSpeed: 101,
  shieldAt: 0.7,
  rageAt: 0.35,
  slash: { range: 125, arc: 125, dmg: 4 },
  slam: { radius: 120, dmg: 3 },
  wave: { range: 300, speed: 360, width: 25, arc: Math.PI * 0.57, dmg: 3 },
  rocks: { radius: 55, dmg: 3 },
  crack: { radius: 51, activeMs: 2200, dmg: 2 },
} as const;

/**
 * Пещерные противники шахты (до победы над медведем): крыса - быстрая, кусает вплотную; летучая мышь - порхает и пикирует.
 * Урон в половинках сердец (у игрока 10). Наград нет. Появляются только когда в шахте есть игрок, возвращаются через respawnMs до победы над боссом.
 */
export const CAVE_MOB = {
  hpSolo: 0.7,
  respawnMs: 45_000,
  /** Вид 0 - крыса, 1 - летучая мышь. */
  rat: { hp: 4, speed: 118, aggro: 250, leash: 420, biteRange: 30, biteMs: 1000, dmg: 1, radius: 14 },
  bat: { hp: 3, speed: 150, aggro: 320, leash: 520, biteRange: 26, biteMs: 1500, dmg: 1, radius: 12, swoopMs: 1100 },
  /** Места: участок, вид, координаты. */
  spawns: [
    { section: 0, kind: 0, x: 4420, y: 470 },
    { section: 0, kind: 0, x: 4520, y: 380 },
    { section: 1, kind: 0, x: 4830, y: 450 },
    { section: 1, kind: 0, x: 4910, y: 620 },
    { section: 1, kind: 1, x: 5010, y: 450 },
    { section: 1, kind: 0, x: 5200, y: 450 },
    { section: 2, kind: 1, x: 5500, y: 400 },
    { section: 2, kind: 1, x: 5650, y: 600 },
    { section: 2, kind: 1, x: 5460, y: 610 },
    { section: 2, kind: 0, x: 5600, y: 330 },
  ] as readonly { section: number; kind: number; x: number; y: number }[],
} as const;

/**
 * Мини-босс главы 27: пещерный медведь (зверь 2). Другие повадки, чем у лесного: тяжёлые удары лапой, рывки, обвал потолка
 * (красные круги на земле за ~1 с), вторая фаза - ярость (<50%): быстрее, обвалов больше, паузы короче. Здоровье не лечится в бою.
 */
export const CAVE_BEAR = {
  hp: 180,
  hpSolo: 0.7,
  speed: 60,
  enrageSpeedMul: 1.3,
  radius: 36,
  home: { x: 6200, y: 540 },
  /** Просыпается, когда игрок ближе к логову; бой идёт, пока живой игрок в каверне (границы - bounds). */
  wake: 300,
  bounds: { x0: 5780, y0: 290, x1: 6420, y1: 770 },
  enrageFrac: 0.5,
  roarMs: 1200,
  firstMs: 2000,
  swipe: { range: 96, arc: 1.8, windupMs: 700, dmg: 3, everyMs: [0, 2600, 2000] as readonly number[] },
  charge: { windupMs: 1000, dist: 340, ms: 420, width: 54, dmg: 3, everyMs: [0, 9500, 7000] as readonly number[], minDist: 150 },
  /** Обвал: круги под игроками и случайные рядом, упреждение, урон по площади, число кругов по фазам (в соло не больше soloMax). */
  rocks: { radius: 62, windupMs: 1100, dmg: 2, count: [0, 3, 5] as readonly number[], soloMax: 3, everyMs: [0, 11000, 7500] as readonly number[] },
  resetHealPerSec: 0.1,
} as const;

// ------------------------------------------------------------------------------------------------ глава 28: королевство курочек

/**
 * Королевство курочек (территория 11). Жители-курочки на сервере не симулируются: клиент считает их позиции сам (kingdomHens.ts).
 * Сервер знает только: короля (передача запасов и диалоги), три повреждённые постройки (ремонт), оборону и торговое соглашение.
 * Зеркало: HEN в kingdomMap.ts.
 */
export const HEN = {
  territory: 11,
  chapter: 28,
  /** Король курочек стоит у трона перед замком: подойти ближе `r` (+ запас `reach`) - встреча, панель помощи, начало обороны. */
  king: { x: 4040, y: 1592, r: 140 },
  reach: 30,
  /** Центр поселения: сюда идут волки обороны, пока не заметили игроков. Точка оживания игроков, погибших на острове. */
  center: { x: 3820, y: 1690 },
  safe: { x: 3990, y: 1640 },
  /** Сколько нужно доставить (в одиночной игре меньше: `scaled`). Порядок = `HEN_RES`. */
  need: { w: 200, s: 150, f: 150, i: 30 } as Record<HenRes, number>,
  /**
   * Повреждённые постройки: рушится крыша курятника, ворота рынка и колодец. Ремонт - действие игрока рядом (кнопка «Починить»):
   * сервер держит работу `ms` и в конце списывает материалы со склада (в одиночной игре дешевле). Отошёл или погиб - работа сорвана, ничего не списано.
   */
  repairs: [
    { id: 0, x: 3950, y: 1872, r: 100 },
    { id: 1, x: 3590, y: 1680, r: 100 },
    { id: 2, x: 3870, y: 1752, r: 100 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  repair: { ms: 3000, cost: { w: 10, s: 5 } as Record<string, number> },
  /** Оборона: волны волков, число по волнам (в одиночной игре меньше: `SOLO.wolfMaxMul`), пауза перед первой волной и между ними. Курочки не гибнут. */
  defense: {
    waves: [3, 4, 5] as readonly number[],
    prepMs: 6000,
    gapMs: 8000,
    kinds: [
      ['normal', 'fast', 'normal'],
      ['normal', 'fast', 'armored', 'normal'],
      ['fast', 'armored', 'normal', 'armored', 'fast'],
    ] as readonly (readonly WolfKind[])[],
  },
  /** Откуда приходят волки обороны (внутри берега: N, ЮВ, Ю). */
  spawns: [
    { x: 3860, y: 1370 },
    { x: 4130, y: 1930 },
    { x: 3740, y: 1990 },
  ] as readonly { x: number; y: number }[],
} as const;
/** Порядок ресурсов помощи (индексы в строке состояния). */
export const HEN_RES: readonly HenRes[] = ['w', 's', 'f', 'i'];
/** Предел одной передачи (защита от мусора; реально ограничено остатком потребности). */
export const HEN_GIVE_MAX = 500;

// ------------------------------------------------------------------------------------------------ глава 29: древний остров

/**
 * Древний остров (территория 12): руины исчезнувшей цивилизации и большой закрытый храм. Всё состояние - в `PersistedRoom.anc`.
 * Три таблички (общие сюжетные предметы королевства, маска `t`; в рюкзак и склад не попадают): 1) завал из камней (киркой), 2) древний механизм
 * (три найденные шестерни), 3) каменные стражи площади. Загадки: каменные диски (порядок символов на фреске), нажимные плиты (порядок на колонне),
 * механизм. Порядок и символы - константы, одинаковые для всех королевств (никакой случайности). Зеркало: ANCIENT в kingdomMap.ts.
 *
 * Для главы 30 (подземный храм): ворота открыты (`anc.f & 2`, `templeOpen`), точка входа - `TEMPLE_ENTRANCE`; интерьер добавляется записью в `INTERIORS`.
 */
export const ANCIENT = {
  territory: 12,
  chapter: 29,
  reach: 30,
  /** Оживание погибших на острове: у берега, вне радиуса пробуждения стражей. */
  safe: { x: 4500, y: 1700 },
  /** Расчистка завала требует кирку не ниже этого уровня и держится `clearMs` на валун. */
  pickLevel: 1,
  clearMs: 2200,
  /** Валуны завала над первой табличкой. */
  rubble: [
    { id: 0, x: 4495, y: 1425, r: 44 },
    { id: 1, x: 4535, y: 1415, r: 44 },
    { id: 2, x: 4578, y: 1428, r: 44 },
    { id: 3, x: 4508, y: 1462, r: 44 },
    { id: 4, x: 4552, y: 1455, r: 44 },
    { id: 5, x: 4592, y: 1470, r: 44 },
    { id: 6, x: 4540, y: 1492, r: 44 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  /** Где лежат таблички: за завалом, в нише механизма, на постаменте площади. */
  tablets: [
    { id: 0, x: 4540, y: 1380 },
    { id: 1, x: 4745, y: 1968 },
    { id: 2, x: 4680, y: 1730 },
  ] as readonly { id: number; x: number; y: number }[],
  /** Потерянные шестерни (видны на земле, подсказки - точки 1 и 6). */
  gears: [
    { id: 0, x: 4560, y: 1860, r: 46 },
    { id: 1, x: 4940, y: 1930, r: 46 },
    { id: 2, x: 5120, y: 1890, r: 46 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  /** Древний механизм: вставка найденных шестерён; восстановлен - открывается ниша с табличкой. */
  machine: { x: 4690, y: 1900, r: 90 },
  /** Каменные диски: символов `symbols`, стартовое положение, верное положение (на фреске точки 4), расстановка. */
  discs: {
    symbols: 6,
    start: [0, 0, 0, 0] as readonly number[],
    solution: [3, 1, 4, 2] as readonly number[],
    at: [{ x: 5000, y: 1680 }, { x: 5045, y: 1680 }, { x: 5090, y: 1680 }, { x: 5135, y: 1680 }] as readonly { x: number; y: number }[],
    r: 34,
  },
  /** Нажимные плиты: символ плиты = её номер; верный порядок наступания (подсказка на колонне порядка, точка 3). */
  plates: {
    order: [2, 0, 4, 1, 3] as readonly number[],
    at: [{ x: 4690, y: 1545 }, { x: 4755, y: 1515 }, { x: 4830, y: 1505 }, { x: 4905, y: 1515 }, { x: 4970, y: 1545 }] as readonly { x: number; y: number }[],
    r: 30,
  },
  /** Алтарь: здесь соединяют таблички и расшифровывают послание. */
  altar: { x: 5075, y: 1780, r: 80 },
  /** Площадь стражей: пробуждаются, когда игрок ближе `awake`; волна из `kinds` (3 - сторож, 2 - голем), стоят кольцом радиуса `ring`. */
  plaza: { x: 4680, y: 1730, awake: 150, ring: 110 },
  guards: {
    hpSolo: 0.7,
    kinds: [3, 2, 3, 3, 2, 3] as readonly number[],
    /** Сторож: быстрый каменный пёс, кусает вплотную. Голем: медленный, замах и тяжёлый удар по площади перед собой. */
    sentinel: { hp: 6, speed: 138, aggro: 330, leash: 560, hitRange: 28, hitMs: 1100, dmg: 1, radius: 13 },
    golem: { hp: 14, speed: 62, aggro: 330, leash: 560, hitRange: 46, hitMs: 1700, windupMs: 650, dmg: 2, radius: 22 },
  },
  /** Точки исследования (надписи, фреска, колонна): осмотр читает подсказку; все осмотрены - цель `ruins`. */
  points: [
    { id: 0, x: 4500, y: 1640, r: 60 },
    { id: 1, x: 4600, y: 1800, r: 60 },
    { id: 2, x: 4612, y: 1482, r: 60 },
    { id: 3, x: 4830, y: 1590, r: 60 },
    { id: 4, x: 5080, y: 1610, r: 70 },
    { id: 5, x: 4620, y: 1690, r: 60 },
    { id: 6, x: 4950, y: 1860, r: 60 },
    { id: 7, x: 4880, y: 1475, r: 60 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
} as const;
/** Где стоит страж номер `i` волны (по кольцу площади; в одиночной игре берутся первые). */
export function guardSpot(i: number): { x: number; y: number } {
  const P = ANCIENT.plaza;
  const a = 0.5 + (i * Math.PI * 2) / ANCIENT.guards.kinds.length;
  return { x: Math.round(P.x + Math.cos(a) * P.ring), y: Math.round(P.y + Math.sin(a) * P.ring) };
}
/** Сколько стражей в волне: в одиночной игре меньше (`SOLO.wolfMaxMul`). */
export function guardCount(solo: boolean): number {
  const n = ANCIENT.guards.kinds.length;
  return solo ? Math.max(1, Math.ceil(n * SOLO.wolfMaxMul)) : n;
}
/** Табличек всего и маска всех (завал, механизм, стражи). */
export const ANCIENT_TABLETS = 3;
export const ANCIENT_TABLETS_MASK = 7;
/** Вход в храм (перед воротами): ворота открывает действие `open` на этом круге; для главы 30 это точка входа в подземелье. */
/** Основание храма (для рисования и проверок геометрии): ворота - в южной (y1) стене, по центру. */
export const TEMPLE_BODY = { x0: 4720, y0: 1325, x1: 4940, y1: 1420, gateHalf: 38 } as const;
/** Верно ли положение дисков. */
export function discsSolved(d: readonly number[]): boolean {
  return ANCIENT.discs.solution.every((v, i) => d[i] === v);
}
/** Номер нажимной плиты под точкой (-1 - не на плите). */
export function plateAt(x: number, y: number): number {
  const P = ANCIENT.plates;
  for (let i = 0; i < P.at.length; i++) if (Math.hypot(x - P.at[i].x, y - P.at[i].y) <= P.r) return i;
  return -1;
}
/** Маска всех шестерён и валунов. */
export const ANCIENT_GEARS_MASK = (1 << ANCIENT.gears.length) - 1;
export const ANCIENT_RUBBLE_MASK = (1 << ANCIENT.rubble.length) - 1;
export const ANCIENT_POINTS_MASK = (1 << ANCIENT.points.length) - 1;
