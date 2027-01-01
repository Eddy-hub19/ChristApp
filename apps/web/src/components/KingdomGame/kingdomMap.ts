/**
 * Дзеркало серверних `kingdom.config.ts` + `kingdom.map.ts` (apps/backend/src/kingdom). Карта детермінована за seed: сервер шле лише
 * seed і зміни. Змінюєте формули - міняйте обидва файли, золотий хеш у тестах (тут і на сервері) і `MAP_VERSION`.
 */
export const MAP_VERSION = 1;
export const WORLD = 1600;
export const SPAWN = { x: 800, y: 820 } as const;
export const PLAYER_SPEED = 144;
export const PLAYER_RADIUS = 18;
/** Отступ от края острова (зеркало player.border на сервере): дальше стоит забор. */
export const PLAYER_BORDER = 46;
export const SOLID_R = 64;
export const TREE_RES = 5;
export const ROCK_RES = 6;

export type ResCode = "w" | "s" | "f" | "i";
export type BuildingType = "house" | "storage" | "sawmill" | "farm" | "bakery" | "forge" | "tower" | "castle" | "market" | "barracks" | "well" | "dock" | "garden" | "armory" | "apothecary" | "smelter" | "townhall" | "bigpier" | "shipyard" | "shipstore" | "helperhouse";
/** Всего глав в кампании 1.2 (остальные появляются этапами); пока глав меньше, после последней идёт «продолжение следует». */
export const CAMPAIGN_TOTAL = 30;
export const isFinale = (): boolean => CHAPTERS.length >= CAMPAIGN_TOTAL;

export interface SiteDef {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  cost: Partial<Record<ResCode, number>>;
  /** Предметы склада сверх `cost` (код -> сколько), напр. шерсть: платятся вместе (зеркало SiteDef.extra). */
  extra?: Record<string, number>;
  chapter: number;
  territory: number;
}

/** Зеркало SITES сервера: id и порядок неизменны (сохранённые королевства). */
/** Прежнее место дома №11 (зеркало MOVED_SITE_SPOTS): узлы там расчищены. */
export const MOVED_SITE_SPOTS: readonly { x: number; y: number }[] = [{ x: 1090, y: 1000 }, { x: 1390, y: 1290 }];

export const SITES: readonly SiteDef[] = [
  { id: 0, type: "house", x: 690, y: 760, cost: { w: 8 }, chapter: 1, territory: 0 },
  { id: 1, type: "storage", x: 900, y: 880, cost: { w: 6, s: 4 }, chapter: 2, territory: 0 },
  { id: 2, type: "sawmill", x: 2000, y: 540, cost: { w: 10, s: 6 }, chapter: 2, territory: 1 },
  { id: 3, type: "house", x: 560, y: 880, cost: { w: 12, s: 4 }, chapter: 2, territory: 0 },
  { id: 4, type: "farm", x: 700, y: 2040, cost: { w: 14, s: 4 }, chapter: 3, territory: 2 },
  { id: 5, type: "bakery", x: 920, y: 2040, cost: { w: 10, s: 8, f: 4 }, chapter: 3, territory: 2 },
  { id: 6, type: "forge", x: 2000, y: 1280, cost: { w: 8, s: 16 }, chapter: 4, territory: 3 },
  { id: 7, type: "tower", x: 1040, y: 690, cost: { s: 10, w: 6, i: 4 }, chapter: 5, territory: 0 },
  { id: 8, type: "tower", x: 620, y: 1070, cost: { s: 10, w: 6, i: 4 }, chapter: 5, territory: 0 },
  { id: 9, type: "castle", x: 800, y: 520, cost: { w: 20, s: 24, i: 10, f: 8 }, chapter: 6, territory: 0 },
  { id: 10, type: "house", x: 480, y: 700, cost: { w: 14, s: 6 }, chapter: 8, territory: 0 },
  { id: 11, type: "house", x: 400, y: 860, cost: { w: 16, s: 8 }, chapter: 8, territory: 0 },
  { id: 12, type: "market", x: 1180, y: 800, cost: { w: 18, s: 12, i: 4 }, chapter: 9, territory: 0 },
  { id: 13, type: "barracks", x: 1060, y: 470, cost: { w: 24, s: 20, i: 8 }, chapter: 12, territory: 0 },
  { id: 14, type: "well", x: 840, y: 680, cost: { w: 6, s: 6 }, chapter: 2, territory: 0 },
  { id: 15, type: "dock", x: 1330, y: 1520, cost: { w: 20, s: 8 }, chapter: 17, territory: 0 },
  { id: 16, type: "garden", x: 1535, y: 1210, cost: { w: 18, s: 6 }, chapter: 22, territory: 0 },
  { id: 17, type: "armory", x: 1860, y: 1350, cost: { w: 20, s: 10, i: 5 }, chapter: 24, territory: 3 },
  { id: 18, type: "apothecary", x: 1040, y: 1400, cost: { w: 120, s: 80, i: 20 }, chapter: 26, territory: 0 },
  { id: 19, type: "townhall", x: 860, y: 1170, cost: { w: 500, s: 350, i: 150 }, extra: { l: 50 }, chapter: 26, territory: 0 },
  { id: 20, type: "smelter", x: 1330, y: 1050, cost: { w: 180, s: 250, i: 80 }, chapter: 27, territory: 0 },
  { id: 21, type: "bigpier", x: -230, y: 2420, cost: { w: 100, s: 60 }, chapter: 33, territory: 13 },
  { id: 22, type: "shipyard", x: -610, y: 2250, cost: { w: 160, s: 100, i: 30 }, chapter: 33, territory: 13 },
  { id: 23, type: "shipstore", x: -120, y: 2200, cost: { w: 60, s: 40 }, chapter: 33, territory: 13 },
  { id: 24, type: "helperhouse", x: 600, y: 1270, cost: { w: 40, s: 30 }, chapter: 25, territory: 0 },
];
export const BIGPIER_SITE = 21;
export const SHIPYARD_SITE = 22;
export const SHIPSTORE_SITE = 23;
/** Оружейная (зеркало сервера): общий склад луков, щитов и стрел. */
export const ARMORY_SITE = 17;
export const ARMORY = { maxBows: 12, maxShields: 12, maxArrows: 200 } as const;
export const APOTHECARY_SITE = 18;
export const TOWNHALL_SITE = 19;
export const SMELTER_SITE = 20;
export const TOWNHALL_CLEAR = 170;
/** Где стоит путешественник (только вид): перед большими дверями ратуши, за её твёрдым радиусом. */
export const TRAVELER = { x: 835, y: 1300 } as const;
export const WELL_SITE = 14;
export const DOCK_SITE = 15;
export const GARDEN_SITE = 16;

export const MAX_LEVEL = 3;
/** Склад улучшается до 5 уровня, остальные здания до MAX_LEVEL (зеркало сервера). */
export const STORAGE_MAX_LEVEL = 7;
/** Пакет «после 30-й главы» (зеркало сервера). */
export const ADVANCED_CHAPTER = 31;
export const STORAGE_BASE_MAX_LEVEL = 5;
/** Огород улучшается до 4 уровня: каждый уровень добавляет грядки (зеркало сервера). */
export const GARDEN_MAX_LEVEL = 4;
export const maxLevelOf = (type: string): number => (type === "garden" ? GARDEN_MAX_LEVEL : type === "storage" ? STORAGE_MAX_LEVEL : type === "armory" || type === "apothecary" || type === "townhall" || type === "smelter" || type === "bigpier" || type === "shipyard" || type === "shipstore" || type === "helperhouse" ? 1 : MAX_LEVEL);
/** Максимум уровня здания с учётом главы королевства. */
export const siteMaxLevel = (type: string, chapter: number): number => (type === "storage" && chapter < ADVANCED_CHAPTER ? STORAGE_BASE_MAX_LEVEL : maxLevelOf(type));
export const STOCK_CAP = 8;
export const MAX_VILLAGERS = 10;
export const TOWER = { range: 280, everyMs: 1400 } as const;
export const BOSS = { hp: 24, radius: 36 } as const;
/** Глава, на которой появляется вожак (после замка). */
export const BOSS_CHAPTER = 6;
export const WOLF_HP = 4;
export const STORAGE_BONUS = 4;

/** Любой ресурс, который можно носить и хранить на складе (первые четыре добываются с главы 1, остальные открываются главами). */
export type StoreCode = ResCode | "a" | "p" | "b" | "h" | "r" | "c" | "q" | "k" | "o" | "g" | "u" | "e" | "v" | "t" | "d" | "l" | "n" | "j" | "m" | "x" | "z" | "H" | "Y" | "D" | "K" | "G" | "B" | "M" | "P" | "F" | "R" | "S" | "W";
/** Зеркало STORE_RES сервера: порядок и главы открытия. */
export const STORE_RES: readonly { code: StoreCode; chapter: number }[] = [
  { code: "w", chapter: 1 },
  { code: "s", chapter: 1 },
  { code: "f", chapter: 3 },
  { code: "i", chapter: 4 },
  { code: "a", chapter: 7 },
  { code: "p", chapter: 7 },
  { code: "b", chapter: 3 },
  { code: "h", chapter: 7 },
  { code: "r", chapter: 3 },
  { code: "c", chapter: 17 },
  { code: "q", chapter: 2 },
  { code: "k", chapter: 17 },
  { code: "o", chapter: 17 },
  { code: "g", chapter: 17 },
  { code: "u", chapter: 19 },
  { code: "e", chapter: 22 },
  { code: "v", chapter: 22 },
  { code: "t", chapter: 22 },
  { code: "d", chapter: 22 },
  { code: "l", chapter: 22 },
  { code: "n", chapter: 4 },
  { code: "j", chapter: 2 },
  { code: "m", chapter: 2 },
  { code: "x", chapter: 2 },
  { code: "z", chapter: 2 },
  { code: "H", chapter: 26 },
  { code: "Y", chapter: 26 },
  { code: "D", chapter: 26 },
  { code: "K", chapter: 26 },
  { code: "G", chapter: 27 },
  { code: "B", chapter: 27 },
  { code: "M", chapter: 1 },
  { code: "P", chapter: 34 },
  { code: "F", chapter: 34 },
  { code: "R", chapter: 34 },
  { code: "S", chapter: 34 },
  { code: "W", chapter: 1 },
];
export const WATER_CODE = "q";
/** Значок того, что лежит в запасе производства над крышей (кузница даёт камень и железо: показываем железо). */
export const PRODUCT_ICON: Partial<Record<BuildingType, StoreCode>> = { sawmill: "w", farm: "f", bakery: "r", forge: "i", dock: "k", garden: "l", storage: "a" };
export const storeResOf = (chapter: number) => STORE_RES.filter((r) => r.chapter <= chapter);
/** Суммарная вместимость общего склада по уровню склада (1..5). */
export const STORAGE_CAP: readonly number[] = [250, 500, 1000, 2000, 4000, 6000, 8000];
/** Категории склада (зеркало сервера): код -> категория; новые коды без записи идут в «редкие». */
export type StoreCategory = "build" | "food" | "plants" | "animal" | "rare" | "medicine" | "metal";
export const STORE_CATEGORIES: readonly StoreCategory[] = ["build", "food", "plants", "animal", "rare", "medicine", "metal"];
export const STORE_CATEGORY: Record<string, StoreCategory> = { w: "build", s: "build", i: "build", f: "food", a: "food", p: "food", b: "food", h: "plants", r: "food", c: "rare", q: "food", k: "food", o: "food", g: "rare", u: "food", e: "plants", v: "food", t: "food", d: "food", l: "animal", n: "build", j: "food", m: "food", x: "food", z: "build", H: "plants", Y: "medicine", D: "medicine", K: "medicine", G: "metal", B: "metal", M: "rare", W: "animal" };
export const categoryOf = (code: string): StoreCategory => STORE_CATEGORY[code] ?? "rare";
/** Радиус «твёрдости» построенного здания (зеркало SOLID_RADIUS сервера). */
export const SOLID_RADIUS: Record<string, number> = { helperhouse: 56, house: 64, storage: 72, sawmill: 70, farm: 70, bakery: 64, forge: 64, tower: 40, castle: 96, market: 70, barracks: 72, well: 40, dock: 30, garden: 40, armory: 66, apothecary: 66, townhall: 100, smelter: 72, bigpier: 56, shipyard: 96, shipstore: 78 };
export const DELIVER_RANGE = 72;
/** Зеркало reach() сервера: радиус, в котором овечка достаёт до здания. */
export const reachOf = (def: SiteDef) => Math.max(DELIVER_RANGE, (SOLID_RADIUS[def.type] ?? 64) + 12);
/** Дополнительный запас для действий со зданием (сервер проверяет reach + 20). */
export const USE_SLACK = 20;
/** Кнопка здания появляется на reach + USE_ENTER и пропадает за reach + USE_EXIT (гистерезис); оба меньше серверного запаса USE_SLACK. */
export const USE_ENTER = 4;
export const USE_EXIT = 14;
export const SITE_STORAGE = 1;
export const SITE_FORGE = 6;
/** Дальность башни по уровню. */
export const towerRange = (level: number) => TOWER.range + 30 * (Math.max(1, level) - 1);
/** Перезарядка «отдыха» в доме (мс). */
export const REST_COOLDOWN_MS = 20000;

export type ToolKey = "sword" | "axe" | "pick" | "bag";
/** Порядок = индекс инструмента в сообщениях сервера. */
export const TOOL_KEYS: readonly ToolKey[] = ["sword", "axe", "pick", "bag"];
/** Зеркало TOOLS сервера: цены уровней 1..3 (у сумки - ещё 4-5 после 30-й главы). */
export const TOOL_COST: Record<ToolKey, Partial<Record<StoreCode, number>>[]> = {
  sword: [{ s: 6, i: 2 }, { s: 10, i: 5 }, { s: 16, i: 10 }],
  axe: [{ w: 8, s: 2 }, { w: 14, s: 4, i: 2 }, { w: 20, s: 8, i: 5 }],
  pick: [{ w: 6, s: 6 }, { w: 10, s: 10, i: 3 }, { w: 16, s: 14, i: 6 }],
  bag: [{ w: 10 }, { w: 16, s: 6, f: 4 }, { w: 24, s: 10, i: 4, f: 8 }, { w: 60, s: 24, i: 14, f: 20 }, { w: 100, s: 40, i: 28, f: 36 }],
};
export const TOOL_MAX_LEVEL = 3;
export const BAG_MAX_LEVEL = 5;
export const BAG_BONUS: readonly number[] = [0, 4, 8, 12, 18, 24];
export const toolMaxLevel = (tool: ToolKey, chapter: number): number => (tool === "bag" && chapter >= ADVANCED_CHAPTER ? BAG_MAX_LEVEL : TOOL_MAX_LEVEL);
/** Доспех из волчьей шерсти (зеркало ARMOR сервера). */
export const ARMOR = { cost: { W: 8, i: 6 } as Record<string, number> } as const;
/** Шейный колокольчик (зеркало NECKBELL сервера). */
export const NECKBELL = { cost: { w: 5, i: 3, l: 2 } as Record<string, number>, activeMs: 30_000, cooldownMs: 45_000 } as const;
/** Цена перехода инструмента на следующий уровень (`level` = текущий 0..2). */
export function toolCost(tool: ToolKey, level: number, solo: boolean): [StoreCode, number][] {
  const c = TOOL_COST[tool][level];
  if (!c) return [];
  return (Object.entries(c) as [StoreCode, number][]).map(([t, n]) => [t, scaled(n, solo)]);
}

