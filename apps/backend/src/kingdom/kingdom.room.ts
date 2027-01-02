import { KingdomWeather, type SavedWeather, type WeatherKind } from './kingdom.weather';
import { inFair } from './kingdom.fair';
import { SLEIGH } from './kingdom.sleigh';
import { TREE, VALLEY, Winter, inPlaza, inValley, type PersistedWinter, type WinterHost, type WinterResult } from './kingdom.winter';
import { ACT, CARPET, MUSIC, SWING, SWING_SIT, funBit, type CarpetPhase, type FunId, type Swing } from './kingdom.fun';
import { chapterStatsOf, cleanDates, cleanRuns, totalPlayOf, type ChapterDates, type ChapterRun, type ChapterStats } from './kingdom.playtime';
import { SEA, CAMP, POT_CODE, RECIPES, type RecipeDef } from './kingdom.config';
import { HELPER_SITE, KingdomHelper, type HelperHost, type HelperSave } from './kingdom.helper';
import { birdAt, BIRDS, EAGLE, EAGLE_CARRY, EAGLE_DIVE, EAGLE_DOWN, EAGLE_IN, EAGLE_LEAVE, Flocks, type Bird, type Eagle } from './kingdom.birds';
import { planSpend, storeLinked, type CostList } from './kingdom.funds';
import { TRADE_CURRENCY, TRADE_GOODS, TRADE_MAX_QTY, TRADE_N, TRADE_SELLABLE, tradeInStock, tradePeriodOf } from './kingdom.trade';
import { shipLand, FOREST_TRAIL } from './kingdom.map';
import { Expedition, type ExHost, type PersistedEx, ROUTE, SQ, PO, PQ } from './kingdom.expedition';
import { DIVE, Rescue, screenDir } from './kingdom.rescue';
import { SQUID, SquidFight } from './kingdom.squid';
import { PIRATES, PirateFight, type PirateEvent } from './kingdom.pirates';
import { RABBIT_SHIP } from './kingdom.block3';
import { MAZE, Warren, WARREN_OPS, WARREN_POINTS, WARREN_ZONE, type PersistedWarren, type WarrenEvent, type WarrenOp } from './kingdom.warren';
import { CAFE_LAYOUT } from './kingdom.cafe.layout';
import { CafeKitchen } from './kingdom.cafe.stations';
import { RACE, type TrialEvent } from './kingdom.warren.trials';
import { CAFE, Cafe, type PersistedCafe } from './kingdom.cafe';

/** Последняя подглава Королевства кроликов: дальше - только после выхода на юг. */
const WARREN_LAST = 60;

/** Первая подглава следующей территории -> территория, которую после финала стоит увидеть изменившейся. */
const LINGER: Readonly<Record<number, number>> = { 71: 6, 81: 7, 91: 8 };
/** Точка главы 16, где выдают морской дар. */
const SEA_GIFT_POINT = 29;
const RESPAWN_GRACE_MS = 2_500;
import { freshPrison, Prison, PRISON, PRISON_OPS, type PrisonEvent, type PrisonOp } from './kingdom.prison';
import { ShipBuild, type PersistedShip, type ShipHost, type ShipResult } from './kingdom.ship';
import { ShipNav, BERTH_H, BERTH_X, BERTH_Y, angDiff, type NavHost, type NavResult } from './kingdom.sail';
import { Shipyard, type PersistedYard, type YardHost, type YardResult } from './kingdom.yard';
import { DINGHY, DIVE_GEAR, ROUTE_ZONES, SHIP, TROPHY, SHIP_CODES, SHIPWRIGHT_JOB } from './kingdom.block2';
import { Passage, Storm, STORM } from './kingdom.storm';
import { isAchievement, type AchievementId } from './kingdom.achievements';
import { PRODUCTION_CAMPAIGN, availableEnd, bigRangeOf, blockOf, campaignView, chapterDefOf, endForSaved, publishedEnd, reachedUnpublished, noBackpayOf, REWARD_REVISION, type CampaignRegistry, type CampaignView } from './kingdom.campaign';
import { BAY, BEAR, BEAR_CUBS, FOE_SHOT_RADIUS, FOREST, FORT, FORT_BIT, FOX_FORT, KING } from './kingdom.config';
import {
  BOSS,
  BARRACKS_HOUSING,
  BOSS_CHAPTER,
  GUARD,
  LAIR,
  LAIRS,
  RAID,
  SIEGE,
  STRUCT_HP,
  STRUCT_REPAIR,
  WOLF_TYPES,
  lairForChapter,
  type WolfKind,
  type TargetClass,
  CHAPTERS,
  FRUIT_HEAL,
  MARKET,
  POP,
  marketGet,
  KINGDOM,
  MAX_LEVEL,
  maxLevelOf,
  STORAGE_BAG_LEVELS,
  ALPHA,
  TRAP,
  BOAT,
  BOAT_CLEARANCE,
  BOAT_BERTHS,
  BOAT_DOCK,
  BOATS,
  FOX_BERTHS,
  FOX_PIER,
  PIER,
  LANDING,
  RETIRED_LANDINGS,
  RIVER,
  BOW,
  SHIELD,
  WINGS,
  GEAR_BOW,
  GEAR_SHIELD,
  GEAR_ARMOR,
  ARMOR,
  WOLF_WOOL,
  ARROW_CODE,
  ARMORY,
  APOTHECARY,
  APOTHECARY_SITE,
  TOWNHALL_SITE,
  SMELTER,
  SMELTER_SITE,
  MOUNTAIN,
  GOLD,
  GOLD_MAX_SPOTS,
  goldSpots,
  type GoldSpot,
  DIALOGS,
  DIALOG_MASK,
  DIALOG_TRAVELER,
  DIALOG_MINE_ENTER,
  DIALOG_BEAR_DOWN,
  DIALOG_NEIGHBORS,
  DIALOG_HEN_MEET,
  DIALOG_HEN_PROBLEMS,
  DIALOG_HEN_PACT,
  DIALOG_HEN_LEGEND,
  DIALOG_ANCIENT_DECIPHER,
  DIALOG_ANCIENT_TEMPLE,
  DIALOG_ANCIENT_END,
  ANCIENT,
  ANCIENT_TABLETS_MASK,
  ANCIENT_GEARS_MASK,
  ANCIENT_RUBBLE_MASK,
  ANCIENT_POINTS_MASK,
  MINE_ENTRANCE,
  TEMPLE_ENTRANCE,
  TEMPLE_ZONE,
  TEMPLE_ARENA,
  TEMPLE_BOSS_BIT,
  TEMPLE_CROWN_POINT,
  TEMPLE_FINAL_LOOT,
  TEMPLE_GUARDIAN,
  DIAMOND_GUARDIAN,
  SECRET,
  SECRET_KEY_TREE,
  SECRET_KEY_FISH,
  SECRET_KEY_ROCK,
  SECRET_KEYS_ALL,
  TEMPLE_WARD_FIRST,
  TEMPLE_WARD_MASK,
  BOSS_SPAWN,
  BOSS_ARENA,
  TEMPLE,
  TEMPLE_PERIOD,
  TEMPLE_PITS,
  TEMPLE_CHESTS,
  TEMPLE_GUARDS,
  templeGuardCount,
  pitAt,
  TEMPLE_TRAPS,
  trapState,
  discsSolved,
  plateAt,
  guardSpot,
  guardCount,
  HEN,
  HEN_RES,
  HEN_GIVE_MAX,
  type HenRes,
  INTERIORS,
  ISLE,
  CAVE_MOB,
  CAVE_BEAR,
  STORE_BUILT,
  BIGPIER_SITE,
  SHIPYARD_SITE,
  SHIPSTORE_SITE,
  isFoodCode,
  siteCostCodes,
  HERB,
  MEDICINES,
  MEDICINE_HEAL,
  DOCK_SITE,
  CART,
  CART_LEVELS,
  CART_MAX_LEVEL,
  CART_TAKE_LEVEL,
  cartCapOf,
  CHEST,
  CLUES,
  FISH,
  ROD,
  NEEDS,
  CHAT,
  EMOTES,
  FERRY,
  FOX_ISLE,
  GARDEN,
  GARDEN_SITE,
  gardenBedsOf,
  MUSH,
  prodCode,
  JOBS,
  jobSlots,
  WELL,
  WELL_SITE,
  WATER_CODE,
  CLOCK,
  STORAGE_MAX_LEVEL,
  CLOCK_START_MS,
  hourOf,
  dayOf,
  isMarketOpen,
  isNightHour,
  MAX_VILLAGERS,
  HOUSE_REST_COOLDOWN_MS,
  PRODUCTION,
  RES_CODE,
  SOLO,
  scaled,
  SITES,
  SOLID_RADIUS,
  SPAWN,
  STOCK_CAP,
  STORAGE_CAP,
  ADVANCED_CHAPTER,
  NECKBELL,
  siteMaxLevel,
  STORE_RES,
  TERRITORIES,
  TOOLS,
  TOWER,
  towerRange,
  WOLF_SPAWNS,
  upgradeCost,
  type GoalDef,
  type HaveRes,
  type KingdomMode,
  type ResType,
  type SiteDef,
} from './kingdom.config';
import { bedPos, bedStage, herbSpots, mushroomSpots } from './kingdom.island';
import { RESOURCES, findSpot, fixedSpotOk, lootSpotOk, misplacedNode, onRoad, onGarden } from './kingdom.resources';
import { STORY_TALK } from './kingdom.talk';
import { BIG_HP, storyOfChapter, storyOfZone, type StoryZone, type WaveRule } from './kingdom.story';
import { CORAL_ARMOR, FIRE_ARMOR, HERBALIST } from './kingdom.swamp.gear';
import { Breath, type PersistedBreath } from './kingdom.breath';
import { OATH, Oath, OATH_POINTS, OATH_UNDER, OATH_ZONE, type OathActor, type OathEvent, type PersistedOath } from './kingdom.oath';
import { DEEP, Deep, DEEP_POINTS, DEEP_ZONE, type DeepActor, type DeepEvent, type PersistedDeep } from './kingdom.deep';
import { BOG, fogBanks, Swamp, SWAMP_POINTS, SWAMP_ZONE, type BogActor, type BogEvent, type BogItem, type PersistedBog } from './kingdom.swamp';
import { checkpointOf, cleanZone, explored, freshZones, interiorAt, sectionAt, type ZoneState } from './kingdom.interior';
import { cartPositionClear, cartPusherPoint, cartPace, moveCart, generateMap, rng, guardPatrol, hedgeWalk, insideRects, landingGeom, lairRoute, moveWithin, moveFlying, nodeActive, openLandings, residentPos, shipwrightPos, shipDeckLocal, shipDeckRects, deckToWorld, worldToDeck, territoryAt, walkRects, boatObstacles, boatPath, boatPositionClear, inWater, moveBoat, nearestWater, nearestWalk, type GameMap, type MapNode, type NodeKind } from './kingdom.map';
import type { Rect } from './kingdom.config';

const RETIRED_LANDING_GEOMETRY = RETIRED_LANDINGS.map((landing) => ({
  ...landingGeom(landing),
  territory: landing.territory,
}));

/**
 * Чиста симуляція однієї кімнати «Королівства» (без сокетів і БД): тік 10 Hz, два слоти гравців, вузли ресурсів, будівельні
 * майданчики (побудова й покращення до 3 рівня), виробництво, вежі, вовки й вожак. Сервер авторитетний: клієнт шле лише намір руху,
 * усе інше (добування, здача, удар, укус) - автоматично тут. Глави 1-6 + «кампанію пройдено» (chapter = 7).
 */

const CODE_TO_RES: Record<string, ResType> = { w: 'wood', s: 'stone', f: 'food', i: 'iron' };
const TOOL_COUNT = TOOLS.names.length;
const BELL_COOLDOWN = 15_000;
const BENCH = { max: 10, cost: 5, reach: 115, ahead: 76, radius: 54 };
type Bench = [id: number, x: number, y: number, rotation: number];
const TORCH_COST = { w: 3, l: 1 };
const GEAR_TORCH = 4;
const GEAR_BELL = 8;
const SAWMILL_SITE = SITES.findIndex((site) => site.type === 'sawmill');
const SWORD = 0;
const AXE = 1;
const PICK = 2;
const BAG = 3;

/** Результат `use`: ok - зроблено; bad - некоректний запит; far - далеко; poor - не вистачає ресурсів на складі; cap - склад/рюкзак повні; none - нема що переносити; cooldown; locked - не відкрито/не збудовано/глава. */
export type UseResult = 'ok' | 'bad' | 'far' | 'poor' | 'cap' | 'none' | 'cooldown' | 'locked' | 'closed' | 'guard' | 'noammo' | 'held' | 'stock' | 'tool' | 'lvl' | 'carry' | 'spot' | 'busy' | 'anchor' | 'ramp' | 'speed' | 'angle' | 'blocked';
export type Tools = [number, number, number, number];
const RES_OF_NODE: Partial<Record<NodeKind, ResType>> = { tree: 'wood', rock: 'stone', bush: 'food', ore: 'iron' };
const STORAGE_SITE = 1;
const FORGE_SITE = 6;
const CASTLE_SITE = 9;
const BARRACKS_SITE = 13;
const STATS_EVERY_MS = 500;
/** Кампания первого блока: используется там, где комнаты нет (карточка сохранения). В комнате конец кампании - `campaignEnd`. */
/** Фруктовые узлы: вид -> код плода. */
const FRUIT_OF_NODE: Partial<Record<NodeKind, string>> = { apple: 'a', pear: 'p', berry: 'b' };
/** Что можно обменивать на рынке (и в каких главах открыто хранение). */
const MARKET_CODES = Object.keys(MARKET.value);
/** Здания, которые производят только с работниками нужной профессии (без них стоят). */
const WORK_ONLY = ['dock', 'garden', 'storage', 'forge'];
/** Здания бухты: не входят в список рабочих мест обычных жителей (корабелы работают у верфи сами, см. `shipwrightPos`). */
const BAY_TYPES: readonly string[] = ['bigpier', 'shipyard', 'shipstore'];

/** Ковёр-самолёт: `until` - конец приглашения, `end` - конец полёта, `to` - точка посадки. */
export interface Carpet {
  owner: string;
  guest: string;
  pilot: string;
  x: number;
  y: number;
  ang: number;
  vx: number;
  vy: number;
  phase: CarpetPhase;
  at: number;
  until: number;
  end: number;
  to: [number, number];
  from: [number, number];
  ask: boolean;
}

export interface Player {
  uid: string;
  name: string;
  skin: number;
  /** Покупки магазина (не сохраняются в комнате, приходят при входе): множитель скорости и телосложение. */
  speedMul: number;
  body: number;
  x: number;
  y: number;
  ang: number;
  /** Намір руху: сила 0..1. */
  pw: number;
  /** Рюкзак: стек кодів ресурсів (останній - зверху). */
  carry: string[];
  online: boolean;
  stunUntil: number;
  /** До этого времени новый урон не проходит. */
  invulnUntil: number;
  /** Орёл несёт игрока (id орла); 0 - нет. */
  held?: number;
  /** Игрок падает из когтей: когда коснётся земли и разобьётся ли. */
  fallAt?: number;
  fallDies?: boolean;
  /** До этого времени орёл эту овечку не выбирает. */
  eagleSafeAt?: number;
  gatherAt: number;
  deliverAt: number;
  attackAt: number;
  /** Здоров'я в половинках сердець; 0 - загинула (оживає на точці появи). */
  hp: number;
  /** Коли оживе (0 - жива). */
  deadUntil: number;
  /** Когда игрок последний раз показал эмоцию (мс симуляции). */
  emoteAt: number;
  /** Когда попугай игрока в последний раз говорил (для напарника). */
  parrotAt?: number;
  /** Лодка: 0 на суше, 1 пилот, 2 пассажир. */
  boat: number;
  /** На палубе идущего корабля: положение (v поперёк, u от кормы) в координатах корабля; мир считается от положения корабля. */
  deck: boolean;
  lv: number;
  lu: number;
  cart: 0 | 1 | 2;
  /** id несомого сундука (0 - ничего не несёт). Не сохраняется. */
  chest: number;
  /** Второй сундук: только у крепкого телосложения и только когда есть первый. */
  chest2: number;
  /** Колокольчик на шее (сам предмет - бит GEAR_BELL). Сигнал местоположения: до какого времени активен и когда можно снова. */
  bellOn: boolean;
  bellUntil: number;
  bellCdAt: number;
  askCdAt: number;
  /** Рыбалка: 1 ждёт поклёвку, 2 поклёвка (подсекай до until); точка заброса. */
  fish: { st: number; at: number; until: number; x: number; y: number } | null;
  hurtAt: number;
  regenAt: number;
  /** Меч в руке: без него не бьёт (ни кнопкой, ни автоударом). Не сохраняется: при входе меч всегда в руке. */
  armed: boolean;
  /** Коли востаннє приходив ввід (мс кімнати). */
  inAt: number;
  /** Коли знову можна відпочити в домі (мс кімнати); не зберігається. */
  restAt: number;
  /** id лодки, в которой сидит игрок (0 - не в лодке). */
  boatId: number;
  /** Оружие в руке: 0 меч, 1 лук. */
  weapon: number;
  /** Снаряжение (биты GEAR_*), стрелы в колчане. Личное, сохраняется. */
  gear: number;
  torch: boolean;
  arrows: number;
  /** Щит поднят (активная защита). */
  guard: boolean;
  /** Костёр, у которого сидит игрок (id), 0 - не сидит. */
  sit: number;
  /** Накопленная доля урона, прошедшая через щит (дробная часть половинок сердец). */
  shieldDebt: number;
  /** Накопленный долг доспеха (дробная часть погашенного урона). */
  armorDebt: number;
  /** Автодобыча ресурсов рядом (настройка игрока, сохраняется). */
  auto: boolean;
  /** Право на крылья проверяется на сервере, состояние экипировки сохраняется в комнате. */
  canUseWings: boolean;
  /** Купленный питомец-попугай (из настроек аккаунта, не сохраняется в мире). */
  parrot?: boolean;
  /** Игрок снял попугая (настройка, сохраняется): питомца нет рядом, подсказок и реплик нет. */
  parrotOff?: boolean;
  wings: boolean;
  /** Полёт: до какого момента (мс комнаты), 0 - на земле. Перезарядка: до какого момента нельзя взлетать. */
  flyUntil: number;
  flyCdUntil: number;
  /** Сюжетные диалоги, которые игрок уже закрыл (биты DIALOGS). Сохраняется. */
  dlgSeen: number;
  templeArmor: boolean;
  /** Купленные и надетые предметы развлечений (маски FUN_IDS), приходят при входе; в мире не сохраняются. */
  funOwn?: number;
  wear?: number;
  /** Танец или игра на инструменте: вид, мелодия и время начала (мс комнаты). */
  act?: { k: number; tune: number; at: number };
  /** Качели: размах 0..3. */
  amp?: number;
  /** Premium: можно ли вызывать ковёр; когда он восстановится (настенное время). */
  premium?: boolean;
  carpetReadyAt?: number;
}

/** Лодка королевства: у каждой свой id, позиция и состояние. `lostAt` - с какого момента она брошена вдали от причала; `back` - самовозврат. */
export interface Boat {
  id: number;
  x: number;
  y: number;
  ang: number;
  lostAt: number;
  back: { x: number; y: number }[] | null;
  moved: boolean;
}

/** Стрела в полёте: серверная симуляция (клиент рисует по событиям `Sa`/`Ae`). */
export interface Arrow {
  id: number;
  x: number;
  y: number;
  ang: number;
  owner: number;
  left: number;
}

export interface Wolf {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  born: number;
  bitesAt: number;
  boss: boolean;
  speed: number;
  biteRange: number;
  /** Вид (общий механизм: параметры берутся из WOLF_TYPES). Лидер главы 6 - `normal` + boss. */
  kind: WolfKind;
  /** Урон по цели в половинках сердец. */
  dmg: number;
  /** Не исчезает по времени и не вытесняется (осада, проклятые, альфа, лидер). */
  keep: boolean;
  /** Осадный волк: считается в волне. */
  siege: boolean;
  /** id унесённого жителя (0 - никого): волк бежит по `route` в логово. */
  carry: number;
  route: { x: number; y: number }[] | null;
  ri: number;
  lair: number;
  /** Для проклятого волка: id жителя, которого освободит его победа. */
  resId: number;
  /** Тиков подряд без продвижения по маршруту (упёрся: доставляем сразу). */
  stuck: number;
  /** Этот похититель уже дал прогресс защиты при срыве захвата. */
  protectionCredited: boolean;
  /** Волк обороны королевства курочек: считается в волне, без цели идёт к центру поселения. */
  def?: boolean;
  /** Захват жителя: предупреждение «!» перед захватом. */
  windup: { rid: number; until: number } | null;
  /** До этого момента волк не пытается снова схватить жителя (после сорванного захвата). */
  retryAt: number;
  /** Альфа: удар по площади с предупреждением, когда и где; следующий не раньше slamAt; фаза 1..3. */
  slam: { x: number; y: number; until: number; zones: { x: number; y: number }[] } | null;
  slamAt: number;
  /** Альфа: фаза боя 1..3 (подкрепление при входе в фазу). */
  phase: number;
  /** Альфа: рывок - когда стартует (после предупреждения), когда кончается, куда, кого уже задел; следующий не раньше dashAt. */
  dash: { goAt: number; until: number; tx: number; ty: number; hit: number[] } | null;
  dashAt: number;
  /** Альфа: следующее подкрепление в ярости. */
  reinforceAt: number;
  /** Направление взгляда (рад): для щитовиков - откуда удар блокируется. */
  face: number;
  /** Волк «Великой ловушки» главы 15: не исчезает по времени, снимается при победе или сбросе боя. */
  trap: boolean;
}

/** Состояния жителя: дома, ранен (лечится), унесён (несёт волк или ждёт в логове), проклят (волк). Житель не погибает никогда. */
export const RES_OK = 0;
export const RES_WOUNDED = 1;
export const RES_TAKEN = 2;
export const RES_CURSED = 3;
/** 1.2: увезён лисицами на их остров (Великая ловушка). Не потребляет и не производит; остаётся в сохранении. */
export const RES_FOX = 4;
/** 1.2, этап 3В: освобождена и ждёт перевозки на острове / плывёт в лодке / идёт домой от причала. */
export const RES_WAIT = 5;
export const RES_BOAT = 6;
export const RES_HOME = 7;

/** Стражник казармы. */
export interface Guard {
  id: number;
  x: number;
  y: number;
  hp: number;
  /** 0 - на посту, 1 - лечится в казарме. */
  st: number;
  until: number;
  atkAt: number;
  ang: number;
  /** 0 - патруль (позиция - чистая функция времени), 1 - в бою/возвращается. */
  mode: number;
}

export interface SiteState {
  have: Partial<Record<ResType, number>>;
  built: boolean;
  /** 0 - не збудовано, 1..MAX_LEVEL. */
  level: number;
  /** Накопичене виробництво (лише sawmill/farm/bakery). */
  stock: number;
}

/** Лічильники прогресу поточної глави: дерево, камінь, їжа, залізо, вовки, вожак. Скидаються при переході на наступну главу (крім вожака). */
export interface Stats {
  w: number;
  s: number;
  f: number;
  i: number;
  kills: number;
  boss: number;
  /** Плоды: яблоки, груши, ягоды (собрано за главу). */
  a: number;
  p: number;
  b: number;
  /** Плодов сложено на склад, обменов на рынке, выросло маленьких овечек (за главу). */
  dep: number;
  trade: number;
  grown: number;
  /** Этап 3 (за главу): убито похитителей, освобождено жителей, освобождено проклятых, пережито волн осады, альфа убит (0/1). */
  kk: number;
  resc: number;
  cfree: number;
  wave: number;
  alpha: number;
  /** Рыбы поймано за главу. */
  fish: number;
  /** Этап 3В (за главу): освобождено, посажено в лодку, вернулось домой, лодка с пассажирами дошла до дома (0/1), посажено, полито, собрано грядок, стрижек. */
  freed: number;
  loaded: number;
  homed: number;
  arr: number;
  plant: number;
  watered: number;
  harvest: number;
  wool: number;
  protected: number;
  /** Глава 26 (за главу): собрано единиц урожая с грядок, улучшено зданий, маска достигнутых целей `have` (бит = индекс цели в главе). */
  crops: number;
  upg: number;
  hv: number;
  /** Глава 27 (за главу): добыто золотой руды, выплавлено слитков. */
  gold: number;
  ingot: number;
}

/** Житель королевства. Задел под этап 3: у каждого свой id, дом, здоровье и состояние (0 - живёт дома). Позицию клиент считает детерминированно из id и времени. */
export interface Resident {
  id: number;
  /** Маленькая овечка (растёт) или взрослая. */
  kid: boolean;
  /** Майданчик-дом (или замок), где живёт. */
  home: number;
  /** Когда вырастет (мс комнаты), только у kid. */
  growAt: number;
  /** Здоровье в половинках сердец. */
  hp: number;
  /** Состояние RES_*. */
  st: number;
  /** st 0: когда следующая регенерация; st 1: когда выздоровеет; st 2 (в логове): когда превратится в проклятого волка (мс комнаты). */
  until: number;
  /** Когда был ранен последний раз (для паузы регенерации). */
  hurtAt: number;
  /** Логово, куда унесён. */
  lair: number;
  /** id волка, который несёт (0 - никто / уже в логове). */
  carrier: number;
  /** Похититель уже дал прогресс защиты до того, как унёс этого жителя. */
  protectionCredited?: boolean;
  /** Иммунитет от похищения до этого момента (мс комнаты) после спасения. */
  immuneUntil: number;
  /** Сытость и запас воды 0..100 (расход считается одним проходом раз в NEEDS.everyMs). */
  food: number;
  water: number;
  /** Профессия (JOBS), 0 - без профессии. */
  job: number;
  /** Место содержания у лисиц (1 рынок, 2 клетки, 3 крепость; 0 - не назначено). */
  cell: number;
  /** До какого времени (мс комнаты) шерсть не отросла; 0 - не острижена. */
  shornUntil: number;
  /** Лодка, в которой едет житель (st = RES_BOAT); 0 - не в лодке. */
  boatId: number;
}

/** Лиса-враг: 2 патрульный, 3 вооружённый стражник, 4 охранник пленников. Нейтральные (торговцы, жители) - только на клиенте. */
export interface Fox {
  id: number;
  kind: number;
  zone: number;
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  maxHp: number;
  atkAt: number;
  target: number;
  /** Взгляд (рад), нужен щитовику; прицел лучника; рывок элиты и пауза до следующего; свой радиус обзора (призванные). */
  face?: number;
  aim?: { at: number; ang: number } | null;
  dash?: { goAt: number; until: number; tx: number; ty: number; hit: number[] } | null;
  dashAt?: number;
  aggro?: number;
}

/** Пещерный противник шахты: 0 крыса, 1 летучая мышь. `slot` - место в `CAVE_MOB.spawns`. */
export interface CaveMob {
  id: number;
  slot: number;
  kind: number;
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  maxHp: number;
  atkAt: number;
  face: number;
  /** Летучая мышь: 0 кружит, 1 пикирует на (tx, ty), 2 отлетает; до какого времени. */
  mode: number;
  until: number;
  tx: number;
  ty: number;
}

/** Костёр: огонь горит, пока есть топливо; казан - над огнём; одна варка за раз, готовые блюда ждут на костре. */
export interface Camp {
  id: number;
  x: number;
  y: number;
  /** Сколько мс огня осталось и горит ли сейчас. */
  fuel: number;
  lit: boolean;
  pot: boolean;
  cook: { recipe: number; ms: number; spent: string[] } | null;
  ready: string[];
}

/** Сюжетный зверь: 0 медведь (глава 23), 1 король лисиц (глава 25). */
export interface Beast {
  id: number;
  /** 0 лесной медведь, 1 король лисиц, 2 пещерный медведь. */
  type: 0 | 1 | 2 | 3 | 4;
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  maxHp: number;
  phase: number;
  face: number;
  engaged: boolean;
  atk: BeastAtk | null;
  /** Общая пауза между атаками, паузы отдельных атак, призыв, цепочка (после рывка сразу удар). */
  gcd: number;
  cd: Record<string, number>;
  chain: string | null;
}
export interface BeastAtk {
  kind: 'roar' | 'swipe' | 'charge' | 'slam' | 'slash' | 'dash' | 'traps' | 'shots' | 'summon' | 'rocks' | 'wave';
  goAt: number;
  until: number;
  ang: number;
  tx: number;
  ty: number;
  zones: { x: number; y: number }[];
  hit: number[];
}
/** Дальний снаряд лис (клинок короля, стрела лучника). */
export interface FoeShot {
  id: number;
  x: number;
  y: number;
  ang: number;
  speed: number;
  left: number;
  dmg: number;
  kind: number;
}

/** Грядка огорода: культура 0..3, вспахана, накопленное «мокрое» время роста, время последнего расчёта и до какого времени полита (мс комнаты). */
export interface Bed {
  c: number;
  soil: number;
  g: number;
  u: number;
  w: number;
}

interface LandCart {
  x: number;
  y: number;
  ang: number;
  cargo: string[];
  /** Уровень телеги 1-4 (в старых сохранениях нет: 1). */
  level?: number;
}

/** Переносной сундук королевства: на земле (by = null) или на спине игрока (by = uid, не сохраняется). */
interface Chest {
  id: number;
  x: number;
  y: number;
  cargo: string[];
  by: string | null;
  lv: number;
}

/** Що пишемо в БД (JSON): лише зміни відносно карти за seed і мінімум про гравців. Вовки не зберігаються. Нові поля - необовʼязкові (формат MVP читається). */
/** Что показать в карточке: единая логика для живой комнаты и сохранённой строки. `ms: null` - сколько играли, неизвестно. */
export function playInfoOf(o: { total: number; done: boolean; partial: boolean }): { ms: number | null; done: boolean; partial: boolean } {
  return { ms: o.total === 0 && o.partial ? null : o.total, done: o.done, partial: o.partial };
}

/** Часть времени не считалась: королевство старше счётчика или уже гуляло после конца кампании (тогда время не копилось). */
export function playPartialOf(p: { tt?: number; tp?: boolean; play?: number; chapter: number }, end: number): boolean {
  if (p.tp) return true;
  return p.tt === undefined && (typeof p.play !== 'number' || p.chapter > end);
}

export interface PersistedRoom {
  v: 1;
  /** Помощник из домика; нет у старых королевств и пока домик не построен. */
  helper?: HelperSave;
  seed: number;
  chapter: number;
  /** Глави, за які нагороду вже видано в цій кімнаті (глобальний захист - `KingdomReward`). */
  done: number[];
  /** Кому з гравців належить нагорода за главу (хто був у кімнаті в момент завершення): глава -> userId[]. */
  rewardees?: Record<number, string[]>;
  /** Ревизия наград и пройденные подглавы без доплаты (см. `LATE_REWARDS`). */
  rv?: number;
  nb?: number[];
  /** Заслуженные достижения и кому (см. `kingdom.achievements`). */
  ac?: Partial<Record<AchievementId, string[]>>;
  /** Вузли, що відрізняються від повних: [індекс, залишок, мс до відновлення]. */
  nodes: [number, number, number][];
  sites: { id: number; have: Partial<Record<ResType, number>>; built: boolean; level?: number; stock?: number }[];
  /** Узлы, чьё место назначил сервер: `[индекс, x, y]`. Остальные стоят там, где их ставит `generateMap`. */
  mv?: [number, number, number][];
  players: { uid: string; name: string; skin: number; x: number; y: number; dk?: [number, number]; carry: string[]; gear?: number; arrows?: number; weapon?: number; auto?: boolean; wings?: boolean; po?: boolean; wc?: number; ds?: number; ta?: boolean; torch?: boolean; bo?: boolean }[];
  stats?: Partial<Stats>;
  /** Жители: [id, kid 0|1, дом, мс до роста, hp, состояние]. Нет в старых сохранениях: взрослые создаются по правилам домов. */
  residents?: [number, number, number, number, number, number, number?, number?, number?, number?, number?, number?, number?, number?, number?][];
  /** Стражники: [id, hp, состояние, мс до выздоровления]. Нет в старых сохранениях. */
  guards?: [number, number, number, number][];
  nextGuard?: number;
  /** Итоги за всё время. */
  life?: Partial<Record<'kills' | 'resc' | 'trades' | 'grown' | 'waves', number>>;
  /** Следующий id жителя и мс до следующего рождения. */
  nextRes?: number;
  popIn?: number;
  /** Игровые часы королевства, мс с начала первого дня. Нет в старых сохранениях: начинается 07:00 первого дня. */
  clock?: number;
  /** Время игры, мс: считается, пока в комнате есть хотя бы один онлайн-игрок. Нет в старых сохранениях (счёт идёт с обновления). */
  play?: number;
  /** Время прохождения, мс: фиксируется один раз при завершении последней главы. */
  playDone?: number;
  /** Старый формат: наибольший блок, о котором сообщили (на комнату). Читается как значение для всех сохранённых игроков. */
  cs?: number;
  /** Наибольший блок кампании, о котором игроку уже сообщили («новое приключение»): userId -> блок. */
  csu?: Record<string, number>;
  /** Время игры, мс: текущий блок (2 и дальше) и завершённые блоки (блок -> мс). Блок 1 - прежние `play`/`playDone`. */
  pc?: number;
  pb?: Record<number, number>;
  /** Активное время по главам, мс (для калибровки баланса): глава -> мс. */
  cm?: Record<number, number>;
  /** Общее время королевства, мс, и признак, что часть прошла до его учёта. Нет в старых сохранениях: считается из счётчиков. */
  tt?: number;
  tp?: boolean;
  /** Даты глав и результаты первого прохождения повторяемых глав (`kingdom.playtime`). */
  cd?: Record<number, ChapterDates>;
  cf?: Record<number, ChapterRun>;
  /** Экспедиция (глава 10). Нет в старых сохранениях. */
  ex?: PersistedEx;
  /** Верфь бухты (глава 10): очередь, готовое и склад корабельных материалов. */
  yard?: PersistedYard;
  ship?: PersistedShip;
  /** Сюжет главы 15 (2 налёт идёт, 3 завершён). Нет в старых сохранениях: если глава 15 уже пройдена - короткое вступление в новый сюжет. */
  story15?: number;
  /** 1.2, этап 3Б: удочка, лодка [x, y, угол°], выходили ли в плавание, найденные места (биты). Нет в старых сохранениях. */
  rod?: boolean;
  boat?: [number, number, number];
  /** Несколько лодок: [id, x, y, угол°]. Нет в старых сохранениях (там одна лодка в `boat`). */
  boats?: [number, number, number, number][];
  cart?: LandCart;
  /** Переносные сундуки: id, место, груз. Несомый сундук сохраняется стоящим на земле рядом с носильщиком. Нет в старых сохранениях. */
  chests?: { id: number; x: number; y: number; cargo: string[]; lv?: number }[];
  /** Уровень обычных лодок (нет в старых сохранениях - 1). */
  boatLv?: number;
  nextChest?: number;
  boarded?: boolean;
  clues?: number;
  /** 1.2, этап 3В: зоны, где охрана лисиц побеждена (биты), грядки [культура, вспахано, рост, мс до конца полива], инструменты огорода (биты 1 мотыга, 2 лейка, 4 ножницы), грибы - мс до отрастания.  */
  foxCleared?: number;
  /** Главы 23-25: побеждённые звери (1 медведь, 2 король) и этапы крепости (FORT_BIT). Нет в старых сохранениях. */
  beasts?: number;
  /** Глава 7: медвежата перед большим медведем побеждены. */
  bc?: 1;
  fort?: number;
  /** Костры: [id, x, y, мс топлива, горит, казан, рецепт (-1), мс варки, готовые блюда, потраченные ингредиенты]. Нет в старых сохранениях. */
  weather?: SavedWeather;
  bellLeft?: number;
  benches?: Bench[];
  swings?: Swing[];
  wp?: PersistedWarren;
  /** Кафе в Варрене (`kingdom.cafe.ts`). */
  cafe?: PersistedCafe;
  /** Туманные топи (глава 14). */
  bog?: PersistedBog;
  /** Старая клятва (глава 15) и дыхание под водой. */
  oath?: PersistedOath;
  air?: PersistedBreath;
  /** Молчание глубин (глава 16). */
  deep?: PersistedDeep;
  /** Путь на юг после нового корабля: 1 - он побывал дома, 2 - вышел из гавани. */
  so?: 1 | 2;
  /** Приглашение в Королевство кроликов ждёт ответа (сохранение прошло 50-ю подглаву до этого выпуска). */
  inv?: 1;
  /** Подглава, с которой команда уже решила уйти с изменившейся территории (см. `LINGER`). */
  on?: number;
  winter?: PersistedWinter;
  camps?: (number | string)[][];
  beds?: [number, number, number, number][];
  gtools?: number;
  /** Оружейная: [луки, щиты, стрелы]. */
  armory?: { b: number; s: number; n: number };
  mush?: number[];
  /** Лечебные травы: мс до отрастания по местам (нет в старых сохранениях). */
  herb?: number[];
  /** Аптекарская лавка: очередь [[рецепт, штук]], мс прогресса головы очереди, готовые по рецептам. Нет в старых сохранениях. */
  apoth?: { q: [number, number][]; p: number; d: number[] };
  /** Золотые месторождения: [запас, мс до возврата следующей единицы] по местам `GOLD_SPOTS`; шахта открыта (1); плавильня: очередь, мс прогресса, готовые слитки. Нет в старых сохранениях. */
  gold?: [number, number][];
  mine?: number;
  templeGuardClear?: boolean;
  templeReserve?: Partial<Record<keyof typeof TEMPLE_FINAL_LOOT, number>>;
  /** Интерьерные зоны (шахта): [маска открытых участков, маска осмотренных точек] по зонам `INTERIORS`. Нет в старых сохранениях. */
  zn?: number[][];
  /** Секретная ветка «Алмазные врата». Нет в старых сохранениях (там всё с нуля). */
  secret?: { k: number; i: number; o?: number; m?: number; w?: number; c?: number; who?: string[]; r?: Partial<SecretState['r']> };
  smelt?: { q: number; p: number; d: number };
  /** Сюжетные флаги королевства (биты DIALOGS): диалог уже наступил. Нет в старых сохранениях. */
  lore?: number;
  /** Точки возврата: вход в текущую главу (`c`) и в большую главу (`b`). Нужны для «Начать заново». */
  rp?: { c?: PersistedCheckpoint; b?: PersistedCheckpoint };
  /** Глава 28, королевство курочек: доставлено [дерево, камень, еда, железо], маска отремонтированных построек, отбито волн обороны, оборона завершена (1), торговое соглашение заключено (1). Нет в старых сохранениях. */
  hen?: { d: number[]; f: number; w: number; k: number; p: number };
  /** Глава 29, древний остров: маска табличек, расчищенные валуны, найденные и вставленные шестерни, положение дисков, прогресс плит, осмотренные точки, флаги (1 - расшифровано, 2 - ворота храма открыты). Нет в старых сохранениях. */
  anc?: { t: number; r: number; g: number; gp: number; d: number[]; p: number; x: number; f: number };
  /** Глава 28, торговля за слитки: период ассортимента, купленные партии по товарам, проданные партии, оборот в слитках. Нет в старых сохранениях. */
  trade?: { p: number; b: number[]; s: number[]; v: number };
  /** Режим; немає в старих збереженнях (там завжди кооператив). */
  mode?: KingdomMode;
  /** Спільний склад: код ресурсу -> кількість. Немає в старих збереженнях. */
  store?: Record<string, number>;
  /** Рівні інструментів [меч, сокира, кирка, сумка]. Немає в старих збереженнях (меч виводиться з кузні). */
  tools?: number[];
}

/** Подія для менеджера (збереження, нагороди), не для клієнта. */
export type RoomSignal = { kind: 'built'; siteId: number } | { kind: 'chapter'; chapter: number } | { kind: 'secret' } | { kind: 'restart' } | { kind: 'carpet'; uid: string; readyAt: number } | { kind: 'ach'; id: AchievementId };

/** Секретная ветка «Алмазные врата»: k - найденные ключи (биты), i - вставленные в гнёзда, o - врата открыты, m - врата осмотрены, w - хранитель побеждён, c - сундук вскрыт, who - получатели рубинов, r - награда на склад, ждущая места. */
export interface SecretState {
  k: number;
  i: number;
  o: boolean;
  m: boolean;
  w: boolean;
  c: boolean;
  who: string[];
  r: { M: number; B: number; i: number; s: number };
}
export function cleanSecret(raw: PersistedRoom['secret']): SecretState {
  const out = freshSecret();
  if (!raw || typeof raw !== 'object') return out;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
  out.k = n(raw.k) & SECRET_KEYS_ALL;
  out.i = n(raw.i) & out.k;
  out.o = n(raw.o) === 1 && out.i === SECRET_KEYS_ALL;
  out.m = n(raw.m) === 1 || out.k > 0 || out.o;
  out.w = out.o && n(raw.w) === 1;
  out.c = out.w && n(raw.c) === 1;
  out.who = Array.isArray(raw.who) ? raw.who.filter((u): u is string => typeof u === 'string').slice(0, 4) : [];
  for (const c of ['M', 'B', 'i', 's'] as const) out.r[c] = n(raw.r?.[c]) > 0 ? Math.min(n(raw.r?.[c]), SECRET.loot[c]) : 0;
  return out;
}
export const freshSecret = (): SecretState => ({ k: 0, i: 0, o: false, m: false, w: false, c: false, who: [], r: { M: 0, B: 0, i: 0, s: 0 } });

/** Подія світу для клієнта (йде в знімку `e`). */
export type WorldEvent = (string | number)[];

/** Состояние сюжета на входе в главу: только то, что читают задания главы. Королевство (постройки, ресурсы, инвентарь, жители) сюда не входит. */
export interface PersistedCheckpoint {
  /** Номер главы на входе. */
  n: number;
  st: Partial<Stats>;
  ms: number;
  m: number;
  t: number;
  zn: [number, number][];
  lore: number;
}

/** Сколько ждём ответа второго игрока на «Начать заново». */
export const RESTART_ASK_MS = 30000;

const ZERO_STATS: Stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0, kk: 0, resc: 0, cfree: 0, wave: 0, alpha: 0, fish: 0, freed: 0, loaded: 0, homed: 0, arr: 0, plant: 0, watered: 0, harvest: 0, wool: 0, protected: 0, crops: 0, upg: 0, hv: 0, gold: 0, ingot: 0 };

export function cleanCheckpoint(raw: PersistedCheckpoint | undefined): PersistedCheckpoint | undefined {
  if (!raw || !Number.isInteger(raw.n) || raw.n < 1) return undefined;
  const num = (v: unknown, max = 0x7fffffff) => (Number.isInteger(v) ? Math.max(0, Math.min(max, v as number)) : 0);
  const st: Partial<Stats> = {};
  for (const k of Object.keys(ZERO_STATS) as (keyof Stats)[]) {
    const v = raw.st?.[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) st[k] = Math.round(v);
  }
  return { n: raw.n, st, ms: num(raw.ms, 0x1ffff), m: num(raw.m, 7), t: num(raw.t, 0xff), zn: Array.isArray(raw.zn) ? raw.zn.map((z) => [num(z?.[0]), num(z?.[1])] as [number, number]) : [], lore: num(raw.lore) };
}

export interface Snapshot {
  /** Номер тіка. */
  t: number;
  /** [слот, x, y, кут°, рухається, онлайн, рюкзак, оглушений] */
  p: (number | string)[][];
  /** [id, x, y, hp, вожак] */
  w: number[][];
  /** Стражники [id, x, y, hp, состояние, режим]: только пока кто-то в бою/лечится (патруль клиент считает сам). */
  g?: number[][];
  ct?: [number, number, number, number];
  /** Лодки, которые двигались сами (возвращаются домой): [id, x, y, угол°, 1 - идёт домой]. */
  bt?: number[][];
  /** Лисы-враги [id, вид, x, y, hp, цель-слот]: только пока на острове кто-то есть. */
  fx?: number[][];
  /** Сюжетный зверь: [id, тип, x, y, hp, макс. hp, фаза, угол°, в бою]. */
  bs?: number[];
  /** Пещерные противники шахты [id, вид, x, y, hp, угол°, режим]: пока в шахте кто-то есть; пустой список - все исчезли. */
  cm?: number[][];
  /** Костры: [id, x, y, горит, мс топлива, казан, рецепт|-1, мс варки, готовые блюда]. */
  ck?: (number | string)[][];
  /** Корабль на ходу: [x, y, курс*1000, скорость*10, ω*1000, якорь%, паруса%, флаги, рулевой+1, трап%]. */
  sn?: number[];
  /** Игроки на палубе идущего корабля: [слот, v, u] в координатах корабля. */
  dk?: number[][];
  e?: WorldEvent[];
}

export function nodeMax(kind: NodeKind): number {
  switch (kind) {
    case 'tree':
      return KINGDOM.node.treeRes;
    case 'rock':
      return KINGDOM.node.rockRes;
    case 'bush':
      return KINGDOM.node.bushRes;
    case 'apple':
      return KINGDOM.node.appleRes;
    case 'pear':
      return KINGDOM.node.pearRes;
    case 'berry':
      return KINGDOM.node.berryRes;
    default:
      return KINGDOM.node.oreRes;
  }
}

function regenOf(kind: NodeKind): number {
  switch (kind) {
    case 'tree':
      return KINGDOM.node.treeRegenMs;
    case 'rock':
      return KINGDOM.node.rockRegenMs;
    case 'bush':
      return KINGDOM.node.bushRegenMs;
    case 'apple':
      return KINGDOM.node.appleRegenMs;
    case 'pear':
      return KINGDOM.node.pearRegenMs;
    case 'berry':
      return KINGDOM.node.berryRegenMs;
    default:
      return KINGDOM.node.oreRegenMs;
  }
}

export function costOf(site: SiteDef): [ResType, number][] {
  return Object.entries(site.cost) as [ResType, number][];
}

/** Жителі: кожен дім дає 1 + рівень, замок +2; не більше MAX_VILLAGERS. */
export function villagersOf(sites: readonly { built: boolean; level: number }[]): number {
  let n = 0;
  SITES.forEach((d, i) => {
    const s = sites[i];
    if (!s?.built) return;
    if (d.type === 'house') n += 1 + s.level;
    else if (d.type === 'castle') n += 2;
  });
  return Math.min(MAX_VILLAGERS, n);
}

/** Тянут джойстик дальше этого угла от носа - гребут назад. */
const ROW_BACK_ANGLE = 2.4;

export class KingdomRoom {
  readonly map: GameMap;
  readonly seed: number;
  /** Режим гри: соло (один гравець, легша економіка й вороги) або кооператив. */
  readonly mode: KingdomMode;
  players: Player[] = [];
  /** Залишок ресурсу кожного вузла (індекс = індекс у map.nodes). */
  res: number[];
  /** Коли вузол відновиться (мс кімнати), 0 - не чекає. */
  regenAt: number[];
  sites: SiteState[];
  wolves: Wolf[] = [];
  /** Помощник: принадлежит королевству, один на комнату. */
  private readonly helper: KingdomHelper = new KingdomHelper(this.helperHost());
  chapter = 1;
  done = new Set<number>();
  rewardees: Record<number, string[]> = {};
  /** Подглавы, пройденные до появления их награды: рубины за них не выдаются. */
  noBackpay = new Set<number>();
  /** Достижения, заслуженные в этом королевстве, и их получатели. */
  achieved: Partial<Record<AchievementId, string[]>> = {};
  stats: Stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0, kk: 0, resc: 0, cfree: 0, wave: 0, alpha: 0, fish: 0, freed: 0, loaded: 0, homed: 0, arr: 0, plant: 0, watered: 0, harvest: 0, wool: 0, protected: 0, crops: 0, upg: 0, hv: 0, gold: 0, ingot: 0 };
  /** Итоги за всё время (не сбрасываются главами): для экрана победы. */
  life = { kills: 0, resc: 0, trades: 0, grown: 0, waves: 0 };
  /** Стражники казармы (не более GUARD.max). */
  guards: Guard[] = [];
  private nextGuardId = 1;
  /** Здоровье строений обороны (башни, казарма), -1 у остальных; `structDown` - сломано до починки. */
  structHp: number[];
  private structDown: boolean[];
  private structHit: number[];
  private structAt = 0;
  /** Планировщики событий: следующий похититель, пауза после похищения, проклятие (глава 15), осада. */
  /** Игровые часы: `clockBase + time`; время идёт только пока есть игроки (step без игроков не тикает). */
  clockBase: number = CLOCK_START_MS;
  /** Кто из показанных жителей сейчас дома (спит/ещё не вышел): не цель для волков. */
  shownIn: boolean[] = [];
  private kidnapAt = 20_000;
  /** Последние похищенные жители: их не хватаем снова, пока есть другие. */
  private recentTaken: number[] = [];
  private cdUntil = 0;
  private curseAt = 0;
  private siegeAt = 0;
  private siegeLive = false;
  private siegeNight = false;
  private lairHold = [0, 0];
  private guardDirty = false;
  private lastQ = '';
  /** Жители-цели: кэш на тик (показываемые и их позиции). */
  private shown: Resident[] = [];
  private shownX: number[] = [];
  private shownY: number[] = [];
  /** Жители (все; рисуются и считаются активными первые POP.active). */
  residents: Resident[] = [];
  private nextResId = 1;
  private popAt = 0;
  /** Час симуляції, мс. Росте лише поки кімната крутиться. */
  time = 0;
  tick = 0;
  /** Є зміни прогресу, які ще не збережені в БД. */
  dirty = false;
  /** Время игры, мс (один счётчик на комнату: двое онлайн не удваивают). */
  play = 0;
  /** Зафиксированное время прохождения; undefined, пока не пройдено (или пройдено до появления счётчика). */
  playDone: number | undefined = undefined;
  /** Кампания: реестр блоков, часы (мс, настенные), последняя доступная глава, наибольшая достигнутая глава, о каком блоке уже сообщили. */
  private campaignReg: CampaignRegistry = PRODUCTION_CAMPAIGN;
  private wallNow: () => number = Date.now;
  campaignEnd = CHAPTERS.length;
  private reached = 1;
  /** Закрытое тестирование: все участники комнаты в списке разрешённых (задаёт менеджер). */
  private preview = false;
  /** Настоящая глава сохранения, если она дальше доступной здесь (иначе 0). */
  private held = 0;
  /** О каком блоке игроку уже сообщили: userId -> блок. */
  campaignSeen: Record<string, number> = {};
  /** Глава 10 (блок 2): вехи, карта, дальше верфь и корабль. */
  ex: Expedition = new Expedition(this.exHost());
  yard: Shipyard = new Shipyard(this.yardHost());
  ship: ShipBuild = new ShipBuild(this.shipHost());
  /** Ход корабля после спуска: положение, якорь, паруса, швартовка. */
  nav: ShipNav = new ShipNav(this.navHost());
  /** Палуба идущего корабля сейчас в режиме «корабль» (не у причала): игроки на ней ходят в координатах корабля. */
  private deckMode = false;
  private navSent = false;
  private navBumpAt = -1e9;
  /** Слот, которому рулевой передал штурвал, и до какого времени он держится за ним. */
  private helmFor = -1;
  private stickRow = false;
  private helmForUntil = 0;
  exDirty = false;
  /** Время текущего блока 2+ (мс), завершённые блоки и активное время по главам. */
  playCur = 0;
  playBlocks: Record<number, number> = {};
  chapterMs: Record<number, number> = {};
  /** Общее время за всё существование королевства, мс: не обнуляется ничем, двое онлайн не удваивают. */
  totalMs = 0;
  /** Часть времени прошла до того, как её начали считать. */
  playPartial = false;
  chapterDates: Record<number, ChapterDates> = {};
  firstRuns: Record<number, ChapterRun> = {};
  /** Змінились лише позиції/рюкзаки (зберігаємо при вивантаженні, але не раз на 60 с). */
  posDirty = false;
  private events: WorldEvent[] = [];
  private signals: RoomSignal[] = [];
  private nextWolfId = 1;
  private nextWolfAt: number;
  private lastSentAt = -1e9;
  private lastMoving = true;
  private walk: Rect[] = [];
  private hedged: { from: Rect[]; to: Rect[] } | null = null;
  private activeNodes: number[] = [];
  /** Узлы вне своего исходного места (`mv` в сохранении и welcome). */
  private moved = new Set<number>();
  /** Карта, как её дала генерация: по ней считаются травы и грибы, клиент делает так же. */
  private home: readonly MapNode[] = [];
  private spotRand: () => number = Math.random;
  private spotFails = new Map<number, number>();
  private floorAt = 0;
  private prodAt: number[];
  /** Потребности жителей: когда следующий проход, когда последняя сводка клиентам, нужна ли сводка раньше срока. */
  private needAt = 0;
  private digestAt = 0;
  private digestNow = false;
  /** Сюжет главы 15: 0 не начат, 2 налёт лисиц идёт, 3 завершён (глава 16 открыта только после него). */
  story15 = 0;
  /** Сюжетные флаги королевства (биты DIALOGS): наступили ли сюжетные события, после которых показывается диалог. Не сбрасываются. */
  lore = 0;
  /**
   * Глава 28: королевство курочек. `d` - доставлено [дерево, камень, еда, железо] (общий прогресс королевства), `f` - биты отремонтированных построек,
   * `w` - отбито волн обороны, `k` - оборона завершена, `p` - торговое соглашение заключено (`tradePact`, его читает торговля ратуши).
   * Не сбрасывается между главами.
   */
  hen = { d: [0, 0, 0, 0], f: 0, w: 0, k: 0, p: 0 };
  /** Оборона идёт (запущена у короля), волна идёт сейчас, время следующей волны; работы по ремонту [постройка, игрок, до какого момента]. Не сохраняются. */
  /**
   * Глава 29: древний остров. `t` - таблички (бит 0 завал, 1 механизм, 2 стражи; общие сюжетные предметы королевства, не рюкзак), `r` - расчищенные валуны, `g`/`gp` - найденные и вставленные
   * шестерни, `d` - положение каменных дисков, `p` - сколько плит нажато по порядку (5 - решено), `x` - осмотренные точки, `f` - флаги: 1 расшифровано, 2 ворота храма открыты (`templeOpen`).
   */
  anc = { t: 0, r: 0, g: 0, gp: 0, d: [...ANCIENT.discs.start], p: 0, x: 0, f: 0 };
  /** Работы по расчистке [валун, игрок, до какого момента]; на какой плите стоит игрок; стражи пробуждены. Не сохраняются. */
  private ancJobs: { id: number; uid: string; until: number }[] = [];
  private plateOn = new Map<string, number>();
  private agActive = false;
  private nextGuardMobId = 1_000_000;
  private lastAnc = '';
  private henOn = false;
  private henLive = false;
  private henAt = 0;
  private henJobs: { id: number; uid: string; until: number }[] = [];
  private lastHen = '';
  /** Торговля с курочками (за слитки): период ассортимента (игровые сутки), купленные/проданные за период партии по товарам, оборот в слитках за всё время. */
  shop = { p: 0, b: new Array<number>(TRADE_N).fill(0), s: new Array<number>(TRADE_N).fill(0), v: 0 };
  private lastTrade = '';
  /** 1.2, этап 3Б: удочка (одна на королевство), лодка (максимум одна), был ли выход в плавание, найденные места (биты CLUES). */
  rod = false;
  cart?: LandCart;
  chests: Chest[] = [];
  nextChestId = 1;
  private cartMoving = false;
  /** Текущая скорость тележки, пикс/с (не сохраняется). */
  private cartV = 0;
  private cartChanged = false;
  /** Лодки королевства (до BOATS.max). Первая - `boat`; `boatBuilt` - есть ли хоть одна. */
  boats: Boat[] = [];
  private nextBoatId = 1;
  boatLvl = 1;
  private ghostBoat = { x: BOAT_DOCK.x, y: BOAT_DOCK.y, ang: Math.PI / 2 };
  boarded = false;
  clues = 0;
  arrows: Arrow[] = [];
  private nextArrowId = 1;
  readonly birds = new Flocks();
  /** Что лежит на земле (шерсть с волков, высыпавшийся груз): не сохраняется, живёт минуту. */
  private loot: { id: number; x: number; y: number; born: number; code: string }[] = [];
  private nextLootId = 1;
  eagle: Eagle | null = null;
  private eagleAt = 0;
  private nextEagleId = 1;
  get boatBuilt(): boolean {
    return this.boats.length > 0;
  }
  set boatBuilt(v: boolean) {
    if (v && this.boats.length === 0) this.boats.push(this.makeBoat(BOAT_BERTHS[0].x, BOAT_BERTHS[0].y, BOAT_BERTHS[0].ang));
    else if (!v) this.boats = [];
  }
  /** Первая лодка (совместимость): без лодок - запасной объект у причала. */
  get boat(): { x: number; y: number; ang: number } {
    return this.boats[0] ?? this.ghostBoat;
  }
  set boat(v: { x: number; y: number; ang: number }) {
    const b = this.boats[0] ?? this.ghostBoat;
    b.x = v.x;
    b.y = v.y;
    b.ang = v.ang;
  }
  private makeBoat(x: number, y: number, ang: number): Boat {
    return { id: this.nextBoatId++, x, y, ang, lostAt: 0, back: null, moved: false };
  }
  private clueAt = 0;
  private foxAt = 0;
  private trapEmptyAt = 0;
  /** Рабочая сила по зданиям (сумма весов бодрствующих жителей): пересчитывается в проходе потребностей. */
  private crew: Record<string, number> = {};
  private towerAt: number[];
  private statsDirty = false;
  private statsAt = 0;
  /** Спільний склад обох гравців: код -> кількість (без нулів). */
  store: Record<string, number> = {};
  /** Оружейная: общие запасы королевства (луки, щиты, стрелы). Владение у игрока - `gear`/`arrows`, здесь только то, что оставлено. */
  armory = { b: 0, s: 0, n: 0 };
  tools: Tools = [0, 0, 0, 0];

  constructor(
    seed: number,
    private readonly rand: () => number = Math.random,
    mode: KingdomMode = 'coop',
    campaign?: { registry?: CampaignRegistry; now?: () => number; preview?: boolean; sandbox?: boolean },
  ) {
    this.sandbox = campaign?.sandbox === true;
    if (campaign?.preview) this.preview = true;
    if (campaign?.registry) this.campaignReg = campaign.registry;
    if (campaign?.now) this.wallNow = campaign.now;
    this.mode = mode === 'solo' ? 'solo' : 'coop';
    this.oath = new Oath(this.mode === 'solo');
    this.deep = new Deep(this.mode === 'solo');
    this.seed = seed;
    this.map = generateMap(seed);
    this.weather = new KingdomWeather(seed);
    this.res = this.map.nodes.map((n) => nodeMax(n.kind));
    this.regenAt = this.map.nodes.map(() => 0);
    this.home = this.map.nodes.slice();
    this.spotRand = rng(seed ^ 0x5eed);
    // добавочные деревья и камни: сервер сразу назначает им места (у игроков и построек в новой комнате их ещё нет)
    for (let i = this.map.base; i < this.map.nodes.length; i++) {
      let spot: { x: number; y: number } | null = null;
      for (let t = 0; t < RESOURCES.tries && !spot; t++) spot = findSpot(this.map.nodes, i, this.spotRand, () => false);
      if (spot) this.moveNode(i, spot.x, spot.y);
    }
    this.sites = SITES.map(() => ({ have: {}, built: false, level: 0, stock: 0 }));
    this.prodAt = SITES.map(() => 0);
    this.towerAt = SITES.map(() => 0);
    this.structHp = SITES.map(() => -1);
    this.structDown = SITES.map(() => false);
    this.structHit = SITES.map(() => -1e9);
    this.nextWolfAt = KINGDOM.wolf.firstSpawnMs;
    this.setChapter(1);
  }

  /** Где ходит овечка: перед праздничной изгородью - не ближе HEDGE_IN; кто уже там оказался, выходит свободно. */
  private playerWalk(x: number, y: number): Rect[] {
    if (!this.winter.on('festive')) return this.walk;
    if (this.hedged?.from !== this.walk) this.hedged = { from: this.walk, to: hedgeWalk(this.walk, this.chapter, !!this.sites[DOCK_SITE]?.built) };
    return insideRects(x, y, this.hedged.to) ? this.hedged.to : this.walk;
  }

  /** Область ходьби: открытые территории и причал (когда построен). */
  private refreshWalk() {
    this.walk = walkRects(this.chapter, !!this.sites[DOCK_SITE]?.built, (this.fort & FORT_BIT.gate) !== 0, this.zones, !!this.sites[BIGPIER_SITE]?.built, this.shipOnSlip(), this.shipDeckMode());
    if (this.winter?.on('valley')) {
      const B = KINGDOM.player.border;
      const r = VALLEY.rect;
      this.walk.push({ x0: r.x0 + B, y0: r.y0 + B, x1: r.x1 - B, y1: r.y1 - B }, { ...VALLEY.bridge });
    }
  }

  // ---------------------------------------------------------------- зимний сезон

  private winterHost(): WinterHost {
    return {
      time: () => this.time,
      wallNow: () => this.wallNow(),
      count: () => this.players.length,
      player: (slot) => {
        const p = this.players[slot];
        if (!p) return undefined;
        const room = this;
        // живое представление игрока: модуль читает позицию и ввод, пишет только направление
        return {
          uid: p.uid,
          get x() { return p.x; },
          get y() { return p.y; },
          get ang() { return p.ang; },
          set ang(v: number) { p.ang = v; },
          get pw() { return p.pw; },
          get online() { return p.online; },
          get speedMul() { return p.speedMul; },
          get free() {
            return p.deadUntil <= 0 && p.flyUntil <= 0 && !p.boat && !p.cart && !p.deck && !p.sit && !p.chest && !p.fish && room.time >= p.stunUntil && interiorAt(p.x, p.y) < 0;
          },
        };
      },
      move: (slot, x, y) => {
        const p = this.players[slot];
        if (!p) return;
        p.x = x;
        p.y = y;
        this.posDirty = true;
      },
      emit: (...e) => this.emit(...e),
      dirty: () => {
        this.dirty = true;
      },
      carried: (slot, code) => this.players[slot]?.carry.filter((c) => c === code).length ?? 0,
      unload: (slot, code, n) => {
        const p = this.players[slot];
        if (!p) return;
        let left = n;
        p.carry = p.carry.filter((c) => c !== code || left-- <= 0);
        this.dirty = true;
        this.posDirty = true;
      },
      spend: (slot, cost) => !!this.players[slot] && this.spend(this.players[slot], cost),
      spotOk: (x, y) => this.benchSpotOk(x, y),
      manSpotOk: (x, y) => this.manSpotOk(x, y),
      walkChanged: () => this.refreshWalk(),
      open: () => this.marketOpen(),
      clock: () => this.clock(),
      seed: () => this.seed,
      sleighClear: (x, y) => this.sleighClear(x, y),
      carry: (slot, cargo, put, room) => {
        const p = this.players[slot];
        if (!p) return 0;
        const n = put
          ? this.moveCodes(p.carry, cargo, '*', 0, Math.max(0, room), (c) => this.codeUnlocked(c))
          : this.moveCodes(cargo, p.carry, '*', 0, Math.max(0, this.capacity() - p.carry.length));
        if (n > 0) this.posDirty = true;
        return Math.max(0, n);
      },
    };
  }

  /** Действующие возможности сезона (маска из `seasonFlags`). */
  setSeason(flags: number) {
    this.winter.apply(flags);
    if (this.winter.on('tree') || this.winter.on('fair')) this.clearPlaza();
  }

  winterAct(uid: string, op: unknown, arg?: unknown): WinterResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online) return 'bad';
    const r = this.winter.act(slot, op, arg);
    if (r === 'ok') {
      p.guard = false;
      this.stopAct(p);
    }
    return r;
  }

  /** Свой корабль на воде и цел: палуба, шлюпка и команды доступны. */
  private shipUsable(): boolean {
    return this.ship.launch === 2 && !this.ship.wrecked;
  }

  /** Корпус корабля стоит на стапеле (непроходим). */
  private shipOnSlip(): boolean {
    return this.ship.stage >= 1 && this.ship.launch === 0;
  }

  /**
   * Загрузка сохранения: глава сохранения принимается как есть, пока она не выходит за доступное.
   * Прогресс уже внутри блока, который сейчас снят с публикации, не отбираем (`reached`).
   */
  private restoreChapter(saved: number) {
    const ch = Math.max(1, saved | 0);
    const end = endForSaved(this.campaignReg, ch, this.wallNow(), this.preview);
    this.reached = Math.min(ch, end);
    // сохранение из главы, которую здесь не показывают (конфиг доступности): номер не теряем и вернём при следующем сохранении
    this.held = ch > end + 1 ? ch : 0;
    this.setChapter(ch);
  }

  /** Часы или публикация изменились (менеджер зовёт периодически): блок мог открыться. Состояние «пройдено» само становится новой главой. */
  refreshCampaign(): boolean {
    const end = availableEnd(this.campaignReg, this.chapter, this.reached, this.wallNow(), this.preview);
    if (end === this.campaignEnd) return false;
    this.setChapter(this.chapter);
    this.dirty = true;
    return true;
  }

  /** Мост для экспедиции: она видит только то, что нужно ей, и сообщает об изменениях. */
  private exHost(): ExHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const room = this;
    return {
      openDinghy: () => void room.openDinghy(),
      get chapter() {
        return room.chapter;
      },
      posOf: (uid) => {
        const p = this.players[this.slotOf(uid)];
        return p && p.online ? { x: p.x, y: p.y } : undefined;
      },
      townhallBuilt: () => this.built(TOWNHALL_SITE),
      touch: () => {
        this.dirty = true;
        this.exDirty = true;
        this.statsDirty = true;
      },
      scaled: (n) => scaled(n, this.solo),
      stockOf: (code) => this.store[code] ?? 0,
      takeStock: (codes, n) => this.stockTake(codes, n),
      nearShip: (uid, reach) => {
        const p = this.players[this.slotOf(uid)];
        if (!p || !this.shipUsable()) return false;
        return p.deck || Math.hypot(p.x - this.nav.x, p.y - this.nav.y) <= reach + SHIP.len / 2;
      },
      nearBerth: (uid, reach) => {
        const p = this.players[this.slotOf(uid)];
        return !!p && (p.deck || Math.hypot(p.x - BERTH_X, p.y - BERTH_Y) <= reach + SHIP.len / 2);
      },
      slotOf: (uid) => this.slotOf(uid),
      presentUids: () => this.players.filter((p) => p.online && p.deadUntil <= 0).map((p) => p.uid),
      story: (id) => void this.fireStory(id),
      shipHome: () => this.nav.homeNow(),
      freezeShip: () => this.releaseHelm(),
    };
  }

  /** Забрать со склада до `n` единиц: еда (самая простая первой) или перечисленные коды. Возвращает взятое. */
  private stockTake(codes: readonly string[] | 'food', n: number): number {
    const list = codes === 'food' ? Object.keys(this.store).filter((c) => isFoodCode(c) && this.store[c] > 0) : codes.filter((c) => (this.store[c] ?? 0) > 0);
    if (codes === 'food') {
      const val = (c: string) => NEEDS.foodGain[c] ?? FRUIT_HEAL[c] ?? 0;
      list.sort((a, b) => val(a) - val(b) || (a < b ? -1 : 1));
    }
    let left = n;
    for (const c of list) {
      const take = Math.min(left, this.store[c]);
      if (take <= 0) continue;
      this.setStore(c, this.store[c] - take);
      left -= take;
      if (left <= 0) break;
    }
    return n - left;
  }

  /** Действие главы 10 от клиента. */
  exAct(uid: string, op: unknown, arg?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0) return 'bad';
    return this.ex.act(uid, op, arg);
  }

  /** Мост для верфи: сырьё берётся с общего склада, бригада считается из жителей-корабелов. */
  private yardHost(): YardHost {
    return {
      yardBuilt: () => this.built(SHIPYARD_SITE),
      depotBuilt: () => this.built(SHIPSTORE_SITE),
      stock: (code) => this.store[code] ?? 0,
      setStock: (code, n) => this.setStore(code, n),
      crew: () => this.crew.shipyard ?? 0,
      touch: () => {
        this.dirty = true;
        this.exDirty = true;
      },
    };
  }

  /** Мост для корабля на стапеле: материалы со склада верфи, бригада корабелов. */
  private shipHost(): ShipHost {
    return {
      yardReady: () => this.built(SHIPYARD_SITE) && this.built(SHIPSTORE_SITE),
      touch: () => {
        this.dirty = true;
        this.exDirty = true;
        this.deckSync();
        if (this.shipSlipWas !== this.shipWalkKey()) {
          this.shipSlipWas = this.shipWalkKey();
          this.refreshWalk();
        }
      },
    };
  }
  private shipSlipWas = 0;
  /** Когда игрок (слот) сможет сдать следующий предмет на стройку корабля. */
  private shipDropAt: number[] = [];

  private dinghyBoat(): Boat | undefined {
    return this.boats.find((b) => b.id === DINGHY.id);
  }

  /** Сюжет открывает постройку шлюпки (после спасения). Идемпотентно. */
  openDinghy(): boolean {
    if (!this.shipUsable()) return false;
    if (!this.ship.dinghy.open) {
      this.ship.dinghy.open = true;
      this.dirty = true;
      this.exDirty = true;
    }
    return true;
  }

  /** До какого времени шлюпка ещё спускается. */
  private dinghyLowerUntil = 0;

  private seaClear(x: number, y: number): boolean {
    return (inWater(this.chapter, x, y) || insideRects(x, y, [SEA])) && !insideRects(x, y, shipLand(this.chapter, !!this.sites[DOCK_SITE]?.built));
  }

  private inHull(x: number, y: number): boolean {
    const [v, u] = worldToDeck(this.nav.x, this.nav.y, this.nav.h, x, y);
    return Math.abs(v) < SHIP.beam / 2 + 8 && u > -8 && u < SHIP.len + 8;
  }

  private moveDinghy(x: number, y: number, nx: number, ny: number): [number, number] {
    const ok = (a: number, b: number) => this.seaClear(a, b) && !this.inHull(a, b);
    return ok(nx, ny) ? [nx, ny] : ok(nx, y) ? [nx, y] : ok(x, ny) ? [x, ny] : [x, y];
  }

  /** Шлюпка убирается на борт; кто был в ней, оказывается на палубе у трапа. */
  private stowDinghy() {
    const boat = this.dinghyBoat();
    if (!boat) return;
    for (const p of this.crewOf(boat)) this.toDeck(p, 1);
    this.boats = this.boats.filter((b) => b !== boat);
    this.emit('Dy', 0, Math.round(boat.x), Math.round(boat.y), this.deg(boat.ang));
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
  }

  private toDeck(p: Player, side: number) {
    const L = DINGHY.ladder;
    const boat = this.boatOf(p);
    p.boat = 0;
    p.boatId = 0;
    p.fish = null;
    p.pw = 0;
    p.deck = true;
    p.lv = L.v * side;
    p.lu = L.u;
    [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
    this.emit('Bd', this.slotIndex(p), 0, boat?.id ?? 0);
    this.posDirty = true;
  }

  /** Борт (+1/-1), у которого стоит шлюпка. */
  private dinghySide(boat: Boat): number {
    return worldToDeck(this.nav.x, this.nav.y, this.nav.h, boat.x, boat.y)[0] < 0 ? -1 : 1;
  }

  /** `lower` спустить, `hoist` поднять, `board` сесть с палубы, `ladder` подняться из шлюпки по трапу. */
  private dinghyCmd(p: Player, what: unknown): UseResult {
    const g = this.ship.dinghy;
    if (!g.open || !g.done()) return 'locked';
    const L = DINGHY.ladder;
    const boat = this.dinghyBoat();
    const pos = this.deckPos(p);
    const atLadder = (side: number) => !!pos && Math.hypot(pos[0] - L.v * side, pos[1] - L.u) <= L.reach;
    const ladderWorld = (side: number) => deckToWorld(this.nav.x, this.nav.y, this.nav.h, (SHIP.beam / 2 + L.off) * side, L.u);
    if (what === 'lower') {
      if (boat) return 'busy';
      if (this.nav.moored || this.nav.anchorK < 0.98 || Math.abs(this.nav.v) > DINGHY.stillV) return 'anchor';
      if (!atLadder(1) && !atLadder(-1)) return 'far';
      const side = [atLadder(1) ? 1 : -1, atLadder(1) ? -1 : 1].find((s) => this.seaClear(...(ladderWorld(s) as [number, number])));
      if (side === undefined) return 'blocked';
      const [x, y] = ladderWorld(side);
      this.boats.push({ id: DINGHY.id, x, y, ang: this.nav.h, lostAt: 0, back: null, moved: true });
      this.dinghyLowerUntil = this.time + DINGHY.lowerMs;
      this.emit('Dy', 1, Math.round(x), Math.round(y), this.deg(this.nav.h));
    } else if (!boat) {
      return 'none';
    } else if (this.time < this.dinghyLowerUntil) {
      return 'busy';
    } else {
      const side = this.dinghySide(boat);
      const [lx, ly] = ladderWorld(side);
      const near = Math.hypot(boat.x - lx, boat.y - ly) <= L.reach;
      if (what === 'board') {
        if (p.boat || !atLadder(side) || !near) return 'far';
        if (this.crewOf(boat).length >= 2) return 'cap';
        p.deck = false;
        this.seat(p, boat);
      } else if (what === 'ladder') {
        if (p.boatId !== DINGHY.id || !near) return 'far';
        const role = p.boat;
        this.toDeck(p, side);
        this.handOver(boat, role);
      } else if (what === 'hoist') {
        if (this.crewOf(boat).length) return 'busy';
        if (!atLadder(side) || !near) return 'far';
        this.stowDinghy();
      } else return 'bad';
    }
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
    return 'ok';
  }

  /** Стройка корабля: овечка в строительной зоне сдаёт из рюкзака по одному нужному предмету. Корабелы за игроков не достраивают. */
  private stepShipSite(T: number) {
    if (this.ship.wrecked) return;
    const dinghy = this.ship.launch === 2 && this.ship.dinghy.open && !this.ship.dinghy.done();
    if (!dinghy && (this.ship.done() || (this.chapter < 35 && !this.ship.touched()))) return;
    for (const p of this.players) {
      const slot = this.slotIndex(p);
      if (!p.online || p.deadUntil > 0 || p.boat || p.carry.length === 0 || T < (this.shipDropAt[slot] ?? 0) || !insideRects(p.x, p.y, [SHIP.site])) continue;
      for (let k = p.carry.length - 1; k >= 0; k--) {
        const code = p.carry[k];
        const part = dinghy ? this.ship.dinghy : this.ship;
        const stage = part.stage;
        const i = (SHIP_CODES as readonly string[]).indexOf(code);
        if (i < 0) continue;
        const count = part.delivered[i] + 1;
        if (!part.add(code)) continue;
        p.carry.splice(k, 1);
        this.shipDropAt[slot] = T + SHIP.dropMs;
        this.posDirty = true;
        this.emit(dinghy ? 'Bg' : 'Bs', slot, code, stage, count);
        break;
      }
    }
  }

  private shipPersist(): PersistedShip | undefined {
    const s = this.ship.serialize();
    if (this.ship.launch !== 2) return s;
    const out = this.dinghyBoat();
    const g = s?.g && out ? { ...s.g, o: [Math.round(out.x), Math.round(out.y), this.deg(out.ang)] } : s?.g;
    return { ...(s ?? {}), n: this.nav.serialize(), g };
  }

  /** Режим проходимости палубы: 0 - нет (корабль ещё не на воде или в плавании), 1 - у причала при поднятом трапе, 2 - у причала, трап опущен. */
  private shipDeckMode(): 0 | 1 | 2 {
    if (!this.shipUsable() || !this.nav.atBerth()) return 0;
    return this.nav.rampOpen() ? 2 : 1;
  }

  /** Мост для хода корабля: вода без берега и причала, трап, дискретные изменения. */
  private navHost(): NavHost {
    const sea: Rect[] = [SEA];
    let land: Rect[] = [];
    let landKey = -1;
    return {
      clear: (x, y) => {
        const dock = !!this.sites[DOCK_SITE]?.built;
        const key = this.chapter * 2 + (dock ? 1 : 0);
        if (key !== landKey) {
          landKey = key;
          land = shipLand(this.chapter, dock);
        }
        return insideRects(x, y, sea) && !insideRects(x, y, land);
      },
      rampEmpty: () => {
        const R = SHIP.deck.ramp;
        const rect: Rect = { x0: -200, x1: -146, y0: SHIP.berth.y0 + R.u - R.hw - 6, y1: SHIP.berth.y0 + R.u + R.hw + 6 };
        return !this.players.some((p) => !p.deck && insideRects(p.x, p.y, [rect]));
      },
      touch: () => {
        this.dirty = true;
        this.exDirty = true;
        this.deckSync();
        if (this.shipSlipWas !== this.shipWalkKey()) {
          this.shipSlipWas = this.shipWalkKey();
          this.refreshWalk();
        }
      },
      bump: () => {
        if (this.time - this.navBumpAt > 600) this.emit('Sk');
        this.navBumpAt = this.time;
      },
    };
  }

  /** Игрок на борту (на палубе или у причала внутри борта). */
  private aboard(p: Player): boolean {
    if (p.deck) return true;
    return this.shipUsable() && this.nav.atBerth() && insideRects(p.x, p.y, shipDeckRects(false));
  }

  /** Положение игрока в координатах корабля (v, u), если он на борту. */
  private deckPos(p: Player): [number, number] | null {
    if (p.deck) return [p.lv, p.lu];
    if (!this.aboard(p)) return null;
    return worldToDeck(this.nav.x, this.nav.y, this.nav.h, p.x, p.y);
  }

  /** Пересчёт мира от положения корабля для игроков на палубе. */
  private placeDeckPlayers() {
    for (const p of this.players) {
      if (!p.deck) continue;
      [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
    }
  }

  /** Корабль отошёл от причала или пришвартовался: игроки на палубе переходят между «миром» и «кораблём» без скачка. */
  private deckSync() {
    const want = this.ship.launch === 2 && !this.nav.atBerth();
    if (want === this.deckMode) return;
    if (want) {
      // отход: все на палубе (у причала в мире) становятся частью корабля на тех же местах
      const rects = shipDeckRects(false);
      for (const p of this.players) {
        if (!insideRects(p.x, p.y, rects)) continue;
        [p.lv, p.lu] = worldToDeck(BERTH_X, BERTH_Y, BERTH_H, p.x, p.y);
        p.deck = true;
      }
    } else {
      for (const p of this.players) {
        if (!p.deck) continue;
        [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
        p.deck = false;
      }
    }
    this.deckMode = want;
    this.posDirty = true;
  }

  /** Состояние корабля, меняющее область ходьбы: 1 - корпус на стапеле, 2 - на плаву у причала (палуба проходима). */
  private shipWalkKey(): number {
    return (this.shipOnSlip() ? 1 : 0) + this.shipDeckMode() * 2;
  }

  /** Состояние главы 10 для клиентов: вехи экспедиции и верфь (строка верфи только когда она есть). */
  exView(): ({ y?: number[]; sh?: number[]; sd?: number[]; dg?: number[]; gr?: number[]; pf?: number[]; tr?: number[]; sw?: 1; sg?: 1; iv?: 1; nx?: 1; wp?: number[]; wq?: number[]; cr?: number[]; cs?: number[]; bog?: ReturnType<Swamp['view']>; oath?: ReturnType<Oath['view']> & { br: number[][] }; deep?: ReturnType<Deep['view']> & { br: number[][] } } & ReturnType<Expedition['view']>) | undefined {
    const live = this.chapter >= 31 || this.ex.touched();
    if (!live) return undefined;
    const v: { y?: number[]; sh?: number[]; sd?: number[]; dg?: number[]; gr?: number[]; pf?: number[]; tr?: number[]; sw?: 1; sg?: 1; iv?: 1; nx?: 1; wp?: number[]; wq?: number[]; cr?: number[]; cs?: number[]; bog?: ReturnType<Swamp['view']>; oath?: ReturnType<Oath['view']> & { br: number[][] }; deep?: ReturnType<Deep['view']> & { br: number[][] } } & ReturnType<Expedition['view']> = this.ex.view();
    if (this.chapter >= 33 || this.yard.touched()) v.y = this.yard.row();
    if (this.ship.wrecked) v.sw = 1;
    if (this.invite && chapterDefOf(this.campaignReg, this.chapter)) v.iv = 1;
    if (this.lingering() !== undefined && chapterDefOf(this.campaignReg, this.chapter)) v.nx = 1;
    // дальше кампания закрыта - это только подсказка «плывите домой», и только когда новый корабль уже куплен
    if (this.chapter > WARREN_LAST && (chapterDefOf(this.campaignReg, this.chapter) ? this.southPending() : this.cafe.bought && this.south < 2)) v.sg = 1;
    if (storyOfChapter(this.chapter)?.zone === WARREN_ZONE) {
      v.wp = this.warren.row();
      v.wq = this.warren.trials.row(this.time);
    }
    if (storyOfChapter(this.chapter)?.zone === OATH_ZONE) {
      const uids = this.players.map((p) => p.uid);
      v.oath = { ...this.oath.view(uids), br: this.breath.view(uids) };
    }
    if (storyOfChapter(this.chapter)?.zone === DEEP_ZONE) {
      const uids = this.players.map((p) => p.uid);
      v.deep = { ...this.deep.view(uids), br: this.breath.view(uids) };
    }
    if (storyOfChapter(this.chapter)?.zone === SWAMP_ZONE) v.bog = this.bog.view((id) => this.zoneSeen(SWAMP_ZONE, id), this.players.map((p) => p.uid), this.time);
    if (this.cafeReady()) {
      v.cr = this.kitchen.handRow();
      v.cs = this.kitchen.stationRow();
    }
    if (this.chapter >= 35 || this.ship.touched()) v.sh = this.ship.launch === 2 ? [...this.ship.row(), ...this.nav.row()] : this.ship.row();
    if (v.sh && !this.ship.done()) v.sd = [...this.ship.delivered];
    const g = this.ship.dinghy;
    if (g.open) v.dg = [g.stage, this.dinghyBoat() ? 1 : 0, ...g.delivered];
    if (this.ex.sq() >= SQ.home) v.gr = [this.ship.gear.suit ? 1 : 0, this.ship.gear.spears, this.ship.gear.hooked ? 1 : 0];
    if (this.ex.route() === ROUTE.pirates) v.pf = [this.ship.gear.flames];
    if (this.ship.trophy) v.tr = this.trophyRow();
    return v;
  }

  /** Сообщение `ex` клиентам нужно (состояние экспедиции изменилось): забирается менеджером один раз. */
  cafe = new Cafe();
  south: 0 | 1 | 2 = 0;
  invite = false;
  onward = 0;

  /** Финал территории изменил мир: дальше не уводим, пока игрок сам не решит идти. Возвращает номер этой территории. */
  private lingering(): number | undefined {
    const from = LINGER[this.chapter];
    return from !== undefined && this.onward < this.chapter && this.zoneSeen(from, 29) ? from : undefined;
  }

  private goOnward(): UseResult {
    if (this.lingering() === undefined) return 'bad';
    this.onward = this.chapter;
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  /** Согласие на приглашение: дальше обычный переход сюжета. Прогресс не меняется. */
  private acceptInvite(): UseResult {
    if (!this.invite) return 'bad';
    this.invite = false;
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  /**
   * Корабль разбивался (или куплен новый), а на юг команда ещё не вышла: следующая территория после Варрена закрыта.
   * В сохранениях без крушения таких признаков нет - их это не касается.
   */
  southPending(): boolean {
    return (this.ship.wrecked || this.cafe.bought) && this.south < 2;
  }

  /** Новый корабль побывал в родной гавани и вышел из неё с ключом - путь на юг открыт. */
  private stepSouth() {
    if (!this.cafe.bought || this.south === 2 || this.chapter <= WARREN_LAST || !chapterDefOf(this.campaignReg, this.chapter) || !this.players.some((p) => p.online)) return;
    if (this.nav.moored && !this.nav.docking) {
      if (!this.south) {
        this.south = 1;
        this.dirty = true;
      }
    } else if (this.south === 1 && !this.nav.moored) {
      this.south = 2;
      this.releaseHelm();
      this.nav.homeNow();
      this.dirty = true;
      this.exDirty = true;
    }
  }

  /** Кафе открыто с этой подглавы и остаётся после главы. */
  cafeReady(): boolean {
    return this.chapter >= CAFE.from;
  }

  /** Изменившееся состояние кафе для события `cf`; без изменений - `undefined`. */
  takeCafe() {
    if (!this.cafe.dirty || !this.cafeReady()) return undefined;
    this.cafe.dirty = false;
    this.dirty = true;
    return this.cafe.view(this.time);
  }

  /** Новое судно за монеты кафе: один раз, снимает «разбит». */
  buyCafeShip(): boolean {
    if (!this.cafeReady() || !this.cafe.buyShip()) return false;
    this.ship.wrecked = false;
    // новое судно ждёт у острова кроликов, а не дома: домой его ведут сами (иначе путь на юг засчитался бы сразу)
    const Z = PIRATES.escape;
    this.releaseHelm();
    Object.assign(this.nav, { x: Z.x, y: Z.y, h: -Math.PI / 2, v: 0, moored: false, docking: null, sailWant: false, sailK: 0, gwWant: false, gwK: 0, anchorWant: true, anchorK: 1 });
    this.dirty = true;
    this.exDirty = true;
    return true;
  }

  takeExDirty(): boolean {
    const d = this.exDirty;
    this.exDirty = false;
    return d;
  }

  /** Закрытое тестирование: менеджер сообщает, что все участники комнаты в списке (или нет). Блок мог открыться или закрыться. */
  setPreview(ok: boolean): boolean {
    if (this.preview === ok) return false;
    this.preview = ok;
    return this.refreshCampaign();
  }

  /** Заходила ли комната в контент, не опубликованный для всех: войти в неё могут только участники из списка. */
  needsPreview(): boolean {
    return reachedUnpublished(this.campaignReg, this.reached, this.wallNow());
  }

  /** Что показать клиенту о кампании этой комнаты; уведомление - своё у каждого игрока. */
  campaignInfo(uid?: string): CampaignView {
    return campaignView(this.campaignReg, this.campaignEnd, uid ? (this.campaignSeen[uid] ?? 0) : Number.MAX_SAFE_INTEGER, publishedEnd(this.campaignReg, this.wallNow(), this.preview));
  }

  /** Игрок увидел уведомление о блоке: ему больше не показываем (партнёру - его собственное). Только вперёд, только про доступные блоки. */
  ackCampaign(uid: string, blockId: number): boolean {
    const known = this.campaignInfo(uid).blocks.some((b) => b.id === blockId);
    if (!known || blockId <= 1 || blockId <= (this.campaignSeen[uid] ?? 0)) return false;
    this.campaignSeen[uid] = blockId;
    this.dirty = true;
    return true;
  }

  /** Глава змінює відкриті території: перераховуємо область ходьби й доступні вузли. */
  private setChapter(ch: number) {
    ch = ch | 0;
    this.campaignEnd = availableEnd(this.campaignReg, ch, this.reached, this.wallNow(), this.preview);
    this.chapter = Math.max(1, Math.min(this.campaignEnd + 1, ch));
    this.reached = Math.max(this.reached, Math.min(this.chapter, this.campaignEnd));
    if (this.chapter > this.campaignEnd && !this.held && this.playDone === undefined && this.play > 0) {
      this.playDone = Math.round(this.play);
      this.dirty = true;
    }
    if (this.chapter === SIEGE.chapter) this.siegeAt = this.time + SIEGE.prepMs;
    this.refreshWalk();
    if (this.chapter >= 24) this.splitFort();
    this.refreshNodes();
  }

  private refreshNodes() {
    this.activeNodes = [];
    this.map.nodes.forEach((n, i) => {
      if (nodeActive(n, this.chapter)) this.activeNodes.push(i);
    });
  }

  private moveNode(i: number, x: number, y: number) {
    // объект заменяется, а не правится: `home` должна помнить исходную карту
    this.map.nodes[i] = { ...this.map.nodes[i], x, y, cleared: false };
    this.moved.add(i);
  }

  /** Деревья и камни с праздничной площади переезжают на другое место: запас ресурсов не меняется. */
  /** Пассажирские сани: только по открытой суше, мимо домов, деревьев, камней, ёлки и лавок. */
  private sleighClear(x: number, y: number): boolean {
    if (!cartPositionClear(this.walk, this.sites, x, y, SLEIGH.radius)) return false;
    if (this.winter.on('tree') && Math.hypot(x - TREE.x, y - TREE.y) < 62) return false;
    if (this.winter.on('fair') && inFair(x, y)) return false;
    return !this.map.nodes.some((n) => !n.cleared && Math.abs(n.x - x) < 34 && Math.abs(n.y - y) < 34);
  }

  /** Узлы с площади и из-под лавок переезжают на свободные места. */
  private clearPlaza() {
    this.map.nodes.forEach((n, i) => {
      if (n.cleared || !((this.winter.on('tree') && inPlaza(n.x, n.y, 20)) || (this.winter.on('fair') && inFair(n.x, n.y, 16)))) return;
      const spot = this.freeSpot(i);
      if (!spot) return;
      this.moveNode(i, spot.x, spot.y);
      this.dirty = true;
      this.emit('n', i, this.res[i], spot.x, spot.y);
    });
  }

  /** Занято ли место тем, что появилось во время игры. `keep` - насколько далеко держаться от игроков. */
  private spotTaken(x: number, y: number, keep: number): boolean {
    const near = (q: { x: number; y: number }, r: number) => Math.hypot(x - q.x, y - q.y) < r;
    if (this.winter.on('tree') && inPlaza(x, y, 30)) return true;
    if (this.winter.on('fair') && inFair(x, y, 24)) return true;
    if (this.players.some((p) => p.online && near(p, keep))) return true;
    if (this.wolves.some((w) => near(w, 70))) return true;
    for (let i = 0; i < this.residents.length; i++) {
      if (this.shownX[i] !== undefined && !this.shownIn[i] && Math.hypot(x - this.shownX[i], y - this.shownY[i]) < 50) return true;
    }
    if (this.camps.some((c) => near(c, 80)) || this.chests.some((c) => near(c, 60))) return true;
    if (this.cart && near(this.cart, 90)) return true;
    if (this.benches.some((b) => near({ x: b[1], y: b[2] }, 70)) || this.swings.some((b) => near({ x: b[1], y: b[2] }, 80))) return true;
    return this.herbSpotsList().some((q) => near(q, 40)) || this.mushSpots().some((q) => near(q, 40)) || goldSpots().some((q) => near(q, 90));
  }

  private freeSpot(i: number): { x: number; y: number } | null {
    const find = (keep: number) => findSpot(this.map.nodes, i, this.spotRand, (x, y) => this.spotTaken(x, y, keep));
    return find(RESOURCES.playerSoft) ?? find(RESOURCES.playerHard);
  }

  /**
   * После загрузки: узел, на чьём новом месте теперь постройка или вещь игрока, переезжает. Узлы на исходных местах трогаем,
   * только если они закрывают грядки или выглядят лежащими на крыше.
   */
  private settleNodes(saved: ReadonlySet<number>) {
    this.map.nodes.forEach((n, i) => {
      if (this.moved.has(i) || n.cleared || !RESOURCES.relocate.has(n.kind) || !misplacedNode(n.x, n.y, n.t, (id) => !!this.sites[id]?.built)) return;
      const spot = this.freeSpot(i);
      if (spot) this.moveNode(i, spot.x, spot.y);
    });
    for (const i of this.moved) {
      const n = this.map.nodes[i];
      // место добавочного узла из старого сохранения ещё не проверялось на вещи игроков
      if (fixedSpotOk(n.x, n.y, n.t) && (saved.has(i) || !this.spotTaken(n.x, n.y, 0))) continue;
      const spot = this.freeSpot(i);
      if (spot) this.moveNode(i, spot.x, spot.y);
    }
  }

  static restore(p: PersistedRoom, rand?: () => number, campaign?: { registry?: CampaignRegistry; now?: () => number; preview?: boolean; sandbox?: boolean }): KingdomRoom {
    const room = new KingdomRoom(p.seed, rand, p.mode === 'solo' ? 'solo' : 'coop', campaign);
    room.beasts = Number.isInteger(p.beasts) ? Math.max(0, p.beasts!) & 15 : 0;
    room.bearCubsDone = p.bc === 1;
    room.templeGuardClear = p.templeGuardClear === true;
    room.zones = INTERIORS.map((d, i) => cleanZone(d, Array.isArray(p.zn) ? p.zn[i] : undefined));
    room.fort = Number.isInteger(p.fort) ? Math.max(0, p.fort!) & 15 : 0;
    room.secret = cleanSecret(p.secret);
    if (room.secret.o) room.zones[SECRET.sanctum][0] |= 2;
    room.restoreChapter(p.chapter);
    // старый формат `cs` (на комнату) считаем подтверждённым всеми сохранёнными игроками
    if (Number.isInteger(p.cs) && p.cs! > 0) for (const pl of p.players ?? []) room.campaignSeen[pl.uid] = p.cs!;
    for (const [u, n] of Object.entries(p.csu ?? {})) if (typeof u === 'string' && Number.isInteger(n) && n > 0) room.campaignSeen[u] = n;
    room.playCur = typeof p.pc === 'number' && Number.isFinite(p.pc) ? Math.max(0, Math.round(p.pc)) : 0;
    for (const [b, ms] of Object.entries(p.pb ?? {})) if (Number.isFinite(ms) && ms >= 0) room.playBlocks[Number(b)] = Math.round(ms);
    for (const [c, ms] of Object.entries(p.cm ?? {})) if (Number.isFinite(ms) && ms >= 0) room.chapterMs[Number(c)] = Math.round(ms);
    room.play = typeof p.play === 'number' && Number.isFinite(p.play) ? Math.max(0, Math.round(p.play)) : 0;
    room.playDone = typeof p.playDone === 'number' && Number.isFinite(p.playDone) ? Math.max(0, Math.round(p.playDone)) : undefined;
    room.done = new Set(p.done ?? []);
    room.totalMs = totalPlayOf(p);
    room.playPartial = playPartialOf(p, room.campaignEnd);
    room.chapterDates = cleanDates(p.cd);
    room.firstRuns = cleanRuns(p.cf);
    // старое сохранение: текущая глава началась неизвестно когда
    if (p.tt === undefined && room.totalMs > 0) room.chapterDates[room.chapter] ??= [0, 0];
    room.cpChapter = cleanCheckpoint(p.rp?.c);
    room.cpBlock = cleanCheckpoint(p.rp?.b);
    if (room.done.has(30) && p.templeReserve) {
      for (const code of Object.keys(room.templeReserve) as Array<keyof typeof TEMPLE_FINAL_LOOT>) {
        const n = p.templeReserve[code];
        if (typeof n === 'number' && Number.isFinite(n)) room.templeReserve[code] = Math.max(0, Math.min(TEMPLE_FINAL_LOOT[code], Math.floor(n)));
      }
    }
    room.rewardees = { ...(p.rewardees ?? {}) };
    room.achieved = Object.fromEntries(Object.entries(p.ac ?? {}).filter(([id, who]) => isAchievement(id) && Array.isArray(who)));
    room.noBackpay = new Set([...(p.nb ?? []), ...noBackpayOf(p.done ?? [], p.rv ?? 0)]);
    for (const [i, left, regenIn] of p.nodes ?? []) {
      if (i >= 0 && i < room.res.length) {
        room.res[i] = Math.max(0, Math.min(nodeMax(room.map.nodes[i].kind), left | 0));
        room.regenAt[i] = room.res[i] === 0 ? Math.max(0, regenIn | 0) || 1 : 0;
      }
    }
    const saved = new Set<number>();
    for (const row of p.mv ?? []) {
      if (!Array.isArray(row)) continue;
      const [i, x, y] = row;
      const n = Number.isInteger(i) ? room.map.nodes[i] : undefined;
      if (!n || !Number.isFinite(x) || !Number.isFinite(y) || !insideRects(x, y, [TERRITORIES[n.t].rect])) continue;
      room.moveNode(i, x, y);
      saved.add(i);
    }
    room.refreshNodes();
    for (const s of p.sites ?? []) {
      if (s.id >= 0 && s.id < room.sites.length) {
        const built = !!s.built;
        const level = built ? Math.max(1, Math.min(maxLevelOf(SITES[s.id].type), (s.level ?? 1) | 0)) : 0;
        const stock = Math.max(0, Math.min(STOCK_CAP + 2 * (MAX_LEVEL - 1), (s.stock ?? 0) | 0));
        room.sites[s.id] = { have: { ...s.have }, built, level, stock };
      }
    }
    room.refreshWalk();
    room.helper.restore(p.helper);
    // склад і інструменти (старі збереження: меч - з кузні, щоб шкода не змінилась)
    for (const [code, n] of Object.entries(p.store ?? {})) {
      if (code in STORE_RES && typeof n === 'number' && Number.isFinite(n) && n > 0) room.store[code] = n | 0;
    }
    if (p.armory && typeof p.armory === 'object') {
      const cl = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v | 0)) : 0);
      room.armory = { b: cl(p.armory.b, ARMORY.maxBows), s: cl(p.armory.s, ARMORY.maxShields), n: cl(p.armory.n, ARMORY.maxArrows) };
    }
    if (Array.isArray(p.tools)) {
      room.tools = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(i === BAG ? TOOLS.bagMaxLevel : TOOLS.maxLevel, (p.tools![i] ?? 0) | 0))) as Tools;
    } else {
      const f = room.sites[FORGE_SITE];
      room.tools[SWORD] = (f.built ? 1 : 0) + (f.built && f.level >= 3 ? 1 : 0);
    }
    // побудовані будівлі раніше накопичували ресурси на покращення в `have`: тепер покращення платиться зі складу, переносимо туди
    room.sites.forEach((st) => {
      if (!st.built) return;
      for (const [t, n] of Object.entries(st.have) as [ResType, number][]) {
        if (n > 0) room.store[RES_CODE[t]] = (room.store[RES_CODE[t]] ?? 0) + (n | 0);
      }
      st.have = {};
    });
    for (const k of Object.keys(room.stats) as (keyof Stats)[]) {
      const v = p.stats?.[k];
      if (typeof v === 'number' && Number.isFinite(v)) room.stats[k] = Math.max(0, v | 0);
    }
    // Старые счётчики могли учитывать одно похищение в обоих полях.
    if (p.stats?.protected === undefined) room.stats.protected = Math.max(room.stats.kk, room.stats.resc);
    for (const r of p.residents ?? []) {
      const [id, kid, home, growIn, hp, st0, untilIn = 0, lair = 0, food = NEEDS.start, water = NEEDS.start, job = 0, cell = 0, shornLeft = 0, protectionCredited = 0, boatId = 0] = r;
      if (!Number.isInteger(id) || id < 1 || !room.sites[home]?.built || room.residents.some((x) => x.id === id)) continue;
      const k = kid === 1;
      const st = st0 >= RES_OK && st0 <= RES_HOME ? (st0 === RES_HOME ? RES_OK : st0 | 0) : RES_OK;
      const res: Resident = {
        id,
        kid: k,
        home,
        growAt: k ? Math.max(1, growIn | 0) : 0,
        hp: Math.max(st === RES_WOUNDED ? 0 : 1, Math.min(k ? POP.hpKid : POP.hpAdult, hp | 0)),
        st,
        until: 0,
        hurtAt: -1e9,
        lair: lair === 1 ? 1 : 0,
        carrier: 0,
        protectionCredited: protectionCredited === 1,
        immuneUntil: 0,
        food: Math.max(0, Math.min(100, Number.isFinite(food) ? food : NEEDS.start)),
        water: Math.max(0, Math.min(100, Number.isFinite(water) ? water : NEEDS.start)),
        job: JOBS[job] && !k ? job | 0 : 0,
        cell: cell >= 0 && cell <= 4 ? cell | 0 : 0,
        shornUntil: shornLeft > 0 ? Math.round(shornLeft) : 0,
        boatId: Math.max(0, boatId | 0),
      };
      // волков не сохраняем: унесённый (даже «в пути») ждёт в логове; таймер - сколько осталось, но не меньше половины окна (не наказываем за перезапуск)
      if (st === RES_TAKEN) res.until = Math.max(RAID.rescueMs / 2, untilIn | 0) || RAID.rescueMs;
      else if (st === RES_WOUNDED) res.until = Math.max(1, untilIn | 0) || RAID.woundMs;
      room.residents.push(res);
    }
    room.nextResId = Math.max(p.nextRes ?? 1, ...room.residents.map((r) => r.id + 1), 1);
    room.popAt = Math.max(0, p.popIn ?? 0);
    if (typeof p.clock === 'number' && Number.isFinite(p.clock) && p.clock >= 0) room.clockBase = p.clock;
    // сюжет главы 15: сохранённый налёт продолжается; королевство, уже прошедшее главу 15 по старой кампании, получает вступление (без повторных наград)
    if (p.story15 === 2 || p.story15 === 3) room.story15 = p.story15;
    else if (p.chapter >= 16) room.story15 = 2;
    room.foxAt = p.story15 === 2 ? TRAP.foxEveryMs : TRAP.introMs;
    room.rod = !!p.rod;
    room.boarded = !!p.boarded;
    room.clues = Number.isInteger(p.clues) ? Math.max(0, p.clues!) & ((1 << CLUES.length) - 1) : 0;
    // лодки стоят там, где их оставили; вне воды - возвращаются к причалу. Старые сохранения: одна лодка в `boat`. id не дублируются
    room.boatLvl = Math.max(1, Math.min(BOAT.levels.length, Number.isInteger(p.boatLv) ? (p.boatLv as number) : 1));
    const savedBoats: number[][] = Array.isArray(p.boats) ? p.boats.map((b) => [...b]) : Array.isArray(p.boat) && p.boat.length === 3 ? [[1, ...p.boat]] : [];
    for (const b of savedBoats.slice(0, BOATS.max * 2)) {
      if (room.boats.length >= BOATS.max || b.length < 4 || !b.every((v) => Number.isFinite(v))) continue;
      const [bid, bx, by, ba] = b;
      const id = Number.isInteger(bid) && bid >= 1 && !room.boats.some((q) => q.id === bid) ? bid : room.nextBoatId;
      const pose = room.restoreBoatPose(bx, by, (ba * Math.PI) / 180);
      room.boats.push({ id, ...pose, lostAt: 0, back: null, moved: false });
      room.nextBoatId = Math.max(room.nextBoatId, id + 1);
    }
    if (room.chapter >= RIVER.chapter) {
      for (const boat of room.boats) room.migrateRetiredLandingBoat(boat);
    }
    if (p.cart && room.sites[SAWMILL_SITE].built) {
      const { x, y, ang, cargo } = p.cart;
      const position = cartPositionClear(room.walk, room.sites, x, y) ? { x, y } : room.cartParking(SITES[SAWMILL_SITE]);
      if (position) room.cart = {
        ...position,
        ang: Number.isFinite(ang) ? ang : Math.PI,
        level: Math.min(CART_MAX_LEVEL, Math.max(1, Math.floor(p.cart.level ?? 1) || 1)),
        cargo: [],
      };
      if (room.cart && Array.isArray(cargo)) room.cart.cargo = cargo.slice(0, cartCapOf(room.cart.level!)).filter((code) => room.codeUnlocked(code));
    }
    for (const c of (p.chests ?? []).slice(0, CHEST.max)) {
      if (!c || !Number.isInteger(c.id) || c.id < 1 || room.chests.some((q) => q.id === c.id)) continue;
      const cargo = Array.isArray(c.cargo) ? c.cargo.filter((code) => typeof code === 'string' && code in STORE_RES).slice(0, CHEST.cap) : [];
      const at = Number.isFinite(c.x) && Number.isFinite(c.y) && room.chestClear(c.x, c.y) ? { x: c.x, y: c.y } : room.chestSpot(Number(c.x) || SPAWN.x, Number(c.y) || SPAWN.y);
      room.chests.push({ id: c.id, ...at, cargo, by: null, lv: room.clampChestLv(c.lv) });
    }
    room.nextChestId = Math.max(1, ...room.chests.map((c) => c.id + 1), Number.isInteger(p.nextChest) ? (p.nextChest as number) : 1);
    // пассажиры лодки живут вместе с лодкой: нет лодки - ждут на острове (никто не теряется)
    for (const r of room.residents) {
      if (r.st !== RES_BOAT) continue;
      if (room.boats.length === 0) r.st = RES_WAIT;
      else if (!room.boats.some((b) => b.id === r.boatId)) r.boatId = room.boats[0].id;
    }
    room.foxCleared = (p.foxCleared ?? 0) & 7;
    for (const c of (p.camps ?? []).slice(0, CAMP.max)) {
      const [id, x, y, fuel, lit, pot, rec, prog, ready, spent] = c;
      if (![id, x, y, fuel, rec, prog].every((v) => typeof v === 'number' && Number.isFinite(v)) || room.camps.some((q) => q.id === id)) continue;
      const recipe = RECIPES[rec as number];
      const f = Math.max(0, Math.min(CAMP.fuelMaxMs, fuel as number));
      room.camps.push({
        id: id as number,
        x: x as number,
        y: y as number,
        fuel: f,
        lit: !!lit && f > 0,
        pot: !!pot,
        cook: recipe ? { recipe: recipe.id, ms: Math.max(0, Math.min(recipe.ms, prog as number)), spent: String(spent ?? '').split('').filter((ch) => ch in STORE_RES) } : null,
        ready: String(ready ?? '').split('').filter((ch) => RECIPES.some((rc) => rc.code === ch)).slice(0, CAMP.readyMax),
      });
      room.nextCampId = Math.max(room.nextCampId, (id as number) + 1);
    }
    (p.beds ?? []).slice(0, GARDEN.beds).forEach(([c, soil, g, wet], i) => {
      room.beds[i] = { c: c >= 0 && c <= GARDEN.herbCrop ? c | 0 : 0, soil: soil ? 1 : 0, g: Math.max(0, g | 0), u: 0, w: Math.max(0, wet | 0) };
    });
    room.gtools = (p.gtools ?? 0) & 7;
    (p.mush ?? []).slice(0, MUSH.count).forEach((t, i) => (room.mushAt[i] = Math.max(0, t | 0)));
    (p.herb ?? []).slice(0, HERB.count).forEach((t, i) => (room.herbAt[i] = typeof t === 'number' && Number.isFinite(t) ? Math.max(0, t | 0) : 0));
    if (p.apoth && typeof p.apoth === 'object') {
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
      let total = 0;
      for (const row of Array.isArray(p.apoth.q) ? p.apoth.q : []) {
        const r = Array.isArray(row) ? row : [];
        const id = num(r[0]) | 0;
        const n = Math.min(num(r[1]) | 0, APOTHECARY.queueMax - total);
        if (id < 0 || id >= MEDICINES.length || n < 1) continue;
        room.apoth.q.push([id, n]);
        total += n;
      }
      const head = room.apoth.q[0];
      room.apoth.p = head ? Math.max(0, Math.min(MEDICINES[head[0]].ms, num(p.apoth.p))) : 0;
      MEDICINES.forEach((_, i) => (room.apoth.d[i] = Math.max(0, Math.min(APOTHECARY.readyMax, num(Array.isArray(p.apoth!.d) ? p.apoth!.d[i] : 0) | 0))));
    }
    {
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
      const spots = goldSpots();
      (Array.isArray(p.gold) ? p.gold.slice(0, GOLD_MAX_SPOTS) : []).forEach((row, i) => {
        if (i >= spots.length || !Array.isArray(row)) return;
        const cap = spots[i].cap;
        const res = Math.max(0, Math.min(cap, num(row[0]) | 0));
        room.goldRes[i] = res;
        room.goldAt[i] = res < cap ? Math.max(1, Math.min(GOLD.regenMs, num(row[1]) | 0)) : 0;
      });
      room.mineOpen = p.mine === 1;
      if (p.smelt && typeof p.smelt === 'object') {
        room.smelt.q = Math.max(0, Math.min(SMELTER.queueMax, num(p.smelt.q) | 0));
        room.smelt.p = room.smelt.q > 0 ? Math.max(0, Math.min(SMELTER.ms, num(p.smelt.p))) : 0;
        room.smelt.d = Math.max(0, Math.min(SMELTER.readyMax, num(p.smelt.d) | 0));
      }
    }
    room.lore = typeof p.lore === 'number' && Number.isInteger(p.lore) ? p.lore & DIALOG_MASK : 0;
    room.ex = Expedition.restore(room.exHost(), p.ex);
    room.yard = Shipyard.restore(room.yardHost(), p.yard);
    room.ship = ShipBuild.restore(room.shipHost(), p.ship);
    const dg = room.ship.dinghy.open && room.ship.dinghy.done() ? p.ship?.g?.o : undefined;
    if (Array.isArray(dg) && dg.length === 3 && dg.every((v) => Number.isFinite(v))) room.boats.push({ id: DINGHY.id, x: dg[0], y: dg[1], ang: (dg[2] * Math.PI) / 180, lostAt: 0, back: null, moved: false });
    room.nav = ShipNav.restore(room.navHost(), room.ship.launch === 2 ? p.ship?.n : undefined);
    room.deckMode = room.ship.launch === 2 && !room.nav.atBerth();
    room.shipSlipWas = room.shipWalkKey();
    room.refreshWalk();
    room.restoreHen(p.hen);
    room.restoreAncient(p.anc);
    room.restoreTrade(p.trade);
    room.syncHomes(true);
    // стражники, здоровье строений, проклятые волки (волки не сохраняются: проклятый житель возвращается волком в логове)
    room.nextGuardId = Math.max(p.nextGuard ?? 1, 1);
    for (const k of Object.keys(room.life) as (keyof typeof room.life)[]) {
      const v = p.life?.[k];
      if (typeof v === 'number' && Number.isFinite(v)) room.life[k] = Math.max(0, v | 0);
    }
    for (const g of (p.guards ?? []).slice(0, GUARD.max)) {
      const [id, hp, st, untilIn] = g;
      if (!room.sites[BARRACKS_SITE]?.built || !Number.isInteger(id) || id < 1) continue;
      const b = SITES[BARRACKS_SITE];
      room.guards.push({ id, x: b.x, y: b.y + 70, hp: Math.max(1, hp | 0), st: st === 1 ? 1 : 0, until: st === 1 ? Math.max(1, untilIn | 0) : 0, atkAt: 0, ang: 0, mode: 0 });
      room.nextGuardId = Math.max(room.nextGuardId, id + 1);
    }
    SITES.forEach((_, id) => room.structInit(id));
    if (room.chapter >= 24) room.splitFort();
    for (const r of room.residents) if (r.st === RES_CURSED) room.spawnCursedWolf(r, 0);
    if (room.chapter === SIEGE.chapter) room.siegeAt = SIEGE.prepMs;
    for (const pl of (p.players ?? []).slice(0, room.mode === 'solo' ? 1 : 2)) {
      const np = room.makePlayer(pl.uid, pl.name, pl.skin, pl.x, pl.y, pl.carry);
      np.gear = Math.max(0, (pl.gear ?? 0) | 0) & (GEAR_BOW | GEAR_SHIELD | GEAR_TORCH | GEAR_BELL | GEAR_ARMOR);
      np.bellOn = !!(np.gear & GEAR_BELL) && pl.bo === true;
      np.torch = !!(np.gear & GEAR_TORCH) && pl.torch === true;
      // стрелы остаются у игрока и без лука (лук мог остаться в оружейной)
      np.arrows = Math.max(0, Math.min(BOW.quiverMax, (pl.arrows ?? 0) | 0));
      np.weapon = np.gear & GEAR_BOW && pl.weapon === 1 ? 1 : 0;
      np.auto = pl.auto !== false;
      np.wings = pl.wings === true;
      np.parrotOff = pl.po === true;
      np.templeArmor = pl.ta === true;
      np.dlgSeen = typeof pl.ds === 'number' && Number.isInteger(pl.ds) ? pl.ds & DIALOG_MASK : 0;
      np.flyCdUntil = typeof pl.wc === 'number' && Number.isFinite(pl.wc) ? Math.max(0, Math.min(WINGS.cooldownMs, pl.wc)) : 0;
      if (room.deckMode && Array.isArray(pl.dk) && Number.isFinite(pl.dk[0]) && Number.isFinite(pl.dk[1])) {
        // на палубе идущего корабля: возвращается на то же место корабля
        np.deck = true;
        np.lv = Math.max(-200, Math.min(200, pl.dk[0]));
        np.lu = Math.max(0, Math.min(SHIP.len, pl.dk[1]));
        [np.x, np.y] = deckToWorld(room.nav.x, room.nav.y, room.nav.h, np.lv, np.lu);
      } else room.restorePlayerShore(np);
      room.players.push(np);
    }
    // місткість могла впасти (рюкзак повинен вміщатись)
    for (const pl of room.players) pl.carry.length = Math.min(pl.carry.length, room.capacity());
    room.weather.restore(p.weather, room.clock());
    if (typeof p.bellLeft === 'number' && Number.isFinite(p.bellLeft)) {
      room.bellReadyAt = Math.min(BELL_COOLDOWN, Math.max(0, p.bellLeft));
    }
    for (const row of (p.benches ?? []).slice(0, BENCH.max)) {
      if (!Array.isArray(row) || row.length !== 4 || !row.every(Number.isSafeInteger)) continue;
      const [id, x, y, rotation] = row;
      if (id < 1 || rotation < 0 || rotation > 3 || room.benches.some(b => b[0] === id)) continue;
      if (insideRects(x, y, room.walk) && interiorAt(x, y) < 0) room.benches.push(row.slice() as Bench);
    }
    room.nextBenchId = Math.max(0, ...room.benches.map(b => b[0])) + 1;
    for (const row of (p.swings ?? []).slice(0, SWING.max)) {
      if (!Array.isArray(row) || row.length !== 4 || !row.every(Number.isInteger)) continue;
      const [id, x, y, rotation] = row;
      if (id < 1 || rotation < 0 || rotation > 1 || room.swings.some(b => b[0] === id)) continue;
      if (insideRects(x, y, room.walk) && interiorAt(x, y) < 0) room.swings.push(row.slice() as Swing);
    }
    room.nextSwingId = Math.max(0, ...room.swings.map(b => b[0])) + 1;
    room.winter.load(p.winter);
    room.warren = Warren.restore(p.wp);
    room.bog = Swamp.restore(p.bog);
    room.oath = Oath.restore(room.solo, p.oath);
    room.breath = Breath.restore(p.air);
    room.deep = Deep.restore(room.solo, p.deep);
    room.cafe = Cafe.restore(p.cafe);
    room.south = p.so ?? 0;
    room.onward = p.on ?? 0;
    // такие сохранения без ревизии наград: без согласия никуда не переносим; уже стоящих в норе возвращаем домой
    room.invite = p.inv === 1 || (p.rv === undefined && p.chapter > ISLE.last && p.chapter <= WARREN_LAST);
    if (room.invite) {
      room.players.forEach((q, i) => {
        if (interiorAt(q.x, q.y) !== WARREN_ZONE) return;
        q.x = SPAWN.x + (i === 0 ? -26 : 26);
        q.y = SPAWN.y;
      });
    }
    room.spotRand = rng(p.seed ^ 0x5eed ^ Math.round(room.totalMs));
    room.settleNodes(saved);
    return room;
  }

  serialize(): PersistedRoom {
    const nodes: [number, number, number][] = [];
    this.res.forEach((left, i) => {
      if (left !== nodeMax(this.map.nodes[i].kind))
        nodes.push([i, left, left === 0 ? Math.max(1, Math.round(this.regenAt[i] - this.time)) : 0]);
    });
    return {
      v: 1,
      seed: this.seed,
      chapter: Math.max(this.chapter, this.held),
      done: [...this.done],
      rewardees: this.rewardees,
      ac: Object.keys(this.achieved).length ? this.achieved : undefined,
      rv: REWARD_REVISION,
      nb: this.noBackpay.size ? [...this.noBackpay] : undefined,
      nodes,
      mv: this.movedRows(),
      sites: this.sites.map((s, id) => ({ id, have: { ...s.have }, built: s.built, level: s.level, stock: s.stock })),
      players: this.players.map((p) => ({
        uid: p.uid,
        name: p.name,
        skin: p.skin,
        // пассажир ковра сохраняется стоящим на земле: после перезапуска он не окажется в воздухе
        x: Math.round(this.riding(p) ? this.carpet!.from[0] : p.x),
        y: Math.round(this.riding(p) ? this.carpet!.from[1] : p.y),
        dk: p.deck ? [Math.round(p.lv * 10) / 10, Math.round(p.lu * 10) / 10] : undefined,
        carry: [...p.carry],
        gear: p.gear || undefined,
        torch: p.torch || undefined,
        bo: p.bellOn || undefined,
        arrows: p.arrows || undefined,
        weapon: p.weapon || undefined,
        auto: p.auto ? undefined : false,
        wings: p.wings || undefined,
        po: p.parrotOff || undefined,
        wc: p.flyCdUntil > this.time ? Math.round(p.flyCdUntil - this.time) : undefined,
        ds: p.dlgSeen || undefined,
        ta: p.templeArmor || undefined,
      })),
      stats: { ...this.stats },
      residents: this.residents.map((r) => [r.id, r.kid ? 1 : 0, r.home, r.kid ? Math.max(1, Math.round(r.growAt - this.time)) : 0, r.hp, r.st, r.st === RES_TAKEN || r.st === RES_WOUNDED ? Math.max(1, Math.round(r.until - this.time)) : 0, r.lair, Math.round(r.food * 10) / 10, Math.round(r.water * 10) / 10, r.job, r.cell, r.shornUntil > this.time ? Math.round(r.shornUntil - this.time) : 0, r.protectionCredited ? 1 : 0, r.st === RES_BOAT ? r.boatId : 0]),
      guards: this.guards.map((g) => [g.id, g.hp, g.st, g.st === 1 ? Math.max(1, Math.round(g.until - this.time)) : 0]),
      nextGuard: this.nextGuardId,
      life: { ...this.life },
      nextRes: this.nextResId,
      popIn: Math.max(0, Math.round(this.popAt - this.time)),
      clock: Math.round(this.clock()),
      play: Math.round(this.play),
      tt: Math.round(this.totalMs),
      tp: this.playPartial || undefined,
      cd: Object.keys(this.chapterDates).length ? { ...this.chapterDates } : undefined,
      cf: Object.keys(this.firstRuns).length ? { ...this.firstRuns } : undefined,
      playDone: this.playDone,
      csu: Object.keys(this.campaignSeen).length ? { ...this.campaignSeen } : undefined,
      pc: this.playCur > 0 ? Math.round(this.playCur) : undefined,
      pb: Object.keys(this.playBlocks).length ? { ...this.playBlocks } : undefined,
      cm: Object.keys(this.chapterMs).length ? Object.fromEntries(Object.entries(this.chapterMs).map(([c, ms]) => [c, Math.round(ms)])) : undefined,
      story15: this.story15 >= 2 ? this.story15 : undefined,
      rod: this.rod || undefined,
      boat: this.boatBuilt ? [Math.round(this.boat.x), Math.round(this.boat.y), Math.round(((this.boat.ang * 180) / Math.PI + 360) % 360)] : undefined,
      boats: this.boatBuilt ? this.boats.filter((b) => b.id !== DINGHY.id).map((b) => [b.id, Math.round(b.x), Math.round(b.y), this.deg(b.ang)]) : undefined,
      cart: this.cart && { ...this.cart, cargo: [...this.cart.cargo] },
      helper: this.sites[HELPER_SITE]?.built ? this.helper.save() : undefined,
      chests: this.chests.length ? this.chests.map((c) => this.chestRow(c)) : undefined,
      nextChest: this.chests.length ? this.nextChestId : undefined,
      boatLv: this.boatLvl > 1 ? this.boatLvl : undefined,
      boarded: this.boarded || undefined,
      clues: this.clues || undefined,
      foxCleared: this.foxCleared || undefined,
      beasts: this.beasts || undefined,
      bc: this.bearCubsDone ? 1 : undefined,
      weather: this.weather.save(this.clock()),
      bellLeft: Math.max(0, this.bellReadyAt - this.time) || undefined,
      benches: this.benches.length ? this.benches.map(b => b.slice() as Bench) : undefined,
      swings: this.swings.length ? this.swings.map(b => b.slice() as Swing) : undefined,
      winter: this.winter.serialize(),
      wp: this.warren.serialize(),
      bog: this.bog.serialize(),
      oath: this.oath?.serialize(),
      air: this.breath.serialize(),
      deep: this.deep.serialize(),
      cafe: this.cafe.serialize(this.time),
      so: this.south || undefined,
      on: this.onward || undefined,
      inv: this.invite ? 1 : undefined,
      camps: this.camps.length ? this.camps.map((c) => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.fuel), c.lit ? 1 : 0, c.pot ? 1 : 0, c.cook ? c.cook.recipe : -1, c.cook ? Math.round(c.cook.ms) : 0, c.ready.join(''), c.cook ? c.cook.spent.join('') : '']) : undefined,
      fort: this.fort || undefined,
      beds: this.beds.some((b) => b.soil || b.c) ? this.beds.map((b) => [b.c, b.soil, Math.round(b.g), Math.max(0, Math.round(b.w - this.time))]) : undefined,
      gtools: this.gtools || undefined,
      armory: this.armory.b || this.armory.s || this.armory.n ? { ...this.armory } : undefined,
      mush: this.mushAt.some((t) => t > this.time) ? this.mushAt.map((t) => Math.max(0, Math.round(t - this.time))) : undefined,
      herb: this.herbAt.some((t) => t > this.time) ? this.herbAt.map((t) => Math.max(0, Math.round(t - this.time))) : undefined,
      apoth: this.apoth.q.length || this.apoth.d.some((n) => n > 0) ? { q: this.apoth.q.map(([r, n]) => [r, n] as [number, number]), p: Math.round(this.apoth.p), d: [...this.apoth.d] } : undefined,
      gold: this.goldRes.some((r, i) => r < goldSpots()[i].cap) ? this.goldRes.map((r, i) => [r, r < goldSpots()[i].cap ? Math.max(1, Math.round(this.goldAt[i] - this.time)) : 0] as [number, number]) : undefined,
      templeGuardClear: this.templeGuardClear || undefined,
      templeReserve: this.templeReserveTotal() > 0 ? { ...this.templeReserve } : undefined,
      mine: this.mineOpen ? 1 : undefined,
      zn: this.zones.some((z) => z[0] !== 1 || z[1] !== 0) ? this.zones.slice(0, this.zoneCount()).map((z, i) => [z[0], i === this.waveZone() ? z[1] & ~(1 << this.storyAt) : z[1]]) : undefined,
      secret: this.secretTouched() ? { k: this.secret.k, i: this.secret.i, o: this.secret.o ? 1 : 0, m: this.secret.m ? 1 : 0, w: this.secret.w ? 1 : 0, c: this.secret.c ? 1 : 0, who: [...this.secret.who], r: { ...this.secret.r } } : undefined,
      smelt: this.smelt.q || this.smelt.d ? { q: this.smelt.q, p: Math.round(this.smelt.p), d: this.smelt.d } : undefined,
      lore: this.lore || undefined,
      rp: this.cpChapter || this.cpBlock ? { c: this.cpChapter, b: this.cpBlock } : undefined,
      ex: this.ex.serialize(),
      yard: this.yard.serialize(),
      ship: this.shipPersist(),
      anc: this.ancientTouched() ? { t: this.anc.t, r: this.anc.r, g: this.anc.g, gp: this.anc.gp, d: [...this.anc.d], p: this.anc.p, x: this.anc.x, f: this.anc.f } : undefined,
      hen: this.hen.d.some((n) => n > 0) || this.hen.f || this.hen.w || this.hen.k || this.hen.p ? { d: [...this.hen.d], f: this.hen.f, w: this.hen.w, k: this.hen.k, p: this.hen.p } : undefined,
      trade: this.shop.v > 0 || this.shop.b.some((n) => n > 0) || this.shop.s.some((n) => n > 0) ? { p: this.shop.p, b: [...this.shop.b], s: [...this.shop.s], v: this.shop.v } : undefined,
      mode: this.mode,
      store: { ...this.store },
      tools: [...this.tools],
    };
  }

  private makePlayer(uid: string, name: string, skin: number, x: number, y: number, carry: string[] = []): Player {
    return {
      uid,
      name,
      skin,
      speedMul: 1,
      body: 0,
      x,
      y,
      ang: 0,
      pw: 0,
      carry: carry.filter((c) => c in STORE_RES),
      online: false,
      stunUntil: 0,
      invulnUntil: 0,
      gatherAt: 0,
      deliverAt: 0,
      attackAt: 0,
      armed: true,
      hp: KINGDOM.player.maxHp,
      deadUntil: 0,
      emoteAt: -1e9,
      boat: 0,
      deck: false,
      lv: 0,
      lu: 0,
      cart: 0,
      chest: 0,
      chest2: 0,
      bellOn: false,
      bellUntil: 0,
      bellCdAt: 0,
      askCdAt: 0,
      fish: null,
      hurtAt: -1e9,
      regenAt: 0,
      inAt: 0,
      restAt: 0,
      boatId: 0,
      weapon: 0,
      gear: 0,
      torch: false,
      arrows: 0,
      guard: false,
      sit: 0,
      shieldDebt: 0,
      armorDebt: 0,
      auto: true,
      canUseWings: false,
      wings: false,
      flyUntil: 0,
      flyCdUntil: 0,
      dlgSeen: 0,
      templeArmor: false,
    };
  }

  private deg(a: number): number {
    return Math.round(((a * 180) / Math.PI + 360) % 360);
  }

  /** Якщо точка поза відкритою територією (стара позиція, закритий острів) - переносимо в найближчу точку області ходьби. */
  private pullIn(p: Player) {
    if (insideRects(p.x, p.y, this.walk)) return;
    [p.x, p.y] = this.nearestWalk(p.x, p.y);
  }

  private restorePlayerShore(p: Player) {
    if (this.chapter >= RIVER.chapter && !insideRects(p.x, p.y, this.walk)) {
      const old = RETIRED_LANDING_GEOMETRY.find(({ territory, walk }) =>
        TERRITORIES[territory].chapter <= this.chapter && insideRects(p.x, p.y, [walk]));
      if (old) {
        const back = LANDING.len + KINGDOM.player.border;
        p.x = old.tip.x - old.dir[0] * back;
        p.y = old.tip.y - old.dir[1] * back;
        this.dirty = true;
      }
    }
    if (!inValley(p.x, p.y)) this.pullIn(p);
  }

  private built(id: number): boolean {
    return !!this.sites[id]?.built;
  }

  /** Місткість рюкзака: початкова + бонус складу за кожен його рівень + сумка (інструмент). */
  capacity(): number {
    const st = this.sites[STORAGE_SITE];
    return KINGDOM.player.capacity + (st?.built ? KINGDOM.storageCapacityBonus * Math.min(STORAGE_BAG_LEVELS, st.level) : 0) + TOOLS.bagBonus[this.tools[BAG]];
  }

  /** Інтервал між ударами по ресурсу: швидше з кузнею; сокира прискорює дерева, кирка - камінь і руду. */
  gatherMs(kind?: NodeKind): number {
    const f = this.sites[FORGE_SITE];
    let ms: number = KINGDOM.player.gatherMs;
    if (f.built) ms *= KINGDOM.forgeGatherMul * Math.pow(KINGDOM.forgeLevelMul, f.level - 1);
    if (kind === 'tree') ms *= 1 - TOOLS.gatherCut * this.tools[AXE];
    else if (kind === 'rock' || kind === 'ore') ms *= 1 - TOOLS.gatherCut * this.tools[PICK];
    return ms;
  }

  /** Шкода від удару овечки: 1 + рівень меча (0..3). Рахує лише сервер. */
  damage(): number {
    return KINGDOM.player.attackDamage + this.tools[SWORD];
  }

  /** Місткість спільного складу (сумарно за всіма ресурсами): 0, поки склад не збудовано. */
  storeCap(): number {
    const st = this.sites[STORAGE_SITE];
    return st?.built ? STORAGE_CAP[Math.min(STORAGE_CAP.length, st.level) - 1] : 0;
  }

  storeTotal(): number {
    let n = 0;
    for (const k in this.store) n += this.store[k];
    return n;
  }

  /** Активные жители (для бонуса производства и показа): не больше MAX_VILLAGERS. */
  villagers(): number {
    return Math.min(MAX_VILLAGERS, Math.max(villagersOf(this.sites), this.residents.length));
  }

  /** Вместимость жилья: дома `houseBase + уровень`, замок `castle`. */
  popCap(): number {
    let n = 0;
    SITES.forEach((d, i) => {
      const s = this.sites[i];
      if (!s?.built) return;
      if (d.type === 'house') n += POP.houseBase + s.level;
      else if (d.type === 'castle') n += POP.castle;
      else if (d.type === 'barracks') n += BARRACKS_HOUSING;
    });
    return n;
  }

  private mkResident(kid: boolean, home: number, growAt: number): Resident {
    return { id: this.nextResId++, kid, home, growAt, hp: kid ? POP.hpKid : POP.hpAdult, st: RES_OK, until: 0, hurtAt: -1e9, lair: 0, carrier: 0, immuneUntil: 0, food: NEEDS.start, water: NEEDS.start, job: 0, cell: 0, shornUntil: 0, boatId: 0 };
  }

  /** Всего жителей включая стражников (стражники занимают места в казарме). */
  population(): number {
    return this.residents.length + this.guards.length;
  }

  private homeCount(home: number): number {
    let n = 0;
    for (const r of this.residents) if (r.home === home) n++;
    return n;
  }

  /**
   * Каждый построенный дом гарантированно населён взрослыми (1 + уровень), замок - двумя (как раньше считалась формула жителей):
   * старые королевства получают тех же жителей, новые приходят сразу после постройки. Идемпотентно. `quiet` - без событий (restore).
   */
  private syncHomes(quiet = false) {
    SITES.forEach((d, id) => {
      const s = this.sites[id];
      if (!s?.built || (d.type !== 'house' && d.type !== 'castle')) return;
      const want = d.type === 'castle' ? POP.castle : 1 + s.level;
      while (this.homeCount(id) < want) {
        const r = this.mkResident(false, id, 0);
        this.residents.push(r);
        this.dirty = true;
        if (!quiet) this.emit('N', r.id, 0, r.home);
      }
    });
  }

  /** Рост малышей и рождение новых жителей за еду со склада (по меткам времени, без таймеров на жителя). */
  private stepPopulation(T: number) {
    for (const r of this.residents) {
      if (r.kid && r.st < RES_TAKEN && T >= r.growAt) {
        r.kid = false;
        r.hp = POP.hpAdult;
        this.stats.grown++;
        this.life.grown++;
        this.statsDirty = true;
        this.dirty = true;
        this.emit('Y', r.id);
      }
    }
    if (this.chapter < 8 || T < this.popAt) return;
    this.popAt = T + 5000;
    // пока жители увезены лисицами, дома не заселяются новыми: население восстанавливается только возвращением своих
    if (this.story15 >= 2 && this.residents.some((r) => r.st >= RES_FOX)) return;
    if (this.story15 === 2) return;
    if (this.population() >= this.popCap()) return;
    // дом, где больше всего свободных мест
    let home = -1;
    let free = 0;
    SITES.forEach((d, id) => {
      const s = this.sites[id];
      if (!s?.built || d.type !== 'house') return;
      const f = POP.houseBase + s.level - this.homeCount(id);
      if (f > free) {
        free = f;
        home = id;
      }
    });
    if (home < 0) return;
    // оплата со склада: сперва обычная еда, затем плоды
    let need: number = POP.birthCost;
    const take: [string, number][] = [];
    for (const c of ['f', 'a', 'p', 'b']) {
      const n = Math.min(need, this.store[c] ?? 0);
      if (n > 0) {
        take.push([c, n]);
        need -= n;
      }
      if (need === 0) break;
    }
    if (need > 0) return;
    for (const [c, n] of take) this.setStore(c, (this.store[c] ?? 0) - n);
    const r = this.mkResident(true, home, T + POP.growMs);
    this.residents.push(r);
    this.popAt = T + POP.birthMs;
    this.dirty = true;
    this.emit('N', r.id, 1, home);
  }

  slotOf(uid: string): number {
    return this.players.findIndex((p) => p.uid === uid);
  }

  /** Посадити гравця в слот (існуючого повертає). -1 - місць нема. Ім'я й скін оновлюються. */
  addPlayer(uid: string, name: string, skin: number): number {
    let i = this.slotOf(uid);
    if (i < 0) {
      if (this.players.length >= (this.solo ? 1 : 2)) return -1;
      const dx = this.players.length === 0 ? -26 : 26;
      this.players.push(this.makePlayer(uid, name, skin, SPAWN.x + dx, SPAWN.y));
      i = this.players.length - 1;
      this.dirty = true;
    }
    const p = this.players[i];
    // напарник, пришедший после финала главы 16, дар не теряет
    if (this.zoneSeen(DEEP_ZONE, SEA_GIFT_POINT)) this.grantSeaGift();
    if (p.name !== name || p.skin !== skin) this.dirty = true;
    p.name = name;
    p.skin = skin;
    return i;
  }

  /** Покупки магазина игрока (скорость, телосложение) и скин; вызывается при входе и после покупки. */
  setPerks(uid: string, skin: number, speedMul: number, body: number, canUseWings = false, parrot = false) {
    const p = this.players[this.slotOf(uid)];
    if (!p) return;
    if (p.skin !== skin) this.dirty = true;
    p.skin = skin;
    p.speedMul = speedMul;
    p.body = body;
    if (!!p.parrot !== parrot) {
      p.parrot = parrot;
      this.posDirty = true;
    }
    if (p.chest2 && !this.canCarryTwo(p)) this.dropChest(p, p.chest2);
    this.setWingsAccess(uid, canUseWings);
  }

  /** При потере доступа крылья снимаются и полёт заканчивается. */
  setWingsAccess(uid: string, canUseWings: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p) return;
    p.canUseWings = canUseWings;
    if (!canUseWings && (p.wings || p.flyUntil > 0)) {
      if (p.flyUntil > 0) this.endFlight(p, this.time);
      p.wings = false;
      this.dirty = true;
      this.posDirty = true;
    }
  }

  /** Состояние крыльев для клиента: доступ (`vip`), экипировка, время полёта и перезарядки. */
  wingsOf(uid: string) {
    const p = this.players[this.slotOf(uid)];
    if (!p) return { vip: false, on: false, fly: 0, cd: 0 };
    return {
      vip: p.canUseWings,
      on: p.wings,
      fly: p.flyUntil > 0 && !this.riding(p) ? Math.max(0, Math.round(p.flyUntil - this.time)) : 0,
      cd: Math.max(0, Math.round(p.flyCdUntil - this.time)),
    };
  }

  /** Снять попугая или вернуть его (только если куплен). */
  setParrot(uid: string, on: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || typeof on !== 'boolean') return 'bad';
    if (on && !p.parrot) return 'locked';
    if (on === !p.parrotOff) return 'ok';
    p.parrotOff = on ? undefined : true;
    this.dirty = true;
    this.posDirty = true;
    return 'ok';
  }

  /** Надеть или снять крылья. */
  setWings(uid: string, on: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || typeof on !== 'boolean') return 'bad';
    if (on && !p.canUseWings) return 'locked';
    if (on === p.wings) return 'ok';
    if (!on && p.flyUntil > 0) this.endFlight(p, this.time);
    if (on && !this.canFlyWithChests(p)) return 'carry';
    if (on && (p.boat || p.cart || p.deadUntil > 0)) return 'bad';
    p.wings = on;
    this.dirty = true;
    this.posDirty = true;
    return 'ok';
  }

  /** Взлёт: нужны доступ и надетые крылья, не в лодке/тележке, не оглушён, перезарядка прошла. */
  takeoff(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return 'bad';
    if (!this.canFlyWithChests(p)) return 'carry';
    if (!p.canUseWings || !p.wings) return 'locked';
    if (p.flyUntil > 0) return 'ok';
    const T = this.time;
    if (p.deadUntil > 0 || p.boat || p.cart || p.fish || p.sit || T < p.stunUntil) return 'bad';
    if (interiorAt(p.x, p.y) >= 0) return 'locked';
    if (T < p.flyCdUntil) return 'cooldown';
    p.flyUntil = T + WINGS.maxMs;
    p.guard = false;
    this.emit('Wf', this.slotIndex(p), 1);
    this.posDirty = true;
    return 'ok';
  }

  /** Посадка по желанию игрока. */
  land(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return 'bad';
    if (p.flyUntil > 0) this.endFlight(p, this.time);
    return 'ok';
  }

  /** Конец полёта: перезарядка, безопасная точка на ближайшей открытой суше, выход из зданий. */
  private endFlight(p: Player, T: number) {
    if (p.flyUntil <= 0 || this.riding(p)) return; // с ковра сходят только через его посадку
    p.flyUntil = 0;
    p.flyCdUntil = T + WINGS.cooldownMs;
    p.pw = 0;
    this.pullIn(p);
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const R = SOLID_RADIUS[SITES[i].type];
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy);
      if (d >= R) continue;
      const nx = SITES[i].x + (dx / (d || 1)) * R + (d ? 0 : R);
      const ny = SITES[i].y + (dy / (d || 1)) * R;
      if (insideRects(nx, ny, this.walk)) [p.x, p.y] = [nx, ny];
    }
    this.emit('Wf', this.slotIndex(p), 0);
    this.posDirty = true;
  }

  /** Убрати гравця зі слота (вихід із королівства). Решта слотів зсувається. */
  removePlayer(uid: string): boolean {
    const i = this.slotOf(uid);
    if (i < 0) return false;
    this.carpetLeave(this.players[i], true);
    this.winter.onOffline(i);
    this.clearTyping(i);
    this.dropSeat(this.players[i]);
    this.leaveCart(this.players[i]);
    this.dropChest(this.players[i]);
    this.players.splice(i, 1);
    this.typingUntil = [0, 0];
    this.dirty = true;
    return true;
  }

  setOnline(uid: string, online: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p || p.online === online) return;
    p.online = online;
    if (online) this.cafe.dirty = true; // вошедшему нужно всё состояние кафе
    if (!online) {
      p.pw = 0;
      if (this.airborne(p)) {
        // вышел из игры в воздухе: возвращаем на землю целым
        p.held = 0;
        p.fallAt = 0;
        p.stunUntil = 0;
        this.pullIn(p);
        this.emit('Ep', this.slotIndex(p), 0, 0);
      }
      this.ex.onOffline(p.uid);
      this.rescueOffline(this.slotIndex(p));
      this.squid?.leave(this.slotIndex(p));
      this.pirates?.boarders.delete(this.slotIndex(p));
      if (this.warren.maze.has(this.slotIndex(p))) [p.x, p.y] = MAZE.back;
      if (this.warren.trials.race.has(this.slotIndex(p))) [p.x, p.y] = RACE.enter;
      this.warren.drop(this.slotIndex(p));
      this.breath.drop(this.slotIndex(p));
      this.deep.drop(this.slotIndex(p));
      // оставшийся в трясине возвращается уже на твёрдой земле
      if (this.bog.drop(this.slotIndex(p))) [p.x, p.y] = this.bogCheckpoint(p.x, p.y);
      if (this.kitchen.inside.has(this.slotIndex(p))) [p.x, p.y] = CAFE_LAYOUT.door;
      this.kitchen.leave(this.slotIndex(p));
      this.trophyLeave(this.slotIndex(p));
      if (this.nav.helm === this.slotIndex(p)) this.releaseHelm();
      p.guard = false;
      if (p.sit < 0) this.standUp(p);
      this.clearTyping(this.slotIndex(p));
      this.stopAct(p);
      this.winter.onOffline(this.slotIndex(p));
      this.carpetLeave(p, false);
      this.endFlight(p, this.time);
      this.dropSeat(p);
      this.leaveCart(p);
      this.dropChest(p);
      this.endBell(p);
      this.cancelFish(p, 0);
    } else if (!insideRects(p.x, p.y, this.walk) && this.boatBuilt && !p.boat) {
      // вернулся в воду рядом с лодкой (рестарт сервера в плавании): садится обратно, иначе его вытянет на берег
      const near = this.boats.filter((b) => this.crewOf(b).length < 2 && Math.hypot(b.x - p.x, b.y - p.y) <= BOAT.boardRange * 1.5).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (near) this.seat(p, near);
      else if (this.ship.trophy && !this.ship.trophy.home && Math.hypot(p.x - this.ship.trophy.x, p.y - this.ship.trophy.y) <= SHIP.len) this.boardTrophy(p, this.slotIndex(p));
      else if (this.dinghyBoat() && !this.nav.atBerth() && this.seaClear(p.x, p.y)) this.toDeck(p, this.dinghySide(this.dinghyBoat()!));
    }
    this.posDirty = true;
  }

  /** Общее время для лобби. */
  playInfo(): { ms: number | null; done: boolean; partial: boolean } {
    return playInfoOf({ total: Math.round(this.totalMs), done: this.chapter > this.campaignEnd, partial: this.playPartial });
  }

  /** Статистика глав для меню и карты кампании. */
  chapterStats(): ChapterStats {
    return chapterStatsOf({ cm: this.chapterMs, cd: this.chapterDates, cf: this.firstRuns });
  }

  /** Главу проходят повторно: первый результат откладываем, текущий считаем с нуля. */
  private archiveRun(ch: number) {
    this.firstRuns[ch] ??= [Math.round(this.chapterMs[ch] ?? 0), this.chapterDates[ch]?.[0] ?? 0, this.chapterDates[ch]?.[1] ?? 0];
    delete this.chapterMs[ch];
    delete this.chapterDates[ch];
  }

  get onlineCount(): number {
    return this.players.reduce((n, p) => n + (p.online ? 1 : 0), 0);
  }

  /** Намір руху. Валідуємо: скінченні числа, сила 0..1. Швидкість задає лише сервер. */
  setInput(uid: string, ang: number, pw: number) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return;
    if (!Number.isFinite(ang) || !Number.isFinite(pw)) return;
    p.ang = ang;
    p.pw = p.cart === 2 ? 0 : Math.max(0, Math.min(1, pw));
    p.inAt = this.time;
    if (p.pw > 0 && p.sit) this.standUp(p);
  }

  drainSignals(): RoomSignal[] {
    const s = this.signals;
    this.signals = [];
    return s;
  }

  private emit(...e: WorldEvent) {
    this.events.push(e);
  }

  /** Один тік симуляції; dt у мс. Викликається лише поки є онлайн-гравці. */
  step(dt: number) {
    // пока в комнате никого нет, время стоит: таймеры спасения, превращения и осады не идут
    if (!this.players.some((p) => p.online)) return;
    this.time += dt;
    // общее время идёт всегда, в том числе на свободной прогулке после кампании
    const total = this.totalMs;
    this.totalMs += dt;
    // сохранить при выгрузке и остановке сервера; раз в минуту игры - в обычное автосохранение
    this.posDirty = true;
    if (Math.floor(total / 60000) !== Math.floor(this.totalMs / 60000)) this.dirty = true;
    if (this.chapter <= this.campaignEnd) {
      this.chapterDates[this.chapter] ??= [this.chapterMs[this.chapter] ? 0 : this.wallNow(), 0];
      this.chapterMs[this.chapter] = (this.chapterMs[this.chapter] ?? 0) + dt;
      if (this.chapter > CHAPTERS.length) this.playCur += dt;
      else if (this.playDone === undefined) this.play += dt;
    }
    this.tick++;
    const T = this.time;
    this.regrow(T);
    this.stepTyping();
    this.stepFun(dt, T);
    this.winter.step(dt);
    this.stepCart(dt, T);
    if (this.sites[HELPER_SITE]?.built) this.helper.step(dt);
    for (const p of this.players) if (p.online) this.stepPlayer(p, dt, T);
    this.stepWolves(dt, T);
    // долина - место отдыха: волки за мост не заходят
    if (this.winter.on('valley')) for (const w of this.wolves) if (inValley(w.x, w.y)) w.x = VALLEY.bridge.x1;
    this.stepGuards(dt, T);
    this.spawnWolves(T);
    this.spawnBoss(T);
    this.spawnAlpha(T);
    this.stepTrap(T, this.players.filter((p) => p.online));
    this.stepBoats(dt);
    // зимой птиц на карте нет: ни стай, ни орла (уже летящие доживают свой вылет)
    if (!this.winter.on('look'))
      for (const b of this.birds.step(T, this.players.filter((p) => p.online), isNightHour(this.hour()))) this.emit('Pt', b.id, b.x, b.y, b.vx, b.vy);
    this.stepArrows(dt, T);
    this.stepFeathers(T);
    this.stepLoot(T);
    this.stepEagle(dt, T);
    this.stepFishing(T);
    // пленницы могли появиться после инициализации острова (налёт идёт, загрузка сохранения, смена главы)
    if (this.chapter >= 19) this.assignCells();
    this.stepFoxes(dt, T);
    this.stepInterior(dt, T);
    this.stepBeast(dt, T);
    this.stepFoeShots(dt, T);
    this.stepFort();
    this.stepCamps(dt, T);
    const weather = this.weather.step(this.clock());
    if (weather?.kind === 'change') {
      this.dirty = true;
      this.emit('Qw', ...weather.row);
    } else if (weather?.kind === 'lightning') {
      this.emit('Qf', weather.at, weather.variant);
    }
    this.stepApoth(dt, T);
    this.stepSmelter(dt, T);
    this.yard.step(dt, T);
    this.ship.step(dt);
    this.stepShipSite(T);
    this.stepRestartAsk();
    if (this.ship.launch === 2) this.stepNav(dt, T);
    // причал и выход из гавани происходят в море, где интерьерные шаги не идут
    this.stepSouth();
    if (this.chapter >= 38) this.ex.step(dt);
    this.depositTempleReserve();
    this.stepGold(T);
    this.stepHen(T);
    this.stepAncient(dt, T);
    this.stepTrade();
    if (T >= this.clueAt) this.stepClues(T);
    this.stepRaid(T);
    this.stepSiege(T);
    this.produce(T);
    this.stepTowers(T);
    this.stepResidents(dt, T);
    this.stepNeeds(T);
    this.stepStructures(T);
    this.stepPopulation(T);
    this.stepStory();
    this.checkChapters();
    this.flushStats(T);
  }

  private movedRows(): [number, number, number][] {
    return [...this.moved].map((i) => [i, this.map.nodes[i].x, this.map.nodes[i].y]);
  }

  private regrow(T: number) {
    if (T >= this.floorAt) this.keepFloor(T);
    // поиск места - не больше одного за тик
    let searched = false;
    for (let i = 0; i < this.res.length; i++) {
      if (this.res[i] !== 0 || this.regenAt[i] <= 0 || T < this.regenAt[i]) continue;
      const kind = this.map.nodes[i].kind;
      let spot: { x: number; y: number } | null = null;
      if (RESOURCES.relocate.has(kind)) {
        if (searched) continue;
        searched = true;
        spot = this.freeSpot(i);
        if (!spot) {
          const fails = (this.spotFails.get(i) ?? 0) + 1;
          this.spotFails.set(i, fails);
          const n = this.map.nodes[i];
          if (fails < RESOURCES.tries || this.spotTaken(n.x, n.y, RESOURCES.playerHard)) {
            this.regenAt[i] = T + RESOURCES.retryMs;
            continue;
          }
        }
        this.spotFails.delete(i);
      }
      this.res[i] = nodeMax(kind);
      this.regenAt[i] = 0;
      this.dirty = true;
      if (spot) {
        this.moveNode(i, spot.x, spot.y);
        this.emit('n', i, this.res[i], spot.x, spot.y);
      } else this.emit('n', i, this.res[i]);
    }
  }

  /**
   * Запас ресурса на каждом открытом острове: если живых деревьев, камней или руды меньше минимума, ближайшие по очереди
   * отрастают раньше. Число узлов постоянно, поэтому накопиться сверх карты они не могут.
   */
  private keepFloor(T: number) {
    this.floorAt = T + RESOURCES.checkMs;
    const goals: readonly { kind: string; res?: string }[] = CHAPTERS[this.chapter - 1]?.goals ?? [];
    const needs = (res?: string) => !!res && goals.some((g) => (g.kind === 'gather' || g.kind === 'have' || g.kind === 'deliver') && g.res === res);
    const partners = Math.max(0, this.players.filter((p) => p.online).length - 1);
    const soon = T + RESOURCES.rushMs;
    const piles = new Map<string, { total: number; ready: number; later: number[] }>();
    for (const i of this.activeNodes) {
      const n = this.map.nodes[i];
      if (!RESOURCES.relocate.has(n.kind)) continue;
      const key = `${n.t}:${n.kind}`;
      let pile = piles.get(key);
      if (!pile) piles.set(key, (pile = { total: 0, ready: 0, later: [] }));
      pile.total++;
      if (this.res[i] > 0 || this.regenAt[i] <= soon) pile.ready++;
      else pile.later.push(i);
    }
    for (const [key, pile] of piles) {
      const share = needs(RES_OF_NODE[key.split(':')[1] as NodeKind]) ? RESOURCES.shareNeeded : RESOURCES.share;
      let short = Math.min(pile.total, Math.ceil(pile.total * share) + partners) - pile.ready;
      pile.later.sort((a, b) => this.regenAt[a] - this.regenAt[b]);
      for (const i of pile.later) {
        if (short-- <= 0) break;
        this.regenAt[i] = soon;
      }
    }
  }

  private helperHost(): HelperHost {
    return {
      time: () => this.time,
      walk: () => this.walk,
      chapter: () => this.chapter,
      siteBuilt: (id) => !!this.sites[id]?.built,
      siteHave: (id) => this.sites[id].have,
      need: (id) => this.needOf(id),
      addToSite: (id, type) => {
        const st = this.sites[id];
        st.have[type] = (st.have[type] ?? 0) + 1;
        this.emit('Ud', id, RES_CODE[type]);
        if (this.needOf(id)?.every(([t, n]) => (st.have[t] ?? 0) >= n)) this.finishBuild(id);
      },
      stockSites: () => this.sites.flatMap((st, id) => (st.built && st.stock > 0 && PRODUCTION[SITES[id].type] && SITES[id].type !== 'storage' ? [id] : [])),
      takeStock: (id) => {
        const st = this.sites[id];
        const prod = PRODUCTION[SITES[id].type];
        if (!prod || st.stock <= 0) return null;
        st.stock--;
        this.emit('P', id, st.stock);
        return prodCode(SITES[id].type, prod.res, this.prodN++, this.chapter);
      },
      nodes: () => this.map.nodes,
      activeNodes: () => this.activeNodes,
      left: (i) => this.res[i],
      // те же шаги, что и у игрока, но без зачёта «добыл сам»: в цели «накопить» ресурс попадёт со склада
      takeNode: (i) => {
        if (this.res[i] <= 0) return;
        this.res[i]--;
        this.emit('Ug', i, this.res[i]);
        if (this.res[i] === 0) this.regenAt[i] = this.time + regenOf(this.map.nodes[i].kind);
      },
      gatherMs: (kind) => (FRUIT_OF_NODE[kind] ? KINGDOM.node.fruitGatherMs : this.gatherMs(kind)),
      forge: () => this.built(FORGE_SITE),
      store: () => this.store,
      setStore: (code, n) => this.setStore(code, n),
      storeRoom: () => Math.max(0, this.storeCap() - this.storeTotal()),
      loot: () => this.loot,
      takeLoot: (id) => {
        this.loot = this.loot.filter((d) => d.id !== id);
        this.emit('Wt', id, -1);
      },
      wolves: () => this.wolves,
      hitWolf: (id) => {
        const w = this.wolves.find((q) => q.id === id);
        if (!w) return;
        w.hp -= 1;
        this.emit('Uk', id, Math.max(0, w.hp));
        if (w.hp <= 0) this.killWolf(w, 'guard');
      },
      player: (uid) => {
        const p = this.players.find((q) => q.uid === uid);
        return p ? { uid, x: p.x, y: p.y, free: p.online && !(p.deadUntil > 0) && !p.boat && !p.deck && !this.airborne(p) } : null;
      },
      emit: (...e) => this.emit(...(e as Parameters<KingdomRoom['emit']>)),
      dirty: () => {
        this.dirty = true;
        this.posDirty = true;
      },
    };
  }

  /** Поручение помощнику: домик должен быть построен; командовать могут оба игрока. */
  helperAct(uid: string, order: unknown, amount: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return 'bad';
    if (!this.sites[HELPER_SITE]?.built) return 'locked';
    return this.helper.command(uid, order, amount);
  }

  private stepPlayer(p: Player, dt: number, T: number) {
    const C = KINGDOM.player;
    if (p.pw > 0 && T - p.inAt > C.inputTimeoutMs) p.pw = 0;
    if (p.deadUntil > 0) {
      if (p.flyUntil > 0) this.endFlight(p, T);
      if (T < p.deadUntil) return;
      this.respawn(p);
    }
    if (p.held) return; // в когтях: позицию ведёт орёл
    if (p.fallAt) {
      if (T >= p.fallAt) this.hitGround(p, T);
      return;
    }
    if (this.riding(p)) return; // пассажиров ковра двигает stepCarpet
    if (this.winter.holds(this.slotIndex(p))) return; // лестница и сани: позицию ведёт зимний модуль
    if (p.flyUntil > 0) {
      this.stepFlight(p, dt, T);
      return;
    }
    // здоровье не восстанавливается само: только едой (плоды, еда, хлеб) или отдыхом в доме за еду со склада
    if (this.prison) return; // в плену: позиции ведёт `stepPrison`
    if (this.bog.stuck(this.slotIndex(p))) return; // в трясине не уйти: только вытаскиваться
    if (this.warren.maze.has(this.slotIndex(p))) return this.stepMaze(p, dt, T); // в лабиринте своя карта
    if (this.warren.trials.race.has(this.slotIndex(p))) return this.stepRace(p, dt, T); // и у гонок
    if (this.kitchen.inside.has(this.slotIndex(p))) return this.stepCafeWalk(p, dt, T); // и у кафе
    if (this.rabbit.aboard.has(this.slotIndex(p))) return; // на плоту: ведёт `stepFerry`
    if (this.trophyCrew.has(this.slotIndex(p))) return; // на трофее: ведёт `stepTrophy`
    if (p.boat) {
      if (!this.squid?.divers.has(this.slotIndex(p)) && !this.pirates?.boarders.has(this.slotIndex(p))) this.stepAboard(p, dt, T);
      return;
    }
    if (p.deck) {
      // под водой (тонет или спасает) по палубе не ходят: пловца ведёт `stepRescue`
      if (!this.inWaterScene(this.slotIndex(p)) && !this.pirates?.tied.has(this.slotIndex(p))) this.stepDeck(p, dt, T);
      return;
    }
    const stunned = T < p.stunUntil;
    if (p.cart) {
      p.guard = false;
      if (!stunned) this.autoAttack(p, T);
      return;
    }
    if (!insideRects(p.x, p.y, this.walk)) this.pullIn(p);
    if (this.fallFromTempleBridge(p, p.x, p.y, T)) return;
    const slot = this.slotIndex(p);
    if (!stunned && this.winter.skiing(slot)) {
      // на лыжах есть накат: двигаемся и без нажатия
      const [nx, ny] = this.winter.skiStep(slot, C.speed * p.speedMul, dt);
      if (nx !== p.x || ny !== p.y) {
        [p.x, p.y] = moveWithin(this.playerWalk(p.x, p.y), p.x, p.y, nx, ny);
        this.posDirty = true;
      }
    } else if (!stunned && p.pw > 0) {
      const sp = C.speed * p.speedMul * p.pw * (p.guard ? SHIELD.speedMul : 1) * this.winter.festive.sleigh.speedMul(slot) * (dt / 1000);
      const nx = p.x + Math.cos(p.ang) * sp;
      const ny = p.y + Math.sin(p.ang) * sp;
      if (!this.fallFromTempleBridge(p, nx, ny, T)) [p.x, p.y] = moveWithin(this.playerWalk(p.x, p.y), p.x, p.y, nx, ny);
      this.posDirty = true;
    }
    // верёвка саней не растягивается бесконечно
    const [tx, ty] = this.winter.festive.sleigh.tether(slot, p.x, p.y);
    if (tx !== p.x || ty !== p.y) {
      [p.x, p.y] = moveWithin(this.playerWalk(p.x, p.y), p.x, p.y, tx, ty);
      this.posDirty = true;
    }
    // побудовані будівлі твердi: виштовхуємо (якщо виштовхування не виводить за межі території)
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const R = SOLID_RADIUS[SITES[i].type];
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        const nx = SITES[i].x + (dx / d) * R;
        const ny = SITES[i].y + (dy / d) * R;
        if (insideRects(nx, ny, this.walk)) {
          p.x = nx;
          p.y = ny;
        } else this.pullIn(p);
      }
    }
    if (this.winter.on('valley') && inValley(p.x, p.y)) {
      const [nx, ny] = this.winter.firPush(p.x, p.y);
      if ((nx !== p.x || ny !== p.y) && insideRects(nx, ny, this.walk)) [p.x, p.y] = [nx, ny];
    }
    if (stunned) return;
    this.autoGather(p, T);
    this.autoDeliver(p, T);
    this.autoAttack(p, T);
  }

  /** Свободное хождение по палубе идущего корабля: движение в координатах корабля, с теми же скоростью и препятствиями, что и у причала. */
  private stepDeck(p: Player, dt: number, T: number) {
    const C = KINGDOM.player;
    if (this.nav.helm === this.slotIndex(p)) {
      // у штурвала стоит на месте
      return;
    }
    if (T < p.stunUntil || p.pw <= 0) return;
    const rel = angDiff(p.ang, this.nav.h);
    // в затопленных залах плывут: медленнее, чем бегут
    const at = interiorAt(p.x, p.y);
    const swim = at === OATH_ZONE ? this.breath.speed(p.x, p.y, OATH.waters) : at === DEEP_ZONE ? this.breath.speed(p.x, p.y, DEEP.waters) : 1;
    const sp = C.speed * p.speedMul * p.pw * swim * (dt / 1000);
    // мелкими шагами (как кадры клиента): столкновения не зависят от размера шага, сервер и предсказание клиента не расходятся у узких мест
    const n = Math.max(1, Math.ceil(sp / 2.5));
    for (let i = 0; i < n; i++) {
      const nv = p.lv - (Math.sin(rel) * sp) / n;
      const nu = p.lu + (Math.cos(rel) * sp) / n;
      [p.lv, p.lu] = moveWithin(shipDeckLocal(), p.lv, p.lu, nv, nu);
    }
    [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
    this.posDirty = true;
  }

  /** Гребли от джойстика - бросил тянуть, и гребцы останавливаются (ход, заданный командой `thr`, не трогаем). */
  private releaseOars() {
    if (!this.stickRow) return;
    this.stickRow = false;
    this.nav.setThrust(0);
  }

  /** Ход корабля за тик: руль от рулевого, движение, игроки на палубе едут вместе с ним. */
  private stepNav(dt: number, T: number) {
    const slot = this.nav.helm;
    const hp = slot >= 0 ? this.players[slot] : undefined;
    if (slot >= 0 && (!hp || !hp.online || hp.deadUntil > 0 || !this.aboard(hp))) this.releaseHelm();
    const helmsman = this.nav.helm >= 0 ? this.players[this.nav.helm] : undefined;
    if (helmsman && !this.nav.moored) {
      const push = helmsman.pw > 0 && T >= helmsman.stunUntil;
      let da = angDiff(helmsman.ang, this.nav.h);
      // вёсла без отдельных кнопок: гребут, пока рулевой тянет; тянет за корму - задний ход, и тогда туда поворачивается корма
      const back = push && Math.abs(da) > ROW_BACK_ANGLE;
      const rowed = push && this.nav.setThrust(back ? -1 : 1) === 'ok';
      if (rowed) this.stickRow = true;
      else this.releaseOars();
      if (rowed && back) da = -angDiff(helmsman.ang + Math.PI, this.nav.h);
      this.nav.setRudder(push ? Math.max(-1, Math.min(1, da / 0.5)) : 0);
    } else {
      this.releaseOars();
      this.nav.setRudder(0);
    }
    // без людей на борту корабль не уходит сам: паруса убираются, ход гасится (якорь и швартовы - как оставили)
    if (!this.nav.moored && !this.players.some((p) => p.online && this.aboard(p)) && this.nav.sailWant) this.nav.setSail(false);
    if (this.helmFor >= 0 && T > this.helmForUntil) this.helmFor = -1;
    const wasActive = this.nav.active();
    this.nav.step(dt);
    const active = this.nav.active();
    if (active || wasActive) {
      this.placeDeckPlayers();
      this.posDirty = true;
    }
    this.navLive = active || wasActive;
    if (this.chapter >= 38) this.ex.onShip(this.nav.x, this.nav.y, this.nav.moored, this.nav.docking);
    this.stepRoute(dt, T);
    this.stepTrophy(dt, T);
    this.stepPrison(dt, T);
    if (this.cafeReady() && this.players.some((p) => p.online)) this.cafe.step(this.time, isNightHour(this.hour()), this.solo);
    // пока идёт маршрут с затонувшим кораблём, шторм главы не начинается
    const q = this.ex.sq();
    if ((q < SQ.collision || q >= SQ.treasure) && !(this.ex.route() === ROUTE.pirates && !this.ex.po())) this.stepStorm(dt);
  }
  private navLive = false;

  /** Спасение под водой: есть от столкновения до того, как тонущий поднят на борт. Положения не сохраняются - повторяются с якоря. */
  rescue: Rescue | null = null;
  private rescueAt = 0;

  private rescueOn(): boolean {
    const q = this.ex.sq();
    return q === SQ.collision || q === SQ.anchored;
  }

  private inWaterScene(slot: number): boolean {
    return !!this.rescue && this.rescueOn() && (this.rescue.victim === slot || this.rescue.divers.has(slot));
  }

  /** Кто падает за борт: в паре - не рулевой; одна овечка - юнга (-1). */
  private pickVictim(): number {
    const here = this.players.map((p, i) => ({ p, i })).filter(({ p }) => p.online && p.deadUntil <= 0 && this.aboard(p));
    if (here.length < 2) return -1;
    return (here.find(({ i }) => i !== this.nav.helm) ?? here[0]).i;
  }

  private overboard(victim: number) {
    this.rescue = new Rescue(victim);
    const p = victim >= 0 ? this.players[victim] : undefined;
    if (p) {
      if (this.nav.helm === victim) this.releaseHelm();
      p.pw = 0;
    }
    this.emit('If', victim);
  }

  private rescueOffline(slot: number) {
    const r = this.rescue;
    if (!r || !this.rescueOn()) return;
    r.drop(slot);
    // тонула отключившаяся овечка - вместо неё юнга; остался только тонущий - он становится спасателем, тонет юнга
    const others = this.players.some((p, i) => i !== slot && i !== r.victim && p.online);
    if (r.victim >= 0 && (r.victim === slot || !others)) {
      r.victim = -1;
      this.exDirty = true;
      this.emit('If', -1);
    }
  }

  /** Бой с кальмаром и спуск за кладом. HP кальмара не сохраняется: после перезапуска бой начинается заново. */
  squid: SquidFight | null = null;
  private squidAt = 0;
  private winch = 0;
  private winchAt = 0;

  private stepSquid(dt: number, T: number) {
    const q = this.ex.sq();
    const s = this.squid;
    if (!s?.divers.size || (q !== SQ.equipped && q !== SQ.squid)) return;
    const res = s.step(dt, T, (slot) => {
      const p = this.players[slot];
      if (!p || p.pw <= 0) return { ax: 0, ad: 0 };
      const [sx, sy] = screenDir(p.ang);
      return { ax: sx * p.pw, ad: sy * p.pw };
    }, this.rand);
    for (const e of res.events) this.emit(e[0] as string, ...e.slice(1));
    const out = new Set(res.choked);
    for (const h of res.hurt) {
      const p = this.players[h.slot];
      if (!p) continue;
      p.hp = Math.max(0, p.hp - h.dmg);
      this.emit('H', h.slot, p.hp);
      // под водой не погибают: выносит к шлюпке с половиной сердец, ничего не теряется
      if (p.hp <= 0) {
        p.hp = Math.ceil(KINGDOM.player.maxHp / 2);
        this.emit('H', h.slot, p.hp);
        out.add(h.slot);
      }
    }
    for (const slot of out) {
      s.leave(slot);
      this.emit('Iw', slot);
    }
    if (s.dead() && q === SQ.equipped) {
      this.ex.advanceSq(SQ.squid);
      this.exDirty = true;
    }
    this.squidAt += dt;
    if (this.squidAt >= 100 || res.events.length || out.size) {
      this.squidAt = 0;
      this.emit('Oq', ...s.row());
    }
    this.posDirty = true;
  }

  /** Костюм и гарпуны готовы и шлюпка построена - можно отправляться к месту крушения. */
  private checkEquipped() {
    if (this.ex.sq() === SQ.home && this.ship.dinghy.done() && this.ship.gear.suit && this.ship.gear.spears > 0) this.ex.advanceSq(SQ.equipped);
  }

  /** Изготовить у верфи костюм (`Kg`) или связку гарпунов (`Kh`). */
  private makeGear(p: Player, what: 'suit' | 'spears'): UseResult {
    if (this.ex.sq() < SQ.home) return 'locked';
    const g = this.ship.gear;
    if (what === 'suit' ? g.suit : g.spears + DIVE_GEAR.spearsBatch > DIVE_GEAR.spearsMax) return 'none';
    const cost = Object.entries(DIVE_GEAR[what]).map(([c, n]) => [c, scaled(n, this.solo)] as [string, number]);
    if (!this.spend(p, cost)) return 'poor';
    if (what === 'suit') g.suit = true;
    else g.spears += DIVE_GEAR.spearsBatch;
    this.dirty = true;
    this.exDirty = true;
    this.checkEquipped();
    return 'ok';
  }

  /** `plunge` нырнуть из шлюпки, `shoot`, `struggle`, `surface`, `hook` клад, `winch` с палубы. */
  private squidCmd(p: Player, slot: number, what: string): UseResult {
    const q = this.ex.sq();
    const g = this.ship.gear;
    if (what === 'winch') {
      if (q !== SQ.squid || !g.hooked || !p.deck) return 'bad';
      if (this.time < this.winchAt) return 'busy';
      this.winchAt = this.time + DIVE_GEAR.winchMs;
      this.winch = Math.min(100, this.winch + DIVE_GEAR.winchStep);
      this.emit('Ov', this.winch);
      if (this.winch >= 100 && this.ex.advanceSq(SQ.treasure)) this.exDirty = true;
      return 'ok';
    }
    if (what === 'plunge') {
      if (q !== SQ.equipped && q !== SQ.squid) return 'locked';
      if (p.boatId !== DINGHY.id) return 'far';
      const Z = ROUTE_ZONES.wreck;
      if (Math.hypot(this.nav.x - Z.x, this.nav.y - Z.y) > Z.r + 200) return 'far';
      if (!g.suit) return 'locked';
      if (!this.squid) {
        this.squid = new SquidFight(this.solo);
        if (q === SQ.squid) this.squid.hp = 0;
      }
      if (this.squid.divers.has(slot)) return 'bad';
      p.pw = 0;
      this.squid.join(slot, this.time);
      this.emit('Oq', ...this.squid.row());
      return 'ok';
    }
    const s = this.squid;
    const me = s?.divers.get(slot);
    if (!s || !me) return 'far';
    if (what === 'shoot') {
      if (g.spears <= 0) return 'none';
      if (!s.shoot(slot, g.spears)) return 'busy';
      g.spears--;
      this.emit('Op', slot, Math.round(me.x), Math.round(me.d), Math.round(me.dx * 100), Math.round(me.dy * 100));
      this.dirty = true;
      this.exDirty = true;
      return 'ok';
    }
    if (what === 'struggle') {
      const r = s.struggle(slot);
      if (r === 'free') this.emit('Of', slot);
      return r === 'bad' ? 'bad' : r === 'partner' ? 'held' : 'ok';
    }
    if (what === 'surface') {
      if (me.d > DIVE.surface || s.grabbed === slot) return 'far';
      s.leave(slot);
      this.emit('Oq', ...s.row());
      return 'ok';
    }
    if (what !== 'hook') return 'bad';
    const t = SQUID.treasure;
    if (q !== SQ.squid || g.hooked) return 'bad';
    if (Math.hypot(me.x - t.x, me.d - t.d) > t.r) return 'far';
    g.hooked = true;
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  /** Свой ход захваченного корабля (когда он не на буксире) и кто на нём: слот -> место на палубе. */
  private trophyNav: ShipNav | null = null;
  readonly trophyCrew = new Map<number, { v: number; u: number }>();
  private trophyAt = 0;

  private trophyShip(): ShipNav {
    const t = this.ship.trophy!;
    if (!this.trophyNav) {
      const n = new ShipNav(this.navHost());
      Object.assign(n, { x: t.x, y: t.y, h: t.h, moored: false, sailWant: false, sailK: 0, gwWant: false, gwK: 0, anchorWant: true, anchorK: 1 });
      this.trophyNav = n;
    }
    return this.trophyNav;
  }

  /** [x, y, курс*1000, на буксире, дома, рулевой+1, якорь %, паруса %, ход*10, (слот, v, u)...]. */
  private trophyRow(): number[] {
    const t = this.ship.trophy!;
    const n = this.trophyShip();
    const out = [Math.round(t.x), Math.round(t.y), Math.round(t.h * 1000), t.towed ? 1 : 0, t.home ? 1 : 0, n.helm + 1, Math.round(n.anchorK * 100), Math.round(n.sailK * 100), Math.round(n.v * 10)];
    for (const [slot, c] of this.trophyCrew) out.push(slot, Math.round(c.v), Math.round(c.u));
    return out;
  }

  private boardTrophy(p: Player, slot: number) {
    if (this.nav.helm === slot) this.releaseHelm();
    p.boat = 0;
    p.boatId = 0;
    p.deck = false;
    p.pw = 0;
    this.trophyCrew.set(slot, { v: this.trophyCrew.size ? -36 : 36, u: 200 });
    this.posDirty = true;
  }

  private trophyLeave(slot: number) {
    this.trophyCrew.delete(slot);
    if (this.trophyNav?.helm === slot) {
      this.trophyNav.helm = -1;
      this.trophyNav.setRudder(0);
      this.trophyNav.setThrust(0);
    }
  }

  private stepTrophy(dt: number, T: number) {
    const t = this.ship.trophy;
    if (!t) {
      this.trophyNav = null;
      this.trophyCrew.clear();
      return;
    }
    const n = this.trophyShip();
    let moved = false;
    if (t.towed) {
      // на канате: нос трофея тянется за нашей кормой, ход нашего корабля тяжелее
      const D = SHIP.nav;
      this.nav.v = Math.min(this.nav.v, D.vMax * TROPHY.towSpeed);
      const [sx, sy] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, 0, 0);
      // (x, y) трофея - середина корпуса: от нашей кормы до неё канат и половина длины
      const reach = SHIP.len / 2 + TROPHY.rope;
      const d = Math.hypot(sx - t.x, sy - t.y);
      if (d > reach) {
        t.h = Math.atan2(sy - t.y, sx - t.x);
        const st = Math.min(d - reach, (D.vMax * dt) / 1000);
        t.x += Math.cos(t.h) * st;
        t.y += Math.sin(t.h) * st;
        Object.assign(n, { x: t.x, y: t.y, h: t.h, v: 0 });
        moved = true;
      }
    } else if (!t.home) {
      const hp = n.helm >= 0 ? this.players[n.helm] : undefined;
      if (n.helm >= 0 && (!hp?.online || hp.deadUntil > 0 || !this.trophyCrew.has(n.helm))) this.trophyLeave(n.helm);
      const pilot = n.helm >= 0 ? this.players[n.helm] : undefined;
      const push = !!pilot && pilot.pw > 0 && T >= pilot.stunUntil;
      n.setRudder(push ? Math.max(-1, Math.min(1, angDiff(pilot!.ang, n.h) / 0.5)) : 0);
      if (!this.trophyCrew.size && n.sailWant) n.setSail(false);
      const wasActive = n.active();
      n.step(dt);
      moved = wasActive || n.active();
      t.x = n.x;
      t.y = n.y;
      t.h = n.h;
    }
    // дошёл до бухты (своим ходом или на буксире) - трофей дома
    if (!t.home && this.chapter >= BAY.chapter && insideRects(t.x, t.y, [BAY.basin])) {
      t.home = true;
      t.towed = false;
      n.setSail(false);
      n.v = 0;
      n.helm = -1;
      this.emit('Jh', this.nav.atBerth() ? 1 : 0);
      this.dirty = true;
      moved = true;
    }
    // «Собственный флот»: трофей дома и наш корабль у причала
    if (t.home && !this.ship.wrecked && this.nav.atBerth()) this.achieve('fleet');
    for (const [slot, c] of this.trophyCrew) {
      const p = this.players[slot];
      if (!p) continue;
      if (n.helm !== slot && p.pw > 0 && T >= p.stunUntil) {
        const rel = angDiff(p.ang, t.h);
        const sp = KINGDOM.player.speed * p.speedMul * p.pw * (dt / 1000);
        [c.v, c.u] = moveWithin(shipDeckLocal(), c.v, c.u, c.v - Math.sin(rel) * sp, c.u + Math.cos(rel) * sp);
        moved = true;
      }
      [p.x, p.y] = deckToWorld(t.x, t.y, t.h, c.v, c.u);
    }
    this.trophyAt += dt;
    if (moved && this.trophyAt >= 100) {
      this.trophyAt = 0;
      this.posDirty = true;
      this.emit('Jn', ...this.trophyRow());
    }
  }

  /** `man`/`leave` перейти на трофей и обратно, `helm`/`unhelm`/`sail`/`anchor` на нём, `tow`/`untow` буксир с нашей палубы. */
  private trophyCmd(p: Player, slot: number, what: unknown): UseResult {
    const t = this.ship.trophy;
    if (!t) return 'none';
    const n = this.trophyShip();
    const boat = this.boatOf(p);
    const dinghy = this.dinghyBoat();
    const near = Math.hypot(this.nav.x - t.x, this.nav.y - t.y);
    const aboard = this.trophyCrew.has(slot);
    const done = (): UseResult => {
      this.dirty = true;
      this.exDirty = true;
      this.posDirty = true;
      return 'ok';
    };
    if (what === 'tow' || what === 'untow') {
      if (!p.deck) return 'far';
      if (what === 'untow') {
        if (!t.towed) return 'bad';
        t.towed = false;
        return done();
      }
      if (t.towed || t.home) return 'bad';
      if (near > TROPHY.towRange) return 'far';
      if (n.helm >= 0) return 'busy';
      t.towed = true;
      n.setSail(false);
      return done();
    }
    if (what === 'man') {
      if (aboard) return 'bad';
      const fromBoat = !!boat && boat.id === DINGHY.id && Math.hypot(boat.x - t.x, boat.y - t.y) <= TROPHY.boat;
      const fromDeck = !boat && !!this.deckPos(p) && near <= TROPHY.cross;
      if (!fromBoat && !fromDeck) return 'far';
      this.boardTrophy(p, slot);
      return done();
    }
    if (!aboard) return 'far';
    if (what === 'leave') {
      if (dinghy && this.crewOf(dinghy).length < 2 && Math.hypot(dinghy.x - t.x, dinghy.y - t.y) <= TROPHY.boat) {
        this.trophyLeave(slot);
        this.seat(p, dinghy);
      } else if (near <= TROPHY.cross || this.nav.atBerth()) {
        this.trophyLeave(slot);
        p.deck = true;
        p.lv = 0;
        p.lu = 240;
        [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
        if (this.nav.atBerth()) p.deck = false;
      } else return 'far';
      return done();
    }
    if (t.towed || t.home) return 'locked';
    if (what === 'helm') {
      const c = this.trophyCrew.get(slot)!;
      if (Math.hypot(c.v - SHIP.nav.helm.v, c.u - SHIP.nav.helm.u) > SHIP.nav.helmReach) return 'far';
      if (n.helm >= 0 && n.helm !== slot) return 'busy';
      n.helm = slot;
      p.pw = 0;
      return done();
    }
    if (n.helm !== slot) return 'bad';
    if (what === 'unhelm') {
      n.helm = -1;
      n.setRudder(0);
    } else if (what === 'sail') n.setSail(!n.sailWant);
    else if (what === 'anchor') n.setAnchor(!n.anchorWant);
    else return 'bad';
    return done();
  }

  /** Лагерь пиратов, пока отряд в плену. Сделанное хранится в `ship.prison`, позиции - только в памяти: после перезапуска все снова в клетке. */
  prison: Prison | null = null;
  private prisonAt = 0;

  private stepPrison(dt: number, T: number) {
    if (!this.ex.captive() || this.ship.launch !== 2) {
      this.prison = null;
      return;
    }
    if (!this.prison) this.enterPrison();
    const camp = this.prison!;
    const actors = this.players.map((p, slot) => ({ slot, online: p.online, ang: p.ang, pw: T >= p.stunUntil ? p.pw : 0 }));
    this.prisonOut(camp.step(dt, T, actors, KINGDOM.player.speed));
    if (this.prison !== camp) return;
    this.placeInmates(camp);
    this.prisonAt += dt;
    if (this.prisonAt >= 100) {
      this.prisonAt = 0;
      this.emit('mr', ...camp.row());
    }
    this.posDirty = true;
  }

  private enterPrison() {
    this.ship.prison ??= freshPrison();
    this.prison = new Prison(this.ship.prison);
    this.releaseHelm();
    // корабль увели на буксире и привязали в бухте острова: стоит на якоре, пока его не отвяжут
    Object.assign(this.nav, { v: 0, sailWant: false, sailK: 0, anchorWant: true, anchorK: 1 });
    this.boats = this.boats.filter((b) => b.id !== DINGHY.id);
    for (const p of this.players) {
      p.deck = false;
      p.boat = 0;
      p.boatId = 0;
      p.hp = Math.max(p.hp, Math.ceil(KINGDOM.player.maxHp / 2));
      this.emit('H', this.slotIndex(p), p.hp);
    }
    this.dirty = true;
  }

  private placeInmates(camp: Prison) {
    for (const [slot, c] of camp.inmates) {
      const p = this.players[slot];
      if (!p) continue;
      p.x = PRISON.origin.x + c.x;
      p.y = PRISON.origin.y + c.y;
    }
  }

  private prisonOut(events: PrisonEvent[]) {
    for (const e of events) {
      if (e.k === 'caught') this.emit('mc', e.slot);
      else if (e.k === 'open') this.emit('mo', e.slot);
      else if (e.k === 'pebble') this.emit('mp', Math.round(e.x), Math.round(e.y));
      else if (e.k === 'wake') this.emit('mw', e.guard);
      else if (e.k === 'progress') this.dirty = true;
      else this.escapePrison();
    }
  }

  /** Отплытие: свой корабль выходит из бухты в море носом на север. */
  private escapePrison() {
    if (!this.ex.finishPirates(PO.escaped)) return;
    if (this.ship.prison && !this.ship.prison.caught) this.achieve('quietShadow');
    this.prison = null;
    this.ship.prison = null;
    const Z = PIRATES.escape;
    Object.assign(this.nav, { x: Z.x, y: Z.y, h: -Math.PI / 2, v: 0, moored: false, docking: null, sailWant: false, sailK: 0, anchorWant: false, anchorK: 0 });
    for (const p of this.players) {
      const slot = this.slotIndex(p);
      p.deck = true;
      p.lv = slot % 2 ? -36 : 36;
      p.lu = 200;
      p.pw = 0;
      [p.x, p.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, p.lv, p.lu);
    }
    this.emit('me');
    this.posDirty = true;
    this.dirty = true;
    this.exDirty = true;
  }

  private prisonCmd(slot: number, what: unknown): UseResult {
    const camp = this.prison;
    if (!camp) return 'none';
    if (!PRISON_OPS.includes(what as PrisonOp)) return 'bad';
    const online = this.players.flatMap((p, i) => (p.online ? [i] : []));
    const res = camp.command(slot, what as PrisonOp, this.time, online);
    this.prisonOut(res.events);
    return res.r;
  }

  /** Встреча с пиратами. Не сохраняется: после перезапуска перехват начинается заново (шаг `pq` и плен - сохраняются). */
  pirates: PirateFight | null = null;
  private piratesAt = 0;

  private piratesOut(events: readonly PirateEvent[]) {
    for (const e of events) this.emit(e[0] as string, ...e.slice(1));
  }

  private stepPirates(dt: number, T: number) {
    if (this.ship.launch !== 2 || this.ex.po()) {
      this.pirates = null;
      return;
    }
    // шлюпку можно построить заранее: без неё абордаж со шлюпки недоступен
    this.openDinghy();
    if (this.ex.captive()) return;
    if (!this.pirates) {
      if (this.nav.moored || this.nav.docking || this.ex.finaleOn()) return;
      const Z = ROUTE_ZONES.pirates;
      if (!this.ex.pq()) {
        if (this.chapter < ROUTE_ZONES.chapter || Math.hypot(this.nav.x - Z.x, this.nav.y - Z.y) > Z.r || !this.ex.advancePq(PQ.spotted)) return;
        this.exDirty = true;
      }
      this.pirates = new PirateFight(this.solo, this.nav, T);
      this.emit('Ji', Math.round(this.pirates.x), Math.round(this.pirates.y));
    }
    const f = this.pirates;
    if (!f.intro(T) && this.ex.pq() === PQ.spotted) this.ex.advancePq(PQ.chase);
    const boat = this.dinghyBoat();
    this.piratesOut(f.sail(dt, T, { x: this.nav.x, y: this.nav.y, speed: Math.abs(this.nav.v), dinghy: boat ?? null }, this.rand));
    if (f.leaks.size >= PIRATES.maxLeaks && this.nav.sailWant) this.nav.setSail(false);
    if (f.mode) this.ex.advancePq(PQ.battle);
    // свой корабль у родного причала - ушли (пока не связан никто из тех, кто в игре)
    if (this.nav.atBerth() && ![...f.tied].some((s) => this.players[s]?.online)) return this.endPirates(PO.fled);
    if (f.fire >= 100) return this.endPirates(PO.sunk);
    this.stepPirateDeck(f, dt, T);
    if (this.pirates !== f) return;
    this.piratesAt += dt;
    if (this.piratesAt >= 100) {
      this.piratesAt = 0;
      this.emit('Jq', ...f.row());
    }
    this.posDirty = true;
  }

  private stepPirateDeck(f: PirateFight, dt: number, T: number) {
    // бойцы на их палубе ходят обычным джойстиком, в координатах пиратского корабля
    for (const [slot, b] of f.boarders) {
      const p = this.players[slot];
      if (!p) continue;
      if (!f.tied.has(slot) && p.pw > 0 && T >= p.stunUntil) {
        const rel = angDiff(p.ang, f.h);
        const sp = KINGDOM.player.speed * p.speedMul * p.pw * (dt / 1000);
        [b.v, b.u] = moveWithin(shipDeckLocal(), b.v, b.u, b.v - Math.sin(rel) * sp, b.u + Math.cos(rel) * sp);
      }
      [p.x, p.y] = deckToWorld(f.x, f.y, f.h, b.v, b.u);
    }
    // на их палубе не осталось свободных бойцов (вышли из игры или связаны) - пираты снова в море
    if (f.mode === 1 && ![...f.boarders.keys()].some((s) => !f.tied.has(s))) {
      f.mode = 0;
      f.foes = [];
    }
    if (f.mode) {
      const fighters = f.mode === 1 ? [...f.boarders.values()] : this.players.flatMap((p, slot) => {
        const pos = p.online && p.deadUntil <= 0 && !p.boat ? this.deckPos(p) : null;
        return pos ? [{ slot, v: pos[0], u: pos[1] }] : [];
      });
      const res = f.fight(dt, T, fighters);
      this.piratesOut(res.events);
      for (const h of res.hurt) this.pirateHit(f, h.slot, h.dmg, T);
      if (f.won()) return this.endPirates(PO.captured);
    }
    // свободных не осталось - всех увозят в плен
    const online = this.players.map((p, slot) => ({ p, slot })).filter(({ p }) => p.online);
    if (f.tied.size && online.length && online.every(({ slot }) => f.tied.has(slot)) && this.ex.setCaptive(true)) {
      this.releaseBoarders(f);
      this.pirates = null;
      this.releaseHelm();
      this.emit('Jc');
      this.exDirty = true;
      this.dirty = true;
    }
  }

  /** При нуле сердечек не погибают: пираты связывают. */
  private pirateHit(f: PirateFight, slot: number, dmg: number, T: number) {
    const p = this.players[slot];
    if (!p || T < p.invulnUntil || this.god.has(p.uid)) return;
    p.hp = Math.max(0, p.hp - this.armorTake(p, dmg));
    p.invulnUntil = T + KINGDOM.player.invulnMs;
    p.hurtAt = T;
    this.emit('H', slot, p.hp);
    this.dirty = true;
    if (p.hp > 0) return;
    p.hp = 1;
    p.pw = 0;
    f.tied.add(slot);
    if (this.nav.helm === slot) this.releaseHelm();
    this.emit('Jt', slot);
  }

  private releaseBoarders(f: PirateFight) {
    for (const slot of [...f.boarders.keys()]) {
      const p = this.players[slot];
      f.boarders.delete(slot);
      if (p?.boat) this.placeAboard(p);
    }
  }

  /** Достижение всем, кто сейчас в игре. Повторно тем же игрокам не объявляется. */
  achieve(id: AchievementId) {
    const have = this.achieved[id] ?? [];
    const fresh = this.players.filter((p) => p.online && !have.includes(p.uid)).map((p) => p.uid);
    if (!fresh.length) return;
    this.achieved[id] = [...have, ...fresh];
    this.dirty = true;
    this.signals.push({ kind: 'ach', id });
  }

  private endPirates(outcome: number) {
    const f = this.pirates;
    if (!f) return;
    if ((outcome === PO.sunk || outcome === PO.captured) && this.ex.pq() < PQ.battle) this.ex.advancePq(PQ.battle);
    if (!this.ex.finishPirates(outcome)) return;
    const won = outcome === PO.sunk || outcome === PO.captured;
    // абордаж засчитывается только победой: сама команда «на борт» ничего не даёт
    if (won && f.mode === 1) this.achieve('boardingFirst');
    if (outcome === PO.sunk) this.achieve('fireSea');
    if (outcome === PO.captured) this.achieve('newCaptain');
    if (outcome === PO.fled) this.achieve('outfoxed');
    for (const slot of f.tied) {
      const p = this.players[slot];
      if (!p) continue;
      p.hp = Math.max(p.hp, Math.ceil(KINGDOM.player.maxHp / 2));
      this.emit('Jf', slot);
      this.emit('H', slot, p.hp);
    }
    f.tied.clear();
    this.releaseBoarders(f);
    if (outcome === PO.captured) this.ship.trophy = { x: f.x, y: f.y, h: f.h, towed: false, home: false };
    this.pirates = null;
    this.emit('Jw', outcome);
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
  }

  /** `patch` заделать пробоину, `flame` огненная стрела, `raid` на их борт из шлюпки, `retreat` назад в шлюпку. */
  private pirateCmd(p: Player, slot: number, what: string): UseResult {
    const f = this.pirates;
    if (!f) return 'none';
    if (what === 'retreat') {
      if (!f.boarders.has(slot)) return 'far';
      f.boarders.delete(slot);
      this.placeAboard(p);
      return 'ok';
    }
    if (what === 'raid') {
      const boat = this.boatOf(p);
      if (!boat || boat.id !== DINGHY.id || f.mode === 2 || f.intro(this.time)) return 'far';
      if (Math.hypot(boat.x - f.x, boat.y - f.y) > PIRATES.raidDist + SHIP.len / 2) return 'far';
      f.startBoarding(1);
      f.boarders.set(slot, { slot, v: f.boarders.size ? -36 : 36, u: 200 });
      p.pw = 0;
      this.ex.advancePq(PQ.battle);
      return 'ok';
    }
    const pos = !p.boat ? this.deckPos(p) : null;
    if (!pos) return 'far';
    if (what === 'patch') return f.patch(slot, pos[0], pos[1], this.time);
    if (what !== 'flame') return 'bad';
    if (!(p.gear & GEAR_BOW)) return 'locked';
    if (this.ship.gear.flames <= 0) return 'none';
    if (f.mode) return 'busy';
    const r = f.flame(slot, this.nav, this.time);
    if (r !== 'ok') return r;
    this.ship.gear.flames--;
    if (this.ex.pq() === PQ.chase) this.ex.advancePq(PQ.battle);
    this.emit('Je', slot, Math.round(f.x), Math.round(f.y), Math.round(f.fire));
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  /** Связка огненных стрел у верфи (`Kf`): готовятся заранее, перед отплытием. */
  private makeFlames(p: Player): UseResult {
    if (this.ex.route() !== ROUTE.pirates || this.ex.po()) return 'locked';
    const g = this.ship.gear;
    if (g.flames + DIVE_GEAR.spearsBatch > DIVE_GEAR.spearsMax) return 'none';
    const cost = Object.entries(DIVE_GEAR.flames).map(([c, n]) => [c, scaled(n, this.solo)] as [string, number]);
    if (!this.spend(p, cost)) return 'poor';
    g.flames += DIVE_GEAR.spearsBatch;
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  private stepRoute(dt: number, T: number) {
    const route = this.ex.route();
    if (route === ROUTE.pirates) return this.stepPirates(dt, T);
    if (route !== ROUTE.wreck) return;
    const q = this.ex.sq();
    this.checkEquipped();
    this.stepSquid(dt, T);
    if (q === 0) {
      const Z = ROUTE_ZONES.wreck;
      if (this.chapter >= ROUTE_ZONES.chapter && !this.nav.moored && !this.nav.docking && !this.ex.finaleOn() && Math.hypot(this.nav.x - Z.x, this.nav.y - Z.y) <= Z.r && this.ex.advanceSq(SQ.collision)) {
        // удар о подводную скалу: ход гаснет, корабль остаётся здесь же
        this.nav.setSail(false);
        this.nav.setThrust(0);
        this.nav.v = 0;
        this.overboard(this.pickVictim());
        this.emit('Ik', Math.round(this.nav.x), Math.round(this.nav.y));
        this.exDirty = true;
        this.dirty = true;
      }
      return;
    }
    if (q === SQ.rescued) {
      // домой - своим ходом: этап засчитывает швартовка у родного причала
      if (this.nav.atBerth()) this.ex.advanceSq(SQ.home);
      return;
    }
    if (q !== SQ.collision && q !== SQ.anchored) return;
    // после перезапуска сервера: тонущий снова в воде
    if (!this.rescue) this.overboard(this.pickVictim());
    const r = this.rescue!;
    if (q === SQ.collision && this.nav.anchorK >= 0.98) this.ex.advanceSq(SQ.anchored);
    const failed = r.step(dt, T, (slot) => {
      const p = this.players[slot];
      if (!p || p.pw <= 0) return { ax: 0, ad: 0 };
      const [sx, sy] = screenDir(p.ang);
      return { ax: sx * p.pw, ad: sy * p.pw };
    });
    for (const slot of failed) this.emit('Iw', slot);
    this.rescueAt += dt;
    if (this.rescueAt >= 100 || failed.length) {
      this.rescueAt = 0;
      this.emit('Iq', ...r.row());
    }
  }

  /** `dive` нырнуть с палубы, `grab` подхватить, `tie` привязать у цепи, `climb` подняться на борт. */
  private rescueCmd(p: Player, slot: number, what: unknown): UseResult {
    const r = this.rescue;
    if (!r || this.ex.sq() !== SQ.anchored) return this.ex.sq() === SQ.collision ? 'anchor' : 'bad';
    const code = (res: 'ok' | 'bad' | 'far' | 'busy'): UseResult => res;
    if (what === 'dive') {
      if (!p.deck) return 'far';
      if (this.nav.helm === slot) this.releaseHelm();
      return code(r.dive(slot));
    }
    if (what === 'grab') return code(r.grab(slot));
    if (what === 'tie') return code(r.tie(slot, this.time));
    if (what !== 'climb') return 'bad';
    const out = r.climb(slot);
    if (out.saved && this.ex.advanceSq(SQ.rescued)) {
      const v = r.victim;
      const saved = v >= 0 ? this.players[v] : undefined;
      if (saved) {
        // приходит в себя на палубе, управление возвращается
        saved.lv = p.lv;
        saved.lu = Math.min(p.lu + 20, SHIP.len - 60);
        saved.stunUntil = this.time + 2500;
        [saved.x, saved.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, saved.lv, saved.lu);
      }
      this.rescue = null;
      this.emit('Is', v);
      this.exDirty = true;
    }
    this.posDirty = true;
    return code(out.res);
  }

  /** Шторм главы 11: идёт, пока корабль в море; вернулись к причалу - начнётся заново в следующий выход. */
  private storm: Storm | null = null;
  private stormAt = 0;
  private passage: Passage | null = null;
  /** Сцена тестировщика «начало шторма»: переход уже пройден. */
  private passageSkip = false;

  testOpenSea() {
    this.passageSkip = true;
  }

  /** Путь по открытому морю до шторма; клиенту - пройденная часть, по ней говорит экипаж и портится погода. */
  private stepPassage(dt: number): boolean {
    this.passage ??= new Passage();
    this.passage.step(dt, this.nav.v, insideRects(this.nav.x, this.nav.y, [BAY.basin]));
    if (this.passage.ready) return true;
    this.stormAt += dt;
    if (this.stormAt >= 500) {
      this.stormAt = 0;
      this.emit('Vg', this.passage.pct);
    }
    return false;
  }

  private stepStorm(dt: number) {
    const due = this.chapter >= ISLE.first && this.chapter <= ISLE.last && !this.nav.moored && !this.nav.docking && !this.ex.has(ISLE.storm) && !this.ex.stormHeld();
    if (!due) {
      if (this.storm) {
        this.storm = null;
        this.emit('Wx', -1);
      }
      this.passage = null;
      return;
    }
    if (!this.players.some((p) => p.online)) return;
    if (!this.storm && !this.passageSkip && !this.stepPassage(dt)) return;
    this.passageSkip = false;
    this.storm ??= new Storm(this.solo);
    const result = this.storm.step(dt, (slot, spot) => {
      const p = this.players[slot];
      const pos = p && p.online && p.deadUntil <= 0 && this.nav.helm !== slot ? this.deckPos(p) : null;
      return !!pos && Math.hypot(pos[0] - STORM.spots[spot][0], pos[1] - STORM.spots[spot][1]) <= STORM.reach;
    });
    if (result === 'sail') this.nav.setSail(false);
    if (result === 'crash') {
      // корабль разбит о риф: сам он возвращается к причалу, а королевство оказывается на острове (stepZoneStory)
      this.storm = null;
      this.emit('Wx', -1);
      this.ex.set(ISLE.storm);
      this.releaseHelm();
      this.leaveShips();
      this.nav.homeNow();
      this.ship.wrecked = true;
      return;
    }
    this.stormAt += dt;
    if (this.stormAt >= 200) {
      this.stormAt = 0;
      const [left, flood, crash, tasks] = this.storm.view();
      this.emit('Wx', left, flood, crash, ...tasks.flat());
    }
    this.posDirty = true;
  }

  /**
   * Крушение: все покидают шлюпку, воду и трофей, иначе ведущие их модули не отпустят овечку на остров.
   * Трофей не пропадает: буксир отцеплен, он остаётся там же на воде и сохраняется.
   */
  private leaveShips() {
    this.stowDinghy();
    this.squid = null;
    for (const slot of [...this.trophyCrew.keys()]) this.trophyLeave(slot);
    if (this.ship.trophy) this.ship.trophy.towed = false;
    // кто был на палубе (в том числе вышедшие из игры), остаётся на берегу у причала, а не на пропавшем корабле
    for (const p of this.players) {
      if (!p.deck) continue;
      p.deck = false;
      p.x = BAY.muster.x;
      p.y = BAY.muster.y;
    }
    this.dirty = true;
    this.exDirty = true;
  }

  private releaseHelm() {
    if (this.nav.helm < 0) return;
    this.nav.helm = -1;
    this.nav.setRudder(0);
    this.nav.setThrust(0);
    this.dirty = true;
    this.exDirty = true;
  }

  /** Команды кораблю с палубы: `helm|unhelm|pass|anchor|sail|dock|cast|gw`. Рулевое управление - только с места у штурвала. */
  shipCmd(uid: string, op: unknown, arg?: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0 || typeof op !== 'string') return 'bad';
    if (!this.shipUsable() || this.ex.finaleOn()) return 'locked';
    const pos = this.deckPos(p);
    const D = SHIP.nav;
    const nearHelm = !!pos && Math.hypot(pos[0] - D.helm.v, pos[1] - D.helm.u) <= D.helmReach;
    const code = (r: NavResult): UseResult => (r === 'ok' ? 'ok' : r === 'anchor' ? 'anchor' : r === 'far' ? 'far' : r === 'busy' ? 'busy' : r === 'ramp' ? 'ramp' : r === 'speed' ? 'speed' : r === 'angle' ? 'angle' : r === 'blocked' ? 'blocked' : 'bad');
    const helming = this.nav.helm === slot;
    if (op === 'storm') {
      if (!this.storm || !pos || helming) return 'far';
      const task = this.storm.tasks.find((t) => t.id === arg);
      if (!task) return 'bad';
      const [v, u] = STORM.spots[task.spot];
      if (Math.hypot(pos[0] - v, pos[1] - u) > STORM.reach) return 'far';
      return this.storm.take(slot, task.id) ? 'ok' : 'bad';
    }
    if (op === 'dive' || op === 'grab' || op === 'tie' || op === 'climb') return this.rescueCmd(p, slot, op);
    if (op === 'plunge' || op === 'shoot' || op === 'struggle' || op === 'surface' || op === 'hook' || op === 'winch') return this.squidCmd(p, slot, op);
    if (op === 'prison') return this.prisonCmd(slot, arg);
    if (this.pirates?.tied.has(slot) || this.ex.captive()) return 'held';
    if (op === 'trophy') return this.trophyCmd(p, slot, arg);
    if (this.trophyCrew.has(slot)) return 'busy';
    if (op === 'patch' || op === 'flame' || op === 'raid' || op === 'retreat') return this.pirateCmd(p, slot, op);
    if (this.inWaterScene(slot) || this.squid?.divers.has(slot) || this.pirates?.boarders.has(slot)) return 'busy';
    // во время спасения корабль стоит: якорь можно только отдать, паруса и ход не поднять
    if (this.rescueOn() && (op === 'sail' || op === 'dock' || op === 'cast' || op === 'thr' || (op === 'anchor' && (arg === false || (arg === undefined && this.nav.anchorWant))))) return 'busy';
    if (op === 'dinghy') return this.dinghyCmd(p, arg);
    // пока шлюпка на воде, корабль стоит: иначе она останется брошенной в море
    if (this.dinghyBoat() && (op === 'anchor' || op === 'sail' || op === 'dock' || op === 'cast' || op === 'thr')) return 'busy';
    // в шторм к причалу не вернуться
    if (this.storm && op === 'dock') return 'busy';
    switch (op) {
      case 'helm': {
        if (!pos || !nearHelm) return 'far';
        if (this.nav.helm >= 0 && this.nav.helm !== slot) return 'busy';
        if (this.helmFor >= 0 && this.helmFor !== slot && this.time < this.helmForUntil) return 'busy';
        this.nav.helm = slot;
        this.helmFor = -1;
        p.pw = 0;
        this.ex.onHelm();
        break;
      }
      case 'unhelm':
        if (!helming) return 'bad';
        this.releaseHelm();
        return 'ok';
      case 'pass': {
        if (!helming) return 'bad';
        const other = this.players.findIndex((q, i) => i !== slot && q.online && q.deadUntil <= 0 && this.aboard(q));
        if (other < 0) return 'none';
        this.releaseHelm();
        this.helmFor = other;
        this.helmForUntil = this.time + 30_000;
        break;
      }
      case 'anchor':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.setAnchor(arg === undefined ? !this.nav.anchorWant : !!arg)));
      case 'sail':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.setSail(arg === undefined ? !this.nav.sailWant : !!arg)));
      case 'dock':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.dock()));
      case 'cast':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.undock()));
      case 'cdock':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.cancelDock()));
      case 'thr':
        if (!helming) return 'bad';
        return this.afterNav(code(this.nav.setThrust(typeof arg === 'number' ? arg : 0)));
      case 'gw': {
        // трап ставят с палубы или с причала у трапа
        const R = SHIP.deck.ramp;
        const nearRamp = Math.hypot(p.x - (R.x0 + R.x1) / 2, p.y - (SHIP.berth.y0 + R.u)) <= 110;
        if (!nearRamp && !(pos && nearHelm)) return 'far';
        return this.afterNav(code(this.nav.setGangway(arg === undefined ? !this.nav.gwWant : !!arg)));
      }
      default:
        return 'bad';
    }
    this.dirty = true;
    this.exDirty = true;
    return 'ok';
  }

  private afterNav(r: UseResult): UseResult {
    if (r === 'ok') {
      this.dirty = true;
      this.exDirty = true;
    }
    return r;
  }

  /** Полёт: движение по воздушной области, без добычи/боя; по таймеру или потере VIP - посадка. */
  private stepFlight(p: Player, dt: number, T: number) {
    const C = KINGDOM.player;
    if (!p.canUseWings || !p.wings || T >= p.flyUntil || T < p.stunUntil) {
      this.endFlight(p, T);
      return;
    }
    if (p.pw > 0) {
      const sp = C.speed * p.speedMul * WINGS.speedMul * p.pw * (dt / 1000);
      [p.x, p.y] = moveFlying(this.chapter, this.walk, p.x, p.y, p.x + Math.cos(p.ang) * sp, p.y + Math.sin(p.ang) * sp);
      this.posDirty = true;
    }
  }

  private slotIndex(p: Player) {
    return this.players.indexOf(p);
  }

  private bump(code: 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b') {
    this.stats[code]++;
    this.statsDirty = true;
  }

  /** Добування: найближчий живий вузол відкритих територій у радіусі, якщо в рюкзаку є місце (руда - лише з кузнею). */
  private autoGather(p: Player, T: number, manual = false): UseResult {
    const C = KINGDOM.player;
    if (p.chest) return 'carry';
    if (!manual && !p.auto) return 'none';
    if (T < p.gatherAt) return 'cooldown';
    if (this.hitSecretObject(p, T)) return 'ok';
    if (p.carry.length >= this.capacity()) return 'cap';
    // ели Снежной долины: тот же топор, тот же темп и то же дерево в рюкзак
    if (this.winter.on('valley') && inValley(p.x, p.y)) {
      const fir = this.winter.firNear(p.x, p.y, C.gatherRange);
      if (fir >= 0) {
        p.gatherAt = T + this.gatherMs('tree');
        p.carry.push('w');
        this.bump('w');
        this.dirty = true;
        this.posDirty = true;
        this.winter.chop(this.slotIndex(p), fir, nodeMax('tree'), regenOf('tree'));
        return 'ok';
      }
    }
    let best = -1;
    let bestD: number = C.gatherRange;
    const nodes = this.map.nodes;
    const forge = this.built(FORGE_SITE);
    for (const i of this.activeNodes) {
      if (this.res[i] <= 0) continue;
      const n = nodes[i];
      if (n.kind === 'ore' && !forge) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    // лечебные травы: собираются вручную, как плоды; берём ближайшее место, если оно ближе узла
    if (this.chapter >= HERB.unlockChapter) {
      const spots = this.herbSpotsList();
      let herb = -1;
      let herbD = bestD;
      for (let j = 0; j < spots.length; j++) {
        if (this.herbAt[j] > T) continue;
        const d = Math.hypot(spots[j].x - p.x, spots[j].y - p.y);
        if (d < herbD) {
          herbD = d;
          herb = j;
        }
      }
      if (herb >= 0) {
        p.gatherAt = T + KINGDOM.node.fruitGatherMs;
        this.herbAt[herb] = T + HERB.regrowMs;
        p.carry.push(HERB.code);
        this.dirty = true;
        this.posDirty = true;
        this.emit('Hb', herb, HERB.regrowMs);
        return 'ok';
      }
    }
    // золотые месторождения: только с киркой; ближайшее открытое с запасом, если оно ближе узла
    if (this.chapter >= GOLD.chapter) {
      const spots = goldSpots();
      let gold = -1;
      let goldD = bestD;
      let near = false;
      for (let j = 0; j < spots.length; j++) {
        if (this.goldRes[j] <= 0 || !this.goldOpen(spots[j])) continue;
        const d = Math.hypot(spots[j].x - p.x, spots[j].y - p.y);
        if (d < C.gatherRange) near = true;
        if (d < goldD) {
          goldD = d;
          gold = j;
        }
      }
      if (gold >= 0 && this.tools[PICK] >= GOLD.pickLevel) {
        const cap = spots[gold].cap;
        p.gatherAt = T + this.gatherMs('ore') * GOLD.swingMul;
        if (this.goldRes[gold] >= cap) this.goldAt[gold] = T + GOLD.regenMs;
        this.goldRes[gold]--;
        p.carry.push(GOLD.code);
        this.stats.gold++;
        this.statsDirty = true;
        this.dirty = true;
        this.posDirty = true;
        this.emit('Au', this.slotIndex(p), gold, this.goldRes[gold], Math.max(1, Math.round(this.goldAt[gold] - T)));
        return 'ok';
      }
      if (gold >= 0 && best < 0) return manual ? 'locked' : 'none';
      if (near && best < 0) return manual ? 'locked' : 'none';
    }
    if (best < 0) return 'none';
    const fruit = FRUIT_OF_NODE[nodes[best].kind];
    p.gatherAt = T + (fruit ? KINGDOM.node.fruitGatherMs : this.gatherMs(nodes[best].kind));
    this.res[best]--;
    // обычные кусты (территория 2) дают ягоды; пшеница - только с фермы. В счёт главы 7 («собрать ягоды») они не идут
    const bush = nodes[best].kind === 'bush';
    const code = bush ? 'b' : (fruit ?? RES_CODE[RES_OF_NODE[nodes[best].kind]!]);
    p.carry.push(code);
    if (!bush) this.bump(code as 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b');
    this.dirty = true;
    this.posDirty = true;
    this.emit('h', this.slotIndex(p), best, this.res[best]);
    if (this.res[best] === 0) this.regenAt[best] = T + regenOf(nodes[best].kind);
    return 'ok';
  }

  /** Ручная добыча (кнопка), когда автодобыча выключена: один удар по ближайшему ресурсу, общий интервал добывания. */
  gatherNow(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.boat || p.cart || p.flyUntil > 0 || this.time < p.stunUntil) return 'bad';
    if (p.chest) return 'carry';
    return this.autoGather(p, this.time, true);
  }

  setAutoGather(uid: string, on: unknown) {
    const p = this.players[this.slotOf(uid)];
    if (!p || typeof on !== 'boolean' || p.auto === on) return;
    p.auto = on;
    this.dirty = true;
    this.posDirty = true;
  }

  /** Радіус, у якому овечка дістає до майданчика: не менший за твердий радіус будівлі + запас (щоб замок/склад не були недосяжні). */
  private reach(id: number): number {
    return Math.max(KINGDOM.player.deliverRange, SOLID_RADIUS[SITES[id].type] + 12);
  }

  get solo(): boolean {
    return this.mode === 'solo';
  }

  // ---------------------------------------------------------------- режим тестировщика (только тестовые комнаты)

  /** Комната из тестового менеджера: только в ней работают методы `test*` и бессмертие. */
  readonly sandbox: boolean;
  /** Бессмертные игроки (uid). Не сохраняется. */
  private readonly god = new Set<string>();

  testGod(uid: string, on: boolean) {
    if (!this.sandbox) return;
    if (on) this.god.add(uid);
    else this.god.delete(uid);
  }

  isGod(uid: string): boolean {
    return this.god.has(uid);
  }

  testHeal(uid: string): boolean {
    const p = this.players[this.slotOf(uid)];
    if (!this.sandbox || !p) return false;
    if (p.deadUntil > 0) this.respawn(p);
    p.hp = KINGDOM.player.maxHp;
    this.dirty = true;
    return true;
  }

  /** Добавить на общий склад (без лимита вместимости). */
  testGive(code: string, n: number): boolean {
    if (!this.sandbox || !(code in STORE_RES) || !Number.isFinite(n)) return false;
    this.setStore(code, Math.max(0, Math.min(9999, (this.store[code] ?? 0) + Math.trunc(n))));
    return true;
  }

  /** Перевести часы королевства на ближайший вперёд час `hour`. */
  testTime(hour: number): boolean {
    if (!this.sandbox || !(hour >= 0 && hour < 24)) return false;
    const day = CLOCK.dayMs;
    const want = (hour / 24) * day;
    this.clockBase += (((want - this.clock()) % day) + day) % day;
    this.dirty = true;
    return true;
  }

  testWeather(kind: WeatherKind): boolean {
    if (!this.sandbox) return false;
    this.emit('Qw', ...this.weather.force(kind, this.clock()));
    this.dirty = true;
    return true;
  }

  /** Перенос в открытую точку; `false` - туда сейчас нельзя (территория закрыта главой). */
  testTeleport(uid: string, x: number, y: number): boolean {
    const p = this.players[this.slotOf(uid)];
    if (!this.sandbox || !p || !insideRects(x, y, this.walk)) return false;
    if (this.nav.helm === this.slotIndex(p)) this.releaseHelm();
    this.standUp(p);
    this.leaveCart(p);
    p.boat = 0;
    p.deck = false;
    p.pw = 0;
    p.x = x;
    p.y = y;
    this.dirty = true;
    this.posDirty = true;
    return true;
  }

  /** Противник рядом с игроком: стая волков, вожак-альфа или сюжетный зверь (0-4). */
  testSpawn(uid: string, what: 'wolves' | 'alpha' | number): boolean {
    const p = this.players[this.slotOf(uid)];
    if (!this.sandbox || !p) return false;
    if (what === 'wolves') for (let i = 0; i < 3; i++) this.addWolf(p.x + 220 + 34 * i, p.y + 120, this.time, false, 'normal', { force: true });
    else if (what === 'alpha') this.addWolf(p.x + 240, p.y + 140, this.time, false, 'alpha', { keep: true, force: true });
    else {
      if (!Number.isInteger(what) || what < 0 || what > 4 || this.beast) return false;
      this.spawnBeast(what as 0 | 1 | 2 | 3 | 4, this.time);
    }
    return true;
  }

  /** Убрать всех противников. */
  testClear(): boolean {
    if (!this.sandbox) return false;
    this.wolves = [];
    this.cave = [];
    this.foeShots = [];
    this.beast = null;
    this.storyWave = 0;
    this.dirty = true;
    return true;
  }

  /** Показать сюжетный диалог заново. */
  testDialog(id: number): boolean {
    if (!this.sandbox || !Number.isInteger(id) || id < 0 || id >= DIALOGS.length) return false;
    this.lore &= ~(1 << id);
    for (const p of this.players) p.dlgSeen &= ~(1 << id);
    return this.fireStory(id);
  }

  /** Уровни улучшений: все построенные здания и инструменты (не выше максимума каждого). */
  testLevels(level: number): boolean {
    if (!this.sandbox || !Number.isInteger(level) || level < 1 || level > STORAGE_MAX_LEVEL) return false;
    this.sites.forEach((s, id) => {
      if (s.built) s.level = Math.min(level, maxLevelOf(SITES[id].type));
    });
    this.tools = this.tools.map((_, i) => Math.min(level, i === BAG ? TOOLS.bagMaxLevel : TOOLS.maxLevel)) as Tools;
    this.dirty = true;
    return true;
  }

  testObjects(): number {
    return this.wolves.length + this.cave.length + this.foxes.length + this.residents.length + this.arrows.length + this.guards.length + this.boats.length + this.chests.length + (this.beast ? 1 : 0);
  }

  /** Состояние задания и сюжетные флаги для панели и баг-репорта. */
  testStory() {
    const def = chapterDefOf(this.campaignReg, this.chapter);
    return {
      chapter: this.chapter,
      goals: (def?.goals ?? []).map((g) => ({ kind: g.kind, have: this.goalHave(g), need: this.goalNeed(g) })),
      flags: { lore: this.lore, ms: this.ex.ms, zones: this.zones.map((z) => [z[0], z[1]]), beasts: this.beasts, fort: this.fort, story15: this.story15 },
    };
  }

  /** Область ходьбы с точки зрения сервера (подсветка коллизий). */
  testWalk(): Rect[] {
    return this.walk;
  }

  /** Здание достроено (доставкой или оплатой со склада): общий переход состояния, одним тиком. */
  private finishBuild(id: number) {
    const st = this.sites[id];
    const capBefore = this.capacity();
    st.have = {};
    st.built = true;
    st.level = 1;
    if (id === DOCK_SITE || id === BIGPIER_SITE) this.refreshWalk();
    this.structInit(id);
    this.emit('B', id);
    this.moveCartOffBuilding(id);
    this.syncHomes();
    this.emitCap(capBefore);
    this.dirty = true;
    this.signals.push({ kind: 'built', siteId: id });
  }

  /** Цена здания со склада в кодах предметов (ресурсы + шерсть), с учётом режима. */
  siteCostNow(id: number): [string, number][] {
    return siteCostCodes(SITES[id]).map(([c, n]) => [c, scaled(n, this.solo)] as [string, number]);
  }

  /**
   * Достроить площадку одним действием `[site, 'H']`: из рюкзака, остаток со склада. Всё или ничего, в одном тике: два игрока не спишут дважды
   * и не построят дважды. Нехватка - `poor`, ничего не списывается.
   */
  private buildFromStore(p: Player, id: number): UseResult {
    const def = SITES[id];
    const st = this.sites[id];
    if (st.built) return 'bad';
    if (def.chapter > this.chapter) return 'locked';
    if (Math.hypot(def.x - p.x, def.y - p.y) > this.reach(id) + 20) return 'far';
    // обычной площадке не хватает только того, что ещё не занесли руками
    const cost: CostList = STORE_BUILT.includes(def.type) ? this.siteCostNow(id) : (this.needOf(id) ?? []).map(([t, n]) => [RES_CODE[t], Math.max(0, n - (st.have[t] ?? 0))] as const);
    if (!this.spend(p, cost)) return 'poor';
    for (const [c, n] of this.needOf(id) ?? []) st.have[c] = n;
    this.finishBuild(id);
    this.stepStory();
    return 'ok';
  }

  /** Сюжетный флаг: наступил ли `id`. */
  hasStory(id: number): boolean {
    return Number.isInteger(id) && id >= 0 && id < DIALOGS.length && (this.lore & (1 << id)) !== 0;
  }

  /**
   * Сюжетное событие наступило: флаг выставляется ОДИН раз (повтор - false, ничего не происходит), всем онлайн-игрокам уходит `Dg [id]`,
   * остальные получат диалог в welcome (`dlg`), пока не закроют его. Следующие этапы вызывают это из своих переходов состояния.
   */
  fireStory(id: number): boolean {
    if (!Number.isInteger(id) || id < 0 || id >= DIALOGS.length || this.hasStory(id)) return false;
    this.lore |= 1 << id;
    this.dirty = true;
    this.emit('Dg', id);
    return true;
  }

  /** Диалоги, которые уже наступили, но игрок ещё не закрыл (по возрастанию id). */
  pendingDialogs(uid: string): number[] {
    const p = this.players[this.slotOf(uid)];
    const seen = p?.dlgSeen ?? 0;
    return DIALOGS.filter((d) => this.hasStory(d.id) && !(seen & (1 << d.id))).map((d) => d.id);
  }

  /** Игрок закрыл диалог: запоминаем (идемпотентно; неизвестный или ещё не наступивший диалог - `bad`). */
  dialogSeen(uid: string, id: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= DIALOGS.length || !this.hasStory(id)) return 'bad';
    if (!(p.dlgSeen & (1 << id))) {
      p.dlgSeen |= 1 << id;
      this.dirty = true;
    }
    // королевство курочек: после встречи король описывает беды, после соглашения рассказывает легенду (флаги выставляются один раз)
    if (id === DIALOG_HEN_MEET) this.fireStory(DIALOG_HEN_PROBLEMS);
    if (id === DIALOG_HEN_PACT) this.fireStory(DIALOG_HEN_LEGEND);
    return 'ok';
  }

  /** Переходы состояния, из которых вытекает сюжет (идемпотентно): ратуша построена - наступает диалог путешественника. */
  private stepStory() {
    if (this.sites[TOWNHALL_SITE]?.built) this.fireStory(DIALOG_TRAVELER);
    // глава 27 пройдена: путешественник рассказывает о соседнем королевстве, которому нужно золото
    if (this.chapter > GOLD.chapter || this.done.has(GOLD.chapter)) this.fireStory(DIALOG_NEIGHBORS);
    // глава 29 пройдена: вывод о храме
    if (this.chapter > ANCIENT.chapter || this.done.has(ANCIENT.chapter)) this.fireStory(DIALOG_ANCIENT_END);
  }

  // ---------------------------------------------------------------- глава 28: королевство курочек

  /** Загрузка сохранённого состояния помощи: всё необязательно, мусор отбрасывается, доставка не больше потребности, соглашение - только при выполненной помощи. */
  private restoreHen(h: PersistedRoom['hen']) {
    if (!h || typeof h !== 'object') return;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0);
    const d = Array.isArray(h.d) ? h.d : [];
    this.hen.d = HEN_RES.map((r, i) => Math.max(0, Math.min(HEN.need[r], num(d[i]))));
    this.hen.f = Math.max(0, num(h.f)) & ((1 << HEN.repairs.length) - 1);
    this.hen.w = Math.max(0, Math.min(HEN.defense.waves.length, num(h.w)));
    this.hen.k = h.k === 1 && this.hen.w >= HEN.defense.waves.length ? 1 : 0;
    if (this.hen.k) this.hen.w = HEN.defense.waves.length;
    this.hen.p = h.p === 1 && this.hen.k && this.hen.f === (1 << HEN.repairs.length) - 1 ? 1 : 0;
  }

  /** Сколько нужно доставить ресурса `res` в этом режиме (в одиночной игре меньше). */
  henNeed(res: HenRes): number {
    return scaled(HEN.need[res], this.solo);
  }

  /** Сколько построек уже отремонтировано. */
  henFixed(): number {
    let n = 0;
    for (let i = 0; i < HEN.repairs.length; i++) if (this.hen.f & (1 << i)) n++;
    return n;
  }

  /** Доставлено всё, что просит король. */
  private henDelivered(): boolean {
    return HEN_RES.every((r, i) => this.hen.d[i] >= this.henNeed(r));
  }

  /** Строки состояния для клиента: [дерево, камень, еда, железо доставлено, маска ремонта, отбито волн, состояние обороны (0 нет, 1 готовимся, 2 волна, 3 завершена), соглашение, волков осталось, волн всего]. */
  henRow(): number[] {
    const state = this.hen.k ? 3 : this.henOn ? (this.henLive ? 2 : 1) : 0;
    return [...this.hen.d, this.hen.f, this.hen.w, state, this.hen.p, this.wolves.filter((w) => w.def).length, HEN.defense.waves.length];
  }

  private emitHen() {
    const row = this.henRow();
    const key = row.join(',');
    if (key === this.lastHen) return;
    this.lastHen = key;
    this.emit('Hn', ...row);
  }

  private onHenIsland(p: Player): boolean {
    return p.online && !p.boat && p.flyUntil <= 0 && interiorAt(p.x, p.y) < 0 && territoryAt(p.x, p.y) === HEN.territory;
  }

  private nearKing(p: Player, extra: number = HEN.reach): boolean {
    return this.chapter >= HEN.chapter && this.onHenIsland(p) && Math.hypot(p.x - HEN.king.x, p.y - HEN.king.y) <= HEN.king.r + extra;
  }

  /** Передача запасов королю курочек: со ОБЩЕГО склада, количество не больше остатка потребности, всё в одном тике (нет отрицательных запасов, нет двойного списания). */
  private henGive(p: Player, res: unknown, n: unknown): UseResult {
    if (typeof res !== 'string' || !(HEN_RES as readonly string[]).includes(res) || typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > HEN_GIVE_MAX) return 'bad';
    if (this.chapter < HEN.chapter) return 'locked';
    if (!this.nearKing(p)) return 'far';
    const r = res as HenRes;
    const i = HEN_RES.indexOf(r);
    const left = this.henNeed(r) - this.hen.d[i];
    if (left <= 0) return 'none';
    const amt = Math.min(n, left);
    if (r === 'f') {
      if (this.foodTotal() < amt) return 'poor';
      // сначала самая скромная еда, лучшие блюда остаются на складе
      const val = (c: string) => NEEDS.foodGain[c] ?? FRUIT_HEAL[c] ?? 0;
      const codes = Object.keys(this.store).filter((c) => isFoodCode(c) && this.store[c] > 0).sort((a, b) => val(a) - val(b) || (a < b ? -1 : 1));
      let need = amt;
      for (const c of codes) {
        const take = Math.min(need, this.store[c]);
        this.setStore(c, this.store[c] - take);
        need -= take;
        if (need <= 0) break;
      }
    } else {
      if ((this.store[r] ?? 0) < amt) return 'poor';
      this.setStore(r, this.store[r] - amt);
    }
    this.hen.d[i] += amt;
    this.dirty = true;
    this.emit('Hg', this.slotIndex(p), i, amt);
    this.emitHen();
    return 'ok';
  }

  /** Цена ремонта одной постройки (в одиночной игре дешевле). */
  private henRepairCost(): [string, number][] {
    return Object.entries(HEN.repair.cost).map(([c, n]) => [c, scaled(n, this.solo)] as [string, number]);
  }

  private henCanPay(): boolean {
    return this.henRepairCost().every(([c, n]) => (this.store[c] ?? 0) >= n);
  }

  /** Начать ремонт: игрок рядом, постройка цела не была, материалов на складе хватает; работа длится `HEN.repair.ms` по времени сервера. */
  private henFix(p: Player, id: unknown): UseResult {
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= HEN.repairs.length) return 'bad';
    if (this.chapter < HEN.chapter) return 'locked';
    if (!this.onHenIsland(p)) return 'far';
    const o = HEN.repairs[id];
    if (this.hen.f & (1 << id)) return 'none';
    if (Math.hypot(p.x - o.x, p.y - o.y) > o.r + HEN.reach) return 'far';
    if (this.henJobs.some((j) => j.id === id)) return 'held';
    if (!this.henCanPay()) return 'poor';
    this.henJobs = this.henJobs.filter((j) => j.uid !== p.uid);
    this.henJobs.push({ id, uid: p.uid, until: this.time + HEN.repair.ms });
    p.pw = 0;
    this.emit('Hr', id, 0, this.slotIndex(p));
    return 'ok';
  }

  /** Запуск обороны: всё доставлено и починено, игрок у короля, оборона ещё не пройдена и не идёт. */
  private henStart(p: Player): UseResult {
    if (this.chapter < HEN.chapter) return 'locked';
    if (!this.nearKing(p)) return 'far';
    if (this.hen.k || this.henOn) return 'none';
    if (!this.henDelivered() || this.henFixed() < HEN.repairs.length) return 'locked';
    this.henOn = true;
    this.henLive = false;
    this.henAt = this.time + HEN.defense.prepMs;
    this.emitHen();
    return 'ok';
  }

  /** Действие у короля/построек курочек: `['give', ресурс, число]`, `['fix', постройка]`, `['start']`. */
  henAct(uid: string, op: unknown, a?: unknown, b?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0 || p.boat || p.cart) return 'bad';
    if (op === 'give') return this.henGive(p, a, b);
    if (op === 'fix') return this.henFix(p, a);
    if (op === 'start') return this.henStart(p);
    return 'bad';
  }

  // ---------------------------------------------------------------- глава 28: международная торговля (слитки)

  /** Загрузка лавки: мусор отбрасывается, счётчики зажаты в пределах запасов/лимитов, без соглашения лавка пуста. Период сверяется с часами при первом тике. */
  private restoreTrade(t: PersistedRoom['trade']) {
    if (!t || typeof t !== 'object' || !this.hen.p) return;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
    const b = Array.isArray(t.b) ? t.b : [];
    const s = Array.isArray(t.s) ? t.s : [];
    this.shop.p = num(t.p);
    this.shop.b = TRADE_GOODS.map((g, i) => Math.min(g.stock, num(b[i])));
    this.shop.s = TRADE_GOODS.map((g, i) => Math.min(g.intake, num(s[i])));
    this.shop.v = Math.min(num(t.v), 1_000_000_000);
  }

  /** Новый период - ассортимент обновлён: запасы и лимиты приёма восстановлены. Возвращает true, если период сменился. */
  private tradeSync(): boolean {
    const period = tradePeriodOf(this.clock());
    if (this.shop.p === period) return false;
    this.shop.p = period;
    this.shop.b.fill(0);
    this.shop.s.fill(0);
    this.dirty = true;
    return true;
  }

  /** Состояние лавки для клиента: [период, оборот, куплено по товарам..., продано по принимаемым товарам...]. Какие редкие товары в наличии - клиент считает из (seed, период). */
  tradeRow(): number[] {
    return [this.shop.p, this.shop.v, ...this.shop.b, ...TRADE_SELLABLE.map((i) => this.shop.s[i])];
  }

  private emitTrade() {
    const row = this.tradeRow();
    const key = row.join(',');
    if (key === this.lastTrade) return;
    this.lastTrade = key;
    this.emit('Ts', ...row);
  }

  private stepTrade() {
    if (!this.hen.p) return;
    if (this.tradeSync()) this.emitTrade();
  }

  private nearTrade(p: Player): boolean {
    const def = SITES[TOWNHALL_SITE];
    if (this.sites[TOWNHALL_SITE]?.built && Math.hypot(def.x - p.x, def.y - p.y) <= this.reach(TOWNHALL_SITE) + 20) return true;
    return this.nearKing(p);
  }

  /**
   * Сделка с курочками: `['buy'|'sell', товар, партий]`. Только после торгового соглашения (глава 28). Всё в одном тике: цена, запас, лимит, слитки,
   * вместимость склада перепроверяются здесь; при отказе ничего не меняется (слитки не теряются). Слитки не продаются, рубины не участвуют.
   */
  tradeAct(uid: string, op: unknown, id: unknown, qty: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0) return 'bad';
    if (this.chapter < HEN.chapter || !this.hen.p) return 'locked';
    if ((op !== 'buy' && op !== 'sell') || typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= TRADE_N) return 'bad';
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > TRADE_MAX_QTY) return 'bad';
    if (!this.nearTrade(p)) return 'far';
    this.tradeSync();
    const g = TRADE_GOODS[id];
    if (!this.codeUnlocked(g.code) || g.code === TRADE_CURRENCY || g.code === GOLD.code) return 'locked';
    const units = qty * g.lot;
    if (op === 'buy') {
      if (!tradeInStock(this.seed, this.shop.p, id) || this.shop.b[id] + qty > g.stock) return 'stock';
      const cost = qty * g.buy;
      if ((this.store[TRADE_CURRENCY] ?? 0) < cost) return 'poor';
      if (this.storeTotal() - cost + units > this.storeCap()) return 'cap';
      this.setStore(TRADE_CURRENCY, (this.store[TRADE_CURRENCY] ?? 0) - cost);
      this.setStore(g.code, (this.store[g.code] ?? 0) + units);
      this.shop.b[id] += qty;
      this.shop.v += cost;
    } else {
      if (g.sell < 1) return 'bad';
      if (this.shop.s[id] + qty > g.intake) return 'stock';
      if ((this.store[g.code] ?? 0) < units) return 'poor';
      const gain = qty * g.sell;
      if (this.storeTotal() - units + gain > this.storeCap()) return 'cap';
      this.setStore(g.code, (this.store[g.code] ?? 0) - units);
      this.setStore(TRADE_CURRENCY, (this.store[TRADE_CURRENCY] ?? 0) + gain);
      this.shop.s[id] += qty;
      this.shop.v += gain;
    }
    this.dirty = true;
    this.emit('Td', this.slotIndex(p), op === 'buy' ? 0 : 1, id, qty);
    this.emitTrade();
    return 'ok';
  }

  /** Королевство курочек за тик: встреча с королём, работы по ремонту, оборона, соглашение. */
  private stepHen(T: number) {
    if (this.chapter < HEN.chapter) return;
    if (!this.hasStory(DIALOG_HEN_MEET) && this.players.some((p) => p.deadUntil <= 0 && this.nearKing(p, 0))) this.fireStory(DIALOG_HEN_MEET);
    this.stepHenFix(T);
    this.stepHenDefense(T);
    if (!this.hen.p && this.hen.k && this.henDelivered() && this.henFixed() >= HEN.repairs.length) {
      this.hen.p = 1;
      this.dirty = true;
      this.fireStory(DIALOG_HEN_PACT);
      this.emitHen();
    }
  }

  private stepHenFix(T: number) {
    if (this.henJobs.length === 0) return;
    for (const j of [...this.henJobs]) {
      const p = this.players.find((q) => q.uid === j.uid);
      const o = HEN.repairs[j.id];
      const ok = !!p && p.online && p.deadUntil <= 0 && !p.boat && p.flyUntil <= 0 && Math.hypot(p.x - o.x, p.y - o.y) <= o.r + HEN.reach + 40 && !(this.hen.f & (1 << j.id));
      if (!ok) {
        this.henJobs = this.henJobs.filter((x) => x !== j);
        this.emit('Hr', j.id, 2, 0);
        continue;
      }
      if (p!.pw > 0) {
        // ушёл с места: работа сорвана
        this.henJobs = this.henJobs.filter((x) => x !== j);
        this.emit('Hr', j.id, 2, 0);
        continue;
      }
      if (T < j.until) continue;
      this.henJobs = this.henJobs.filter((x) => x !== j);
      if (!this.henCanPay()) {
        this.emit('Hr', j.id, 2, 0);
        continue;
      }
      for (const [c, n] of this.henRepairCost()) this.setStore(c, (this.store[c] ?? 0) - n);
      this.hen.f |= 1 << j.id;
      this.dirty = true;
      this.emit('Hr', j.id, 1, this.slotIndex(p!));
      this.emitHen();
    }
  }

  private stepHenDefense(T: number) {
    if (!this.henOn) return;
    const here = this.players.filter((p) => p.deadUntil <= 0 && this.onHenIsland(p));
    if (here.length === 0) {
      // все защитники погибли или покинули остров: волна сброшена, начать заново можно у короля
      this.clearHenWolves();
      this.henOn = false;
      this.henLive = false;
      this.emitHen();
      return;
    }
    const left = this.wolves.filter((w) => w.def).length;
    const waves = HEN.defense.waves;
    if (!this.henLive) {
      if (T < this.henAt) return;
      const idx = Math.min(this.hen.w, waves.length - 1);
      const n = this.solo ? Math.max(1, Math.ceil(waves[idx] * SOLO.wolfMaxMul)) : waves[idx];
      const kinds = HEN.defense.kinds[idx];
      for (let i = 0; i < n; i++) {
        const sp = HEN.spawns[(i + idx) % HEN.spawns.length];
        this.addWolf(sp.x + i * 22, sp.y - i * 16, T, false, kinds[i % kinds.length], { keep: true, def: true, force: true });
      }
      this.henLive = true;
      this.emitHen();
      return;
    }
    if (left > 0) {
      this.emitHen();
      return;
    }
    this.hen.w++;
    this.life.waves++;
    this.dirty = true;
    this.henLive = false;
    if (this.hen.w >= waves.length) {
      this.hen.k = 1;
      this.henOn = false;
    } else this.henAt = T + HEN.defense.gapMs;
    this.emitHen();
  }

  private clearHenWolves() {
    for (const w of this.wolves.filter((x) => x.def)) this.emit('k', w.id, 0);
    this.wolves = this.wolves.filter((w) => !w.def);
  }

  // ---------------------------------------------------------------- глава 29: древний остров

  private popBits(n: number): number {
    let c = 0;
    for (let v = n; v > 0; v >>= 1) c += v & 1;
    return c;
  }

  /** В состоянии есть хоть что-то, что стоит сохранить. */
  private ancientTouched(): boolean {
    const a = this.anc;
    return !!(a.t || a.r || a.g || a.gp || a.p || a.x || a.f || a.d.some((v, i) => v !== ANCIENT.discs.start[i]));
  }

  /**
   * Загрузка сохранённого состояния древнего острова: всё необязательно, мусор отбрасывается, маски обрезаются, вставленные шестерни - только найденные,
   * расшифровка - только при трёх табличках и решённых дисках, открытые ворота - только после расшифровки и при пройденных плитах.
   */
  private restoreAncient(a: PersistedRoom['anc']) {
    if (!a || typeof a !== 'object') return;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0);
    const mask = (v: unknown, m: number) => Math.max(0, num(v)) & m;
    const A = this.anc;
    A.t = mask(a.t, ANCIENT_TABLETS_MASK);
    A.r = mask(a.r, ANCIENT_RUBBLE_MASK);
    A.gp = mask(a.gp, ANCIENT_GEARS_MASK);
    A.g = mask(a.g, ANCIENT_GEARS_MASK) | A.gp;
    const d = Array.isArray(a.d) ? a.d : [];
    A.d = ANCIENT.discs.start.map((v, i) => {
      const n = typeof d[i] === 'number' && Number.isInteger(d[i]) ? d[i] : -1;
      return n >= 0 && n < ANCIENT.discs.symbols ? n : v;
    });
    A.p = Math.max(0, Math.min(ANCIENT.plates.order.length, num(a.p)));
    A.x = mask(a.x, ANCIENT_POINTS_MASK);
    let f = mask(a.f, 3);
    if (f & 1 && !(A.t === ANCIENT_TABLETS_MASK && discsSolved(A.d))) f = 0;
    if (f & 2 && (!(f & 1) || A.p < ANCIENT.plates.order.length)) f &= ~2;
    A.f = f;
  }

  /** Сколько загадок решено: механизм (все шестерни вставлены), диски, плиты. */
  riddlesSolved(): number {
    const A = this.anc;
    return (A.gp === ANCIENT_GEARS_MASK ? 1 : 0) + (discsSolved(A.d) ? 1 : 0) + (A.p >= ANCIENT.plates.order.length ? 1 : 0);
  }

  /** Строка состояния для клиента: [таблички, завал, найдено шестерён, вставлено, диск 0..3, плиты, точки, флаги, стражи (0 спят, 1 пробуждены), стражей осталось]. */
  ancRow(): number[] {
    const A = this.anc;
    return [A.t, A.r, A.g, A.gp, ...A.d, A.p, A.x, A.f, this.agActive ? 1 : 0, this.cave.filter((m) => m.slot === -1).length];
  }

  private emitAnc() {
    const row = this.ancRow();
    const key = row.join(',');
    if (key === this.lastAnc) return;
    this.lastAnc = key;
    this.emit('An', ...row);
  }

  private onAncient(p: Player): boolean {
    return p.online && !p.boat && p.flyUntil <= 0 && interiorAt(p.x, p.y) < 0 && territoryAt(p.x, p.y) === ANCIENT.territory;
  }

  private ancId(a: unknown, n: number): number {
    return typeof a === 'number' && Number.isInteger(a) && a >= 0 && a < n ? a : -1;
  }

  /** Таблички завала и механизма выдаются сами, как только условие выполнено (идемпотентно: бит ставится один раз, событие уходит один раз). */
  private ancientTablets() {
    const A = this.anc;
    const want = (A.r === ANCIENT_RUBBLE_MASK ? 1 : 0) | (A.gp === ANCIENT_GEARS_MASK ? 2 : 0);
    const add = want & ~A.t;
    if (!add) return;
    for (let i = 0; i < 2; i++) {
      if (!(add & (1 << i))) continue;
      A.t |= 1 << i;
      this.emit('Aa', 11, i, 0);
    }
    this.dirty = true;
  }

  /**
   * Действие на древнем острове: `['read', точка]`, `['clear', валун]`, `['gear', шестерня]`, `['place']`, `['turn', диск]`, `['decipher']`, `['open']`.
   * Всё проверяет сервер: глава, остров, дальность, состояние игрока (лодка, тележка и крылья запрещены), порядок решений.
   */
  ancientAct(uid: string, op: unknown, a?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0 || p.boat || p.cart) return 'bad';
    if (this.chapter < ANCIENT.chapter) return 'locked';
    if (!this.onAncient(p)) return 'far';
    const A = this.anc;
    const R = ANCIENT.reach;
    const slot = this.slotIndex(p);
    const near = (o: { x: number; y: number }, r: number) => Math.hypot(p.x - o.x, p.y - o.y) <= r + R;
    if (op === 'read') {
      const id = this.ancId(a, ANCIENT.points.length);
      if (id < 0) return 'bad';
      const o = ANCIENT.points[id];
      if (!near(o, o.r)) return 'far';
      this.emit('Aa', 12, id, slot);
      if (!(A.x & (1 << id))) {
        A.x |= 1 << id;
        this.dirty = true;
        this.emitAnc();
      }
      return 'ok';
    }
    if (op === 'clear') {
      const id = this.ancId(a, ANCIENT.rubble.length);
      if (id < 0) return 'bad';
      if (A.r & (1 << id)) return 'none';
      const o = ANCIENT.rubble[id];
      if (!near(o, o.r)) return 'far';
      if (this.tools[PICK] < ANCIENT.pickLevel) return 'tool';
      if (this.ancJobs.some((j) => j.id === id)) return 'held';
      this.ancJobs = this.ancJobs.filter((j) => j.uid !== p.uid);
      this.ancJobs.push({ id, uid: p.uid, until: this.time + ANCIENT.clearMs });
      p.pw = 0;
      this.emit('Aa', 0, id, slot);
      return 'ok';
    }
    if (op === 'gear') {
      const id = this.ancId(a, ANCIENT.gears.length);
      if (id < 0) return 'bad';
      if (A.g & (1 << id)) return 'none';
      const o = ANCIENT.gears[id];
      if (!near(o, o.r)) return 'far';
      A.g |= 1 << id;
      this.dirty = true;
      this.emit('Aa', 3, id, slot);
      this.emitAnc();
      return 'ok';
    }
    if (op === 'place') {
      if (!near(ANCIENT.machine, ANCIENT.machine.r)) return 'far';
      if (A.gp === ANCIENT_GEARS_MASK) return 'none';
      const add = A.g & ~A.gp;
      if (!add) return 'locked';
      A.gp |= add;
      this.dirty = true;
      this.emit('Aa', 4, this.popBits(add), slot);
      if (A.gp === ANCIENT_GEARS_MASK) {
        this.emit('Aa', 5, 0, slot);
        this.ancientTablets();
      }
      this.emitAnc();
      return 'ok';
    }
    if (op === 'turn') {
      const id = this.ancId(a, ANCIENT.discs.at.length);
      if (id < 0) return 'bad';
      if (discsSolved(A.d)) return 'none';
      if (!near(ANCIENT.discs.at[id], ANCIENT.discs.r)) return 'far';
      A.d[id] = (A.d[id] + 1) % ANCIENT.discs.symbols;
      this.dirty = true;
      this.emit('Aa', 6, id, A.d[id]);
      if (discsSolved(A.d)) this.emit('Aa', 7, 0, slot);
      this.emitAnc();
      return 'ok';
    }
    if (op === 'decipher') {
      if (!near(ANCIENT.altar, ANCIENT.altar.r)) return 'far';
      if (A.f & 1) return 'none';
      if (A.t !== ANCIENT_TABLETS_MASK || !discsSolved(A.d)) return 'locked';
      A.f |= 1;
      this.dirty = true;
      this.emit('Aa', 13, 0, slot);
      this.fireStory(DIALOG_ANCIENT_DECIPHER);
      this.emitAnc();
      return 'ok';
    }
    if (op === 'open') {
      if (!near(TEMPLE_ENTRANCE, TEMPLE_ENTRANCE.r)) return 'far';
      if (A.f & 2) return 'none';
      if (!(A.f & 1) || A.p < ANCIENT.plates.order.length) return 'locked';
      A.f |= 2;
      this.dirty = true;
      this.emit('Aa', 14, 0, slot);
      this.fireStory(DIALOG_ANCIENT_TEMPLE);
      this.emitAnc();
      return 'ok';
    }
    return 'bad';
  }

  /** Древний остров за тик: расчистка, плиты, стражи (только пока на острове есть живой игрок). */
  private stepAncient(dt: number, T: number) {
    if (this.chapter < ANCIENT.chapter) return;
    const here = this.players.filter((p) => p.deadUntil <= 0 && this.onAncient(p));
    this.stepAncientJobs(T);
    if (here.length === 0 && !this.agActive && this.plateOn.size === 0) return;
    this.stepPlates(here);
    this.stepAncientGuards(dt, T, here);
    this.emitAnc();
  }

  private stepAncientJobs(T: number) {
    if (this.ancJobs.length === 0) return;
    for (const j of [...this.ancJobs]) {
      const p = this.players.find((q) => q.uid === j.uid);
      const o = ANCIENT.rubble[j.id];
      const ok = !!p && this.onAncient(p) && p.deadUntil <= 0 && !p.cart && Math.hypot(p.x - o.x, p.y - o.y) <= o.r + ANCIENT.reach + 40 && !(this.anc.r & (1 << j.id)) && this.tools[PICK] >= ANCIENT.pickLevel;
      if (!ok || p!.pw > 0) {
        this.ancJobs = this.ancJobs.filter((x) => x !== j);
        this.emit('Aa', 2, j.id, 0);
        continue;
      }
      if (T < j.until) continue;
      this.ancJobs = this.ancJobs.filter((x) => x !== j);
      this.anc.r |= 1 << j.id;
      this.dirty = true;
      this.emit('Aa', 1, j.id, this.slotIndex(p!));
      this.ancientTablets();
      this.emitAnc();
    }
  }

  /** Нажимные плиты: срабатывает вход на плиту (не стояние). Верная по порядку - загорается и остаётся; неверная - сброс; уже горящая - ничего. */
  private stepPlates(here: Player[]) {
    for (const p of this.players) {
      const idx = here.includes(p) && !p.cart ? plateAt(p.x, p.y) : -1;
      const prev = this.plateOn.get(p.uid) ?? -1;
      if (idx === prev) continue;
      if (idx < 0) this.plateOn.delete(p.uid);
      else this.plateOn.set(p.uid, idx);
      if (idx >= 0) this.pressPlate(idx);
    }
  }

  private pressPlate(idx: number) {
    const A = this.anc;
    const order = ANCIENT.plates.order;
    if (A.p >= order.length) return;
    if (order[A.p] === idx) {
      A.p++;
      this.dirty = true;
      this.emit('Aa', 8, idx, A.p);
      if (A.p >= order.length) this.emit('Aa', 10, 0, 0);
      return;
    }
    if (order.indexOf(idx) < A.p) return;
    if (A.p > 0) this.dirty = true;
    A.p = 0;
    this.emit('Aa', 9, idx, 0);
  }

  /**
   * Каменные стражи площади: пробуждаются, когда игрок ближе `plaza.awake`; волна фиксирована (в одиночной игре меньше, здоровье ниже).
   * Все погибли - третья табличка (бесконечного возрождения нет). Остров опустел или все погибли - стражи исчезают, площадь спит, повтор возможен.
   */
  private stepAncientGuards(dt: number, T: number, here: Player[]) {
    const G = ANCIENT.guards;
    const A = this.anc;
    const guards = () => this.cave.filter((m) => m.slot === -1);
    if (A.t & 4) {
      if (this.agActive || guards().length) {
        this.cave = this.cave.filter((m) => m.slot !== -1);
        this.agActive = false;
      }
      return;
    }
    if (!this.agActive) {
      const P = ANCIENT.plaza;
      if (!here.some((p) => Math.hypot(p.x - P.x, p.y - P.y) <= P.awake)) return;
      const n = guardCount(this.solo);
      for (let i = 0; i < n; i++) {
        const kind = G.kinds[i];
        const { x, y } = guardSpot(i);
        this.spawnStoneGuard(kind, x, y, -1, T);
      }
      this.agActive = true;
      this.dirty = true;
      this.emit('Aa', 15, 0, 0);
      return;
    }
    if (here.length === 0) {
      this.cave = this.cave.filter((m) => m.slot !== -1);
      this.agActive = false;
      this.emit('Aa', 16, 0, 0);
      return;
    }
    const list = guards();
    if (list.length === 0) {
      A.t |= 4;
      this.agActive = false;
      this.dirty = true;
      this.emit('Aa', 17, 0, 0);
      this.emit('Aa', 11, 2, 0);
      return;
    }
    this.stepStoneGuards(list, here, dt, T);
  }

  private spawnStoneGuard(kind: number, x: number, y: number, slot: number, T: number) {
    const G = ANCIENT.guards;
    const D = kind === 2 ? G.golem : G.sentinel;
    const hp = Math.max(1, Math.ceil(D.hp * (this.solo ? G.hpSolo : 1)));
    this.cave.push({ id: this.nextGuardMobId++, slot, kind, x, y, hx: x, hy: y, hp, maxHp: hp, atkAt: T + 1200, face: 0, mode: 0, until: 0, tx: x, ty: y });
    this.dirty = true;
  }

  private stepStoneGuards(list: CaveMob[], here: Player[], dt: number, T: number) {
    const G = ANCIENT.guards;
    for (const m of list) {
      const D = m.kind === 2 ? G.golem : G.sentinel;
      const step = (D.speed * dt) / 1000;
      let tgt: Player | null = null;
      let td: number = D.aggro;
      for (const p of here) {
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < td && Math.hypot(p.x - m.hx, p.y - m.hy) <= D.leash) {
          td = d;
          tgt = p;
        }
      }
      const go = (x: number, y: number, st: number) => {
        const d = Math.hypot(x - m.x, y - m.y) || 1;
        [m.x, m.y] = moveWithin(this.walk, m.x, m.y, m.x + ((x - m.x) / d) * Math.min(st, d), m.y + ((y - m.y) / d) * Math.min(st, d));
        m.face = Math.atan2(y - m.y, x - m.x);
      };
      if (!tgt) {
        m.mode = 0;
        if (Math.hypot(m.hx - m.x, m.hy - m.y) > 6) go(m.hx, m.hy, step * 0.7);
        continue;
      }
      const reach = D.hitRange + KINGDOM.player.radius * 0.5;
      if (m.kind === 3) {
        if (td > reach * 0.8) go(tgt.x, tgt.y, step);
        else m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
        if (td <= reach && T >= m.atkAt) {
          m.atkAt = T + D.hitMs;
          this.emit('Cv', m.id);
          this.hurtPlayer(tgt, D.dmg, T, m.x, m.y);
        }
        continue;
      }
      // голем: подходит, замахивается (видно по предупреждению), бьёт, если цель всё ещё рядом
      if (m.mode === 1) {
        m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
        if (T >= m.until) {
          m.mode = 0;
          m.atkAt = T + G.golem.hitMs;
          if (td <= reach + 24) {
            this.emit('Cv', m.id);
            this.hurtPlayer(tgt, D.dmg, T, m.x, m.y);
          }
        }
        continue;
      }
      if (td > reach * 0.8) go(tgt.x, tgt.y, step);
      else m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
      if (td <= reach + 10 && T >= m.atkAt) {
        m.mode = 1;
        m.until = T + G.golem.windupMs;
        this.emit('Cw', m.id);
      }
    }
  }

  /** Ціна з урахуванням режиму (у соло дешевше). */
  private priced(list: [ResType, number][]): [ResType, number][] {
    return this.solo ? list.map(([t, n]) => [t, scaled(n, true)] as [ResType, number]) : list;
  }

  /** Що ще потрібно майданчику для побудови; null - нічого не приймає (збудовано або ще не відкрито). Покращення - зі складу (`use`), не авто-здачею. */
  private needOf(id: number): [ResType, number][] | null {
    const def = SITES[id];
    const st = this.sites[id];
    if (STORE_BUILT.includes(def.type)) return null;
    if (!st.built && def.chapter <= this.chapter) return this.priced(costOf(def));
    return null;
  }

  /**
   * Здача на найближчий майданчик, що будується, у радіусі: по одній одиниці, потрібного типу (зверху стека). Збудовані будівлі
   * нічого не приймають (покращення - зі складу), у склад нічого не вивантажується автоматично. Інакше - забираємо виробіток з будівлі.
   */
  private autoDeliver(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.deliverAt) return;
    if (p.carry.length > 0) {
      {
        for (let id = 0; id < SITES.length; id++) {
          const st = this.sites[id];
          if (st.built) continue;
          const need = this.needOf(id);
          if (!need || Math.hypot(SITES[id].x - p.x, SITES[id].y - p.y) > this.reach(id)) continue;
          for (let k = p.carry.length - 1; k >= 0; k--) {
            const type = CODE_TO_RES[p.carry[k]];
            const want = need.find(([t]) => t === type)?.[1] ?? 0;
            if ((st.have[type] ?? 0) >= want) continue;
            p.carry.splice(k, 1);
            st.have[type] = (st.have[type] ?? 0) + 1;
            p.deliverAt = T + C.deliverMs;
            this.dirty = true;
            this.posDirty = true;
            this.emit('d', this.slotIndex(p), id, RES_CODE[type]);
            if (need.every(([t, n]) => (st.have[t] ?? 0) >= n)) {
              this.finishBuild(id);
            }
            return;
          }
        }
      }
    }
    // забрати виробіток
    if (p.carry.length >= this.capacity()) return;
    for (let id = 0; id < SITES.length; id++) {
      const st = this.sites[id];
      const prod = PRODUCTION[SITES[id].type];
      if (!prod || !st.built || st.stock <= 0 || SITES[id].type === 'storage') continue;
      if (Math.hypot(SITES[id].x - p.x, SITES[id].y - p.y) > this.reach(id)) continue;
      st.stock--;
      const code = prodCode(SITES[id].type, prod.res, this.prodN++, this.chapter);
      p.carry.push(code);
      if (code.length === 1 && 'wsfi'.includes(code)) this.bump(code as 'w' | 's' | 'f' | 'i');
      p.deliverAt = T + C.deliverMs;
      this.dirty = true;
      this.posDirty = true;
      this.emit('T', this.slotIndex(p), id, code);
      this.emit('P', id, st.stock);
      return;
    }
  }

  /** Выработка склада уходит прямо в общий запас, пока в нём есть место; остаток ждёт места. */
  private flushStorageStock(id: number) {
    const st = this.sites[id];
    while (st.stock > 0 && this.storeTotal() < this.storeCap()) {
      const code = prodCode('storage', 'food', this.prodN++, this.chapter);
      st.stock--;
      this.setStore(code, (this.store[code] ?? 0) + 1);
      this.dirty = true;
      this.emit('P', id, st.stock);
    }
  }

  private produce(T: number) {
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      const prod = PRODUCTION[def.type];
      const st = this.sites[id];
      if (!prod || !st.built) continue;
      // сбор плодов и грибов склад принимает сам: жители складывают в общий запас, игроку ничего не «выплёвывается»
      if (def.type === 'storage') this.flushStorageStock(id);
      if (WORK_ONLY.includes(def.type) && (this.crew[def.type] ?? 0) <= 0) {
        this.prodAt[id] = 0;
        continue;
      }
      // выработка не зависит от уровней огорода сверх прежнего максимума: новые уровни добавляют только грядки
      const lvl = def.type === 'garden' ? Math.min(MAX_LEVEL, st.level) : st.level;
      const cap = STOCK_CAP + 2 * (lvl - 1);
      if (st.stock >= cap) {
        this.prodAt[id] = 0;
        continue;
      }
      const every = prod.everyMs / (1 + 0.15 * (this.crew[def.type] ?? this.villagers())) / (1 + 0.25 * (lvl - 1));
      if (this.prodAt[id] === 0) {
        this.prodAt[id] = T + every;
        continue;
      }
      if (T >= this.prodAt[id]) {
        st.stock++;
        if (def.type === 'storage') this.flushStorageStock(id);
        this.prodAt[id] = T + every;
        this.dirty = true;
        this.emit('P', id, st.stock);
      }
    }
  }

  private stepTowers(T: number) {
    if (this.wolves.length === 0) return;
    for (let id = 0; id < SITES.length; id++) {
      const st = this.sites[id];
      if (SITES[id].type !== 'tower' || !st.built || this.structDown[id] || T < this.towerAt[id]) continue;
      let best: Wolf | null = null;
      let bestD: number = towerRange(st.level);
      for (const w of this.wolves) {
        const d = Math.hypot(w.x - SITES[id].x, w.y - SITES[id].y);
        if (d < bestD) {
          bestD = d;
          best = w;
        }
      }
      if (!best) continue;
      this.towerAt[id] = T + TOWER.everyMs;
      best.hp -= st.level;
      this.emit('t', id, best.id, Math.max(0, best.hp));
      if (best.hp <= 0) this.killWolf(best, 'tower');
    }
  }

  private killWolf(w: Wolf, by: 'player' | 'tower' | 'guard' = 'player') {
    if (!this.wolves.includes(w)) return;
    this.wolves = this.wolves.filter((x) => x !== w);
    // убийство засчитывается независимо от того, кто победил (игрок, башня или стражник): оборона не должна мешать цели главы
    void by;
    this.stats.kills++;
    this.life.kills++;
    const carried = w.carry ? this.resById(w.carry) : undefined;
    if (w.kind === 'kidnapper') {
      this.stats.kk++;
      if (!carried && !w.protectionCredited) this.creditProtection();
    }
    if (w.kind === 'alpha') {
      this.stats.alpha = 1;
      this.finishRaid(this.time);
      this.clearTrap(false);
    }
    if (w.boss) this.stats.boss = 1;
    this.statsDirty = true;
    this.dirty = true;
    // унесённый житель освобождается; проклятый волк - это житель: победа возвращает его домой
    if (carried) this.free(carried, 0);
    const cursed = w.kind === 'cursed' && w.resId ? this.resById(w.resId) : undefined;
    if (cursed) this.free(cursed, 2);
    if (w.windup) this.emit('j', w.id, 2);
    this.emit('k', w.id, 1);
    // проклятый волк - это заколдованный житель, с него шерсть не падает
    if (w.kind !== 'cursed') this.dropWool(w);
  }

  /** Ближайшее к (x, y) проходимое место, где предмет виден и не лежит на грядке или постройке. */
  private lootSpot(x: number, y: number): [number, number] {
    const ok = (a: number, b: number) => insideRects(a, b, this.walk) && (interiorAt(a, b) >= 0 || lootSpotOk(a, b));
    if (ok(x, y)) return [x, y];
    for (let r = 20; r <= 200; r += 20) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const at: [number, number] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
        if (ok(...at)) return at;
      }
    }
    return [x, y];
  }

  private dropLoot(code: string, atX: number, atY: number) {
    const [x, y] = this.lootSpot(atX, atY);
    if (this.loot.length >= WOLF_WOOL.max) this.emit('Wt', this.loot.shift()!.id, -1);
    const d = { id: this.nextLootId++, x: Math.round(x), y: Math.round(y), born: this.time, code };
    this.loot.push(d);
    this.emit('Wd', d.id, d.x, d.y, code);
  }

  private dropWool(w: Wolf) {
    const n = w.boss || w.kind === 'alpha' ? WOLF_WOOL.perBoss : WOLF_WOOL.perWolf;
    for (let i = 0; i < n; i++) {
      const [x, y] = moveWithin(this.walk, w.x, w.y, w.x + (i - (n - 1) / 2) * 22, w.y + 6);
      this.dropLoot(WOLF_WOOL.code, x, y);
    }
  }

  private stepLoot(T: number) {
    if (!this.loot.length) return;
    this.loot = this.loot.filter((d) => {
      if (T - d.born >= WOLF_WOOL.dropMs) {
        // без события предмет оставался бы на земле у клиентов, хотя подобрать его уже нельзя
        this.emit('Wt', d.id, -1);
        return false;
      }
      const p = this.players.find((q) => q.online && !q.deadUntil && !this.airborne(q) && !q.boat && q.carry.length < this.capacity() && Math.hypot(q.x - d.x, q.y - d.y) <= WOLF_WOOL.pickRadius);
      if (!p) return true;
      p.carry.push(d.code);
      this.dirty = true;
      this.posDirty = true;
      this.emit('Wt', d.id, this.slotIndex(p));
      return false;
    });
  }

  /** Часть груза высыпается кольцом вокруг овечки: дальше радиуса подбора, за ней надо пройти. */
  private spill(p: Player, share: number) {
    const n = Math.min(WOLF_WOOL.max, Math.ceil(p.carry.length * share));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const far = WOLF_WOOL.pickRadius + 18 + (i % 3) * 14;
      const [x, y] = moveWithin(this.walk, p.x, p.y, p.x + Math.cos(a) * far, p.y + Math.sin(a) * far);
      this.dropLoot(p.carry.pop()!, x, y);
    }
  }

  /** Щит блокирует удар, пришедший из сектора перед волком. */
  private shieldBlocks(w: Wolf, fx: number, fy: number): boolean {
    if (w.kind !== 'shield') return false;
    let da = Math.abs(Math.atan2(fy - w.y, fx - w.x) - w.face);
    if (da > Math.PI) da = Math.PI * 2 - da;
    return da < TRAP.shieldArc / 2;
  }

  private wolfR(w: Wolf): number {
    return w.boss || w.kind === 'alpha' ? 14 : 0;
  }

  private autoAttack(p: Player, T: number) {
    const C = KINGDOM.player;
    if (p.chest || !p.armed || p.guard || p.weapon !== 0 || T < p.attackAt || this.wolves.length === 0) return;
    let best: Wolf | null = null;
    let bestD: number = C.attackRange;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - this.wolfR(w);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (!best) return;
    p.attackAt = T + C.attackMs;
    this.emit('z', this.slotIndex(p), Math.round(Math.atan2(best.y - p.y, best.x - p.x) * 100) / 100);
    const dmg = this.damage();
    if (this.shieldBlocks(best, p.x, p.y)) {
      this.emit('Bl', best.id);
      return;
    }
    best.hp -= dmg;
    this.interruptWindup(best, T);
    this.emit('a', this.slotIndex(p), best.id, Math.max(0, best.hp), dmg);
    if (best.hp <= 0) this.killWolf(best);
  }

  /** Достать/убрать меч. `armed` не задан - переключить. */
  setArmed(uid: string, armed?: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return;
    const v = typeof armed === 'boolean' ? armed : !p.armed;
    if (v === p.armed) return;
    p.armed = v;
    this.emit('q', this.slotIndex(p), v ? 1 : 0);
  }

  /** Змах мечем (кнопка): сектор перед овечкою, автонаведення на найближчого вовка в радіусі; влучає в усіх у секторі. */
  swing(uid: string): UseResult {
    const actor = this.players[this.slotOf(uid)];
    if (actor) this.stopAct(actor);
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.armed || !p.online || p.deadUntil > 0 || p.flyUntil > 0 || this.time < p.stunUntil || this.time < p.attackAt) return 'bad';
    if (p.chest) return 'carry';
    if (p.guard) return 'guard';
    // Страж не в числе обычных противников: удар засчитывает модуль клятвы
    if (interiorAt(p.x, p.y) === OATH_ZONE) {
      const bow = p.weapon === 1 && p.arrows > 0;
      const res = this.oath.hit(p.x, p.y, bow, (id) => this.zoneSeen(OATH_ZONE, id), this.time);
      if (res.r !== 'far') {
        p.attackAt = this.time + KINGDOM.player.swingMs;
        if (bow) p.arrows--;
        this.emit('z', this.slotIndex(p), Math.round(p.ang * 100) / 100);
        this.oathOut(res.events);
        // камень ещё не снят: удар звенит о панцирь
        if (res.r === 'locked') this.emit('xe', 'clank', this.slotIndex(p));
        return res.r;
      }
    }
    // Левиафан - так же, в своём модуле
    if (interiorAt(p.x, p.y) === DEEP_ZONE) {
      const bow = p.weapon === 1 && p.arrows > 0;
      const res = this.deep.hit(p.x, p.y, bow, (id) => this.zoneSeen(DEEP_ZONE, id), this.time);
      if (res.r !== 'far') {
        p.attackAt = this.time + KINGDOM.player.swingMs;
        if (bow) p.arrows--;
        this.emit('z', this.slotIndex(p), Math.round(p.ang * 100) / 100);
        this.deepOut(res.events);
        if (res.r === 'locked') this.emit('xd', 'clank', this.slotIndex(p));
        return res.r;
      }
    }
    // рукопашная с пиратами: враги живут в координатах палубы
    const f = this.pirates;
    if (f?.mode) {
      const slot = this.slotOf(uid);
      const deck = f.mode === 1 ? f.boarders.get(slot) : !p.boat ? this.deckPos(p) : null;
      if (deck && !f.tied.has(slot)) {
        const [v, u] = Array.isArray(deck) ? deck : [deck.v, deck.u];
        p.attackAt = this.time + KINGDOM.player.swingMs;
        this.emit('z', slot, Math.round(p.ang * 100) / 100);
        this.piratesOut(f.melee(v, u, this.damage()));
        if (f.won()) this.endPirates(PO.captured);
        return 'ok';
      }
    }
    if (p.weapon === 1) return this.shoot(p);
    const C = KINGDOM.player;
    p.attackAt = this.time + C.swingMs;
    let ang = p.ang;
    let nearest: Wolf | null = null;
    let nd: number = C.swingRange;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - this.wolfR(w);
      if (d < nd) {
        nd = d;
        nearest = w;
      }
    }
    if (nearest) ang = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    else {
      let fd: number = C.swingRange;
      for (const f of this.foxes) {
        const d = Math.hypot(f.x - p.x, f.y - p.y) - 16;
        if (d < fd) {
          fd = d;
          ang = Math.atan2(f.y - p.y, f.x - p.x);
        }
      }
      for (const m of this.cave) {
        const d = Math.hypot(m.x - p.x, m.y - p.y) - this.caveR(m);
        if (d < fd) {
          fd = d;
          ang = Math.atan2(m.y - p.y, m.x - p.x);
        }
      }
      const bs = this.beast;
      if (bs && Math.hypot(bs.x - p.x, bs.y - p.y) - this.beastRadius(bs) < fd) ang = Math.atan2(bs.y - p.y, bs.x - p.x);
    }
    this.emit('z', this.slotIndex(p), Math.round(ang * 100) / 100);
    const dmg = this.damage();
    for (const w of [...this.wolves]) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - this.wolfR(w);
      if (d > C.swingRange) continue;
      let da = Math.abs(Math.atan2(w.y - p.y, w.x - p.x) - ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > C.swingArc / 2 && d > 30) continue;
      if (this.shieldBlocks(w, p.x, p.y)) {
        this.emit('Bl', w.id);
        continue;
      }
      w.hp -= dmg;
      this.interruptWindup(w, this.time);
      this.emit('a', this.slotIndex(p), w.id, Math.max(0, w.hp), dmg);
      if (w.hp <= 0) this.killWolf(w);
    }
    for (const f of [...this.foxes]) {
      const d = Math.hypot(f.x - p.x, f.y - p.y) - 16;
      if (d > C.swingRange) continue;
      let da = Math.abs(Math.atan2(f.y - p.y, f.x - p.x) - ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > C.swingArc / 2 && d > 30) continue;
      const hit = this.foxHit(f, dmg, p.x, p.y);
      f.hp -= hit.dmg;
      f.target = this.slotIndex(p);
      this.emit('Fa', this.slotIndex(p), f.id, Math.max(0, Math.ceil(f.hp)), hit.dmg, hit.blocked ? 1 : 0);
      if (f.hp <= 0) this.killFox(f);
    }
    for (const m of [...this.cave]) {
      const d = Math.hypot(m.x - p.x, m.y - p.y) - this.caveR(m);
      if (d > C.swingRange) continue;
      let da = Math.abs(Math.atan2(m.y - p.y, m.x - p.x) - ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > C.swingArc / 2 && d > 30) continue;
      this.hitCave(m, dmg, this.slotIndex(p), this.time);
    }
    const low = this.eagle;
    if (low && low.st === EAGLE_DIVE && Math.hypot(low.x - p.x, low.y - p.y) - EAGLE.radius <= C.swingRange) this.hitEagle(this.slotIndex(p), this.time);
    const bs = this.beast;
    if (bs && bs.hp > 0) {
      const d = Math.hypot(bs.x - p.x, bs.y - p.y) - this.beastRadius(bs);
      let da = Math.abs(Math.atan2(bs.y - p.y, bs.x - p.x) - ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (d <= C.swingRange && (da <= C.swingArc / 2 || d <= 30)) this.hitBeast(bs, dmg, this.slotIndex(p));
    }
    return 'ok';
  }

  // ---------------------------------------------------------------- лук, стрелы, щит

  /** Выбор оружия: 0 меч, 1 лук (нужен лук в снаряжении). */
  setWeapon(uid: string, w: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || (w !== 0 && w !== 1)) return 'bad';
    if (w === 1 && !(p.gear & GEAR_BOW)) return 'locked';
    if (p.weapon === w) return 'ok';
    p.weapon = w;
    p.armed = true;
    this.dirty = true;
    this.posDirty = true;
    this.emit('Wp', this.slotIndex(p), w);
    return 'ok';
  }

  setTorch(uid: string, on: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p?.online || !(p.gear & GEAR_TORCH) || p.torch === on) return;
    p.torch = on;
    this.dirty = this.posDirty = true;
    this.emit('Qt', this.slotIndex(p), on ? 1 : 0);
  }

  private torchStance(p: Player): number {
    if (!(p.gear & GEAR_TORCH)) return 0;
    const visible = p.torch && p.online && !p.deadUntil && !p.boat && !p.cart && !p.chest &&
      !p.fish && !p.guard && !(p.armed && p.weapon === 1);
    return 512 | (p.torch ? 1024 : 0) | (visible ? 2048 : 0);
  }

  /** Активная защита щитом: поднять / опустить. */
  setGuard(uid: string, on: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || typeof on !== 'boolean') return 'bad';
    if (!on) {
      if (p.guard) {
        p.guard = false;
        this.posDirty = true;
        this.emit('Gd', this.slotIndex(p), 0);
      }
      return 'ok';
    }
    if (!(p.gear & GEAR_SHIELD)) return 'locked';
    if (p.chest) return 'carry';
    if (p.deadUntil > 0 || p.boat || p.cart) return 'bad';
    if (!p.guard) {
      p.guard = true;
      this.posDirty = true;
      this.emit('Gd', this.slotIndex(p), 1);
    }
    return 'ok';
  }

  /** Выстрел: цель выбирает сервер (ближайший враг в конусе перед игроком), иначе стрела летит по взгляду. */
  private shoot(p: Player): UseResult {
    const T = this.time;
    if (!(p.gear & GEAR_BOW) || p.boat || p.cart) return 'bad';
    if (p.arrows <= 0) return 'noammo';
    let ang = p.ang;
    let bd: number = BOW.range;
    const consider = (x: number, y: number, r: number) => {
      const d = Math.hypot(x - p.x, y - p.y) - r;
      if (d >= bd) return;
      let da = Math.abs(Math.atan2(y - p.y, x - p.x) - p.ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > BOW.aimArc / 2) return;
      bd = d;
      ang = Math.atan2(y - p.y, x - p.x);
    };
    for (const w of this.wolves) consider(w.x, w.y, this.wolfR(w));
    for (const f of this.foxes) consider(f.x, f.y, 0);
    for (const m of this.cave) consider(m.x, m.y, this.caveR(m));
    const eagle = this.eagle;
    if (eagle && eagle.st !== EAGLE_DOWN) consider(eagle.x, eagle.y, EAGLE.radius);
    if (bd === BOW.range)
      for (const b of this.birds.list) {
        const now = birdAt(b, T);
        const lead = (Math.hypot(now.x - p.x, now.y - p.y) / BOW.speed) * 1000;
        const then = birdAt(b, T + lead);
        consider(then.x, then.y, BIRDS.radius);
      }
    p.arrows--;
    p.attackAt = T + BOW.shootMs;
    const a: Arrow = { id: this.nextArrowId++, x: p.x + Math.cos(ang) * 20, y: p.y + Math.sin(ang) * 20, ang, owner: this.slotIndex(p), left: BOW.range };
    this.arrows.push(a);
    this.dirty = true;
    this.posDirty = true;
    this.emit('Sa', a.owner, a.id, Math.round(a.x), Math.round(a.y), Math.round(ang * 1000) / 1000, p.arrows);
    return 'ok';
  }

  /** Препятствия, блокирующие стрелу: построенные здания (кроме низких), скалы, руда, стволы деревьев. */
  private arrowObstacles(x0: number, y0: number, x1: number, y1: number): { x: number; y: number; r: number }[] {
    const out: { x: number; y: number; r: number }[] = [];
    const lo = (a: number, b: number, m: number) => Math.min(a, b) - m;
    const hi = (a: number, b: number, m: number) => Math.max(a, b) + m;
    for (let i = 0; i < SITES.length; i++) {
      const d = SITES[i];
      if (!this.sites[i].built || d.type === 'dock' || d.type === 'garden' || d.type === 'well') continue;
      const r = SOLID_RADIUS[d.type] - 6;
      if (d.x < lo(x0, x1, r) || d.x > hi(x0, x1, r) || d.y < lo(y0, y1, r) || d.y > hi(y0, y1, r)) continue;
      out.push({ x: d.x, y: d.y, r });
    }
    for (const i of this.activeNodes) {
      if (this.res[i] <= 0) continue;
      const n = this.map.nodes[i];
      const r = n.kind === 'tree' ? 8 : n.kind === 'rock' || n.kind === 'ore' ? 15 : 0;
      if (!r || n.x < lo(x0, x1, r) || n.x > hi(x0, x1, r) || n.y < lo(y0, y1, r) || n.y > hi(y0, y1, r)) continue;
      out.push({ x: n.x, y: n.y, r });
    }
    return out;
  }

  /** Где стрела ещё летит: открытые территории с краем (забор) и причал. */
  private arrowArea(x: number, y: number): boolean {
    const B = KINGDOM.player.border;
    return this.walk.some((r) => x >= r.x0 - B && x <= r.x1 + B && y >= r.y0 - B && y <= r.y1 + B);
  }

  /** Первое пересечение отрезка с кругом (0..1); null - нет или отрезок начинается внутри круга. */
  private segCircle(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): number | null {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const fx = x0 - cx;
    const fy = y0 - cy;
    const c = fx * fx + fy * fy - r * r;
    if (c <= 0) return null;
    const a = dx * dx + dy * dy;
    if (a === 0) return null;
    const b = 2 * (fx * dx + fy * dy);
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    return t >= 0 && t <= 1 ? t : null;
  }

  /** Полёт стрел: за тик - отрезок; ближайшее из препятствия / врага решает исход. Урон и попадания считает только сервер. */
  private stepArrows(dt: number, T: number) {
    if (this.arrows.length === 0) return;
    const keep: Arrow[] = [];
    for (const a of this.arrows) {
      const step = Math.min(a.left, (BOW.speed * dt) / 1000);
      const x1 = a.x + Math.cos(a.ang) * step;
      const y1 = a.y + Math.sin(a.ang) * step;
      let tBest = 2;
      let hit: { kind: 'wall' } | { kind: 'wolf'; w: Wolf } | { kind: 'fox'; f: Fox } | { kind: 'beast'; b: Beast } | { kind: 'cave'; m: CaveMob } | { kind: 'bird'; b: Bird } | { kind: 'eagle' } | { kind: 'edge' } | null = null;
      for (const o of this.arrowObstacles(a.x, a.y, x1, y1)) {
        const t = this.segCircle(a.x, a.y, x1, y1, o.x, o.y, o.r);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'wall' };
        }
      }
      for (const w of this.wolves) {
        const t = this.segCircle(a.x, a.y, x1, y1, w.x, w.y, KINGDOM.wolf.radius + this.wolfR(w) + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'wolf', w };
        }
      }
      const bs = this.beast;
      if (bs && bs.hp > 0) {
        const t = this.segCircle(a.x, a.y, x1, y1, bs.x, bs.y, this.beastRadius(bs) + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'beast', b: bs };
        }
      }
      for (const m of this.cave) {
        const t = this.segCircle(a.x, a.y, x1, y1, m.x, m.y, this.caveR(m) + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'cave', m };
        }
      }
      for (const f of this.foxes) {
        const t = this.segCircle(a.x, a.y, x1, y1, f.x, f.y, 16 + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'fox', f };
        }
      }
      for (const b of this.birds.list) {
        const at = birdAt(b, T);
        const t = this.segCircle(a.x, a.y, x1, y1, at.x, at.y, BIRDS.radius + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'bird', b };
        }
      }
      const eagle = this.eagle;
      if (eagle && eagle.st !== EAGLE_DOWN) {
        const t = this.segCircle(a.x, a.y, x1, y1, eagle.x, eagle.y, EAGLE.radius + BOW.hitPad);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = { kind: 'eagle' };
        }
      }
      if (!hit && !this.arrowArea(x1, y1)) {
        tBest = 1;
        hit = { kind: 'edge' };
      }
      const ex = a.x + (x1 - a.x) * Math.min(1, tBest);
      const ey = a.y + (y1 - a.y) * Math.min(1, tBest);
      if (!hit) {
        a.x = x1;
        a.y = y1;
        a.left -= step;
        if (a.left <= 0.5) this.emit('Ae', a.id, Math.round(a.x), Math.round(a.y), 0);
        else keep.push(a);
        continue;
      }
      let kind = 2;
      if (hit.kind === 'wolf') {
        const w = hit.w;
        if (this.shieldBlocks(w, a.x, a.y)) {
          this.emit('Bl', w.id);
        } else {
          kind = 1;
          w.hp -= BOW.damage;
          this.interruptWindup(w, T);
          this.emit('a', a.owner, w.id, Math.max(0, w.hp), BOW.damage);
          if (w.hp <= 0) this.killWolf(w);
        }
      } else if (hit.kind === 'fox') {
        const f = hit.f;
        kind = 1;
        const h = this.foxHit(f, BOW.damage, a.x, a.y);
        f.hp -= h.dmg;
        f.target = a.owner;
        this.emit('Fa', a.owner, f.id, Math.max(0, Math.ceil(f.hp)), h.dmg, h.blocked ? 1 : 0);
        if (f.hp <= 0) this.killFox(f);
      } else if (hit.kind === 'beast') {
        kind = 1;
        this.hitBeast(hit.b, BOW.damage, a.owner);
      } else if (hit.kind === 'cave') {
        kind = 1;
        this.hitCave(hit.m, BOW.damage, a.owner, T);
      } else if (hit.kind === 'bird') {
        kind = 1;
        this.hitBird(hit.b, a.owner, T);
      } else if (hit.kind === 'eagle') {
        kind = 1;
        this.hitEagle(a.owner, T);
      }
      this.emit('Ae', a.id, Math.round(ex), Math.round(ey), kind);
    }
    this.arrows = keep;
  }

  /** Сбитая птица роняет перья: они падают там же и ждут на земле. */
  private hitBird(b: Bird, owner: number, T: number) {
    const at = birdAt(b, T);
    const x = Math.round(at.x);
    const y = Math.round(at.y);
    this.birds.remove(b.id);
    this.birds.drops.push({ id: b.id, x, y, born: T });
    this.emit('Px', owner, b.id, x, y);
  }

  /** Смена состояния орла: клиенту хватает точки и скорости. `lamb` - кого несёт. */
  private eagleState(e: Eagle, st: number, ms: number, vx = 0, vy = 0) {
    e.st = st;
    e.until = this.time + ms;
    e.vx = vx;
    e.vy = vy;
    this.emit('Eg', e.id, st, Math.round(e.x), Math.round(e.y), Math.round(vx), Math.round(vy), st === EAGLE_CARRY ? e.target : 0);
  }

  /** Направление к горе от точки: оттуда орёл прилетает и туда уносит. */
  private toMountain(x: number, y: number) {
    const dx = MINE_ENTRANCE.x - x;
    const dy = MINE_ENTRANCE.y - y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  /** Где сейчас цель орла; null - ушла из-под удара (или уже не годится). */
  private eagleTarget(e: Eagle, T: number): { x: number; y: number } | null {
    if (e.target < 0) {
      const p = this.players[-1 - e.target];
      return p && this.catchable(p) ? p : null;
    }
    this.refreshShown(T);
    const i = this.shown.findIndex((r) => r.id === e.target);
    return i >= 0 && !this.shownIn[i] && this.shown[i].st === RES_OK ? { x: this.shownX[i], y: this.shownY[i] } : null;
  }

  private airborne(p: Player): boolean {
    return !!p.held || !!p.fallAt;
  }

  /** Возле построенного замка орёл не нападает ни на кого. */
  private castleGuards(x: number, y: number): boolean {
    return this.built(CASTLE_SITE) && Math.hypot(x - SITES[CASTLE_SITE].x, y - SITES[CASTLE_SITE].y) <= EAGLE.castleSafe;
  }

  /** Может ли орёл пикировать на овечку игрока: под открытым небом и на своих ногах. */
  private catchable(p: Player): boolean {
    return p.online && !p.deadUntil && !this.airborne(p) && !p.boat && !p.deck && p.flyUntil <= 0 && !this.riding(p) && !inValley(p.x, p.y) && !this.winter.holds(this.slotIndex(p)) && interiorAt(p.x, p.y) < 0 && !this.castleGuards(p.x, p.y);
  }

  /** Новый вылет: малыш на улице или овечка игрока, примерно поровну; если одной из целей нет - берём другую. */
  private launchEagle(T: number) {
    let target = 0;
    if (this.canGrab(T)) {
      this.refreshShown(T);
      const kids = this.shown.filter((r, i) => r.kid && !this.shownIn[i] && this.grabbable(r, T, this.shown) && !this.castleGuards(this.shownX[i], this.shownY[i]));
      if (kids.length) target = kids[Math.floor(this.rand() * kids.length)].id;
    }
    const prey = this.players.filter((q) => this.catchable(q) && T >= (q.eagleSafeAt ?? 0));
    if (prey.length && (!target || this.rand() >= 0.5)) target = -1 - this.slotIndex(prey[Math.floor(this.rand() * prey.length)]);
    if (!target) return;
    const e: Eagle = { id: this.nextEagleId++, st: EAGLE_IN, x: 0, y: 0, vx: 0, vy: 0, until: 0, hp: EAGLE.hp, target };
    const at = this.eagleTarget(e, T);
    if (!at) return;
    const m = this.toMountain(at.x, at.y);
    e.x = at.x + m.x * EAGLE.from;
    e.y = at.y + m.y * EAGLE.from;
    if (target < 0) this.players[-1 - target].eagleSafeAt = T + EAGLE.playerCooldownMs;
    this.eagle = e;
    this.eagleState(e, EAGLE_IN, (EAGLE.from / EAGLE.inSpeed) * 1000, -m.x * EAGLE.inSpeed, -m.y * EAGLE.inSpeed);
  }

  private stepEagle(dt: number, T: number) {
    const e = this.eagle;
    if (!e) {
      if (this.winter.on('look') || this.chapter < RAID.fromChapter || this.siegeLive || this.onExpedition() || !this.players.some((p) => p.online)) {
        this.eagleAt = 0;
        return;
      }
      this.eagleAt ||= T + EAGLE.firstMs;
      if (T < this.eagleAt) return;
      this.eagleAt = T + EAGLE.everyMs * (this.solo ? SOLO.wolfEveryMul : 1);
      this.launchEagle(T);
      return;
    }
    e.x += (e.vx * dt) / 1000;
    e.y += (e.vy * dt) / 1000;
    if (e.st === EAGLE_CARRY && e.target < 0) {
      const p = this.players[-1 - e.target];
      if (p?.held === e.id) {
        p.x = e.x;
        p.y = e.y;
        this.posDirty = true;
      }
    }
    if (T < e.until) return;
    const m = this.toMountain(e.x, e.y);
    const away = () => this.eagleState(e, EAGLE_LEAVE, EAGLE.leaveMs, m.x * EAGLE.leaveSpeed, m.y * EAGLE.leaveSpeed);
    if (e.st === EAGLE_IN) {
      const at = this.eagleTarget(e, T);
      if (!at) return away();
      e.x = at.x;
      e.y = at.y;
      this.eagleState(e, EAGLE_DIVE, EAGLE.diveMs);
    } else if (e.st === EAGLE_DIVE) {
      const at = this.eagleTarget(e, T);
      if (!at || this.castleGuards(at.x, at.y) || Math.hypot(at.x - e.x, at.y - e.y) > EAGLE.grabRange) return away();
      if (e.target < 0) {
        const p = this.players[-1 - e.target];
        // поднятый щит спасает: орёл только бьёт по нему
        if (this.god.has(p.uid) || this.shieldTake(p, 1, e.x, e.y, false) !== null) return away();
        this.liftPlayer(p, e, T);
        this.eagleState(e, EAGLE_CARRY, EAGLE.liftMs, m.x * EAGLE.carrySpeed, m.y * EAGLE.carrySpeed);
        return;
      }
      const r = this.resById(e.target);
      if (!r || !this.canGrab(T)) return away();
      this.liftLamb(r, e, T);
      this.eagleState(e, EAGLE_CARRY, EAGLE.carryMs, m.x * EAGLE.carrySpeed, m.y * EAGLE.carrySpeed);
    } else {
      // улетел: малыш остаётся пленником в логове, его можно отбить как после волка
      if (e.st === EAGLE_CARRY && e.target < 0) {
        this.dropPlayer(e, T, true);
        return away();
      }
      if (e.st === EAGLE_CARRY) this.eagleDelivers(e);
      this.eagle = null;
    }
  }

  private liftPlayer(p: Player, e: Eagle, T: number) {
    this.stopAct(p);
    this.standUp(p);
    this.leaveCart(p);
    this.dropChest(p);
    p.held = e.id;
    p.pw = 0;
    p.guard = false;
    p.x = e.x;
    p.y = e.y;
    // оглушение закрывает все действия и предсказание движения у клиента
    p.stunUntil = T + EAGLE.liftMs + EAGLE.fallMs;
    this.posDirty = true;
    this.emit('Ep', this.slotIndex(p), 1, EAGLE.liftMs);
  }

  private dropPlayer(e: Eagle, T: number, dies: boolean) {
    const p = this.players[-1 - e.target];
    if (!p || p.held !== e.id) return;
    p.held = 0;
    p.fallAt = T + EAGLE.fallMs;
    p.fallDies = dies;
    p.stunUntil = p.fallAt;
    this.emit('Ep', this.slotIndex(p), 2, EAGLE.fallMs);
  }

  /** Удар о землю: щит и доспех от него не спасают. Отбитый у орла приземляется целым. */
  private hitGround(p: Player, T: number) {
    p.fallAt = 0;
    this.emit('Ep', this.slotIndex(p), 0, 0);
    this.posDirty = true;
    if (!p.fallDies || this.god.has(p.uid)) {
      this.pullIn(p);
      return;
    }
    this.pullIn(p);
    p.hp = Math.max(0, p.hp - Math.ceil(KINGDOM.player.maxHp * EAGLE.fallShare));
    p.hurtAt = T;
    p.regenAt = T + KINGDOM.player.regenCalmMs;
    p.invulnUntil = T + KINGDOM.player.invulnMs;
    this.spill(p, EAGLE.spillShare);
    if (p.hp === 0) this.die(p, T);
  }

  private die(p: Player, T: number) {
    p.carry = [];
    p.pw = 0;
    p.guard = false;
    p.deadUntil = T + KINGDOM.player.respawnMs;
    this.dirty = true;
    this.leaveCart(p);
    this.dropChest(p);
    this.emit('D', this.slotIndex(p));
  }

  private liftLamb(r: Resident, e: Eagle, T: number) {
    r.st = RES_TAKEN;
    r.carrier = -e.id;
    r.protectionCredited = false;
    r.lair = lairForChapter(this.chapter);
    r.until = 0;
    this.recentTaken.push(r.id);
    if (this.recentTaken.length > RAID.recentKeep) this.recentTaken.shift();
    this.cdUntil = T + RAID.cooldownMs;
    this.dirty = true;
  }

  private eagleDelivers(e: Eagle) {
    const r = this.resById(e.target);
    if (!r || r.st !== RES_TAKEN || r.carrier !== -e.id) return;
    r.carrier = 0;
    r.until = this.time + RAID.rescueMs;
    this.dirty = true;
    this.emit('L', r.id, r.lair, RAID.rescueMs);
  }

  /** Попадание по орлу: добычу он роняет сразу, со второго раза падает сам. */
  private hitEagle(owner: number, T: number) {
    const e = this.eagle;
    if (!e || e.st === EAGLE_DOWN) return;
    e.hp--;
    if (e.st === EAGLE_CARRY && e.target < 0) {
      this.dropPlayer(e, this.time, false);
    } else if (e.st === EAGLE_CARRY) {
      const r = this.resById(e.target);
      if (r && r.carrier === -e.id) this.free(r, 0, e.x, e.y);
    } else if (e.st === EAGLE_DIVE && e.target > 0) this.creditProtection();
    if (e.hp <= 0) {
      this.eagleState(e, EAGLE_DOWN, 1_000);
      for (const dx of [-26, 26]) {
        const id = 1_000_000 + e.id * 2 + (dx > 0 ? 1 : 0);
        this.birds.drops.push({ id, x: Math.round(e.x + dx), y: Math.round(e.y), born: T });
        this.emit('Px', owner, id, Math.round(e.x + dx), Math.round(e.y));
      }
      return;
    }
    const m = this.toMountain(e.x, e.y);
    this.eagleState(e, EAGLE_LEAVE, EAGLE.leaveMs, m.x * EAGLE.leaveSpeed, m.y * EAGLE.leaveSpeed);
  }

  /** Перья подбирает тот, кто подошёл; с полным колчаном они остаются лежать. */
  private stepFeathers(T: number) {
    if (!this.birds.drops.length) return;
    this.birds.drops = this.birds.drops.filter((d) => {
      if (T - d.born < BIRDS.fallMs) return true;
      const p = this.players.find((q) => q.online && !q.deadUntil && !q.flyUntil && q.arrows < BOW.quiverMax && Math.hypot(q.x - d.x, q.y - d.y) <= BIRDS.pickRadius);
      if (!p) return true;
      p.arrows = Math.min(BOW.quiverMax, p.arrows + BIRDS.arrows);
      this.dirty = this.posDirty = true;
      this.emit('Pp', this.slotIndex(p), d.id, p.arrows);
      return false;
    });
  }

  /**
   * Щит: удар спереди (в секторе SHIELD.arc по взгляду) режется на 70%; особые атаки боссов - на 35%, но не меньше 1 половинки.
   * Доля, прошедшая сквозь щит, копится и выдаётся целыми половинками, поэтому урон остаётся целым. Возвращает, сколько урона прошло; null - щит не работает.
   */
  private shieldTake(p: Player, dmg: number, sx: number, sy: number, special: boolean): number | null {
    if (!p.guard || p.deadUntil > 0) return null;
    let da = Math.abs(Math.atan2(sy - p.y, sx - p.x) - p.ang);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da > SHIELD.arc / 2) return null;
    let take: number;
    if (special) take = Math.max(1, Math.round(dmg * (1 - SHIELD.specialBlock)));
    else {
      p.shieldDebt += dmg * (1 - SHIELD.block);
      take = Math.floor(p.shieldDebt + 1e-9);
      p.shieldDebt -= take;
    }
    this.emit('Sb', this.slotIndex(p), take);
    return take;
  }

  private armorTake(p: Player, dmg: number): number {
    if (!(p.gear & GEAR_ARMOR) || dmg <= 0) return dmg;
    p.armorDebt += dmg * ARMOR.block;
    const cut = Math.floor(p.armorDebt + 1e-9);
    p.armorDebt -= cut;
    return dmg - cut;
  }

  /** Ковка в кузнице: 0 лук, 1 щит, 2 партия стрел (уходит на склад), 6 доспех. Ресурсы берутся со склада в этом же тике. */
  private craft(p: Player, item: unknown): UseResult {
    if (typeof item !== 'number' || !Number.isInteger(item)) return 'bad';
    const table: Record<number, Record<string, number>> = { 0: BOW.cost, 1: SHIELD.cost, 2: BOW.arrowCost, 3: CAMP.potCost, 4: TORCH_COST, 5: NECKBELL.cost, 6: ARMOR.cost };
    const base = table[item];
    if (!base) return 'bad';
    if (item === 0 && p.gear & GEAR_BOW) return 'bad';
    if (item === 1 && p.gear & GEAR_SHIELD) return 'bad';
    if (item === 4 && p.gear & GEAR_TORCH) return 'bad';
    if (item === 5 && this.chapter < ADVANCED_CHAPTER) return 'locked';
    if (item === 5 && p.gear & GEAR_BELL) return 'bad';
    if (item === 6 && p.gear & GEAR_ARMOR) return 'bad';
    const cost = Object.entries(base).map(([c, n]) => [c, item === 4 ? n : scaled(n, this.solo)] as [string, number]);
    const plan = planSpend(cost, p.carry, this.storeFor(p));
    if (!plan) return 'poor';
    // стрелы и казан ложатся на склад: место освобождает только то, что взято с него
    const freed = plan.store.reduce((a, [, n]) => a + n, 0);
    if (item === 2 && this.storeTotal() - freed + BOW.arrowBatch > this.storeCap()) return 'cap';
    if (item === 3 && this.storeTotal() - freed + 1 > this.storeCap()) return 'cap';
    this.spend(p, cost);
    if (item === 0) p.gear |= GEAR_BOW;
    else if (item === 1) p.gear |= GEAR_SHIELD;
    else if (item === 4) p.gear |= GEAR_TORCH;
    else if (item === 6) p.gear |= GEAR_ARMOR;
    else if (item === 5) {
      p.gear |= GEAR_BELL;
      p.bellOn = true;
    }
    else if (item === 3) this.setStore(POT_CODE, (this.store[POT_CODE] ?? 0) + 1);
    else this.setStore(ARROW_CODE, (this.store[ARROW_CODE] ?? 0) + BOW.arrowBatch);
    this.dirty = true;
    this.posDirty = true;
    this.emit('Cf', this.slotIndex(p), item);
    return 'ok';
  }

  /** Оружейная: `leave` - оставить (a: 0 лук, 1 щит, 2 стрелы, b: сколько стрел), иначе забрать. Всё в одном тике комнаты: два игрока не получат один предмет. */
  private armoryOp(p: Player, leave: boolean, item: unknown, count: unknown): UseResult {
    if (item !== 0 && item !== 1 && item !== 2) return 'bad';
    const A = this.armory;
    if (item === 2) {
      const n = typeof count === 'number' && Number.isFinite(count) ? Math.floor(count) : 0;
      if (n < 1) return 'bad';
      if (leave) {
        const k = Math.min(n, p.arrows, ARMORY.maxArrows - A.n);
        if (p.arrows <= 0) return 'none';
        if (k <= 0) return 'cap';
        p.arrows -= k;
        A.n += k;
      } else {
        if (!(p.gear & GEAR_BOW)) return 'locked';
        if (A.n <= 0) return 'none';
        const k = Math.min(n, A.n, BOW.quiverMax - p.arrows);
        if (k <= 0) return 'cap';
        p.arrows += k;
        A.n -= k;
      }
    } else {
      const bit = item === 0 ? GEAR_BOW : GEAR_SHIELD;
      const key = item === 0 ? 'b' : 's';
      const max = item === 0 ? ARMORY.maxBows : ARMORY.maxShields;
      if (leave) {
        if (!(p.gear & bit)) return 'none';
        if (A[key] >= max) return 'cap';
        p.gear &= ~bit;
        A[key]++;
        // без лука/щита пропадают и сами возможности: стрельба и защита
        if (item === 0 && p.weapon === 1) {
          p.weapon = 0;
          this.emit('Wp', this.slotIndex(p), 0);
        }
        if (item === 1 && p.guard) {
          p.guard = false;
          this.emit('Gd', this.slotIndex(p), 0);
        }
      } else {
        if (p.gear & bit) return 'bad';
        if (A[key] <= 0) return 'none';
        A[key]--;
        p.gear |= bit;
      }
    }
    this.dirty = true;
    this.posDirty = true;
    this.emit('Ay', A.b, A.s, A.n);
    return 'ok';
  }

  // ---------------------------------------------------------------- аптекарская лавка и лечение

  /** Состояние лавки для клиента: [очередь [[рецепт, штук]...], мс прогресса головы, готовые по рецептам]. */
  private apothRow(): [number[][], number, number[]] {
    return [this.apoth.q.map(([r, n]) => [r, n]), Math.round(this.apoth.p), [...this.apoth.d]];
  }

  private emitApoth() {
    this.dirty = true;
    this.apothSyncAt = this.time + 4000;
    const [q, p, d] = this.apothRow();
    this.emit('Ap', JSON.stringify(q), p, d.join(','));
  }

  private apothQueued(): number {
    return this.apoth.q.reduce((a, [, n]) => a + n, 0);
  }

  /** Заказ `[site, 'P', рецепт, штук]`: ингредиенты на всю партию списываются со склада сразу (атомарно), единицы встают в очередь. */
  private apothOrder(p: Player, recipe: unknown, count: unknown): UseResult {
    if (typeof recipe !== 'number' || !Number.isInteger(recipe) || recipe < 0 || recipe >= MEDICINES.length) return 'bad';
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > APOTHECARY.maxBatch) return 'bad';
    const m = MEDICINES[recipe];
    if (this.apothQueued() + count > APOTHECARY.queueMax) return 'cap';
    const queuedOfKind = this.apoth.q.reduce((a, [r, n]) => (r === recipe ? a + n : a), 0);
    if (this.apoth.d[recipe] + queuedOfKind + count > APOTHECARY.readyMax) return 'cap';
    const need = Object.entries(m.inputs).map(([code, n]) => [code, n * count] as [string, number]);
    if (!need.every(([code]) => this.codeUnlocked(code)) || !this.spend(p, need)) return 'poor';
    const tail = this.apoth.q[this.apoth.q.length - 1];
    if (tail && tail[0] === recipe) tail[1] += count;
    else this.apoth.q.push([recipe, count]);
    this.emitApoth();
    return 'ok';
  }

  /** Забрать готовое в рюкзак `[site, 'N', рецепт, штук]`: в пределах места в рюкзаке. */
  private apothTake(p: Player, recipe: unknown, want: unknown): UseResult {
    if (typeof recipe !== 'number' || !Number.isInteger(recipe) || recipe < 0 || recipe >= MEDICINES.length) return 'bad';
    if (typeof want !== 'number' || Number.isNaN(want) || want < 1) return 'bad';
    const have = this.apoth.d[recipe];
    if (have <= 0) return 'none';
    const room = this.capacity() - p.carry.length;
    if (room <= 0) return 'cap';
    const n = Math.min(have, room, Math.floor(want));
    for (let i = 0; i < n; i++) p.carry.push(MEDICINES[recipe].code);
    this.apoth.d[recipe] = have - n;
    this.posDirty = true;
    this.emitApoth();
    return 'ok';
  }

  /** Отправить готовое на общий склад `[site, 'O', рецепт?]` (без рецепта - всё). Что не влезло, остаётся в лавке. */
  private apothStore(recipe: unknown): UseResult {
    if (recipe !== undefined && (typeof recipe !== 'number' || !Number.isInteger(recipe) || recipe < 0 || recipe >= MEDICINES.length)) return 'bad';
    const kinds = recipe === undefined ? MEDICINES.map((m) => m.id) : [recipe as number];
    if (!kinds.some((r) => this.apoth.d[r] > 0)) return 'none';
    let free = this.storeCap() - this.storeTotal();
    if (free <= 0) return 'cap';
    for (const r of kinds) {
      const n = Math.min(this.apoth.d[r], free);
      if (n <= 0) continue;
      this.apoth.d[r] -= n;
      free -= n;
      const code = MEDICINES[r].code;
      this.setStore(code, (this.store[code] ?? 0) + n);
    }
    this.emitApoth();
    return 'ok';
  }

  /** Изготовление идёт по игровому времени комнаты; если готовых этого вида уже `readyMax`, голова очереди ждёт. */
  private stepApoth(dt: number, T: number) {
    if (!this.built(APOTHECARY_SITE)) return;
    const head = this.apoth.q[0];
    if (!head) return;
    const m = MEDICINES[head[0]];
    if (this.apoth.d[head[0]] < APOTHECARY.readyMax) {
      this.apoth.p += dt;
      if (this.apoth.p >= m.ms) {
        this.apoth.p = 0;
        this.apoth.d[head[0]]++;
        head[1]--;
        if (head[1] <= 0) this.apoth.q.shift();
        this.emitApoth();
        return;
      }
    }
    // пока идёт работа, клиенты раз в несколько секунд сверяют прогресс
    if (T >= this.apothSyncAt) this.emitApoth();
  }

  // ---------------------------------------------------------------- золотая руда, шахта и плавильня

  /** Месторождение доступно для добычи: поверхностные - всегда (с главы 27), шахтные - только когда шахта открыта (`mineOpen`, этап 2б). */
  goldOpen(spot: GoldSpot): boolean {
    return this.chapter >= GOLD.chapter && (spot.area === 'surface' || this.mineOpen);
  }

  /** Состояние месторождений для клиента: [запас, мс до возврата следующей единицы (0 - запас полон)] по местам. */
  private goldRows(): number[][] {
    const spots = goldSpots();
    return this.goldRes.map((r, i) => [r, r < spots[i].cap ? Math.max(1, Math.round(this.goldAt[i] - this.time)) : 0]);
  }

  /** Открыть/закрыть шахту (вызывает этап 2б после победы над пещерным медведем). Идемпотентно; клиентам уходит `Mo [0|1]`. */
  setMineOpen(open: boolean): boolean {
    if (typeof open !== 'boolean' || open === this.mineOpen) return false;
    this.mineOpen = open;
    this.dirty = true;
    this.emit('Mo', open ? 1 : 0);
    return true;
  }

  /** Возврат руды: по одной единице раз в `GOLD.regenMs`, пока запас месторождения неполон (идёт по игровому времени комнаты). */
  private stepGold(T: number) {
    if (this.chapter < GOLD.chapter) return;
    const spots = goldSpots();
    for (let i = 0; i < spots.length; i++) {
      if (this.goldRes[i] >= spots[i].cap || T < this.goldAt[i]) continue;
      this.goldRes[i]++;
      this.goldAt[i] = this.goldRes[i] < spots[i].cap ? T + GOLD.regenMs : 0;
      this.dirty = true;
      this.emit('Au', -1, i, this.goldRes[i], this.goldRes[i] < spots[i].cap ? GOLD.regenMs : 0);
    }
  }

  /** Состояние плавильни для клиента: [очередь (единиц), мс прогресса текущей, готовые слитки]. */
  private smeltRow(): number[] {
    return [this.smelt.q, Math.round(this.smelt.p), this.smelt.d];
  }

  private emitSmelt() {
    this.dirty = true;
    this.smeltSyncAt = this.time + 4000;
    this.emit('Sm', ...this.smeltRow());
  }

  /** Заказ `[site, 'P', штук]`: руда и дерево на всю партию списываются со склада сразу (атомарно), единицы встают в очередь. */
  private smeltOrder(p: Player, count: unknown): UseResult {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > SMELTER.maxBatch) return 'bad';
    if (this.smelt.q + count > SMELTER.queueMax || this.smelt.d + this.smelt.q + count > SMELTER.readyMax) return 'cap';
    const ore = SMELTER.ore * count;
    const fuel = SMELTER.fuel * count;
    if (!this.codeUnlocked(GOLD.code) || !this.codeUnlocked('w') || !this.spend(p, [[GOLD.code, ore], ['w', fuel]])) return 'poor';
    this.smelt.q += count;
    this.emitSmelt();
    return 'ok';
  }

  /** Забрать слитки в рюкзак `[site, 'N', штук]`: в пределах места в рюкзаке. */
  private smeltTake(p: Player, want: unknown): UseResult {
    if (typeof want !== 'number' || Number.isNaN(want) || want < 1) return 'bad';
    if (this.smelt.d <= 0) return 'none';
    const room = this.capacity() - p.carry.length;
    if (room <= 0) return 'cap';
    const n = Math.min(this.smelt.d, room, Math.floor(want));
    for (let i = 0; i < n; i++) p.carry.push(GOLD.ingot);
    this.smelt.d -= n;
    this.posDirty = true;
    this.emitSmelt();
    return 'ok';
  }

  /** Отправить слитки на общий склад `[site, 'O']`. Что не влезло, остаётся в плавильне. */
  private smeltStore(): UseResult {
    if (this.smelt.d <= 0) return 'none';
    const free = this.storeCap() - this.storeTotal();
    if (free <= 0) return 'cap';
    const n = Math.min(this.smelt.d, free);
    this.smelt.d -= n;
    this.setStore(GOLD.ingot, (this.store[GOLD.ingot] ?? 0) + n);
    this.emitSmelt();
    return 'ok';
  }

  /** Плавка идёт по игровому времени комнаты; если готовых слитков уже `readyMax`, очередь ждёт. */
  private stepSmelter(dt: number, T: number) {
    if (!this.built(SMELTER_SITE) || this.smelt.q <= 0) return;
    if (this.smelt.d < SMELTER.readyMax) {
      this.smelt.p += dt;
      if (this.smelt.p >= SMELTER.ms) {
        this.smelt.p = 0;
        this.smelt.q--;
        this.smelt.d++;
        this.stats.ingot++;
        this.statsDirty = true;
        this.emitSmelt();
        return;
      }
    }
    if (T >= this.smeltSyncAt) this.emitSmelt();
  }

  /** Лечение жителя в его доме `[site, 'L', id жителя, код лекарства]`: лекарство со склада, сердечки не выше максимума. */
  private healResident(house: number, id: unknown, code: unknown): UseResult {
    if (typeof id !== 'number' || !Number.isInteger(id) || typeof code !== 'string' || !Object.hasOwn(MEDICINE_HEAL, code)) return 'bad';
    const r = this.resById(id);
    if (!r || r.home !== house || r.st > RES_WOUNDED) return 'bad';
    const max = this.resMax(r);
    if (r.hp >= max) return 'bad';
    if (!this.codeUnlocked(code)) return 'locked';
    if ((this.store[code] ?? 0) <= 0) return 'none';
    const before = r.hp;
    r.hp = Math.min(max, r.hp + MEDICINE_HEAL[code]);
    this.setStore(code, (this.store[code] ?? 0) - 1);
    if (r.st === RES_WOUNDED && r.hp > 1) {
      r.st = RES_OK;
      r.until = 0;
      this.emit('v', r.id);
    }
    this.dirty = true;
    this.digestNow = true;
    this.digestAt = Math.min(this.digestAt, this.time);
    this.emit('Rh', r.id, r.hp, r.hp - before);
    return 'ok';
  }

  /** Лекарство из рюкзака: сердечки не выше максимума, предмет расходуется. */
  private useMedicine(p: Player, code: string): UseResult {
    const i = p.carry.lastIndexOf(code);
    if (i < 0) return 'none';
    const max = KINGDOM.player.maxHp;
    if (p.hp >= max || p.hp <= 0) return 'bad';
    const before = p.hp;
    p.carry.splice(i, 1);
    p.hp = Math.min(max, p.hp + MEDICINE_HEAL[code]);
    this.dirty = true;
    this.posDirty = true;
    this.emit('H', this.slotIndex(p), p.hp);
    this.emit('Hl', this.slotIndex(p), p.hp - before, code);
    return 'ok';
  }

  private takeArrows(p: Player, want: unknown): UseResult {
    if (typeof want !== 'number' || Number.isNaN(want) || want < 1) return 'bad';
    if (!(p.gear & GEAR_BOW)) return 'locked';
    const have = this.store[ARROW_CODE] ?? 0;
    if (have <= 0) return 'none';
    const room = BOW.quiverMax - p.arrows;
    if (room <= 0) return 'cap';
    const n = Math.min(have, room, Math.floor(want));
    p.arrows += n;
    this.setStore(ARROW_CODE, have - n);
    this.posDirty = true;
    return 'ok';
  }

  private putArrows(p: Player): UseResult {
    if (p.arrows <= 0) return 'none';
    const room = this.storeCap() - this.storeTotal();
    if (room <= 0) return 'cap';
    const n = Math.min(p.arrows, room);
    p.arrows -= n;
    this.setStore(ARROW_CODE, (this.store[ARROW_CODE] ?? 0) + n);
    this.posDirty = true;
    return 'ok';
  }

  private emitCap(before: number) {
    const now = this.capacity();
    if (now !== before) this.emit('M', now);
  }

  private costOfTool(tool: number, level: number): [ResType, number][] {
    const c = TOOLS.cost[tool][level - 1] as Record<string, number>;
    return this.priced(Object.entries(c).map(([code, n]) => [CODE_TO_RES[code], n] as [ResType, number]));
  }

  /** Склад, которым может платить этот игрок: с морских островов он недоступен. */
  private storeFor(p: Player): Readonly<Record<string, number>> {
    return interiorAt(p.x, p.y) < 0 && !storeLinked(territoryAt(p.x, p.y)) ? {} : this.store;
  }

  /** Хватает ли «рюкзак + склад» (ничего не списывает). */
  private canSpend(p: Player, cost: CostList): boolean {
    return !!planSpend(cost, p.carry, this.storeFor(p));
  }

  /** Оплата: из своего рюкзака, остаток со склада; всё или ничего. */
  private spend(p: Player, cost: CostList): boolean {
    const plan = planSpend(cost, p.carry, this.storeFor(p));
    if (!plan) return false;
    if (plan.carry.length !== p.carry.length) {
      p.carry = plan.carry;
      this.dirty = true;
      this.posDirty = true;
    }
    for (const [c, n] of plan.store) this.setStore(c, this.store[c] - n);
    return true;
  }

  private canPay(p: Player, cost: [ResType, number][]): boolean {
    return this.canSpend(p, cost.map(([t, n]) => [RES_CODE[t], n] as const));
  }

  private pay(p: Player, cost: [ResType, number][]) {
    this.spend(p, cost.map(([t, n]) => [RES_CODE[t], n] as const));
  }

  private setStore(code: string, n: number) {
    if (n > 0) this.store[code] = n;
    else delete this.store[code];
    this.dirty = true;
    this.emit('G', code, Math.max(0, n));
  }

  /**
   * Взаємодія з будівлею (кнопка біля неї): `[siteId, op, a?, b?]`. Склад: D/d/t/f; дім: r; будь-яка збудована: g (рівень);
   * кузня: k (інструмент a). Усе в одному тіку кімнати - два гравці не можуть продублювати ресурс.
   */
  use(uid: string, siteId: unknown, op: unknown, a?: unknown, b?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0) return 'bad';
    if (typeof siteId !== 'number' || !Number.isInteger(siteId) || siteId < 0 || siteId >= SITES.length || typeof op !== 'string') return 'bad';
    this.latchHaves();
    if (op === 'H') return this.buildFromStore(p, siteId);
    const def = SITES[siteId];
    const st = this.sites[siteId];
    if (!st.built) return 'locked';
    if (op === 'c+' || op === 'c-') return def.type === 'storage' ? this.transferCart(p, def, op, a, b) : 'bad';
    if (op === 'U') return def.type === 'forge' ? this.upgradeCart(p, def, a) : 'bad';
    // работа на грядках идёт прямо в мире: расстояние считается до самой грядки, а не до здания огорода
    if (def.type === 'garden' && (op === 'T' || op === 'S' || op === 'A' || op === 'V')) return this.gardenOp(p, op, a, b);
    if (Math.hypot(def.x - p.x, def.y - p.y) > this.reach(siteId) + 20) return 'far';
    switch (op) {
      case 'D':
      case 'd':
        return def.type === 'storage' ? this.putToStore(p, op === 'd' ? a : undefined) : 'bad';
      case 't':
      case 'f':
        return def.type === 'storage' ? this.takeFromStore(p, a, op === 't' ? b : Infinity) : 'bad';
      case 'bell':
        return def.type === 'townhall' ? this.ringBell(p) : 'bad';
      case 'r':
        return def.type === 'house' ? this.rest(p) : 'bad';
      case 'g':
        return def.type === 'garden' ? this.upgradeGarden(p, siteId, a) : this.upgradeSite(p, siteId);
      case 'Y':
      case 'Z':
        return def.type === 'armory' ? this.armoryOp(p, op === 'Y', a, b) : 'bad';
      case 'P':
        return def.type === 'apothecary' ? this.apothOrder(p, a, b) : def.type === 'smelter' ? this.smeltOrder(p, a) : 'bad';
      case 'N':
        return def.type === 'apothecary' ? this.apothTake(p, a, b) : def.type === 'smelter' ? this.smeltTake(p, a) : 'bad';
      case 'O':
        return def.type === 'apothecary' ? this.apothStore(a) : def.type === 'smelter' ? this.smeltStore() : 'bad';
      case 'L':
        return def.type === 'house' ? this.healResident(siteId, a, b) : 'bad';
      case 'Kg':
        return def.type !== 'shipyard' ? 'bad' : this.ship.wrecked ? 'locked' : this.makeGear(p, 'suit');
      case 'Kh':
        return def.type !== 'shipyard' ? 'bad' : this.ship.wrecked ? 'locked' : this.makeGear(p, 'spears');
      case 'Kf':
        return def.type !== 'shipyard' ? 'bad' : this.ship.wrecked ? 'locked' : this.makeFlames(p);
      case 'Sl':
        return def.type !== 'shipyard' ? 'bad' : this.ship.wrecked ? 'locked' : this.shipCode(this.ship.launchNow());
      case 'Yo':
        return def.type === 'shipyard' ? this.yardCode(this.yard.order(a, b)) : 'bad';
      case 'Yt':
        return def.type === 'shipyard' ? this.yardTake(p, a, b, false) : 'bad';
      case 'Ys':
        return def.type === 'shipstore' ? this.yardStore(p, a) : 'bad';
      case 'Yw':
        return def.type === 'shipstore' ? this.yardTake(p, a, b, true) : 'bad';
      case 'k':
        return def.type === 'forge' ? this.upgradeTool(p, a) : 'bad';
      case 'm':
        return def.type === (a === 4 || a === 5 ? 'sawmill' : 'forge') ? this.craft(p, a) : 'bad';
      case 'Q':
        return def.type === 'dock' ? this.callBoats(uid) : 'bad';
      case 'x':
        return def.type === 'market' ? this.trade(a, b) : 'bad';
      case 'h':
        return def.type === 'barracks' ? this.hireGuard(p, siteId) : 'bad';
      case 'F':
      case 'W':
        return def.type === 'house' ? this.tend(p, siteId, a, op === 'F') : 'bad';
      case 'j':
        return def.type === 'house' ? this.assignJob(siteId, a, b) : 'bad';
      case 'w':
        return def.type === 'well' ? this.drawWater(p) : 'bad';
      case 'R':
        return def.type === 'dock' ? this.makeRod(p) : 'bad';
      case 'B':
        return def.type === 'dock' ? this.buildBoat(p) : 'bad';
      case 'Bu':
        return def.type === 'dock' ? this.upgradeBoat(p, a) : 'bad';
      case 'C':
        return def.type === 'sawmill' ? this.buildCart(siteId, p) : 'bad';
      case 'K':
        return def.type === 'sawmill' ? this.craftChest(siteId, p) : 'bad';
      case 'M':
      case 'E':
        return def.type === 'garden' ? this.gardenOp(p, op, a, b) : 'bad';
      default:
        return 'bad';
    }
  }

  /** Результат корабля -> результат действия здания. */
  private shipCode(r: ShipResult): UseResult {
    return r === 'busy' ? 'held' : r;
  }

  /** Результат верфи -> результат действия здания (у верфи те же коды). */
  private yardCode(r: YardResult): UseResult {
    return r;
  }

  /** Забрать корабельные материалы в рюкзак: у верфи - готовое, на складе верфи - со склада `[site, 'Yt'|'Yw', код, штук]`. */
  private yardTake(p: Player, code: unknown, want: unknown, fromDepot: boolean): UseResult {
    const room = this.capacity() - p.carry.length;
    const r = fromDepot ? this.yard.withdraw(code, want, room) : this.yard.take(code, want, room);
    if (r.res !== 'ok') return r.res;
    p.carry.push(...r.items);
    this.posDirty = true;
    return 'ok';
  }

  /** Сложить корабельные материалы из рюкзака на склад верфи `[site, 'Ys', код?]`. */
  private yardStore(p: Player, only: unknown): UseResult {
    if (only !== undefined && (typeof only !== 'string' || !(SHIP_CODES as readonly string[]).includes(only))) return 'bad';
    const mine = p.carry.filter((c) => (only === undefined ? (SHIP_CODES as readonly string[]).includes(c) : c === only));
    if (mine.length === 0) return 'none';
    const r = this.yard.store(mine);
    if (r.res !== 'ok') return r.res;
    // забираем из рюкзака ровно столько, сколько принял склад, с конца (как «выбросить»)
    let left = r.taken;
    for (let i = p.carry.length - 1; i >= 0 && left > 0; i--) {
      if (mine.includes(p.carry[i]) && (only === undefined || p.carry[i] === only)) {
        p.carry.splice(i, 1);
        left--;
      }
    }
    this.posDirty = true;
    return 'ok';
  }

  private codeUnlocked(code: unknown): code is string {
    return typeof code === 'string' && Object.hasOwn(STORE_RES, code) && STORE_RES[code].unlockChapter <= this.chapter && !(SHIP_CODES as readonly string[]).includes(code);
  }

  private putToStore(p: Player, only?: unknown): UseResult {
    if (only !== undefined && !this.codeUnlocked(only)) return 'bad';
    if (only === ARROW_CODE) return this.putArrows(p);
    if (p.carry.length === 0) return 'none';
    const cap = this.storeCap();
    let total = this.storeTotal();
    const touched = new Set<string>();
    const keep: string[] = [];
    for (const c of p.carry) {
      if ((only === undefined || c === only) && this.codeUnlocked(c) && total < cap) {
        this.store[c] = (this.store[c] ?? 0) + 1;
        total++;
        touched.add(c);
        if (c === 'a' || c === 'p' || c === 'b') {
          this.stats.dep++;
          this.statsDirty = true;
        }
      } else keep.push(c);
    }
    if (touched.size === 0) return only !== undefined && !p.carry.includes(only as string) ? 'none' : 'cap';
    p.carry = keep;
    this.dirty = true;
    this.posDirty = true;
    for (const c of touched) this.emit('G', c, this.store[c]);
    return 'ok';
  }

  private takeFromStore(p: Player, code: unknown, want: unknown): UseResult {
    if (typeof code !== 'string' || !(code in STORE_RES)) return 'bad';
    if (!this.codeUnlocked(code)) return 'locked';
    if (code === ARROW_CODE) return this.takeArrows(p, want);
    if (typeof want !== 'number' || Number.isNaN(want) || want < 1) return 'bad';
    const have = this.store[code] ?? 0;
    if (have <= 0) return 'none';
    const room = this.capacity() - p.carry.length;
    if (room <= 0) return 'cap';
    const n = Math.min(have, room, Math.floor(want));
    for (let i = 0; i < n; i++) p.carry.push(code);
    this.setStore(code, have - n);
    this.posDirty = true;
    return 'ok';
  }

  private rest(p: Player): UseResult {
    if (this.time < p.restAt) return 'cooldown';
    if (p.hp >= KINGDOM.player.maxHp) return 'bad';
    // отдых в доме лечит за еду со склада: плоды и хлеб лечат сильнее; без еды - «poor»
    let healed = 0;
    while (p.hp + healed < KINGDOM.player.maxHp) {
      const code = ['r', 'a', 'p', 'f', 'b'].find((c) => (this.store[c] ?? 0) > 0);
      if (!code) break;
      this.setStore(code, (this.store[code] ?? 0) - 1);
      healed += FRUIT_HEAL[code] ?? 1;
    }
    if (healed === 0) return 'poor';
    p.hp = Math.min(KINGDOM.player.maxHp, p.hp + healed);
    p.restAt = this.time + HOUSE_REST_COOLDOWN_MS;
    this.dirty = true;
    this.posDirty = true;
    this.emit('H', this.slotIndex(p), p.hp);
    return 'ok';
  }

  /** Обмен на рынке `[site, 'x', from, to?]`: `a` = `${from}${to}` двумя символами, `b` = число партий. Оплата и получение - через общий склад, атомарно. */
  private trade(pair: unknown, lotsRaw: unknown): UseResult {
    if (typeof pair !== 'string' || pair.length !== 2 || typeof lotsRaw !== 'number' || !Number.isInteger(lotsRaw)) return 'bad';
    if (!this.marketOpen()) return 'closed';
    const from = pair[0];
    const to = pair[1];
    const lots = lotsRaw;
    if (lots < 1 || lots > MARKET.maxLots || !MARKET_CODES.includes(from) || !MARKET_CODES.includes(to) || from === to) return 'bad';
    if (!this.codeUnlocked(from) || !this.codeUnlocked(to)) return 'locked';
    const give = MARKET.lot * lots;
    const get = marketGet(from, to, lots);
    if (get < 1) return 'bad';
    if ((this.store[from] ?? 0) < give) return 'poor';
    // склад не должен переполниться: отдаём give штук, получаем get
    if (this.storeTotal() - give + get > this.storeCap()) return 'cap';
    this.setStore(from, (this.store[from] ?? 0) - give);
    this.setStore(to, (this.store[to] ?? 0) + get);
    this.stats.trade++;
    this.life.trades++;
    this.statsDirty = true;
    return 'ok';
  }


  /**
   * Выбросить из рюкзака (без склада): `code` - код ресурса или '*' (всё), `n` - сколько (0 или не задано - весь этот ресурс).
   * Ресурсы просто исчезают. Проверяет только сервер: чужой рюкзак и несуществующие коды не затрагиваются.
   */
  // ---------------- 1.2, этап 3Б: река, рыбалка, лодка, сюжетные места ----------------

  /** Еда на складе (все коды категории «еда»): запасы в дорогу. */
  private foodTotal(): number {
    let n = 0;
    for (const c of Object.keys(this.store)) if (c !== 'q' && (c in NEEDS.foodGain || c in FRUIT_HEAL)) n += this.store[c];
    return n;
  }

  /** Ближайшая точка суши (области ходьбы) и расстояние до неё. */
  private nearestWalk(x: number, y: number): [number, number, number] {
    return nearestWalk(this.walk, x, y);
  }

  private makeRod(p: Player): UseResult {
    if (this.rod) return 'bad';
    const cost = Object.entries(ROD.cost).map(([c, n]) => [c, this.solo ? scaled(n, true) : n] as [string, number]);
    if (!this.spend(p, cost)) return 'poor';
    this.rod = true;
    this.dirty = true;
    this.emit('Rd');
    return 'ok';
  }

  private cartParking(near: SiteDef, direction = Math.PI): { x: number; y: number } | undefined {
    for (const extra of [8, 35, 70, 115]) {
      const radius = SOLID_RADIUS[near.type] + CART.radius + extra;
      for (let side = 0; side < 8; side++) {
        const ang = direction + side * (Math.PI / 4);
        const x = near.x + Math.cos(ang) * radius;
        const y = near.y + Math.sin(ang) * radius;
        if (cartPositionClear(this.walk, this.sites, x, y)) return { x, y };
      }
    }
  }

  private moveCartOffBuilding(siteId: number) {
    const cart = this.cart;
    if (!cart || cartPositionClear(this.walk, this.sites, cart.x, cart.y)) return;
    const position = this.cartParking(SITES[siteId]) ?? this.cartParking(SITES[SAWMILL_SITE]);
    if (!position) return;
    Object.assign(cart, position);
    this.cartMoving = false;
    this.cartV = 0;
    this.placeCartRiders(cart);
    this.dirty = true;
  }

  private buildCart(siteId: number, player: Player): UseResult {
    if (this.cart) return 'cap';
    if (this.sites[siteId].level < CART.millLevel) return 'locked';
    const cost: [ResType, number][] = [['wood', CART.cost.w], ['iron', CART.cost.i]];
    if (!this.canPay(player, cost)) return 'poor';
    const site = SITES[siteId];
    const direction = Math.atan2(player.y - site.y, player.x - site.x);
    const position = this.cartParking(site, direction);
    if (!position) return 'none';
    this.pay(player, cost);
    this.cart = { ...position, ang: direction, cargo: [], level: 1 };
    this.cartCargoChanged(this.cart);
    return 'ok';
  }

  private cartPose(cart: LandCart): [number, number, number, number] {
    return [Math.round(cart.x), Math.round(cart.y), Math.round((cart.ang * 180) / Math.PI), this.cartMoving ? 1 : 0];
  }

  private cartCargoChanged(cart: LandCart) {
    this.dirty = true;
    this.emit('Ct', cart.cargo.join(''), this.cartLevel());
  }

  /** Уровень телеги 1-4 (в старых сохранениях нет поля: 1). */
  private cartLevel(): number {
    return Math.min(CART_MAX_LEVEL, Math.max(1, this.cart?.level ?? 1));
  }

  /**
   * Перенос кодов ресурсов между двумя стопками. code '*' - любые, n 0/пусто - сколько есть; не больше `room` мест.
   * Возвращает сколько перенесено, -1 при неверных аргументах. Берёт с конца стопки (как «выбросить»).
   */
  private moveCodes(src: string[], dst: string[], code: unknown, n: unknown, room: number, accept?: (c: string) => boolean): number {
    if (code !== '*' && (typeof code !== 'string' || !(code in STORE_RES))) return -1;
    if (n !== undefined && n !== null && (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 10_000)) return -1;
    let left = Math.min(room, n ? (n as number) : Infinity);
    if (left <= 0) return 0;
    const keep: string[] = [];
    const moved: string[] = [];
    for (let i = src.length - 1; i >= 0; i--) {
      const c = src[i];
      if (left > 0 && (code === '*' || c === code) && (!accept || accept(c))) {
        moved.push(c);
        left--;
      } else keep.push(c);
    }
    if (!moved.length) return 0;
    src.length = 0;
    src.push(...keep.reverse());
    dst.push(...moved.reverse());
    return moved.length;
  }

  private cartDriver() {
    return this.players.find((p) => p.online && p.cart === 1);
  }

  cartAct(uid: string, action: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    const cart = this.cart;
    if (!p?.online || p.boat || p.deadUntil > 0 || p.flyUntil > 0) return 'bad';
    if (!cart) return 'locked';
    if (Math.hypot(p.x - cart.x, p.y - cart.y) > CART.boardRange) return 'far';
    if (Array.isArray(action)) return this.cartMove(p, cart, action[0], action[1], action[2]);
    switch (action) {
      case 'seat': {
        if (p.cart) {
          this.leaveCart(p);
          return 'ok';
        }
        if (p.chest) return 'carry';
        p.cart = this.cartDriver() ? 2 : 1;
        p.pw = 0;
        this.cancelFish(p, 0);
        this.placeCartRiders(cart);
        return 'ok';
      }
      case 'drive':
        if (p.chest) return 'carry';
        if (p.cart !== 2 || this.cartDriver()) return 'bad';
        p.cart = 1;
        p.pw = 0;
        this.placeCartRiders(cart);
        return 'ok';
      case 'swap': {
        const passenger = this.players.find((q) => q.online && q.cart === 2);
        if (p.cart !== 1 || !passenger) return 'bad';
        if (p.chest) return 'carry';
        p.cart = 2;
        passenger.cart = 1;
        p.pw = passenger.pw = 0;
        this.cartMoving = false;
        this.cartV = 0;
        this.placeCartRiders(cart);
        return 'ok';
      }
      case 'pack': {
        const free = cartCapOf(this.cartLevel()) - cart.cargo.length;
        if (!free) return 'cap';
        const load = p.carry.filter((code) => this.codeUnlocked(code)).slice(0, free);
        if (!load.length) return 'none';
        for (const code of load) p.carry.splice(p.carry.indexOf(code), 1);
        cart.cargo.push(...load);
        this.cartCargoChanged(cart);
        this.posDirty = true;
        return 'ok';
      }
      default:
        return 'bad';
    }
  }

  /** Рюкзак <-> телега: `put` кладёт в телегу, `take` забирает в рюкзак (только с CART_TAKE_LEVEL-го уровня телеги). */
  private cartMove(p: Player, cart: LandCart, op: unknown, code: unknown, n: unknown): UseResult {
    if (op !== 'put' && op !== 'take') return 'bad';
    if (op === 'take' && this.cartLevel() < CART_TAKE_LEVEL) return 'lvl';
    const put = op === 'put';
    const room = put ? cartCapOf(this.cartLevel()) - cart.cargo.length : this.capacity() - p.carry.length;
    const moved = put
      ? this.moveCodes(p.carry, cart.cargo, code, n, Math.max(0, room), (c) => this.codeUnlocked(c))
      : this.moveCodes(cart.cargo, p.carry, code, n, Math.max(0, room));
    if (moved < 0) return 'bad';
    if (moved === 0) {
      if (room <= 0) return 'cap';
      return 'none';
    }
    this.cartCargoChanged(cart);
    this.posDirty = true;
    return 'ok';
  }

  /** Склад <-> телега: `c+` со склада в телегу (code, n), `c-` из телеги на склад (code и n необязательны). */
  private transferCart(p: Player, store: SiteDef, op: 'c+' | 'c-', code: unknown, count?: unknown): UseResult {
    const cart = this.cart;
    if (!cart) return 'locked';
    if (p.boat || Math.hypot(cart.x - p.x, cart.y - p.y) > CART.boardRange ||
      Math.hypot(cart.x - store.x, cart.y - store.y) > CART.storeRange) return 'far';
    if (count !== undefined && count !== null && (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > 10_000)) return 'bad';
    const want = count ? (count as number) : Infinity;
    if (op === 'c+') {
      if (!this.codeUnlocked(code)) return 'bad';
      const have = this.store[code] ?? 0;
      if (!have) return 'none';
      const n = Math.min(cartCapOf(this.cartLevel()) - cart.cargo.length, have, want);
      if (n <= 0) return 'cap';
      for (let i = 0; i < n; i++) cart.cargo.push(code);
      this.setStore(code, have - n);
    } else {
      if (code !== undefined && code !== null && !this.codeUnlocked(code)) return 'bad';
      const pool = code ? cart.cargo.filter((c) => c === code) : cart.cargo;
      if (!pool.length) return 'none';
      const n = Math.min(this.storeCap() - this.storeTotal(), pool.length, want);
      if (n <= 0) return 'cap';
      const contents = new Map<string, number>();
      if (code) {
        let left = n;
        cart.cargo = cart.cargo.filter((c) => (c === code && left > 0 ? (left--, false) : true));
        contents.set(code as string, n);
      } else {
        for (const item of cart.cargo.splice(0, n)) contents.set(item, (contents.get(item) ?? 0) + 1);
      }
      for (const [item, quantity] of contents) this.setStore(item, (this.store[item] ?? 0) + quantity);
    }
    this.cartCargoChanged(cart);
    return 'ok';
  }

  /** Улучшение телеги в кузнице на один уровень: цена со склада, груз, место и водители не меняются. */
  private upgradeCart(p: Player, forge: SiteDef, expect?: unknown): UseResult {
    const cart = this.cart;
    if (!cart) return 'locked';
    if (p.boat || Math.hypot(cart.x - p.x, cart.y - p.y) > CART.boardRange ||
      Math.hypot(cart.x - forge.x, cart.y - forge.y) > CART.storeRange) return 'far';
    const level = this.cartLevel();
    if (level >= CART_MAX_LEVEL) return 'cap';
    // клиент называет уровень, до которого улучшает: второй одновременный запрос не купит лишний уровень
    if (expect !== undefined && expect !== level + 1) return 'none';
    const price = CART_LEVELS[level].cost;
    const cost: [ResType, number][] = [['wood', price.w], ['iron', price.i]];
    if (!this.canPay(p, cost)) return 'poor';
    this.pay(p, cost);
    cart.level = level + 1;
    this.cartCargoChanged(cart);
    return 'ok';
  }

  /* ===================== переносные сундуки ===================== */

  private chestRow(c: Chest) {
    const holder = c.by ? this.players[this.slotOf(c.by)] : undefined;
    return { id: c.id, x: Math.round(holder ? holder.x : c.x), y: Math.round(holder ? holder.y : c.y), cargo: [...c.cargo], lv: c.lv > 1 ? c.lv : undefined };
  }

  /** Строка события/приветствия: id, x, y, слот носильщика (-1 на земле), груз, уровень. */
  private chestEvent(c: Chest): [number, number, number, number, string, number] {
    return [c.id, Math.round(c.x), Math.round(c.y), c.by ? this.slotOf(c.by) : -1, c.cargo.join(''), c.lv];
  }

  private chestChanged(c: Chest) {
    this.dirty = true;
    this.emit('Cs', ...this.chestEvent(c));
  }

  private clampChestLv(v: unknown): number {
    return typeof v === 'number' && Number.isInteger(v) ? Math.max(1, Math.min(CHEST.levels.length, v)) : 1;
  }

  /** Два сундука сразу - только крепкое телосложение. */
  private canCarryTwo(p: Player): boolean {
    return p.body === 2 && this.chapter >= ADVANCED_CHAPTER;
  }

  /** Взлететь можно без сундуков или если каждый несомый - не ниже `CHEST.flyLevel`. */
  private canFlyWithChests(p: Player): boolean {
    return [p.chest, p.chest2].every((id) => !id || (this.chests.find((c) => c.id === id)?.lv ?? 1) >= CHEST.flyLevel);
  }

  /** Можно ли поставить сундук в точке: суша открытой территории, не вода, не внутри здания и вне интерьера, не вплотную к другому сундуку. */
  chestClear(x: number, y: number, ignore?: Chest): boolean {
    return cartPositionClear(this.walk, this.sites, x, y, CHEST.radius) && !inWater(this.chapter, x, y) && interiorAt(x, y) < 0 &&
      this.chests.every((c) => c === ignore || c.by !== null || Math.hypot(c.x - x, c.y - y) >= CHEST.gap);
  }

  /** Ближайшая допустимая точка для сундука вокруг (x, y) по кольцам; если рядом одна вода - от ближайшего берега. */
  chestSpot(x: number, y: number, ignore?: Chest): { x: number; y: number } {
    const ring = (cx: number, cy: number) => {
      for (const r of [0, 26, 52, 84, 124, 180, 260, 380]) {
        for (let k = 0; k < (r ? 14 : 1); k++) {
          const a = (k / 14) * Math.PI * 2;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (this.chestClear(px, py, ignore)) return { x: px, y: py };
        }
      }
      return undefined;
    };
    const direct = ring(x, y);
    if (direct) return direct;
    const [bx, by] = this.nearestWalk(x, y);
    return ring(bx, by) ?? this.cartParking(SITES[SAWMILL_SITE]) ?? { x: SPAWN.x, y: SPAWN.y };
  }

  /** Носильщик умер, вышел или отключился: сундуки встают на ближайшую безопасную землю с сохранением груза. `only` - бросить один. */
  private dropChest(p: Player, only?: number) {
    for (const id of only ? [only] : [p.chest2, p.chest]) {
      if (!id) continue;
      this.unhand(p, id);
      const chest = this.chests.find((c) => c.id === id);
      if (!chest) continue;
      const at = this.chestSpot(p.x, p.y, chest);
      chest.by = null;
      chest.x = at.x;
      chest.y = at.y;
      this.chestChanged(chest);
      this.posDirty = true;
    }
  }

  /** Убрать сундук из рук: второй занимает место первого. */
  private unhand(p: Player, id: number) {
    if (p.chest === id) {
      p.chest = p.chest2;
      p.chest2 = 0;
    } else if (p.chest2 === id) p.chest2 = 0;
  }

  /** Сделать сундук на лесопилке: цена со склада, не более CHEST.max на королевство. */
  private craftChest(siteId: number, p: Player): UseResult {
    if (!this.codeUnlocked('i')) return 'locked';
    if (this.chests.length >= CHEST.max) return 'cap';
    const cost: [ResType, number][] = [['wood', CHEST.cost.w], ['iron', CHEST.cost.i]];
    if (!this.canPay(p, cost)) return 'poor';
    const site = SITES[siteId];
    const dir = Math.atan2(p.y - site.y, p.x - site.x);
    const base = { x: site.x + Math.cos(dir) * (SOLID_RADIUS[site.type] + 40), y: site.y + Math.sin(dir) * (SOLID_RADIUS[site.type] + 40) };
    const at = this.chestSpot(base.x, base.y);
    if (!this.chestClear(at.x, at.y)) return 'none';
    this.pay(p, cost);
    const chest: Chest = { id: this.nextChestId++, ...at, cargo: [], by: null, lv: 1 };
    this.chests.push(chest);
    this.chestChanged(chest);
    return 'ok';
  }

  /** Оплата по кодам (в соло дешевле): всё или ничего. */
  private payCodes(p: Player, base: Record<string, number>): boolean {
    return this.spend(p, Object.entries(base).map(([c, n]) => [c, scaled(n, this.solo)] as const));
  }

  private upgradeBoat(p: Player, target: unknown): UseResult {
    if (this.chapter < ADVANCED_CHAPTER || !this.boatBuilt) return 'locked';
    if (this.boatLvl >= BOAT.levels.length) return 'bad';
    if (target !== this.boatLvl + 1) return 'none';
    if (!this.payCodes(p, BOAT.levels[this.boatLvl].cost)) return 'poor';
    this.boatLvl++;
    this.dirty = true;
    this.emit('Bv', this.boatLvl);
    return 'ok';
  }

  /** Колокольчик напарнику: `wear` (надеть/снять), `ring` (показать, где я), `ask` (попросить напарника позвонить). */
  neckBell(uid: string, op: unknown, on?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p?.online) return 'bad';
    const T = this.time;
    const slot = this.slotIndex(p);
    if (op === 'wear') {
      if (!(p.gear & GEAR_BELL) || typeof on !== 'boolean') return 'bad';
      if (p.bellOn === on) return 'ok';
      if (!on) this.endBell(p);
      p.bellOn = on;
      this.dirty = true;
      this.posDirty = true;
      return 'ok';
    }
    if (op === 'ring') {
      if (!(p.gear & GEAR_BELL) || !p.bellOn) return 'locked';
      if (p.deadUntil > 0) return 'bad';
      if (T < p.bellCdAt) return 'cooldown';
      p.bellUntil = T + NECKBELL.activeMs;
      p.bellCdAt = T + NECKBELL.cooldownMs;
      this.emit('Nb', slot, NECKBELL.activeMs, NECKBELL.cooldownMs);
      return 'ok';
    }
    if (op === 'ask') {
      if (!this.players.some((q) => q !== p && q.online)) return 'none';
      if (T < p.askCdAt) return 'cooldown';
      p.askCdAt = T + NECKBELL.askCooldownMs;
      this.emit('Na', slot);
      return 'ok';
    }
    return 'bad';
  }

  /** Погасить активный сигнал (снял колокольчик, вышел). Перезарядка остаётся. */
  private endBell(p: Player) {
    if (p.bellUntil <= this.time) return;
    p.bellUntil = 0;
    this.emit('Nb', this.slotIndex(p), 0, Math.max(0, Math.round(p.bellCdAt - this.time)));
  }

  private bellRows(): [number, number][] {
    return this.players.map((p) => [Math.max(0, Math.round(p.bellUntil - this.time)), Math.max(0, Math.round(p.bellCdAt - this.time))]);
  }

  /** Действия с сундуками: pick/place/put/take/up. Всё в одном тике комнаты: двойного подъёма и дублей груза не бывает. */
  chestAct(uid: string, action: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p?.online || p.deadUntil > 0 || p.flyUntil > 0 || p.boat || p.cart || !Array.isArray(action)) return 'bad';
    switch (action[0]) {
      case 'pick': {
        if (p.chest && (p.chest2 || !this.canCarryTwo(p))) return 'carry';
        const chest = this.chests.find((c) => c.id === action[1]);
        if (!chest) return 'bad';
        if (chest.by) return 'held';
        if (Math.hypot(p.x - chest.x, p.y - chest.y) > CHEST.reach) return 'far';
        chest.by = p.uid;
        if (p.chest) p.chest2 = chest.id;
        else p.chest = chest.id;
        p.guard = false;
        this.cancelFish(p, 0);
        this.chestChanged(chest);
        this.posDirty = true;
        return 'ok';
      }
      case 'place': {
        // без номера ставится последний взятый
        const id = action[1] === undefined ? p.chest2 || p.chest : action[1];
        const chest = this.chests.find((c) => c.id === id && c.by === p.uid);
        if (!chest) return 'bad';
        let spot: { x: number; y: number } | undefined;
        for (const turn of [0, 0.7, -0.7, 1.5, -1.5, Math.PI]) {
          const x = p.x + Math.cos(p.ang + turn) * CHEST.placeDist;
          const y = p.y + Math.sin(p.ang + turn) * CHEST.placeDist;
          if (this.chestClear(x, y, chest)) {
            spot = { x, y };
            break;
          }
        }
        if (!spot) return 'spot';
        chest.by = null;
        chest.x = spot.x;
        chest.y = spot.y;
        this.unhand(p, chest.id);
        this.chestChanged(chest);
        this.posDirty = true;
        return 'ok';
      }
      case 'up': {
        // [`up`, id, следующий уровень]: второй игрок не оплатит тот же переход дважды
        const chest = this.chests.find((c) => c.id === action[1]);
        if (!chest) return 'bad';
        if (chest.by && chest.by !== p.uid) return 'held';
        if (!chest.by && Math.hypot(p.x - chest.x, p.y - chest.y) > CHEST.reach) return 'far';
        if (this.chapter < ADVANCED_CHAPTER) return 'locked';
        if (chest.lv >= CHEST.levels.length) return 'bad';
        if (action[2] !== chest.lv + 1) return 'none';
        if (!this.payCodes(p, CHEST.levels[chest.lv].cost)) return 'poor';
        chest.lv++;
        this.chestChanged(chest);
        return 'ok';
      }
      case 'put':
      case 'take': {
        const chest = this.chests.find((c) => c.id === action[1]);
        if (!chest) return 'bad';
        if (chest.by) return 'held';
        if (Math.hypot(p.x - chest.x, p.y - chest.y) > CHEST.reach) return 'far';
        const put = action[0] === 'put';
        const room = put ? CHEST.levels[chest.lv - 1].cap - chest.cargo.length : this.capacity() - p.carry.length;
        const moved = put
          ? this.moveCodes(p.carry, chest.cargo, action[2], action[3], Math.max(0, room))
          : this.moveCodes(chest.cargo, p.carry, action[2], action[3], Math.max(0, room));
        if (moved < 0) return 'bad';
        if (moved === 0) return room <= 0 ? 'cap' : 'none';
        this.chestChanged(chest);
        this.posDirty = true;
        return 'ok';
      }
      default:
        return 'bad';
    }
  }

  private placeCartRiders(cart: LandCart) {
    for (const p of this.players) {
      if (p.cart === 1) [p.x, p.y] = cartPusherPoint(this.walk, this.sites, cart.x, cart.y, cart.ang);
      else if (p.cart === 2) [p.x, p.y] = [cart.x, cart.y];
    }
    this.posDirty = true;
    this.cartChanged = true;
  }

  private leaveCart(p: Player) {
    const cart = this.cart;
    if (!cart || !p.cart) return;
    if (p.cart === 1) {
      this.cartMoving = false;
      this.cartV = 0;
    }
    p.cart = 0;
    p.pw = 0;
    for (const side of [1, -1]) {
      const x = cart.x - Math.sin(cart.ang) * side * CART.pushOffset;
      const y = cart.y + Math.cos(cart.ang) * side * CART.pushOffset;
      if (!cartPositionClear(this.walk, this.sites, x, y, 0)) continue;
      [p.x, p.y] = [x, y];
      break;
    }
    this.cartChanged = true;
    this.posDirty = true;
    this.dirty = true;
  }

  private stepCart(dt: number, T: number) {
    const cart = this.cart;
    const driver = this.cartDriver();
    if (this.cartMoving) this.cartChanged = true;
    this.cartMoving = false;
    if (!cart || !driver || driver.deadUntil > 0 || driver.stunUntil > T) {
      this.cartV = 0;
      return;
    }
    // отпустил управление (или ввод устарел) - тележка тормозит и докатывается по прежнему направлению
    const live = T - driver.inAt <= KINGDOM.player.inputTimeoutMs && driver.pw > 0;
    const target = live ? KINGDOM.player.speed * driver.speedMul * CART.speedMul * driver.pw : 0;
    const [step, v] = cartPace(this.cartV, target, dt / 1000);
    this.cartV = v;
    if (step <= 0) return;
    const ang = live ? driver.ang : cart.ang;
    const [x, y] = moveCart(this.walk, this.sites, cart.x, cart.y, cart.x + Math.cos(ang) * step, cart.y + Math.sin(ang) * step);
    if (x === cart.x && y === cart.y) {
      this.cartV = 0;
      return;
    }
    cart.ang = Math.atan2(y - cart.y, x - cart.x);
    cart.x = x;
    cart.y = y;
    this.cartMoving = true;
    this.placeCartRiders(cart);
    this.dirty = true;
  }

  /** Лодка строится у причала один раз (максимум одна на королевство). */
  /** Свободное место швартовки (никто не стоит ближе 60); при нехватке - первое. */
  private freeBerth(except?: Boat): { x: number; y: number; ang: number } {
    return BOAT_BERTHS.find((br) => this.berthFree(br, except)) ?? BOAT_BERTHS[0];
  }

  private berthFree(berth: { x: number; y: number }, except?: Boat) {
    return !this.boats.some((b) => {
      if (b === except) return false;
      const destination = b.back?.at(-1);
      return (destination?.x === berth.x && destination.y === berth.y) ||
        Math.hypot(b.x - berth.x, b.y - berth.y) < 60;
    });
  }

  private boatObstacles() {
    return boatObstacles(this.chapter, this.sites[DOCK_SITE].built);
  }

  private restoreBoatPose(x: number, y: number, ang: number) {
    if (!inWater(this.chapter, x, y)) return this.freeBerth();
    const obstacles = this.boatObstacles();
    const r = obstacles.find((rect) => insideRects(x, y, [rect]));
    if (!r) return { x, y, ang };
    // Старые стоянки под новым настилом переносим к свободному швартовочному столбику на той же стороне.
    const pier = r.y0 < PIER.y0 ? PIER : FOX_PIER;
    const berths = pier === PIER ? BOAT_BERTHS : FOX_BERTHS;
    const berth = berths.find((br) => Math.abs(br.y - y) <= 24 &&
      (x === pier.x || Math.sign(br.x - pier.x) === Math.sign(x - pier.x)) && this.berthFree(br));
    if (berth) return berth;
    const adjacent = [
      { x: r.x1 + 2, y, ang: -Math.PI / 2 },
      { x: r.x0 - 2, y, ang: -Math.PI / 2 },
      { x, y: r.y0 - 2, ang: 0 },
      { x, y: r.y1 + 2, ang: 0 },
    ].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    return adjacent.find((q) => boatPositionClear(q.x, q.y, obstacles, this.chapter) && this.berthFree(q)) ?? this.freeBerth();
  }

  /** Оставляем лодку на прежнем берегу, если без старого настила до неё нельзя дотянуться. */
  private migrateRetiredLandingBoat(boat: Boat) {
    const reach = Math.min(BOAT.boardRange, BOAT.shoreRange);
    const [shoreX, shoreY, shoreDist] = this.nearestWalk(boat.x, boat.y);
    const old = RETIRED_LANDING_GEOMETRY.find(({ territory, walk }) =>
      TERRITORIES[territory].chapter <= this.chapter &&
      nearestWalk([walk], boat.x, boat.y)[2] < Math.min(reach, shoreDist));
    if (!old) return;
    if (shoreDist <= reach && territoryAt(shoreX, shoreY) === old.territory) return;

    const [dx, dy] = old.dir;
    const shoreOffset = BOAT_CLEARANCE + 2 - LANDING.len;
    const obstacles = this.boatObstacles();
    const position = [0, -64, 64, -128, 128].map((along) => ({
      x: old.tip.x + dx * shoreOffset - dy * along,
      y: old.tip.y + dy * shoreOffset + dx * along,
    })).find(({ x, y }) => {
      const [sx, sy, d] = this.nearestWalk(x, y);
      return d <= reach && territoryAt(sx, sy) === old.territory &&
        boatPositionClear(x, y, obstacles, this.chapter) && this.berthFree({ x, y }, boat);
    });
    Object.assign(boat, position ?? this.freeBerth(boat));
    this.dirty = true;
  }

  private buildBoat(p: Player): UseResult {
    if (this.boats.filter((b) => b.id !== DINGHY.id).length >= BOATS.max) return 'cap';
    if (this.chapter < 18) return 'locked';
    const cost = Object.entries(BOAT.cost).map(([c, n]) => [c, scaled(n, this.solo)] as [string, number]);
    if (!this.spend(p, cost)) return 'poor';
    const br = this.freeBerth();
    const boat = this.makeBoat(br.x, br.y, br.ang);
    this.boats.push(boat);
    this.dirty = true;
    this.emit('Bb', Math.round(boat.x), Math.round(boat.y), boat.id, this.deg(boat.ang));
    return 'ok';
  }

  boatOf(p: Player): Boat | undefined {
    return p.boat ? this.boats.find((b) => b.id === p.boatId) : undefined;
  }

  private pilotOf(b: Boat): Player | undefined {
    return this.players.find((q) => q.boat === 1 && q.boatId === b.id);
  }

  private crewOf(b: Boat): Player[] {
    return this.players.filter((q) => q.boat > 0 && q.boatId === b.id);
  }

  /** Сесть в лодку / выйти на берег. Выйти можно только у берега: в открытой воде - отказ. */
  boardToggle(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.cart || p.flyUntil > 0) return 'bad';
    if (p.boat) return this.leaveBoat(p);
    if (!this.boatBuilt) return 'locked';
    let best: Boat | undefined;
    let bd = Infinity;
    let full = false;
    for (const b of this.boats) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d > BOAT.boardRange) continue;
      if (this.crewOf(b).length >= 2) {
        full = true;
        continue;
      }
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    if (!best) return full ? 'cap' : 'far';
    this.seat(p, best);
    if (!this.boarded) {
      this.boarded = true;
      this.dirty = true;
    }
    return 'ok';
  }

  private seat(p: Player, b: Boat) {
    p.boat = this.pilotOf(b) ? 2 : 1;
    p.boatId = b.id;
    p.pw = 0;
    p.fish = null;
    p.guard = false;
    b.lostAt = 0;
    b.back = null;
    this.placeAboard(p);
    this.posDirty = true;
    this.emit('Bd', this.slotIndex(p), p.boat, b.id);
  }

  private leaveBoat(p: Player, force = false): UseResult {
    const [bx, by, d] = this.nearestWalk(p.x, p.y);
    if (!force && d > BOAT.shoreRange) return 'far';
    const boat = this.boatOf(p);
    const role = p.boat;
    p.boat = 0;
    p.boatId = 0;
    p.fish = null;
    p.pw = 0;
    if (d <= BOAT.shoreRange * 2) {
      p.x = bx;
      p.y = by;
    }
    this.emit('Bd', this.slotIndex(p), 0, boat?.id ?? 0);
    this.posDirty = true;
    this.dirty = true;
    if (boat) {
      // шлюпка остаётся там, где её оставили
      if (this.crewOf(boat).length === 0 && boat.id !== DINGHY.id) this.moorBoat(boat);
      this.handOver(boat, role);
    }
    return 'ok';
  }

  private moorBoat(boat: Boat) {
    const home = this.sites[DOCK_SITE].built ? BOAT_BERTHS : [];
    const fox = this.chapter >= TERRITORIES[FOX_ISLE.territory].chapter ? FOX_BERTHS : [];
    const berth = [...home, ...fox]
      .filter((br) => Math.hypot(boat.x - br.x, boat.y - br.y) <= 38 && this.berthFree(br, boat))
      .sort((a, b) => Math.hypot(boat.x - a.x, boat.y - a.y) - Math.hypot(boat.x - b.x, boat.y - b.y))[0];
    if (!berth) return;
    Object.assign(boat, berth);
    boat.moved = true;
  }

  /** Пилот ушёл: управление получает пассажир той же лодки; лодка без людей остаётся на месте. */
  private handOver(boat: Boat, role: number) {
    if (role !== 1) return;
    const next = this.players.find((q) => q.boat === 2 && q.boatId === boat.id && q.online);
    if (next) {
      next.boat = 1;
      this.emit('Bd', this.slotIndex(next), 1, boat.id);
    } else {
      this.emit('Bm', Math.round(boat.x), Math.round(boat.y), this.deg(boat.ang), boat.id);
    }
  }

  /** Лодка и люди в ней: пилот в центре, пассажир позади. */
  private placeAboard(p: Player) {
    const boat = this.boatOf(p);
    if (!boat) return;
    const back = p.boat === 2 ? BOAT.passOffset : 0;
    p.x = boat.x - Math.cos(boat.ang) * back;
    p.y = boat.y - Math.sin(boat.ang) * back;
  }

  private stepAboard(p: Player, dt: number, T: number) {
    const boat = this.boatOf(p);
    if (!boat) {
      // лодки нет (сохранение/сбой): игрок выходит на берег, а не зависает в воде
      p.boat = 0;
      p.boatId = 0;
      this.leaveBoatSafe(p);
      return;
    }
    if (p.boat === 1) {
      if (p.pw > 0 && T >= p.stunUntil) {
        // корпус плавно поворачивает по направлению движения, ход - вдоль корпуса
        let da = p.ang - boat.ang;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const turn = Math.min(Math.abs(da), BOAT.turn * (dt / 1000));
        boat.ang += Math.sign(da) * turn;
        const align = Math.max(0.25, Math.cos(Math.min(Math.abs(da), Math.PI / 2)));
        const sp = BOAT.speed * BOAT.levels[this.boatLvl - 1].speedMul * p.pw * align * (dt / 1000);
        const tx = boat.x + Math.cos(boat.ang) * sp;
        const ty = boat.y + Math.sin(boat.ang) * sp;
        const [nx, ny] = boat.id === DINGHY.id ? this.moveDinghy(boat.x, boat.y, tx, ty) : moveBoat(this.boatObstacles(), boat.x, boat.y, tx, ty, this.chapter);
        boat.x = nx;
        boat.y = ny;
        this.posDirty = true;
        if (p.fish) this.cancelFish(p, 0);
      }
    }
    this.placeAboard(p);
  }

  private leaveBoatSafe(p: Player) {
    const [bx, by] = this.nearestWalk(p.x, p.y);
    p.x = bx;
    p.y = by;
    this.posDirty = true;
  }

  /** Потеря связи / выход: место освобождается, пассажир становится пилотом, лодка остаётся где была. */
  private dropSeat(p: Player) {
    if (!p.boat) return;
    const boat = this.boatOf(p);
    const role = p.boat;
    p.boat = 0;
    p.boatId = 0;
    p.fish = null;
    this.emit('Bd', this.slotIndex(p), 0, boat?.id ?? 0);
    if (boat) this.handOver(boat, role);
    this.posDirty = true;
  }

  /** Лодка держится за игроками: живой игрок рядом (или на острове лисиц и на горном острове, откуда без лодки не вернуться) не даёт её забрать. */
  private boatHeld(b: Boat, except?: Player): boolean {
    for (const q of this.players) {
      if (q === except || !q.online || q.deadUntil > 0) continue;
      if (q.boat > 0 && q.boatId === b.id) return true;
      if (!q.boat && (this.onIsle(q) || territoryAt(q.x, q.y) === MOUNTAIN.territory || territoryAt(q.x, q.y) === ANCIENT.territory)) return true;
      if (Math.hypot(q.x - b.x, q.y - b.y) <= BOATS.holdRange) return true;
    }
    return false;
  }

  private atBerth(b: Boat): boolean {
    return BOAT_BERTHS.some((br) => Math.hypot(br.x - b.x, br.y - b.y) <= BOATS.atBerth);
  }

  /** Отправить пустую лодку к причалу по воде; нет корректного маршрута (вне русла) - безопасный перенос. */
  private sendBack(b: Boat) {
    const br = this.freeBerth(b);
    b.lostAt = 0;
    b.moved = true;
    this.dirty = true;
    this.posDirty = true;
    const obstacles = this.boatObstacles();
    if (!boatPositionClear(b.x, b.y, obstacles, this.chapter)) {
      Object.assign(b, br);
      b.back = null;
      this.emit('Bm', Math.round(b.x), Math.round(b.y), this.deg(b.ang), b.id);
      this.emit('Br', b.id, 0);
      return;
    }
    // прямая по воде или путь вокруг островов и мостов; нет пути - безопасный перенос к причалу
    const route = boatPath(this.chapter, obstacles, b.x, b.y, br.x, br.y);
    if (!route) {
      Object.assign(b, br);
      b.back = null;
      this.emit('Bm', Math.round(b.x), Math.round(b.y), this.deg(b.ang), b.id);
      this.emit('Br', b.id, 0);
      return;
    }
    b.back = [...route.slice(0, -1), br];
    this.emit('Br', b.id, 1);
  }

  /** Движение лодок домой по кнопке «Вернуть лодку»; сами брошенные лодки не возвращаются. */
  private stepBoats(dt: number) {
    for (const b of this.boats) {
      if (this.crewOf(b).length > 0) {
        b.lostAt = 0;
        b.back = null;
        continue;
      }
      if (b.back) {
        const target = b.back[0];
        const dx = target.x - b.x;
        const dy = target.y - b.y;
        const d = Math.hypot(dx, dy);
        const step = (BOATS.returnSpeed * dt) / 1000;
        b.moved = true;
        this.posDirty = true;
        if (d <= step) {
          b.x = target.x;
          b.y = target.y;
          b.back.shift();
          if (b.back.length === 0) {
            const br = BOAT_BERTHS.find((q) => q.x === b.x && q.y === b.y);
            b.ang = br?.ang ?? b.ang;
            b.back = null;
            this.dirty = true;
            this.emit('Bm', Math.round(b.x), Math.round(b.y), this.deg(b.ang), b.id);
          }
        } else {
          const want = Math.atan2(dy, dx);
          let da = want - b.ang;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          b.ang += Math.sign(da) * Math.min(Math.abs(da), BOAT.turn * (dt / 1000));
          b.x += (dx / d) * step;
          b.y += (dy / d) * step;
        }
        continue;
      }
      // брошенная лодка остаётся где оставили: домой её возвращает только кнопка у причала (`callBoats`)
      b.lostAt = 0;
    }
  }

  /** Кнопка «Вернуть лодку» у причала: бесплатно возвращает все пустые лодки, которыми никто не пользуется (лимит создания не важен). */
  callBoats(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0) return 'bad';
    let held = false;
    let sent = 0;
    for (const b of this.boats) {
      if (b.id === DINGHY.id || this.crewOf(b).length > 0 || b.back || this.atBerth(b)) continue;
      if (this.boatHeld(b, p)) {
        held = true;
        continue;
      }
      this.sendBack(b);
      sent++;
    }
    if (sent > 0) return 'ok';
    return held ? 'held' : 'none';
  }

  /** Рыбалка: бросок / подсечка / вытащить. Работает с берега, причала и лодки, если вода рядом. */
  fishAct(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.cart || p.flyUntil > 0) return 'bad';
    if (p.chest) return 'carry';
    if (p.fish) {
      if (p.fish.st === 2) return this.hookFish(p);
      this.cancelFish(p, 1);
      return 'ok';
    }
    if (!this.rod) return 'locked';
    if (nearestWater(this.chapter, p.x, p.y).d > FISH.range) return 'far';
    p.fish = { st: 1, at: this.time + FISH.biteMinMs + this.rand() * (FISH.biteMaxMs - FISH.biteMinMs), until: 0, x: p.x, y: p.y };
    this.emit('Fc', this.slotIndex(p));
    return 'ok';
  }

  private cancelFish(p: Player, why: number) {
    if (!p.fish) return;
    p.fish = null;
    this.emit('Fx', this.slotIndex(p), why);
  }

  private hookFish(p: Player): UseResult {
    const cast = p.fish;
    p.fish = null;
    if (cast && !(this.secret.k & SECRET_KEY_FISH) && Math.hypot(cast.x - SECRET.fish.x, cast.y - SECRET.fish.y) <= SECRET.fish.castR) {
      // особое место на реке: удачная подсечка даёт ключ вместо рыбы (без случайности и без места в рюкзаке)
      this.emit('Fx', this.slotIndex(p), 2);
      this.giveKey(SECRET_KEY_FISH, this.slotIndex(p), SECRET.fish.x, SECRET.fish.y);
      return 'ok';
    }
    if (p.carry.length >= this.capacity()) {
      this.emit('Fm', this.slotIndex(p));
      return 'cap';
    }
    let roll = this.rand() * FISH.species.reduce((n, [, w]) => n + w, 0);
    let code: string = FISH.species[0][0];
    for (const [c, w] of FISH.species) {
      roll -= w;
      if (roll <= 0) {
        code = c;
        break;
      }
    }
    p.carry.push(code);
    this.stats.fish++;
    this.statsDirty = true;
    this.dirty = true;
    this.posDirty = true;
    this.emit('Fg', this.slotIndex(p), code);
    return 'ok';
  }

  /** Поклёвки и срыв: по одному простому состоянию на рыбачащего игрока (рыбы не симулируются). */
  private stepFishing(T: number) {
    for (const p of this.players) {
      const f = p.fish;
      if (!f) continue;
      if (!p.online || p.deadUntil > 0 || (!p.boat && Math.hypot(p.x - f.x, p.y - f.y) > FISH.moveCancel)) {
        this.cancelFish(p, 0);
        continue;
      }
      if (f.st === 1 && T >= f.at) {
        f.st = 2;
        f.until = T + FISH.windowMs;
        this.emit('Fb', this.slotIndex(p));
      } else if (f.st === 2 && T >= f.until) {
        p.fish = null;
        this.emit('Fm', this.slotIndex(p));
      }
    }
  }

  /** Сюжетные места: игрок рядом - место найдено один раз (биты), клиент показывает короткое сообщение. */
  private stepClues(T: number) {
    this.clueAt = T + 500;
    for (const c of CLUES) {
      if (c.off || c.chapter > this.chapter || (this.clues >> c.id) & 1) continue;
      if (this.players.some((p) => p.online && p.deadUntil <= 0 && Math.hypot(p.x - c.x, p.y - c.y) <= c.r)) {
        this.clues |= 1 << c.id;
        this.dirty = true;
        this.emit('Cl', c.id);
      }
    }
    this.stepMush(T);
    this.depositSecretReserve();
    if (!this.stats.arr && this.boats.some((b) => this.boatPassengers(b.id) > 0 && Math.hypot(b.x - BOAT_DOCK.x, b.y - BOAT_DOCK.y) <= FERRY.homeRange)) {
      this.stats.arr = 1;
      this.statsDirty = true;
      this.dirty = true;
    }
  }

  // ---------------------------------------------------------------- 1.2, этап 3В: остров лисиц, перевозка, огород, шерсть, грибы
  foxes: Fox[] = [];
  foxCleared = 0;
  /** Главы 23-25: побеждённые звери (биты 1 медведь, 2 король), этапы крепости (FORT_BIT), текущий зверь и снаряды лис. */
  beasts = 0;
  /** Медвежата (этап перед большим медведем, `stepCubs`) побеждены. */
  bearCubsDone = false;
  fort = 0;
  beast: Beast | null = null;
  camps: Camp[] = [];
  private nextCampId = 1;
  private campsDirty = false;
  private campSyncAt = 0;
  foeShots: FoeShot[] = [];
  private nextShotId = 1;
  private nextBeastId = 1;
  private fortReady = false;
  private foxReady = false;
  private foxLive = false;
  private foxSentLive = false;
  private foxSentCount = 0;
  private nextFoxId = 1;
  beds: Bed[] = Array.from({ length: GARDEN.beds }, () => ({ c: 0, soil: 0, g: 0, u: 0, w: 0 }));
  /** Инструменты огорода: 1 мотыга, 2 лейка, 4 ножницы. */
  gtools = 0;
  mushAt: number[] = Array.from({ length: MUSH.count }, () => 0);
  herbAt: number[] = Array.from({ length: HERB.count }, () => 0);
  /** Аптекарская лавка: очередь изготовления, прогресс головы очереди (мс) и готовые лекарства по рецептам (лежат в лавке до получения). */
  apoth: { q: [number, number][]; p: number; d: number[] } = { q: [], p: 0, d: MEDICINES.map(() => 0) };
  private apothSyncAt = 0;
  /** Золотые месторождения: запас по местам `goldSpots()` и время (игровое, мс) возврата следующей единицы (имеет смысл, пока запас неполон). */
  goldRes: number[] = goldSpots().map((s) => s.cap);
  goldAt: number[] = goldSpots().map(() => 0);
  /** Шахта открыта: месторождения области `mine` доступны. Выставляет этап 2б (`setMineOpen`). */
  mineOpen = false;
  /** Плавильня: единиц в очереди, мс прогресса текущей, готовые слитки (лежат в плавильне до получения). */
  smelt = { q: 0, p: 0, d: 0 };
  private smeltSyncAt = 0;
  private herbSpotsCache: { x: number; y: number }[] | null = null;

  private herbSpotsList() {
    return (this.herbSpotsCache ??= herbSpots(this.home.slice(0, this.map.base)));
  }
  private prodN = 0;
  private mushSpotsCache: { x: number; y: number }[] | null = null;

  private mushSpots() {
    return (this.mushSpotsCache ??= mushroomSpots(this.home.slice(0, this.map.base)));
  }

  /** Жители в лодке `id` (без id - во всех лодках). */
  boatPassengers(id?: number): number {
    let n = 0;
    for (const r of this.residents) if (r.st === RES_BOAT && (id === undefined || r.boatId === id)) n++;
    return n;
  }

  /**
   * Назначает места содержания увезённым, у кого их нет (по кругу, в порядке id; крепость - каждый пятый).
   * Клиент не рисует пленницу без места и не даёт открыть клетку, поэтому назначенное сразу отправляется событием `Rc` [id, место, ...].
   */
  private assignCells() {
    if (this.chapter >= 24) {
      this.splitFort();
      return;
    }
    const waiting = this.residents.filter((x) => x.st === RES_FOX && x.cell === 0).sort((a, b) => a.id - b.id);
    if (!waiting.length) return;
    let n = this.residents.filter((r) => r.st === RES_FOX && r.cell > 0).length;
    for (const r of waiting) {
      r.cell = FOX_ISLE.cells[n % FOX_ISLE.cells.length];
      n++;
    }
    this.sendCells(waiting);
  }

  private sendCells(list: Resident[]) {
    this.dirty = true;
    this.emit('Rc', ...list.flatMap((r) => [r.id, r.cell]));
  }

  /** Земли лисиц: остров лисиц, лес и крепость (территории 7-9). Новые территории (горный остров) к ним не относятся. */
  private onFoxLands(t: number): boolean {
    return t >= FOX_ISLE.territory && t <= FORT.territory;
  }

  private onIsle(p: Player): boolean {
    return p.online && p.deadUntil <= 0 && !p.boat && this.onFoxLands(territoryAt(p.x, p.y));
  }

  private foxInit() {
    this.foxReady = true;
    this.assignCells();
    for (const d of FOX_ISLE.foxes) {
      if (d.zone >= 0 && (this.foxCleared >> d.zone) & 1) continue;
      const hp = Math.max(1, Math.ceil(FOX_ISLE.hp[d.kind] * (this.solo ? FOX_ISLE.hpSolo : 1)));
      this.foxes.push({ id: this.nextFoxId++, kind: d.kind, zone: d.zone, x: d.x, y: d.y, hx: d.x, hy: d.y, hp, maxHp: hp, atkAt: 0, target: -1 });
    }
    this.dirty = true;
  }

  /** Лисы-враги: считаются, только пока на острове есть игрок. Стражники стоят на посту, патруль ходит по кругу; все возвращаются домой, если игрок ушёл далеко. */
  private stepFoxes(dt: number, T: number) {
    const here = this.players.filter((p) => this.onIsle(p));
    this.foxLive = here.length > 0 && this.foxes.length > 0;
    if (this.chapter >= 19 && !this.foxReady && here.length && !(this.beasts & 2)) this.foxInit();
    if (this.chapter >= 24 && !this.fortReady && here.some((p) => territoryAt(p.x, p.y) === FORT.territory)) this.fortInit();
    if (!this.foxLive) return;
    const sp = (FOX_ISLE.speed * dt) / 1000;
    for (const f of this.foxes) {
      if (f.kind === 6) {
        this.stepArcher(f, here, T, dt, sp);
        continue;
      }
      const elite = f.kind === 7;
      let tgt: Player | null = null;
      let td: number = f.kind === 4 ? 120 : (f.aggro ?? FOX_ISLE.aggro);
      for (const p of here) {
        const d = Math.hypot(p.x - f.x, p.y - f.y);
        if (d < td && Math.hypot(p.x - f.hx, p.y - f.hy) <= FOX_ISLE.leash) {
          td = d;
          tgt = p;
        }
      }
      if (elite && f.dash) {
        if (this.stepFoxDash(f, here, T, dt)) continue;
      }
      let gx: number;
      let gy: number;
      if (tgt) {
        f.target = this.slotIndex(tgt);
        f.face = Math.atan2(tgt.y - f.y, tgt.x - f.x);
        gx = tgt.x;
        gy = tgt.y;
        const E = FOX_FORT.elite;
        if (elite && !f.dash && T >= (f.dashAt ?? 0) && td > 90 && td < E.dashDist + 40) {
          const ux = (tgt.x - f.x) / td;
          const uy = (tgt.y - f.y) / td;
          f.dash = { goAt: T + E.dashTelegraphMs, until: T + E.dashTelegraphMs + E.dashMs, tx: f.x + ux * E.dashDist, ty: f.y + uy * E.dashDist, hit: [] };
          this.emit('Zd', Math.round(f.x), Math.round(f.y), Math.round(f.x + ux * E.dashDist), Math.round(f.y + uy * E.dashDist), E.dashTelegraphMs);
          continue;
        }
        if (td <= FOX_ISLE.hitRange && T >= f.atkAt) {
          f.atkAt = T + (elite ? FOX_FORT.elite.hitEveryMs : FOX_ISLE.hitEveryMs);
          this.emit('Fh', f.id, f.target);
          this.hurtPlayer(tgt, elite ? FOX_FORT.elite.dmg : FOX_ISLE.dmg, T, f.x, f.y);
        }
      } else {
        f.target = -1;
        f.hp = Math.min(f.maxHp, f.hp + dt / 3000);
        const wander = f.kind === 2 ? 1 : 0;
        gx = f.hx + wander * Math.sin(T / 3500 + f.id) * 70;
        gy = f.hy + wander * Math.cos(T / 4200 + f.id * 1.7) * 50;
      }
      const d = Math.hypot(gx - f.x, gy - f.y);
      if (d > (tgt ? FOX_ISLE.hitRange - 6 : 4)) {
        const st = Math.min(d - (tgt ? FOX_ISLE.hitRange - 8 : 0), sp * (elite ? FOX_FORT.elite.speedMul : 1));
        if (st > 0) {
          if (!tgt) f.face = Math.atan2(gy - f.y, gx - f.x);
          [f.x, f.y] = moveWithin(this.walk, f.x, f.y, f.x + ((gx - f.x) / d) * st, f.y + ((gy - f.y) / d) * st);
        }
      }
    }
  }

  /** Рывок элитной охраны: предупреждение (Zd уже отправлено), затем быстрый бросок по прямой с уроном каждому один раз. Возвращает true, пока рывок идёт. */
  private stepFoxDash(f: Fox, here: Player[], T: number, dt: number): boolean {
    const d = f.dash!;
    const E = FOX_FORT.elite;
    if (T < d.goAt) return true;
    if (T < d.until) {
      const dx = d.tx - f.x;
      const dy = d.ty - f.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = Math.min(dist, (E.dashDist / (E.dashMs / 1000)) * (dt / 1000));
      f.face = Math.atan2(dy, dx);
      [f.x, f.y] = moveWithin(this.walk, f.x, f.y, f.x + (dx / dist) * step, f.y + (dy / dist) * step);
      for (const p of here) {
        const slot = this.slotIndex(p);
        if (!d.hit.includes(slot) && Math.hypot(p.x - f.x, p.y - f.y) <= E.dashWidth) {
          d.hit.push(slot);
          this.emit('Fh', f.id, slot);
          this.hurtPlayer(p, E.dmg, T, f.x, f.y, true);
        }
      }
      return true;
    }
    f.dash = null;
    f.dashAt = T + E.dashEveryMs;
    f.atkAt = Math.max(f.atkAt, T + 600);
    return false;
  }

  /** Лучник: держит дистанцию, целится (линия предупреждения), стреляет вдоль линии; при ранении цель не теряет. */
  private stepArcher(f: Fox, here: Player[], T: number, dt: number, sp: number) {
    const A = FOX_FORT.archer;
    let tgt: Player | null = null;
    let td: number = f.aggro ?? A.max;
    for (const p of here) {
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < td && Math.hypot(p.x - f.hx, p.y - f.hy) <= FOX_ISLE.leash + 140) {
        td = d;
        tgt = p;
      }
    }
    if (!tgt) {
      f.target = -1;
      f.aim = null;
      f.hp = Math.min(f.maxHp, f.hp + dt / 3000);
      const d = Math.hypot(f.hx - f.x, f.hy - f.y);
      if (d > 4) [f.x, f.y] = moveWithin(this.walk, f.x, f.y, f.x + ((f.hx - f.x) / d) * Math.min(d, sp), f.y + ((f.hy - f.y) / d) * Math.min(d, sp));
      return;
    }
    f.target = this.slotIndex(tgt);
    if (f.aim) {
      if (T < f.aim.at) return;
      const ang = f.aim.ang;
      f.aim = null;
      f.atkAt = T + A.everyMs;
      this.fireShot(f.x, f.y, ang, A.speed, A.range, A.dmg, 1);
      return;
    }
    f.face = Math.atan2(tgt.y - f.y, tgt.x - f.x);
    if (T >= f.atkAt && td <= A.max) {
      f.aim = { at: T + A.aimMs, ang: f.face };
      this.emit('Zd', Math.round(f.x), Math.round(f.y), Math.round(f.x + Math.cos(f.face) * A.range), Math.round(f.y + Math.sin(f.face) * A.range), A.aimMs);
      return;
    }
    const dir = td < A.min ? -1 : td > A.max * 0.85 ? 1 : 0;
    if (dir !== 0) {
      const ux = (tgt.x - f.x) / (td || 1);
      const uy = (tgt.y - f.y) / (td || 1);
      [f.x, f.y] = moveWithin(this.walk, f.x, f.y, f.x + ux * sp * dir, f.y + uy * sp * dir);
    }
  }

  /** Снаряд лис: клиент считает полёт сам (линейно), попадание решает сервер. */
  private fireShot(x: number, y: number, ang: number, speed: number, range: number, dmg: number, kind: number) {
    const id = this.nextShotId++;
    this.foeShots.push({ id, x, y, ang, speed, left: range, dmg, kind });
    this.emit('Yj', id, Math.round(x), Math.round(y), Math.round(ang * 100) / 100, speed, range, kind);
  }

  private stepFoeShots(dt: number, T: number) {
    if (this.foeShots.length === 0) return;
    const keep: FoeShot[] = [];
    for (const a of this.foeShots) {
      const step = Math.min(a.left, (a.speed * dt) / 1000);
      const x1 = a.x + Math.cos(a.ang) * step;
      const y1 = a.y + Math.sin(a.ang) * step;
      let hit: Player | null = null;
      let tBest = 2;
      for (const p of this.players) {
        if (!p.online || p.deadUntil > 0 || p.boat) continue;
        const t = this.segCircle(a.x, a.y, x1, y1, p.x, p.y, KINGDOM.player.radius + FOE_SHOT_RADIUS * 0.6);
        if (t !== null && t < tBest) {
          tBest = t;
          hit = p;
        }
      }
      if (hit) {
        this.emit('Yx', a.id, Math.round(a.x + (x1 - a.x) * Math.min(1, tBest)), Math.round(a.y + (y1 - a.y) * Math.min(1, tBest)), 2);
        this.hurtPlayer(hit, a.dmg, T, a.x, a.y);
        continue;
      }
      if (!insideRects(x1, y1, this.walk) || a.left - step <= 0.5) {
        this.emit('Yx', a.id, Math.round(x1), Math.round(y1), 0);
        continue;
      }
      a.x = x1;
      a.y = y1;
      a.left -= step;
      keep.push(a);
    }
    this.foeShots = keep;
  }

  /** Урон игроку не от волка (лисы): та же жизнь, оглушение, отбрасывание и смерть. */
  private hurtPlayer(p: Player, dmg: number, T: number, fx: number, fy: number, special = false, stunMs: number = KINGDOM.player.biteStunMs) {
    if (p.deadUntil > 0 || T < p.invulnUntil || this.god.has(p.uid) || this.riding(p) || this.airborne(p) || this.winter.holds(this.slotIndex(p))) return;
    this.stopAct(p);
    const C = KINGDOM.player;
    if (p.templeArmor && dmg > 1 && interiorAt(p.x, p.y) === TEMPLE_ZONE) dmg--;
    const blocked = this.shieldTake(p, dmg, fx, fy, special);
    p.hp = Math.max(0, p.hp - this.armorTake(p, blocked ?? dmg));
    // щит, погасивший весь удар, неуязвимости не даёт
    if (blocked !== 0) p.invulnUntil = T + C.invulnMs;
    p.hurtAt = T;
    p.regenAt = T + C.regenCalmMs;
    this.dirty = true;
    this.posDirty = true;
    if (blocked !== null && p.hp > 0) return;
    if (p.hp === 0) {
      this.die(p, T);
      return;
    }
    p.stunUntil = T + stunMs;
    const d = Math.hypot(p.x - fx, p.y - fy) || 1;
    if (p.cart) return;
    [p.x, p.y] = moveWithin(this.walk, p.x, p.y, p.x + ((p.x - fx) / d) * C.biteKnockback, p.y + ((p.y - fy) / d) * C.biteKnockback);
  }

  private killFox(f: Fox) {
    this.foxes = this.foxes.filter((x) => x !== f);
    this.emit('Fk', f.id);
    this.dirty = true;
    if (f.zone >= 0 && f.zone <= 2 && !this.foxes.some((x) => x.zone === f.zone) && !((this.foxCleared >> f.zone) & 1)) {
      this.foxCleared |= 1 << f.zone;
      this.emit('Zc', f.zone);
      this.statsDirty = true;
      if (f.zone === 2) this.fort |= FORT_BIT.yard;
    }
  }

  private zonesCleared(): number {
    return ((this.foxCleared & 1) + ((this.foxCleared >> 1) & 1)) | 0;
  }

  // ---------------------------------------------------------------- костёр, казан, приготовление пищи

  private campOf(id: unknown): Camp | undefined {
    return typeof id === 'number' ? this.camps.find((c) => c.id === id) : undefined;
  }

  private campRows(): (number | string)[][] {
    return this.camps.map((c) => [c.id, Math.round(c.x), Math.round(c.y), c.lit ? 1 : 0, Math.round(c.fuel), c.pot ? 1 : 0, c.cook ? c.cook.recipe : -1, c.cook ? Math.round(c.cook.ms) : 0, c.ready.join('')]);
  }

  /** Подходит ли место: костёр не твёрдый, но не должен стоять на дорогах, причалах, мостах, зданиях и сюжетных местах. */
  private campSpotOk(x: number, y: number, campGap: number = CAMP.minGap): boolean {
    if (interiorAt(x, y) >= 0 || (this.winter.on('tree') && inPlaza(x, y, 20)) || (this.winter.on('fair') && inFair(x, y, 20))) return false;
    for (const [dx, dy] of [[0, 0], [26, 0], [-26, 0], [0, 26], [0, -26]]) if (!insideRects(x + dx, y + dy, this.walk)) return false;
    for (let i = 0; i < SITES.length; i++) if (Math.hypot(x - SITES[i].x, y - SITES[i].y) < SOLID_RADIUS[SITES[i].type] + CAMP.clear.site) return false;
    for (const t of TERRITORIES) {
      if (!t.bridge) continue;
      const b = t.bridge.rect;
      const m = CAMP.clear.bridge;
      if (x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m) return false;
    }
    for (const pr of [PIER, FOX_PIER]) {
      const m = CAMP.clear.pier;
      if (Math.abs(x - pr.x) < pr.half + m && y > pr.y0 - m && y < pr.y1 + m) return false;
    }
    for (const b of [...BOAT_BERTHS, ...FOX_BERTHS]) if (Math.hypot(x - b.x, y - b.y) < CAMP.clear.berth) return false;
    if (Math.hypot(x - FOX_ISLE.safe.x, y - FOX_ISLE.safe.y) < FOX_ISLE.safe.r + 30) return false;
    for (const z of [...FOX_ISLE.zones, FOX_ISLE.fortress]) if (Math.hypot(x - z.x, y - z.y) < z.r + 40) return false;
    const terr = territoryAt(x, y);
    if (terr === FORT.territory) return false;
    if (Math.hypot(x - FOREST.cave.x, y - FOREST.cave.y) < CAMP.clear.cave) return false;
    if (terr === FOREST.territory) {
      for (let i = 0; i + 1 < FOREST_TRAIL.length; i++) {
        const [ax, ay] = FOREST_TRAIL[i];
        const [bx, by] = FOREST_TRAIL[i + 1];
        const dx = bx - ax;
        const dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < 70) return false;
      }
    }
    for (const c of this.camps) if (Math.hypot(x - c.x, y - c.y) < campGap) return false;
    return true;
  }

  private readonly weather: KingdomWeather;
  private bellReadyAt = 0;

  private ringBell(p: Player): UseResult {
    if (p.boat || p.cart || interiorAt(p.x, p.y) >= 0) return 'bad';
    if (this.time < this.bellReadyAt) return 'cooldown';
    this.bellReadyAt = this.time + BELL_COOLDOWN;
    this.dirty = true;
    this.emit('Ql', this.slotIndex(p), this.time);
    return 'ok';
  }

  readonly benches: Bench[] = [];
  private nextBenchId = 1;

  /** Место для снеговика: вне зданий и стройплощадок, мостов, причалов, воды, дорог и грядок, не в дереве и не в чужой вещи. */
  private manSpotOk(x: number, y: number): boolean {
    if (!this.campSpotOk(x, y, 60)) return false;
    const island = TERRITORIES.find((t) => insideRects(x, y, [t.rect]));
    if (!island || inWater(this.chapter, x, y) || onRoad(x, y) || (island.id === 0 && onGarden(x, y, 40))) return false;
    const near = (q: { x: number; y: number }, r: number) => Math.hypot(x - q.x, y - q.y) < r;
    if (this.map.nodes.some((q) => !q.cleared && near(q, q.kind === 'tree' ? 40 : 30))) return false;
    if (this.chests.some((q) => near(q, 45)) || (this.cart && near(this.cart, 60))) return false;
    return ![...this.benches, ...this.swings].some((b) => near({ x: b[1], y: b[2] }, 60));
  }

  private benchSpotOk(x: number, y: number, ignore?: Bench): boolean {
    const R = BENCH.radius;
    if (!this.campSpotOk(x, y, 78)) return false;
    const island = TERRITORIES.find(t => insideRects(x, y, [t.rect]));
    if (!island) return false;
    for (const dx of [-R, 0, R]) {
      for (const dy of [-R, 0, R]) {
        if (!insideRects(x + dx, y + dy, [island.rect]) || inWater(this.chapter, x + dx, y + dy)) return false;
      }
    }
    if (openLandings(this.chapter).some(l => {
      const d = landingGeom(l).deck;
      return x >= d.x0 - R && x <= d.x1 + R && y >= d.y0 - R && y <= d.y1 + R;
    })) return false;
    const near = (q: { x: number; y: number }, r: number) => Math.hypot(x - q.x, y - q.y) < r;
    if (near(SPAWN, 90) || CLUES.some(q => near(q, q.r + R)) ||
      [MINE_ENTRANCE, TEMPLE_ENTRANCE, SECRET.gate, HEN.king, ANCIENT.altar, ANCIENT.machine,
        ...ANCIENT.points, ...ANCIENT.rubble, ...ANCIENT.gears].some(q => near(q, q.r + R)) ||
      [SECRET.tree, SECRET.rock, ...ANCIENT.tablets, ...ANCIENT.discs.at, ...ANCIENT.plates.at, ...HEN.repairs].some(q => near(q, R + 40))) return false;
    if (this.map.nodes.some(q => near(q, R + (q.kind === 'tree' ? 32 : 18)))) return false;
    if (this.chests.some(q => near(q, R + CHEST.radius)) || (this.cart && near(this.cart, R + 45))) return false;
    if (this.swings.some(b => near({ x: b[1], y: b[2] }, R * 2))) return false;
    return !this.benches.some(b => b !== ignore && near({ x: b[1], y: b[2] }, R * 2));
  }

  private benchOp(p: Player, op: string, id: unknown, rotation: unknown): UseResult {
    if (op === 'benchStand') {
      if (p.sit < 0) this.standUp(p);
      return 'ok';
    }
    if (p.fish || p.chest || p.guard || this.time < p.stunUntil || interiorAt(p.x, p.y) >= 0) return 'bad';
    if (!this.sites[SAWMILL_SITE].built) return 'locked';
    const b = this.benches.find(q => q[0] === id);
    if (op !== 'benchBuild' && !b) return 'bad';
    if (b && Math.hypot(b[1] - p.x, b[2] - p.y) > BENCH.reach) return 'far';
    if (op === 'benchSit' && b) {
      if (p.sit === -b[0]) return 'ok';
      const angle = b[3] * Math.PI / 2;
      const seat = this.slotIndex(p) === 0 ? -23 : 23;
      p.x = b[1] + Math.cos(angle) * seat;
      p.y = b[2] + Math.sin(angle) * seat;
      p.ang = angle + Math.PI / 2;
      p.pw = 0;
      p.sit = -b[0];
      this.posDirty = true;
      this.emit('Ks', this.slotIndex(p), p.sit);
      return 'ok';
    }
    if (p.sit) return 'bad';
    if (b && this.players.some(q => q.online && q.sit === -b[0])) return 'held';
    if (op === 'benchRemove' && b) {
      this.benches.splice(this.benches.indexOf(b), 1);
      this.emit('Qr', b[0]);
      this.dirty = true;
      return 'ok';
    }
    if (op !== 'benchBuild' && op !== 'benchMove') return 'bad';
    if (typeof rotation !== 'number' || !Number.isInteger(rotation) || rotation < 0 || rotation > 3) return 'bad';
    if (op === 'benchBuild' && id !== 0) return 'bad';
    if (!b && this.benches.length >= BENCH.max) return 'cap';
    if (!b && !this.canSpend(p, [['w', BENCH.cost]])) return 'poor';
    const x = Math.round(p.x + Math.cos(p.ang) * BENCH.ahead);
    const y = Math.round(p.y + Math.sin(p.ang) * BENCH.ahead);
    if (!this.benchSpotOk(x, y, b)) return 'closed';
    const next: Bench = [b?.[0] ?? this.nextBenchId++, x, y, rotation];
    if (b) this.benches[this.benches.indexOf(b)] = next;
    else {
      this.spend(p, [['w', BENCH.cost]]);
      this.benches.push(next);
    }
    this.emit('Qb', ...next, this.slotIndex(p));
    this.dirty = true;
    return 'ok';
  }

  // ---------------------------------------------------------------- развлечения: качели, танец, музыка, ковёр

  readonly swings: Swing[] = [];
  readonly winter: Winter = new Winter(this.winterHost());
  private nextSwingId = 1;
  private carpet: Carpet | null = null;

  /** Покупки и наряд игрока (из аккаунта). `readyAt` - настенное время восстановления ковра. */
  setFun(uid: string, own: number, wear: number, premium: boolean, readyAt: number) {
    const p = this.players[this.slotOf(uid)];
    if (!p) return;
    p.funOwn = own;
    p.wear = wear;
    p.premium = premium;
    p.carpetReadyAt = Math.max(p.carpetReadyAt ?? 0, readyAt);
    // Premium закончился в полёте - безопасная посадка
    const c = this.carpet;
    if (!premium && c?.owner === uid) {
      if (c.phase === 1) this.carpetDismount(c);
      else if (c.phase < 4) this.carpetDescend(c);
    }
  }

  private owns(p: Player, id: FunId) {
    return ((p.funOwn ?? 0) & funBit(id)) !== 0;
  }

  private funView() {
    const T = this.time;
    const c = this.carpet;
    return {
      acts: this.players.flatMap((p, i) => (p.act ? [[i, p.act.k, p.act.tune, Math.round(T - p.act.at)]] : [])),
      swing: this.players.flatMap((p, i) => (p.sit <= -SWING_SIT ? [[i, -p.sit - SWING_SIT, p.amp ?? 1]] : [])),
      carpet: c ? this.carpetRow(c) : undefined,
      own: this.players.map((p) => p.funOwn ?? 0),
      premium: this.players.map((p) => p.premium === true),
      cd: this.players.map((p) => Math.max(0, (p.carpetReadyAt ?? 0) - this.wallNow())),
    };
  }

  // ----- качели (ставятся и переносятся по тем же правилам, что скамейки)

  private swingOp(p: Player, op: string, a: unknown, b: unknown): UseResult {
    const mine = p.sit <= -SWING_SIT;
    if (op === 'swingStand') {
      if (mine) this.standUp(p);
      return 'ok';
    }
    if (op === 'swingAmp') {
      if (!mine || (a !== 1 && a !== -1)) return 'bad';
      p.amp = Math.max(0, Math.min(SWING.maxAmp, (p.amp ?? 1) + a));
      this.emit('Vc', this.slotIndex(p), -p.sit - SWING_SIT, p.amp);
      return 'ok';
    }
    if (p.fish || p.chest || p.guard || this.time < p.stunUntil || interiorAt(p.x, p.y) >= 0) return 'bad';
    const s = this.swings.find((q) => q[0] === a);
    if (op !== 'swingBuild' && !s) return 'bad';
    if (s && Math.hypot(s[1] - p.x, s[2] - p.y) > SWING.reach) return 'far';
    const taken = (seat: number) => this.players.some((q) => q !== p && q.online && s && q.sit === -(SWING_SIT + s[0]) && this.slotIndex(q) === seat);
    if (op === 'swingSit' && s) {
      const slot = this.slotIndex(p);
      if (taken(slot)) return 'held';
      this.stopAct(p);
      const seat = slot === 0 ? -SWING.seat : SWING.seat;
      p.x = s[1] + (s[3] ? 0 : seat);
      p.y = s[2] + (s[3] ? seat : 0);
      p.ang = s[3] ? 0 : Math.PI / 2;
      p.pw = 0;
      p.amp = 1;
      p.sit = -(SWING_SIT + s[0]);
      this.posDirty = true;
      this.emit('Ks', slot, p.sit);
      this.emit('Vc', slot, s[0], p.amp);
      return 'ok';
    }
    if (p.sit) return 'bad';
    if (s && this.players.some((q) => q.online && q.sit === -(SWING_SIT + s[0]))) return 'held';
    if (op === 'swingRemove' && s) {
      this.swings.splice(this.swings.indexOf(s), 1);
      this.emit('Vd', s[0]);
      this.dirty = true;
      return 'ok';
    }
    if (op !== 'swingBuild' && op !== 'swingMove') return 'bad';
    if (op === 'swingBuild') {
      // чертёж куплен за рубины один раз; каждая постройка стоит только дерева
      if (a !== 0 || !this.owns(p, 'swing')) return 'locked';
      if (this.swings.length >= SWING.max) return 'cap';
      if (!this.canSpend(p, [['w', SWING.cost]])) return 'poor';
    }
    if (b !== 0 && b !== 1) return 'bad';
    const x = Math.round(p.x + Math.cos(p.ang) * SWING.ahead);
    const y = Math.round(p.y + Math.sin(p.ang) * SWING.ahead);
    const others = this.swings.filter((q) => q !== s);
    const saved = this.swings.splice(0, this.swings.length); // проверка места без самих переносимых качелей
    const free = this.benchSpotOk(x, y) && !others.some((q) => Math.hypot(q[1] - x, q[2] - y) < SWING.gap);
    this.swings.push(...saved);
    if (!free) return 'closed';
    const next: Swing = [s?.[0] ?? this.nextSwingId++, x, y, b];
    if (s) this.swings[this.swings.indexOf(s)] = next;
    else {
      this.spend(p, [['w', SWING.cost]]);
      this.swings.push(next);
    }
    this.emit('Fw', ...next);
    this.dirty = true;
    return 'ok';
  }

  // ----- танец и музыка: синхронизируется только состояние и время начала, звук играет клиент

  act(uid: string, kind: unknown, tune: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || typeof kind !== 'number') return 'bad';
    if (kind === 0) {
      this.stopAct(p);
      return 'ok';
    }
    const id: FunId | null = kind === ACT.dance ? 'dance' : kind === ACT.guitar ? 'guitar' : kind === ACT.flute ? 'flute' : null;
    if (!id) return 'bad';
    if (!this.owns(p, id)) return 'locked';
    if (p.deadUntil > 0 || p.flyUntil > 0 || p.boat || p.cart || p.fish || this.time < p.stunUntil || (kind === ACT.dance && p.sit) || p.sit <= -SWING_SIT) return 'bad';
    const T = this.time;
    let song = typeof tune === 'number' && Number.isInteger(tune) && tune >= 0 && tune < MUSIC.tunes ? tune : 0;
    let at = T;
    if (kind !== ACT.dance) {
      // второй музыкант подхватывает ту же мелодию с ближайшего такта
      const lead = this.players.find((q) => q !== p && q.online && q.act && q.act.k !== ACT.dance && Math.hypot(q.x - p.x, q.y - p.y) <= MUSIC.joinRange);
      if (lead?.act) {
        song = lead.act.tune;
        at = lead.act.at + Math.ceil((T - lead.act.at) / MUSIC.barMs) * MUSIC.barMs;
      }
    }
    p.pw = 0;
    p.guard = false;
    p.act = { k: kind, tune: song, at };
    this.emit('Vb', slot, kind, song, Math.round(T - at));
    return 'ok';
  }

  private stopAct(p: Player) {
    if (!p.act) return;
    p.act = undefined;
    this.emit('Vb', this.slotIndex(p), 0, 0, 0);
  }

  // ----- ковёр-самолёт: один серверный объект с двумя пассажирами

  private riding(p: Player): boolean {
    const c = this.carpet;
    return !!c && (c.owner === p.uid || c.guest === p.uid);
  }

  private carpetRow(c: Carpet): number[] {
    const left = c.phase === 1 ? c.until - this.time : c.phase >= 4 ? 0 : c.end - this.time;
    return [this.slotOf(c.owner), this.slotOf(c.guest), this.slotOf(c.pilot), Math.round(c.x), Math.round(c.y), this.deg(c.ang), c.phase, Math.max(0, Math.round(left)), c.ask ? 1 : 0];
  }

  /** Может ли овечка прямо сейчас сесть на ковёр. */
  private carpetReady(p: Player): boolean {
    return p.online && p.deadUntil <= 0 && p.flyUntil <= 0 && !this.winter.holds(this.slotIndex(p)) && !p.boat && !p.cart && !p.deck && !p.sit && !p.chest && !p.fish && this.time >= p.stunUntil && interiorAt(p.x, p.y) < 0;
  }

  /** Посадка только на открытую землю вне зданий. */
  private landingOk(x: number, y: number): boolean {
    if (interiorAt(x, y) >= 0) return false;
    for (const [dx, dy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) if (!insideRects(x + dx, y + dy, this.walk)) return false;
    return SITES.every((site, i) => !this.sites[i].built || Math.hypot(x - site.x, y - site.y) >= SOLID_RADIUS[site.type] + 24);
  }

  private landingSpot(x: number, y: number): [number, number] | null {
    if (this.landingOk(x, y)) return [x, y];
    for (let r = 40; r <= 1600; r += 40) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (this.landingOk(nx, ny)) return [nx, ny];
      }
    }
    return null;
  }

  carpetAct(uid: string, op: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return 'bad';
    const c = this.carpet;
    const T = this.time;
    if (op === 'call') {
      if (c) return 'busy';
      if (!p.premium) return 'locked';
      if (this.wallNow() < (p.carpetReadyAt ?? 0)) return 'cooldown';
      if (!this.carpetReady(p)) return 'bad';
      const spot = this.landingSpot(p.x, p.y);
      if (!spot || Math.hypot(spot[0] - p.x, spot[1] - p.y) > CARPET.near) return 'closed';
      this.carpet = { owner: uid, guest: '', pilot: uid, x: spot[0], y: spot[1], ang: p.ang, vx: 0, vy: 0, phase: 1, at: T, until: T + CARPET.inviteMs, end: 0, to: spot, from: spot, ask: false };
      this.boardCarpet(this.carpet, p);
      this.emit('Va', ...this.carpetRow(this.carpet));
      return 'ok';
    }
    if (!c) return 'none';
    if (op === 'join') {
      // второе место: садятся, пока ковёр стоит на земле
      if (c.phase !== 1 || c.guest || c.owner === uid) return 'bad';
      if (!this.carpetReady(p)) return 'bad';
      if (Math.hypot(c.x - p.x, c.y - p.y) > CARPET.near) return 'far';
      c.guest = uid;
      this.boardCarpet(c, p);
      this.emit('Va', ...this.carpetRow(c));
      return 'ok';
    }
    if (c.owner !== uid && c.guest !== uid) return 'none';
    switch (op) {
      case 'takeoff': {
        if (c.phase !== 1 || c.pilot !== uid) return 'bad';
        c.phase = 2;
        c.at = T;
        // после посадки остаётся недолётанное время: перезарядка уже записана на первом взлёте
        const first = c.end <= 0;
        c.end = T + CARPET.riseMs + (first ? CARPET.durationMs : c.end);
        if (first) {
          const owner = this.players[this.slotOf(c.owner)];
          if (owner) this.carpetCooldown(owner, CARPET.durationMs + CARPET.cooldownMs);
        }
        break;
      }
      case 'swap':
        // поменяться местами можно только на земле
        if (c.phase !== 1 || !c.guest) return 'bad';
        c.pilot = c.pilot === c.owner ? c.guest : c.owner;
        c.ask = false;
        break;
      case 'decline':
      case 'off':
        if (c.phase !== 1) return 'bad';
        if (c.guest === uid) this.unboardCarpet(c);
        else return this.carpetDismount(c), 'ok';
        break;
      case 'land':
        if (c.phase === 1) return this.carpetAct(uid, 'off');
        if (c.phase > 3) return 'ok';
        this.carpetDescend(c);
        break;
      case 'pass':
        if (c.phase !== 3 || c.pilot !== uid || !c.guest) return 'bad';
        c.ask = true;
        break;
      case 'accept':
        if (c.phase !== 3 || !c.ask || c.pilot === uid) return 'bad';
        c.pilot = uid;
        c.ask = false;
        break;
      case 'deny':
        c.ask = false;
        break;
      default:
        return 'bad';
    }
    this.emit('Va', ...this.carpetRow(c));
    return 'ok';
  }

  /** Посадить на ковёр: в полёте все запреты действуют через flyUntil. */
  private boardCarpet(c: Carpet, p: Player) {
    this.stopAct(p);
    this.endBell(p);
    p.pw = 0;
    p.guard = false;
    p.flyUntil = Number.MAX_SAFE_INTEGER;
    p.x = c.x + (p.uid === c.owner ? -CARPET.seat : CARPET.seat);
    p.y = c.y;
    this.posDirty = true;
  }

  /** Поставить овечку на землю рядом с ковром. */
  private stepOff(p: Player, spot: [number, number], side: number) {
    p.flyUntil = 0;
    p.pw = 0;
    const x = spot[0] + side * CARPET.seat;
    [p.x, p.y] = insideRects(x, spot[1], this.walk) ? [x, spot[1]] : spot;
    this.posDirty = true;
    this.dirty = true;
  }

  /** Убрать пассажира (не хозяина) с ковра. */
  private unboardCarpet(c: Carpet) {
    const guest = this.players[this.slotOf(c.guest)];
    if (guest) this.stepOff(guest, this.landingSpot(c.x, c.y) ?? c.from, 1);
    c.pilot = c.owner;
    c.guest = '';
    c.ask = false;
  }

  private carpetCooldown(owner: Player, ms: number) {
    owner.carpetReadyAt = this.wallNow() + ms;
    this.signals.push({ kind: 'carpet', uid: owner.uid, readyAt: owner.carpetReadyAt });
    this.emit('Ve', this.slotIndex(owner), ms);
  }

  /** Дальше ковёр летит сам к ближайшей безопасной точке, управление отключено. */
  private carpetDescend(c: Carpet) {
    c.to = this.landingSpot(c.x, c.y) ?? c.from;
    c.phase = 4;
    c.ask = false;
  }

  /** Пассажир отключился или уходит: садимся; если лететь некому (или игрока удаляют) - сразу ставим на землю. */
  private carpetLeave(p: Player, now: boolean) {
    const c = this.carpet;
    if (!c || (c.owner !== p.uid && c.guest !== p.uid)) return;
    if (c.phase > 1 && c.pilot === p.uid && c.guest && !now) {
      // пилот пропал: ковёр сам садится на безопасное место
      if (c.phase < 4) this.carpetDescend(c);
      return;
    }
    if (c.guest === p.uid) {
      this.unboardCarpet(c);
      this.emit('Va', ...this.carpetRow(c));
      return;
    }
    this.carpetDismount(c);
  }

  private carpetDismount(c: Carpet) {
    const spot = c.phase >= 4 ? c.to : (this.landingSpot(c.x, c.y) ?? c.from);
    this.carpet = null;
    for (const [uid, side] of [[c.owner, -1], [c.guest, 1]] as const) {
      const p = this.players[this.slotOf(uid)];
      if (p) this.stepOff(p, spot, side);
    }
    const owner = this.players[this.slotOf(c.owner)];
    // не взлетали - перезарядки нет
    if (owner && c.end > 0) this.carpetCooldown(owner, CARPET.cooldownMs);
    this.emit('Va', -1, -1, -1, Math.round(spot[0]), Math.round(spot[1]), 0, 0, 0, 0);
  }

  private stepCarpet(c: Carpet, dt: number, T: number) {
    const owner = this.players[this.slotOf(c.owner)];
    const guest = c.guest ? this.players[this.slotOf(c.guest)] : null;
    if (!owner) {
      this.carpet = null;
      return;
    }
    if (c.phase === 1) {
      if (T >= c.until || owner.deadUntil > 0) this.carpetDismount(c);
      return;
    }
    const speed = CARPET.speed;
    if (c.phase === 2 && T >= c.at + CARPET.riseMs) c.phase = 3;
    else if (c.phase === 3) {
      if (T >= c.end) this.carpetDescend(c);
      else {
        const pilot = c.pilot === c.owner || !guest ? owner : guest;
        if (pilot.pw > 0 && T - pilot.inAt > KINGDOM.player.inputTimeoutMs) pilot.pw = 0;
        const k = Math.min(1, dt / 350); // небольшая инерция
        c.vx += (Math.cos(pilot.ang) * speed * pilot.pw - c.vx) * k;
        c.vy += (Math.sin(pilot.ang) * speed * pilot.pw - c.vy) * k;
        if (Math.hypot(c.vx, c.vy) > 8) {
          [c.x, c.y] = moveFlying(this.chapter, this.walk, c.x, c.y, c.x + c.vx * (dt / 1000), c.y + c.vy * (dt / 1000));
          c.ang = Math.atan2(c.vy, c.vx);
        }
      }
    } else if (c.phase === 4) {
      const dx = c.to[0] - c.x;
      const dy = c.to[1] - c.y;
      const d = Math.hypot(dx, dy);
      const step = speed * (dt / 1000);
      if (d <= step) {
        [c.x, c.y] = c.to;
        c.phase = 5;
        c.at = T;
      } else {
        c.x += (dx / d) * step;
        c.y += (dy / d) * step;
        c.ang = Math.atan2(dy, dx);
      }
    } else if (c.phase === 5 && T >= c.at + CARPET.riseMs) {
      const left = c.end - T;
      // осталось время полёта и все на связи: ковёр стоит, можно поменяться местами и взлететь снова
      if (left > 5000 && owner.online && (!guest || guest.online)) {
        c.phase = 1;
        c.end = left;
        c.until = T + CARPET.inviteMs;
        c.from = c.to;
        c.vx = c.vy = 0;
        c.ask = false;
      } else return this.carpetDismount(c);
    }
    for (const [p, side] of [[owner, -1], [guest, 1]] as const) {
      if (!p) continue;
      p.x = c.x + side * CARPET.seat;
      p.y = c.y;
      p.ang = c.ang;
    }
    this.posDirty = true;
    this.emit('Va', ...this.carpetRow(c));
  }

  private stepFun(dt: number, T: number) {
    for (const p of this.players) {
      if (!p.act) continue;
      if (!p.online || p.deadUntil > 0 || p.pw > 0 || p.flyUntil > 0 || p.boat || p.cart || T < p.stunUntil) this.stopAct(p);
    }
    if (this.carpet) this.stepCarpet(this.carpet, dt, T);
  }

  private standUp(p: Player) {
    if (!p.sit) return;
    p.sit = 0;
    this.dirty = true;
    this.posDirty = true;
    this.emit('Ku', this.slotIndex(p));
  }

  /** Действия у костра: b построить, l зажечь/потушить, w дрова, p казан, c варить, x отменить, t забрать блюда, s сесть/встать, r убрать костёр. */
  campOp(uid: string, op: unknown, a?: unknown, b?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.boat || p.cart || p.flyUntil > 0 || typeof op !== 'string') return 'bad';
    if (op.startsWith('bench')) return this.benchOp(p, op, a, b);
    if (op.startsWith('swing')) return this.swingOp(p, op, a, b);
    if (op === 'b') return this.buildCamp(p);
    const c = this.campOf(a);
    if (!c) return 'bad';
    if (Math.hypot(c.x - p.x, c.y - p.y) > CAMP.reach) return 'far';
    switch (op) {
      case 'l': {
        const on = b !== 0 && b !== false;
        if (on && c.fuel <= 0) return 'none';
        if (c.lit === on) return 'ok';
        c.lit = on;
        this.emit('Kl', c.id, on ? 1 : 0);
        break;
      }
      case 'w': {
        const n = Math.max(1, Math.min(10, typeof b === 'number' && Number.isFinite(b) ? Math.floor(b) : 1));
        let added = 0;
        for (let i = 0; i < n; i++) {
          if (c.fuel + CAMP.fuelPerWoodMs > CAMP.fuelMaxMs + 1) break;
          const ci = p.carry.lastIndexOf('w');
          if (ci >= 0) p.carry.splice(ci, 1);
          else if ((this.store.w ?? 0) > 0) this.setStore('w', this.store.w - 1);
          else break;
          c.fuel += CAMP.fuelPerWoodMs;
          added++;
        }
        if (added === 0) return c.fuel + CAMP.fuelPerWoodMs > CAMP.fuelMaxMs + 1 ? 'cap' : 'poor';
        this.posDirty = true;
        this.emit('Kw', c.id, added);
        break;
      }
      case 'p': {
        const put = b !== 0 && b !== false;
        if (put === c.pot) return 'ok';
        if (put) {
          if ((this.store[POT_CODE] ?? 0) < 1) return 'poor';
          this.setStore(POT_CODE, this.store[POT_CODE] - 1);
        } else {
          if (c.cook && RECIPES[c.cook.recipe].needsPot) return 'held';
          if (this.storeTotal() + 1 > this.storeCap()) return 'cap';
          this.setStore(POT_CODE, (this.store[POT_CODE] ?? 0) + 1);
        }
        c.pot = put;
        this.emit('Kp', c.id, put ? 1 : 0);
        break;
      }
      case 'c': {
        const rc = typeof b === 'number' ? RECIPES[b] : undefined;
        if (!rc) return 'bad';
        if (c.cook) return 'held';
        if (rc.needsPot && !c.pot) return 'locked';
        if (!c.lit) return 'closed';
        if (c.ready.length >= CAMP.readyMax) return 'cap';
        const spent = this.takeIngredients(p, rc);
        if (!spent) return 'poor';
        c.cook = { recipe: rc.id, ms: 0, spent };
        this.emit('Kc', c.id, rc.id);
        break;
      }
      case 'x': {
        if (!c.cook) return 'none';
        for (const code of c.cook.spent) this.setStore(code, (this.store[code] ?? 0) + 1);
        c.cook = null;
        this.emit('Kc', c.id, -1);
        break;
      }
      case 't': {
        if (c.ready.length === 0) return 'none';
        let n = 0;
        while (c.ready.length && p.carry.length < this.capacity()) {
          p.carry.push(c.ready.shift()!);
          n++;
        }
        if (n === 0) return 'cap';
        this.posDirty = true;
        this.emit('Kt', c.id, n);
        break;
      }
      case 's': {
        if (p.sit === c.id) {
          this.standUp(p);
          return 'ok';
        }
        const ang = this.slotIndex(p) === 0 ? Math.PI * 0.8 : Math.PI * 0.2;
        const [sx, sy] = moveWithin(this.walk, p.x, p.y, c.x + Math.cos(ang) * CAMP.sitRadius, c.y + Math.sin(ang) * CAMP.sitRadius);
        p.x = sx;
        p.y = sy;
        p.pw = 0;
        p.ang = Math.atan2(c.y - p.y, c.x - p.x);
        p.sit = c.id;
        this.posDirty = true;
        this.emit('Ks', this.slotIndex(p), c.id);
        break;
      }
      case 'r': {
        if (c.cook) for (const code of c.cook.spent) this.setStore(code, (this.store[code] ?? 0) + 1);
        if (c.pot) this.setStore(POT_CODE, (this.store[POT_CODE] ?? 0) + 1);
        for (const code of c.ready) this.setStore(code, (this.store[code] ?? 0) + 1);
        for (const q of this.players) if (q.sit === c.id) this.standUp(q);
        this.camps = this.camps.filter((x) => x !== c);
        this.emit('Kr', c.id);
        break;
      }
      default:
        return 'bad';
    }
    this.campsDirty = true;
    this.dirty = true;
    return 'ok';
  }

  /** Ингредиенты из рюкзака и со склада за один раз (или ничего): возвращает список потраченных кодов. */
  private takeIngredients(p: Player, rc: RecipeDef): string[] | null {
    const plan: string[] = [];
    const have: Record<string, number> = { ...this.storeFor(p) };
    for (const c of p.carry) have[c] = (have[c] ?? 0) + 1;
    for (const inp of rc.inputs) {
      for (let k = 0; k < inp.n; k++) {
        const code = inp.codes.find((q) => (have[q] ?? 0) > 0);
        if (!code) return null;
        have[code]--;
        plan.push(code);
      }
    }
    this.spend(p, plan.map((code) => [code, 1] as const));
    return plan;
  }

  private buildCamp(p: Player): UseResult {
    if (this.camps.length >= CAMP.max) return 'cap';
    if (!this.canSpend(p, Object.entries(CAMP.cost))) return 'poor';
    const x = p.x + Math.cos(p.ang) * CAMP.ahead;
    const y = p.y + Math.sin(p.ang) * CAMP.ahead;
    if (!this.campSpotOk(x, y) || [...this.benches, ...this.swings].some(b => Math.hypot(x - b[1], y - b[2]) < 78)) return 'closed';
    this.spend(p, Object.entries(CAMP.cost));
    const camp: Camp = { id: this.nextCampId++, x: Math.round(x), y: Math.round(y), fuel: 0, lit: false, pot: false, cook: null, ready: [] };
    this.camps.push(camp);
    this.campsDirty = true;
    this.dirty = true;
    this.emit('Kb', camp.id, camp.x, camp.y);
    return 'ok';
  }

  /** Огонь горит и варит только пока идёт симуляция; без огня варка стоит на месте, без казана варка с казаном тоже. */
  private stepCamps(dt: number, T: number) {
    if (this.camps.length === 0) return;
    let lit = false;
    for (const c of this.camps) {
      if (c.lit) {
        lit = true;
        c.fuel -= dt;
        if (c.fuel <= 0) {
          c.fuel = 0;
          c.lit = false;
          this.emit('Kl', c.id, 0);
          this.campsDirty = true;
          this.dirty = true;
        }
      }
      const k = c.cook;
      if (k && c.lit) {
        const rc = RECIPES[k.recipe];
        if (!rc.needsPot || c.pot) {
          k.ms += dt;
          if (k.ms >= rc.ms && c.ready.length < CAMP.readyMax) {
            c.ready.push(rc.code);
            c.cook = null;
            this.emit('Kd', c.id, rc.code);
            this.campsDirty = true;
            this.dirty = true;
          }
        }
      }
    }
    // пока горит хоть один костёр, клиенты раз в несколько секунд сверяют топливо и прогресс
    if (lit && T >= this.campSyncAt) {
      this.campSyncAt = T + 4000;
      this.campsDirty = true;
    }
  }

  // ---------------------------------------------------------------- интерьерные зоны (глава 27: шахта; глава 30: храм переиспользует то же)

  /** Состояние зон: [маска открытых участков, маска осмотренных точек] по `INTERIORS`. */
  zones: ZoneState[] = freshZones();
  cave: CaveMob[] = [];
  private caveSent = false;
  private templeGuardClear = false;
  private templeReserve = { B: 0, i: 0, s: 0 };
  private guardianWards = 0;

  // ---------------------------------------------------------------- секретная ветка «Алмазные врата»
  secret: SecretState = freshSecret();
  private secretHp: Record<number, number> = { [SECRET_KEY_TREE]: SECRET.tree.hp, [SECRET_KEY_ROCK]: SECRET.rock.hp };

  private zoneCount(): number {
    return this.chapter >= 30 || this.secret.o ? INTERIORS.length : 1;
  }

  private secretTouched(): boolean {
    const s = this.secret;
    return s.k > 0 || s.i > 0 || s.o || s.m || s.w || s.c || s.who.length > 0 || s.r.M + s.r.B + s.r.i + s.r.s > 0;
  }

  /** Состояние для клиента: [найденные ключи, вставленные, флаги: 1 врата открыты, 2 осмотрены, 4 хранитель побеждён, 8 сундук вскрыт]. */
  secretRow(): number[] {
    const s = this.secret;
    return [s.k, s.i, (s.o ? 1 : 0) | (s.m ? 2 : 0) | (s.w ? 4 : 0) | (s.c ? 8 : 0)];
  }

  private emitSecret(extra = 0) {
    this.dirty = true;
    this.emit('Xg', ...this.secretRow(), extra);
    this.signals.push({ kind: 'secret' });
  }

  /** Ключ найден (однократно, общий для королевства). */
  private giveKey(bit: number, slot: number, x: number, y: number): boolean {
    if (this.secret.k & bit) return false;
    this.secret.k |= bit;
    this.secret.m = true;
    this.emit('Xk', slot, bit, Math.round(x), Math.round(y));
    this.emitSecret();
    return true;
  }

  /** Удар по древнему дереву или странному камню (часть автодобычи). Ключи не занимают место в рюкзаке. */
  private hitSecretObject(p: Player, T: number): boolean {
    for (const [bit, def, kind] of [[SECRET_KEY_TREE, SECRET.tree, 'tree'], [SECRET_KEY_ROCK, SECRET.rock, 'rock']] as const) {
      if (this.secret.k & bit || TERRITORIES[def.territory].chapter > this.chapter) continue;
      if (Math.hypot(def.x - p.x, def.y - p.y) - def.r > KINGDOM.player.gatherRange) continue;
      p.gatherAt = T + this.gatherMs(kind);
      const left = Math.max(0, (this.secretHp[bit] ?? def.hp) - 1);
      this.secretHp[bit] = left;
      this.emit('Xh', this.slotIndex(p), bit, left, def.hp);
      this.posDirty = true;
      if (left <= 0) this.giveKey(bit, this.slotIndex(p), def.x, def.y);
      return true;
    }
    return false;
  }

  /** Врата: `look` (первый осмотр) и `put` (вставить следующий найденный ключ в гнездо). Всё проверяет сервер. */
  secretAct(uid: string, op: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.boat || p.cart || p.flyUntil > 0 || interiorAt(p.x, p.y) >= 0) return 'bad';
    if (this.chapter < TERRITORIES[SECRET.gate.territory].chapter) return 'locked';
    if (Math.hypot(p.x - SECRET.gate.x, p.y - SECRET.gate.y) > SECRET.reach + SECRET.gate.r) return 'far';
    const s = this.secret;
    if (op === 'look') {
      if (!s.m) {
        s.m = true;
        this.emitSecret(16);
      }
      return 'ok';
    }
    if (op !== 'put') return 'bad';
    if (s.o) return 'ok';
    const avail = s.k & ~s.i;
    if (!avail) return 'locked';
    const bit = avail & -avail;
    s.i |= bit;
    s.m = true;
    if (s.i === SECRET_KEYS_ALL) {
      s.o = true;
      this.zones[SECRET.sanctum][0] |= 2;
      this.refreshWalk();
    }
    this.emitSecret(bit);
    return 'ok';
  }

  /** Сундук святилища после победы: награда выдаётся один раз (флаг ставится до любых начислений), склад пополняется с учётом места. */
  private claimSecret(): UseResult {
    const s = this.secret;
    if (!s.w) return 'locked';
    if (s.c) return 'ok';
    s.c = true;
    s.who = [...new Set(this.players.map((q) => q.uid).filter((u) => !!u))];
    s.r = { M: SECRET.loot.M, B: SECRET.loot.B, i: SECRET.loot.i, s: SECRET.loot.s };
    this.depositSecretReserve();
    this.emit('Xr');
    this.emitSecret();
    return 'ok';
  }

  /** Часть награды, не влезшая на склад, ждёт места (сохраняется) и перекладывается по мере освобождения. */
  private depositSecretReserve() {
    const r = this.secret.r;
    if (r.M + r.B + r.i + r.s <= 0) return;
    let free = Math.max(0, this.storeCap() - this.storeTotal());
    if (free <= 0) return;
    for (const code of ['M', 'B', 'i', 's'] as const) {
      const n = Math.min(free, r[code]);
      if (!n) continue;
      r[code] -= n;
      free -= n;
      this.setStore(code, (this.store[code] ?? 0) + n);
    }
    this.dirty = true;
  }

  private gcfg(b: Beast) {
    return b.type === 4 ? DIAMOND_GUARDIAN : TEMPLE_GUARDIAN;
  }

  private guardianArena(b: Beast) {
    return b.type === 4 ? SECRET.arena : TEMPLE_ARENA;
  }
  private guardianCracks: { x: number; y: number; until: number; hit: Set<Player> }[] = [];

  private templeReserveTotal(): number {
    return this.templeReserve.B + this.templeReserve.i + this.templeReserve.s;
  }

  private depositTempleReserve() {
    if (!this.templeReserveTotal()) return;
    let free = Math.max(0, this.storeCap() - this.storeTotal());
    const before = free;
    for (const code of Object.keys(this.templeReserve) as Array<keyof typeof TEMPLE_FINAL_LOOT>) {
      const n = Math.min(free, this.templeReserve[code]);
      if (!n) continue;
      this.templeReserve[code] -= n;
      this.setStore(code, (this.store[code] ?? 0) + n);
      free -= n;
    }
    if (before !== free) this.emit('Tq', this.templeReserveTotal());
  }
  private templeGuardActive = false;
  private templeTrapHits = new Map<Player, number[]>();
  private templeSafe = new Map<Player, { x: number; y: number }>();
  private nextCaveId = 1;
  /** Когда место `CAVE_MOB.spawns[i]` снова может родить противника (0 - можно сразу). */
  private caveBack: number[] = CAVE_MOB.spawns.map(() => 0);

  /** Участок зоны открыт. */
  zoneOpen(zone: number, section: number): boolean {
    const z = this.zones[zone];
    return !!z && (section === 0 || ((z[0] >> section) & 1) === 1);
  }

  /** В какой зоне стоит игрок (-1 - снаружи). */
  zoneOf(p: Player): number {
    return interiorAt(p.x, p.y);
  }

  private caveR(m: CaveMob): number {
    if (m.kind === 2) return ANCIENT.guards.golem.radius;
    if (m.kind === 3) return ANCIENT.guards.sentinel.radius;
    if (m.kind === 6) return DIAMOND_GUARDIAN.crystal.radius;
    if (m.kind === BEAR_CUBS.kind) return BEAR_CUBS.radius;
    if (m.maxHp >= BIG_HP && m.x >= ISLE.x) return 36;
    return m.kind === 1 ? CAVE_MOB.bat.radius : CAVE_MOB.rat.radius;
  }

  /**
   * Действие у зоны: `enter` (вход снаружи, нужна близость ко входу), `exit` (выход у выхода зоны), `inspect` (осмотр точки по номеру).
   * Всё проверяет сервер: расстояние, глава, состояние игрока. Внутри запрещены лодка, тележка и крылья (вход с ними - `locked`).
   */
  zoneAct(uid: string, op: unknown, arg?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0) return 'bad';
    if (op === 'invite') return this.acceptInvite();
    if (op === 'onward') return this.goOnward();
    if (op === 'enter') {
      const id = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
      const def = INTERIORS[id];
      if (!def) return 'bad';
      if (this.chapter < def.chapter || (def.needs === 'templeOpen' && !(this.anc.f & 2)) || (def.needs === 'gateOpen' && !this.secret.o)) return 'locked';
      if (interiorAt(p.x, p.y) !== (def.parent ?? -1)) return 'bad';
      if (p.boat || p.cart || p.flyUntil > 0) return 'locked';
      const E = def.entrance;
      if (Math.hypot(p.x - E.x, p.y - E.y) > E.r + def.reach) return 'far';
      this.standUp(p);
      this.cancelFish(p, 0);
      p.guard = false;
      p.pw = 0;
      const sp = def.spawn;
      p.x = sp.x + (this.slotIndex(p) === 0 ? -16 : 16);
      p.y = sp.y;
      this.dirty = true;
      this.posDirty = true;
      this.emit('Zi', this.slotIndex(p), id, 1);
      this.ex.onZoneEnter(id);
      if (id === 0) this.fireStory(DIALOG_MINE_ENTER);
      if (id === TEMPLE_ZONE) this.fireStory(11);
      return 'ok';
    }
    if (op === 'warren') return this.warrenCmd(p, arg);
    if (op === 'cafe') return this.cafeCmd(p, arg);
    if (op === 'swamp') return this.swampCmd(p, arg);
    if (op === 'oath') return this.oathCmd(p, arg);
    if (op === 'deep') return this.deepCmd(p, arg);
    const zone = interiorAt(p.x, p.y);
    if (zone < 0) return 'far';
    const def = INTERIORS[zone];
    if (op === 'exit') {
      if (p.cart || p.boat) return 'locked';
      if (storyOfZone(zone) && this.chapter >= storyOfZone(zone)!.from && this.chapter <= storyOfZone(zone)!.to) return 'locked';
      // домой с острова не уходят: дальше только на кроличьем корабле
      const next = this.storyTarget();
      if (next && this.byFerry(zone, next)) return 'locked';
      const X = def.exit;
      if (Math.hypot(p.x - X.x, p.y - X.y) > X.r + def.reach) return 'far';
      p.x = def.entrance.out.x + (this.slotIndex(p) === 0 ? -22 : 22);
      p.y = def.entrance.out.y;
      p.pw = 0;
      this.templeSafe.delete(p);
      this.dirty = true;
      this.posDirty = true;
      this.emit('Zi', this.slotIndex(p), zone, 0);
      return 'ok';
    }
    if (op === 'inspect') {
      const id = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
      const pt = def.points[id];
      if (!pt) return 'bad';
      if (!this.zoneOpen(zone, pt.section)) return 'locked';
      if (Math.hypot(p.x - pt.x, p.y - pt.y) > pt.r + def.reach) return 'far';
      if ((this.zones[zone][1] >> id) & 1) return 'ok';
      // брама и лабиринт отмечаются своими головоломками, осмотром их не пройти
      if (zone === WARREN_ZONE && WARREN_POINTS.includes(id)) return 'locked';
      if (zone === SWAMP_ZONE && SWAMP_POINTS.includes(id)) return 'locked';
      if (zone === DEEP_ZONE && DEEP_POINTS.includes(id)) return 'locked';
      if (zone === OATH_ZONE && (OATH_POINTS.includes(id) || (OATH_UNDER.includes(id) && !this.breath.under(this.slotIndex(p))))) return 'locked';
      // следы и записи у входа не разглядеть, пока на них наползла полоса тумана
      if (zone === SWAMP_ZONE && (id === 1 || id === 2) && fogBanks(this.time, this.zoneSeen(SWAMP_ZONE, 0)).some(([x, y, radius]) => Math.hypot(pt.x - x, pt.y - y) <= radius)) return 'locked';
      const rule = storyOfZone(zone);
      if (rule) {
        const gate = this.inspectStory(rule, id);
        if (gate !== 'ok') return gate;
      }
      if (zone === SECRET.sanctum && pt.kind === 'chest') {
        const claimed = this.claimSecret();
        if (claimed !== 'ok') return claimed;
      }
      if (zone === TEMPLE_ZONE && pt.kind === 'ward') return this.disableGuardianWard(id);
      if (zone === TEMPLE_ZONE && pt.kind === 'armor') {
        if (!p.templeArmor) {
          p.templeArmor = true;
          this.dirty = this.posDirty = true;
          this.emit('Tv', this.slotIndex(p), id);
        }
        return 'ok';
      }
      if (zone === TEMPLE_ZONE) {
        const result = this.inspectTemple(p, id);
        if (result !== 'ok') return result;
      }
      if (rule?.hold?.[id]) {
        // работа с удержанием: идёт, пока рядом кто-то есть (stepWork)
        const key = `${zone}:${id}`;
        if (!this.work.has(key)) this.work.set(key, { zone, id, done: 0 });
        return 'ok';
      }
      this.completePoint(zone, id);
      if (zone === DEEP_ZONE && id === SEA_GIFT_POINT) this.grantSeaGift();
      return 'ok';
    }
    return 'bad';
  }

  /** Морской дар: каждой овечке этого королевства, навсегда и один раз; на другие королевства не распространяется. */
  private grantSeaGift() {
    for (const p of this.players) if (this.breath.give(p.uid, 'gift')) this.dirty = this.exDirty = true;
  }

  private stepWarren(T: number) {
    for (const p of this.players) if (this.warren.walk(this.slotIndex(p), p.x, p.y)) this.exDirty = true;
    // мостик и плоты трассы меняются сами: клиенту, пока кто-то бежит
    if (!this.warren.trials.race.size) return;
    const key = (this.warren.trials.bridgeDown(T) ? 2 : 0) + (this.warren.trials.platformUp(T) ? 1 : 0);
    if (key !== this.raceKey) this.exDirty = true;
    this.raceKey = key;
  }

  /** Туманные топи (kingdom.swamp.ts): трясина, пиявки, вода, механизмы и вещи главы 14. */
  bog = new Swamp();
  private bogAt = 0;

  private bogActors(): BogActor[] {
    return this.players.flatMap((p, slot) =>
      p.online && p.deadUntil <= 0 && interiorAt(p.x, p.y) === SWAMP_ZONE ? [{ slot, uid: p.uid, x: p.x, y: p.y, moving: p.pw > 0, hurtAt: p.hurtAt }] : [],
    );
  }

  private bogCheckpoint(x: number, y: number): [number, number] {
    const def = INTERIORS[SWAMP_ZONE];
    const at = def.sections[Math.max(0, sectionAt(def, x, y))].checkpoint;
    return [at.x, at.y];
  }

  /** Вещь главы 14 (`boots`, `antidote`, `regen`): рецепт и оплату проверяет вызывающий. */
  giveBog(uid: string, item: BogItem, n = 1): boolean {
    const ok = this.bog.give(uid, item, n);
    if (ok) this.dirty = this.exDirty = true;
    return ok;
  }

  private stepBog(dt: number, T: number) {
    const actors = this.bogActors();
    const seen = (id: number) => this.zoneSeen(SWAMP_ZONE, id);
    const key = () => JSON.stringify(this.bog.view(seen, this.players.map((p) => p.uid), 0));
    const before = actors.length ? key() : '';
    this.bogOut(this.bog.step(dt, T, actors, seen, this.storyMobs().length, (x, y) => this.bogCheckpoint(x, y)));
    if (!actors.length) return;
    if (key() !== before) this.dirty = this.exDirty = true;
    this.bogAt += dt;
    if (this.bogAt >= 200) {
      this.bogAt = 0;
      this.emit('bf', ...this.bog.frame(T, seen(0)));
    }
  }

  private bogOut(events: readonly BogEvent[]) {
    for (const e of events) {
      if (e.k === 'point') {
        if (!this.zoneSeen(SWAMP_ZONE, e.id)) this.completePoint(SWAMP_ZONE, e.id);
        continue;
      }
      if (e.k === 'wave') {
        const n = this.solo ? BOG.wave.nSolo : BOG.wave.n;
        this.storyWave = e.n;
        this.storyMax = 3;
        this.spawnStoryWave(storyOfZone(SWAMP_ZONE)!, { at: 27, n, nSolo: n, rounds: 3 });
        this.storyWave = 0;
        continue;
      }
      if (e.k === 'fx') {
        if (e.name === 'brewed') for (const p of this.players) if (p.online) this.giveBog(p.uid, 'antidote', BOG.antidote.batch);
        this.emit('bx', e.name, e.slot);
        this.exDirty = true;
        continue;
      }
      const p = this.players[e.slot];
      if (!p) continue;
      if (e.k === 'move') {
        [p.x, p.y] = [e.x, e.y];
        p.pw = 0;
      } else if (e.k === 'hurt') {
        // вода, пиявки и трясина не убивают: последнее сердечко остаётся
        p.hp = Math.max(1, p.hp - e.dmg);
        p.hurtAt = this.time;
        p.regenAt = this.time + KINGDOM.player.regenCalmMs;
        this.emit('H', e.slot, p.hp);
      } else {
        p.hp = Math.min(KINGDOM.player.maxHp, p.hp + 1);
        this.emit('H', e.slot, p.hp);
      }
      this.dirty = this.posDirty = true;
    }
  }

  /** Заказ у травницы: рецепт она открывает на точке 20, дальше варит и шьёт у своего котла. */
  private herbalist(p: Player, item: 'boots' | 'regen'): UseResult {
    if (!this.zoneSeen(SWAMP_ZONE, 20)) return 'locked';
    if (Math.hypot(p.x - BOG.cauldron[0], p.y - BOG.cauldron[1]) > BOG.reach + 20) return 'far';
    if (item === 'boots' && this.bog.inventory(p.uid)[0]) return 'none';
    const order = HERBALIST[item];
    if (!this.spend(p, order.cost.map(([code, n]) => [code, scaled(n, this.solo)] as [string, number]))) return 'poor';
    this.giveBog(p.uid, item, order.n);
    return 'ok';
  }

  private swampCmd(p: Player, what: unknown): UseResult {
    if (typeof what !== 'string' || interiorAt(p.x, p.y) !== SWAMP_ZONE) return 'far';
    const slot = this.slotIndex(p);
    const seen = (id: number) => this.zoneSeen(SWAMP_ZONE, id);
    if (what === 'craft:boots' || what === 'craft:regen') return this.herbalist(p, what === 'craft:boots' ? 'boots' : 'regen');
    const res = this.bog.command(slot, p.uid, what, p.x, p.y, seen, this.time, this.bogActors());
    this.bogOut(res.events);
    if (res.r === 'ok') this.dirty = this.exDirty = true;
    return res.r;
  }

  /** Старая клятва (kingdom.oath.ts) и дыхание под водой (kingdom.breath.ts). */
  oath!: Oath;
  breath = new Breath();
  private oathAt = 0;

  private oathActors(): OathActor[] {
    return this.players.flatMap((p, slot) => (p.online && p.deadUntil <= 0 && interiorAt(p.x, p.y) === OATH_ZONE ? [{ slot, uid: p.uid, x: p.x, y: p.y }] : []));
  }

  private oathCheckpoint(x: number, y: number): [number, number] {
    const def = INTERIORS[OATH_ZONE];
    const at = def.sections[Math.max(0, sectionAt(def, x, y))].checkpoint;
    return [at.x, at.y];
  }

  /** Огнестойкие доспехи (рецепт и плату проверяет вызывающий). */
  giveFireArmor(uid: string): boolean {
    if (this.oath.fire.has(uid)) return false;
    this.oath.fire.add(uid);
    this.dirty = this.exDirty = true;
    return true;
  }

  private stepOath(dt: number, T: number) {
    const actors = this.oathActors();
    const seen = (id: number) => this.zoneSeen(OATH_ZONE, id);
    const key = () => JSON.stringify([this.oath.view(this.players.map((p) => p.uid)), this.breath.view(this.players.map((p) => p.uid)).map((v) => [v[1], Math.ceil(v[2] / 5)])]);
    const before = actors.length ? key() : '';
    this.oathOut(this.oath.step(dt, T, actors, seen, (x, y) => this.oathCheckpoint(x, y)));
    if (!actors.length) return;
    for (const e of this.breath.step(dt, this.oathActors(), OATH.waters)) {
      const p = this.players[e.slot];
      if (!p) continue;
      [p.x, p.y] = [e.x, e.y];
      if (e.k === 'gasp') {
        this.emit('xe', 'gasp', e.slot);
        this.oathBurn(p, e.slot, 2);
      }
      this.posDirty = true;
    }
    if (key() !== before) this.dirty = this.exDirty = true;
    this.oathAt += dt;
    if (this.oathAt >= 100) {
      this.oathAt = 0;
      this.emit('xf', ...this.oath.frame(T));
    }
  }

  /** Урон от воды, огня и нехватки воздуха: не убивает. */
  private oathBurn(p: Player, slot: number, dmg: number) {
    p.hp = Math.max(1, p.hp - dmg);
    p.hurtAt = this.time;
    p.regenAt = this.time + KINGDOM.player.regenCalmMs;
    this.emit('H', slot, p.hp);
    this.dirty = this.posDirty = true;
  }

  private oathOut(events: readonly OathEvent[]) {
    for (const e of events) {
      if (e.k === 'point') {
        if (!this.zoneSeen(OATH_ZONE, e.id)) this.completePoint(OATH_ZONE, e.id);
        continue;
      }
      if (e.k === 'fx') {
        this.emit('xe', e.name, e.a);
        this.exDirty = true;
        continue;
      }
      const p = this.players[e.slot];
      if (!p || p.deadUntil > 0) continue;
      if (e.k === 'burn') this.oathBurn(p, e.slot, e.dmg);
      else if (e.k === 'strike') this.hurtPlayer(p, this.oath.fire.has(p.uid) ? e.dmg - 1 : e.dmg, this.time, e.x, e.y, true);
      else {
        [p.x, p.y] = [e.x, e.y];
        p.pw = 0;
        this.posDirty = true;
      }
    }
  }

  /** Доспехи куют там же, где берут маску: у входа, после алтаря клятвы. Без рубинов. */
  private forgeFireArmor(p: Player): UseResult {
    if (!this.zoneSeen(OATH_ZONE, 5)) return 'locked';
    if (Math.hypot(p.x - OATH.mask[0], p.y - OATH.mask[1]) > OATH.reach + 20) return 'far';
    if (this.oath.fire.has(p.uid)) return 'none';
    if (!this.spend(p, FIRE_ARMOR.cost.map(([code, n]) => [code, scaled(n, this.solo)] as [string, number]))) return 'poor';
    this.giveFireArmor(p.uid);
    return 'ok';
  }

  private oathCmd(p: Player, what: unknown): UseResult {
    if (typeof what !== 'string' || interiorAt(p.x, p.y) !== OATH_ZONE) return 'far';
    const slot = this.slotIndex(p);
    if (what === 'armor') return this.forgeFireArmor(p);
    let r: UseResult;
    if (what === 'dive') r = this.breath.dive(slot, p.uid, p.x, p.y, OATH.waters);
    else if (what === 'surface') r = this.breath.surface(slot, p.x, p.y, OATH.waters);
    else if (what === 'mask') {
      if (Math.hypot(p.x - OATH.mask[0], p.y - OATH.mask[1]) > OATH.reach) return 'far';
      r = this.breath.give(p.uid, 'mask') ? 'ok' : 'none';
    } else {
      const res = this.oath.command(what, p.x, p.y, (id) => this.zoneSeen(OATH_ZONE, id), this.time);
      this.oathOut(res.events);
      r = res.r;
    }
    if (r === 'ok') this.dirty = this.exDirty = this.posDirty = true;
    return r;
  }

  /** Молчание глубин (kingdom.deep.ts). */
  deep!: Deep;
  private deepAt = 0;

  private deepActors(): DeepActor[] {
    return this.players.flatMap((p, slot) => (p.online && p.deadUntil <= 0 && interiorAt(p.x, p.y) === DEEP_ZONE ? [{ slot, uid: p.uid, x: p.x, y: p.y }] : []));
  }

  /** Коралловые доспехи (рецепт и плату проверяет вызывающий). */
  giveCoralArmor(uid: string): boolean {
    if (this.deep.coral.has(uid)) return false;
    this.deep.coral.add(uid);
    this.dirty = this.exDirty = true;
    return true;
  }

  private stepDeep(dt: number, T: number) {
    const actors = this.deepActors();
    const seen = (id: number) => this.zoneSeen(DEEP_ZONE, id);
    const uids = () => this.players.map((p) => p.uid);
    const key = () => JSON.stringify([this.deep.view(uids()), this.breath.view(uids()).map((v) => [v[1], Math.ceil(v[2] / 5)])]);
    const before = actors.length ? key() : '';
    this.deepOut(this.deep.step(dt, T, actors, seen));
    if (!actors.length) return;
    for (const e of this.breath.step(dt, this.deepActors(), DEEP.waters)) {
      const p = this.players[e.slot];
      if (!p) continue;
      [p.x, p.y] = [e.x, e.y];
      if (e.k === 'gasp') {
        this.emit('xd', 'gasp', e.slot);
        this.oathBurn(p, e.slot, 2);
      }
      this.posDirty = true;
    }
    if (key() !== before) this.dirty = this.exDirty = true;
    this.deepAt += dt;
    if (this.deepAt >= 100) {
      this.deepAt = 0;
      this.emit('xg', ...this.deep.frame(T, seen));
    }
  }

  private deepOut(events: readonly DeepEvent[]) {
    for (const e of events) {
      if (e.k === 'point') {
        if (!this.zoneSeen(DEEP_ZONE, e.id)) this.completePoint(DEEP_ZONE, e.id);
        continue;
      }
      if (e.k === 'fx') {
        this.emit('xd', e.name, e.a, ...(e.b === undefined ? [] : [e.b]));
        this.exDirty = true;
        continue;
      }
      const p = this.players[e.slot];
      if (!p || p.deadUntil > 0) continue;
      if (e.k === 'drift') {
        [p.x, p.y] = moveWithin(this.walk, p.x, p.y, p.x + e.dx, p.y + e.dy);
        this.posDirty = true;
      } else this.hurtPlayer(p, e.shock && this.deep.coral.has(p.uid) ? e.dmg - DEEP.boss.shock.coral : e.dmg, this.time, e.x, e.y, true);
    }
  }

  /** Маска бесплатна; доспехи - за ресурсы и только раз. */
  private forgeCoralArmor(p: Player): UseResult {
    if (this.deep.coral.has(p.uid)) return 'none';
    if (!this.spend(p, CORAL_ARMOR.cost.map(([code, n]) => [code, scaled(n, this.solo)] as [string, number]))) return 'poor';
    this.giveCoralArmor(p.uid);
    return 'ok';
  }

  private deepCmd(p: Player, what: unknown): UseResult {
    if (typeof what !== 'string' || interiorAt(p.x, p.y) !== DEEP_ZONE) return 'far';
    const slot = this.slotIndex(p);
    let r: UseResult;
    if (what === 'dive') r = this.breath.dive(slot, p.uid, p.x, p.y, DEEP.waters);
    else if (what === 'surface') r = this.breath.surface(slot, p.x, p.y, DEEP.waters);
    else if (what === 'mask' || what === 'armor') {
      if (Math.hypot(p.x - DEEP.armor[0], p.y - DEEP.armor[1]) > DEEP.reach) return 'far';
      r = what === 'armor' ? this.forgeCoralArmor(p) : this.breath.give(p.uid, 'mask') ? 'ok' : 'none';
    } else {
      const res = this.deep.command(slot, what, p.x, p.y, (id) => this.zoneSeen(DEEP_ZONE, id));
      this.deepOut(res.events);
      r = res.r;
    }
    if (r === 'ok') this.dirty = this.exDirty = this.posDirty = true;
    return r;
  }

  /** Станции кафе (kingdom.cafe.stations.ts): продукты в лапах и блюда на плите. */
  readonly kitchen = new CafeKitchen();
  private kitchenAt = 0;

  /** `enter`/`leave` у двери, остальное - действия внутри; `buy` - новый корабль за монеты. */
  private cafeCmd(p: Player, what: unknown): UseResult {
    if (typeof what !== 'string' || !this.cafeReady()) return 'locked';
    const slot = this.slotIndex(p);
    const inside = this.kitchen.inside.has(slot);
    if (what === 'sail') return this.sailHome(p);
    if (what === 'visit') return this.sailToWarren(p);
    if (what === 'enter') {
      if (inside || interiorAt(p.x, p.y) !== WARREN_ZONE) return 'bad';
      if (Math.hypot(p.x - CAFE_LAYOUT.door[0], p.y - CAFE_LAYOUT.door[1]) > CAFE_LAYOUT.reach + 20) return 'far';
      this.standUp(p);
      this.kitchen.enter(slot);
      this.cafe.dirty = true;
      this.moveCafe(p, CAFE_LAYOUT.origin.x + CAFE_LAYOUT.inside[0], CAFE_LAYOUT.origin.y + CAFE_LAYOUT.inside[1], 1);
      return 'ok';
    }
    if (!inside) return 'far';
    const c = this.kitchen.inside.get(slot)!;
    if (what === 'leave') {
      if (Math.hypot(c.x - CAFE_LAYOUT.inside[0], c.y - CAFE_LAYOUT.inside[1]) > CAFE_LAYOUT.reach) return 'far';
      this.kitchen.leave(slot);
      this.moveCafe(p, CAFE_LAYOUT.door[0], CAFE_LAYOUT.door[1], 0);
      return 'ok';
    }
    if (what === 'buy') {
      if (Math.hypot(c.x - CAFE_LAYOUT.tray[0], c.y - CAFE_LAYOUT.tray[1]) > CAFE_LAYOUT.reach) return 'far';
      return this.buyCafeShip() ? 'ok' : 'poor';
    }
    const res = this.kitchen.command(this.cafe, slot, what, this.time, this.solo);
    if (res === 'ok') {
      this.exDirty = true;
      this.dirty = true;
    }
    return res;
  }

  /**
   * Из Варрена домой на купленном корабле. Первый отход берёт всю команду; кто вернулся в игру позже, догоняет один:
   * на палубу, если корабль ещё в море, или сразу на берег у причала, если он уже дома. Корабль при этом не переставляется.
   * Пока идут главы самой норы, отплыть нельзя.
   */
  private sailHome(p: Player): UseResult {
    // годится и новый корабль из кафе, и прежний целый (сохранения, прошедшие остров до крушения)
    if (!this.shipUsable()) return 'locked';
    if (this.storyTarget()?.zone === WARREN_ZONE) return 'locked';
    const ashore = (q: Player) => this.kitchen.inside.has(this.slotIndex(q)) || interiorAt(q.x, q.y) === WARREN_ZONE;
    if (!ashore(p)) return 'far';
    const online = this.players.filter((q) => q.online);
    for (const q of online.every(ashore) ? online : [p]) {
      const slot = this.slotIndex(q);
      this.kitchen.leave(slot);
      this.standUp(q);
      q.pw = 0;
      if (this.nav.atBerth()) {
        q.deck = false;
        q.x = BAY.muster.x;
        q.y = BAY.muster.y;
        continue;
      }
      q.deck = true;
      q.lv = slot % 2 ? -36 : 36;
      q.lu = 200;
      [q.x, q.y] = deckToWorld(this.nav.x, this.nav.y, this.nav.h, q.lv, q.lu);
    }
    this.emit('cv');
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
    return 'ok';
  }

  /** Обратно к кафе на своём корабле: от родного причала, когда сюжет никуда не ведёт. Уходят все на палубе. */
  private sailToWarren(p: Player): UseResult {
    if (this.chapter <= WARREN_LAST || !this.shipUsable() || this.storyTarget()) return 'locked';
    const aboard = (q: Player) => q.online && !q.boat && !!this.deckPos(q);
    if (!this.nav.atBerth() || !aboard(p)) return 'far';
    const online = this.players.filter((q) => q.online);
    const def = INTERIORS[WARREN_ZONE];
    for (const q of online.every(aboard) ? online : [p]) {
      const slot = this.slotIndex(q);
      if (this.nav.helm === slot) this.releaseHelm();
      this.standUp(q);
      q.deck = false;
      q.guard = false;
      q.pw = 0;
      q.x = def.spawn.x + (slot === 0 ? -16 : 16);
      q.y = def.spawn.y;
      this.emit('Zi', slot, WARREN_ZONE, 1);
    }
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
    return 'ok';
  }

  private moveCafe(p: Player, x: number, y: number, inside: 0 | 1) {
    p.x = x;
    p.y = y;
    p.pw = 0;
    this.emit('ce', this.slotIndex(p), inside);
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
  }

  private stepCafeWalk(p: Player, dt: number, T: number) {
    const slot = this.slotIndex(p);
    if (p.pw <= 0 || T < p.stunUntil) return;
    this.kitchen.walk(slot, p.ang, KINGDOM.player.speed * p.speedMul * p.pw * (dt / 1000));
    const c = this.kitchen.inside.get(slot)!;
    p.x = CAFE_LAYOUT.origin.x + c.x;
    p.y = CAFE_LAYOUT.origin.y + c.y;
    this.posDirty = true;
  }

  private stepKitchen(dt: number) {
    if (!this.kitchen.jobs.size) return;
    const changed = this.kitchen.step(this.cafe, dt);
    this.kitchenAt += dt;
    // прогресс станций клиенту дважды в секунду, смена состояния - сразу
    if (changed || this.kitchenAt >= 500) {
      this.kitchenAt = 0;
      this.exDirty = true;
      if (changed) this.dirty = true;
    }
  }

  private raceKey = 0;
  /** Головоломки Варрена (kingdom.warren.ts). */
  warren = new Warren();

  private warrenCmd(p: Player, what: unknown): UseResult {
    const slot = this.slotIndex(p);
    if (typeof what !== 'string' || !storyOfChapter(this.chapter) || storyOfChapter(this.chapter)!.zone !== WARREN_ZONE) return 'bad';
    const inside = this.warren.maze.has(slot);
    const racing = this.warren.trials.race.has(slot);
    if (!inside && !racing && interiorAt(p.x, p.y) !== WARREN_ZONE) return 'far';
    if (racing || (!inside && !WARREN_OPS.includes(what as WarrenOp))) return this.trialCmd(p, slot, what);
    if (!WARREN_OPS.includes(what as WarrenOp)) return 'bad';
    const def = INTERIORS[WARREN_ZONE];
    const map = def.points[3];
    if (what === 'enter' && !this.zoneOpen(WARREN_ZONE, map.section)) return 'locked';
    const res = this.warren.command(slot, what as WarrenOp, p.x, p.y, this.zoneSeen(WARREN_ZONE, 0), this.zoneSeen(WARREN_ZONE, 5), [map.x, map.y, map.r + def.reach]);
    if (res.r !== 'ok') return res.r;
    this.warrenOut(res.events);
    return 'ok';
  }

  /** Головоломки 54-58: участок каждой должен быть открыт. */
  private trialCmd(p: Player, slot: number, op: string): UseResult {
    const name = op.split(':')[0];
    const point = name === 'rot' || name === 'compost' || name === 'valve' || name === 'fan' ? 9 : name === 'race' ? 12 : name === 'moon' || name === 'mirror' ? 15 : name === 'torch' || name === 'mount' ? 18 : name === 'accuse' ? 23 : -1;
    if (point >= 0 && !this.zoneOpen(WARREN_ZONE, INTERIORS[WARREN_ZONE].points[point].section)) return 'locked';
    const res = this.warren.trials.command(slot, op, p.x, p.y, (id) => this.zoneSeen(WARREN_ZONE, id), this.time);
    if (res.r === 'ok') this.warrenOut(res.events);
    return res.r;
  }

  private stepRace(p: Player, dt: number, T: number) {
    const slot = this.slotIndex(p);
    const c = this.warren.trials.race.get(slot)!;
    const move = p.pw > 0 && T >= p.stunUntil ? KINGDOM.player.speed * p.speedMul * p.pw * (dt / 1000) : 0;
    const events = this.warren.trials.step(slot, p.ang, move, T);
    if (this.warren.trials.race.has(slot)) {
      p.x = RACE.origin.x + c.x;
      p.y = RACE.origin.y + c.y;
    }
    this.posDirty = true;
    if (events.length) this.warrenOut(events);
  }

  private warrenOut(events: readonly (WarrenEvent | TrialEvent)[]) {
    for (const e of events) {
      if (e.k === 'point') {
        if (!this.zoneSeen(WARREN_ZONE, e.id)) this.completePoint(WARREN_ZONE, e.id);
        continue;
      }
      if (e.k === 'ach') {
        this.achieve(e.id);
        continue;
      }
      if (e.k === 'rabbit') {
        this.emit('wr', e.ms);
        continue;
      }
      if (e.k === 'finish') {
        this.emit('wl', e.first ? 1 : 0);
        continue;
      }
      if (e.k === 'fall') {
        this.emit('wf', e.slot);
        continue;
      }
      const p = this.players[e.slot];
      if (!p) continue;
      this.standUp(p);
      p.x = e.x;
      p.y = e.y;
      p.pw = 0;
      this.emit('we', e.slot, e.inside ? 1 : 0);
    }
    this.dirty = true;
    this.exDirty = true;
    this.posDirty = true;
  }

  private stepMaze(p: Player, dt: number, T: number) {
    const c = this.warren.maze.get(this.slotIndex(p))!;
    if (p.pw <= 0 || T < p.stunUntil) return;
    const before = this.warren.pieces * 8 + this.warren.switches;
    const events = this.warren.step(this.slotIndex(p), p.ang, KINGDOM.player.speed * p.speedMul * p.pw * (dt / 1000));
    if (this.warren.maze.has(this.slotIndex(p))) {
      p.x = MAZE.origin.x + c.x;
      p.y = MAZE.origin.y + c.y;
    }
    this.posDirty = true;
    if (events.length) this.warrenOut(events);
    else if (before !== this.warren.pieces * 8 + this.warren.switches) {
      this.dirty = true;
      this.exDirty = true;
    }
  }

  private work = new Map<string, { zone: number; id: number; done: number }>();
  private workAt = 0;

  /** Продвижение работ: каждый стоящий рядом игрок добавляет своё время. Отошли все - прогресс замирает. */
  private stepWork(dt: number) {
    if (!this.work.size) return;
    this.workAt += dt;
    const tell = this.workAt >= 200;
    if (tell) this.workAt = 0;
    for (const [key, w] of this.work) {
      const def = INTERIORS[w.zone];
      const pt = def.points[w.id];
      const need = storyOfZone(w.zone)?.hold?.[w.id] ?? 0;
      if (this.zoneSeen(w.zone, w.id) || !this.zoneOpen(w.zone, pt.section) || storyOfChapter(this.chapter)?.zone !== w.zone) {
        this.work.delete(key);
        continue;
      }
      const hands = this.players.filter((p) => p.online && p.deadUntil <= 0 && Math.hypot(p.x - pt.x, p.y - pt.y) <= pt.r + def.reach).length;
      w.done += dt * hands;
      if (w.done >= need) {
        this.work.delete(key);
        this.emit('Zh', w.zone, w.id, 100);
        this.completePoint(w.zone, w.id);
      } else if (tell) this.emit('Zh', w.zone, w.id, Math.round((w.done / need) * 100));
    }
  }

  private completePoint(zone: number, id: number) {
      const def = INTERIORS[zone];
      const pt = def.points[id];
      this.zones[zone][1] |= 1 << id;
      this.dirty = true;
      this.emit('Zp', zone, id);
      if (zone === 3) this.ex.onArchivePoint(pt.kind);
      if (storyOfZone(zone)) this.onStoryPoint(storyOfZone(zone)!, id);
      if (def.sections.some((s) => s.gates?.some((g) => g.point === id))) this.refreshWalk();
      const seen = this.zones[zone][1];
      for (const s of def.sections) {
        const condition = s.open;
        if (condition?.kind === 'inspect' && condition.point === id) this.openSection(zone, s.id);
        if (condition?.kind === 'all' && condition.points.every((point) => seen & (1 << point))) this.openSection(zone, s.id);
      }
  }

  /** Открыть участок зоны (идемпотентно; только после предыдущего участка). */
  private openSection(zone: number, section: number): boolean {
    if (section < 1 || section >= INTERIORS[zone].sections.length || this.zoneOpen(zone, section) || !this.zoneOpen(zone, section - 1)) return false;
    this.zones[zone][0] |= 1 << section;
    this.refreshWalk();
    this.dirty = true;
    this.emit('Zo', zone, section);
    if (zone === TEMPLE_ZONE && section === 4) this.fireStory(12);
    return true;
  }

  // ---------------------------------------------------------------- сюжетные зоны блоков 3+ (kingdom.story.ts)

  private storyStart = new Map<string, number>();
  private storyWave = 0;
  private storyMax = 0;
  private storyAt = 0;

  private zoneSeen(zone: number, id: number): boolean {
    return (((this.zones[zone]?.[1] ?? 0) >> id) & 1) === 1;
  }

  /** Живые противники сюжетных зон (всё, что правее границы обычных зон). */
  private storyMobs(): CaveMob[] {
    return this.cave.filter((m) => m.x >= ISLE.x && m.kind === 0);
  }

  /** Правила точек: порядок (ошибка гасит всю последовательность), «после победы», «после другой точки». */
  private inspectStory(rule: StoryZone, id: number): UseResult {
    for (const { seq, limit } of rule.orders ?? []) {
      const at = seq.indexOf(id);
      if (at < 0) continue;
      const key = `${rule.zone}:${seq[0]}`;
      if (at === 0) this.storyStart.set(key, this.time);
      const late = at > 0 && limit !== undefined && this.time - (this.storyStart.get(key) ?? 0) > limit;
      if (at > 0 && (late || !this.zoneSeen(rule.zone, seq[at - 1]))) {
        let clear = 0;
        for (const b of seq) if (this.zoneSeen(rule.zone, b)) clear |= 1 << b;
        this.zones[rule.zone][1] &= ~clear;
        this.dirty = true;
        this.emit('Zr', rule.zone, clear);
        return 'locked';
      }
    }
    const need = rule.after?.[id];
    if (need !== undefined && (!this.zoneSeen(rule.zone, need) || this.storyWave > 0 || this.storyMobs().length > 0)) return 'guard';
    const prior = rule.needs?.[id];
    if (prior !== undefined && !this.zoneSeen(rule.zone, prior)) return 'locked';
    return 'ok';
  }

  /** Точка осмотрена: волны и диалоги. */
  private onStoryPoint(rule: StoryZone, id: number) {
    const w = rule.waves?.[id];
    if (w) {
      this.storyWave = 1;
      this.storyMax = w.plan ? w.plan.length : w.rounds;
      this.storyAt = w.at;
      this.spawnStoryWave(rule, w);
    }
    const talk = STORY_TALK[rule.zone]?.[id];
    if (talk !== undefined) this.fireStory(talk);
  }

  /** Все игроки онлайн - в сюжетной зоне своей главы: домой им не добраться. */
  private onExpedition(): boolean {
    const zone = storyOfChapter(this.chapter)?.zone;
    const online = this.players.filter((p) => p.online);
    return zone !== undefined && online.length > 0 && online.every((p) => interiorAt(p.x, p.y) === zone || this.warren.maze.has(this.slotIndex(p)) || this.warren.trials.race.has(this.slotIndex(p)) || this.kitchen.inside.has(this.slotIndex(p)));
  }

  /** Зона, в которой идёт бой по волнам (-1 - боя нет): незаконченный бой не сохраняется пройденным. */
  private waveZone(): number {
    return this.storyWave > 0 ? (storyOfChapter(this.chapter)?.zone ?? -1) : -1;
  }

  private spawnStoryWave(rule: StoryZone, w: WaveRule) {
    const pt = INTERIORS[rule.zone].points[w.at];
    const round = w.plan?.[this.storyWave - 1];
    const n = round ? (this.solo ? round.nSolo : round.n) : this.solo ? w.nSolo : w.n;
    const hp = Math.max(1, Math.ceil((round ? round.hp : rule.mob.hp) * (this.solo && !(round && round.hp >= BIG_HP) ? CAVE_MOB.hpSolo : this.solo ? 0.7 : 1)));
    this.emit('Zq', rule.zone, this.storyWave, this.storyMax, w.at);
    const heal = this.solo ? w.healSolo : undefined;
    if (heal) for (const p of this.players) if (p.online && p.deadUntil <= 0) p.hp = Math.min(KINGDOM.player.maxHp, p.hp + heal);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.storyWave;
      let x = pt.x + Math.cos(a) * 112;
      let y = pt.y + Math.sin(a) * 100;
      // участок уже волны: за краем противник застыл бы, и волна не кончалась
      if (!insideRects(x, y, this.walk)) [x, y] = this.nearestWalk(x, y);
      this.cave.push({ id: this.nextCaveId++, slot: -5, kind: 0, x, y, hx: x, hy: y, hp, maxHp: hp, atkAt: this.time + 1100, face: 0, mode: 0, until: 0, tx: x, ty: y });
    }
    this.dirty = true;
  }

  /** Куда сюжет переносит игрока сейчас (-1 - никуда). */
  private storyTarget(): StoryZone | undefined {
    const rule = storyOfChapter(this.chapter);
    // подглава ещё не открыта (нет в реестре): на её территорию никого не переносим
    if (!rule || !chapterDefOf(this.campaignReg, this.chapter)) return undefined;
    if (this.invite && rule.zone === WARREN_ZONE) return undefined;
    if (this.lingering() !== undefined) return undefined;
    if (rule.gate !== undefined && !this.ex.has(rule.gate)) return undefined;
    if (this.chapter > WARREN_LAST && this.southPending()) return undefined;
    return rule;
  }

  private byFerry(from: number, target: StoryZone): boolean {
    return from === ISLE.zone && target.zone === RABBIT_SHIP.to;
  }

  private enterStoryZone(p: Player, target: StoryZone) {
    const def = INTERIORS[target.zone];
    this.standUp(p);
    this.cancelFish(p, 0);
    p.boat = 0;
    p.deck = false;
    p.guard = false;
    p.pw = 0;
    p.x = def.spawn.x + (this.slotIndex(p) === 0 ? -16 : 16);
    p.y = def.spawn.y;
    this.dirty = true;
    this.posDirty = true;
    this.emit('Zi', this.slotIndex(p), target.zone, 1);
    const talk = STORY_TALK[target.zone]?.[-1];
    if (talk !== undefined) this.fireStory(talk);
  }

  /**
   * Переход с острова на кроличьем корабле: дошёл до плота - на борту; все, кто в игре и ещё на острове, на борту - отплытие,
   * через `RABBIT_SHIP.ms` приход в Варрен. Ничего не хранится: после перезапуска или переподключения надо просто снова встать у плота.
   */
  readonly rabbit = { aboard: new Set<number>(), until: 0 };

  private stepFerry(target: StoryZone | undefined, T: number) {
    const F = this.rabbit;
    const here = target && target.zone === RABBIT_SHIP.to ? this.players.filter((p) => p.online && interiorAt(p.x, p.y) === ISLE.zone) : [];
    const slots = here.map((p) => this.slotIndex(p));
    let changed = false;
    for (const slot of [...F.aboard]) if (!slots.includes(slot)) changed = F.aboard.delete(slot);
    const def = INTERIORS[ISLE.zone];
    for (const p of here) {
      const slot = this.slotIndex(p);
      if (F.aboard.has(slot) || p.deadUntil > 0 || Math.hypot(p.x - def.exit.x, p.y - def.exit.y) > def.exit.r + def.reach) continue;
      this.standUp(p);
      p.pw = 0;
      F.aboard.add(slot);
      changed = true;
    }
    const mask = [...F.aboard].reduce((m, slot) => m | (1 << slot), 0);
    if (changed) this.emit('ma', mask);
    if (!here.length || F.aboard.size < here.length) {
      // отплытие отменено без смены состава (зашёл напарник не на борту): клиенту тоже `ma`
      if (F.until && !changed) this.emit('ma', mask);
      F.until = 0;
    } else if (!F.until) {
      F.until = T + RABBIT_SHIP.ms;
      this.emit('mv', RABBIT_SHIP.ms);
    } else if (T >= F.until) {
      F.until = 0;
      F.aboard.clear();
      for (const p of here) this.enterStoryZone(p, target!);
    }
  }

  /** Сюжетные зоны: перенос по главам (шторм, спасение), выход после последней главы, волны и противники. */
  private stepZoneStory(dt: number, T: number) {
    const target = this.storyTarget();
    this.stepFerry(target, T);
    for (const p of this.players) {
      if (!p.online || p.deadUntil > 0) continue;
      if (this.warren.maze.has(this.slotIndex(p)) || this.warren.trials.race.has(this.slotIndex(p)) || this.kitchen.inside.has(this.slotIndex(p))) continue;
      const z = interiorAt(p.x, p.y);
      // с острова потерпевших в Варрен только на кроличьем корабле (stepFerry)
      if (target && z !== target.zone) {
        if (!this.byFerry(z, target)) this.enterStoryZone(p, target);
        // из Варрена домой только своим ходом на новом корабле (sailHome)
      } else if (!target && z >= 4 && z !== WARREN_ZONE && z !== this.lingering() && storyOfZone(z) && storyOfZone(z)!.to < this.chapter) {
        const def = INTERIORS[z];
        p.x = def.entrance.out.x + (this.slotIndex(p) === 0 ? -22 : 22);
        p.y = def.entrance.out.y;
        this.dirty = true;
        this.posDirty = true;
        this.emit('Zi', this.slotIndex(p), z, 0);
      }
    }
    const rule = target;
    const here = rule ? this.players.filter((p) => p.online && p.deadUntil <= 0 && interiorAt(p.x, p.y) === rule.zone) : [];
    const mobs = this.storyMobs();
    if (!rule || here.length === 0) {
      if (mobs.length) {
        this.cave = this.cave.filter((m) => m.x < ISLE.x);
        this.dirty = true;
      }
      // бой прерван (все погибли или ушли): точка, поднявшая волны, снова не осмотрена - противника нельзя обойти
      if (rule && this.storyWave > 0) {
        this.zones[rule.zone][1] &= ~(1 << this.storyAt);
        this.dirty = true;
        this.emit('Zr', rule.zone, 1 << this.storyAt);
      }
      this.storyWave = 0;
      return;
    }
    if (this.storyWave > 0 && mobs.length === 0) {
      const w = rule.waves?.[this.storyAt];
      if (w && this.storyWave < this.storyMax) {
        this.storyWave++;
        this.spawnStoryWave(rule, w);
      } else {
        this.storyWave = 0;
        this.emit('Zw', rule.zone);
      }
    }
    for (const m of mobs) {
      const big = m.maxHp >= BIG_HP;
      const C = big ? { ...rule.mob, dmg: rule.mob.dmg + 1, biteRange: rule.mob.biteRange + 18, biteMs: rule.mob.biteMs + 300, speed: rule.mob.speed * 0.78 } : rule.mob;
      const step = (C.speed * dt) / 1000;
      let tgt: Player | null = null;
      let td: number = C.aggro;
      for (const p of here) {
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < td && Math.hypot(p.x - m.hx, p.y - m.hy) <= C.leash) {
          td = d;
          tgt = p;
        }
      }
      const go = (x: number, y: number, st: number) => {
        const d = Math.hypot(x - m.x, y - m.y) || 1;
        [m.x, m.y] = moveWithin(this.walk, m.x, m.y, m.x + ((x - m.x) / d) * Math.min(st, d), m.y + ((y - m.y) / d) * Math.min(st, d));
        m.face = Math.atan2(y - m.y, x - m.x);
      };
      if (!tgt) {
        if (Math.hypot(m.hx - m.x, m.hy - m.y) > 6) go(m.hx, m.hy, step * 0.7);
        continue;
      }
      const reach = C.biteRange + KINGDOM.player.radius * 0.5;
      if (td > reach * 0.8) go(tgt.x, tgt.y, step);
      else m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
      if (td <= reach && T >= m.atkAt) {
        m.atkAt = T + C.biteMs;
        this.emit('Cv', m.id);
        this.hurtPlayer(tgt, C.dmg, T, m.x, m.y, false, C.stun);
        // пиявки из топи не только кусают, но и цепляются
        const bitten = this.slotIndex(tgt);
        if (rule.zone === SWAMP_ZONE && this.rand() < 0.35 && this.bog.bite(bitten, tgt.uid, this.solo ? 1 : BOG.leech.max)) {
          this.exDirty = true;
          this.emit('bx', 'leech', bitten);
        }
      }
    }
  }

  /** Игрок на контрольной точке/в зоне: триггеры участков, противники шахты (только пока в зоне есть игрок). */
  private stepInterior(dt: number, T: number) {
    this.stepZoneStory(dt, T);
    this.stepWork(dt);
    this.stepWarren(T);
    this.stepBog(dt, T);
    this.stepOath(dt, T);
    this.stepDeep(dt, T);
    this.stepKitchen(dt);
    const inside = this.players.filter((p) => p.online && interiorAt(p.x, p.y) >= 0);
    this.stepTemple(dt, T, inside.filter((p) => interiorAt(p.x, p.y) === TEMPLE_ZONE));
    if (inside.length === 0) {
      if (this.cave.some((m) => m.kind < 2 && m.x < ISLE.x)) {
        this.cave = this.cave.filter((m) => m.kind >= 2 || m.x >= ISLE.x);
        this.dirty = true;
      }
      return;
    }
    for (const def of INTERIORS) {
      if (this.chapter < def.chapter) continue;
      for (const s of def.sections) {
        if (!s.open || s.open.kind !== 'trigger' || this.zoneOpen(def.id, s.id)) continue;
        const t = s.open;
        if (inside.some((p) => p.deadUntil <= 0 && interiorAt(p.x, p.y) === def.id && Math.hypot(p.x - t.x, p.y - t.y) <= t.r)) this.openSection(def.id, s.id);
      }
    }
    const mine = inside.filter((p) => interiorAt(p.x, p.y) === 0);
    if (mine.length) this.stepCave(dt, T, mine);
    else if (this.cave.some((m) => m.kind < 2 && m.x < ISLE.x)) this.cave = this.cave.filter((m) => m.kind >= 2 || m.x >= ISLE.x);
  }

  private inspectTemple(p: Player, id: number): UseResult {
    const seen = this.zones[TEMPLE_ZONE][1];
    if (id === TEMPLE_CROWN_POINT) return this.beasts & TEMPLE_BOSS_BIT ? 'ok' : 'locked';
    const prereqs: Record<number, number> = { 4: 1 << 3, 5: (1 << 3) | (1 << 4), 8: 1 << 7, 9: 1 << 7, 16: 1 << 15, 17: 1 << 15 };
    const required = prereqs[id] ?? 0;
    if ((seen & required) !== required) return 'locked';
    if ((id === 12 || id === 13) && !this.templeGuardClear) return 'locked';
    const loot = TEMPLE_CHESTS[id];
    if (!loot) return 'ok';
    const items = loot.flatMap(([code, count]) => Array<string>(count).fill(code));
    const carry = Math.max(0, Math.min(items.length, this.capacity() - p.carry.length));
    if (items.length - carry > Math.max(0, this.storeCap() - this.storeTotal())) return 'cap';
    p.carry.push(...items.slice(0, carry));
    for (const item of items.slice(carry)) this.setStore(item, (this.store[item] ?? 0) + 1);
    this.posDirty = true;
    return 'ok';
  }

  private fallFromTempleBridge(p: Player, nx: number, ny: number, T: number): boolean {
    if (interiorAt(p.x, p.y) !== TEMPLE_ZONE) return false;
    if (!TEMPLE_PITS.some((r) => p.x >= r.x0 - 22 && p.x <= r.x1 + 22 && p.y >= r.y0 && p.y <= r.y1)) {
      this.templeSafe.set(p, { x: p.x, y: p.y });
    }
    if (!insideRects(nx, ny, this.walk) || !pitAt(nx, ny)) return false;
    const def = INTERIORS[TEMPLE_ZONE];
    const section = sectionAt(def, p.x, p.y);
    const cp = this.templeSafe.get(p) ?? def.sections[Math.max(0, section)].checkpoint;
    this.hurtPlayer(p, Math.min(TEMPLE.fallDmg, p.hp - 1), T, p.x, p.y, true);
    p.x = cp.x;
    p.y = cp.y;
    p.pw = 0;
    this.emit('Zi', this.slotIndex(p), TEMPLE_ZONE, 2, p.x, p.y);
    return true;
  }

  private stepTemple(dt: number, T: number, inside: Player[]) {
    const def = INTERIORS[TEMPLE_ZONE];
    const live = inside.filter((p) => p.deadUntil <= 0);
    for (const p of this.templeSafe.keys()) if (!live.includes(p)) this.templeSafe.delete(p);
    for (const p of this.templeTrapHits.keys()) if (!live.includes(p)) this.templeTrapHits.delete(p);
    if (this.zoneOpen(TEMPLE_ZONE, 2) && live.length) {
      for (const [i, trap] of TEMPLE_TRAPS.entries()) {
        const phase = trapState(trap.off, T);
        const before = trapState(trap.off, T - dt);
        if (phase !== before && phase && live.some((p) => Math.hypot(p.x - trap.x, p.y - trap.y) <= 260)) {
          this.emit(phase === 1 ? 'Tw' : 'Cr', trap.x, trap.y);
        }
        if (phase !== 2) continue;
        const cycle = Math.floor((T + trap.off) / TEMPLE_PERIOD);
        for (const p of live) {
          const hits = this.templeTrapHits.get(p) ?? [];
          if (hits[i] === cycle || Math.hypot(p.x - trap.x, p.y - trap.y) > trap.r) continue;
          hits[i] = cycle;
          this.templeTrapHits.set(p, hits);
          this.hurtPlayer(p, TEMPLE.trapDmg, T, trap.x, trap.y, true);
        }
      }
    }
    if (this.templeGuardClear || !this.zoneOpen(TEMPLE_ZONE, 3)) return;
    const here = live.filter((p) => p.deadUntil <= 0 && sectionAt(def, p.x, p.y) === 3);
    const guards = this.cave.filter((m) => m.slot === -2);
    if (this.templeGuardActive && guards.length === 0) {
      this.templeGuardActive = false;
      this.templeGuardClear = true;
      this.dirty = true;
    } else if (here.length === 0) {
      this.cave = this.cave.filter((m) => m.slot !== -2);
      this.templeGuardActive = false;
    } else if (!this.templeGuardActive) {
      if (!here.some((p) => p.x >= TEMPLE_GUARDS.awakeX)) return;
      const count = templeGuardCount(this.solo);
      for (let i = 0; i < count; i++) {
        const { x, y } = TEMPLE_GUARDS.spots[i];
        this.spawnStoneGuard(TEMPLE_GUARDS.kinds[i], x, y, -2, T);
      }
      this.templeGuardActive = true;
    } else this.stepStoneGuards(guards, here, dt, T);
  }

  /** Пещерные противники: рождаются на открытых участках, пока медведь жив; крыса бежит и кусает, летучая мышь пикирует и отлетает. */
  private stepCave(dt: number, T: number, inside: Player[]) {
    if (this.beasts & 4 || this.chapter !== GOLD.chapter) {
      if (this.cave.some((m) => m.kind < 2 && m.x < ISLE.x)) {
        this.cave = this.cave.filter((m) => m.kind >= 2 || m.x >= ISLE.x);
        this.dirty = true;
      }
      return;
    }
    CAVE_MOB.spawns.forEach((sp, i) => {
      if (this.cave.some((m) => m.slot === i) || T < this.caveBack[i] || !this.zoneOpen(0, sp.section)) return;
      if (inside.some((p) => Math.hypot(p.x - sp.x, p.y - sp.y) < 170)) return;
      const D = sp.kind === 1 ? CAVE_MOB.bat : CAVE_MOB.rat;
      const hp = Math.max(1, Math.ceil(D.hp * (this.solo ? CAVE_MOB.hpSolo : 1)));
      this.cave.push({ id: this.nextCaveId++, slot: i, kind: sp.kind, x: sp.x, y: sp.y, hx: sp.x, hy: sp.y, hp, maxHp: hp, atkAt: T + 900, face: 0, mode: 0, until: 0, tx: sp.x, ty: sp.y });
      this.dirty = true;
    });
    for (const m of this.cave) {
      if (m.kind >= 2 || m.x >= ISLE.x) continue;
      const D = m.kind === 1 ? CAVE_MOB.bat : CAVE_MOB.rat;
      const step = (D.speed * dt) / 1000;
      let tgt: Player | null = null;
      let td: number = D.aggro;
      for (const p of inside) {
        if (p.deadUntil > 0 || p.boat) continue;
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < td && Math.hypot(p.x - m.hx, p.y - m.hy) <= D.leash) {
          td = d;
          tgt = p;
        }
      }
      const go = (x: number, y: number, st: number) => {
        const d = Math.hypot(x - m.x, y - m.y) || 1;
        [m.x, m.y] = moveWithin(this.walk, m.x, m.y, m.x + ((x - m.x) / d) * Math.min(st, d), m.y + ((y - m.y) / d) * Math.min(st, d));
        m.face = Math.atan2(y - m.y, x - m.x);
      };
      if (!tgt) {
        m.mode = 0;
        if (Math.hypot(m.hx - m.x, m.hy - m.y) > 6) go(m.hx, m.hy, step * 0.7);
        continue;
      }
      if (m.kind === 0) {
        const reach = CAVE_MOB.rat.biteRange + KINGDOM.player.radius * 0.5;
        if (td > reach * 0.8) go(tgt.x, tgt.y, step);
        else m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
        if (td <= reach && T >= m.atkAt) {
          m.atkAt = T + CAVE_MOB.rat.biteMs;
          this.emit('Cv', m.id);
          this.hurtPlayer(tgt, CAVE_MOB.rat.dmg, T, m.x, m.y);
        }
        continue;
      }
      // летучая мышь: кружит у цели, пикирует по прямой и отлетает
      const B = CAVE_MOB.bat;
      if (m.mode === 0) {
        const a = T / 380 + m.id;
        go(tgt.x + Math.cos(a) * 110, tgt.y + Math.sin(a) * 110, step);
        if (T >= m.atkAt && td < 260) {
          m.mode = 1;
          m.until = T + B.swoopMs;
          m.tx = tgt.x;
          m.ty = tgt.y;
          this.emit('Cw', m.id);
        }
      } else if (m.mode === 1) {
        go(m.tx, m.ty, step * 2);
        const hitD = B.biteRange + KINGDOM.player.radius * 0.5;
        if (Math.hypot(tgt.x - m.x, tgt.y - m.y) <= hitD) {
          this.emit('Cv', m.id);
          this.hurtPlayer(tgt, B.dmg, T, m.x, m.y);
          m.mode = 2;
          m.until = T + 700;
          m.atkAt = T + B.biteMs;
        } else if (T >= m.until || Math.hypot(m.tx - m.x, m.ty - m.y) < 6) {
          m.mode = 2;
          m.until = T + 700;
          m.atkAt = T + B.biteMs * 0.7;
        }
      } else {
        go(m.x + (m.x - tgt.x), m.y + (m.y - tgt.y), step * 0.9);
        if (T >= m.until) m.mode = 0;
      }
    }
  }

  private hitCave(m: CaveMob, dmg: number, slot: number, T: number) {
    if (m.hp <= 0 || !this.cave.includes(m)) return;
    m.hp = Math.max(0, m.hp - dmg);
    this.emit('Ca', slot, m.id, Math.ceil(m.hp), dmg);
    if (m.hp > 0) {
      // кусающая крыса отвлекается на ударившего: пауза укуса не сбрасывается, но мышь отлетает
      if (m.kind === 1 && m.mode === 1) {
        m.mode = 2;
        m.until = T + 600;
      }
      return;
    }
    this.cave = this.cave.filter((x) => x !== m);
    if (m.kind === 6) {
      this.guardianWards &= ~(1 << m.mode);
      this.emit('Xw', this.guardianWards);
    }
    if (m.slot >= 0) this.caveBack[m.slot] = T + CAVE_MOB.respawnMs;
    // последний медвежонок побеждён: этап пройден, дальше выходит большой медведь
    if (m.slot === BEAR_CUBS.slot && !this.cave.some((x) => x.slot === BEAR_CUBS.slot)) this.bearCubsDone = true;
    this.emit('Ck', m.id, Math.round(m.x), Math.round(m.y), m.kind);
    this.dirty = true;
  }

  /** Пещерный медведь побеждён: шахта открыта для добычи (однократно: флаг зверя + идемпотентный `setMineOpen`), противники уходят, диалог путешественника. */
  private caveBearDown() {
    this.cave = this.cave.filter((m) => m.kind >= 2 || m.x >= ISLE.x);
    this.setMineOpen(true);
    this.fireStory(DIALOG_BEAR_DOWN);
    this.emit('Zb', 0);
  }

  // ---------------------------------------------------------------- главы 23-25: медведь, крепость, король лисиц

  /** Щитовик режет удар спереди (по взгляду) до минимума; сзади урон полный. */
  private foxHit(f: Fox, dmg: number, fx: number, fy: number): { dmg: number; blocked: boolean } {
    if (f.kind !== 5) return { dmg, blocked: false };
    let da = Math.abs(Math.atan2(fy - f.y, fx - f.x) - (f.face ?? 0));
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da > FOX_FORT.shieldArc / 2) return { dmg, blocked: false };
    return { dmg: Math.max(1, Math.round(dmg * FOX_FORT.shieldCut)), blocked: true };
  }

  private beastRadius(b: Beast): number {
    if (b.type === 3) return TEMPLE_GUARDIAN.radius;
    if (b.type === 4) return DIAMOND_GUARDIAN.radius;
    return b.type === 0 ? BEAR.radius : b.type === 2 ? CAVE_BEAR.radius : KING.radius;
  }

  /** Здоровье зверя: 0 лесной медведь, 1 король лисиц, 2 пещерный медведь (в соло по `hpSolo` каждого). */
  private beastMaxHp(type: number): number {
    if (type === 3) return Math.round(TEMPLE_GUARDIAN.hp * (this.solo ? SOLO.bossHpMul : 1));
    if (type === 4) return Math.round(DIAMOND_GUARDIAN.hp * (this.solo ? SOLO.bossHpMul : 1));
    const C = type === 0 ? BEAR : type === 2 ? CAVE_BEAR : KING;
    return Math.max(1, Math.round(C.hp * (this.solo ? C.hpSolo : 1)));
  }

  /** Попадание по зверю (меч или стрела). */
  private hitBeast(b: Beast, dmg: number, slot: number) {
    if (b.hp <= 0) return;
    if (b.type >= 3 && this.guardianWards) {
      this.emit('Tb', b.id);
      return;
    }
    const transition = b.type >= 3 && b.phase < 3 ? (b.phase === 1 ? this.gcfg(b).shieldAt : this.gcfg(b).rageAt) : 0;
    b.hp = Math.max(Math.floor(b.maxHp * transition), b.hp - dmg);
    this.emit('Yh', slot, b.hp, dmg);
    if (transition && b.hp <= Math.floor(b.maxHp * transition)) this.enterGuardianPhase(b, this.time);
    if (b.hp <= 0) this.killBeast(b);
  }

  private killBeast(b: Beast) {
    this.beast = null;
    this.foeShots = [];
    this.emit('Yk', b.type, Math.round(b.x), Math.round(b.y));
    if (b.type === 4) {
      this.secret.w = true;
      this.emitSecret(32);
    } else this.beasts |= 1 << b.type;
    this.dirty = true;
    this.statsDirty = true;
    if (b.type === 1) this.surrenderFortress();
    if (b.type === 2) this.caveBearDown();
    if (b.type >= 3) this.clearGuardian();
  }

  /** Король повержен: охрана сдаётся, все оставшиеся пленные свободны (ждут лодку), лисы больше не враги. */
  private surrenderFortress() {
    for (const f of this.foxes) this.emit('Fk', f.id);
    this.foxes = [];
    this.foxLive = false;
    const ids: number[] = [];
    for (const r of this.residents.filter((x) => x.st === RES_FOX).sort((a, b) => a.id - b.id)) {
      r.st = RES_WAIT;
      r.cell = 0;
      r.until = 0;
      ids.push(r.id);
    }
    if (ids.length) {
      this.stats.freed += ids.length;
      this.digestNow = true;
      this.emit('Fr', 4, ...ids);
    }
    this.fort |= FORT_BIT.yard | FORT_BIT.gate | FORT_BIT.cages | FORT_BIT.court;
    this.refreshWalk();
    this.emit('Yv');
  }

  /** Крепость: охрана внешнего двора появляется, когда в крепость вошёл игрок (если двор ещё не очищен). */
  private fortInit() {
    this.fortReady = true;
    if (this.beasts & 2 || this.fort & FORT_BIT.yard) return;
    for (const g of FORT.guards) {
      const base = g.kind === 5 || g.kind === 6 || g.kind === 7 ? FOX_FORT.hp[g.kind] : FOX_ISLE.hp[g.kind];
      const hp = Math.max(1, Math.ceil(base * (this.solo ? FOX_ISLE.hpSolo : 1)));
      this.foxes.push({ id: this.nextFoxId++, kind: g.kind, zone: 2, x: g.x, y: g.y, hx: g.x, hy: g.y, hp, maxHp: hp, atkAt: 0, target: -1, face: Math.PI / 2, dashAt: 3000, aggro: g.kind === 6 ? FOX_FORT.archer.max : 190 });
    }
    this.dirty = true;
  }

  /** Крепость: главный двор достигнут (за открытыми воротами). */
  private stepFort() {
    if (this.chapter < 24 || this.fort & FORT_BIT.court || !(this.fort & FORT_BIT.gate)) return;
    if (this.players.some((p) => p.online && p.deadUntil <= 0 && !p.boat && territoryAt(p.x, p.y) === FORT.territory && p.y >= FORT.courtY)) {
      this.fort |= FORT_BIT.court;
      this.dirty = true;
      this.emit('Yc');
    }
  }

  /** Все живые игроки территории зверя (в радиусе от точки). */
  private liveNear(x: number, y: number, r: number): Player[] {
    return this.players.filter((p) => p.online && p.deadUntil <= 0 && !p.boat && Math.hypot(p.x - x, p.y - y) <= r);
  }

  private trySpawnBeast(T: number) {
    if (this.secret.o && !this.secret.w) {
      if (this.players.some((p) => p.online && p.deadUntil <= 0 && insideRects(p.x, p.y, [SECRET.arena]))) this.spawnBeast(4, T);
      return;
    }
    if (this.chapter === 30 && !(this.beasts & TEMPLE_BOSS_BIT) && this.zoneOpen(TEMPLE_ZONE, 5)) {
      if (this.liveNear(BOSS_ARENA.x, BOSS_ARENA.y, BOSS_ARENA.r + 30).length) this.spawnBeast(3, T);
      return;
    }
    if (this.chapter === 23 && !(this.beasts & 1)) {
      if (!this.liveNear(FOREST.cave.x, FOREST.cave.y, BEAR.wake).length) return;
      if (this.bearCubsDone) this.spawnBeast(0, T);
      else if (!this.cave.some((m) => m.slot === BEAR_CUBS.slot)) this.spawnCubs(T);
    } else if (this.chapter === 25 && !(this.beasts & 2)) {
      if (this.liveNear(FORT.arena.x, FORT.arena.y, KING.wake).length) this.spawnBeast(1, T);
    } else if (this.chapter === GOLD.chapter && !(this.beasts & 4) && this.zoneOpen(0, 3)) {
      if (this.liveNear(CAVE_BEAR.home.x, CAVE_BEAR.home.y, CAVE_BEAR.wake).length) this.spawnBeast(2, T);
    }
  }

  private spawnBeast(type: 0 | 1 | 2 | 3 | 4, T: number) {
    const home = type === 4 ? SECRET.spawn : type === 3 ? BOSS_SPAWN : type === 0 ? FOREST.cave : type === 2 ? CAVE_BEAR.home : FORT.arena;
    const maxHp = this.beastMaxHp(type);
    const b: Beast = { id: this.nextBeastId++, type, x: home.x, y: home.y, hx: home.x, hy: home.y, hp: maxHp, maxHp, phase: 1, face: Math.PI / 2, engaged: false, atk: null, gcd: T + (type === 0 ? BEAR.firstMs : type === 2 ? CAVE_BEAR.firstMs : KING.firstMs), cd: {}, chain: null };
    if (type >= 3) {
      b.gcd = T + 1800;
      b.cd.pattern = 0;
    } else if (type === 0) {
      b.cd.charge = T + 4500;
    } else if (type === 2) {
      b.cd.rocks = T + 6000;
      b.cd.charge = T + 5000;
    } else {
      b.cd.summon = T + KING.firstMs + 2500;
    }
    this.beast = b;
    this.emit('Yw', type, Math.round(b.x), Math.round(b.y), maxHp);
    this.beginAttack(b, 'roar', T, type === 0 ? BEAR.roarMs : type === 2 ? CAVE_BEAR.roarMs : type >= 3 ? 1300 : KING.roarMs, 0, 0, 0);
    this.dirty = true;
  }

  private foxesOfKing(): number {
    return this.foxes.filter((f) => f.zone === 3).length;
  }

  private beginAttack(b: Beast, kind: BeastAtk['kind'], T: number, windup: number, ang: number, tx: number, ty: number, zones: { x: number; y: number }[] = []) {
    const code = { swipe: 0, charge: 1, slam: 2, roar: 3, summon: 4, shots: 5, traps: 6, slash: 7, dash: 8, rocks: 9, wave: 10 }[kind];
    b.atk = { kind, goAt: T + windup, until: T + windup, ang, tx, ty, zones, hit: [] };
    b.face = b.type >= 3 ? ang : ang || b.face;
    this.emit('Ya', b.type, code, this.deg(b.face), windup);
  }

  private cancelBeast(b: Beast) {
    b.atk = null;
    b.chain = null;
  }

  /** Сбросить бой: помощники короля уходят, снаряды исчезают. */
  private clearHelpers() {
    for (const f of this.foxes.filter((x) => x.zone === 3)) this.emit('Fk', f.id);
    this.foxes = this.foxes.filter((x) => x.zone !== 3);
    this.foeShots = [];
  }

  /** Глава 23: медвежата у пещеры. Не сохраняются: после перезапуска сервера выходят заново, пока этап не пройден. */
  private spawnCubs(T: number) {
    const C = BEAR_CUBS;
    for (const q of C.spots.slice(0, this.solo ? C.countSolo : C.spots.length)) {
      const x = FOREST.cave.x + q.dx;
      const y = FOREST.cave.y + q.dy;
      this.cave.push({ id: this.nextGuardMobId++, slot: C.slot, kind: C.kind, x, y, hx: x, hy: y, hp: C.hp, maxHp: C.hp, atkAt: T + 900, face: Math.PI / 2, mode: 0, until: 0, tx: x, ty: y });
    }
    this.dirty = true;
  }

  /** Медвежата: бегут к ближнему игроку и кусают после замаха; без целей возвращаются к пещере и залечиваются. */
  private stepCubs(dt: number, T: number) {
    const C = BEAR_CUBS;
    const cubs = this.cave.filter((m) => m.slot === C.slot);
    if (!cubs.length) return;
    if (this.chapter !== 23 || this.beasts & 1) {
      this.cave = this.cave.filter((m) => m.slot !== C.slot);
      this.dirty = true;
      return;
    }
    const alive = this.players.filter((p) => p.online && p.deadUntil <= 0 && !p.boat && Math.hypot(p.x - FOREST.cave.x, p.y - FOREST.cave.y) <= BEAR.leash);
    const step = (C.speed * dt) / 1000;
    const reach = C.biteRange + KINGDOM.player.radius * 0.5;
    for (const m of cubs) {
      const go = (x: number, y: number, st: number) => {
        const d = Math.hypot(x - m.x, y - m.y) || 1;
        [m.x, m.y] = moveWithin(this.walk, m.x, m.y, m.x + ((x - m.x) / d) * Math.min(st, d), m.y + ((y - m.y) / d) * Math.min(st, d));
        m.face = Math.atan2(y - m.y, x - m.x);
      };
      let tgt: Player | null = null;
      let td = Infinity;
      for (const p of alive) {
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < td) {
          td = d;
          tgt = p;
        }
      }
      if (!tgt) {
        m.mode = 0;
        m.hp = Math.min(m.maxHp, m.hp + (m.maxHp * BEAR.resetHealPerSec * dt) / 1000);
        if (Math.hypot(m.hx - m.x, m.hy - m.y) > 6) go(m.hx, m.hy, step);
        continue;
      }
      if (m.mode === 1) {
        m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
        if (T < m.until) continue;
        m.mode = 0;
        m.atkAt = T + C.biteMs;
        // от замаха можно отойти
        if (td <= reach + 16) {
          this.emit('Cv', m.id);
          this.hurtPlayer(tgt, C.dmg, T, m.x, m.y);
        }
        continue;
      }
      if (td > reach * 0.8) go(tgt.x, tgt.y, step);
      else m.face = Math.atan2(tgt.y - m.y, tgt.x - m.x);
      if (td <= reach && T >= m.atkAt) {
        m.mode = 1;
        m.until = T + C.windupMs;
      }
    }
  }

  private stepBeast(dt: number, T: number) {
    this.stepCubs(dt, T);
    if (!this.beast) {
      this.trySpawnBeast(T);
      if (!this.beast) return;
    }
    const b = this.beast;
    if (b.type >= 3) {
      this.stepGuardian(b, dt, T);
      return;
    }
    const C = b.type === 0 ? BEAR : b.type === 2 ? CAVE_BEAR : KING;
    if (b.type === 2) [b.x, b.y] = this.clampToBounds(b.x, b.y, CAVE_BEAR.bounds);
    const alive =
      b.type === 2
        ? this.players.filter((p) => p.online && p.deadUntil <= 0 && !p.boat && p.x >= CAVE_BEAR.bounds.x0 - 40 && p.x <= CAVE_BEAR.bounds.x1 && p.y >= CAVE_BEAR.bounds.y0 && p.y <= CAVE_BEAR.bounds.y1)
        : this.players.filter((p) => p.online && p.deadUntil <= 0 && !p.boat && Math.hypot(p.x - b.hx, p.y - b.hy) <= (C as typeof BEAR).leash);
    const wrongChapter = (b.type === 0 && this.chapter !== 23) || (b.type === 1 && this.chapter !== 25) || (b.type === 2 && this.chapter !== GOLD.chapter);
    if (wrongChapter) {
      this.beast = null;
      return;
    }
    if (alive.length === 0) {
      // бой брошен или оба игрока погибли: зверь возвращается и залечивает раны, ничего не блокируется
      if (b.engaged || b.atk) {
        this.cancelBeast(b);
        b.engaged = false;
        if (b.type === 1) this.clearHelpers();
        this.emit('Yr', b.type);
      }
      b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * C.resetHealPerSec * dt) / 1000);
      b.phase = b.hp / b.maxHp <= (b.type === 0 ? BEAR.enrageFrac : b.type === 2 ? CAVE_BEAR.enrageFrac : KING.phase3Frac) ? b.phase : 1;
      const d = Math.hypot(b.hx - b.x, b.hy - b.y);
      if (d > 3) {
        const st = Math.min(d, (C.speed * 1.5 * dt) / 1000);
        [b.x, b.y] = moveWithin(this.walk, b.x, b.y, b.x + ((b.hx - b.x) / d) * st, b.y + ((b.hy - b.y) / d) * st);
      } else if (b.hp >= b.maxHp && !this.players.some((p) => p.online && Math.hypot(p.x - b.hx, p.y - b.hy) <= 1100)) {
        this.beast = null;
        this.emit('Yd', b.type);
      }
      return;
    }
    b.engaged = true;
    // фазы
    const frac = b.hp / b.maxHp;
    const ph = b.type === 0 ? (frac <= BEAR.enrageFrac ? 2 : 1) : b.type === 2 ? (frac <= CAVE_BEAR.enrageFrac ? 2 : 1) : frac <= KING.phase3Frac ? 3 : frac <= KING.phase2Frac ? 2 : 1;
    if (ph > b.phase) {
      b.phase = ph;
      this.cancelBeast(b);
      this.emit('Yp', b.type, ph);
      this.beginAttack(b, 'roar', T, C.roarMs, b.face, 0, 0);
      b.gcd = T + C.roarMs + 600;
      if (b.type === 1) {
        b.cd.traps = T + 3500;
        b.cd.shots = T + 6000;
        b.cd.dash = T + 4000;
        b.cd.summon = T + KING.summon.everyMs;
      } else if (b.type === 2) {
        b.cd.charge = T + 3000;
        b.cd.rocks = T + 2200;
      } else {
        b.cd.charge = T + 2500;
        b.cd.slam = T + 3500;
      }
    }
    let spd = C.speed;
    if (b.type === 0 && b.phase === 2) spd *= BEAR.enrageSpeedMul;
    if (b.type === 2 && b.phase === 2) spd *= CAVE_BEAR.enrageSpeedMul;
    if (b.type === 1 && b.phase === 3) spd *= KING.rageSpeedMul;
    const step = (spd * dt) / 1000;
    let tgt: Player = alive[0];
    let td = Math.hypot(tgt.x - b.x, tgt.y - b.y);
    for (const p of alive) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < td) {
        td = d;
        tgt = p;
      }
    }
    if (b.atk && !this.stepBeastAttack(b, T, dt, alive)) return;
    // выбор следующей атаки
    if (T >= b.gcd) {
      if (b.type === 0) this.chooseBear(b, T, tgt, td, alive);
      else if (b.type === 2) this.chooseCaveBear(b, T, tgt, td, alive);
      else this.chooseKing(b, T, tgt, td, alive);
      if (b.atk) return;
    }
    // движение
    const want = b.type === 0 ? BEAR.swipe.range * 0.7 : b.type === 2 ? CAVE_BEAR.swipe.range * 0.7 : b.phase === 2 ? 240 : KING.slash.range * 0.7;
    const dirTo = Math.atan2(tgt.y - b.y, tgt.x - b.x);
    b.face = dirTo;
    if (b.type === 1 && b.phase === 2 && td < 190) {
      [b.x, b.y] = moveWithin(this.walk, b.x, b.y, b.x - Math.cos(dirTo) * step, b.y - Math.sin(dirTo) * step);
    } else if (td > want) {
      const st = Math.min(step, td - want);
      [b.x, b.y] = moveWithin(this.walk, b.x, b.y, b.x + Math.cos(dirTo) * st, b.y + Math.sin(dirTo) * st);
    }
  }

  private disableGuardianWard(point: number): UseResult {
    if (this.beast?.type !== 3 || this.beast.phase !== 2) return 'locked';
    const bit = 1 << (point - TEMPLE_WARD_FIRST);
    if (!(this.guardianWards & bit)) return 'ok';
    this.guardianWards &= ~bit;
    this.emit('Tm', point, this.guardianWards);
    return 'ok';
  }

  private enterGuardianPhase(b: Beast, T: number) {
    b.phase++;
    this.cancelBeast(b);
    this.emit('Tc');
    this.emit('Yp', b.type, b.phase);
    this.beginAttack(b, 'roar', T, 1050, b.face, 0, 0);
    b.gcd = T + 1500;
    b.cd.pattern = 0;
    if (b.phase !== 2) return;
    if (b.type === 4) {
      const C = DIAMOND_GUARDIAN.crystal;
      this.guardianWards = (1 << C.spots.length) - 1;
      C.spots.forEach((q, i) => {
        const hp = Math.max(1, Math.ceil(C.hp * (this.solo ? C.hpSolo : 1)));
        this.cave.push({ id: this.nextGuardMobId++, slot: -4, kind: 6, x: q.x, y: q.y, hx: q.x, hy: q.y, hp, maxHp: hp, atkAt: 0, face: 0, mode: i, until: 0, tx: q.x, ty: q.y });
      });
      this.emit('Xw', this.guardianWards);
      this.dirty = true;
      return;
    }
    this.guardianWards = TEMPLE_WARD_MASK;
    this.spawnStoneGuard(2, 8550, 1020, -3, T);
    this.spawnStoneGuard(3, 8820, 1130, -3, T);
    if (!this.solo) this.spawnStoneGuard(3, 8610, 1170, -3, T);
  }

  private clearGuardian() {
    this.guardianWards = 0;
    this.guardianCracks = [];
    for (const m of this.cave.filter((m) => m.slot === -3 || m.slot === -4)) this.emit('Ck', m.id, m.x, m.y, m.kind);
    this.cave = this.cave.filter((m) => m.slot !== -3 && m.slot !== -4);
    this.emit('Tc');
  }

  private stepGuardian(b: Beast, dt: number, T: number) {
    const C = this.gcfg(b);
    const arena = this.guardianArena(b);
    const live = this.players.filter((p) => p.online && p.deadUntil <= 0 && insideRects(p.x, p.y, [arena]));
    if (!live.length) {
      this.clearGuardian();
      this.beast = null;
      this.emit('Yr', b.type);
      this.emit('Yd', b.type);
      return;
    }
    b.engaged = true;
    this.stepStoneGuards(this.cave.filter((m) => m.slot === -3), live, dt, T);
    this.guardianCracks = this.guardianCracks.filter((q) => q.until > T);
    for (const q of this.guardianCracks) {
      for (const p of live) {
        if (q.hit.has(p) || Math.hypot(p.x - q.x, p.y - q.y) > C.crack.radius) continue;
        q.hit.add(p);
        this.hurtPlayer(p, C.crack.dmg, T, q.x, q.y, true);
      }
    }
    if (b.atk) {
      this.stepGuardianAttack(b, live, dt, T);
      return;
    }
    const distance = (p: Player) => Math.hypot(p.x - b.x, p.y - b.y);
    const target = live.reduce((a, p) => distance(a) <= distance(p) ? a : p);
    const ang = Math.atan2(target.y - b.y, target.x - b.x);
    const d = distance(target);
    b.face = ang;
    if (T >= b.gcd && this.chooseGuardianAttack(b, live, T, ang, d)) return;
    const step = Math.max(0, Math.min(d - 75, (b.phase === 3 ? C.rageSpeed : C.speed) * dt / 1000));
    [b.x, b.y] = this.clampToBounds(b.x + Math.cos(ang) * step, b.y + Math.sin(ang) * step, arena);
  }

  private chooseGuardianAttack(b: Beast, live: Player[], T: number, ang: number, distance: number): boolean {
    const C = this.gcfg(b);
    const sequence = b.phase === 3 ? ['rocks', 'slash', 'traps', 'wave', 'slam'] as const : ['slash', 'slam', 'wave'] as const;
    const kind = sequence[b.cd.pattern % sequence.length];
    if ((kind === 'slash' || kind === 'slam') && distance > 110) return false;
    b.cd.pattern++;
    const wind = b.phase === 3 ? 780 : 1100;
    const zones = kind === 'rocks' || kind === 'traps' ? live.map((p) => ({ x: p.x, y: p.y })) : [];
    this.beginAttack(b, kind, T, wind, ang, b.x, b.y, zones);
    if (kind === 'slash') this.emit('Zk', Math.round(b.x), Math.round(b.y), this.deg(ang), C.slash.range, C.slash.arc, wind);
    if (kind === 'slam') this.emit('Z', Math.round(b.x), Math.round(b.y), C.slam.radius, wind);
    if (kind === 'wave') {
      this.emit('Tj', Math.round(b.x), Math.round(b.y), wind, ang);
      b.atk!.until += Math.ceil(1000 * C.wave.range / C.wave.speed);
    }
    for (const q of zones) this.emit(kind === 'rocks' ? 'Tl' : 'Z', Math.round(q.x), Math.round(q.y), kind === 'rocks' ? C.rocks.radius : C.crack.radius, wind);
    return true;
  }

  private stepGuardianAttack(b: Beast, live: Player[], dt: number, T: number) {
    const a = b.atk!;
    const C = this.gcfg(b);
    if (T < a.goAt) return;
    if (a.kind === 'wave') {
      const outer = Math.min(C.wave.range, (T - a.goAt) * C.wave.speed / 1000 + C.wave.width);
      const inner = Math.max(0, (T - a.goAt - dt) * C.wave.speed / 1000 - C.wave.width);
      for (const p of live) {
        const distance = Math.hypot(p.x - b.x, p.y - b.y);
        if (Math.abs(Math.cos(Math.atan2(p.y - b.y, p.x - b.x) - a.ang)) < Math.cos(C.wave.arc / 2)) continue;
        const slot = this.slotIndex(p);
        if (distance < inner || distance > outer || a.hit.includes(slot)) continue;
        a.hit.push(slot);
        this.hurtPlayer(p, C.wave.dmg, T, b.x, b.y, true);
      }
      if (T < a.until) return;
    } else if (a.kind === 'slash' || a.kind === 'slam') {
      const slash = a.kind === 'slash';
      for (const p of live) {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        const delta = Math.atan2(p.y - b.y, p.x - b.x) - a.ang;
        const da = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
        if (slash ? d <= C.slash.range && da <= C.slash.arc * Math.PI / 360 : d <= C.slam.radius) {
          this.hurtPlayer(p, slash ? C.slash.dmg : C.slam.dmg, T, b.x, b.y, !slash);
        }
      }
      this.emit('Cr', Math.round(b.x), Math.round(b.y));
    } else if (a.kind === 'rocks') {
      for (const p of live) {
        const q = a.zones.find((q) => Math.hypot(p.x - q.x, p.y - q.y) <= C.rocks.radius);
        if (q) this.hurtPlayer(p, C.rocks.dmg, T, q.x, q.y, true);
      }
      for (const q of a.zones) this.emit('Cr', Math.round(q.x), Math.round(q.y));
    } else if (a.kind === 'traps') {
      for (const q of a.zones) {
        this.guardianCracks.push({ ...q, until: T + C.crack.activeMs, hit: new Set() });
        this.emit('Tk', Math.round(q.x), Math.round(q.y), C.crack.activeMs);
      }
    }
    b.atk = null;
    b.gcd = Math.max(b.gcd, T + (b.phase === 3 ? 430 : 730));
  }

  private clampToBounds(x: number, y: number, r: { x0: number; y0: number; x1: number; y1: number }): [number, number] {
    return [Math.max(r.x0, Math.min(r.x1, x)), Math.max(r.y0, Math.min(r.y1, y))];
  }

  /** Пещерный медведь: обвал потолка (круги под игроками), рывок, тяжёлый удар лапой; во второй фазе паузы короче, обвалов больше. */
  private chooseCaveBear(b: Beast, T: number, tgt: Player, td: number, alive: Player[]) {
    const ph = b.phase;
    const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
    const R = CAVE_BEAR.rocks;
    if (T >= (b.cd.rocks ?? 0)) {
      const zones: { x: number; y: number }[] = alive.map((p) => ({ x: p.x, y: p.y }));
      const n = this.solo ? Math.min(R.count[ph], R.soloMax) : R.count[ph];
      let guard = 0;
      while (zones.length < n && guard++ < 20) {
        const base = alive[Math.floor(this.rand() * alive.length) % alive.length];
        const a = this.rand() * Math.PI * 2;
        const q = { x: base.x + Math.cos(a) * R.radius * 2, y: base.y + Math.sin(a) * R.radius * 2 };
        const [cx, cy] = this.clampToBounds(q.x, q.y, CAVE_BEAR.bounds);
        zones.push({ x: cx, y: cy });
      }
      this.beginAttack(b, 'rocks', T, R.windupMs, ang, 0, 0, zones);
      for (const q of zones) this.emit('Z', Math.round(q.x), Math.round(q.y), R.radius, R.windupMs);
      b.cd.rocks = T + R.everyMs[ph];
      return;
    }
    if (T >= (b.cd.charge ?? 0) && td > CAVE_BEAR.charge.minDist && td < CAVE_BEAR.charge.dist + 140) {
      const tx = b.x + Math.cos(ang) * CAVE_BEAR.charge.dist;
      const ty = b.y + Math.sin(ang) * CAVE_BEAR.charge.dist;
      this.beginAttack(b, 'charge', T, CAVE_BEAR.charge.windupMs, ang, tx, ty);
      b.atk!.until = T + CAVE_BEAR.charge.windupMs + CAVE_BEAR.charge.ms;
      this.emit('Zd', Math.round(b.x), Math.round(b.y), Math.round(tx), Math.round(ty), CAVE_BEAR.charge.windupMs);
      return;
    }
    if (T >= (b.cd.swipe ?? 0) && td - this.beastRadius(b) <= CAVE_BEAR.swipe.range) {
      this.beginAttack(b, 'swipe', T, CAVE_BEAR.swipe.windupMs, ang, 0, 0);
      this.emit('Zk', Math.round(b.x), Math.round(b.y), this.deg(ang), CAVE_BEAR.swipe.range, Math.round((CAVE_BEAR.swipe.arc * 180) / Math.PI), CAVE_BEAR.swipe.windupMs);
    }
  }

  private chooseBear(b: Beast, T: number, tgt: Player, td: number, alive: Player[]) {
    const ph = b.phase;
    const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
    if (ph === 2 && T >= (b.cd.slam ?? 0) && alive.some((p) => Math.hypot(p.x - b.x, p.y - b.y) <= BEAR.slam.radius + 90)) {
      this.beginAttack(b, 'slam', T, BEAR.slam.windupMs, ang, b.x, b.y);
      this.emit('Z', Math.round(b.x), Math.round(b.y), BEAR.slam.radius, BEAR.slam.windupMs);
    } else if (T >= (b.cd.charge ?? 0) && td > BEAR.charge.minDist && td < BEAR.charge.dist + 140) {
      const tx = b.x + Math.cos(ang) * BEAR.charge.dist;
      const ty = b.y + Math.sin(ang) * BEAR.charge.dist;
      this.beginAttack(b, 'charge', T, BEAR.charge.windupMs, ang, tx, ty);
      b.atk!.until = T + BEAR.charge.windupMs + BEAR.charge.ms;
      this.emit('Zd', Math.round(b.x), Math.round(b.y), Math.round(tx), Math.round(ty), BEAR.charge.windupMs);
    } else if (T >= (b.cd.swipe ?? 0) && td - this.beastRadius(b) <= BEAR.swipe.range) {
      this.beginAttack(b, 'swipe', T, BEAR.swipe.windupMs, ang, 0, 0);
      this.emit('Zk', Math.round(b.x), Math.round(b.y), this.deg(ang), BEAR.swipe.range, Math.round((BEAR.swipe.arc * 180) / Math.PI), BEAR.swipe.windupMs);
    }
  }

  private kTel(b: Beast, ms: number): number {
    return b.phase === 3 ? Math.max(600, Math.round(ms * KING.rageTelegraphMul)) : ms;
  }

  private chooseKing(b: Beast, T: number, tgt: Player, td: number, alive: Player[]) {
    const ph = b.phase;
    const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
    const slash = () => {
      const w = this.kTel(b, KING.slash.windupMs);
      this.beginAttack(b, 'slash', T, w, ang, 0, 0);
      this.emit('Zk', Math.round(b.x), Math.round(b.y), this.deg(ang), KING.slash.range, Math.round((KING.slash.arc * 180) / Math.PI), w);
    };
    if (b.chain === 'slash') {
      b.chain = null;
      if (td - this.beastRadius(b) <= KING.slash.range + 50) {
        slash();
        return;
      }
    }
    if (T >= (b.cd.summon ?? 0) && this.foxesOfKing() < KING.summon.max && (ph === 1 || ph === 3 || this.foxesOfKing() === 0)) {
      this.beginAttack(b, 'summon', T, 1100, b.face, 0, 0);
      this.emit('Z', Math.round(b.x), Math.round(b.y), 150, 1100);
      b.cd.summon = T + KING.summon.everyMs * (ph === 3 ? 1.4 : 1);
      return;
    }
    if (ph >= 2 && T >= (b.cd.traps ?? 0)) {
      const zones: { x: number; y: number }[] = alive.map((p) => ({ x: p.x, y: p.y }));
      const n = this.solo ? Math.min(KING.traps.count[ph], 2) : KING.traps.count[ph];
      while (zones.length < n) {
        const base = alive[Math.floor(this.rand() * alive.length)];
        const a = this.rand() * Math.PI * 2;
        const q = { x: base.x + Math.cos(a) * KING.traps.radius * 1.8, y: base.y + Math.sin(a) * KING.traps.radius * 1.8 };
        zones.push(insideRects(q.x, q.y, this.walk) ? q : { x: base.x, y: base.y });
      }
      const w = this.kTel(b, KING.traps.windupMs);
      this.beginAttack(b, 'traps', T, w, ang, 0, 0, zones);
      for (const q of zones) this.emit('Z', Math.round(q.x), Math.round(q.y), KING.traps.radius, w);
      b.cd.traps = T + KING.traps.everyMs[ph];
      return;
    }
    if (ph >= 2 && T >= (b.cd.shots ?? 0) && td > 120) {
      const w = this.kTel(b, KING.shots.windupMs);
      this.beginAttack(b, 'shots', T, w, ang, 0, 0);
      const n = this.solo ? Math.min(3, KING.shots.count[ph]) : KING.shots.count[ph];
      b.atk!.zones = Array.from({ length: n }, (_, i) => ({ x: ang + (i - (n - 1) / 2) * KING.shots.spread, y: 0 }));
      for (const z of b.atk!.zones) this.emit('Zd', Math.round(b.x), Math.round(b.y), Math.round(b.x + Math.cos(z.x) * KING.shots.range), Math.round(b.y + Math.sin(z.x) * KING.shots.range), w);
      b.cd.shots = T + KING.shots.everyMs[ph];
      return;
    }
    if (T >= (b.cd.dash ?? 0) && td > KING.dash.minDist && td < KING.dash.dist + 160) {
      const w = this.kTel(b, KING.dash.windupMs);
      const tx = b.x + Math.cos(ang) * KING.dash.dist;
      const ty = b.y + Math.sin(ang) * KING.dash.dist;
      this.beginAttack(b, 'dash', T, w, ang, tx, ty);
      b.atk!.until = T + w + KING.dash.ms;
      this.emit('Zd', Math.round(b.x), Math.round(b.y), Math.round(tx), Math.round(ty), w);
      b.cd.dash = T + KING.dash.everyMs[ph];
      if (ph === 3) b.chain = 'slash';
      return;
    }
    if (T >= (b.cd.slash ?? 0) && td - this.beastRadius(b) <= KING.slash.range) {
      slash();
      b.cd.slash = T + KING.slash.everyMs[ph];
    }
  }

  /** Ход текущей атаки. true - атака закончена (можно двигаться и выбирать следующую). */
  private stepBeastAttack(b: Beast, T: number, dt: number, alive: Player[]): boolean {
    const a = b.atk!;
    const end = (gcd: number) => {
      b.atk = null;
      b.gcd = T + gcd;
      return true;
    };
    const hitAll = (cond: (p: Player) => boolean, dmg: number, special: boolean) => {
      for (const p of this.players) {
        if (!p.online || p.deadUntil > 0 || p.boat) continue;
        if (cond(p)) this.hurtPlayer(p, dmg, T, b.x, b.y, special);
      }
    };
    const cone = (range: number, arc: number) => (p: Player) => {
      const d = Math.hypot(p.x - b.x, p.y - b.y) - KINGDOM.player.radius * 0.5;
      if (d > range + this.beastRadius(b) * 0.4) return false;
      let da = Math.abs(Math.atan2(p.y - b.y, p.x - b.x) - a.ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      return da <= arc / 2 || d < 30;
    };
    switch (a.kind) {
      case 'wave':
        return end(0);
      case 'roar':
        return T < a.until ? false : end(300);
      case 'swipe': {
        if (T < a.until) return false;
        if (b.type === 2) {
          hitAll(cone(CAVE_BEAR.swipe.range, CAVE_BEAR.swipe.arc), CAVE_BEAR.swipe.dmg, false);
          b.cd.swipe = T + CAVE_BEAR.swipe.everyMs[b.phase];
          return end(800);
        }
        hitAll(cone(BEAR.swipe.range, BEAR.swipe.arc), BEAR.swipe.dmg, false);
        b.cd.swipe = T + BEAR.swipe.everyMs;
        return end(700);
      }
      case 'rocks':
        if (T < a.until) return false;
        hitAll((p) => a.zones.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= CAVE_BEAR.rocks.radius), CAVE_BEAR.rocks.dmg, true);
        this.emit('Cr', Math.round(b.x), Math.round(b.y));
        return end(900);
      case 'slash':
        if (T < a.until) return false;
        hitAll(cone(KING.slash.range, KING.slash.arc), KING.slash.dmg, false);
        return end(b.chain ? 0 : 600);
      case 'slam':
        if (T < a.until) return false;
        hitAll((p) => Math.hypot(p.x - a.tx, p.y - a.ty) <= BEAR.slam.radius, BEAR.slam.dmg, true);
        b.cd.slam = T + BEAR.slam.everyMs[b.phase];
        return end(900);
      case 'traps':
        if (T < a.until) return false;
        hitAll((p) => a.zones.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= KING.traps.radius), KING.traps.dmg, true);
        return end(800);
      case 'shots':
        if (T < a.until) return false;
        for (const z of a.zones) this.fireShot(b.x, b.y, z.x, KING.shots.speed, KING.shots.range, KING.shots.dmg, 0);
        return end(900);
      case 'summon': {
        if (T < a.until) return false;
        const n = this.solo ? KING.summon.countSolo : KING.summon.count;
        for (let i = 0; i < n && this.foxesOfKing() < KING.summon.max; i++) {
          const kind = KING.summon.kinds[Math.floor(this.rand() * KING.summon.kinds.length)];
          const ang = this.rand() * Math.PI * 2;
          const [sx, sy] = moveWithin(this.walk, b.x, b.y, b.x + Math.cos(ang) * 120, b.y + Math.sin(ang) * 120);
          const base = FOX_FORT.hp[kind] ?? FOX_ISLE.hp[kind];
          const hp = Math.max(1, Math.ceil(base * (this.solo ? FOX_ISLE.hpSolo : 1)));
          this.foxes.push({ id: this.nextFoxId++, kind, zone: 3, x: sx, y: sy, hx: FORT.arena.x, hy: FORT.arena.y, hp, maxHp: hp, atkAt: T + 1200, target: -1, face: ang, aggro: 520, dashAt: T + 3000 });
          this.emit('Fs', this.foxes[this.foxes.length - 1].id, kind, Math.round(sx), Math.round(sy));
        }
        this.foxLive = true;
        return end(800);
      }
      case 'charge':
      case 'dash': {
        const C = a.kind === 'charge' ? (b.type === 2 ? CAVE_BEAR.charge : BEAR.charge) : KING.dash;
        if (T < a.goAt) return false;
        if (T < a.until) {
          const dx = a.tx - b.x;
          const dy = a.ty - b.y;
          const dist = Math.hypot(dx, dy) || 1;
          const st = Math.min(dist, (C.dist / (C.ms / 1000)) * (dt / 1000));
          [b.x, b.y] = moveWithin(this.walk, b.x, b.y, b.x + (dx / dist) * st, b.y + (dy / dist) * st);
          b.face = Math.atan2(dy, dx);
          for (const p of alive) {
            const slot = this.slotIndex(p);
            if (!a.hit.includes(slot) && Math.hypot(p.x - b.x, p.y - b.y) <= C.width + this.beastRadius(b) * 0.4) {
              a.hit.push(slot);
              this.hurtPlayer(p, C.dmg, T, b.x - Math.cos(b.face) * 30, b.y - Math.sin(b.face) * 30, true);
            }
          }
          return false;
        }
        if (a.kind === 'charge') b.cd.charge = T + (b.type === 2 ? CAVE_BEAR.charge : BEAR.charge).everyMs[b.phase];
        return end(b.chain ? 0 : 1000);
      }
    }
    return end(500);
  }

  /** Ворота и внешние клетки крепости. Внутренние клетки открывает только победа над королём. */
  private fortOp(p: Player): UseResult {
    if (this.chapter < 24) return 'locked';
    const G = FORT.gate;
    if (!(this.fort & FORT_BIT.gate) && Math.hypot(p.x - G.x, p.y - G.y) <= G.reach) {
      if (!(this.fort & FORT_BIT.yard)) return 'locked';
      this.fort |= FORT_BIT.gate;
      if (!this.residents.some((r) => r.st === RES_FOX && r.cell === 3)) this.fort |= FORT_BIT.cages;
      this.refreshWalk();
      this.dirty = true;
      this.emit('Yg');
      return 'ok';
    }
    const O = FORT.cagesOuter;
    if (Math.hypot(p.x - O.x, p.y - O.y) <= O.r + FORT.freeReach) {
      if (!(this.fort & FORT_BIT.gate)) return 'locked';
      const list = this.residents.filter((r) => r.st === RES_FOX && r.cell === 3).sort((a, b) => a.id - b.id);
      if (list.length === 0) return 'none';
      for (const r of list) {
        r.st = RES_WAIT;
        r.cell = 0;
        r.until = 0;
      }
      this.fort |= FORT_BIT.cages;
      this.stats.freed += list.length;
      this.statsDirty = true;
      this.dirty = true;
      this.digestNow = true;
      this.emit('Fr', 3, ...list.map((r) => r.id));
      return 'ok';
    }
    const I = FORT.cagesInner;
    if (Math.hypot(p.x - I.x, p.y - I.y) <= I.r + FORT.freeReach) return 'locked';
    return 'far';
  }

  /**
   * Глава 24: пленные крепости делятся на две части: внешние клетки (3) освобождаются после ворот, внутренние (4) - после короля.
   * Уведённые после открытия внешних клеток попадают во внутренние, а после победы над королём сразу свободны: иначе открыть им было бы нечего.
   */
  private splitFort() {
    const list = this.residents.filter((r) => r.st === RES_FOX && r.cell !== 3 && r.cell !== 4).sort((a, b) => a.id - b.id);
    if (this.beasts & 2) {
      const stuck = this.residents.filter((r) => r.st === RES_FOX);
      if (!stuck.length) return;
      for (const r of stuck) {
        r.st = RES_WAIT;
        r.cell = 0;
        r.until = 0;
      }
      this.stats.freed += stuck.length;
      this.statsDirty = true;
      this.dirty = true;
      this.digestNow = true;
      this.emit('Fr', 4, ...stuck.map((r) => r.id));
      return;
    }
    if (!list.length) return;
    const outer = this.fort & FORT_BIT.cages ? 0 : Math.ceil(list.length / 2);
    list.forEach((r, i) => (r.cell = i < outer ? 3 : 4));
    this.sendCells(list);
  }

  /** Освободить клетки зоны: охрана побеждена, игрок у центра зоны. Все пленные зоны переходят в состояние «ждёт перевозки». */
  freeCells(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || p.flyUntil > 0 || !this.onIsle(p) || this.chapter < 19) return 'bad';
    this.assignCells();
    if (territoryAt(p.x, p.y) === FORT.territory) return this.fortOp(p);
    const fz = FOX_ISLE.fortress;
    if (Math.hypot(p.x - fz.x, p.y - fz.y) <= fz.r + FOX_ISLE.freeReach) return 'locked';
    for (let z = 0; z < FOX_ISLE.zones.length; z++) {
      const Z = FOX_ISLE.zones[z];
      if (Math.hypot(p.x - Z.x, p.y - Z.y) > Z.r + FOX_ISLE.freeReach) continue;
      const list = this.residents.filter((r) => r.st === RES_FOX && r.cell === z + 1);
      if (!((this.foxCleared >> z) & 1)) return 'locked';
      if (list.length === 0) return 'none';
      for (const r of list) {
        r.st = RES_WAIT;
        r.cell = 0;
        r.until = 0;
      }
      this.stats.freed += list.length;
      this.statsDirty = true;
      this.dirty = true;
      this.digestNow = true;
      this.emit('Fr', z, ...list.map((r) => r.id));
      return 'ok';
    }
    return 'far';
  }

  /** Лодка и жители: рядом с местом ожидания - посадить освобождённых (до FERRY.cap), у домашнего причала - высадить всех, они идут в свои дома. */
  ferry(uid: string): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0 || !this.boatBuilt) return 'bad';
    let boat = this.boatOf(p);
    if (!boat) {
      boat = this.boats.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) <= BOAT.boardRange * 1.5).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!boat) return 'far';
    }
    const T = this.time;
    const aboard = this.boatPassengers(boat.id);
    if (aboard > 0 && Math.hypot(boat.x - BOAT_DOCK.x, boat.y - BOAT_DOCK.y) <= FERRY.homeRange) {
      const ids: number[] = [];
      for (const r of this.residents) {
        if (r.st !== RES_BOAT || r.boatId !== boat.id) continue;
        r.st = RES_HOME;
        r.boatId = 0;
        r.until = T + FOX_ISLE.homeMs;
        ids.push(r.id);
      }
      this.dirty = true;
      this.digestNow = true;
      this.emit('Fu', boat.id, ...ids);
      return 'ok';
    }
    const S = FOX_ISLE.safe;
    if (Math.hypot(boat.x - S.x, boat.y - S.y) > FERRY.loadRange) return aboard > 0 ? 'far' : 'none';
    const waiting = this.residents.filter((r) => r.st === RES_WAIT).sort((a, b) => a.id - b.id);
    if (waiting.length === 0) return 'none';
    if (aboard >= FERRY.cap) return 'cap';
    const take = waiting.slice(0, FERRY.cap - aboard);
    for (const r of take) {
      r.st = RES_BOAT;
      r.boatId = boat.id;
    }
    this.stats.loaded += take.length;
    this.statsDirty = true;
    this.dirty = true;
    this.digestNow = true;
    this.emit('Fl', boat.id, ...take.map((r) => r.id));
    return 'ok';
  }

  private shorn(r: Resident): boolean {
    return r.shornUntil > this.time;
  }

  /** Стрижка взрослого здорового жителя (нужны ножницы): шерсть в рюкзак, овечка временно «стриженая». */
  shear(uid: string, id: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.boat || p.flyUntil > 0 || typeof id !== 'number' || !Number.isInteger(id)) return 'bad';
    if (!(this.gtools & 4)) return 'locked';
    const r = this.resById(id);
    if (!r || r.kid || r.st !== RES_OK || this.shorn(r)) return 'bad';
    this.refreshShown(this.time);
    const i = this.shown.indexOf(r);
    if (i < 0 || this.shownIn[i] || Math.hypot(this.shownX[i] - p.x, this.shownY[i] - p.y) > 100) return 'far';
    if (p.carry.length + GARDEN.wool > this.capacity()) return 'cap';
    for (let k = 0; k < GARDEN.wool; k++) p.carry.push('l');
    r.shornUntil = this.time + GARDEN.regrowMs;
    this.stats.wool++;
    this.statsDirty = true;
    this.dirty = true;
    this.posDirty = true;
    this.emit('Sh', r.id, GARDEN.regrowMs);
    return 'ok';
  }

  private advBed(b: Bed, T: number) {
    if (b.c && T > b.u) b.g += Math.max(0, Math.min(T, b.w) - b.u);
    b.u = T;
  }

  private emitBed(i: number, T: number) {
    const b = this.beds[i];
    this.emit('Gb', i, b.c, b.soil, Math.round(b.g), Math.max(0, Math.round(b.w - T)));
  }

  private takeCarry(p: Player, code: string): boolean {
    const i = p.carry.indexOf(code);
    if (i < 0) return false;
    p.carry.splice(i, 1);
    return true;
  }

  /** Огород: T вспахать, S посадить (b - культура 1..3, расходует семя из рюкзака), A полить (лейка, вода из рюкзака), V собрать, M сделать инструмент, E ящик с семенами. */
  private gardenOp(p: Player, op: string, a: unknown, b: unknown): UseResult {
    const T = this.time;
    if (op === 'M') {
      const names = ['hoe', 'can', 'shears'];
      const bit = typeof a === 'string' ? names.indexOf(a) : -1;
      if (bit < 0) return 'bad';
      if (this.gtools & (1 << bit)) return 'none';
      const cost = Object.entries(GARDEN.tools[a as string]).map(([c, n]) => [CODE_TO_RES[c], scaled(n, this.solo)] as [ResType, number]);
      if (!this.canPay(p, cost)) return 'poor';
      this.pay(p, cost);
      this.gtools |= 1 << bit;
      this.dirty = true;
      this.emit('Gt', this.gtools);
      return 'ok';
    }
    if (op === 'E') {
      const have = this.players.some((q) => q.carry.includes('e')) || (this.store.e ?? 0) > 0 || this.beds.some((x) => x.c > 0);
      if (have) return 'none';
      if (p.carry.length + GARDEN.freeSeeds > this.capacity()) return 'cap';
      for (let k = 0; k < GARDEN.freeSeeds; k++) p.carry.push('e');
      this.posDirty = true;
      return 'ok';
    }
    if (typeof a !== 'number' || !Number.isInteger(a) || a < 0 || a >= gardenBedsOf(this.sites[GARDEN_SITE].level)) return 'bad';
    const bed = this.beds[a];
    const cropBefore = bed.c;
    const spot = bedPos(a);
    if (Math.hypot(spot.x - p.x, spot.y - p.y) > GARDEN.reach) return 'far';
    this.advBed(bed, T);
    if (op === 'T') {
      if (!(this.gtools & 1)) return 'locked';
      if (bed.soil || bed.c) return 'none';
      bed.soil = 1;
    } else if (op === 'S') {
      if (typeof b !== 'number' || !Number.isInteger(b) || b < 1 || b > (this.chapter >= HERB.unlockChapter ? GARDEN.herbCrop : 3)) return 'bad';
      if (!bed.soil || bed.c) return 'none';
      if (!this.takeCarry(p, 'e')) return 'poor';
      bed.c = b;
      bed.g = 0;
      bed.u = T;
      bed.w = 0;
      this.stats.plant++;
      this.statsDirty = true;
      this.posDirty = true;
    } else if (op === 'A') {
      if (!(this.gtools & 2)) return 'locked';
      if (!bed.c || bedStage(bed.c, bed.g) >= 4) return 'none';
      // уже достаточно мокрая грядка (больше половины срока) повторно не поливается: вода не тратится зря
      if (bed.w >= T + GARDEN.wetMs / 2) return 'none';
      if (!this.takeCarry(p, WATER_CODE)) return 'poor';
      bed.w = T + GARDEN.wetMs;
      this.stats.watered++;
      this.statsDirty = true;
      this.posDirty = true;
    } else if (op === 'V') {
      if (!bed.c || bedStage(bed.c, bed.g) < 4) return 'none';
      const [n, seeds] = GARDEN.yield[bed.c] as readonly number[];
      if (p.carry.length + n + seeds > this.capacity()) return 'cap';
      for (let k = 0; k < n; k++) p.carry.push(GARDEN.crop[bed.c]);
      for (let k = 0; k < seeds; k++) p.carry.push('e');
      bed.c = 0;
      bed.g = 0;
      bed.w = 0;
      this.stats.harvest++;
      this.stats.crops += n;
      this.statsDirty = true;
      this.posDirty = true;
    } else return 'bad';
    this.dirty = true;
    this.emitBed(a, T);
    // для напарника: анимация действия (кто, что, где); состояние самой грядки приходит событием Gb
    this.emit('Gf', this.slotIndex(p), op, a, op === 'S' ? (b as number) : cropBefore);
    return 'ok';
  }

  /** Фермеры сами поливают посаженные грядки (без воды из рюкзака): по проходу потребностей, без таймеров на грядку. */
  private tendBeds(T: number) {
    if (!this.built(GARDEN_SITE) || (this.crew.gardenF ?? 0) <= 0) return;
    for (let i = 0; i < this.beds.length; i++) {
      const b = this.beds[i];
      if (!b.c) continue;
      this.advBed(b, T);
      if (bedStage(b.c, b.g) < 4 && b.w < T + GARDEN.wetMs / 2) {
        b.w = T + GARDEN.wetMs;
        this.emitBed(i, T);
        this.dirty = true;
      }
    }
  }

  /** Грибы: подошёл - срезал (как плоды), на месте отрастает по общему времени комнаты. */
  private stepMush(T: number) {
    if (this.chapter < MUSH.unlockChapter) return;
    const spots = this.mushSpots();
    for (const p of this.players) {
      if (!p.online || p.deadUntil > 0 || p.boat || p.carry.length >= this.capacity()) continue;
      for (let j = 0; j < spots.length; j++) {
        if (this.mushAt[j] > T || Math.hypot(spots[j].x - p.x, spots[j].y - p.y) > MUSH.range) continue;
        this.mushAt[j] = T + MUSH.regrowMs;
        p.carry.push('u');
        this.posDirty = true;
        this.dirty = true;
        this.emit('Mu', j, MUSH.regrowMs);
        break;
      }
    }
  }

  chatLog: [number, string][] = [];
  private chatAt = [-1e9, -1e9];
  /** Индикатор набора текста: до какого момента (мс комнаты) активен и когда последний раз принят. Только в памяти, не сохраняется. */
  private typingUntil = [0, 0];
  private typingAt = [-1e9, -1e9];

  /** Набор сообщения: `mode` 0 стоп, 1 точки, 2 живой текст (его передаёт только сам автор, если включил). Слишком частое игнорируется. */
  typing(uid: string, mode: unknown, text?: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || (mode !== 0 && mode !== 1 && mode !== 2)) return 'bad';
    if (mode === 0) {
      this.clearTyping(slot);
      return 'ok';
    }
    let clean = '';
    if (mode === 2) {
      if (typeof text !== 'string') return 'bad';
      // eslint-disable-next-line no-control-regex
      clean = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, CHAT.max);
      if (!clean.trim()) {
        this.clearTyping(slot);
        return 'ok';
      }
    }
    if (this.time < this.typingAt[slot] + CHAT.typingGapMs) return 'cooldown';
    this.typingAt[slot] = this.time;
    this.typingUntil[slot] = this.time + CHAT.typingTtlMs;
    this.emit('Ty', slot, mode, clean);
    return 'ok';
  }

  private clearTyping(slot: number) {
    if (this.typingUntil[slot] > 0) this.emit('Ty', slot, 0, '');
    this.typingUntil[slot] = 0;
  }

  private stepTyping() {
    for (let i = 0; i < this.players.length; i++) if (this.typingUntil[i] > 0 && this.time >= this.typingUntil[i]) this.clearTyping(i);
  }

  /** Сообщение чата: чистим от управляющих символов, до CHAT.max знаков, раз в cooldownMs; хранится только в памяти. */
  chat(uid: string, text: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || typeof text !== 'string') return 'bad';
    // eslint-disable-next-line no-control-regex
    const clean = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, CHAT.max);
    if (!clean) return 'bad';
    if (this.time < this.chatAt[slot] + CHAT.cooldownMs) return 'cooldown';
    this.chatAt[slot] = this.time;
    this.clearTyping(slot);
    this.chatLog.push([slot, clean]);
    if (this.chatLog.length > CHAT.keep) this.chatLog.shift();
    this.emit('Ch', slot, clean);
    return 'ok';
  }

  /** Эмоция игрока над овечкой: рассылаем только номер, не чаще `cooldownMs`. */
  emote(uid: string, id: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || p.deadUntil > 0) return 'bad';
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= EMOTES.count) return 'bad';
    if (this.time < p.emoteAt + EMOTES.cooldownMs) return 'cooldown';
    p.emoteAt = this.time;
    this.emit('Em', slot, id);
    return 'ok';
  }

  /**
   * Реплика попугая для напарника: номер фразы и числа, без свободного текста (каждый переводит на свой язык).
   * `[фраза, сторона, номер цели | -1, есть, нужно, ...(код ресурса, сколько не хватает)]`.
   */
  parrot(uid: string, data: unknown): UseResult {
    const slot = this.slotOf(uid);
    const p = this.players[slot];
    if (!p || !p.online || !p.parrot || p.parrotOff || !Array.isArray(data) || data.length < 5 || data.length > 21 || data.length % 2 === 0) return 'bad';
    const int = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isInteger(v) && v >= a && v <= b;
    const [key, dir, goal, have, need, ...lack] = data as unknown[];
    if (!int(key, 0, 9) || !int(dir, 0, 4) || !int(goal, -1, 40) || !int(have, 0, 1e6) || !int(need, 0, 1e6)) return 'bad';
    if (!lack.every((v, i) => (i % 2 === 0 ? typeof v === 'string' && /^[A-Za-z0-9_]{1,16}$/.test(v) : int(v, 0, 1e6)))) return 'bad';
    if (p.parrotAt !== undefined && this.time < p.parrotAt + 3000) return 'cooldown';
    p.parrotAt = this.time;
    this.emit('Pr', slot, ...(data as (string | number)[]));
    return 'ok';
  }

  drop(uid: string, code: unknown, n?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || p.flyUntil > 0) return 'bad';
    if (code !== '*' && (typeof code !== 'string' || !(code in STORE_RES))) return 'bad';
    if (n !== undefined && (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 10_000)) return 'bad';
    if (p.carry.length === 0) return 'none';
    if (code === '*') {
      p.carry = [];
    } else {
      let left = !n ? Infinity : n;
      const keep: string[] = [];
      // выбрасываем с конца: так же, как берёт «съесть»
      for (let i = p.carry.length - 1; i >= 0; i--) {
        if (p.carry[i] === code && left > 0) left--;
        else keep.push(p.carry[i]);
      }
      if (keep.length === p.carry.length) return 'none';
      p.carry = keep.reverse();
    }
    this.dirty = true;
    this.posDirty = true;
    return 'ok';
  }

  /** Съесть плод из рюкзака: лечит. Возвращает bad (не плод/здоровье полное), none (нет такого плода). */
  eat(uid: string, code: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || typeof code !== 'string') return 'bad';
    if (Object.hasOwn(MEDICINE_HEAL, code)) return this.useMedicine(p, code);
    if (!(code in FRUIT_HEAL)) return 'bad';
    const i = p.carry.lastIndexOf(code);
    if (i < 0) return 'none';
    if (p.hp >= KINGDOM.player.maxHp) return 'bad';
    p.carry.splice(i, 1);
    p.hp = Math.min(KINGDOM.player.maxHp, p.hp + FRUIT_HEAL[code]);
    this.dirty = true;
    this.posDirty = true;
    this.emit('H', this.slotIndex(p), p.hp);
    return 'ok';
  }

  private upgradeSite(p: Player, id: number): UseResult {
    const def = SITES[id];
    const st = this.sites[id];
    if (def.type === 'market') return 'bad';
    if (this.chapter <= def.chapter) return 'locked';
    if (st.level >= siteMaxLevel(def.type, this.chapter)) return 'bad';
    const cost = this.priced(upgradeCost(def, st.level + 1));
    if (!this.canPay(p, cost)) return 'poor';
    const capBefore = this.capacity();
    this.pay(p, cost);
    const hp0 = this.structMax(id);
    st.level++;
    if (hp0 >= 0) {
      // апгрейд укрепляет: здоровье растёт и строение ремонтируется
      this.structHp[id] = Math.min(this.structMax(id), Math.max(0, this.structHp[id]) + (this.structMax(id) - hp0));
      this.structDown[id] = false;
      this.emit('O', id, this.structHp[id], this.structMax(id));
      if (id === BARRACKS_SITE) {
        for (const g of this.guards) g.hp = this.guardMax();
        this.guardDirty = true;
      }
    }
    this.stats.upg++;
    this.statsDirty = true;
    this.syncHomes();
    this.emit('U', id, st.level);
    this.emitCap(capBefore);
    this.signals.push({ kind: 'built', siteId: id });
    return 'ok';
  }

  /**
   * Улучшение огорода (общий уровень королевства, 1..GARDEN_MAX_LEVEL). `target` - уровень, до которого игрок хочет улучшить:
   * если второй игрок успел раньше, комната уже на этом уровне и запрос отклоняется, ресурсы не списываются повторно.
   * Не засчитывается в цель «улучшения» глав и не меняет выработку.
   */
  private upgradeGarden(p: Player, id: number, target: unknown): UseResult {
    const st = this.sites[id];
    if (typeof target !== 'number' || !Number.isInteger(target)) return 'bad';
    if (st.level >= maxLevelOf('garden')) return 'bad';
    if (target !== st.level + 1) return 'none';
    const cost = this.priced(upgradeCost(SITES[id], target));
    if (!this.canPay(p, cost)) return 'poor';
    this.pay(p, cost);
    st.level = target;
    this.dirty = true;
    this.emit('U', id, st.level);
    return 'ok';
  }

  private upgradeTool(p: Player, tool: unknown): UseResult {
    if (typeof tool !== 'number' || !Number.isInteger(tool) || tool < 0 || tool >= TOOL_COUNT) return 'bad';
    const lvl = this.tools[tool];
    if (lvl >= (tool === BAG && this.chapter >= ADVANCED_CHAPTER ? TOOLS.bagMaxLevel : TOOLS.maxLevel)) return 'bad';
    const cost = this.costOfTool(tool, lvl + 1);
    if (!this.canPay(p, cost)) return 'poor';
    const capBefore = this.capacity();
    this.pay(p, cost);
    this.tools[tool] = lvl + 1;
    this.dirty = true;
    this.emit('K', tool, lvl + 1);
    this.emitCap(capBefore);
    return 'ok';
  }

  private captives(): number {
    let n = 0;
    for (const r of this.residents) if (r.st === RES_TAKEN || r.st === RES_CURSED) n++;
    return n;
  }

  private healthy(): number {
    let n = 0;
    for (const r of this.residents) if (r.st === RES_OK) n++;
    return n;
  }

  resById(id: number): Resident | undefined {
    return this.residents.find((r) => r.id === id);
  }

  private resMax(r: Resident): number {
    return r.kid ? POP.hpKid : POP.hpAdult;
  }

  /** Показываемые жители (не больше POP.active: малыши первыми, затем взрослые; только дома или раненые) и их позиции в момент T. Клиент считает так же. */
  /** Игровое время королевства, мс. */
  clock(): number {
    return this.clockBase + this.time;
  }

  hour(): number {
    return hourOf(this.clock());
  }

  day(): number {
    return dayOf(this.clock());
  }

  marketOpen(): boolean {
    return isMarketOpen(this.hour());
  }

  private refreshShown(T: number) {
    const hour = this.hour();
    this.shown.length = 0;
    for (const r of this.residents) if (r.kid && r.st <= RES_WOUNDED && this.shown.length < POP.active) this.shown.push(r);
    for (const r of this.residents) if (!r.kid && r.st <= RES_WOUNDED && this.shown.length < POP.active) this.shown.push(r);
    const works = SITES.filter((d, i) => d.type !== 'house' && d.type !== 'tower' && !BAY_TYPES.includes(d.type) && this.sites[i].built);
    const yardOn = this.built(SHIPYARD_SITE);
    let swSlot = 0;
    for (let i = 0; i < this.shown.length; i++) {
      const r = this.shown[i];
      if (yardOn && !r.kid && r.job === SHIPWRIGHT_JOB && r.st === RES_OK) {
        const W = shipwrightPos(r.id, swSlot++, T, hour, this.ship.touched() && !this.ship.done());
        this.shownX[i] = W.x;
        this.shownY[i] = W.y;
        this.shownIn[i] = W.o < 0.15;
        continue;
      }
      const home = SITES[r.home];
      const work = !r.kid && works.length ? works[(r.id * 3 + 1) % works.length] : home;
      const P = residentPos(r.id, r.kid, home.x, home.y, home.territory, work.x, work.y, work.territory, T, hour);
      this.shownX[i] = P.x;
      this.shownY[i] = P.y;
      this.shownIn[i] = P.o < 0.15;
    }
  }

  private structMax(id: number): number {
    const t = SITES[id].type;
    if (t !== 'tower' && t !== 'barracks') return -1;
    const c = STRUCT_HP[t];
    return c.base + c.perLevel * Math.max(0, this.sites[id].level - 1);
  }

  /** Здоровье строения обороны появляется с постройкой (и растёт с уровнем). Идемпотентно. */
  structInit(id: number) {
    const max = this.structMax(id);
    const st = this.sites[id];
    if (max < 0 || !st.built) return;
    if (this.structHp[id] < 0) this.structHp[id] = max;
    else if (this.structHp[id] > max) this.structHp[id] = max;
  }

  /** Можно ли сейчас схватить жителя: не в иммунитете, не из последних похищенных (если есть другие). */
  private grabbable(r: Resident, T: number, pool: Resident[]): boolean {
    if (r.st !== RES_OK || T < r.immuneUntil) return false;
    if (!this.recentTaken.includes(r.id)) return true;
    const others = pool.filter((x) => x.st === RES_OK && T >= x.immuneUntil && !this.recentTaken.includes(x.id)).length;
    return others === 0;
  }

  private creditProtection() {
    this.stats.protected++;
    this.statsDirty = true;
    this.dirty = true;
  }

  /** Удар по волку срывает захват: волк отступает и не пытается снова несколько секунд. */
  private interruptWindup(w: Wolf, T: number) {
    if (!w.windup || w.hp <= 0) return;
    if (!w.protectionCredited) {
      w.protectionCredited = true;
      this.creditProtection();
    }
    w.windup = null;
    w.retryAt = T + RAID.interruptedMs;
    w.bitesAt = T + 1200;
    this.emit('j', w.id, 1);
  }

  /** Альфа (1.2): три фазы, рывок с предупреждением, опасные зоны по площади, подкрепление при смене фазы и в ярости. true - занят (стоит или рвётся вперёд). */
  private stepAlpha(w: Wolf, T: number, dt: number, online: Player[]): boolean {
    const frac = w.hp / w.maxHp;
    const ph = frac <= ALPHA.phase3Frac ? 3 : frac <= ALPHA.phase2Frac ? 2 : 1;
    w.speed = WOLF_TYPES.alpha.speed * (ph === 3 ? ALPHA.rageSpeedMul : 1);
    while (w.phase < ph) {
      w.phase++;
      this.reinforce(w, w.phase, T);
      if (w.phase === 3) w.reinforceAt = T + ALPHA.rageReinforceMs;
      w.slamAt = Math.max(w.slamAt, T + 3000);
      this.emit('Ph', w.id, w.phase);
    }
    const live = online.filter((p) => p.deadUntil <= 0 && Math.hypot(p.x - w.x, p.y - w.y) < 560);
    // рывок
    if (w.dash) {
      const d = w.dash;
      if (T < d.goAt) return true;
      if (T < d.until) {
        const dx = d.tx - w.x;
        const dy = d.ty - w.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = Math.min(dist, (ALPHA.dashDist / (ALPHA.dashMs / 1000)) * (dt / 1000));
        [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + (dx / dist) * step, w.y + (dy / dist) * step);
        w.face = Math.atan2(dy, dx);
        for (const p of online) {
          const slot = this.slotIndex(p);
          if (p.deadUntil <= 0 && !d.hit.includes(slot) && Math.hypot(p.x - w.x, p.y - w.y) <= ALPHA.dashWidth) {
            d.hit.push(slot);
            this.bite(w, p, T, ALPHA.dashMul);
          }
        }
        return true;
      }
      w.dash = null;
      w.dashAt = T + ALPHA.dashEveryMs[ph];
      w.bitesAt = Math.max(w.bitesAt, T + 700);
    }
    // удар по площади
    if (w.slam) {
      if (T < w.slam.until) return true;
      const z = w.slam;
      w.slam = null;
      w.slamAt = T + ALPHA.slamEveryMs[ph];
      w.bitesAt = Math.max(w.bitesAt, T + 900);
      for (const p of online) {
        if (p.deadUntil <= 0 && z.zones.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= ALPHA.radius)) this.bite(w, p, T, ALPHA.slamMul);
      }
      this.guards.forEach((g) => {
        if (g.st === 0 && z.zones.some((q) => Math.hypot(g.x - q.x, g.y - q.y) <= ALPHA.radius)) this.hurtGuard(g, w.dmg * ALPHA.slamMul, T);
      });
      return false;
    }
    if (ph >= 2 && T >= w.slamAt && live.length > 0) {
      const zones: { x: number; y: number }[] = [];
      // по зоне на каждого игрока рядом, остальные - случайно вокруг цели
      for (const p of live) zones.push({ x: p.x, y: p.y });
      const n = this.solo ? 1 : ALPHA.slamZones[ph];
      while (zones.length < n) {
        const base = live[Math.floor(this.rand() * live.length)];
        const a = this.rand() * Math.PI * 2;
        zones.push({ x: base.x + Math.cos(a) * ALPHA.radius * 1.4, y: base.y + Math.sin(a) * ALPHA.radius * 1.4 });
      }
      zones.length = Math.min(zones.length, Math.max(n, 1));
      w.slam = { x: zones[0].x, y: zones[0].y, until: T + ALPHA.telegraphMs, zones };
      for (const q of zones) this.emit('Z', Math.round(q.x), Math.round(q.y), ALPHA.radius, ALPHA.telegraphMs);
      return true;
    }
    if (T >= w.dashAt && live.length > 0) {
      const p = live[Math.floor(this.rand() * live.length)];
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 110) {
        const tx = w.x + (dx / dist) * ALPHA.dashDist;
        const ty = w.y + (dy / dist) * ALPHA.dashDist;
        w.dash = { goAt: T + ALPHA.dashTelegraphMs, until: T + ALPHA.dashTelegraphMs + ALPHA.dashMs, tx, ty, hit: [] };
        w.face = Math.atan2(dy, dx);
        this.emit('Zd', Math.round(w.x), Math.round(w.y), Math.round(tx), Math.round(ty), ALPHA.dashTelegraphMs);
        return true;
      }
      w.dashAt = T + 1500;
    }
    if (ph === 3 && T >= w.reinforceAt) {
      w.reinforceAt = T + ALPHA.rageReinforceMs;
      if (this.wolves.length < ALPHA.rageReinforceMax) this.spawnTrapWolves(w.x, w.y, 2, 0, T, 110);
    }
    return false;
  }

  /** Подкрепление при входе альфы в фазу. */
  private reinforce(w: Wolf, ph: number, T: number) {
    const rf = ALPHA.reinforce[ph];
    if (!rf) return;
    const k = this.solo ? ALPHA.reinforceSoloMul : 1;
    this.spawnTrapWolves(w.x, w.y, Math.max(1, Math.round(rf.fast * k)), Math.max(0, Math.round(rf.shield * k)), T, 120);
  }

  /** Быстрые волки и щитовики кольцом вокруг точки (метка `trap`, не вытесняются и не исчезают по времени). */
  private spawnTrapWolves(cx: number, cy: number, fast: number, shield: number, T: number, radius: number) {
    const n = fast + shield;
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.7;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      const [sx, sy] = moveWithin(this.walk, cx, cy, x, y);
      const wolf = this.addWolf(sx, sy, T, false, i < fast ? 'fast' : 'shield', { keep: true, force: true });
      if (wolf) wolf.trap = true;
    }
  }

  private startWindup(w: Wolf, r: Resident, T: number) {
    w.windup = { rid: r.id, until: T + RAID.windupMs };
    this.emit('J', w.id, r.id, RAID.windupMs);
  }

  /** Волк стоит у жителя, пока горит «!»; по окончании - захват, если житель рядом и всё ещё доступен. */
  private stepWindup(w: Wolf, T: number) {
    const u = w.windup!;
    const r = this.resById(u.rid);
    const i = r ? this.shown.indexOf(r) : -1;
    if (!r || r.st !== RES_OK || i < 0 || !this.canGrab(T) || Math.hypot(this.shownX[i] - w.x, this.shownY[i] - w.y) > RAID.grabRange * 3) {
      w.windup = null;
      this.emit('j', w.id, 0);
      return;
    }
    // волк не отпускает жителя: идёт следом, пока горит «!»
    const dx = this.shownX[i] - w.x;
    const dy = this.shownY[i] - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > w.biteRange * 0.8) {
      const step = Math.min(d, w.speed * 0.1);
      [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + (dx / d) * step, w.y + (dy / d) * step);
    }
    if (T < u.until) return;
    w.windup = null;
    this.emit('j', w.id, 3);
    this.grab(w, r, T);
  }

  private canGrab(T: number): boolean {
    if (this.chapter < RAID.fromChapter || T < this.cdUntil) return false;
    if (this.captives() >= (this.solo ? RAID.maxCaptivesSolo : RAID.maxCaptives)) return false;
    return this.healthy() >= RAID.minHealthy;
  }

  /** Цель волка: первая группа из `prefer`, где кто-то есть в радиусе (в группе - ближайший). */
  private pickTarget(w: Wolf, T: number, online: Player[]): { cls: TargetClass; x: number; y: number; r: number; i: number } | null {
    const type = WOLF_TYPES[w.kind];
    const W = KINGDOM.wolf;
    for (const cls of type.prefer) {
      let bi = -1;
      let bd = cls === 'player' ? W.aggroRange : cls === 'resident' && w.kind === 'kidnapper' ? 1400 : 450;
      let bx = 0;
      let by = 0;
      let br = 0;
      if (cls === 'player') {
        online.forEach((p, i) => {
          if (T < p.stunUntil || p.deadUntil > 0) return;
          const d = Math.hypot(p.x - w.x, p.y - w.y);
          if (d < bd) [bd, bi, bx, by] = [d, i, p.x, p.y];
        });
      } else if (cls === 'resident') {
        if (w.kind === 'kidnapper' && !this.canGrab(T)) continue;
        for (let i = 0; i < this.shown.length; i++) {
          if (this.shown[i].st !== RES_OK || this.shownIn[i]) continue;
          if (w.kind === 'kidnapper' && (T < w.retryAt || !this.grabbable(this.shown[i], T, this.shown))) continue;
          const d = Math.hypot(this.shownX[i] - w.x, this.shownY[i] - w.y);
          if (d < bd) [bd, bi, bx, by] = [d, i, this.shownX[i], this.shownY[i]];
        }
      } else if (cls === 'guard') {
        this.guards.forEach((g, i) => {
          if (g.st !== 0) return;
          const d = Math.hypot(g.x - w.x, g.y - w.y);
          if (d < bd) [bd, bi, bx, by] = [d, i, g.x, g.y];
        });
      } else {
        SITES.forEach((d0, id) => {
          if (this.structHp[id] <= 0 || this.structDown[id]) return;
          const d = Math.hypot(d0.x - w.x, d0.y - w.y);
          if (d < bd) [bd, bi, bx, by, br] = [d, id, d0.x, d0.y, SOLID_RADIUS[d0.type]];
        });
      }
      if (bi >= 0) {
        if (cls === 'player') return { cls, x: bx, y: by, r: 0, i: this.players.indexOf(online[bi]) };
        return { cls, x: bx, y: by, r: br, i: bi };
      }
    }
    return null;
  }

  private stepWolves(dt: number, T: number) {
    const W = KINGDOM.wolf;
    if (this.wolves.length === 0) return;
    this.refreshShown(T);
    const online = this.players.filter((p) => p.online && !p.boat && interiorAt(p.x, p.y) < 0);
    for (const w of [...this.wolves]) {
      if (!w.keep && !w.boss && T - w.born > W.lifetimeMs) {
        this.wolves = this.wolves.filter((x) => x !== w);
        this.emit('k', w.id, 0);
        continue;
      }
      if (w.carry) {
        this.stepCarrier(w, dt);
        continue;
      }
      if (w.windup) {
        this.stepWindup(w, T);
        continue;
      }
      if (w.kind === 'alpha' && this.stepAlpha(w, T, dt, online)) continue;
      const t = this.pickTarget(w, T, online);
      if (!t) {
        // волк обороны идёт к центру поселения курочек, пока не заметит игрока
        if (w.def) {
          const d = Math.hypot(HEN.center.x - w.x, HEN.center.y - w.y) || 1;
          if (d > 120) [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + ((HEN.center.x - w.x) / d) * w.speed * (dt / 1000), w.y + ((HEN.center.y - w.y) / d) * w.speed * (dt / 1000));
          continue;
        }
        // осадный волк идёт к замку, пока не заметит цель
        if (w.siege) {
          const c = SITES[CASTLE_SITE];
          const d = Math.hypot(c.x - w.x, c.y - w.y) || 1;
          if (d > 120) [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + ((c.x - w.x) / d) * w.speed * (dt / 1000), w.y + ((c.y - w.y) / d) * w.speed * (dt / 1000));
        }
        continue;
      }
      const dx = t.x - w.x;
      const dy = t.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = w.biteRange + t.r;
      w.face = Math.atan2(dy, dx);
      if (d > reach * 0.8) {
        const step = Math.min(d, w.speed * (dt / 1000));
        [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + (dx / d) * step, w.y + (dy / d) * step);
      }
      if (d <= reach && T >= w.bitesAt) this.strike(w, t, T);
    }
  }

  /** Удар по цели своего класса. */
  private strike(w: Wolf, t: { cls: TargetClass; i: number }, T: number) {
    if (t.cls === 'player') {
      this.bite(w, this.players[t.i], T);
      return;
    }
    w.bitesAt = T + WOLF_TYPES[w.kind].biteMs;
    if (t.cls === 'resident') {
      const r = this.shown[t.i];
      if (!r || r.st !== RES_OK) return;
      if (w.kind === 'kidnapper' && this.canGrab(T)) this.startWindup(w, r, T);
      else this.hurtResident(r, w.dmg, T);
    } else if (t.cls === 'guard') {
      const g = this.guards[t.i];
      if (g && g.st === 0) this.hurtGuard(g, w.dmg, T);
    } else {
      this.hurtStruct(t.i, w.dmg, T);
    }
  }

  private hurtResident(r: Resident, dmg: number, T: number) {
    r.hp = Math.max(0, r.hp - dmg);
    r.hurtAt = T;
    r.until = T + RAID.regenCalmMs;
    this.dirty = true;
    this.emit('r', r.id, r.hp, dmg);
    // критическое здоровье: житель «ранен» (не цель, лечится), но никогда не погибает
    if (r.hp <= 1) {
      r.st = RES_WOUNDED;
      r.until = T + RAID.woundMs;
      this.emit('V', r.id);
    }
  }

  private hurtGuard(g: Guard, dmg: number, T: number) {
    g.hp = Math.max(0, g.hp - dmg);
    this.dirty = true;
    this.guardDirty = true;
    this.emit('gd', g.id, g.hp, dmg);
    if (g.hp <= this.guardMax() * GUARD.retreatFrac) this.retreat(g, T);
  }

  private guardMax(): number {
    const lvl = Math.max(1, this.sites[BARRACKS_SITE].level);
    return GUARD.hp[Math.min(GUARD.hp.length, lvl) - 1];
  }

  private retreat(g: Guard, T: number) {
    const lvl = Math.max(1, this.sites[BARRACKS_SITE].level);
    g.st = 1;
    g.mode = 1;
    g.until = T + GUARD.recoverMs[Math.min(GUARD.recoverMs.length, lvl) - 1];
    const b = SITES[BARRACKS_SITE];
    g.x = b.x;
    g.y = b.y + 80;
    this.guardDirty = true;
    this.emit('gr', g.id);
  }

  private hurtStruct(id: number, dmg: number, T: number) {
    if (this.structHp[id] <= 0) return;
    this.structHp[id] = Math.max(0, this.structHp[id] - dmg);
    this.structHit[id] = T;
    this.emit('O', id, this.structHp[id], this.structMax(id));
    if (this.structHp[id] === 0) {
      this.structDown[id] = true;
      if (id === BARRACKS_SITE) for (const g of this.guards) if (g.st === 0) this.retreat(g, T);
    }
  }

  /** Похищение: житель на руках у волка, волк уходит по маршруту в логово. */
  private grab(w: Wolf, r: Resident, T: number) {
    r.st = RES_TAKEN;
    r.carrier = w.id;
    r.protectionCredited = w.protectionCredited;
    r.lair = lairForChapter(this.chapter);
    r.until = 0;
    this.recentTaken.push(r.id);
    if (this.recentTaken.length > RAID.recentKeep) this.recentTaken.shift();
    w.carry = r.id;
    w.keep = true;
    w.lair = r.lair;
    w.route = lairRoute(territoryAt(w.x, w.y), r.lair);
    w.ri = 0;
    w.stuck = 0;
    this.cdUntil = T + RAID.cooldownMs;
    this.dirty = true;
    this.emit('A', r.id, w.id, r.lair);
  }

  private stepCarrier(w: Wolf, dt: number) {
    const route = w.route ?? [];
    const tp = route[w.ri];
    if (!tp) {
      this.deliver(w);
      return;
    }
    const dx = tp.x - w.x;
    const dy = tp.y - w.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) {
      w.ri++;
      if (w.ri >= route.length) this.deliver(w);
      return;
    }
    const step = Math.min(d, w.speed * RAID.carrierMul * (dt / 1000));
    const [nx, ny] = moveWithin(this.walk, w.x, w.y, w.x + (dx / d) * step, w.y + (dy / d) * step);
    w.stuck = Math.hypot(nx - w.x, ny - w.y) < step * 0.2 ? w.stuck + 1 : 0;
    w.x = nx;
    w.y = ny;
    if (w.stuck > 15) this.deliver(w);
  }

  /** Волк добежал до логова: житель ждёт там спасения, волк растворяется. */
  private deliver(w: Wolf) {
    const r = this.resById(w.carry);
    this.wolves = this.wolves.filter((x) => x !== w);
    this.emit('k', w.id, 0);
    w.carry = 0;
    if (!r || r.st !== RES_TAKEN) return;
    r.carrier = 0;
    r.until = this.time + RAID.rescueMs;
    this.dirty = true;
    this.emit('L', r.id, r.lair, RAID.rescueMs);
  }

  /** Освобождение жителя: how 0 - убит носильщик, 1 - из логова, 2 - проклятый побеждён. Возвращается домой целым. */
  private free(r: Resident, how: number, x = 0, y = 0) {
    const was = r.st;
    if (was !== RES_TAKEN && was !== RES_CURSED) return;
    r.st = RES_OK;
    r.carrier = 0;
    r.until = 0;
    r.hp = Math.max(1, Math.min(r.hp, this.resMax(r)));
    r.hurtAt = this.time;
    r.immuneUntil = this.time + RAID.immuneMs;
    this.dirty = true;
    if (how === 2) this.stats.cfree++;
    this.stats.resc++;
    this.life.resc++;
    if (!r.protectionCredited) this.creditProtection();
    r.protectionCredited = false;
    this.statsDirty = true;
    this.emit('F', r.id, how, Math.round(x), Math.round(y));
  }

  /** Проклятый волк рождается в логове из пленного жителя (id жителя сохраняется). */
  spawnCursedWolf(r: Resident, T: number) {
    const L = LAIRS[r.lair];
    r.st = RES_CURSED;
    r.until = 0;
    const w = this.addWolf(L.x + 30, L.y + 20, T, false, 'cursed', { keep: true, force: true });
    if (!w) return;
    w.resId = r.id;
    r.carrier = w.id;
    this.dirty = true;
    this.emit('X', r.id, w.id);
  }

  private bite(w: Wolf, p: Player, T: number, mul = 1) {
    const C = KINGDOM.player;
    if (mul === 1) w.bitesAt = T + WOLF_TYPES[w.kind].biteMs;
    if (p.deadUntil > 0 || T < p.invulnUntil || this.god.has(p.uid) || this.airborne(p)) return;
    const raw = C.biteDamage * w.dmg * mul;
    const blocked = this.shieldTake(p, raw, w.x, w.y, mul !== 1);
    const dmg = this.armorTake(p, blocked ?? raw);
    p.hp = Math.max(0, p.hp - dmg);
    if (blocked !== 0) p.invulnUntil = T + C.invulnMs;
    p.hurtAt = T;
    p.regenAt = T + C.regenCalmMs;
    this.dirty = true;
    this.posDirty = true;
    if (blocked !== null && p.hp > 0) return;
    this.emit('b', this.slotIndex(p), w.id);
    if (p.hp === 0) {
      // смерть: ресурсы теряются, оживёт на точке появи
      this.die(p, T);
      return;
    }
    p.stunUntil = T + C.biteStunMs;
    p.carry.length = Math.max(0, p.carry.length - C.biteLoss * (w.boss || w.kind === 'alpha' ? 2 : 1));
    if (p.cart) return;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    [p.x, p.y] = moveWithin(this.walk, p.x, p.y, p.x + (dx / d) * C.biteKnockback, p.y + (dy / d) * C.biteKnockback);
    this.dirty = true;
    this.posDirty = true;
  }

  /** Оживання: точка появи, повне здоров'я, порожній рюкзак. */
  private respawn(p: Player) {
    const slot = this.slotIndex(p);
    p.deadUntil = 0;
    p.hp = KINGDOM.player.maxHp;
    p.carry = [];
    p.stunUntil = 0;
    // контрольная точка бывает рядом с боем: после оживания есть миг, чтобы отойти
    p.invulnUntil = this.storyWave > 0 ? this.time + RESPAWN_GRACE_MS : 0;
    p.pw = 0;
    p.guard = false;
    p.sit = 0;
    if (p.deck) {
      // погиб на борту: оживает на суше, как всегда (не остаётся «привязан» к кораблю)
      p.deck = false;
      if (this.nav.helm === slot) this.releaseHelm();
    }
    const zone = interiorAt(p.x, p.y);
    if (zone >= 0) {
      // погиб в интерьере (шахта): оживает на контрольной точке последнего открытого участка, открытые участки не теряются
      const cp = checkpointOf(INTERIORS[zone], this.zones[zone][0]);
      p.x = cp.x + (slot === 0 ? -24 : 24);
      p.y = cp.y;
    } else if (this.chapter >= ANCIENT.chapter && territoryAt(p.x, p.y) === ANCIENT.territory) {
      // погиб на древнем острове: оживает у берега (вне радиуса пробуждения стражей)
      p.x = ANCIENT.safe.x + (slot === 0 ? -20 : 20);
      p.y = ANCIENT.safe.y + 14;
    } else if (this.chapter >= HEN.chapter && territoryAt(p.x, p.y) === HEN.territory) {
      // погиб на острове курочек: оживает у трона короля (обратно на лодке не плыть)
      p.x = HEN.safe.x + (slot === 0 ? -40 : 40);
      p.y = HEN.safe.y + 20;
    } else if (this.chapter >= 23 && this.onFoxLands(territoryAt(p.x, p.y))) {
      p.x = FOX_ISLE.safe.x + (slot === 0 ? -40 : 40);
      p.y = FOX_ISLE.safe.y + 30;
    } else {
      p.x = SPAWN.x + (slot === 0 ? -40 : 40);
      p.y = SPAWN.y;
    }
    this.dirty = true;
    this.posDirty = true;
    this.emit('R', slot);
  }

  /** Положения игроков на палубе: [слот, v*10, u*10]. */
  deckRows(): number[][] {
    const out: number[][] = [];
    this.players.forEach((p, i) => {
      if (p.deck) out.push([i, Math.round(p.lv * 10), Math.round(p.lu * 10)]);
    });
    return out;
  }

  private guardRows(): number[][] {
    return this.guards.map((g) => [g.id, Math.round(g.x), Math.round(g.y), g.hp, g.st, g.mode]);
  }

  private siegeNeed(): number {
    const g = CHAPTERS[SIEGE.chapter - 1].goals.find((x) => x.kind === 'siege');
    return g && g.kind === 'siege' ? scaled(g.need, this.solo) : 0;
  }

  /** [идёт волна (1..), всего волн, волков осталось, ночь 0/1]. */
  private siegeRow(): number[] {
    const left = this.wolves.filter((w) => w.siege).length;
    return [Math.min(this.siegeNeed(), this.stats.wave + (this.siegeLive ? 1 : 0)), this.siegeNeed(), left, this.siegeNight ? 1 : 0];
  }

  private hireGuard(p: Player, siteId: number): UseResult {
    if (this.structDown[siteId]) return 'locked';
    if (this.guards.length >= GUARD.max || this.population() >= this.popCap()) return 'cap';
    const cost = this.priced(Object.entries(GUARD.hireCost).map(([c, n]) => [CODE_TO_RES[c], n] as [ResType, number]));
    if (!this.canPay(p, cost)) return 'poor';
    this.pay(p, cost);
    const b = SITES[siteId];
    const g: Guard = { id: this.nextGuardId++, x: b.x, y: b.y + 80, hp: this.guardMax(), st: 0, until: 0, atkAt: 0, ang: 0, mode: 1 };
    this.guards.push(g);
    this.guardDirty = true;
    this.dirty = true;
    this.emit('E', g.id);
    return 'ok';
  }

  /** Стражники: патруль у казармы, бросаются на ближайшего волка (носильщика - в первую очередь), при критическом здоровье лечатся в казарме. */
  private stepGuards(dt: number, T: number) {
    if (this.guards.length === 0) return;
    const b = SITES[BARRACKS_SITE];
    const down = this.structDown[BARRACKS_SITE];
    const lvl = Math.min(GUARD.dmg.length, Math.max(1, this.sites[BARRACKS_SITE].level));
    for (const g of this.guards) {
      if (g.st === 1) {
        // стражник возвращается на пост, когда отдохнул и подкрепился (сердечки - только с едой со склада)
        if (!down && T >= g.until && g.hp > this.guardMax() * GUARD.retreatFrac) {
          g.st = 0;
          g.mode = 1;
          this.guardDirty = true;
          this.emit('gh', g.id);
        }
        continue;
      }
      let tw: Wolf | null = null;
      let bd: number = GUARD.senseRange;
      for (const w of this.wolves) {
        if (Math.hypot(w.x - b.x, w.y - b.y) > GUARD.leash) continue;
        const d = Math.hypot(w.x - g.x, w.y - g.y) - (w.carry ? 200 : 0);
        if (d < bd) {
          bd = d;
          tw = w;
        }
      }
      const P = guardPatrol(g.id, T, b.x, b.y);
      if (tw) {
        if (g.mode === 0) this.guardDirty = true;
        g.mode = 1;
        const dx = tw.x - g.x;
        const dy = tw.y - g.y;
        const d = Math.hypot(dx, dy) || 1;
        g.ang = Math.atan2(dy, dx);
        if (d > GUARD.atkRange * 0.8) {
          const st = Math.min(d, GUARD.speed * (dt / 1000));
          [g.x, g.y] = moveWithin(this.walk, g.x, g.y, g.x + (dx / d) * st, g.y + (dy / d) * st);
        }
        if (d <= GUARD.atkRange && T >= g.atkAt) {
          g.atkAt = T + GUARD.atkMs;
          tw.hp -= GUARD.dmg[lvl - 1];
          this.emit('ga', g.id, tw.id, Math.max(0, tw.hp));
          if (tw.hp <= 0) this.killWolf(tw, 'guard');
        }
      } else if (g.mode === 1) {
        const dx = P.x - g.x;
        const dy = P.y - g.y;
        const d = Math.hypot(dx, dy);
        if (d < 12) {
          g.mode = 0;
          this.guardDirty = true;
        } else {
          const st = Math.min(d, GUARD.speed * (dt / 1000));
          g.x += (dx / d) * st;
          g.y += (dy / d) * st;
        }
      } else {
        g.x = P.x;
        g.y = P.y;
      }
    }
  }

  /** Лучшая еда на складе для жителя: [код, сытость] или null. */
  private foodFromStore(): [string, number] | null {
    for (const c of Object.keys(NEEDS.foodGain)) if ((this.store[c] ?? 0) > 0) return [c, NEEDS.foodGain[c]];
    return null;
  }

  /** Житель ест со склада: сытость растёт, сердечки +1 за единицу. */
  private eatFor(r: Resident, only?: string): boolean {
    const code = only ?? this.foodFromStore()?.[0];
    if (!code || !(code in NEEDS.foodGain) || (this.store[code] ?? 0) <= 0) return false;
    this.setStore(code, (this.store[code] ?? 0) - 1);
    r.food = Math.min(100, r.food + NEEDS.foodGain[code]);
    if (r.hp < this.resMax(r)) r.hp++;
    return true;
  }

  /** Житель пьёт: из колодца бесплатно, иначе воду со склада. */
  private drinkFor(r: Resident): boolean {
    if (this.built(WELL_SITE)) r.water = 100;
    else if ((this.store[WATER_CODE] ?? 0) > 0) {
      this.setStore(WATER_CODE, (this.store[WATER_CODE] ?? 0) - 1);
      r.water = Math.min(100, r.water + NEEDS.waterGain);
    } else return false;
    return true;
  }

  /**
   * Потребности одним проходом раз в NEEDS.everyMs (без таймеров на жителя): расход, еда и вода со склада, лечение едой,
   * пауза взросления у голодных малышей, рабочая сила для производства. Голод и жажда не убивают.
   */
  private stepNeeds(T: number) {
    if (T < this.needAt) {
      if (this.digestNow && T >= this.digestAt) this.pushDigest(T);
      return;
    }
    this.needAt = T + NEEDS.everyMs;
    const k = isNightHour(this.hour()) ? 0.5 : 1;
    let changed = false;
    for (const r of this.residents) {
      if (r.st > RES_WOUNDED) continue;
      r.food = Math.max(0, r.food - NEEDS.foodDrop * k);
      r.water = Math.max(0, r.water - NEEDS.waterDrop * k);
      if (r.food < NEEDS.hungry || r.hp < this.resMax(r)) this.eatFor(r);
      if (r.water < NEEDS.thirsty) this.drinkFor(r);
      if (r.kid && (r.food < NEEDS.low || r.water < NEEDS.low)) r.growAt += NEEDS.everyMs;
      changed = true;
    }
    // стражники лечатся едой со склада так же, как жители
    for (const g of this.guards) {
      if (g.hp >= this.guardMax()) continue;
      const f = this.foodFromStore();
      if (!f) break;
      this.setStore(f[0], (this.store[f[0]] ?? 0) - 1);
      g.hp = Math.min(this.guardMax(), g.hp + 1);
      this.guardDirty = true;
      changed = true;
    }
    this.recomputeCrew();
    this.tendBeds(T);
    if (changed) {
      this.dirty = true;
      this.digestNow = true;
    }
    if (this.digestNow && T >= this.digestAt) this.pushDigest(T);
  }

  /** Рабочая сила: днём работают бодрые взрослые (с профессией - сильнее у своего здания), ночью все отдыхают; голод и жажда вдвое замедляют. */
  private recomputeCrew() {
    const crew: Record<string, number> = {};
    const hour = this.hour();
    const awake = hour >= 6 && hour < 21.5;
    if (awake) {
      let idle = 0;
      for (const r of this.residents) {
        if (r.st !== RES_OK) continue;
        const eff = r.food < NEEDS.low || r.water < NEEDS.low ? NEEDS.slowMul : 1;
        const job = r.job ? JOBS[r.job] : undefined;
        if (job && !r.kid && this.built(SITES.findIndex((d) => d.type === job.building))) {
          const key = r.job === 5 ? 'gardenF' : job.building;
          crew[key] = (crew[key] ?? 0) + job.weight * eff;
        }
        else idle += (r.kid ? 0.5 : 1) * eff;
      }
      for (const t of ['sawmill', 'farm', 'bakery']) crew[t] = (crew[t] ?? 0) + idle;
      for (const t of WORK_ONLY) crew[t] = crew[t] ?? 0;
      crew.gardenF = crew.gardenF ?? 0;
    } else {
      for (const t of ['sawmill', 'farm', 'bakery', 'gardenF', ...WORK_ONLY]) crew[t] = 0;
    }
    this.crew = crew;
  }

  /** Сводка для клиентов: id, сытость, вода, сердечки по каждому жителю. Не чаще раза в NEEDS.digestMs. */
  private pushDigest(T: number) {
    this.digestAt = T + NEEDS.digestMs;
    this.digestNow = false;
    const row: number[] = [];
    for (const r of this.residents) row.push(r.id, Math.round(r.food), Math.round(r.water), r.hp);
    if (row.length) this.emit('Ns', ...row);
  }

  /** Покормить / напоить жителя дома: сперва из рюкзака игрока, затем со склада (для воды - колодец). */
  private tend(p: Player, house: number, id: unknown, feed: boolean): UseResult {
    if (typeof id !== 'number' || !Number.isInteger(id)) return 'bad';
    const r = this.resById(id);
    if (!r || r.home !== house || r.st > RES_WOUNDED) return 'bad';
    if (feed) {
      if (r.food >= 100 && r.hp >= this.resMax(r)) return 'bad';
      const i = p.carry.findIndex((c) => c in NEEDS.foodGain);
      if (i >= 0) {
        const code = p.carry[i];
        p.carry.splice(i, 1);
        r.food = Math.min(100, r.food + NEEDS.foodGain[code]);
        if (r.hp < this.resMax(r)) r.hp++;
        this.posDirty = true;
      } else if (!this.eatFor(r)) return 'none';
    } else {
      if (r.water >= 100) return 'bad';
      const i = p.carry.indexOf(WATER_CODE);
      if (i >= 0) {
        p.carry.splice(i, 1);
        r.water = Math.min(100, r.water + NEEDS.waterGain);
        this.posDirty = true;
      } else if (!this.drinkFor(r)) return 'none';
    }
    this.dirty = true;
    this.digestNow = true;
    this.digestAt = Math.min(this.digestAt, this.time);
    return 'ok';
  }

  /** Назначить профессию взрослому жителю дома (0 - снять). Профессия открыта, когда построено её здание; мест 1 + уровень здания. */
  private assignJob(house: number, id: unknown, job: unknown): UseResult {
    if (typeof id !== 'number' || !Number.isInteger(id) || typeof job !== 'number' || !Number.isInteger(job)) return 'bad';
    const r = this.resById(id);
    if (!r || r.home !== house || r.kid || r.st !== RES_OK) return 'bad';
    if (job !== 0) {
      const def = JOBS[job];
      if (!def) return 'bad';
      const bid = SITES.findIndex((d) => d.type === def.building);
      if (!this.built(bid)) return 'locked';
      const taken = this.residents.filter((x) => x.job === job && x.id !== r.id).length;
      if (taken >= jobSlots(this.sites[bid].level)) return 'cap';
    }
    r.job = job;
    this.dirty = true;
    this.recomputeCrew();
    this.emit('Jb', r.id, job);
    return 'ok';
  }

  /** Набрать воды из колодца в рюкзак. */
  private drawWater(p: Player): UseResult {
    const room = this.capacity() - p.carry.length;
    if (room <= 0) return 'cap';
    const n = Math.min(room, WELL.fill);
    for (let i = 0; i < n; i++) p.carry.push(WATER_CODE);
    this.posDirty = true;
    return 'ok';
  }

  /** Жители: регенерация, выздоровление раненых, превращение пленных по таймеру, освобождение игроком в логове. */
  private stepResidents(dt: number, T: number) {
    const near = [false, false];
    const away = this.onExpedition();
    if (this.captives() > 0 || this.residents.some((r) => r.st !== RES_OK)) {
      for (const r of this.residents) {
        if (r.st === RES_HOME && T >= r.until) {
          // дошла до дома: снова обычная жительница (сытость, вода, профессия, здоровье не менялись)
          r.st = RES_OK;
          r.until = 0;
          this.stats.homed++;
          this.statsDirty = true;
          this.dirty = true;
          this.digestNow = true;
          this.emit('Rs', r.id, RES_OK);
          continue;
        }
        if (r.st === RES_WOUNDED) {
          if (T >= r.until) {
            // раненый встаёт на ноги, но сердечки возвращаются только с едой
            r.st = RES_OK;
            r.hp = Math.max(1, r.hp);
            r.until = 0;
            this.dirty = true;
            this.emit('v', r.id);
          }
        } else if (r.st === RES_TAKEN && r.carrier === 0) {
          // команда в экспедиции: вернуться за пленницей нельзя, поэтому срок в логове не идёт
          if (away) r.until += dt;
          near[r.lair] = true;
          if (T >= r.until) this.spawnCursedWolf(r, T);
        }
      }
    }
    for (let l = 0; l < LAIRS.length; l++) {
      const L = LAIRS[l];
      const here = near[l] && this.players.some((p) => p.online && p.deadUntil === 0 && Math.hypot(p.x - L.x, p.y - L.y) < LAIR.radius);
      if (!here) {
        this.lairHold[l] = 0;
        continue;
      }
      this.lairHold[l] += dt;
      if (this.lairHold[l] >= LAIR.holdMs) {
        this.lairHold[l] = 0;
        const r = this.residents.find((x) => x.st === RES_TAKEN && x.carrier === 0 && x.lair === l);
        if (r) this.free(r, 1, L.x, L.y);
      }
    }
  }

  /** Обучающие события: похититель по расписанию (чтобы прогресс не зависел от случайности), в главе 15 - проклятие жителя. */
  private stepRaid(T: number) {
    if (this.chapter < RAID.fromChapter || this.siegeLive || (this.chapter === SIEGE.chapter && this.siegeNight)) return;
    // пока все на острове экспедиции, дома никого не похищают
    if (this.onExpedition()) {
      this.kidnapAt = Math.max(this.kidnapAt, T + 5000);
      return;
    }
    const mul = this.solo ? SOLO.wolfEveryMul : 1;
    if (this.chapter === 15 && this.stats.cfree < this.curefreeNeed() && T >= this.curseAt) {
      this.curseAt = T + RAID.curseEveryMs * mul;
      const r = this.residents.find((x) => x.st === RES_OK);
      if (r && this.healthy() > RAID.minHealthy && this.captives() < (this.solo ? RAID.maxCaptivesSolo : RAID.maxCaptives)) {
        r.lair = 0;
        this.spawnCursedWolf(r, T);
      }
    }
    if (T < this.kidnapAt) return;
    const goal = CHAPTERS[this.chapter - 1]?.goals.find((g) => g.kind === 'protect');
    const cap = this.solo ? RAID.maxCaptivesSolo : RAID.maxCaptives;
    const alive = this.wolves.filter((w) => w.kind === 'kidnapper' && !w.carry).length;
    if (!this.canGrab(T) || this.captives() + alive >= cap) {
      this.kidnapAt = T + 5000;
      return;
    }
    this.kidnapAt = T + (goal ? RAID.everyGoalMs : RAID.everyMs) * mul;
    // Пока цель защиты открыта, похититель подбегает к дому снаружи и даёт время вмешаться.
    if (goal && this.stats.protected < this.goalNeed(goal)) {
      this.refreshShown(T);
      const i = this.shown.findIndex((r, k) => !this.shownIn[k] && this.grabbable(r, T, this.shown));
      if (i >= 0) {
        const rx = this.shownX[i];
        const ry = this.shownY[i];
        // обычно волк выбегает из-за края в паре сотен шагов: игрок видит, как он приближается, и может успеть помешать
        let sx = rx + 30;
        let sy = ry;
        for (let k = 0; k < 8; k++) {
          const a = this.rand() * Math.PI * 2 + k * 0.8;
          const x = rx + Math.cos(a) * 380;
          const y = ry + Math.sin(a) * 380;
          if (insideRects(x, y, this.walk)) {
            sx = x;
            sy = y;
            break;
          }
        }
        this.addWolf(sx, sy, T, false, 'kidnapper');
        return;
      }
    }
    const s = this.spawnPoint();
    this.addWolf(s.x, s.y, T, false, 'kidnapper');
  }

  private curefreeNeed(): number {
    const g = CHAPTERS[14].goals.find((x) => x.kind === 'curefree');
    return g ? this.goalNeed(g) : 0;
  }

  /** Ночная осада главы 14: сценарные волны, мир темнеет; волна пережита, когда все её волки убиты. Жители не гибнут. */
  private stepSiege(T: number) {
    const need = this.siegeNeed();
    const on = this.chapter === SIEGE.chapter && this.stats.wave < need;
    if (!on) {
      if (this.siegeNight || this.siegeLive) {
        this.siegeNight = false;
        this.siegeLive = false;
        this.emitSiege();
      }
      return;
    }
    if (!this.siegeNight) {
      this.siegeNight = true;
      this.emitSiege();
    }
    const left = this.wolves.filter((w) => w.siege).length;
    if (!this.siegeLive) {
      if (T < this.siegeAt) return;
      const idx = Math.min(this.stats.wave, SIEGE.waves.length - 1);
      const n = this.solo ? Math.max(1, Math.ceil(SIEGE.waves[idx] * SOLO.wolfMaxMul)) : SIEGE.waves[idx];
      const kinds: WolfKind[][] = [
        ['normal', 'fast', 'normal'],
        ['normal', 'fast', 'armored', 'normal'],
        ['fast', 'armored', 'normal', 'armored', 'fast'],
      ];
      const base = TERRITORIES[0].spawns;
      for (let i = 0; i < n; i++) {
        const sp = base[i % base.length];
        this.addWolf(sp.x + i * 26, sp.y + i * 18, T, false, kinds[idx][i % kinds[idx].length], { keep: true, siege: true, force: true });
      }
      this.siegeLive = true;
      this.emitSiege();
    } else if (left === 0) {
      this.stats.wave++;
      this.life.waves++;
      this.statsDirty = true;
      this.dirty = true;
      this.siegeLive = false;
      this.siegeAt = T + SIEGE.gapMs;
      this.emitSiege();
    } else this.emitSiege();
  }

  private emitSiege() {
    const row = this.siegeRow();
    const key = row.join(',');
    if (key === this.lastQ) return;
    this.lastQ = key;
    this.emit('Q', ...row);
  }

  private trapLive(): boolean {
    return this.wolves.some((w) => w.trap);
  }

  /** Глава 15, «Великая ловушка»: игрок зашёл на проклятую землю - сзади налетают быстрые волки, впереди выходит альфа, за ним щитовики. Лисицы нападают на королевство через `foxStartMs`. */
  private spawnAlpha(T: number) {
    if (this.chapter !== 15 || this.stats.alpha > 0 || this.trapLive()) return;
    const who = this.players.find((p) => p.online && p.deadUntil <= 0 && territoryAt(p.x, p.y) === 6 && p.x >= TRAP.triggerX);
    if (!who) return;
    const alpha = this.addWolf(TRAP.alphaAt.x, TRAP.alphaAt.y, T, false, 'alpha', { keep: true, force: true });
    if (alpha) alpha.trap = true;
    const nf = this.solo ? TRAP.fastSolo : TRAP.fast;
    const ns = this.solo ? TRAP.shieldsSolo : TRAP.shields;
    for (let i = 0; i < nf; i++) {
      const [x, y] = moveWithin(this.walk, TRAP.behind.x, TRAP.behind.y, TRAP.behind.x + (i % 2) * 30, TRAP.behind.y + (i - nf / 2) * 46);
      const wf = this.addWolf(x, y, T, false, 'fast', { keep: true, force: true });
      if (wf) wf.trap = true;
    }
    for (let i = 0; i < ns; i++) {
      const [x, y] = moveWithin(this.walk, TRAP.shieldAt.x, TRAP.shieldAt.y, TRAP.shieldAt.x, TRAP.shieldAt.y + (i - (ns - 1) / 2) * 70);
      const sh = this.addWolf(x, y, T, false, 'shield', { keep: true, force: true });
      if (sh) sh.trap = true;
    }
    this.trapEmptyAt = 0;
    if (this.story15 === 0) {
      this.story15 = 2;
      this.foxAt = T + TRAP.foxStartMs;
      this.dirty = true;
    }
    this.emit('Tp', this.story15);
  }

  /** Налёт лисиц и сброс боя: раз в `foxEveryMs` лисица уносит жителя; нет игроков на проклятой земле дольше `resetMs` - ловушка снимается (налёт идёт дальше). */
  private stepTrap(T: number, online: Player[]) {
    if (this.story15 === 2 && T >= this.foxAt) this.foxTake(T);
    if (this.trapLive()) {
      const inside = online.some((p) => p.deadUntil <= 0 && territoryAt(p.x, p.y) === 6);
      if (inside) this.trapEmptyAt = 0;
      else if (!this.trapEmptyAt) this.trapEmptyAt = T;
      else if (T - this.trapEmptyAt >= TRAP.resetMs) this.clearTrap(true);
    }
  }

  private clearTrap(reset: boolean) {
    for (const w of this.wolves.filter((x) => x.trap)) {
      this.emit('k', w.id, 0);
      if (w.windup) this.emit('j', w.id, 0);
    }
    this.wolves = this.wolves.filter((w) => !w.trap);
    this.trapEmptyAt = 0;
    if (reset) this.emit('Tr');
  }

  private foxTarget(): Resident | undefined {
    return this.residents.find((x) => x.st === RES_OK || x.st === RES_WOUNDED || (x.st === RES_TAKEN && x.carrier === 0));
  }

  /** Лисица уносит одного жителя (id, характеристики, дом, профессия и потребности сохраняются). */
  private foxTake(T: number) {
    const r = this.foxTarget();
    if (!r) {
      this.story15 = 3;
      this.dirty = true;
      this.emit('Fe');
      return;
    }
    r.st = RES_FOX;
    r.carrier = 0;
    r.until = 0;
    this.foxAt = T + TRAP.foxEveryMs;
    this.dirty = true;
    this.emit('Fo', r.id);
  }

  /** Налёт доводится до конца сразу (альфа убит раньше времени, глава завершена иначе): никого не остаётся без учёта. */
  private finishRaid(T: number) {
    if (this.story15 === 3) return;
    for (let guard = 0; guard < 200 && this.story15 !== 3; guard++) this.foxTake(T);
    this.story15 = 3;
    this.dirty = true;
  }

  /** Строения обороны сами чинятся в покое; сломанное возвращается к жизни на половине здоровья. */
  private stepStructures(T: number) {
    if (T < this.structAt) return;
    this.structAt = T + STRUCT_REPAIR.everyMs;
    for (let id = 0; id < SITES.length; id++) {
      const max = this.structMax(id);
      if (max < 0 || !this.sites[id].built || this.structHp[id] >= max || T - this.structHit[id] < STRUCT_REPAIR.calmMs) continue;
      this.structHp[id]++;
      if (this.structDown[id] && this.structHp[id] >= Math.ceil(max * STRUCT_REPAIR.reviveFrac)) this.structDown[id] = false;
      this.emit('O', id, this.structHp[id], max);
    }
  }

  /** Хвиля глави: останній запис waves із fromChapter <= глава. */
  private wave() {
    const ws = KINGDOM.wolf.waves;
    let cur: (typeof ws)[number] = ws[0];
    for (const w of ws) if (w.fromChapter <= this.chapter) cur = w;
    return cur;
  }

  /** Де з'являються вовки: на території випадкової онлайн-овечки (база - краї світу). */
  private spawnPoint(): { x: number; y: number } {
    const online = this.players.filter((p) => p.online && !p.boat && interiorAt(p.x, p.y) < 0);
    const who = online.length ? online[Math.floor(this.rand() * online.length) % online.length] : null;
    const t = who ? territoryAt(who.x, who.y) : 0;
    const list = TERRITORIES[t].spawns.length ? TERRITORIES[t].spawns : WOLF_SPAWNS;
    return list[Math.floor(this.rand() * list.length) % list.length];
  }

  private addWolf(x: number, y: number, T: number, boss: boolean, kind: WolfKind = 'normal', opts: { keep?: boolean; siege?: boolean; force?: boolean; def?: boolean } = {}): Wolf | null {
    const W = KINGDOM.wolf;
    // стеля активных ворогів: найстаршого звичайного прибираємо (носильщиков, осадных, проклятых, вожака не трогаем)
    while (this.wolves.length >= W.hardMax) {
      const old = this.wolves.find((w) => !w.boss && !w.keep);
      if (!old) break;
      this.wolves = this.wolves.filter((w) => w !== old);
      this.emit('k', old.id, 0);
    }
    if (this.wolves.length >= W.hardMax && !opts.force) return null;
    const type = WOLF_TYPES[kind];
    const hpBase = boss ? BOSS.hp : type.hp;
    const hp = this.solo && (boss || kind === 'alpha') ? Math.ceil(hpBase * SOLO.bossHpMul) : hpBase;
    const w: Wolf = {
      id: this.nextWolfId++,
      x,
      y,
      hp,
      maxHp: hp,
      born: T,
      bitesAt: T + 800,
      boss,
      speed: boss ? BOSS.speed : type.speed,
      biteRange: boss ? BOSS.biteRange : type.biteRange,
      kind,
      dmg: type.dmg,
      keep: !!opts.keep || boss,
      siege: !!opts.siege,
      def: !!opts.def,
      carry: 0,
      route: null,
      ri: 0,
      lair: 0,
      resId: 0,
      stuck: 0,
      protectionCredited: false,
      windup: null,
      retryAt: 0,
      slam: null,
      slamAt: T + ALPHA.firstSlamMs,
      phase: 1,
      dash: null,
      dashAt: T + ALPHA.dashEveryMs[1],
      reinforceAt: 0,
      face: Math.PI,
      trap: false,
    };
    this.wolves.push(w);
    this.emit('W', w.id, Math.round(x), Math.round(y), w.hp, this.wolfCode(w));
    return w;
  }

  /** Код вида по сети: 1 - вожак главы 6, иначе WOLF_TYPES[kind].code. */
  private wolfCode(w: Wolf): number {
    return w.boss ? 1 : WOLF_TYPES[w.kind].code;
  }

  private spawnWolves(T: number) {
    const W = KINGDOM.wolf;
    if (T < this.nextWolfAt) return;
    if (this.players.some((p) => p.online) && this.players.every((p) => !p.online || p.boat || interiorAt(p.x, p.y) >= 0)) {
      this.nextWolfAt = T + 5000;
      return;
    }
    const wave = this.wave();
    // ночью набеги чаще, днём немного реже; число волков в набеге прежнее
    const dayMul = isNightHour(this.hour()) ? CLOCK.nightWolfMul : CLOCK.dayWolfMul;
    this.nextWolfAt = T + (this.solo ? wave.everyMs * SOLO.wolfEveryMul : wave.everyMs) * dayMul;
    // во время осады волны идут по сценарию, обычные не появляются
    if (this.chapter === SIEGE.chapter && this.stats.wave < this.siegeNeed()) return;
    const maxNow = this.solo ? Math.max(1, Math.ceil(wave.max * SOLO.wolfMaxMul)) : wave.max;
    const free = Math.min(maxNow, W.hardMax) - this.wolves.filter((w) => !w.keep).length;
    for (let i = 0; i < Math.min(wave.count, free); i++) {
      const s = this.spawnPoint();
      this.addWolf(s.x + i * 24, s.y + i * 16, T, false, this.rollKind());
    }
  }

  /** Вид обычного волка по главе: быстрые с 11, бронированные с 13. */
  private rollKind(): WolfKind {
    if (this.chapter < 11) return 'normal';
    const r = this.rand();
    if (this.chapter >= 13 && r < 0.2) return 'armored';
    if (r < 0.45) return 'fast';
    return 'normal';
  }

  /** Фінал: коли замок стоїть, а вожака ще не вбито й не видно - вожак із двома вовками-охоронцями. */
  private spawnBoss(T: number) {
    if (this.chapter !== BOSS_CHAPTER || !this.built(CASTLE_SITE) || this.stats.boss > 0) return;
    if (this.wolves.some((w) => w.boss)) return;
    const s = WOLF_SPAWNS[Math.floor(this.rand() * WOLF_SPAWNS.length) % WOLF_SPAWNS.length];
    this.addWolf(s.x, s.y, T, true, 'normal', { keep: true, force: true });
    for (let i = 0; i < (this.solo ? SOLO.bossEscorts : BOSS.escorts); i++) this.addWolf(s.x + 40 * (i + 1), s.y + 30, T, false);
  }

  goalHave(g: GoalDef): number {
    switch (g.kind) {
      case 'build':
        return this.built(g.site) ? 1 : 0;
      case 'gather':
        return this.stats[g.res];
      case 'kills':
        return this.stats.kills;
      case 'deposit':
        return this.stats.dep;
      case 'level':
        return this.built(g.site) ? this.sites[g.site].level : 0;
      case 'pop':
        return this.population();
      case 'protect':
        return this.stats.protected;
      case 'curefree':
        return this.stats.cfree;
      case 'siege':
        return this.stats.wave;
      case 'guards':
        return this.guards.length;
      case 'alpha':
        return this.stats.alpha > 0 ? 1 : 0;
      case 'grown':
        return this.stats.grown;
      case 'clue':
        return (this.clues >> g.id) & 1;
      case 'rod':
        return this.rod ? 1 : 0;
      case 'catch':
        return this.stats.fish;
      case 'provisions':
        return this.foodTotal();
      case 'boat':
        return this.boatBuilt ? 1 : 0;
      case 'board':
        return this.boarded ? 1 : 0;
      case 'stat':
        return this.statHave(g.key);
      case 'beast':
        return (this.beasts >> g.id) & 1;
      case 'fort':
        if (g.bit === FORT_BIT.home) return this.beasts & 2 && !this.residents.some((r) => r.st === RES_FOX || r.st === RES_WAIT || r.st === RES_BOAT) ? 1 : 0;
        return this.fort & g.bit ? 1 : 0;
      case 'have':
        return this.stats.hv & (1 << this.goalIndex(g)) ? this.goalNeed(g) : this.haveCount(g.res);
      case 'upgrades':
        // засчитываются и улучшения, сделанные до этой главы (уровни построенных зданий)
        return this.upgradesExhausted() ? this.goalNeed(g) : Math.max(this.stats.upg, this.upgradeLevels());
      case 'ms':
        return this.ex.has(g.id) ? 1 : 0;
      case 'zp':
        // точка, поднявшая волны, в цели идёт только после победы
        return g.points.filter((i) => ((this.zones[g.zone]?.[1] ?? 0) >> i) & 1 && !(g.zone === this.waveZone() && i === this.storyAt)).length;
      case 'depot':
        return Math.min(this.yard.depotOf(g.code), this.goalNeed(g));
      case 'job':
        return this.residents.filter((r) => r.job === g.job && !r.kid).length;
      case 'ship':
        return Math.min(this.ship.stage, g.stage);
      case 'craft':
        return 0;
      case 'hold':
        return Math.min(this.ex.holdOf(g.code), this.goalNeed(g));
      case 'explore':
        return INTERIORS[g.zone] && explored(INTERIORS[g.zone], this.zones[g.zone]) ? 1 : 0;
      case 'meet':
        return this.hasStory(DIALOG_HEN_MEET) ? 1 : 0;
      case 'deliver':
        return Math.min(this.hen.d[HEN_RES.indexOf(g.res)] ?? 0, this.goalNeed(g));
      case 'repair':
        return this.henFixed();
      case 'defend':
        return this.hen.k ? 1 : 0;
      case 'pact':
        return this.hen.p && this.hasStory(DIALOG_HEN_LEGEND) ? 1 : 0;
      case 'ruins':
        return this.popBits(this.anc.x & ANCIENT_POINTS_MASK);
      case 'tablets':
        return this.popBits(this.anc.t & ANCIENT_TABLETS_MASK);
      case 'riddles':
        return this.riddlesSolved();
      case 'decipher':
        return this.anc.f & 1 ? 1 : 0;
      case 'templeStage':
        return this.zoneOpen(TEMPLE_ZONE, g.section) ? 1 : 0;
      case 'crown':
        return (this.zones[TEMPLE_ZONE][1] >> TEMPLE_CROWN_POINT) & 1;
      case 'temple':
        return this.anc.f & 2 ? 1 : 0;
      case 'trade':
        return this.stats.trade;
      case 'stock':
        return this.storeTotal();
      case 'tool':
        return this.tools[g.tool] ?? 0;
      default:
        return this.stats.boss > 0 ? 1 : 0;
    }
  }

  /** Счётчики главы для целей `stat`: зоны - постоянные, «ждут» - все освобождённые на пути домой и уже дома. */
  private statHave(key: string): number {
    switch (key) {
      case 'zones':
        return this.zonesCleared();
      case 'wait':
        return this.residents.filter((r) => r.st >= RES_WAIT).length + this.stats.homed;
      default:
        return (this.stats as unknown as Record<string, number>)[key] ?? 0;
    }
  }

  /** Нужное значение, но не больше, чем можно спасти (мало жителей увезено - цель не тупиковая). */
  private statNeed(key: string, need: number): number {
    if (key === 'crops' || key === 'gold' || key === 'ingot') return scaled(need, this.solo);
    if (key === 'zones' || key === 'arr' || key === 'plant' || key === 'watered' || key === 'harvest' || key === 'wool') return need;
    const cap = this.residents.filter((r) => (r.st === RES_FOX && r.cell !== 3) || r.st >= RES_WAIT).length + this.statHave(key);
    return Math.min(need, cap);
  }

  /** Индекс цели в текущей главе (бит в `stats.hv`). */
  private goalIndex(g: GoalDef): number {
    return chapterDefOf(this.campaignReg, this.chapter)?.goals.indexOf(g) ?? -1;
  }

  /** Сколько предметов цели `have` у королевства: склад + рюкзаки всех игроков (в т.ч. вышедших); 'food' - сумма съедобных кодов. Ничего не списывается. */
  haveCount(res: HaveRes): number {
    const match = (c: string) => (res === 'food' ? isFoodCode(c) : c === res);
    let n = 0;
    for (const c of Object.keys(this.store)) if (match(c)) n += this.store[c];
    for (const p of this.players) for (const c of p.carry) if (match(c)) n++;
    return n;
  }

  /**
   * Цели `have` засчитываются навсегда (до конца главы), как только накоплено нужное: потом ресурсы можно тратить (в т.ч. на саму постройку главы).
   * Вызывается каждый тик и перед любым действием со зданием, чтобы трата не обогнала фиксацию.
   */
  private latchHaves() {
    const def = chapterDefOf(this.campaignReg, this.chapter);
    if (!def) return;
    let mask = this.stats.hv;
    def.goals.forEach((g, i) => {
      if (g.kind === 'have' && !(mask & (1 << i)) && this.haveCount(g.res) >= this.goalNeed(g)) mask |= 1 << i;
    });
    if (mask !== this.stats.hv) {
      this.stats.hv = mask;
      this.statsDirty = true;
      this.dirty = true;
    }
  }

  /** Сколько улучшений уже сделано за всё время: уровни построенных зданий сверх первого. */
  private upgradeLevels(): number {
    return this.sites.reduce((n, s) => n + (s.built ? Math.max(0, s.level - 1) : 0), 0);
  }

  /**
   * «Улучшать больше нечего»: есть хотя бы одно построенное здание, которое вообще улучшается (maxLevel > 1, не рынок),
   * и все такие здания уже на максимальном уровне. Тогда цель `upgrades` засчитывается сама.
   */
  upgradesExhausted(): boolean {
    let any = false;
    for (let i = 0; i < SITES.length; i++) {
      const d = SITES[i];
      const st = this.sites[i];
      if (!st.built || d.type === 'market' || d.type === 'garden' || maxLevelOf(d.type) <= 1) continue;
      any = true;
      if (st.level < siteMaxLevel(d.type, this.chapter)) return false;
    }
    return any;
  }

  goalNeed(g: GoalDef): number {
    switch (g.kind) {
      case 'gather':
      case 'kills':
      case 'deposit':
      case 'pop':
      case 'grown':
      case 'trade':
      case 'stock':
      case 'protect':
      case 'siege':
      case 'guards':
      case 'catch':
      case 'provisions':
      case 'have':
      case 'upgrades':
      case 'deliver':
      case 'depot':
      case 'hold':
        return scaled(g.need, this.solo);
      case 'job':
        return g.need;
      case 'ship':
        return g.stage;
      case 'repair':
      case 'tablets':
        return g.need;
      case 'zp':
        return g.points.length;
      case 'ruins':
        return ANCIENT.points.length;
      case 'riddles':
        return 3;
      case 'curefree':
        // Когда лисий налёт завершён, новых проклятых жителей может уже не быть.
        return this.story15 === 3 ? Math.min(this.stats.cfree, scaled(g.need, this.solo)) : scaled(g.need, this.solo);
      case 'stat':
        return this.statNeed(g.key, g.need);
      case 'level':
      case 'tool':
        return g.level;
      default:
        return 1;
    }
  }

  /**
   * Глава завершена, коли виконано всі цілі: нагорода (сигнал для менеджера), перехід на наступну главу, нова територія.
   * Кілька глав поспіль, якщо цілі вже виконані (напр. побудовано заздалегідь).
   */
  // ---------------------------------------------------------------- «Начать заново»

  private cpChapter?: PersistedCheckpoint;
  private cpBlock?: PersistedCheckpoint;
  private restartAsk?: { scope: 'c' | 'b'; by: string; until: number };

  private takeCheckpoint(): PersistedCheckpoint {
    return {
      n: this.chapter,
      st: { ...this.stats },
      ms: this.ex.ms,
      m: this.ex.mentions,
      t: this.ex.trial,
      zn: this.zones.map((z) => [z[0], z[1]] as [number, number]),
      lore: this.lore,
    };
  }

  /** Вошли в новую главу (и, если она первая в блоке, в большую главу): запоминаем, с чего её начинать заново. */
  private captureCheckpoints() {
    if (this.chapter > this.campaignEnd) {
      this.cpChapter = undefined;
      return;
    }
    this.cpChapter = this.takeCheckpoint();
    const b = bigRangeOf(this.campaignReg, this.chapter);
    if (b && b.first === this.chapter) this.cpBlock = this.takeCheckpoint();
  }

  /** Состояние для старых сохранений без точки возврата: счётчики нулевые, вехи заданий этих глав сняты. */
  private fallbackCheckpoint(first: number, last: number): PersistedCheckpoint {
    let ms = this.ex.ms;
    for (let c = first; c <= last; c++) {
      for (const g of chapterDefOf(this.campaignReg, c)?.goals ?? []) if (g.kind === 'ms') ms &= ~(1 << g.id);
    }
    return { n: first, st: {}, ms, m: this.ex.mentions, t: 0, zn: this.zones.map((z) => [z[0], z[1]] as [number, number]), lore: this.lore };
  }

  /** Можно ли начать главу заново: только текущая, ещё не пройденная. */
  restartScope(scope: unknown): scope is 'c' | 'b' {
    return (scope === 'c' || scope === 'b') && this.chapter <= this.campaignEnd;
  }

  /** `ask c|b` - запрос; `yes|no` - ответ партнёра; `cancel` - отозвать. В коопе при двух игроках онлайн нужно согласие обоих. */
  restartCmd(uid: string, op: unknown, scope?: unknown): UseResult {
    const slot = this.slotOf(uid);
    if (slot < 0) return 'bad';
    if (op === 'ask') {
      if (!this.restartScope(scope)) return 'bad';
      const others = this.players.filter((p) => p.uid !== uid && p.online);
      if (!others.length) {
        this.restartNow(scope);
        return 'ok';
      }
      this.restartAsk = { scope, by: uid, until: this.time + RESTART_ASK_MS };
      this.emit('Rq', scope === 'c' ? 0 : 1, slot);
      return 'ok';
    }
    const a = this.restartAsk;
    if (!a) return 'bad';
    if (op === 'cancel' && a.by === uid) {
      this.restartAsk = undefined;
      this.emit('Rn', slot);
      return 'ok';
    }
    if ((op === 'yes' || op === 'no') && a.by !== uid) {
      this.restartAsk = undefined;
      if (op === 'no') {
        this.emit('Rn', slot);
        return 'ok';
      }
      if (!this.restartScope(a.scope)) return 'bad';
      this.restartNow(a.scope);
      return 'ok';
    }
    return 'bad';
  }

  private stepRestartAsk() {
    const a = this.restartAsk;
    if (!a) return;
    const asker = this.players.find((p) => p.uid === a.by);
    if (this.time >= a.until || !asker?.online) {
      this.restartAsk = undefined;
      this.emit('Rn', -1);
    }
  }

  /**
   * Вернуть сюжет к входу в главу (`c`) или в большую главу (`b`). Трогает только сюжетное состояние: счётчики заданий, вехи экспедиции,
   * буи, диалоги, зоны, волны и мобов, положение корабля. Постройки, склад, инвентарь, жители, трюм и построенный корабль остаются.
   * `done` и `rewardees` не меняются, поэтому награды за пройденные главы повторно не выдаются.
   */
  private restartNow(scope: 'c' | 'b') {
    const b = bigRangeOf(this.campaignReg, Math.min(this.chapter, this.campaignEnd));
    const first = scope === 'b' && b ? b.first : this.chapter;
    const cp = (scope === 'b' ? this.cpBlock : this.cpChapter) ?? undefined;
    const usable = cp && cp.n === first ? cp : undefined;
    const c = usable ?? this.fallbackCheckpoint(first, this.chapter);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { boss: _boss, ...zero } = ZERO_STATS;
    this.stats = { ...this.stats, ...zero, ...(usable ? c.st : {}) };
    this.ex.ms = c.ms;
    this.warren = new Warren();
    this.bog = this.bog.restartChapter();
    this.oath = this.oath.restartChapter();
    this.deep = this.deep.restartChapter();
    // перезапуск вернул главы до крушения: корабль снова цел
    if (!this.ex.has(ISLE.storm)) this.ship.wrecked = false;
    this.ex.mentions = c.m;
    this.ex.trial = c.t;
    this.ex.fin = -1;
    if (usable) {
      this.zones = INTERIORS.map((d, i) => cleanZone(d, c.zn[i]));
      if (this.secret.o) this.zones[SECRET.sanctum][0] |= 2;
      this.lore = c.lore;
    } else {
      // старое сохранение без точки возврата: снимаем только точки целей этих глав, остальное не трогаем
      for (let n = first; n <= this.chapter; n++) {
        for (const g of chapterDefOf(this.campaignReg, n)?.goals ?? []) {
          if (g.kind !== 'zp' || !this.zones[g.zone]) continue;
          for (const i of g.points) this.zones[g.zone][1] &= ~(1 << i);
        }
      }
    }
    this.wolves = [];
    this.cave = [];
    this.foeShots = [];
    this.storyStart.clear();
    this.work.clear();
    this.storm = null;
    this.storyWave = 0;
    this.storyMax = 0;
    this.storyAt = 0;
    this.bearCubsDone = false;
    this.releaseHelm();
    if (this.ship.launch === 2 && (!this.nav.moored || this.nav.docking)) {
      this.nav.homeNow();
      this.placeDeckPlayers();
      this.posDirty = true;
    }
    this.restartAsk = undefined;
    // главы большой главы, уже пройденные до перезапуска, пойдут повторно
    for (let c = first; c < this.chapter; c++) this.archiveRun(c);
    this.setChapter(first);
    this.cpChapter = { ...c, n: first };
    if (scope === 'b' && b) this.cpBlock = { ...c, n: first };
    this.statsDirty = true;
    this.statsAt = -1e9;
    this.exDirty = true;
    this.dirty = true;
    this.signals.push({ kind: 'restart' });
  }

  private checkChapters() {
    while (this.chapter <= this.campaignEnd) {
      this.latchHaves();
      const def = chapterDefOf(this.campaignReg, this.chapter);
      if (!def) return;
      if (!def.goals.every((g) => this.goalHave(g) >= this.goalNeed(g))) return;
      const finished = this.chapter;
      if (finished === 15) this.finishRaid(this.time);
      this.done.add(finished);
      this.chapterDates[finished] = [this.chapterDates[finished]?.[0] ?? 0, this.wallNow()];
      const fb = blockOf(this.campaignReg, finished);
      if (fb && fb.id > 1 && finished === fb.last) {
        // конец блока 2+: фиксируем время блока, следующий блок считает с нуля
        this.playBlocks[fb.id] = Math.round(this.playCur);
        this.playCur = 0;
      }
      if (finished === 30) {
        Object.assign(this.templeReserve, TEMPLE_FINAL_LOOT);
        this.emit('Tq', this.templeReserveTotal());
        this.depositTempleReserve();
        this.fireStory(13);
      }
      this.rewardees[finished] = this.players.map((p) => p.uid);
      this.setChapter(finished + 1);
      Object.assign(this.stats, { w: 0, s: 0, f: 0, i: 0, kills: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0, kk: 0, resc: 0, cfree: 0, wave: 0, alpha: 0, fish: 0, freed: 0, loaded: 0, homed: 0, arr: 0, plant: 0, watered: 0, harvest: 0, wool: 0, protected: 0, crops: 0, upg: 0, hv: 0, gold: 0, ingot: 0 });
      this.statsDirty = true;
      this.statsAt = -1e9;
      this.dirty = true;
      this.captureCheckpoints();
      this.emit('C', this.chapter, this.life.kills, this.life.resc, this.life.trades, this.life.grown, this.life.waves);
      this.signals.push({ kind: 'chapter', chapter: finished });
    }
  }

  private flushStats(T: number) {
    if (!this.statsDirty || T - this.statsAt < STATS_EVERY_MS) return;
    this.statsDirty = false;
    this.statsAt = T;
    this.emit('S', ...this.statsRow());
  }

  private statsRow(): number[] {
    const s = this.stats;
    return [s.w, s.s, s.f, s.i, s.kills, s.boss, s.a, s.p, s.b, s.dep, s.trade, s.grown, s.kk, s.resc, s.cfree, s.wave, s.alpha, s.fish, s.freed, s.loaded, s.homed, s.arr, s.plant, s.watered, s.harvest, s.wool, s.protected, s.crops, s.upg, s.hv, s.gold, s.ingot];
  }

  /**
   * Знімок для обох клієнтів. null - нічого не змінилось (ніхто не рухався, подій нема) і keepalive ще не настав.
   * Події (`e`) віддаються й очищуються тут.
   */
  snapshot(): Snapshot | null {
    const moving = this.players.some((p) => p.online && (p.held || (p.pw > 0 && this.time >= p.stunUntil)));
    const guardsLive = this.guardDirty || this.guards.some((g) => g.mode === 1);
    const foxSnapshot = this.foxLive || this.foxSentLive || this.foxSentCount !== this.foxes.length;
    const deckMoving = this.players.some((p) => p.online && p.deck && p.pw > 0 && this.time >= p.stunUntil);
    // мигание неуязвимости гаснет у клиента сразу, а не со следующим keepalive
    const blinking = this.players.some((p) => p.online && p.invulnUntil > 0 && this.time < p.invulnUntil + 200);
    const active = blinking || moving || this.navLive || this.navSent || deckMoving || this.cartChanged || this.boats.some((b) => b.moved) || this.wolves.length > 0 || this.events.length > 0 || this.lastMoving !== moving || guardsLive || foxSnapshot || !!this.beast || this.foeShots.length > 0 || this.campsDirty || this.cave.length > 0 || this.caveSent;
    this.lastMoving = moving;
    if (!active && this.time - this.lastSentAt < KINGDOM.keepaliveMs) return null;
    this.lastSentAt = this.time;
    const snap: Snapshot = {
      t: this.tick,
      p: this.players.map((p, i) => [
        i,
        Math.round(p.x),
        Math.round(p.y),
        this.deg(this.boatOf(p)?.ang ?? p.ang),
        p.pw > 0 && this.time >= p.stunUntil ? 1 : 0,
        p.online ? 1 : 0,
        p.carry.join(''),
        this.time < p.stunUntil ? 1 : 0,
        p.armed ? 1 : 0,
        p.hp,
        p.boat,
        p.cart,
        p.boatId,
        this.stance(p),
        p.arrows,
        ...(p.sit < 0 ? [p.sit] : []),
      ]),
      w: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp, this.wolfCode(w)]),
    };
    if (this.ship.launch === 2 && (this.navLive || this.navSent)) {
      snap.sn = this.nav.row();
      this.navSent = this.navLive;
    }
    if (this.deckMode && (this.navLive || deckMoving)) snap.dk = this.deckRows();
    if (this.cart) snap.ct = this.cartPose(this.cart);
    this.cartChanged = false;
    const moved = this.boats.filter((b) => b.moved);
    if (moved.length) {
      snap.bt = moved.map((b) => [b.id, Math.round(b.x), Math.round(b.y), this.deg(b.ang), b.back ? 1 : 0]);
      for (const b of moved) b.moved = !!b.back;
    }
    if (foxSnapshot) {
      snap.fx = this.foxes.map((f) => [f.id, f.kind, Math.round(f.x), Math.round(f.y), Math.ceil(f.hp), f.target]);
      this.foxSentLive = this.foxLive;
      this.foxSentCount = this.foxes.length;
    }
    if (this.beast) snap.bs = this.beastRow();
    if (this.cave.length || this.caveSent) {
      snap.cm = this.cave.map((m) => [m.id, m.kind, Math.round(m.x), Math.round(m.y), Math.ceil(m.hp), this.deg(m.face), m.mode]);
      this.caveSent = this.cave.length > 0;
    }
    if (this.campsDirty) {
      snap.ck = this.campRows();
      this.campsDirty = false;
    }
    if (guardsLive) {
      snap.g = this.guardRows();
      this.guardDirty = false;
    }
    if (this.events.length) {
      snap.e = this.events;
      this.events = [];
    }
    return snap;
  }

  /** Состояние для административного наблюдателя: никакого «своего» игрока и никакой переписки. */
  welcomeObserver() {
    return {
      ...this.welcome(''),
      you: -1,
      campaign: this.campaignInfo(),
      chat: [] as [number, string][],
      dlg: [] as number[],
      wings: { vip: false, on: false, fly: 0, cd: 0 },
      speed: KINGDOM.player.speed,
      spectator: 1,
    };
  }

  /** Повний стан для входу (welcome): клієнт будує карту за seed і накладає ці зміни. */
  welcome(uid: string) {
    // Re-send the current fox view on the next snapshot for newly joined clients.
    if (this.foxes.length) this.foxSentCount = -1;
    return {
      v: KINGDOM.mapVersion,
      seed: this.seed,
      world: KINGDOM.world,
      tickHz: KINGDOM.tickHz,
      you: this.slotOf(uid),
      mode: this.mode,
      chapter: this.chapter,
      campaign: this.campaignInfo(uid),
      ex: this.exView(),
      cap: this.capacity(),
      store: { ...this.store },
      armory: [this.armory.b, this.armory.s, this.armory.n],
      loot: this.loot.map((d) => [d.id, d.x, d.y, d.code]),
      helper: this.helper.row(),
      apoth: this.apothRow(),
      gold: this.goldRows(),
      mo: this.mineOpen ? 1 : 0,
      zn: this.zones.slice(0, this.zoneCount()).map((z) => [z[0], z[1]]),
      wp: this.waveZone() >= 0 ? [this.waveZone(), this.storyAt] : undefined,
      sx: this.secretRow(),
      smelt: this.smeltRow(),
      hn: this.henRow(),
      an: this.ancRow(),
      tr: this.hen.p ? this.tradeRow() : undefined,
      storeCap: this.storeCap(),
      tools: [...this.tools],
      speed: KINGDOM.player.speed * (this.players[this.slotOf(uid)]?.speedMul ?? 1),
      players: this.players.map((p, i) => ({ i, name: p.name, skin: p.skin, online: p.online, body: p.body, wear: p.wear ?? 0 })),
      dk: this.deckRows(),
      wings: this.wingsOf(uid),
      nodes: this.res
        .map((left, i) => [i, left] as [number, number])
        .filter(([i, left]) => left !== nodeMax(this.map.nodes[i].kind)),
      mv: this.movedRows(),
      sites: this.sites.map((s, id) => ({ id, have: s.have, built: s.built, level: s.level, stock: s.stock })),
      stats: this.statsRow(),
      tick: this.tick,
      clock: Math.round(this.clockBase),
      story: this.story15,
      sf: this.lore,
      dlg: this.pendingDialogs(uid),
      foxCleared: this.foxCleared,
      beasts: this.beasts,
      guardianFx: this.guardianWelcomeFx(),
      tq: this.templeReserveTotal(),
      fort: this.fort,
      bs: this.beast ? this.beastRow() : null,
      cm: this.cave.map((m) => [m.id, m.kind, Math.round(m.x), Math.round(m.y), Math.ceil(m.hp), this.deg(m.face), m.mode]),
      weather: this.weather.view(this.clock()),
      bellReadyAt: this.bellReadyAt || undefined,
      benches: this.benches,
      swings: this.swings,
      fun: this.funView(),
      winter: this.winter.view(),
      camps: this.campRows(),
      beds: this.beds.map((b) => [b.c, b.soil, Math.round(b.g), Math.max(0, Math.round(b.w - this.time))]),
      gt: this.gtools,
      mush: this.mushAt.map((t) => Math.max(0, Math.round(t - this.time))),
      herb: this.herbAt.map((t) => Math.max(0, Math.round(t - this.time))),
      rod: this.rod,
      chat: this.chatLog.map((m) => [m[0], m[1]]),
      clues: this.clues,
      boarded: this.boarded,
      boat: this.boatBuilt ? [Math.round(this.boat.x), Math.round(this.boat.y), this.deg(this.boat.ang)] : null,
      boats: this.boats.map((b) => [b.id, Math.round(b.x), Math.round(b.y), this.deg(b.ang)]),
      cart: this.cart && { pose: this.cartPose(this.cart), cargo: this.cart.cargo.join(''), lv: this.cartLevel() },
      boatLv: this.boatLvl,
      nb: this.bellRows(),
      chests: this.chests.map((c) => this.chestEvent(c)),
      life: { ...this.life },
      residents: this.residents.map((r) => [r.id, r.kid ? 1 : 0, r.home, r.st, r.hp, r.lair, r.st === RES_TAKEN || r.st === RES_WOUNDED ? Math.max(0, Math.round(r.until - this.time)) : 0, r.carrier, Math.round(r.food), Math.round(r.water), r.job, r.cell, r.shornUntil > this.time ? Math.round(r.shornUntil - this.time) : 0, r.st === RES_BOAT ? r.boatId : 0]),
      guards: this.guardRows(),
      structs: SITES.map((_, id) => [id, this.structHp[id], this.structMax(id)]).filter((x) => x[1] >= 0),
      siege: this.siegeRow(),
      popCap: this.popCap(),
      snap: this.fullPositions(),
      wolves: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp, this.wolfCode(w)]),
    };
  }

  private fullPositions() {
    return this.players.map((p, i) => [
      i,
      Math.round(p.x),
      Math.round(p.y),
      this.deg(this.boatOf(p)?.ang ?? p.ang),
      0,
      p.online ? 1 : 0,
      p.carry.join(''),
      this.time < p.stunUntil ? 1 : 0,
      p.armed ? 1 : 0,
      p.hp,
      p.boat,
      p.cart,
      p.boatId,
      this.stance(p),
      p.arrows,
      ...(p.sit < 0 ? [p.sit] : []),
    ]);
  }

  private guardianWelcomeFx(): WorldEvent[] | undefined {
    const b = this.beast;
    if (!b || b.type < 3) return undefined;
    const C = this.gcfg(b);
    const lines: WorldEvent[] = this.guardianCracks.map((q) => ['Tk', q.x, q.y, Math.max(0, q.until - this.time)]);
    const a = b.atk;
    if (!a) return lines;
    const left = a.goAt - this.time;
    if (a.kind === 'wave') lines.push(['Tj', b.x, b.y, left, a.ang]);
    if (left <= 0) return lines;
    if (a.kind === 'slam') lines.push(['Z', b.x, b.y, C.slam.radius, left]);
    if (a.kind === 'slash') lines.push(['Zk', b.x, b.y, this.deg(a.ang), C.slash.range, C.slash.arc, left]);
    if (a.kind === 'rocks' || a.kind === 'traps') {
      const radius = a.kind === 'rocks' ? C.rocks.radius : C.crack.radius;
      for (const q of a.zones) lines.push([a.kind === 'rocks' ? 'Tl' : 'Z', q.x, q.y, radius, left]);
    }
    return lines;
  }

  private beastRow(): number[] {
    const b = this.beast!;
    const row = [b.id, b.type, Math.round(b.x), Math.round(b.y), Math.ceil(b.hp), b.maxHp, b.phase, this.deg(b.face), b.engaged ? 1 : 0];
    if (b.type >= 3) row.push(this.guardianWards);
    return row;
  }

  /** Биты состояния для клиента: 1 лук в руке, 2 щит поднят, 4 есть лук, 8 есть щит, 16 автодобыча выключена, 32768 неуязвим после удара. */
  private stance(p: Player): number {
    return (p.weapon === 1 ? 1 : 0) | (p.guard ? 2 : 0) | (p.gear & GEAR_BOW ? 4 : 0) | (p.gear & GEAR_SHIELD ? 8 : 0) | (p.auto ? 0 : 16) | (p.sit ? 32 : 0) | (p.canUseWings && p.wings ? 64 : 0) | (p.flyUntil > 0 && !this.riding(p) ? 128 : 0) | (p.templeArmor ? 256 : 0) | this.torchStance(p) | (p.gear & GEAR_BELL ? 4096 : 0) | (p.bellOn ? 8192 : 0) | (p.parrot && !p.parrotOff ? 16384 : 0) | (this.time < p.invulnUntil ? 32768 : 0) | (p.gear & GEAR_ARMOR ? 65536 : 0);
  }
}