export type KingdomMode = "solo" | "coop";

/** Зеркало SOLO сервера: в одиночной игре дешевле стройка и цели, меньше волков. */
export const SOLO_MUL = 0.6;
export const scaled = (n: number, solo: boolean) => (solo ? Math.max(1, Math.ceil(n * SOLO_MUL)) : n);

/** Стоимость постройки с учётом режима. */
export function siteCost(def: SiteDef, solo: boolean): [ResCode, number][] {
  return (Object.entries(def.cost) as [ResCode, number][]).map(([t, n]) => [t, scaled(n, solo)]);
}

/** Цена здания со склада в кодах предметов (ресурсы + шерсть) с учётом режима (зеркало siteCostCodes сервера). */
export function siteCostCodes(def: SiteDef, solo: boolean): [string, number][] {
  return [...Object.entries(def.cost), ...Object.entries(def.extra ?? {})].map(([c, n]) => [c, scaled(n as number, solo)] as [string, number]);
}
/** Здания, которые строятся разовой оплатой со склада (кнопка у площадки), а не доставкой в рюкзаке. */
export const STORE_BUILT: readonly BuildingType[] = ["townhall", "smelter", "bigpier", "shipyard", "shipstore"];

/** Цена уровней склада 4 и 5 (зеркало сервера). */
const STORAGE_TOP_COST: Record<number, [ResCode, number][]> = {
  4: [["w", 30], ["s", 22], ["i", 8]],
  5: [["w", 60], ["s", 44], ["i", 20]],
  6: [["w", 120], ["s", 90], ["i", 45]],
  7: [["w", 200], ["s", 150], ["i", 80]],
};

/** Цена уровней огорода 2-4 (зеркало сервера). */
const GARDEN_UPGRADE_COST: Record<number, [ResCode, number][]> = {
  2: [["w", 30], ["s", 15]],
  3: [["w", 60], ["s", 30]],
  4: [["w", 100], ["s", 50], ["i", 15]],
};

/** Цена перехода на уровень `level` (2..max) с учётом режима. */
export function upgradeCost(def: SiteDef, level: number, solo = false): [ResCode, number][] {
  if (def.type === "garden") return (GARDEN_UPGRADE_COST[level] ?? []).map(([t, n]) => [t, scaled(n, solo)]);
  if (def.type === "storage" && STORAGE_TOP_COST[level]) return STORAGE_TOP_COST[level].map(([t, n]) => [t, scaled(n, solo)]);
  return (Object.entries(def.cost) as [ResCode, number][]).map(([t, n]) => [t, scaled(Math.ceil(n * 0.6 * level), solo)]);
}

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
  chapter: number;
  rect: Rect;
  bridge?: { rect: Rect; axis: "x" | "y"; from: number };
  /** Отступ области ходьбы от края (по умолчанию PLAYER_BORDER): у бухты берег естественный и уходит вглубь. */
  inset?: number;
}

/** Зеркало TERRITORIES сервера. */
export const TERRITORIES: readonly TerritoryDef[] = [
  { id: 0, chapter: 1, rect: { x0: 0, y0: 0, x1: 1600, y1: 1600 } },
  { id: 1, chapter: 2, rect: { x0: 1760, y0: 220, x1: 2360, y1: 820 }, bridge: { rect: { x0: 1600, y0: 480, x1: 1760, y1: 600 }, axis: "x", from: 0 } },
  { id: 2, chapter: 3, rect: { x0: 500, y0: 1760, x1: 1100, y1: 2360 }, bridge: { rect: { x0: 700, y0: 1600, x1: 820, y1: 1760 }, axis: "y", from: 0 } },
  { id: 3, chapter: 4, rect: { x0: 1760, y0: 980, x1: 2360, y1: 1580 }, bridge: { rect: { x0: 1940, y0: 820, x1: 2060, y1: 980 }, axis: "y", from: 1 } },
  { id: 4, chapter: 7, rect: { x0: 1760, y0: 1740, x1: 2360, y1: 2340 }, bridge: { rect: { x0: 1940, y0: 1580, x1: 2060, y1: 1740 }, axis: "y", from: 3 } },
  { id: 5, chapter: 13, rect: { x0: 2520, y0: 220, x1: 3120, y1: 820 }, bridge: { rect: { x0: 2360, y0: 480, x1: 2520, y1: 600 }, axis: "x", from: 1 } },
  { id: 6, chapter: 15, rect: { x0: 2520, y0: 980, x1: 3120, y1: 1580 }, bridge: { rect: { x0: 2360, y0: 1180, x1: 2520, y1: 1300 }, axis: "x", from: 3 } },
  { id: 7, chapter: 18, rect: { x0: 1250, y0: 2700, x1: 1850, y1: 3300 } },
  { id: 8, chapter: 23, rect: { x0: 1250, y0: 3460, x1: 1850, y1: 4060 }, bridge: { rect: { x0: 1440, y0: 3300, x1: 1560, y1: 3460 }, axis: "y", from: 7 } },
  { id: 9, chapter: 24, rect: { x0: 1250, y0: 4220, x1: 1850, y1: 4820 }, bridge: { rect: { x0: 1440, y0: 4060, x1: 1560, y1: 4220 }, axis: "y", from: 8 } },
  { id: 10, chapter: 27, rect: { x0: 2520, y0: 1740, x1: 3120, y1: 2340 } },
  { id: 11, chapter: 28, rect: { x0: 3440, y0: 1300, x1: 4200, y1: 2060 } },
  { id: 12, chapter: 29, rect: { x0: 4440, y0: 1300, x1: 5200, y1: 2060 } },
  { id: 13, chapter: 33, rect: { x0: -760, y0: 1780, x1: 360, y1: 2560 }, bridge: { rect: { x0: 100, y0: 1600, x1: 220, y1: 1780 }, axis: "y", from: 0 }, inset: 100 },
];

export type StatGoal = "zones" | "freed" | "wait" | "loaded" | "arr" | "homed" | "plant" | "watered" | "harvest" | "wool" | "crops" | "gold" | "ingot";
export type HaveRes = "w" | "s" | "i" | "l" | "food";
export type GatherRes = "w" | "s" | "f" | "i" | "a" | "p" | "b";
export type GoalDef =
  | { kind: "build"; site: number }
  | { kind: "gather"; res: GatherRes; need: number }
  | { kind: "kills"; need: number }
  | { kind: "boss" }
  | { kind: "stat"; key: StatGoal; need: number }
  | { kind: "deposit"; need: number }
  | { kind: "level"; site: number; level: number }
  | { kind: "pop"; need: number }
  | { kind: "grown"; need: number }
  | { kind: "trade"; need: number }
  | { kind: "stock"; need: number }
  | { kind: "tool"; tool: number; level: number }
  | { kind: "protect"; need: number }
  | { kind: "curefree"; need: number }
  | { kind: "siege"; need: number }
  | { kind: "guards"; need: number }
  | { kind: "alpha" }
  | { kind: "clue"; id: number }
  | { kind: "rod" }
  | { kind: "catch"; need: number }
  | { kind: "provisions"; need: number }
  | { kind: "boat" }
  | { kind: "board" }
  | { kind: "beast"; id: number }
  | { kind: "fort"; bit: number }
  | { kind: "have"; res: HaveRes; need: number }
  | { kind: "upgrades"; need: number }
  | { kind: "depot"; code: string; need: number }
  | { kind: "job"; job: number; need: number }
  | { kind: "explore"; zone: number }
  | { kind: "meet" }
  | { kind: "deliver"; res: HenRes; need: number }
  | { kind: "repair"; need: number }
  | { kind: "defend" }
  | { kind: "pact" }
  | { kind: "ruins" }
  | { kind: "tablets"; need: number }
  | { kind: "riddles" }
  | { kind: "decipher" }
  | { kind: "temple" }
  | { kind: "templeStage"; section: number }
  | { kind: "crown" }
  /** Блок 2 (глава 10): сюжетная веха, этап корабля, изготовлено на верфи, содержимое трюма (зеркало сервера). */
  | { kind: "ms"; id: number }
  | { kind: "zp"; zone: number; points: readonly number[] }
  | { kind: "ship"; stage: number }
  | { kind: "craft"; code: string; need: number }
  | { kind: "hold"; code: string; need: number };
/** Ресурсы помощи королевству курочек: дерево, камень, еда (любые съедобные коды), железо. */
export type HenRes = "w" | "s" | "f" | "i";

export interface ChapterDef {
  id: number;
  goals: readonly GoalDef[];
}

/** Зеркало CHAPTERS сервера (цели и награды). */
export const CHAPTERS: readonly ChapterDef[] = [
  { id: 1, goals: [{ kind: "build", site: 0 }] },
  { id: 2, goals: [{ kind: "build", site: 1 }, { kind: "build", site: 2 }, { kind: "build", site: 3 }] },
  { id: 3, goals: [{ kind: "build", site: 4 }, { kind: "build", site: 5 }, { kind: "gather", res: "f", need: 10 }] },
  { id: 4, goals: [{ kind: "build", site: 6 }, { kind: "gather", res: "i", need: 8 }] },
  { id: 5, goals: [{ kind: "build", site: 7 }, { kind: "build", site: 8 }, { kind: "kills", need: 6 }] },
  { id: 6, goals: [{ kind: "build", site: 9 }, { kind: "boss" }] },
  {
    id: 7,
    goals: [
      { kind: "gather", res: "a", need: 8 },
      { kind: "gather", res: "p", need: 6 },
      { kind: "gather", res: "b", need: 6 },
      { kind: "deposit", need: 12 },
      { kind: "level", site: 1, level: 2 },
    ],
  },
  {
    id: 8,
    goals: [{ kind: "build", site: 10 }, { kind: "build", site: 11 }, { kind: "build", site: 14 }, { kind: "pop", need: 12 }, { kind: "grown", need: 2 }, { kind: "level", site: 0, level: 2 }],
  },
  { id: 9, goals: [{ kind: "build", site: 12 }, { kind: "trade", need: 4 }, { kind: "stock", need: 40 }] },
  {
    id: 10,
    goals: [
      { kind: "level", site: 6, level: 2 },
      { kind: "tool", tool: 0, level: 2 },
      { kind: "tool", tool: 1, level: 1 },
      { kind: "tool", tool: 2, level: 1 },
      { kind: "tool", tool: 3, level: 2 },
    ],
  },
  { id: 11, goals: [{ kind: "protect", need: 3 }] },
  { id: 12, goals: [{ kind: "build", site: 13 }, { kind: "guards", need: 2 }, { kind: "level", site: 7, level: 2 }] },
  { id: 13, goals: [{ kind: "protect", need: 3 }] },
  { id: 14, goals: [{ kind: "siege", need: 3 }, { kind: "pop", need: 12 }] },
  { id: 15, goals: [{ kind: "curefree", need: 3 }, { kind: "alpha" }] },
  { id: 16, goals: [{ kind: "clue", id: 0 }, { kind: "clue", id: 1 }, { kind: "clue", id: 2 }, { kind: "clue", id: 3 }, { kind: "clue", id: 4 }, { kind: "gather", res: "w", need: 30 }, { kind: "gather", res: "s", need: 20 }, { kind: "gather", res: "f", need: 15 }] },
  { id: 17, goals: [{ kind: "clue", id: 5 }, { kind: "build", site: 15 }, { kind: "rod" }, { kind: "catch", need: 3 }, { kind: "provisions", need: 12 }] },
  { id: 18, goals: [{ kind: "boat" }, { kind: "board" }] },
  { id: 19, goals: [{ kind: "clue", id: 9 }, { kind: "clue", id: 10 }, { kind: "clue", id: 11 }, { kind: "clue", id: 12 }] },
  { id: 20, goals: [{ kind: "clue", id: 13 }, { kind: "clue", id: 14 }, { kind: "stat", key: "zones", need: 2 }, { kind: "stat", key: "freed", need: 2 }] },
  { id: 21, goals: [{ kind: "stat", key: "wait", need: 2 }, { kind: "stat", key: "loaded", need: 2 }, { kind: "stat", key: "arr", need: 1 }, { kind: "stat", key: "homed", need: 2 }] },
  { id: 22, goals: [{ kind: "build", site: 16 }, { kind: "stat", key: "plant", need: 3 }, { kind: "stat", key: "watered", need: 3 }, { kind: "stat", key: "harvest", need: 3 }, { kind: "stat", key: "wool", need: 2 }, { kind: "provisions", need: 20 }] },
  { id: 23, goals: [{ kind: "beast", id: 0 }] },
  { id: 24, goals: [{ kind: "fort", bit: 1 }, { kind: "fort", bit: 2 }, { kind: "fort", bit: 4 }, { kind: "fort", bit: 8 }] },
  { id: 25, goals: [{ kind: "beast", id: 1 }, { kind: "fort", bit: 16 }] },
  {
    id: 26,
    goals: [
      { kind: "have", res: "w", need: 300 },
      { kind: "have", res: "s", need: 350 },
      { kind: "have", res: "food", need: 250 },
      { kind: "have", res: "i", need: 150 },
      { kind: "have", res: "l", need: 50 },
      { kind: "catch", need: 30 },
      { kind: "stat", key: "crops", need: 60 },
      { kind: "upgrades", need: 3 },
      { kind: "build", site: 19 },
    ],
  },
  {
    id: 27,
    goals: [
      { kind: "explore", zone: 0 },
      { kind: "beast", id: 2 },
      { kind: "build", site: 20 },
      { kind: "stat", key: "gold", need: 150 },
      { kind: "stat", key: "ingot", need: 50 },
    ],
  },
  {
    id: 28,
    goals: [
      { kind: "clue", id: 21 },
      { kind: "meet" },
      { kind: "deliver", res: "w", need: 200 },
      { kind: "deliver", res: "s", need: 150 },
      { kind: "deliver", res: "f", need: 150 },
      { kind: "deliver", res: "i", need: 30 },
      { kind: "repair", need: 3 },
      { kind: "defend" },
      { kind: "pact" },
    ],
  },
  {
    id: 29,
    goals: [{ kind: "clue", id: 22 }, { kind: "ruins" }, { kind: "tablets", need: 3 }, { kind: "riddles" }, { kind: "decipher" }, { kind: "temple" }],
  },
  {
    id: 30,
    goals: [
      { kind: "templeStage", section: 1 },
      { kind: "templeStage", section: 2 },
      { kind: "templeStage", section: 3 },
      { kind: "templeStage", section: 4 },
      { kind: "templeStage", section: 5 },
      { kind: "beast", id: 3 },
      { kind: "crown" },
    ],
  },
];
/** Глава `CHAPTERS.length + 1` = кампания пройдена (свободная игра): считается от числа глав, этапы дописывают главы. */
export const CAMPAIGN_DONE = CHAPTERS.length + 1;

/** Территории, открытые в главе (для окна завершения главы: «что нового»). */
export const territoriesOfChapter = (chapter: number) => TERRITORIES.filter((t) => t.chapter === chapter && t.id > 0);
export const sitesOfChapter = (chapter: number) => SITES.filter((s) => s.chapter === chapter);

export type NodeKind = "tree" | "rock" | "bush" | "ore" | "apple" | "pear" | "berry";
export interface MapNode {
  kind: NodeKind;
  x: number;
  y: number;
  t: number;
  cleared?: boolean;
}
export interface GameMap {
  seed: number;
  nodes: MapNode[];
  /** Сколько узлов даёт сама генерация; дальше идут добавочные: их место назначает сервер. */
  base: number;
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Добавочные деревья и камни `[территория, вид, штук]`: баланс плотности. Индексы идут строго после старых узлов.
 * До назначения места узел выключен (`cleared`): место выбирает и присылает сервер. Новые строки - только в конец.
 */
export const EXTRA_NODES: readonly (readonly [number, NodeKind, number])[] = [
  [0, "rock", 14],
  [0, "tree", 6],
  [1, "rock", 4],
  [2, "rock", 3],
  [4, "rock", 3],
];

const MARGIN = 90;
const TREES = 44;
const ROCKS = 14;

/** Лесная тропа главы 23 (зеркало сервера): деревья на ней не растут. */
export const FOREST_TRAIL: readonly (readonly [number, number])[] = [[1500, 3480], [1500, 3560], [1430, 3700], [1570, 3820], [1540, 3900], [1540, 3990]];
function nearTrail(x: number, y: number, r: number): boolean {
  for (let i = 0; i + 1 < FOREST_TRAIL.length; i++) {
    const [ax, ay] = FOREST_TRAIL[i];
    const [bx, by] = FOREST_TRAIL[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < r) return true;
  }
  return false;
}

/** Нова територія: подалі від майданчиків, кінця мосту й інших вузлів. */
function farNew(x: number, y: number, nodes: MapNode[], terr: number): boolean {
  if (terr === FOREST.territory && (nearTrail(x, y, 64) || Math.hypot(x - FOREST.cave.x, y - FOREST.cave.y) < 170)) return false;
  // оружейная не участвует (зеркало сервера): иначе сдвинулись бы узлы уже созданных королевств
  for (const s of SITES) if (s.type !== "armory" && s.type !== "apothecary" && s.type !== "smelter" && s.territory === terr && Math.hypot(x - s.x, y - s.y) < 105) return false;
  // логово волков держим открытым: рядом нет деревьев и камней
  for (const L of LAIRS) if (L.territory === terr && Math.hypot(x - L.x, y - L.y) < 170) return false;
  const T = TERRITORIES[terr];
  if (T.bridge) {
    const b = T.bridge.rect;
    if (x > b.x0 - 100 && x < b.x1 + 100 && y > b.y0 - 100 && y < b.y1 + 100) return false;
  }
  for (const n of nodes) if (n.t === terr && Math.hypot(x - n.x, y - n.y) < 48) return false;
  return true;
}

function far(x: number, y: number, nodes: MapNode[], minNode: number): boolean {
  if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < 130) return false;
  // ТОЛЬКО два площадки из MVP: иначе изменится уже сгенерированная карта сохранённых королевств
  for (const s of SITES.slice(0, 2)) if (Math.hypot(x - s.x, y - s.y) < 120) return false;
  for (const w of WOLF_SPAWNS) if (Math.hypot(x - w.x, y - w.y) < 110) return false;
  for (const n of nodes) if (Math.hypot(x - n.x, y - n.y) < minNode) return false;
  return true;
}

export const LEGACY_NODE_COUNT = 58;

export function generateMap(seed: number): GameMap {
  const r = rng(seed ^ 0x9e3779b9);
  const nodes: MapNode[] = [];
  const place = (kind: NodeKind, count: number, centers: { x: number; y: number }[], spread: number, minGap: number) => {
    let guard = 0;
    while (count > 0 && guard++ < 4000) {
      const c = centers[Math.floor(r() * centers.length)];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread;
      const x = Math.round(c.x + Math.cos(a) * d);
      const y = Math.round(c.y + Math.sin(a) * d);
      if (x < MARGIN || y < MARGIN || x > WORLD - MARGIN || y > WORLD - MARGIN) continue;
      if (!far(x, y, nodes, minGap)) continue;
      nodes.push({ kind, x, y, t: 0 });
      count--;
    }
  };
  const centers = (n: number, minR: number, maxR: number) => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = minR + r() * (maxR - minR);
      out.push({ x: SPAWN.x + Math.cos(a) * d, y: SPAWN.y + Math.sin(a) * d });
    }
    return out;
  };
  place("tree", TREES, centers(6, 230, 560), 150, 46);
  place("rock", ROCKS, centers(3, 330, 600), 90, 52);
  for (const n of nodes) {
    for (const s of SITES.slice(2)) {
      if (s.territory === 0 && Math.hypot(n.x - s.x, n.y - s.y) < 110) n.cleared = true;
    }
    for (const s of MOVED_SITE_SPOTS) if (Math.hypot(n.x - s.x, n.y - s.y) < 110) n.cleared = true;
  }
  const NODE_PLAN: Record<number, [NodeKind, number][]> = {
    1: [["tree", 22]],
    2: [["bush", 14], ["tree", 6]],
    3: [["rock", 11], ["ore", 10]],
    4: [["apple", 8], ["pear", 7], ["berry", 9]],
    5: [["tree", 26], ["rock", 6], ["ore", 5]],
    6: [["rock", 10], ["ore", 8], ["tree", 6]],
    8: [["tree", 70], ["bush", 8], ["rock", 8], ["berry", 6]],
  };
  for (const terr of TERRITORIES.slice(1)) {
    const rr = rng(seed ^ (0x1000 + terr.id * 7919));
    for (const [kind, count] of NODE_PLAN[terr.id] ?? []) {
      let left = count;
      let guard = 0;
      while (left > 0 && guard++ < 4000) {
        const x = Math.round(terr.rect.x0 + 70 + rr() * (terr.rect.x1 - terr.rect.x0 - 140));
        const y = Math.round(terr.rect.y0 + 70 + rr() * (terr.rect.y1 - terr.rect.y0 - 140));
        if (!farNew(x, y, nodes, terr.id)) continue;
        nodes.push({ kind, x, y, t: terr.id });
        left--;
      }
    }
  }
  for (const s of SITES) {
    if (s.type !== "armory" && s.type !== "apothecary" && s.type !== "smelter") continue;
    for (const n of nodes) if (n.t === s.territory && Math.hypot(n.x - s.x, n.y - s.y) < 105) n.cleared = true;
  }
  if (SITES[GARDEN_SITE].territory === 0) {
    for (const n of nodes) {
      if (n.t === 0 && (GARDEN_BED_POS.some((b) => Math.hypot(n.x - b.x, n.y - b.y) < 48) || LEGACY_BED_POS.some((b) => Math.hypot(n.x - b.x, n.y - b.y) < 48))) n.cleared = true;
    }
  }
  for (const s of SITES) {
    if (s.type !== "townhall") continue;
    for (const n of nodes) if (n.t === s.territory && Math.hypot(n.x - s.x, n.y - s.y) < TOWNHALL_CLEAR) n.cleared = true;
  }
  for (const n of nodes) {
    if (n.t === SECRET.gate.territory && (Math.hypot(n.x - SECRET.gate.x, n.y - SECRET.gate.y) < SECRET.clear.gate || nearSecretPath(n.x, n.y))) n.cleared = true;
    for (const o of [SECRET.tree, SECRET.rock]) if (n.t === o.territory && Math.hypot(n.x - o.x, n.y - o.y) < SECRET.clear.object) n.cleared = true;
  }
  const base = nodes.length;
  for (const [t, kind, count] of EXTRA_NODES) {
    const R = TERRITORIES[t].rect;
    for (let i = 0; i < count; i++) nodes.push({ kind, x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2, t, cleared: true });
  }
  return { seed, nodes, base };
}

export function mapHash(m: GameMap, count = m.base): number {
  let h = 2166136261;
  for (const n of m.nodes.slice(0, count)) {
    for (const v of [n.kind === "tree" ? 1 : 2, n.x, n.y]) {
      h = Math.imul(h ^ (v & 0xffff), 16777619) >>> 0;
    }
  }
  return h >>> 0;
}

/** Корабельные материалы и рецепты верфи (зеркало kingdom.block2.ts сервера). */
export const SHIP_CODES = ["P", "F", "R", "S"] as const;
export type ShipCode = (typeof SHIP_CODES)[number];
export interface YardRecipe {
  id: number;
  code: ShipCode;
  inp: Record<string, number>;
  out: number;
  ms: number;
}
export const YARD_RECIPES: readonly YardRecipe[] = [
  { id: 0, code: "P", inp: { w: 2 }, out: 1, ms: 3000 },
  { id: 1, code: "F", inp: { i: 1 }, out: 4, ms: 4000 },
  { id: 2, code: "R", inp: { l: 2 }, out: 1, ms: 6000 },
  { id: 3, code: "S", inp: { l: 3 }, out: 1, ms: 8000 },
];
export const YARD = { queueMax: 40, readyMax: 60, depotCap: 260, maxBatch: 20, speedPerCrew: 0.4, haulPerCrew: 0.35 } as const;
export interface ShipStage {
  need: Partial<Record<ShipCode, number>>;
}
/** Этапы постройки корабля (зеркало SHIP_STAGES сервера). */
export const SHIP_STAGES: readonly ShipStage[] = [
  { need: { P: 10, F: 8 } },
  { need: { P: 14, F: 12, R: 1 } },
  { need: { P: 16, F: 12, R: 2 } },
  { need: { P: 24, F: 16 } },
  { need: { P: 10, F: 6 } },
  { need: { P: 6, F: 6, R: 4 } },
  { need: { S: 6, R: 5 } },
  { need: { P: 4, F: 4, R: 4 } },
  { need: { P: 2, F: 2 } },
];
/** Шлюпка большого корабля (зеркало DINGHY сервера): части, спуск и трап. */
export const DINGHY = {
  id: 900,
  stages: [{ P: 4 }, { P: 6, F: 4 }, { P: 4, F: 2 }, { P: 2, F: 4 }] as readonly Partial<Record<ShipCode, number>>[],
  lowerMs: 3000,
  ladder: { v: 36, u: 215, off: 30, reach: 70 },
  stillV: 1.5,
} as const;

export const SHIP = {
  len: 460, beam: 156, slip: { cx: -440, y0: 2110 }, site: { x0: -360, x1: -270, y0: 2180, y1: 2450 }, dropMs: 150, berth: { cx: -252, y0: 2630 }, crewRef: 5, launchMs: 9000,
  /** Палуба у причала (проходимая часть): полуширина по длине с шагом `step` от кормы, препятствия (v0,u0,v1,u1) и трап к настилу причала. */
  deck: {
    step: 20,
    half: [37.4, 40.6, 43.3, 45.3, 47, 48.5, 49.7, 50.7, 51.3, 51.5, 51.3, 50.5, 49.1, 47.3, 44.8, 41.8, 38.2, 34, 29.2, 23.5, 16.6, 8.1, 0, 0],
    blocks: [[-50, 16, 50, 118], [-10, 174, 10, 194], [-10, 307, 10, 327], [-9, 118, 9, 140], [-26, 236, 26, 290], [-14, 350, 14, 378]],
    ramp: { u: 146, hw: 12, x0: -204, x1: -135 },
  },
  /** Ход корабля: скорость (ед. мира/с), разгон, торможение, повороты, время работы якоря, парусов и трапа (мс), швартовка. */
  nav: {
    vMax: 64,
    accel: 13,
    brake: 26,
    coast: 11,
    anchorBrake: 42,
    turnMax: 0.5,
    turnAccel: 0.9,
    turnRef: 24,
    turnMin: 0.4,
    anchorMs: 3200,
    sailMs: 3800,
    gwMs: 1400,
    dockRange: 150,
    dockAng: 0.6,
    dockSpeed: 34,
    dockMs: 3600,
    dockReach: 560,
    stageOff: 130,
    apprV: 24,
    apprMin: 6,
    apprAccel: 9,
    apprBrake: 14,
    apprTurn: 0.2,
    linesMs: 3200,
    castWaitMs: 700,
    manV: 13,
    manBack: 8,
    manAccel: 3,
    manBrake: 5,
    manTurn: 0.16,
    helmReach: 56,
    helm: { v: 0, u: 150 },
  },
} as const;
export const SHIPWRIGHT_JOB = 9;
export const SHIPWRIGHTS_NEED = 2;
export const SHIP_NEEDS: Record<ShipCode, number> = { P: 86, F: 66, R: 16, S: 6 };

/** Трюм, первое плавание и финал (зеркало kingdom.block2.ts). */
export const HOLD_KEYS = ["f", "q", "m", "k"] as const;
export type HoldKey = (typeof HOLD_KEYS)[number];
export const HOLD_NEEDS: Record<HoldKey, number> = { f: 60, q: 40, m: 6, k: 4 };
export const KIT_COST = { w: 4, i: 1 } as const;
export const TRIAL = {
  buoys: [
    { x: -420, y: 3050 },
    { x: -700, y: 2980 },
    { x: -600, y: 2790 },
    { x: -300, y: 2900 },
  ] as readonly { x: number; y: number }[],
  r: 120,
  gate: { x: -760, y: 3040, r: 110 },
} as const;
export const FAREWELL_REACH = 460;
export const HOLD_REACH = 330;
export const FINALE_MS = 20_000;

/** Бухта (зеркало BAY сервера): геометрия порта главы 10. */
/**
 * Открытое море большого корабля: весь архипелаг и вода вокруг него. Восточнее `x1` лежат интерьерные зоны (шахта, храм и др.
 * хранятся в тех же координатах), поэтому дальше море не продолжается. На границе стоит стена тумана.
 */
export const SEA = { x0: -3200, y0: -1200, x1: 4180, y1: 6400 } as const;

export const BAY = {
  territory: 13,
  chapter: 33,
  basin: { x0: -1000, y0: 2560, x1: 460, y1: 3300 } as Rect,
  pier: { x: -130, y0: 2440, y1: 2800, half: 40, walkHalf: 30, shore: 2475, territory: 13, direction: 1 } as const,
  muster: { x: -130, y: 2400, r: 150 } as const,
  slip: { x: -440, y0: 2130, y1: 2540, half: 62 } as const,
  stations: [
    { x: -520, y: 2155 }, { x: -360, y: 2175 }, { x: -330, y: 2300 }, { x: -540, y: 2380 }, { x: -230, y: 2230 },
  ] as readonly { x: number; y: number }[],
  bunk: { x: -640, y: 2130 } as const,
} as const;

/**
 * Береговая линия бухты: многоугольник внутри прямоугольника территории. Берег отступает от края на 8..84 единиц (область ходьбы начинается с отступа 100),
 * поэтому овечка всегда стоит на суше, а береговая линия выглядит естественно: бухта-вдавление у причала, мысы, пляж. Чистая функция (тесты проверяют границы).
 */
export function bayCoast(step = 40): [number, number][] {
  const R = TERRITORIES[BAY.territory].rect;
  const bump = (t: number) => {
    const k = Math.max(0, 1 - t * t);
    return k * k;
  };
  const corner = (d: number) => 44 * bump(Math.min(1, d / 170));
  const clamp = (c: number) => Math.max(8, Math.min(84, c));
  const bridge = TERRITORIES[BAY.territory].bridge!.rect;
  const north = (x: number) => {
    const base = 18 + 9 * Math.sin(x / 95) + 5 * Math.sin(x / 41 + 1);
    const nearBridge = bump(Math.min(1, Math.abs(x - (bridge.x0 + bridge.x1) / 2) / 150));
    return clamp(base * (1 - nearBridge) + 6 * nearBridge + corner(x - R.x0) + corner(R.x1 - x));
  };
  const east = (y: number) => clamp(26 + 13 * Math.sin(y / 120 + 1) + 6 * Math.sin(y / 47) + corner(y - R.y0) + corner(R.y1 - y) + 26 * bump(Math.abs(y - 2330) / 120));
  const south = (x: number) => {
    const base = 22 + 10 * Math.sin(x / 75 + 2) + 5 * Math.sin(x / 33);
    const cove = (84 - base) * bump(Math.abs(x - BAY.pier.x) / 210);
    const small = 26 * bump(Math.abs(x + 560) / 110);
    return clamp(base + cove + small + corner(x - R.x0) + corner(R.x1 - x));
  };
  const west = (y: number) => clamp(30 + 15 * Math.sin(y / 85 + 0.5) + 5 * Math.sin(y / 39) + corner(y - R.y0) + corner(R.y1 - y) - 14 * bump(Math.abs(y - 2180) / 110));
  // Углы - одна общая точка (пересечение отступов двух сторон), иначе на стыке сторон берег делает петлю.
  const nw: [number, number] = [R.x0 + west(R.y0), R.y0 + north(R.x0)];
  const ne: [number, number] = [R.x1 - east(R.y0), R.y0 + north(R.x1)];
  const se: [number, number] = [R.x1 - east(R.y1), R.y1 - south(R.x1)];
  const sw: [number, number] = [R.x0 + west(R.y1), R.y1 - south(R.x0)];
  const gap = step * 0.6;
  const out: [number, number][] = [nw];
  for (let x = R.x0 + step; x < R.x1; x += step) if (x > nw[0] + gap && x < ne[0] - gap) out.push([x, R.y0 + north(x)]);
  out.push(ne);
  for (let y = R.y0 + step; y < R.y1; y += step) if (y > ne[1] + gap && y < se[1] - gap) out.push([R.x1 - east(y), y]);
  out.push(se);
  for (let x = R.x1 - step; x > R.x0; x -= step) if (x < se[0] - gap && x > sw[0] + gap) out.push([x, R.y1 - south(x)]);
  out.push(sw);
  for (let y = R.y1 - step; y > R.y0; y -= step) if (y < sw[1] - gap && y > nw[1] + gap) out.push([R.x0 + west(y), y]);
  return out;
}

/** Прямоугольники, где можно ходить на открытых территориях (зеркало walkRects сервера). */
/** Корпус корабля на стапеле: сквозь него не пройти (зеркало сервера). */
export function shipSlipRect(): Rect {
  const hb = SHIP.beam / 2 + 2;
  return { x0: SHIP.slip.cx - hb, x1: SHIP.slip.cx + hb, y0: SHIP.slip.y0 + 8, y1: SHIP.slip.y0 + SHIP.len - 8 };
}

let deckLocalCache: Rect[] | null = null;
/** Проходимая палуба в координатах корабля (x = v поперёк, y = u вдоль от кормы): полосы по таблице минус каюта, мачты, штурвал, люк и шпиль. Шов с нахлёстом 1. */
export function shipDeckLocal(): Rect[] {
  if (deckLocalCache) return deckLocalCache;
  const D = SHIP.deck;
  const out: Rect[] = [];
  // кормовая часть до u = step скрыта каютой: проходимая палуба начинается со второй полосы
  for (let i = 1; i + 1 < D.half.length; i++) {
    const h = Math.min(D.half[i], D.half[i + 1]);
    if (h < 12) continue;
    let pieces: Rect[] = [{ x0: -h, x1: h, y0: i * D.step, y1: (i + 1) * D.step + 1 }];
    for (const b of D.blocks) {
      const block: Rect = { x0: b[0], y0: b[1], x1: b[2], y1: b[3] };
      pieces = pieces.flatMap((r) => subtractRect(r, block));
    }
    out.push(...pieces);
  }
  deckLocalCache = out;
  return out;
}

/** Палуба корабля у причала (мир) и, если трап опущен, сам трап. */
export function shipDeckRects(ramp = true): Rect[] {
  const { cx, y0 } = SHIP.berth;
  const out: Rect[] = shipDeckLocal().map((r) => ({ x0: cx + r.x0, x1: cx + r.x1, y0: y0 + r.y0, y1: y0 + r.y1 }));
  if (ramp) {
    const R = SHIP.deck.ramp;
    out.push({ x0: R.x0, x1: R.x1, y0: y0 + R.u - R.hw, y1: y0 + R.u + R.hw });
  }
  return out;
}

/** Точка на палубе (v поперёк, u от кормы) -> мир, для корабля с центром (px, py) и курсом h (рад; носом по +y курс π/2). */
export function deckToWorld(px: number, py: number, h: number, v: number, u: number): [number, number] {
  const uc = u - SHIP.len / 2;
  return [px + v * Math.sin(h) + uc * Math.cos(h), py - v * Math.cos(h) + uc * Math.sin(h)];
}

/** Обратное: точка мира -> (v, u) корабля. */
export function worldToDeck(px: number, py: number, h: number, x: number, y: number): [number, number] {
  const dx = x - px;
  const dy = y - py;
  return [dx * Math.sin(h) - dy * Math.cos(h), dx * Math.cos(h) + dy * Math.sin(h) + SHIP.len / 2];
}

export function walkRects(chapter: number, pier = false, gate = false, zones: readonly (readonly number[])[] = [], bigPier = false, shipSlip = false, shipDeck: 0 | 1 | 2 = 0): Rect[] {
  const out: Rect[] = [];
  for (const t of TERRITORIES) {
    if (t.chapter > chapter) continue;
    if (t.id === FORT.territory) {
      out.push({ ...FORT.yard });
      if (gate) out.push({ ...FORT.court }, { x0: FORT.gate.x - FORT.gate.half, x1: FORT.gate.x + FORT.gate.half, y0: FORT.yard.y1 - 10, y1: FORT.court.y0 + 10 });
    } else {
      const I = t.inset ?? PLAYER_BORDER;
      out.push({ x0: t.rect.x0 + I, y0: t.rect.y0 + I, x1: t.rect.x1 - I, y1: t.rect.y1 - I });
    }
    if (t.bridge) {
      const r = t.bridge.rect;
      const along = Math.max(60, (t.inset ?? PLAYER_BORDER) + 14);
      const cross = 24;
      out.push(t.bridge.axis === "x" ? { x0: r.x0 - along, x1: r.x1 + along, y0: r.y0 + cross, y1: r.y1 - cross } : { y0: r.y0 - along, y1: r.y1 + along, x0: r.x0 + cross, x1: r.x1 - cross });
    }
  }
  if (pier) out.push(pierWalk(PIER));
  if (chapter >= TERRITORIES[FOX_PIER.territory].chapter) out.push(pierWalk(FOX_PIER));
  if (bigPier && chapter >= BAY.chapter) out.push(pierWalk(BAY.pier));
  if (shipDeck && chapter >= BAY.chapter) out.push(...shipDeckRects(shipDeck === 2));
  for (const l of openLandings(chapter)) out.push(landingGeom(l).walk);
  out.push(...interiorWalk(chapter, zones));
  if (shipSlip && chapter >= BAY.chapter) {
    const hull = shipSlipRect();
    return out.flatMap((r) => subtractRect(r, hull));
  }
  return out;
}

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

export const riverOpen = (chapter: number): boolean => chapter >= RIVER.chapter;

const inflate = (r: Rect, d: number): Rect => ({ x0: r.x0 - d, y0: r.y0 - d, x1: r.x1 + d, y1: r.y1 + d });

/** Прямоугольник r без прямоугольника s: до четырёх кусков. */
function subtractRect(r: Rect, s: Rect): Rect[] {
  if (s.x0 >= r.x1 || s.x1 <= r.x0 || s.y0 >= r.y1 || s.y1 <= r.y0) return [r];
  const out: Rect[] = [];
  if (s.y0 > r.y0) out.push({ x0: r.x0, y0: r.y0, x1: r.x1, y1: s.y0 });
  if (s.y1 < r.y1) out.push({ x0: r.x0, y0: s.y1, x1: r.x1, y1: r.y1 });
  const y0 = Math.max(r.y0, s.y0);
  const y1 = Math.min(r.y1, s.y1);
  if (s.x0 > r.x0) out.push({ x0: r.x0, y0, x1: s.x0, y1 });
  if (s.x1 < r.x1) out.push({ x0: s.x1, y0, x1: r.x1, y1 });
  return out;
}

const riverCache = new Map<number, Rect[]>();

/**
 * Вода разлива для главы: полоса `halo` вокруг каждого открытого острова минус все острова (открытые и закрытые), чтобы лодки не
 * доплывали до закрытых территорий. Пусто, пока река не разлилась. Мосты остаются в воде (препятствие для лодок - в `boatObstacles`).
 */
export function riverRects(chapter: number): Rect[] {
  if (!riverOpen(chapter)) return [];
  const key = Math.min(chapter, TERRITORIES.reduce((m, t) => Math.max(m, t.chapter), 0));
  const cached = riverCache.get(key);
  if (cached) return cached;
  let parts: Rect[] = [];
  for (const t of TERRITORIES) if (t.chapter <= key) parts.push(inflate(t.rect, RIVER.halo));
  if (key >= BAY.chapter) parts.push({ ...BAY.basin });
  for (const t of TERRITORIES) parts = parts.flatMap((r) => subtractRect(r, t.rect));
  riverCache.set(key, parts);
  return parts;
}

/** Точка в воде: старое русло или разлив (по главе). */
export function inWater(chapter: number, x: number, y: number): boolean {
  return insideRects(x, y, NAV) || insideRects(x, y, riverRects(chapter));
}

/** Ближайшая точка воды (старое русло и разлив) и расстояние до неё. */
export function nearestWater(chapter: number, x: number, y: number): { x: number; y: number; d: number } {
  let best = { x, y, d: Infinity };
  for (const list of [NAV, riverRects(chapter)]) {
    for (const r of list) {
      const cx = Math.max(r.x0, Math.min(r.x1, x));
      const cy = Math.max(r.y0, Math.min(r.y1, y));
      const d = Math.hypot(cx - x, cy - y);
      if (d < best.d) best = { x: cx, y: cy, d };
    }
  }
  return best;
}

/** Части мини-причала: настил (для лодок и рисования), проходимая полоса, проём в заборе. */
export function landingGeom(l: Landing): { deck: Rect; walk: Rect; gap: [number, number]; dir: [number, number]; tip: { x: number; y: number } } {
  const R = TERRITORIES[l.territory].rect;
  const B = PLAYER_BORDER;
  const { len, half, walkHalf } = LANDING;
  const into = B + 6;
  let deck: Rect;
  let walk: Rect;
  let dir: [number, number];
  let tip: { x: number; y: number };
  if (l.edge === 'e') {
    deck = { x0: R.x1 - 12, x1: R.x1 + len, y0: l.at - half, y1: l.at + half };
    walk = { x0: R.x1 - into, x1: R.x1 + len, y0: l.at - walkHalf, y1: l.at + walkHalf };
    dir = [1, 0];
    tip = { x: R.x1 + len, y: l.at };
  } else if (l.edge === 'w') {
    deck = { x0: R.x0 - len, x1: R.x0 + 12, y0: l.at - half, y1: l.at + half };
    walk = { x0: R.x0 - len, x1: R.x0 + into, y0: l.at - walkHalf, y1: l.at + walkHalf };
    dir = [-1, 0];
    tip = { x: R.x0 - len, y: l.at };
  } else if (l.edge === 's') {
    deck = { y0: R.y1 - 12, y1: R.y1 + len, x0: l.at - half, x1: l.at + half };
    walk = { y0: R.y1 - into, y1: R.y1 + len, x0: l.at - walkHalf, x1: l.at + walkHalf };
    dir = [0, 1];
    tip = { x: l.at, y: R.y1 + len };
  } else {
    deck = { y0: R.y0 - len, y1: R.y0 + 12, x0: l.at - half, x1: l.at + half };
    walk = { y0: R.y0 - len, y1: R.y0 + into, x0: l.at - walkHalf, x1: l.at + walkHalf };
    dir = [0, -1];
    tip = { x: l.at, y: R.y0 - len };
  }
  return { deck, walk, gap: [l.at - LANDING.gap, l.at + LANDING.gap], dir, tip };
}

/** Причалы, доступные в главе: река разлилась и остров открыт. */
export function openLandings(chapter: number): Landing[] {
  if (!riverOpen(chapter)) return [];
  return LANDINGS.filter((l) => TERRITORIES[l.territory].chapter <= chapter);
}

const BRIDGE_DECKS: Rect[] = TERRITORIES.filter((t) => t.bridge).map((t) => {
  const r = t.bridge!.rect;
  const c = RIVER.bridgeClear;
  return t.bridge!.axis === 'x' ? { x0: r.x0, x1: r.x1, y0: r.y0 - c, y1: r.y1 + c } : { x0: r.x0 - c, x1: r.x1 + c, y0: r.y0, y1: r.y1 };
});
const landingObstacle = (l: Landing): Rect => inflate(landingGeom(l).deck, RIVER.landingClear);

function pierWalk(pier: { x: number; walkHalf: number; y0: number; y1: number }): Rect {
  return { x0: pier.x - pier.walkHalf, x1: pier.x + pier.walkHalf, y0: pier.y0, y1: pier.y1 };
}

function pierObstacle(pier: { x: number; half: number; y0: number; y1: number }): Rect {
  const half = pier.half + BOAT_CLEARANCE;
  return { x0: pier.x - half, x1: pier.x + half, y0: pier.y0 - BOAT_CLEARANCE, y1: pier.y1 + BOAT_CLEARANCE };
}

const obstacleCache = new Map<string, Rect[]>();

export function boatObstacles(chapter: number, homePier: boolean): Rect[] {
  const fox = chapter >= TERRITORIES[FOX_PIER.territory].chapter;
  const open = riverOpen(chapter);
  const key = `${fox ? 1 : 0}${homePier ? 1 : 0}${open ? chapter : 0}`;
  const cached = obstacleCache.get(key);
  if (cached) return cached;
  const out: Rect[] = [];
  if (homePier) out.push(HOME_PIER_OBSTACLE);
  if (fox) out.push(FOX_PIER_OBSTACLE);
  if (chapter >= BAY.chapter) out.push(BAY_PIER_OBSTACLE);
  if (open) {
    // под мостом проплыть нельзя, у мини-причалов лодка не проходит сквозь настил
    out.push(...BRIDGE_DECKS, ...openLandings(chapter).map(landingObstacle));
  }
  obstacleCache.set(key, out);
  return out;
}

export function boatPositionClear(x: number, y: number, obstacles: Rect[], chapter = 0): boolean {
  return inWater(chapter, x, y) && !insideRects(x, y, obstacles);
}

export function moveBoat(obstacles: Rect[], x: number, y: number, nx: number, ny: number, chapter = 0): [number, number] {
  if (boatPositionClear(nx, ny, obstacles, chapter)) return [nx, ny];
  if (boatPositionClear(nx, y, obstacles, chapter)) return [nx, y];
  if (boatPositionClear(x, ny, obstacles, chapter)) return [x, ny];
  return [x, y];
}

/** Прямая между двумя точками целиком по воде и без препятствий (проверка шагом 20). */
export function boatLineClear(chapter: number, obstacles: Rect[], x: number, y: number, tx: number, ty: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / 20));
  for (let i = 0; i <= n; i++) {
    if (!boatPositionClear(x + ((tx - x) * i) / n, y + ((ty - y) * i) / n, obstacles, chapter)) return false;
  }
  return true;
}

const PATH_STEP = 40;

/**
 * Путь лодки по воде от точки к точке (поиск по сетке 40, затем спрямление). null, если маршрута нет.
 * Нужен для самовозврата: после разлива прямая от лодки к причалу может проходить по суше или под мостом.
 */
export function boatPath(chapter: number, obstacles: Rect[], x: number, y: number, tx: number, ty: number): { x: number; y: number }[] | null {
  if (boatLineClear(chapter, obstacles, x, y, tx, ty)) return [{ x: tx, y: ty }];
  const S = PATH_STEP;
  const X0 = -400;
  const Y0 = -400;
  const W = Math.ceil((AIR_BOX.x1 + 400 - X0) / S);
  const H = Math.ceil((AIR_BOX.y1 + 400 - Y0) / S);
  const cell = (cx: number, cy: number) => (cy * W + cx);
  const center = (c: number): [number, number] => [X0 + (c % W) * S + S / 2, Y0 + Math.floor(c / W) * S + S / 2];
  const clear = (c: number) => {
    const [px, py] = center(c);
    return boatPositionClear(px, py, obstacles, chapter);
  };
  const near = (px: number, py: number): number => {
    const cx = Math.floor((px - X0) / S);
    const cy = Math.floor((py - Y0) / S);
    let best = -1;
    let bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const c = cell(nx, ny);
        const [qx, qy] = center(c);
        const d = Math.hypot(qx - px, qy - py);
        if (d < bd && clear(c)) {
          bd = d;
          best = c;
        }
      }
    }
    return best;
  };
  const from = near(x, y);
  const to = near(tx, ty);
  if (from < 0 || to < 0) return null;
  const prev = new Int32Array(W * H).fill(-2);
  prev[from] = -1;
  const queue = [from];
  for (let head = 0; head < queue.length && prev[to] === -2; head++) {
    const c = queue[head];
    const cx = c % W;
    const cy = Math.floor(c / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = cell(nx, ny);
      if (prev[n] !== -2 || !clear(n)) continue;
      // по диагонали не режем углы суши
      if (dx && dy && (!clear(cell(cx + dx, cy)) || !clear(cell(cx, cy + dy)))) continue;
      prev[n] = c;
      queue.push(n);
    }
  }
  if (prev[to] === -2) return null;
  const raw: { x: number; y: number }[] = [];
  for (let c = to; c !== -1; c = prev[c]) {
    const [px, py] = center(c);
    raw.push({ x: px, y: py });
  }
  raw.reverse();
  raw.push({ x: tx, y: ty });
  // спрямление: от текущей точки к самой дальней видимой по воде
  const out: { x: number; y: number }[] = [];
  let cur = { x, y };
  let i = 0;
  while (i < raw.length) {
    let j = raw.length - 1;
    while (j > i && !boatLineClear(chapter, obstacles, cur.x, cur.y, raw[j].x, raw[j].y)) j--;
    out.push(raw[j]);
    cur = raw[j];
    i = j + 1;
  }
  return out;
}

export function nearestWalk(walk: Rect[], x: number, y: number): [number, number, number] {
  let bx = x;
  let by = y;
  let bd = Infinity;
  for (const r of walk) {
    const cx = Math.max(r.x0, Math.min(r.x1, x));
    const cy = Math.max(r.y0, Math.min(r.y1, y));
    const d = Math.hypot(cx - x, cy - y);
    if (d < bd) {
      bd = d;
      bx = cx;
      by = cy;
    }
  }
  return [bx, by, bd];
}

export function insideRects(x: number, y: number, rects: Rect[]): boolean {
  for (const r of rects) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  return false;
}

/** VIP-крылья (зеркало WINGS сервера). */
export const WINGS = { speedMul: 1.7, maxMs: 15000, cooldownMs: 40000, margin: 300 } as const;

const AIR_BOX: Rect = TERRITORIES.reduce(
  (b, t) => ({ x0: Math.min(b.x0, t.rect.x0), y0: Math.min(b.y0, t.rect.y0), x1: Math.max(b.x1, t.rect.x1), y1: Math.max(b.y1, t.rect.y1) }),
  { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity } as Rect,
);

/** Куда можно лететь (зеркало airOk сервера): открытая суша и вода между островами, без закрытых территорий и двора крепости. */
export function airOk(chapter: number, walk: Rect[], x: number, y: number): boolean {
  if (insideRects(x, y, walk)) return true;
  for (const t of TERRITORIES) {
    const open = t.chapter <= chapter;
    const r = t.rect;
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return open && t.id !== FORT.territory;
    if (!open && t.bridge && insideRects(x, y, [t.bridge.rect])) return false;
  }
  const M = WINGS.margin;
  return x >= AIR_BOX.x0 - M && x <= AIR_BOX.x1 + M && y >= AIR_BOX.y0 - M && y <= AIR_BOX.y1 + M;
}

export function moveFlying(chapter: number, walk: Rect[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (airOk(chapter, walk, nx, ny)) return [nx, ny];
  if (airOk(chapter, walk, nx, y)) return [nx, y];
  if (airOk(chapter, walk, x, ny)) return [x, ny];
  return [x, y];
}

/**
 * Праздничная изгородь высокая: перед нижними и правыми краями острова (там она стоит перед овечкой) ходить можно
 * не ближе HEDGE_IN к краю. Проёмы под мосты, причалы и врата остаются.
 */
export const HEDGE_IN = 76;

export function hedgeWalk(walk: Rect[], chapter: number, homePier: boolean): Rect[] {
  let out = walk;
  for (const t of TERRITORIES) {
    if (t.chapter > chapter || t.id === FORT.territory) continue;
    const r = t.rect;
    for (const edge of ["s", "e"] as const) {
      const gaps: [number, number][] = [];
      for (const other of TERRITORIES) {
        const b = other.bridge;
        if (b && b.from === t.id && b.axis === (edge === "s" ? "y" : "x")) gaps.push(edge === "s" ? [b.rect.x0 - 12, b.rect.x1 + 12] : [b.rect.y0 - 12, b.rect.y1 + 12]);
      }
      if (edge === "e" && t.id === SECRET.gate.territory) gaps.push([SECRET.gate.y - SECRET.fenceGap, SECRET.gate.y + SECRET.fenceGap]);
      if (edge === "s" && homePier && t.id === PIER.territory) gaps.push([PIER.x - PIER.half - 10, PIER.x + PIER.half + 10]);
      if (riverOpen(chapter)) for (const l of openLandings(chapter)) if (l.territory === t.id && l.edge === edge) gaps.push(landingGeom(l).gap);
      let from: number = edge === "s" ? r.x0 : r.y0;
      const end: number = edge === "s" ? r.x1 : r.y1;
      for (const [a, b] of [...gaps.sort((p, q) => p[0] - q[0]), [end, end]]) {
        if (a > from) {
          const strip = edge === "s" ? { x0: from, x1: a, y0: r.y1 - HEDGE_IN, y1: r.y1 } : { x0: r.x1 - HEDGE_IN, x1: r.x1, y0: from, y1: a };
          out = out.flatMap((w) => subtractRect(w, strip));
        }
        from = Math.max(from, b);
      }
    }
  }
  return out;
}

/** Движение в границах открытой территории: целиком, скольжение вдоль оси, иначе стоим. */
export function moveWithin(rects: Rect[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (insideRects(nx, ny, rects)) return [nx, ny];
  if (insideRects(nx, y, rects)) return [nx, y];
  if (insideRects(x, ny, rects)) return [x, ny];
  return [x, y];
}

export function cartPositionClear(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, radius: number = CART.radius): boolean {
  return insideRects(x, y, walk) && SITES.every((site, i) =>
    !sites[i]?.built || Math.hypot(x - site.x, y - site.y) >= SOLID_RADIUS[site.type] + radius,
  );
}

export function moveCart(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (cartPositionClear(walk, sites, nx, ny)) return [nx, ny];
  if (cartPositionClear(walk, sites, nx, y)) return [nx, y];
  if (cartPositionClear(walk, sites, x, ny)) return [x, ny];
  return [x, y];
}

/**
 * Разгон и торможение тележки: из скорости `v` к `target` (пикс/с) за dt секунд. Возвращает [путь, новая скорость].
 * Считается точно, поэтому тик сервера и кадры клиента дают один и тот же путь. Зеркало: cartPace в kingdom.map.ts на сервере.
 */
export function cartPace(v: number, target: number, dt: number): [number, number] {
  const rate = target > v ? CART.accel : CART.brake;
  const t = Math.min(dt, Math.abs(target - v) / rate);
  const next = t < dt ? target : v + Math.sign(target - v) * rate * dt;
  return [((v + next) / 2) * t + next * (dt - t), next];
}

export function cartPusherPoint(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, ang: number): [number, number] {
  for (const offset of [CART.pushOffset, CART.pushOffset / 2]) {
    const px = x - Math.cos(ang) * offset;
    const py = y - Math.sin(ang) * offset;
    if (cartPositionClear(walk, sites, px, py, 0)) return [px, py];
  }
  return [x, y];
}

/** Узел доступен: территория открыта и узел не убран. */
export function nodeActive(n: MapNode, chapter: number): boolean {
  return !n.cleared && TERRITORIES[n.t].chapter <= chapter;
}

/** Жители: (1 + уровень) на каждый построенный дом, +2 за замок, не больше 10. Те же числа на сервере (скорость производства). */
export function villagersOf(levels: { type: BuildingType; built: boolean; level: number }[]): number {
  let n = 0;
  for (const s of levels) {
    if (!s.built) continue;
    if (s.type === "house") n += 1 + s.level;
    if (s.type === "castle") n += 2;
  }
  return Math.min(MAX_VILLAGERS, n);
}

export function nodeMax(kind: NodeKind): number {
  switch (kind) {
    case "tree":
      return TREE_RES;
    case "rock":
      return ROCK_RES;
    case "bush":
      return 4;
    case "apple":
    case "pear":
      return 3;
    case "berry":
      return 4;
    default:
      return 5;
  }
}

/** Плодовые узлы: вид -> код плода. */
export const FRUIT_OF_NODE: Partial<Record<NodeKind, StoreCode>> = { apple: "a", pear: "p", berry: "b" };
/** Плод -> на сколько половинок сердца лечит (зеркало FRUIT_HEAL сервера). */
export const FRUIT_HEAL: Record<string, number> = { a: 2, p: 2, b: 1, f: 1, r: 4, k: 2, o: 3, g: 6, u: 1, v: 2, t: 3, d: 2, j: 2, m: 3, x: 5 };

/** 1.2: потребности жителей (зеркало NEEDS сервера). */
export const NEEDS = {
  everyMs: 5000,
  foodDrop: 0.45,
  waterDrop: 0.7,
  hungry: 50,
  thirsty: 50,
  low: 25,
  start: 80,
  foodGain: { r: 60, f: 40, o: 40, a: 35, p: 35, k: 30, b: 25, t: 40, v: 30, d: 30, u: 25, j: 35, m: 45, x: 70 } as Record<string, number>,
  waterGain: 50,
  slowMul: 0.5,
  digestMs: 8000,
} as const;
/** Профессии (зеркало JOBS сервера). */
export const JOBS: Record<number, { building: BuildingType; weight: number }> = {
  1: { building: "sawmill", weight: 2.5 },
  2: { building: "farm", weight: 2.5 },
  3: { building: "bakery", weight: 2.5 },
  4: { building: "dock", weight: 2.5 },
  5: { building: "garden", weight: 2 },
  6: { building: "garden", weight: 2.5 },
  7: { building: "storage", weight: 2.5 },
  8: { building: "forge", weight: 2.5 },
  9: { building: "shipyard", weight: 2.5 },
};
export const jobSlots = (level: number): number => 1 + Math.max(1, level);
export const WELL = { fill: 8 } as const;

/** Жители (зеркало POP сервера): вместимость дома `houseBase + уровень`, замок `castle`, максимум показываемых `active`. */
export const BARRACKS_HOUSING = 3;
export const POP = { houseBase: 2, castle: 2, birthMs: 45_000, growMs: 90_000, birthCost: 2, hpAdult: 4, hpKid: 2, active: 10 } as const;
export function popCapOf(levels: { type: BuildingType; built: boolean; level: number }[]): number {
  let n = 0;
  for (const s of levels) {
    if (!s.built) continue;
    if (s.type === "house") n += POP.houseBase + s.level;
    else if (s.type === "castle") n += POP.castle;
    else if (s.type === "barracks") n += BARRACKS_HOUSING;
  }
  return n;
}

/** Рынок (зеркало MARKET сервера): партия `lot` штук, возвращается `keepPct`% стоимости. */
export const MARKET = { lot: 5, keepPct: 80, maxLots: 10, value: { w: 1, s: 2, f: 2, i: 4, a: 1, p: 1, b: 1, k: 2, o: 3, g: 4, u: 2, e: 1, v: 2, t: 2, d: 3, l: 4 } as Record<string, number> } as const;
export const MARKET_CODES = Object.keys(MARKET.value);
export function marketGet(from: string, to: string, lots: number): number {
  const vf = MARKET.value[from];
  const vt = MARKET.value[to];
  if (!vf || !vt || from === to) return 0;
  return Math.floor((MARKET.lot * lots * vf * MARKET.keepPct) / (100 * vt));
}

/** Ізометрія: світ (x, y) -> екран (до зуму й камери). */
export const ISO_X = 0.8;
export const ISO_Y = 0.4;
export const toIso = (x: number, y: number) => ({ sx: (x - y) * ISO_X, sy: (x + y) * ISO_Y });
/** Екранний напрямок (джойстик) -> світовий кут для сервера. */
export function screenToWorldAngle(dx: number, dy: number): number {
  const a = dx / ISO_X;
  const b = dy / ISO_Y;
  return Math.atan2((b - a) / 2, (a + b) / 2);
}

/** Зеркало серверных видов волков: код по сети -> вид; параметры только для показа (здоровье у стороны сервера). */
export type WolfKind = "normal" | "fast" | "kidnapper" | "armored" | "cursed" | "alpha" | "shield";
export const WOLF_TYPES: Record<WolfKind, { code: number; hp: number; speed: number; dmg: number }> = {
  normal: { code: 0, hp: 4, speed: 74, dmg: 1 },
  fast: { code: 2, hp: 3, speed: 112, dmg: 1 },
  kidnapper: { code: 3, hp: 5, speed: 82, dmg: 1 },
  armored: { code: 4, hp: 9, speed: 58, dmg: 2 },
  cursed: { code: 5, hp: 6, speed: 78, dmg: 1 },
  alpha: { code: 6, hp: 120, speed: 66, dmg: 2 },
  shield: { code: 7, hp: 14, speed: 60, dmg: 1 },
};
/** 1.2, этап 3А: «Великая ловушка» (зеркало TRAP/ALPHA сервера, нужное клиенту). */
export const TRAP = { triggerX: 2680, shieldArc: (Math.PI * 2) / 3 } as const;
export const ALPHA_VIEW = { radius: 96, dashDist: 340, dashWidth: 54 } as const;
/** Код вида на проводе: 0 обычный, 1 вожак главы 6, иначе WOLF_TYPES. */
export const wolfKindOf = (code: number): WolfKind | "boss" => (code === 1 ? "boss" : ((Object.entries(WOLF_TYPES).find(([, t]) => t.code === code)?.[0] as WolfKind) ?? "normal"));

/** Состояния жителя (как RES_* на сервере). */
export const RES_OK = 0;
export const RES_WOUNDED = 1;
export const RES_TAKEN = 2;
export const RES_CURSED = 3;
/** Увезён лисицами на их остров (сюжет главы 15). */
export const RES_FOX = 4;
export const RES_WAIT = 5;
export const RES_BOAT = 6;
export const RES_HOME = 7;

/** Логова (зеркало LAIRS) и радиус освобождения. */
export const LAIRS: readonly { x: number; y: number; territory: number; chapter: number }[] = [
  { x: 300, y: 300, territory: 0, chapter: 11 },
  { x: 2820, y: 520, territory: 5, chapter: 13 },
];
export const LAIR_RADIUS = 100;
export const RESCUE_MS = 90_000;
export const SIEGE_CHAPTER = 14;
export const GUARD_MAX = 3;
export const GUARD_HP = [6, 8, 10] as const;
export const GUARD_COST: Record<string, number> = { w: 10, s: 6, i: 3 };
export const STRUCT_HP = { tower: { base: 14, perLevel: 6 }, barracks: { base: 18, perLevel: 6 } } as const;
export const structMaxOf = (type: BuildingType, level: number) => (type === "tower" || type === "barracks" ? STRUCT_HP[type].base + STRUCT_HP[type].perLevel * Math.max(0, level - 1) : -1);
export const lairForChapter = (chapter: number) => (chapter >= LAIRS[1].chapter ? 1 : 0);

/** Позиция жителя: чистая функция id и времени комнаты T (мс); сервер считает так же (kingdom.map.ts residentPos). Пишет в RESIDENT_POS. */
export const RESIDENT_POS = { x: 0, y: 0, a: 0, o: 1 };

/** Игровые часы (зеркало CLOCK сервера): сутки 12 реальных минут, рынок 08:00-18:00, ночь 22:00-06:00. */
export const CLOCK = { dayMs: 720_000, startHour: 7, marketOpen: 8, marketClose: 23, nightFrom: 22, nightTo: 6 } as const;
export const hourOf = (clockMs: number): number => (((clockMs % CLOCK.dayMs) + CLOCK.dayMs) % CLOCK.dayMs / CLOCK.dayMs) * 24;
export const dayOf = (clockMs: number): number => Math.floor(clockMs / CLOCK.dayMs) + 1;
export const isMarketOpen = (hour: number): boolean => hour >= CLOCK.marketOpen && hour < CLOCK.marketClose;
export const isNightHour = (hour: number): boolean => hour >= CLOCK.nightFrom || hour < CLOCK.nightTo;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Доля «на улице» у жителя (зеркало outdoorK сервера). */
export function outdoorK(h: number, id: number): number {
  const j = ((id * 37) % 10) / 20;
  return smooth(5.6 + j, 6.2 + j, h) * (1 - smooth(20.4 + j * 0.6, 21.2 + j * 0.6, h));
}

/** Позиция корабела (зеркало shipwrightPos сервера): работает у станков верфи, носит груз на склад, ночью у домика корабелов. `act`: 0 идёт, 1 работает, 2 несёт, 3 кладёт. */
export const SHIPWRIGHT_POS = { x: 0, y: 0, a: 0, o: 1, act: 0 };
const SW_ROUTE = [0, 1, 4, 2, 3] as const;
const SW_WORK = [9000, 9000, 4000, 9000, 9000] as const;
const SW_SPEED = 70;
interface SwLeg { fx: number; fy: number; tx: number; ty: number; walk: number; work: number; carry: boolean }
interface SwNode { x: number; y: number; work: number; carry?: boolean }
function legsOf(nodes: readonly SwNode[]): { legs: SwLeg[]; cycle: number } {
  const legs: SwLeg[] = [];
  let cycle = 0;
  for (let i = 0; i < nodes.length; i++) {
    const f = nodes[i];
    const t = nodes[(i + 1) % nodes.length];
    const walk = (Math.hypot(t.x - f.x, t.y - f.y) / SW_SPEED) * 1000;
    legs.push({ fx: f.x, fy: f.y, tx: t.x, ty: t.y, walk, work: f.work, carry: !!f.carry });
    cycle += f.work + walk;
  }
  return { legs, cycle };
}
const YARD_PLAN = legsOf(SW_ROUTE.map((k, i) => ({ x: BAY.stations[k].x, y: BAY.stations[k].y, work: SW_WORK[i], carry: SW_ROUTE[(i + 1) % SW_ROUTE.length] === 4 })));
/** Маршрут при стройке корабля (зеркало сервера): склад верфи -> восточный борт стапеля и корма (западный борт скрыт корпусом). */
const HULL_E = SHIP.slip.cx + SHIP.beam / 2 + 28;
const HULL_N = SHIP.slip.y0 - 34;
const STORE_POINT = BAY.stations[4];
const SHIP_PLAN = legsOf([
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: SHIP.slip.y0 + 70, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 150, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 230, work: 8000 },
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: SHIP.slip.y0 + 310, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 390, work: 8000 },
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: HULL_N, work: 0, carry: true },
  { x: SHIP.slip.cx + 30, y: HULL_N, work: 8000 },
  { x: SHIP.slip.cx - 40, y: HULL_N, work: 8000 },
  { x: HULL_E, y: HULL_N, work: 0 },
]);
export function shipwrightPos(id: number, slot: number, T: number, hour = 12, ship = false) {
  const plan = ship ? SHIP_PLAN : YARD_PLAN;
  let t = (T + slot * 11_300 + id * 1700) % plan.cycle;
  let leg = plan.legs[0];
  let phase = 0;
  for (const l of plan.legs) {
    leg = l;
    if (t < l.work) {
      phase = 0;
      break;
    }
    t -= l.work;
    if (t < l.walk) {
      phase = 1;
      break;
    }
    t -= l.walk;
    phase = 2;
  }
  const P = SHIPWRIGHT_POS;
  if (phase === 0) {
    P.x = leg.fx + Math.sin(T / 420 + id) * 3;
    P.y = leg.fy + Math.cos(T / 520 + id) * 2;
    P.a = Math.atan2(leg.ty - leg.fy, leg.tx - leg.fx);
    P.act = leg.carry ? 3 : 1;
  } else if (phase === 1) {
    const k = leg.walk > 0 ? t / leg.walk : 1;
    P.x = leg.fx + (leg.tx - leg.fx) * k;
    P.y = leg.fy + (leg.ty - leg.fy) * k;
    P.a = Math.atan2(leg.ty - leg.fy, leg.tx - leg.fx);
    P.act = leg.carry ? 2 : 0;
  } else {
    P.x = leg.tx;
    P.y = leg.ty;
    P.a = 0;
    P.act = 0;
  }
  const o = outdoorK(hour, id);
  P.o = o;
  if (o < 1) {
    P.x = BAY.bunk.x + (P.x - BAY.bunk.x) * o;
    P.y = BAY.bunk.y + (P.y - BAY.bunk.y) * o;
    P.act = 0;
  }
  return P;
}

/** Затемнение мира по часу: 0 днём, плавно к 1 к 21:30, обратно к 7:30. */
export function darknessOf(h: number): number {
  return h >= 12 ? smooth(17.5, 21.5, h) : 1 - smooth(5, 7.5, h);
}
/** Тёплый оттенок рассвета/заката: 0..1 (пик около 19:30 и 6:30). */
export function warmthOf(h: number): number {
  const d = darknessOf(h);
  const mid = 1 - Math.abs(d - 0.5) * 2;
  return h > 4 && h < 9 ? mid : h > 16 && h < 22 ? mid : 0;
}
export function residentPos(id: number, kid: boolean, hx: number, hy: number, htr: number, wx: number, wy: number, wtr: number, T: number, hour = 12) {
  const v = id;
  const sameIsle = wtr === htr;
  const tx = kid || !sameIsle ? hx : wx;
  const ty = kid || !sameIsle ? hy : wy;
  const toHome = tx === hx && ty === hy;
  const per = 14000 + (v % 9) * 1700;
  const ph = ((T + v * 4100) % per) / per;
  const k = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
  const e = k * k * (3 - 2 * k);
  const ox = ((v * 37) % 50) - 25;
  const oy = ((v * 53) % 50) - 25;
  const dir = ph < 0.5 ? 1 : -1;
  const wob = kid ? 0.7 : 1;
  RESIDENT_POS.x = hx + 70 + ox + (tx - hx - 70 - ox) * e + (toHome ? Math.cos(T / 1900 + v) * 50 * wob : 0);
  RESIDENT_POS.y = hy + 60 + oy + (ty - hy - 60 - oy) * e + (toHome ? Math.sin(T / 1300 + v) * 36 * wob : 0);
  RESIDENT_POS.a = Math.atan2((ty - hy) * dir, (tx - hx) * dir);
  const o = outdoorK(hour, id);
  RESIDENT_POS.o = o;
  if (o < 1) {
    const dx = hx + 40;
    const dy = hy + 56;
    RESIDENT_POS.x = dx + (RESIDENT_POS.x - dx) * o;
    RESIDENT_POS.y = dy + (RESIDENT_POS.y - dy) * o;
  }
  return RESIDENT_POS;
}

/** Патруль стражника вокруг казармы (зеркало guardPatrol сервера). */
export const GUARD_POS = { x: 0, y: 0 };
export function guardPatrol(id: number, T: number, bx: number, by: number) {
  const a = T / 5200 + id * 2.1;
  GUARD_POS.x = bx + Math.cos(a) * 130;
  GUARD_POS.y = by + 90 + Math.sin(a) * 70;
  return GUARD_POS;
}

/** 1.2, этап 3Б: река, рыбалка, лодка (зеркало сервера). */
export const NAV: Rect[] = [{ x0: 1100, y0: 1625, x1: 1740, y1: 2690 }];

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
  { id: 10, territory: 10, edge: 's', at: 2820 },
  { id: 11, territory: 11, edge: 'w', at: 1680 },
  { id: 12, territory: 12, edge: 'w', at: 1680 },
];
/** Причал и места швартовки лодок (зеркало сервера). */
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
const HOME_PIER_OBSTACLE = pierObstacle(PIER);
const FOX_PIER_OBSTACLE = pierObstacle(FOX_PIER);
const BAY_PIER_OBSTACLE = pierObstacle(BAY.pier);

export const BOAT_DOCK = { x: BOAT_BERTHS[0].x, y: BOAT_BERTHS[0].y } as const;
export const BOATS_MAX = 3;
/** Лук, стрелы, щит (зеркало сервера). */
export const GEAR_BOW = 1;
export const GEAR_SHIELD = 2;
export const BOW = { cost: { w: 15, l: 5 } as Record<string, number>, arrowBatch: 10, arrowCost: { w: 2, i: 1 } as Record<string, number>, quiverMax: 30, damage: 3, shootMs: 1200, speed: 720, range: 460 } as const;
export const SHIELD = { cost: { w: 10, i: 5 } as Record<string, number>, block: 0.7, speedMul: 0.6 } as const;
export const ARROW_CODE = "n";
export const CART = {
  speedMul: 1.1,
  /** Разгон и торможение, пикс/с² (как на сервере). */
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

export const BOAT = { levels: [
  { speedMul: 1, cost: {} },
  { speedMul: 1.25, cost: { w: 80, s: 30, i: 20 } },
  { speedMul: 1.5, cost: { w: 160, i: 50, l: 24 } },
] as readonly { speedMul: number; cost: Record<string, number> }[], speed: 150, turn: 3.2, cost: { w: 30, s: 8, f: 6 } as Record<string, number>, boardRange: 140, shoreRange: 150, passOffset: 34 } as const;
export const ROD = { cost: { w: 4 } as Record<string, number> } as const;
export const FISH = { range: 130, windowMs: 1500, moveCancel: 60 } as const;
/** `off` - место убрано из сюжета: не рисуется и не показывается (зеркало сервера). */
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
  { id: 9, chapter: 19, x: 1500, y: 2760, r: 120 },
  { id: 10, chapter: 19, x: 1560, y: 2860, r: 110 },
  { id: 11, chapter: 19, x: 1390, y: 3030, r: 130 },
  { id: 12, chapter: 19, x: 1530, y: 2800, r: 70 },
  { id: 13, chapter: 20, x: 1610, y: 2950, r: 120 },
  { id: 14, chapter: 20, x: 1560, y: 3180, r: 110 },
  { id: 15, chapter: 23, x: 1500, y: 3560, r: 110, off: true },
  { id: 16, chapter: 23, x: 1430, y: 3700, r: 110, off: true },
  { id: 17, chapter: 23, x: 1570, y: 3820, r: 110, off: true },
  { id: 18, chapter: 23, x: 1540, y: 3900, r: 120, off: true },
  { id: 19, chapter: 24, x: 1500, y: 4260, r: 150, off: true },
  { id: 20, chapter: 27, x: 2810, y: 1838, r: 120 },
  { id: 21, chapter: 28, x: 3440, y: 1680, r: 150 },
  { id: 22, chapter: 29, x: 4440, y: 1680, r: 150 },
];
export function distToWater(x: number, y: number): number {
  let best = Infinity;
  for (const r of NAV) {
    const cx = Math.max(r.x0, Math.min(r.x1, x));
    const cy = Math.max(r.y0, Math.min(r.y1, y));
    best = Math.min(best, Math.hypot(cx - x, cy - y));
  }
  return best;
}
/** Ближайшая точка воды и единичный вектор от игрока к ней (для поплавка). */
export function waterPoint(x: number, y: number): { x: number; y: number; inside: boolean } {
  const r = NAV[0];
  const cx = Math.max(r.x0, Math.min(r.x1, x));
  const cy = Math.max(r.y0, Math.min(r.y1, y));
  return { x: cx, y: cy, inside: cx === x && cy === y };
}

/** Остров лисиц, перевозка, огород, грибы (зеркало kingdom.config/kingdom.island сервера). */
export const FOX_ISLE = {
  territory: 7,
  safe: { x: 1500, y: 2762, r: 90 },
  zones: [
    { id: 0, x: 1610, y: 2950, r: 130 },
    { id: 1, x: 1390, y: 3040, r: 120 },
  ],
  fortress: { x: 1560, y: 3220, r: 100 },
  freeReach: 60,
  homeMs: 9000,
} as const;
export const FERRY = { cap: 6, loadRange: 200, homeRange: 190 } as const;
export const GARDEN = { beds: 36, cols: 4, reach: 64, wetMs: 60_000, growMs: [0, 150_000, 210_000, 270_000, 180_000] as readonly number[], yield: [0, [3, 1], [4, 1], [3, 2], [3, 1]] as readonly (number | readonly number[])[], crop: ["", "v", "t", "d", "H"] as readonly string[], herbCrop: 4, tools: { hoe: { w: 4, s: 2 }, can: { w: 4, s: 2 }, shears: { w: 3, s: 4 } } as Record<string, Record<string, number>>, wool: 2, regrowMs: 360_000 } as const;
export const MUSH = { count: 12, regrowMs: 240_000, range: 46, unlockChapter: 19 } as const;

export function mushroomSpots(nodes: readonly { kind: string; x: number; y: number; t: number; cleared?: boolean }[]): { x: number; y: number }[] {
  const trees = nodes.filter((n) => n.kind === "tree" && n.t === 0 && !n.cleared);
  if (trees.length === 0) return [];
  const step = Math.max(1, Math.floor(trees.length / MUSH.count));
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j < MUSH.count; j++) {
    const t = trees[(j * step + 3) % trees.length];
    const x = Math.round(t.x + 34 + (j % 3) * 9);
    const y = Math.round(t.y + 32 + (j % 2) * 6);
    const onBed = (px: number, py: number) => GARDEN_BED_POS.some((b) => Math.hypot(b.x - px, b.y - py) < 44);
    out.push(onBed(x, y) ? { x: Math.round(t.x - 34 - (j % 3) * 9), y: Math.round(t.y - 32 - (j % 2) * 6) } : { x, y });
  }
  return out;
}
export const HERB = { count: 14, regrowMs: 150_000, unlockChapter: 26, code: "H" } as const;
export interface MedicineDef {
  id: number;
  code: string;
  ms: number;
  heal: number;
  inputs: Record<string, number>;
}
/** Аптекарская лавка (зеркало сервера): лечение в половинках сердец. */
export const MEDICINES: readonly MedicineDef[] = [
  { id: 0, code: "Y", ms: 5_000, heal: 2, inputs: { l: 2 } },
  { id: 1, code: "D", ms: 15_000, heal: 4, inputs: { H: 3, q: 1 } },
  { id: 2, code: "K", ms: 10_000, heal: 8, inputs: { Y: 2, D: 1 } },
];
export const MEDICINE_HEAL: Record<string, number> = Object.fromEntries(MEDICINES.map((m) => [m.code, m.heal]));
export const APOTHECARY = { queueMax: 20, readyMax: 50, maxBatch: 10 } as const;

/** Глава 27 (зеркало сервера): горный остров, вход в шахту, золотые месторождения, плавильня. */
export const MOUNTAIN = { territory: 10, chapter: 27 } as const;
export const MINE_ENTRANCE = { x: 2810, y: 1838, r: 78 } as const;
export const GOLD = { chapter: 27, regenMs: 240_000, swingMul: 1.5, pickLevel: 1, code: "G", ingot: "B" } as const;
export interface GoldSpot {
  x: number;
  y: number;
  area: "surface" | "mine";
  cap: number;
}
export const GOLD_SPOTS: readonly GoldSpot[] = [
  { x: 2690, y: 1900, area: "surface", cap: 4 },
  { x: 2938, y: 1892, area: "surface", cap: 4 },
  { x: 2612, y: 2004, area: "surface", cap: 4 },
  { x: 3020, y: 1990, area: "surface", cap: 4 },
  { x: 2700, y: 2132, area: "surface", cap: 4 },
  { x: 2952, y: 2150, area: "surface", cap: 4 },
  { x: 4770, y: 412, area: "mine", cap: 5 },
  { x: 4900, y: 676, area: "mine", cap: 5 },
  { x: 5200, y: 486, area: "mine", cap: 5 },
  { x: 5400, y: 292, area: "mine", cap: 6 },
  { x: 5560, y: 280, area: "mine", cap: 6 },
  { x: 5770, y: 320, area: "mine", cap: 6 },
  { x: 5400, y: 670, area: "mine", cap: 6 },
  { x: 5600, y: 684, area: "mine", cap: 6 },
  { x: 5770, y: 660, area: "mine", cap: 6 },
  { x: 4300, y: 540, area: "mine", cap: 4 },
];
export const goldSpots = (): readonly GoldSpot[] => GOLD_SPOTS;
export const GOLD_MAX_SPOTS = 40;
export const SMELTER = { ms: 12_000, ore: 3, fuel: 2, queueMax: 20, readyMax: 50, maxBatch: 10 } as const;

/** Сколько грядок открыто на каждом уровне огорода (индекс = уровень - 1). */
export const GARDEN_LEVEL_BEDS: readonly number[] = [12, 18, 24, 36];
export const gardenBedsOf = (level: number): number => GARDEN_LEVEL_BEDS[Math.min(GARDEN_LEVEL_BEDS.length, Math.max(1, Math.floor(level) || 1)) - 1];

/** Места всех 36 грядок (зеркало GARDEN_BED_POS сервера): ровная сетка, 4 грядки в ряду, ряд 0 у домика огородника, новые ряды левее. */
export const GARDEN_GRID = { x0: 1458, y0: 1144, rowStep: 58, colStep: 44, cols: 4 } as const;
function gardenBedLayout(): readonly { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 36; i++) out.push({ x: GARDEN_GRID.x0 - Math.floor(i / GARDEN_GRID.cols) * GARDEN_GRID.rowStep, y: GARDEN_GRID.y0 + (i % GARDEN_GRID.cols) * GARDEN_GRID.colStep });
  return out;
}
/** Прежняя раскладка грядок (зеркало LEGACY_BED_POS): узлы там расчищены, как раньше. */
export const LEGACY_BED_POS: readonly { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 12; i++) out.push({ x: 1390 - 90 + (i % 4) * 60, y: 1290 + 70 + Math.floor(i / 4) * 44 });
  for (let r = 0; r < 3; r++) for (const x of [1240, 1180]) out.push({ x, y: 1290 + 70 + r * 44 });
  for (const y of [1272, 1228, 1184]) for (let c = 0; c < 6; c++) out.push({ x: 1000 + c * 60, y });
  return out;
})();
export const GARDEN_BED_POS: readonly { x: number; y: number }[] = gardenBedLayout();
export function bedPos(i: number): { x: number; y: number } {
  return GARDEN_BED_POS[i];
}
/** Места лечебных трав (зеркало herbSpots сервера). */
export function herbSpots(nodes: readonly { kind: string; x: number; y: number; t: number; cleared?: boolean }[]): { x: number; y: number }[] {
  const trees = nodes.filter((n) => n.kind === "tree" && n.t === 0 && !n.cleared);
  const mush = mushroomSpots(nodes);
  const out: { x: number; y: number }[] = [];
  const ok = (x: number, y: number): boolean => {
    if (x < 80 || x > 1520 || y < 80 || y > 1520) return false;
    for (const s of SITES) if (s.type !== "helperhouse" && s.territory === 0 && Math.hypot(s.x - x, s.y - y) < (s.type === "townhall" ? TOWNHALL_CLEAR : 120)) return false;
    for (const s of MOVED_SITE_SPOTS) if (Math.hypot(s.x - x, s.y - y) < 120) return false;
    for (let i = 0; i < GARDEN.beds; i++) {
      const b = bedPos(i);
      if (Math.hypot(b.x - x, b.y - y) < 60) return false;
    }
    if (Math.hypot(SPAWN.x - x, SPAWN.y - y) < 130) return false;
    for (const m of mush) if (Math.hypot(m.x - x, m.y - y) < 50) return false;
    for (const o of out) if (Math.hypot(o.x - x, o.y - y) < 90) return false;
    for (const n of nodes) if (n.t === 0 && !n.cleared && Math.hypot(n.x - x, n.y - y) < 30) return false;
    if (x > 1260 && y > 1480) return false;
    if (x > 1440 && ((y > 740 && y < 900) || (y > 1210 && y < 1370))) return false;
    return true;
  };
  const push = (x: number, y: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (out.length < HERB.count && ok(x, y)) out.push({ x, y });
  };
  const nearTrees = Math.ceil(HERB.count * 0.45);
  const meadow = Math.ceil(HERB.count * 0.3);
  if (trees.length > 0) {
    const step = Math.max(1, Math.floor(trees.length / nearTrees));
    for (let j = 0; j < nearTrees * 3 && out.length < nearTrees; j++) {
      const t = trees[(j * step + 7 + Math.floor(j / nearTrees)) % trees.length];
      push(t.x - 36 - (j % 3) * 6, t.y + 26 + (j % 2) * 8);
    }
  }
  for (let j = 0; j < meadow * 12 && out.length < nearTrees + meadow; j++) {
    push(180 + ((j * 379 + 91) % 1240), 180 + ((j * 613 + 47) % 1240));
  }
  for (let j = 0; j < 80 && out.length < HERB.count; j++) {
    const along = 140 + ((j * 211) % 1320);
    const side = j % 4;
    if (side === 0) push(along, 96);
    else if (side === 1) push(along, 1500);
    else if (side === 2) push(96, along);
    else push(1500, along);
  }
  return out;
}
export function captivePos(id: number, cell: number, chapter = 0): { x: number; y: number } {
  // с главы 24 пленные сидят в клетках крепости: 3 внешние, 4 внутренние; раньше - у запертой крепости на острове
  const c = cell === 1 ? FOX_ISLE.zones[0] : cell === 2 ? FOX_ISLE.zones[1] : chapter >= 24 ? (cell === 4 ? FORT.cagesInner : FORT.cagesOuter) : FOX_ISLE.fortress;
  const a = (id * 2.399963) % (Math.PI * 2);
  const r = 22 + ((id * 37) % 40);
  return { x: Math.round(c.x + Math.cos(a) * r), y: Math.round(c.y + Math.sin(a) * r * 0.7) };
}
export function waitPos(id: number): { x: number; y: number } {
  const a = (id * 2.399963) % (Math.PI * 2);
  const r = 18 + ((id * 29) % 50);
  return { x: Math.round(FOX_ISLE.safe.x + Math.cos(a) * r), y: Math.round(FOX_ISLE.safe.y + 14 + Math.sin(a) * r * 0.5) };
}
export function bedStage(crop: number, grown: number): number {
  if (!crop) return 0;
  const k = grown / GARDEN.growMs[crop];
  return k >= 1 ? 4 : k >= 0.5 ? 3 : k >= 0.15 ? 2 : 1;
}
/** Постройки и жители острова лисиц (только вид; на сервере нет): координаты зданий поселения. */
export const FOX_TOWN = {
  houses: [[1460, 2880], [1540, 2840], [1680, 2860], [1700, 2960], [1330, 2900], [1450, 2980]] as readonly (readonly [number, number])[],
  stalls: [[1560, 2900], [1620, 2890], [1690, 2930], [1550, 2990]] as readonly (readonly [number, number])[],
  storages: [[1700, 3030], [1640, 3060]] as readonly (readonly [number, number])[],
  towers: [[1390, 2800], [1760, 2800], [1330, 3150], [1760, 3120]] as readonly (readonly [number, number])[],
  paths: [[[1500, 2740], [1500, 2860], [1580, 2930], [1580, 3040], [1560, 3160]], [[1500, 2860], [1400, 2960], [1390, 3040]], [[1500, 2800], [1420, 2790], [1330, 2860]]] as readonly (readonly (readonly [number, number])[])[],
} as const;

/** Глава 23-25 (зеркало kingdom.config сервера; здесь только то, что нужно клиенту для вида, подсказок и интерфейса). */
export const FOREST = { territory: 8, entry: { x: 1500, y: 3520 }, cave: { x: 1540, y: 3950 } } as const;
export const BEAR = { radius: 34, swipeRange: 88, chargeDist: 370, slamRadius: 135 } as const;
export const FORT = {
  territory: 9,
  yard: { x0: 1296, y0: 4266, x1: 1804, y1: 4496 },
  court: { x0: 1296, y0: 4544, x1: 1804, y1: 4774 },
  gate: { x: 1550, y: 4520, half: 52, reach: 140, wallHalf: 14 },
  cagesOuter: { x: 1370, y: 4400, r: 60 },
  cagesInner: { x: 1740, y: 4660, r: 60 },
  freeReach: 70,
  arena: { x: 1550, y: 4655 },
  courtY: 4560,
} as const;
export const FORT_BIT = { yard: 1, gate: 2, cages: 4, court: 8, home: 16 } as const;
export const KING = { radius: 32, hp: 150 } as const;
/** Виды лис: 2 патруль, 3 стражник, 4 тюремщик, 5 щитовик, 6 лучник, 7 элита. */
export const FOX_HP: Record<number, number> = { 2: 6, 3: 8, 4: 10, 5: 12, 6: 6, 7: 22 };

/** Костёр, казан, приготовление пищи (зеркало CAMP и RECIPES сервера). */
export const CAMP = {
  max: 5,
  cost: { w: 5, s: 3 } as Record<string, number>,
  reach: 96,
  ahead: 58,
  minGap: 110,
  fuelPerWoodMs: 180_000,
  fuelMaxMs: 1_800_000,
  potCost: { i: 5, w: 2 } as Record<string, number>,
  readyMax: 6,
  sitRadius: 40,
} as const;
export const POT_CODE = "z";
export const FISH_CODES: readonly string[] = ["k", "o", "g"];
export interface RecipeDef {
  id: number;
  code: string;
  needsPot: boolean;
  ms: number;
  heal: number;
  inputs: readonly { codes: readonly string[]; n: number }[];
}
export const RECIPES: readonly RecipeDef[] = [
  { id: 0, code: "j", needsPot: false, ms: 10_000, heal: 2, inputs: [{ codes: FISH_CODES, n: 1 }] },
  { id: 1, code: "m", needsPot: true, ms: 15_000, heal: 3, inputs: [{ codes: FISH_CODES, n: 1 }, { codes: ["q"], n: 1 }] },
  { id: 2, code: "x", needsPot: true, ms: 25_000, heal: 5, inputs: [{ codes: FISH_CODES, n: 2 }, { codes: ["t"], n: 1 }, { codes: ["v"], n: 1 }, { codes: ["q"], n: 1 }] },
];

/** Съедобный код склада для цели `have` «еда» (зеркало isFoodCode сервера): вода не считается. */
export const isFoodCode = (code: string): boolean => code !== "q" && (code in NEEDS.foodGain || code in FRUIT_HEAL);

/**
 * Сюжетные диалоги (зеркало DIALOGS сервера). Диалог = флаг королевства с тем же id. Тексты: kingdom.dialogs.<key>.name и kingdom.dialogs.<key>.<n> (n = 1..lines).
 * Новые диалоги - только в конец и сразу на сервере.
 */
export interface DialogDef {
  id: number;
  key: string;
  speaker: string;
  lines: number;
}
export const DIALOGS: readonly DialogDef[] = [
  { id: 0, key: "traveler", speaker: "traveler", lines: 4 },
  { id: 1, key: "mineEnter", speaker: "traveler", lines: 3 },
  { id: 2, key: "bearDown", speaker: "traveler", lines: 3 },
  { id: 3, key: "neighbors", speaker: "traveler", lines: 4 },
  { id: 4, key: "henMeet", speaker: "king-hen", lines: 4 },
  { id: 5, key: "henProblems", speaker: "king-hen", lines: 4 },
  { id: 6, key: "henPact", speaker: "king-hen", lines: 4 },
  { id: 7, key: "henLegend", speaker: "king-hen", lines: 4 },
  { id: 8, key: "ancientDecipher", speaker: "ancient", lines: 5 },
  { id: 9, key: "ancientTemple", speaker: "ancient", lines: 3 },
  { id: 10, key: "ancientEnd", speaker: "traveler", lines: 4 },
  { id: 11, key: "templeEntry", speaker: "ancient", lines: 2 },
  { id: 12, key: "templeHall", speaker: "ancient", lines: 2 },
  { id: 13, key: "ancientFinale", speaker: "traveler", lines: 5 },
  { id: 14, key: "farewell", speaker: "traveler", lines: 4 },
  { id: 15, key: "horizon", speaker: "traveler", lines: 4 },
  /** Глава 41: шторм разбил корабль, королевство выброшено на остров. */
  { id: 16, key: 'isleStorm', speaker: 'traveler', lines: 4 },
  /** Глава 42: лагерь выживших найден. */
  { id: 17, key: 'isleCamp', speaker: 'traveler', lines: 4 },
  /** Глава 50: сигнал замечен, плот готов. */
  { id: 18, key: 'isleRescue', speaker: 'traveler', lines: 4 },
  { id: 19, key: 'warrenArrive', speaker: 'traveler', lines: 4 },
  { id: 20, key: 'warrenQueen', speaker: 'traveler', lines: 4 },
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

// ------------------------------------------------------------------------------------------------ интерьерные зоны (зеркало kingdom.config.ts / kingdom.interior.ts)

export interface InteriorSection {
  id: number;
  walk: readonly Rect[];
  open: null | { kind: "trigger"; x: number; y: number; r: number } | { kind: "inspect"; point: number } | { kind: "all"; points: readonly number[] };
  gates?: readonly { rect: Rect; point: number }[];
  checkpoint: { x: number; y: number };
  reverb: number;
}
export interface InteriorPoint {
  id: number;
  section: number;
  x: number;
  y: number;
  r: number;
  kind: string;
}
export interface InteriorDef {
  id: number;
  key: string;
  chapter: number;
  entrance: { x: number; y: number; r: number; out: { x: number; y: number } };
  spawn: { x: number; y: number };
  exit: { x: number; y: number; r: number };
  sections: readonly InteriorSection[];
  points: readonly InteriorPoint[];
  light: number;
  dark: number;
  reach: number;
  needs?: "templeOpen" | "gateOpen";
  /** Зона внутри другой зоны (тайный архив в храме): вход в координатах родителя. */
  parent?: number;
}
export const INTERIOR_MAX = 8;
/** Остров потерпевших (зеркало ISLE сервера). */
export const ISLE = { zone: 4, x: 11300, storm: 16, first: 41, last: 50, beacons: [23, 21, 24, 22] as readonly number[] } as const;
/** Зона -> главы, в которые сюжет держит игрока внутри (выход закрыт; зеркало STORY_ZONES сервера). */
export const STORY_RANGES: Record<number, readonly [number, number]> = { 18: [181, 190], 17: [171, 180], 16: [161, 170], 15: [151, 160], 14: [141, 150], 13: [131, 140], 12: [121, 130], 11: [111, 120], 10: [101, 110], 9: [91, 100], 8: [81, 90], 7: [71, 80], 6: [61, 70], 4: [41, 50], 5: [51, 60] };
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
  // Глава 31: тайный архив за скрытой дверью храма (зеркало сервера).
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
    // Глава 11 «Кораблекрушение» (41-50): зеркало сервера.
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

/** Зеркало SECRET сервера: секретная ветка «Алмазные врата». */
export const SECRET = {
  gate: { x: 3066, y: 520, r: 86, territory: 5 },
  tree: { x: 1330, y: 3760, r: 52, hp: 26, territory: 8 },
  rock: { x: 2960, y: 1180, r: 46, hp: 20, territory: 6 },
  fish: { x: 520, y: 1655, r: 96, castR: 150 },
  clear: { gate: 130, object: 70, path: 46 },
  path: [[2890, 530], [2950, 512], [3000, 522], [3046, 520]] as readonly (readonly [number, number])[],
  fenceGap: 92,
  reach: 120,
  sanctum: 2,
  arena: { x0: 9990, y0: 810, x1: 10310, y1: 1300 },
  center: { x: 10150, y: 1055 },
  spawn: { x: 10210, y: 1055 },
  chest: { x: 10290, y: 1055 },
  loot: { M: 15, B: 30, i: 100, s: 150 },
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


export const CAVE_MOB = {
  hpSolo: 0.7,
  respawnMs: 45_000,
  rat: { hp: 4, speed: 118, aggro: 250, leash: 420, biteRange: 30, biteMs: 1000, dmg: 1, radius: 14 },
  bat: { hp: 3, speed: 150, aggro: 320, leash: 520, biteRange: 26, biteMs: 1500, dmg: 1, radius: 12, swoopMs: 1100 },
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
export const CAVE_BEAR = {
  hp: 180,
  hpSolo: 0.7,
  speed: 60,
  enrageSpeedMul: 1.3,
  radius: 36,
  home: { x: 6200, y: 540 },
  wake: 300,
  bounds: { x0: 5780, y0: 290, x1: 6420, y1: 770 },
  enrageFrac: 0.5,
  roarMs: 1200,
  firstMs: 2000,
  swipe: { range: 96, arc: 1.8, windupMs: 700, dmg: 3, everyMs: [0, 2600, 2000] as readonly number[] },
  charge: { windupMs: 1000, dist: 340, ms: 420, width: 54, dmg: 3, everyMs: [0, 9500, 7000] as readonly number[], minDist: 150 },
  rocks: { radius: 62, windupMs: 1100, dmg: 2, count: [0, 3, 5] as readonly number[], soloMax: 3, everyMs: [0, 11000, 7500] as readonly number[] },
  resetHealPerSec: 0.1,
} as const;

/** Состояние зоны: [маска открытых участков, маска осмотренных точек]. */
export type ZoneState = [number, number];
const ZONE_MARGIN = 4;
export const freshZones = (): ZoneState[] => INTERIORS.map(() => [1, 0] as ZoneState);
export const fullMasks = (def: InteriorDef): ZoneState => [(1 << def.sections.length) - 1, (1 << def.points.length) - 1];
/** Всё, по чему ходят в участке: залы и проходы за потайными плитами (`gates`). */
const floorOf = (s: InteriorDef["sections"][number]): readonly Rect[] => (s.gates ? [...s.walk, ...s.gates.map((g) => g.rect)] : s.walk);
/** Зона, в которой лежит точка (-1 - снаружи). */
export function interiorAt(x: number, y: number): number {
  // вызывается много раз за кадр, а почти всегда - снаружи: сначала общая рамка всех зон, без перебора и выделения памяти
  const zones = (zoneFloors ??= buildZoneFloors());
  if (x < zones.x0 || x > zones.x1 || y < zones.y0 || y > zones.y1) return -1;
  for (const [id, r] of zones.list) if (x >= r.x0 - ZONE_MARGIN && x <= r.x1 + ZONE_MARGIN && y >= r.y0 - ZONE_MARGIN && y <= r.y1 + ZONE_MARGIN) return id;
  return -1;
}
let zoneFloors: (Rect & { list: readonly (readonly [number, Rect])[] }) | null = null;
function buildZoneFloors() {
  const list = INTERIORS.flatMap((d) => d.sections.flatMap((s) => floorOf(s).map((r) => [d.id, r] as const)));
  return {
    list,
    x0: Math.min(...list.map(([, r]) => r.x0)) - ZONE_MARGIN,
    x1: Math.max(...list.map(([, r]) => r.x1)) + ZONE_MARGIN,
    y0: Math.min(...list.map(([, r]) => r.y0)) - ZONE_MARGIN,
    y1: Math.max(...list.map(([, r]) => r.y1)) + ZONE_MARGIN,
  };
}
export function interiorWalk(chapter: number, zones: readonly (readonly number[])[]): Rect[] {
  const out: Rect[] = [];
  for (const d of INTERIORS) {
    if (d.chapter > chapter) continue;
    const open = zones[d.id]?.[0] ?? 1;
    const seen = zones[d.id]?.[1] ?? 0;
    // зона за секретными вратами: проходима только когда врата открыты (бит 2 маски участков - «врата открыты»)
    if (d.needs === "gateOpen" && !(open & 2)) continue;
    for (const s of d.sections) {
      if (s.id !== 0 && !(open & (1 << s.id))) continue;
      for (const r of s.walk) out.push({ ...r });
      for (const gate of s.gates ?? []) if (seen & (1 << gate.point)) out.push({ ...gate.rect });
    }
  }
  return out;
}
export function checkpointOf(def: InteriorDef, open: number): { x: number; y: number } {
  let cp = def.sections[0].checkpoint;
  for (const s of def.sections) if (s.id === 0 || (open >> s.id) & 1) cp = s.checkpoint;
  return cp;
}
export function sectionAt(def: InteriorDef, x: number, y: number): number {
  for (const s of def.sections) for (const r of floorOf(s)) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return s.id;
  return -1;
}
export function explored(def: InteriorDef, st: readonly number[]): boolean {
  const f = fullMasks(def);
  return ((st[0] ?? 0) & f[0]) === f[0] && ((st[1] ?? 0) & f[1]) === f[1];
}

// ------------------------------------------------------------------------------------------------ глава 28: королевство курочек (зеркало HEN сервера)

export const HEN = {
  territory: 11,
  chapter: 28,
  king: { x: 4040, y: 1592, r: 140 },
  reach: 30,
  center: { x: 3820, y: 1690 },
  safe: { x: 3990, y: 1640 },
  need: { w: 200, s: 150, f: 150, i: 30 } as Record<HenRes, number>,
  repairs: [
    { id: 0, x: 3950, y: 1872, r: 100 },
    { id: 1, x: 3590, y: 1680, r: 100 },
    { id: 2, x: 3870, y: 1752, r: 100 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  repair: { ms: 3000, cost: { w: 10, s: 5 } as Record<string, number> },
  defense: {
    waves: [3, 4, 5] as readonly number[],
    prepMs: 6000,
    gapMs: 8000,
  },
  spawns: [
    { x: 3860, y: 1370 },
    { x: 4130, y: 1930 },
    { x: 3740, y: 1990 },
  ] as readonly { x: number; y: number }[],
} as const;
export const HEN_RES: readonly HenRes[] = ["w", "s", "f", "i"];
export const HEN_GIVE_MAX = 500;

// ------------------------------------------------------------------------------------------------ глава 29: древний остров (зеркало ANCIENT сервера)

export const ANCIENT = {
  territory: 12,
  chapter: 29,
  reach: 30,
  safe: { x: 4500, y: 1700 },
  pickLevel: 1,
  clearMs: 2200,
  rubble: [
    { id: 0, x: 4495, y: 1425, r: 44 },
    { id: 1, x: 4535, y: 1415, r: 44 },
    { id: 2, x: 4578, y: 1428, r: 44 },
    { id: 3, x: 4508, y: 1462, r: 44 },
    { id: 4, x: 4552, y: 1455, r: 44 },
    { id: 5, x: 4592, y: 1470, r: 44 },
    { id: 6, x: 4540, y: 1492, r: 44 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  tablets: [
    { id: 0, x: 4540, y: 1380 },
    { id: 1, x: 4745, y: 1968 },
    { id: 2, x: 4680, y: 1730 },
  ] as readonly { id: number; x: number; y: number }[],
  gears: [
    { id: 0, x: 4560, y: 1860, r: 46 },
    { id: 1, x: 4940, y: 1930, r: 46 },
    { id: 2, x: 5120, y: 1890, r: 46 },
  ] as readonly { id: number; x: number; y: number; r: number }[],
  machine: { x: 4690, y: 1900, r: 90 },
  discs: {
    symbols: 6,
    start: [0, 0, 0, 0] as readonly number[],
    solution: [3, 1, 4, 2] as readonly number[],
    at: [{ x: 5000, y: 1680 }, { x: 5045, y: 1680 }, { x: 5090, y: 1680 }, { x: 5135, y: 1680 }] as readonly { x: number; y: number }[],
    r: 34,
  },
  plates: {
    order: [2, 0, 4, 1, 3] as readonly number[],
    at: [{ x: 4690, y: 1545 }, { x: 4755, y: 1515 }, { x: 4830, y: 1505 }, { x: 4905, y: 1515 }, { x: 4970, y: 1545 }] as readonly { x: number; y: number }[],
    r: 30,
  },
  altar: { x: 5075, y: 1780, r: 80 },
  plaza: { x: 4680, y: 1730, awake: 150, ring: 110 },
  guards: {
    hpSolo: 0.7,
    kinds: [3, 2, 3, 3, 2, 3] as readonly number[],
    sentinel: { hp: 6, speed: 138, aggro: 330, leash: 560, hitRange: 28, hitMs: 1100, dmg: 1, radius: 13 },
    golem: { hp: 14, speed: 62, aggro: 330, leash: 560, hitRange: 46, hitMs: 1700, windupMs: 650, dmg: 2, radius: 22 },
  },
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
export function guardSpot(i: number): { x: number; y: number } {
  const P = ANCIENT.plaza;
  const a = 0.5 + (i * Math.PI * 2) / ANCIENT.guards.kinds.length;
  return { x: Math.round(P.x + Math.cos(a) * P.ring), y: Math.round(P.y + Math.sin(a) * P.ring) };
}
export function guardCount(solo: boolean): number {
  const n = ANCIENT.guards.kinds.length;
  return solo ? Math.max(1, Math.ceil(n * SOLO_MUL)) : n;
}
export const ANCIENT_TABLETS = 3;
export const ANCIENT_TABLETS_MASK = 7;
export const TEMPLE_BODY = { x0: 4720, y0: 1325, x1: 4940, y1: 1420, gateHalf: 38 } as const;
export function discsSolved(d: readonly number[]): boolean {
  return ANCIENT.discs.solution.every((v, i) => d[i] === v);
}
export function plateAt(x: number, y: number): number {
  const P = ANCIENT.plates;
  for (let i = 0; i < P.at.length; i++) if (Math.hypot(x - P.at[i].x, y - P.at[i].y) <= P.r) return i;
  return -1;
}
export const ANCIENT_GEARS_MASK = (1 << ANCIENT.gears.length) - 1;
export const ANCIENT_RUBBLE_MASK = (1 << ANCIENT.rubble.length) - 1;
export const ANCIENT_POINTS_MASK = (1 << ANCIENT.points.length) - 1;

/** Есть ли с этого места связь с общим складом: по мостам от дома - да, на морских островах - только рюкзак (зеркало сервера). */
export function storeLinkedAt(x: number, y: number): boolean {
  let t: TerritoryDef | undefined = TERRITORIES.find((d) => x >= d.rect.x0 && x <= d.rect.x1 && y >= d.rect.y0 && y <= d.rect.y1)
    ?? TERRITORIES[LANDINGS.find((l) => { const r = landingGeom(l).walk; return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; })?.territory ?? 0];
  while (t?.bridge) t = TERRITORIES[t.bridge.from];
  return !t || t.id === 0;
}
