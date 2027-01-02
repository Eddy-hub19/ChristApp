import { isleGoal } from "./kingdomIsleGoal";
import { HELPER_NEAR, HELPER_SITE, helperFrom, type HelperView } from "./kingdomHelper";
import { BIRD_FALL_MS, BIRD_LIFE_MS, EAGLE_CARRY, EAGLE_DIVE, eaglePos, type EagleView, FEATHER_LIFE_MS, FEATHER_PICK_MS, type BirdView, type FeatherView } from "./kingdomBirds";
import { STORM_REACH, STORM_SPOTS } from "./kingdomStorm";
import { type WeatherRow } from "./kingdomWeather";
import { MS } from "./campaign/block2";
import { BERTH, NavTrack, applyNavFlags, atBerth as navAtBerth, deckStep, emptyNavState, type NavNow, type NavState } from "./kingdomNav";
import { BELL_COOLDOWN, playBellAt } from "./kingdomBell";
import { CARPET, SWING, SWING_SIT, hasFun, type CarpetView, type SwingView } from "./kingdomFun";
import { BENCH, type BenchPlacement, type BenchView } from "./kingdomBench";
import type { Sfx } from "./kingdomSound";
import type { BeastSfx } from "./kingdomBeastSound";
import type { MountainSfx } from "./kingdomMountainSound";
import type { HenSfx } from "./kingdomHenSound";
import type { AncientSfx } from "./kingdomAncientSound";
import { EMOTE } from "./kingdomEmotes";
import { TRADE_GOODS, TRADE_N, TRADE_SELLABLE, tradeInStock } from "./kingdomTrade";
import { WinterClient } from "./winter/state";
import { FIR_TREES } from "./winter/scene";
import { FIR_TRUNK, inValley } from "./winter/config";
import { swingLift, type ToolKind, type WorkPose } from "./kingdomTools";
import { parsePirates, parseTrophy, pirateActions, trophyActions, PirateScene, type PirateAction, type TrophyAction, type TrophyView } from "./kingdomRaiders";
import { campActions, CampScene, parseCamp, type CampAction } from "./kingdomIsland";
import { DiveScene, parseRescue, parseSquid, WRECK_ZONE } from "./kingdomDive";
import type { SeaAction } from "./KingdomDiveBar";
import { OATH, OATH_POINTS, OATH_UNDER, oathActions, parseOath, parseOathFrame, type OathAction, type OathFrame, type OathState } from "./kingdomOath";
import { DEEP, DEEP_POINTS, deepActions, parseDeep, parseDeepFrame, type DeepAction, type DeepFrame, type DeepState } from "./kingdomDeep";
import { BOG_POINTS, bogActions, parseBog, parseBogFrame, type BogAction, type BogFrame, type BogState } from "./kingdomBog";
import { FARM_MS, FARM_PENDING_MS, nearOpenBed, pickBed, type FarmTool } from "./kingdomFarm";
import { cartNearForge, cartTakeLocked, cartUpgradeState, chestsNearOf, countCodes, upsertChest, type ChestView } from "./kingdomStashLogic";
import { SHIP_CODES,
  CLOCK,
  dayOf,
  darknessOf,
  hourOf,
  isMarketOpen,
  PLAYER_SPEED,
  BOAT,
  BOAT_DOCK,
  boatObstacles,
  moveBoat,
  nearestWalk,
  BOW,
  SHIELD,
  GEAR_BOW,
  GEAR_SHIELD,
  DOCK_SITE,
  BIGPIER_SITE,
  SHIPYARD_SITE,
  SHIPSTORE_SITE,
  YARD,
  YARD_RECIPES,
  SHIPWRIGHT_JOB,
  SHIP,
  SHIP_STAGES,
  type ShipCode,
  JOBS,
  shipwrightPos,
  CART,
  CART_MAX_LEVEL,
  CHEST,
  cartCapOf,
  cartPace,
  cartPositionClear,
  cartPusherPoint,
  moveCart,
  FRUIT_HEAL,
  NEEDS,
  nearestWater,
  RIVER,
  FISH,
  SOLID_RADIUS,
  reachOf,
  USE_ENTER,
  USE_EXIT,
  SITES,
  SITE_STORAGE,
  TERRITORIES,
  generateMap,
  moveWithin,
  hedgeWalk,
  nodeActive,
  nodeMax,
  scaled,
  HOLD_KEYS,
  HOLD_NEEDS,
  HOLD_REACH,
  FAREWELL_REACH,
  type HoldKey,
  siteCost,
  siteCostCodes,
  CHAPTERS,
  isFoodCode,
  STORE_BUILT,
  TOWNHALL_SITE,
  DIALOGS,
  maxLevelOf,
  siteMaxLevel,
  ADVANCED_CHAPTER,
  popCapOf,
  POP,
  walkRects,
  insideRects,
  moveFlying,
  INTERIORS,
  ISLE,
  STORY_RANGES,
  TEMPLE_ZONE,
  TEMPLE_WARD_FIRST,
  TEMPLE_CROWN_POINT,
  TEMPLE_BOSS_BIT,
  checkpointOf,
  explored,
  freshZones,
  interiorAt,
  sectionAt,
  type ZoneState,
  WINGS,
  RES_OK,
  RES_WOUNDED,
  RES_FOX,
  RES_WAIT,
  RES_BOAT,
  RES_HOME,
  FOX_ISLE,
  FORT,
  FORT_BIT,
  CAMP,
  RECIPES,
  FERRY,
  GARDEN,
  GARDEN_SITE,
  gardenBedsOf,
  bedPos,
  MUSH,
  HERB,
  MEDICINES,
  APOTHECARY,
  APOTHECARY_SITE,
  SMELTER,
  SMELTER_SITE,
  GOLD,
  goldSpots,
  HEN,
  HEN_RES,
  ANCIENT,
  ANCIENT_GEARS_MASK,
  ANCIENT_POINTS_MASK,
  ANCIENT_RUBBLE_MASK,
  ANCIENT_TABLETS_MASK,
  TEMPLE_ENTRANCE,
  discsSolved,
  DIALOG_HEN_LEGEND,
  DIALOG_HEN_MEET,
  mushroomSpots,
  herbSpots,
  bedStage,
  RES_TAKEN,
  RES_CURSED,
  LAIRS,
  GUARD_HP,
  RESIDENT_POS,
  residentPos,
  SECRET,
  guardPatrol,
  structMaxOf,
  wolfKindOf,
  type WolfKind,
  type GameMap,
  type GoalDef,
  type KingdomMode,
  type Rect,
  type ResCode,
  deckToWorld,
  worldToDeck,
  DINGHY,
  shipDeckRects,
  storeLinkedAt,
  PLAYER_BORDER,
} from "./kingdomMap";
import { parseWarren, warrenActions, type WarrenAction, type WarrenRow } from "./kingdomMaze";
import { CAFE_LAYOUT, parseCafe, type CafeState } from "./kingdomCafeScene";
import { cafeActions, parseKitchen, type CafeAction, type Kitchen } from "./kingdomCafeOps";
import { parseTrials, trialActions, type TrialAction, type TrialRow } from "./kingdomTrials";

const WARREN_ZONE = 5;
const SWAMP_ZONE = 6;
const OATH_ZONE = 7;
const DEEP_ZONE = 8;
const WARREN_PUZZLE_POINTS: readonly number[] = [0, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 23];

export { SOLID_RADIUS };

/** Серверний тік (10 Hz): шкала часу знімків. Клієнт малює чужих із невеликою затримкою за цією шкалою, а не «доганяє» останній знімок. */
const TICK_MS = 100;
/** Власна овечка: розбіжність, після якої прикріплюємо до сервера (наприклад, відкидання від укусу). */
const SNAP_DIST = 220;
/** Власна овечка: розбіжність, після якої плавно підтягуємо до сервера, навіть якщо ми ще рухаємось (сервер зупинився: стіна/будівля). */
const PULL_DIST = 40;
const MAX_EXTRAPOLATE_MS = 80;
/** Перезарядка меча (зеркало KINGDOM.player.swingMs). */
export const SWING_COOLDOWN_MS = 450;
/** После старта движения «сервер стоит» не считаем расхождением: команда ещё летит к серверу. */
const STILL_GRACE_MS = 700;
/** Постоянная времени лёгкого сглаживания чужих (сек): гасит остаточные скачки джиттера. */
const REMOTE_SMOOTH = 0.05;

/** Короткий буфер знімків однієї сутності на серверній шкалі часу: позиція в довільний момент - лінійна між сусідніми знімками. */
export class Track {
  private t: number[] = [];
  private x: number[] = [];
  private y: number[] = [];
  private mv: boolean[] = [];
  /** Результат останнього `at`. */
  rx = 0;
  ry = 0;
  rmoving = false;

  push(t: number, x: number, y: number, moving: boolean) {
    const n = this.t.length;
    if (n && t <= this.t[n - 1]) return;
    this.t.push(t);
    this.x.push(x);
    this.y.push(y);
    this.mv.push(moving);
    if (this.t.length > 8) {
      this.t.shift();
      this.x.shift();
      this.y.shift();
      this.mv.shift();
    }
  }

  at(rt: number) {
    const n = this.t.length;
    if (!n) return;
    if (rt <= this.t[0]) {
      this.rx = this.x[0];
      this.ry = this.y[0];
      this.rmoving = false;
      return;
    }
    const last = n - 1;
    if (rt >= this.t[last]) {
      this.rx = this.x[last];
      this.ry = this.y[last];
      this.rmoving = false;
      // знімок запізнюється, а сутність рухалась: трохи продовжуємо за швидкістю останнього відрізка (без надлишку при зупинці)
      if (n >= 2 && this.mv[last]) {
        const dt = this.t[last] - this.t[last - 1];
        const ext = Math.min(rt - this.t[last], MAX_EXTRAPOLATE_MS);
        if (dt > 0) {
          this.rx += ((this.x[last] - this.x[last - 1]) / dt) * ext;
          this.ry += ((this.y[last] - this.y[last - 1]) / dt) * ext;
          this.rmoving = true;
        }
      }
      return;
    }
    let i = last - 1;
    while (i > 0 && this.t[i] > rt) i--;
    const k = (rt - this.t[i]) / (this.t[i + 1] - this.t[i]);
    this.rx = this.x[i] + (this.x[i + 1] - this.x[i]) * k;
    this.ry = this.y[i] + (this.y[i + 1] - this.y[i]) * k;
    this.rmoving = Math.abs(this.x[i + 1] - this.x[i]) + Math.abs(this.y[i + 1] - this.y[i]) > 0.5;
  }
}

export type Row = (number | string)[];
type CartPose = [number, number, number, number];

interface CartView {
  x: number;
  y: number;
  ang: number;
  sang: number;
  pose: CartPose;
  track: Track;
  cargo: string;
  /** Уровень телеги 1-4 (старые сохранения - 1). */
  level: number;
  roll: number;
  moving: boolean;
  localDriver: boolean;
  /** Предсказанная скорость своей тележки, пикс/с. */
  v: number;
  /** Сглаженная фактическая скорость для рисунка (покачивание стихает при остановке). */
  pace: number;
}

/** Состояние экспедиции главы 10 (зеркало сервера ExView). */
export interface ExState {
  ms: number;
  m: number;
  /** Верфь бухты: [прогресс, готово x4, склад x4, рецепт, партий, ...]. */
  y?: number[];
  /** Корабль: [этапов, прогресс, начат, спуск, мс спуска, скорость %] и, пока он на воде, строка хода (10 чисел). */
  sh?: number[];
  /** Трюм по `HOLD_KEYS`. */
  h?: number[];
  /** Сдано материалов в текущую часть стройки [P,F,R,S]; нет, когда корабль достроен. */
  sd?: number[];
  /** [огненных стрел] на маршруте пиратов; [x, y, курс*1000] - трофейный корабль. */
  pf?: number[];
  tr?: number[];
  /** Снаряжение [костюм, гарпунов, клад на крюке] - после возвращения в бухту. */
  gr?: number[];
  /** Шлюпка [частей, спущена, P, F, R, S сдано]; нет - сюжет ещё не открыл. */
  dg?: number[];
  /** Пройденные буи (маска). */
  t?: number;
  /** Вечер прощания: слоты готовых игроков и число игроков в игре. */
  r?: number[];
  rn?: number;
  /** Сцена отплытия: сколько мс уже идёт. */
  fn?: number;
  /** Выбранное направление экспедиции (0..2). */
  d?: number;
  /** Закреплённый маршрут (0 кальмар, 1 пираты, 2 крушение) и этап маршрута 0 (1..7). */
  rt?: number;
  sq?: number;
  /** Маршрут пиратов: шаг (1 перехват, 2 погоня, 3 бой), исход (1 ушли, 2 потопили, 3 захватили, 4 сбежали из плена), в плену. */
  pq?: number;
  po?: number;
  cp?: number;
  /** «Горизонт» разбит: до покупки нового корабля. */
  sw?: number;
  /** Путь на юг после Варрена ещё не открыт. */
  sg?: number;
  /** Кролики зовут: старое сохранение прошло 50-ю подглаву до выпуска и ждёт согласия. */
  iv?: number;
  /** Финал изменил территорию: овечки остаются на ней, пока не решат идти дальше. */
  nx?: number;
  /** Туманные топи (глава 14). */
  bog?: unknown;
  /** Старая клятва (глава 15). */
  oath?: unknown;
  /** Молчание глубин (глава 16). */
  deep?: unknown;
  /** Головоломки Варрена (kingdomMaze.ts). */
  wp?: number[];
  /** Головоломки 54-58 (kingdomTrials.ts). */
  wq?: number[];
  /** Кафе: кто внутри и что в лапах; занятые станции. */
  cr?: number[];
  cs?: number[];
}

/** Разобранное состояние корабля на стапеле. `at` - локальное время получения. */
export interface ShipView {
  stage: number;
  p: number;
  building: boolean;
  /** Уже сдано в текущую часть, по `SHIP_CODES`. */
  sd: number[];
  /** 0 на стапеле, 1 спускается, 2 на воде. */
  launch: 0 | 1 | 2;
  launchT: number;
  /** Локальное время, от которого идёт спуск (null - нет события). */
  launchAt: number | null;
  rate: number;
  at: number;
  /** Ход (на воде): флаги, рулевой. */
  nav: NavState;
  /** Строка хода из `ex` (10 чисел) или null. */
  navRow: number[] | null;
}
/** Что можно сделать со шлюпкой с того места, где стоит игрок. */
export type DinghyAction = "lower" | "board" | "ladder" | "hoist";

/** Шлюпка: открыта сюжетом, построенные части, спущена ли, сданное в часть. */
export interface DinghyView {
  open: boolean;
  stage: number;
  out: boolean;
  sd: number[];
}

/** Стройка идёт (зеркало сервера): что-то уже сдано, а корабль не достроен. Тогда корабелы работают у стапеля. */
export function shipUnderway(sh: ShipView): boolean {
  return sh.stage < SHIP_STAGES.length && (sh.stage > 0 || sh.sd.some((n) => n > 0));
}

export function parseShip(y: readonly number[] | undefined, now: number): ShipView {
  const out: ShipView = { stage: 0, p: 0, building: false, sd: [0, 0, 0, 0], launch: 0, launchT: 0, launchAt: null, rate: 0, at: now, nav: emptyNavState(), navRow: null };
  if (!Array.isArray(y)) return out;
  out.stage = Math.max(0, Math.min(SHIP_STAGES.length, Number(y[0]) | 0));
  out.p = Math.max(0, Number(y[1]) || 0);
  out.building = Number(y[2]) === 1 && out.stage < SHIP_STAGES.length;
  const l = Number(y[3]);
  out.launch = l === 1 || l === 2 ? l : 0;
  out.launchT = Math.max(0, Number(y[4]) || 0);
  if (out.launch === 1) out.launchAt = now - out.launchT;
  out.rate = Math.max(0, Number(y[5]) || 0) / 100;
  if (out.launch === 2 && y.length >= 16) {
    out.navRow = y.slice(6, 16).map((n) => Number(n) || 0);
    applyNavFlags(out.nav, out.navRow[7], out.navRow[8]);
  }
  return out;
}

/** Управление кораблём для кнопок (см. `shipControls`). */
export interface ShipControls {
  nearHelm: boolean;
  helming: boolean;
  /** Имя рулевого, если штурвал занят не мной. */
  helmName: string;
  partner: boolean;
  moored: boolean;
  docking: boolean;
  anchor: boolean;
  sail: boolean;
  gw: boolean;
  gwDown: boolean;
  canDock: boolean;
  /** Этап автопилота (0 нет, 1 подход, 2 швартовы, 3 отход), малый ход (-1, 0, 1) и можно ли им воспользоваться (паруса убраны, якорь поднят). */
  phase: number;
  thrust: number;
  rowing: boolean;
  nearRamp: boolean;
  helmFor: boolean;
}

/** Кнопки сборов в дорогу (главы 37-39) для HUD. */
export interface VoyageControls {
  load: boolean;
  fix: boolean;
  ready: boolean;
  /** Я уже отметился готовым к вечеру прощания. */
  meReady: boolean;
  readyN: number;
  readyTotal: number;
}

/** Разобранное состояние верфи. `at` - локальное время получения `p`. */
export interface YardView {
  p: number;
  ready: number[];
  depot: number[];
  queue: { r: number; n: number }[];
  at: number;
}
export function parseYard(y: readonly number[] | undefined, now: number): YardView {
  const out: YardView = { p: 0, ready: [0, 0, 0, 0], depot: [0, 0, 0, 0], queue: [], at: now };
  if (!Array.isArray(y)) return out;
  out.p = Math.max(0, Number(y[0]) || 0);
  for (let i = 0; i < 4; i++) {
    out.ready[i] = Math.max(0, Number(y[1 + i]) | 0);
    out.depot[i] = Math.max(0, Number(y[5 + i]) | 0);
  }
  for (let i = 9; i + 1 < y.length; i += 2) {
    const r = Number(y[i]);
    const n = Number(y[i + 1]) | 0;
    if (Number.isInteger(r) && r >= 0 && r < YARD_RECIPES.length && n > 0) out.queue.push({ r, n });
  }
  return out;
}

export interface WelcomeMsg {
  /** Тестовое королевство (режим тестировщика). */
  test?: boolean;
  /** Учебная поляна «Главы 0»; `trainingFresh` - поляна только что создана. */
  training?: boolean;
  /** Повторное прохождение пройденной главы (номер главы): личная копия без наград. */
  replay?: number;
  trainingFresh?: boolean;
  v: number;
  seed: number;
  world: number;
  tickHz: number;
  you: number;
  chapter: number;
  /** Что сервер открыл в кампании; нет у старого сервера (тогда только блок 1). */
  campaign?: unknown;
  /** Глава 10: состояние экспедиции (вехи, найденные упоминания); есть, пока блок 2 доступен. */
  ex?: ExState;
  /** Игроки на палубе идущего корабля: [слот, v*10, u*10]. */
  dk?: number[][];
  cap: number;
  speed: number;
  /** Оружейная: луки, щиты, стрелы. */
  tq?: number;
  guardianFx?: (string | number)[][];
  armory?: [number, number, number];
  /** Что лежит на земле: [id, x, y, код]. */
  loot?: [number, number, number, string][];
  /** Строка помощника (см. `helperFrom`). */
  helper?: (string | number)[];
  /** VIP-крылья: статус, надеты ли, остаток полёта и перезарядки (мс). */
  wings?: { vip: boolean; on: boolean; fly: number; cd: number };
  code: string;
  mode?: KingdomMode;
  name?: string;
  /** Главы, за которые этот игрок уже получал рубины (повторно не платим). */
  claimed?: number[];
  players: { i: number; name: string; skin: number; online: boolean; body?: number; wear?: number }[];
  swings?: [number, number, number, number][];
  /** Зимний сезон: снимок состояния (см. winter/state.ts). */
  winter?: object;
  fun?: { acts: number[][]; swing: number[][]; carpet?: number[]; cd: number[]; own: number[]; premium?: boolean[] };
  nodes: [number, number][];
  /** Узлы, чьё место назначил сервер: [индекс, x, y]. */
  mv?: [number, number, number][];
  sites: { id: number; have: Partial<Record<string, number>>; built: boolean; level?: number; stock?: number }[];
  /** [w, s, f, i, kills, boss, a, p, b, deposit, trade, grown]: счётчики для целей глав. */
  stats?: number[];
  /** Жители: [id, kid 0|1, дом, состояние, hp, логово, мс до конца таймера, id носильщика]. */
  residents?: number[][];
  foxCleared?: number;
  /** Голосовой чат: ICE-серверы (STUN, опционально TURN). */
  voice?: { ice?: RTCIceServer[] };
  beasts?: number;
  fort?: number;
  bs?: number[] | null;
  weather?: WeatherRow;
  bellReadyAt?: number;
  benches?: [number, number, number, number][];
  camps?: (number | string)[][];
  beds?: number[][];
  gt?: number;
  mush?: number[];
  /** Лечебные травы: мс до отрастания по местам. */
  herb?: number[];
  /** Аптекарская лавка: [очередь [[рецепт, штук]], мс прогресса головы, готовые по рецептам]. */
  apoth?: [number[][], number, number[]];
  /** Глава 27: золотые месторождения [запас, мс до возврата единицы], шахта открыта (0/1), плавильня [очередь, мс прогресса, готовые слитки]. */
  gold?: number[][];
  mo?: number;
  smelt?: number[];
  /** Глава 28: [доставлено дерево, камень, еда, железо, маска ремонта, отбито волн, состояние обороны, соглашение, волков осталось, волн всего]. */
  hn?: number[];
  /** Глава 29: [таблички, завал, найдено шестерён, вставлено, диск 0..3, плиты, точки, флаги, стражи, стражей осталось]. */
  an?: number[];
  /** Глава 28: состояние лавки [период, оборот, куплено по товарам..., продано по принимаемым...]. Есть только после соглашения. */
  tr?: number[];
  /** Интерьерные зоны: [маска открытых участков, маска осмотренных точек] по зонам. */
  zn?: number[][];
  /** Точка, поднявшая идущие волны [зона, номер]: в целях пока не засчитана. */
  wp?: [number, number];
  /** Секретная ветка «Алмазные врата»: [найденные ключи, вставленные, флаги: 1 открыты, 2 осмотрены, 4 хранитель побеждён, 8 сундук вскрыт]. */
  sx?: number[];
  /** Пещерные противники шахты [id, вид, x, y, hp, угол°, режим]. */
  cm?: number[][];
  /** Сюжет главы 15: 0 не начат, 2 налёт лисиц идёт, 3 завершён. */
  story?: number;
  /** Сюжетные флаги королевства (биты DIALOGS) и диалоги, которые этот игрок ещё не закрыл (id по возрастанию). */
  sf?: number;
  dlg?: number[];
  /** 1.2, этап 3Б: удочка, найденные места (биты), был ли выход в плавание, лодка [x, y, угол°] или null. */
  rod?: boolean;
  chat?: [number, string][];
  clues?: number;
  boarded?: boolean;
  boat?: [number, number, number] | null;
  /** Все лодки: [id, x, y, угол°]. */
  boats?: [number, number, number, number][];
  cart?: { pose: CartPose; cargo: string; lv?: number };
  /** Переносные сундуки: [id, x, y, слот несущего или -1, груз]. */
  chests?: [number, number, number, number, string, number?][];
  /** Уровень обычных лодок. */
  boatLv?: number;
  /** Колокольчики по слотам: [сколько ещё активен сигнал, перезарядка], мс. */
  nb?: [number, number][];
  /** Серверный тик на момент welcome (шкала времени жителей и патруля). */
  tick?: number;
  /** Игровые часы на начало серверного времени комнаты (мс): часы = clock + srvNow. */
  clock?: number;
  /** Итоги за всё время: [убито волков, спасено, обменов, выросло малышей, волн осады]. */
  life?: Record<string, number>;
  /** Стражники: [id, x, y, hp, состояние, режим]. */
  guards?: number[][];
  /** Здоровье строений обороны: [site, hp, max]. */
  structs?: number[][];
  /** Осада: [идёт волна, всего, волков осталось, ночь]. */
  siege?: number[];
  popCap?: number;
  snap: Row[];
  /** [id, x, y, hp, код вида] */
  wolves: number[][];
  /** Общий склад: код -> количество (ненулевые). */
  store?: Record<string, number>;
  storeCap?: number;
  /** Уровни инструментов [меч, топор, кирка, рюкзак]. */
  tools?: number[];
}

export interface SnapshotMsg {
  t: number;
  p: Row[];
  w: number[][];
  g?: number[][];
  ct?: CartPose;
  /** Лодки, идущие сами: [id, x, y, угол°, 1 - возвращается]. */
  bt?: number[][];
  /** Лисы-враги [id, вид, x, y, hp, цель]. */
  fx?: number[][];
  /** Сюжетный зверь [id, тип, x, y, hp, макс. hp, фаза, угол°, в бою]. */
  bs?: number[];
  /** Пещерные противники шахты [id, вид, x, y, hp, угол°, режим] (весь список; пустой - все исчезли). */
  cm?: number[][];
  /** Костры: [id, x, y, горит, мс топлива, казан, рецепт|-1, мс варки, готовые блюда] (весь список). */
  ck?: (number | string)[][];
  /** Корабль на ходу: [x, y, курс*1000, скорость*10, ω*1000, якорь%, паруса%, флаги, рулевой+1, трап%]. */
  sn?: number[];
  /** Игроки на палубе идущего корабля: [слот, v*10, u*10]. */
  dk?: number[][];
  e?: (string | number)[][];
}

/** Сколько мс показываем индикатор без новых обновлений (сервер гасит через 3.5 с). */
export const TYPING_MS = 3000;

/** Высота овечки в когтях и в падении (единицы экрана до зума). Под орлом, который сам набирает высоту. */
export function airLift(p: Pick<PlayerView, "air">, now: number): number {
  const a = p.air;
  if (!a) return 0;
  if (!a.fall) return 8 + 40 * Math.min(1, Math.max(0, now - a.at) / 1500);
  const k = Math.min(1, Math.max(0, now - a.at) / a.ms);
  return a.from * (1 - k * k);
}

export interface PlayerView {
  /** Орёл поднял (`fall: false`) или уронил овечку; `from` - высота, с которой падает. */
  air?: { at: number; ms: number; fall: boolean; from: number };
  slot: number;
  name: string;
  skin: number;
  /** Телосложение (индекс BODY_SCALE). */
  body: number;
  /** Надетые аксессуары и купленные развлечения (маски FUN_IDS). */
  wear?: number;
  own?: number;
  premium?: boolean;
  /** Танец или игра: вид, мелодия, начало по часам клиента. */
  act?: { k: number; tune: number; start: number };
  /** Качели: размах и начало раскачки. */
  amp?: number;
  swingStart?: number;
  online: boolean;
  /** Позиція для малювання. */
  x: number;
  y: number;
  /** Своя овечка: останній стан сервера (для плавної поправки). */
  tx: number;
  ty: number;
  /** Сервер вважає, що овечка стоїть (знімок зі `moving=0`). */
  srvStill: boolean;
  /** Чужа: буфер знімків для інтерполяції. */
  track: Track;
  /** Кут (рад) і чи рухається. */
  ang: number;
  moving: boolean;
  carry: string;
  /** Лодка: 0 на суше, 1 пилот, 2 пассажир. */
  boat: number;
  cart: number;
  stunned: boolean;
  /** Только что получила урон: мигает, новые удары не проходят. */
  invuln: boolean;
  /** Фаза кроку для покачування. */
  phase: number;
  /** Змах мечем: коли і куди (світовий кут). */
  swingAt: number;
  swingAng: number;
  /** Меч в руке. */
  armed: boolean;
  /** Здоровье в половинках сердец (10 = 5 сердец), 0 - погибла и ждёт возрождения. */
  hp: number;
  /** Когда игрок сам переключил меч (локально, до ответа сервера). */
  armedAt: number;
  /** id лодки, в которой сидит овечка. */
  boatId: number;
  /** Оружие: 0 меч, 1 лук; щит поднят; есть ли лук/щит; стрелы в колчане; автодобыча включена. */
  weapon: number;
  guard: boolean;
  templeArmor: boolean;
  hasBow: boolean;
  hasShield: boolean;
  arrows: number;
  auto: boolean;
  /** Натяжение тетивы: когда начали (локально, мс) и когда выстрел. */
  drawAt: number;
  shotAt: number;
  /** Удар по щиту: до какого момента показываем отдачу. */
  blockAt: number;
  /** Костёр, у которого сидит овечка (id), 0 - не сидит. */
  hasTorch: boolean;
  hasBell?: boolean;
  /** Доспех из волчьей шерсти. */
  hasArmor?: boolean;
  parrot?: boolean;
  bellOn?: boolean;
  torch: boolean;
  torchVisible: boolean;
  sit: number;
  /** Крылья надеты / в полёте; когда взлёт и посадка начались (мс клиента) - для плавной анимации. */
  wings: boolean;
  flying: boolean;
  flyAt: number;
  landAt: number;
  /** Добыча: последний удар (мс клиента), начало серии, интервал между ударами, инструмент (1 топор, 2 кирка) и точка цели. Из события `h`, без отдельных пакетов. */
  workAt: number;
  workStart: number;
  workPeriod: number;
  workKind: number;
  workX: number;
  workY: number;
  /** На палубе идущего корабля: координаты в системе корабля (v поперёк, u от кормы); у чужих - буфер для интерполяции. */
  deck: boolean;
  lv: number;
  lu: number;
  /** Своя: последнее положение на палубе по серверу. */
  slv: number;
  slu: number;
  dtrack: Track;
}

/** Костёр: состояние сервера на момент `syncAt` (мс клиента); топливо и варку досчитывают `campFuel` и `campCookMs`. */
export interface CampView {
  id: number;
  x: number;
  y: number;
  lit: boolean;
  /** Топливо на момент syncAt (мс). */
  fuel: number;
  pot: boolean;
  /** Идущий рецепт или -1; прогресс варки на момент syncAt (мс). */
  recipe: number;
  cookMs: number;
  /** Готовые блюда (коды). */
  ready: string;
  syncAt: number;
  /** Когда огонь разожгли и когда последнее блюдо подоспело (локально, для эффектов). */
  litAt: number;
  doneAt: number;
}

/** Лодка королевства на клиенте: позиция, сглаженный курс, кто ведёт; идущая сама (домой) движется по знимкам. */
export interface BoatView {
  id: number;
  built: boolean;
  x: number;
  y: number;
  ang: number;
  sang: number;
  track: Track;
  /** Идёт к причалу сама. */
  back: boolean;
  /** Нос и гребля: фаза вёсел (0..2π), скорость движения. */
  oar: number;
  speed: number;
  px: number;
  py: number;
  wakeAt: number;
}

/** Стрела в полёте (рисуем по событию выстрела; конец - событием). */
export interface ArrowView {
  id: number;
  x: number;
  y: number;
  ang: number;
  born: number;
  /** После попадания: когда и чем закончилась (1 враг, 2 препятствие) - стрела торчит/гаснет. */
  endAt: number;
  endKind: number;
  ex: number;
  ey: number;
  slot: number;
}

export interface WolfView {
  id: number;
  boss: boolean;
  /** Вид (по коду с сервера) и id унесённого жителя (0 - никого). */
  kind: WolfKind | "boss";
  carry: number;
  maxHp: number;
  x: number;
  y: number;
  track: Track;
  hp: number;
  ang: number;
  /** Мигання при ударі (до якого моменту). */
  hurtUntil: number;
  /** Реакция на удар: направление толчка и когда он был (только отрисовка). */
  kx: number;
  ky: number;
  kickAt: number;
}

export interface SiteView {
  have: Partial<Record<ResCode, number>>;
  built: boolean;
  /** Уровень здания 1..3 (у недостроенного 1). */
  level: number;
  /** Накопленная продукция здания, ждёт, пока овечка заберёт. */
  stock: number;
  /** Коли побудовано під час гри (для анімації появи), 0 - було раніше. */
  builtAt: number;
}

/** Короткоживучі ефекти (частинки, плаваючі значки). Кількість обмежена. */
export interface Fx {
  kind: "chip" | "dust" | "pop" | "ring" | "star" | "fly" | "shot" | "dmg" | "hop" | "leaf" | "healnum" | "soil" | "seed" | "jet" | "drop" | "haul";
  x: number;
  y: number;
  /** Для fly: куди летить (світові координати). */
  x2?: number;
  y2?: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  code?: string;
  /** Для dmg: число над целью. */
  n?: number;
}

export interface ResidentView {
  id: number;
  kid: boolean;
  home: number;
  /** Состояние RES_*: 0 дома, 1 ранен, 2 унесён, 3 проклят. */
  st: number;
  hp: number;
  lair: number;
  /** Для st 2 в логове и st 1: локальное время окончания таймера (мс), иначе 0. */
  until: number;
  /** id волка, несущего жителя (0 - не несёт). */
  carrier: number;
  /** 1.2: сытость и вода 0..100, профессия (0 - нет). Обновляются сводкой `Ns`. */
  food: number;
  water: number;
  job: number;
  /** Место содержания у лисиц (1 рынок, 2 клетки, 3 крепость). */
  cell: number;
  /** Локальное время, до которого шерсть не отросла (0 - не острижена). */
  shornUntil: number;
  /** Лодка, в которой едет (RES_BOAT). */
  boatId: number;
}

/** Лиса-враг острова: сглаженная позиция и позиция сервера. */
export interface StormView {
  left: number;
  flood: number;
  /** Мс после удара о риф; -1 - ещё плывём. */
  crash: number;
  tasks: { id: number; kind: number; spot: number; pct: number }[];
}

/** Строка `Wx`: [осталось мс, вода %, удар, затем по четыре числа на задачу]; `-1` - шторма нет. */
export function decodeStorm(e: readonly (string | number)[]): StormView | null {
  if (e.length < 4) return null;
  const tasks: StormView["tasks"] = [];
  for (let i = 4; i + 3 < e.length; i += 4) tasks.push({ id: e[i] as number, kind: e[i + 1] as number, spot: e[i + 2] as number, pct: e[i + 3] as number });
  return { left: e[1] as number, flood: e[2] as number, crash: e[3] as number, tasks };
}

export interface IsleHud {
  storm: (Omit<StormView, "tasks"> & { tasks: (StormView["tasks"][number] & { near: boolean })[] }) | null;
  /** Нужная сейчас точка острова (null - не на острове) и её участок. */
  goal: number | "Ship" | null;
  section: number;
  /** Готовность начатой работы в этой точке, % (null - работа не начата). */
  work: number | null;
  /** Пройденная часть перехода по морю перед штормом, % (null - не в переходе). */
  sea: number | null;
  /** Идёт бой по волнам у точки goal: подсказка говорит о бое, а не о действии. */
  fight: boolean;
}

export interface IsleFox {
  id: number;
  kind: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  target: number;
  hitAt: number;
  hurtAt: number;
  ang: number;
}

/** Пещерный противник шахты: 0 крыса, 1 летучая мышь. `x/y` сглажены, `tx/ty` - позиция сервера. */
export interface CaveMobView {
  id: number;
  kind: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  ang: number;
  mode: number;
  hitAt: number;
  biteAt: number;
  swoopAt: number;
  walk: number;
  /** Наибольшее здоровье, которое мы видели (для полоски энергокристалла и медвежат). */
  maxHp?: number;
  /** Когда начался замах (mode 1) и когда моб впервые появился: для анимаций медвежат. */
  windAt?: number;
  bornAt?: number;
}

/** Сюжетный зверь: 0 медведь, 1 король лисиц. `x/y` сглажены, `tx/ty` - позиция сервера. `atk` - текущая атака (код как в событии `Ya`), `dyingAt` - когда побеждён. */
/** Анимации секретной ветки: времена в шкале кадра. */
export interface SecretFx {
  openAt: number;
  putAt: Record<number, number>;
  hit: Record<number, { at: number; left: number; max: number }>;
  key: { slot: number; bit: number; at: number; x: number; y: number } | null;
  lootAt: number;
  winAt: number;
}

export interface BeastView {
  id: number;
  /** 0 лесной медведь, 1 король лисиц, 2 пещерный медведь. */
  type: 0 | 1 | 2 | 3 | 4;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  maxHp: number;
  phase: number;
  ang: number;
  engaged: boolean;
  wards?: number;
  atk: { code: number; from: number; until: number } | null;
  hitAt: number;
  phaseAt: number;
  bornAt: number;
  dyingAt: number;
  /** Накопленная «ходьба» для анимации шагов. */
  walk: number;
}
/** Снаряд лис в полёте: клиент считает позицию линейно от `born`. kind 0 клинок короля, 1 стрела лучника. */
export interface FoeShotView {
  id: number;
  x: number;
  y: number;
  ang: number;
  speed: number;
  born: number;
  life: number;
  kind: number;
}
/** Предупреждение сектором (удар лапой/мечом): вершина, угол, дальность, раствор. */
export interface ConeView {
  x: number;
  y: number;
  ang: number;
  range: number;
  arc: number;
  from: number;
  until: number;
}

/** Грядка: культура, вспахано, накопленный рост и «мокрое до» (мс комнаты) на момент u. */
export interface BedView {
  c: number;
  soil: number;
  g: number;
  u: number;
  w: number;
}

/** Стражник казармы: `x/y` - сглаженная позиция, `tx/ty` - позиция сервера (в бою); в патруле позицию считает патруль-функция. */
export interface GuardView {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  st: number;
  mode: number;
}

/** Состояние пленника для оповещений и указателя. */
export interface CaptiveInfo {
  id: number;
  state: "carried" | "lair" | "cursed";
  lair: number;
  /** Сколько мс осталось до превращения (только state lair). */
  left: number;
  x: number;
  y: number;
}

export const MAX_HP = 10;

export type Note = { kind: "bell"; name: string } | { kind: "died"; slot: number } | { kind: "respawn"; slot: number } | { kind: "built"; site: number } | { kind: "upgraded"; site: number; level: number } | { kind: "territory"; id: number } | { kind: "river" } | { kind: "bossDown" } | { kind: "chapter"; chapter: number } | { kind: "bite"; slot: number } | { kind: "wolfDown" } | { kind: "full" } | { kind: "newResident"; kid: boolean } | { kind: "grownUp" }
  | { kind: "grabbed"; id: number; lair: number }
  | { kind: "grabStopped" }
  | { kind: "delivered"; id: number; lair: number }
  | { kind: "freed"; id: number; how: number }
  | { kind: "cursedRes"; id: number }
  | { kind: "wounded"; id: number }
  | { kind: "guardHired" }
  | { kind: "structDown"; site: number }
  | { kind: "siege"; wave: number; total: number; night: boolean; done: boolean }
  | { kind: "alphaDown" }
  | { kind: "clue"; id: number }
  | { kind: "rod" }
  | { kind: "eagle" }
  | { kind: "eagleGrab"; id: number }
  | { kind: "boatBuilt" }
  | { kind: "boatReturn" }
  | { kind: "boarded"; role: number }
  | { kind: "left"; role: number }
  | { kind: "fishBite" }
  | { kind: "fishLost" }
  | { kind: "fishCaught"; code: string }
  | { kind: "zoneCleared"; zone: number }
  | { kind: "freedCells"; n: number }
  | { kind: "loadedBoat"; n: number }
  | { kind: "unloadedBoat"; n: number }
  | { kind: "homeAgain"; n: number }
  | { kind: "sheared" }
  | { kind: "trap" }
  | { kind: "trapReset" }
  | { kind: "foxTake"; id: number }
  | { kind: "foxEnd" }
  | { kind: "phase"; phase: number }
  | { kind: "beastWake"; type: number }
  | { kind: "beastDown"; type: number }
  | { kind: "beastReset"; type: number }
  | { kind: "beastPhase"; type: number; phase: number }
  | { kind: "gateOpen" }
  | { kind: "courtReached" }
  | { kind: "surrender" }
  | { kind: "campBuilt" }
  | { kind: "campOut"; id: number }
  | { kind: "dishReady"; code: string }
  | { kind: "dishTaken"; n: number }
  | { kind: "campCook"; recipe: number }
  | { kind: "dialog"; id: number }
  | { kind: "restartAsk"; scope: "c" | "b"; slot: number }
  | { kind: "restartNo"; slot: number }
  | { kind: "zoneEnter"; zone: number }
  | { kind: "zoneExit"; zone: number }
  | { kind: "sectionOpen"; zone: number; section: number }
  | { kind: "pointSeen"; zone: number; point: number }
  | { kind: "mineOpened" }
  | { kind: "raceEnd"; first: boolean }
  | { kind: "bog"; name: string }
  | { kind: "oath"; name: string }
  | { kind: "deep"; name: string }
  | { kind: "storyWave"; zone: number; round: number }
  | { kind: "keyFound"; bit: number; mine: boolean }
  | { kind: "gateLook" }
  | { kind: "gatePut"; bit: number }
  | { kind: "gateOpened" }
  | { kind: "secretWon" }
  | { kind: "secretLoot" }
  | { kind: "secretBlocked" }
  | { kind: "henGave"; slot: number; res: number; n: number }
  | { kind: "henFixStart"; id: number }
  | { kind: "henFixed"; id: number }
  | { kind: "henFixFailed"; id: number }
  | { kind: "henDefense"; state: number; wave: number; total: number }
  | { kind: "henPact" }
  | { kind: "tradeDeal"; slot: number; dir: number; id: number; qty: number }
  /** Древний остров: `code` - ключ текста (toast.ancient_<code>), `a` - номер точки/таблички/числа. */
  | { kind: "ancient"; code: string; a: number };

const RES_OF_KIND = { tree: "w", rock: "s", bush: "f", ore: "i", apple: "a", pear: "p", berry: "b" } as const;
const CODE_OF: Record<string, ResCode> = { wood: "w", stone: "s", food: "f", iron: "i" };
const MAX_FX = 140;
function popCount(n: number): number {
  let c = 0;
  for (let v = n; v > 0; v >>= 1) c += v & 1;
  return c;
}
/** Сколько мс расходятся ворота храма. */
export const GATE_MS = 4200;

/** Уровень телеги из сети: 1..4, всё прочее (старые сохранения) - 1. */
function clampCartLevel(v: unknown): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(CART_MAX_LEVEL, Math.max(1, n)) : 1;
}

function normalizeHave(h: Partial<Record<string, number>>): Partial<Record<ResCode, number>> {
  const out: Partial<Record<ResCode, number>> = {};
  for (const [k, v] of Object.entries(h)) {
    const c = CODE_OF[k] ?? (k as ResCode);
    if (typeof v === "number") out[c] = v;
  }
  return out;
}

/** Клієнтський стан світу: карта за seed + зміни від сервера, інтерполяція чужих, передбачення власної овечки. Без DOM - тестується. */
export class KingdomWorld {
  /** Режим тестировщика: счётчик кадров и прямоугольники ходьбы для подсветки (null - не показывать). */
  debug?: { frames: number; walk: { x0: number; y0: number; x1: number; y1: number }[] | null };
  readonly map: GameMap;
  res: number[];
  sites: SiteView[];
  players: PlayerView[] = [];
  wolves = new Map<number, WolfView>();
  fx: Fx[] = [];
  /** Идущие захваты: id жителя -> волк и когда горит «!» (мс клиента). */
  windups = new Map<number, { wolf: number; until: number }>();
  /** Сюжет главы 15 (0/2/3) и лисицы на экране: id жителя, когда унесён (локальное время). */
  story = 0;
  /** Сюжетные флаги королевства (биты DIALOGS): сервер выставляет по событиям; по ним рисуем сюжетных персонажей. */
  lore = 0;
  /** Диалоги из welcome, которые игрок ещё не закрыл: KingdomGame ставит их в очередь модалок. */
  pendingDialogs: number[] = [];
  /** 1.2, этап 3Б: удочка, места, плавание, лодка (позиция стоящей лодки; при пилоте рисуется под ним). */
  rod = false;
  clues = 0;
  boarded = false;
  /** Все лодки; `boat` - «рабочая»: своя, если сидишь, иначе ближайшая к овечке (на неё смотрят кнопки и подсказки). */
  boats: BoatView[] = [];
  boat: BoatView = this.noBoat();
  arrows = new Map<number, ArrowView>();
  birds = new Map<number, BirdView>();
  eagle: EagleView | null = null;
  feathers = new Map<number, FeatherView>();
  loot = new Map<number, { x: number; y: number; code: string }>();
  /** Автодобыча: сервер подтверждает через строку игрока; локальное значение главнее секунду после переключения. */
  autoAt = -1e9;
  cart?: CartView;
  /** Переносные сундуки королевства и id сундука, чью панель открыл игрок (0 - нет). */
  chests: ChestView[] = [];
  openChest = 0;
  /** Рыбалка по слотам: 1 ждёт, 2 поклёвка; улов показываем недолго. */
  fishing = new Map<number, { st: number; since: number }>();
  catches: { slot: number; code: string; born: number }[] = [];
  /** След лодок: точки на воде (только картинка). */
  wake: { x: number; y: number; born: number }[] = [];
  foxes: { rid: number; home: number; born: number }[] = [];
  /** Рывок альфы: линия-предупреждение. */
  dashes: { x: number; y: number; tx: number; ty: number; from: number; until: number }[] = [];
  /** Блок щитом: волк -> до какого момента рисуем искру. */
  blocks = new Map<number, number>();
  /** Предупреждения об ударе босса по площади (круг на земле). */
  slams: { x: number; y: number; r: number; from: number; until: number }[] = [];
  /** Общий склад (код -> количество), вместимость склада и уровни инструментов [меч, топор, кирка, рюкзак]. */
  store: Record<string, number> = {};
  storeCap = 0;
  tools: number[] = [0, 0, 0, 0];
  /** Когда игрок последний раз отдыхал в доме (для таймера кнопки; сервер всё равно проверяет сам). */
  restAt = -1e9;
  /** Вузол -> до якого моменту тремтить (удар). */
  shake = new Map<number, number>();
  /** Узел -> когда вырос на новом месте (плавное появление). */
  sprouted = new Map<number, number>();
  you: number;
  chapter: number;
  cap: number;
  code: string;
  mode: KingdomMode;
  name: string;
  claimed: Set<number>;
  speed: number;
  /** Намір руху (світовий кут, сила): його шлемо серверу і за ним передбачаємо. */
  inputAng = 0;
  /** Локальный курс своей лодки (пилот): плавно поворачивается за вводом, как на сервере. */
  boatAng = Math.PI / 2;
  inputPw = 0;
  /** Лічильник кадрів для чергування. */
  lastNow = 0;
  onNote?: (n: Note) => void;
  /** Звуковые события (только своя овечка и общие события королевства). */
  onSfx?: (s: Sfx) => void;
  /** Звуки сезона: бросок, ступень стройки, зажжение ели, финиш. */
  onWinter?: (s: "throw" | "stage" | "lit" | "finish" | "build") => void;
  /** Заговорил попугай напарника. */
  onParrot?: (slot: number, data: (string | number)[]) => void;
  /** Зверь начал атаку (тип зверя, код атаки, позиция): звук и анимация. */
  onBeastAttack?: (type: number, code: number, x: number, y: number, windupMs?: number) => void;
  /** Снаряд лис закончил полёт: x, y, 2 - попал в игрока. */
  onFoeShotEnd?: (x: number, y: number, hit: number) => void;
  /** Звук сюжетных врагов/крепости в точке мира (громкость и панорама по расстоянию считает слушатель). */
  /** Звук костра в точке мира (поджёг, потух, дрова, блюдо готово). */
  onCampSfx?: (name: "campLight" | "campOut" | "campWood" | "campDone", x: number, y: number) => void;
  onBeastSfx?: (name: BeastSfx, x: number, y: number) => void;
  private delayed: { at: number; name: BeastSfx; x: number; y: number }[] = [];
  private beastStep = 0;
  /** Итоги за всё время (экран победы). */
  life = { kills: 0, resc: 0, trades: 0, grown: 0, waves: 0 };
  /** Счётчики для целей глав: добыто дерева/камня/еды/железа, убито волков, вожак (0/1). */
  stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0, kk: 0, resc: 0, cfree: 0, wave: 0, alpha: 0, fish: 0, freed: 0, loaded: 0, homed: 0, arr: 0, plant: 0, watered: 0, harvest: 0, wool: 0, protected: 0, crops: 0, upg: 0, hv: 0, gold: 0, ingot: 0 };
  /** 3В: лисы-враги острова, освобождённые зоны (биты), грядки, инструменты огорода (биты), грибы (локальное время отрастания), её же места. */
  isleFoxes = new Map<number, IsleFox>();
  /** Глава 11: начатые работы на острове (точка -> %) и шторм на палубе. */
  isleWork = new Map<number, number>();
  storm: StormView | null = null;
  private passage: { pct: number; at: number } | null = null;

  /** Переход перед штормом: сервер шлёт его раз в полсекунды, молчание - переход закончился. */
  seaProgress(): number | null {
    return this.passage && !this.storm && performance.now() - this.passage.at < 2000 ? this.passage.pct : null;
  }
  /** Состояние интерьерных зон (маски открытых участков и осмотренных точек), пещерные противники шахты, момент последнего перехода (для затемнения экрана). */
  /** Волны у точки зоны: пока идёт бой, её цель не засчитана. */
  private fight: [number, number] | null = null;
  zones: ZoneState[] = freshZones();
  caveMobs = new Map<number, CaveMobView>();
  zoneFadeAt = -1e9;
  /** Каменная пыль/вспышка при открытии участка: [зона, участок] -> момент. */
  sectionAt = new Map<string, number>();
  foxCleared = 0;
  /** Главы 23-25: побеждённые звери (биты 1 медведь, 2 король), этапы крепости (FORT_BIT), текущий зверь, снаряды лис, секторные предупреждения. */
  beasts = 0;
  fort = 0;
  beast: BeastView | null = null;
  /** Костры королевства и предпросмотр места постройки (перед своей овечкой). */
  weather: WeatherRow = [0, 0, 0, 0];
  lightningAt = -Infinity;
  thunderVariant = 0;
  bellAt = -Infinity;
  bellReadyAt = 0;
  benches: BenchView[] = [];
  swings: SwingView[] = [];
  readonly winter = new WinterClient();
  swingPlacement: { id: number; rotation: number } | null = null;
  carpet: CarpetView | null = null;
  /** Когда мой ковёр восстановится (часы клиента). */
  carpetReadyAt = 0;
  benchPlacement: BenchPlacement | null = null;
  camps: CampView[] = [];
  campGhost: { x: number; y: number; ok: boolean } | null = null;
  foeShots = new Map<number, FoeShotView>();
  cones: ConeView[] = [];
  /** Когда игрок в последний раз погиб от зверя и т.п. - не нужно; ворота открыты? */
  get gateOpen(): boolean {
    return (this.fort & 2) !== 0;
  }
  beds: BedView[] = Array.from({ length: GARDEN.beds }, () => ({ c: 0, soil: 0, g: 0, u: 0, w: 0 }));
  private bedsBase = false;
  /**
   * Работа на грядках: выбранный инструмент, культура, удержание кнопки действия и причина, почему сейчас нечего делать.
   * Всё считается локально по снимку мира; в сеть уходит только само действие (событие `u`), не чаще FARM_MS.
   */
  farm: { tool: 0 | FarmTool; crop: number; hold: boolean; nextAt: number; blocked: "" | "noTool" | "noSeed" | "noWater" | "full" } = { tool: 0, crop: 1, hold: false, nextAt: 0, blocked: "" };
  private farmPend = new Map<number, number>();
  gtools = 0;
  mushAt: number[] = Array.from({ length: MUSH.count }, () => 0);
  mushSpots: { x: number; y: number }[] = [];
  /** Лечебные травы: места (по seed), время отрастания (локальные мс) и проверка «выросла». */
  herbSpots: { x: number; y: number }[] = [];
  herbAt: number[] = Array.from({ length: HERB.count }, () => 0);
  herbReady(j: number, now: number): boolean {
    return this.herbAt[j] <= now;
  }
  /** Аптекарская лавка: очередь [рецепт, штук], мс прогресса головы очереди на момент `at`, готовое по рецептам. */
  apoth: { q: [number, number][]; p: number; d: number[]; at: number } = { q: [], p: 0, d: MEDICINES.map(() => 0), at: 0 };
  /** Прогресс головы очереди: рецепт и мс (экстраполяция от последней сводки), null - лавка не работает. */
  apothProgress(now: number): { recipe: number; ms: number } | null {
    const head = this.apoth.q[0];
    if (!head || !this.sites[APOTHECARY_SITE]?.built) return null;
    const total = MEDICINES[head[0]].ms;
    if (this.apoth.d[head[0]] >= APOTHECARY.readyMax) return { recipe: head[0], ms: Math.min(total, this.apoth.p) };
    return { recipe: head[0], ms: Math.max(0, Math.min(total, this.apoth.p + (now - this.apoth.at))) };
  }
  /** Глава 27: золотые месторождения (запас и локальное время возврата следующей единицы, 0 - запас полон), шахта открыта, плавильня. */
  goldRes: number[] = goldSpots().map((s) => s.cap);
  goldAt: number[] = goldSpots().map(() => 0);
  mineOpen = false;
  smelt: { q: number; p: number; d: number; at: number } = { q: 0, p: 0, d: 0, at: 0 };
  /** Прогресс текущей плавки, мс (экстраполяция от последней сводки); null - плавильня не работает. */
  smeltProgress(now: number): number | null {
    if (this.smelt.q <= 0 || !this.sites[SMELTER_SITE]?.built) return null;
    if (this.smelt.d >= SMELTER.readyMax) return Math.min(SMELTER.ms, this.smelt.p);
    return Math.max(0, Math.min(SMELTER.ms, this.smelt.p + (now - this.smelt.at)));
  }
  /** Плавильня плавит сейчас (идёт огонь): есть очередь и место для слитков. */
  smelting(): boolean {
    return this.smelt.q > 0 && this.smelt.d < SMELTER.readyMax && !!this.sites[SMELTER_SITE]?.built;
  }
  /** Глава 28, королевство курочек: доставлено [w, s, f, i], маска ремонта, отбито волн, состояние обороны (0 нет, 1 готовимся, 2 волна, 3 завершена), соглашение, волков осталось, волн всего. */
  hen = { d: [0, 0, 0, 0], fix: 0, waves: 0, def: 0, pact: 0, left: 0, total: HEN.defense.waves.length };
  /** Идущие работы по ремонту: постройка -> когда началась (локальные мс). */
  henJobs = new Map<number, number>();
  /** Когда постройка отремонтирована (локальные мс): облачко пыли и вспышка. Только вид. */
  henFixedAt = new Map<number, number>();
  /** Когда последний раз что-то передали королю (локальные мс): король радуется. */
  henGaveAt = -1e9;
  onHenSfx?: (name: HenSfx, x: number, y: number) => void;
  /**
   * Глава 29, древний остров: таблички (маска), валуны, найденные и вставленные шестерни, диски, плиты, точки, флаги (1 расшифровано, 2 ворота открыты),
   * стражи пробуждены, стражей осталось.
   */
  anc = { t: 0, r: 0, g: 0, gp: 0, d: [0, 0, 0, 0], p: 0, x: 0, f: 0, guards: 0, left: 0 };
  /** Идущая расчистка: валун -> кто и когда начал (локальные мс), когда последний раз стучала кирка. */
  ancJobs = new Map<number, { slot: number; at: number; hit: number }>();
  /** Моменты событий для анимаций (локальные мс): валуны, диски, плиты (верно/неверно), таблички, шестерни, механизм. Только вид. */
  ancAt = { gate: null as number | null, wrong: -1e9, plates: new Map<number, number>(), discs: new Map<number, number>(), tablets: new Map<number, number>(), rubble: new Map<number, number>(), mech: -1e9, solved: -1e9, gears: new Map<number, number>() };
  onAncientSfx?: (name: AncientSfx, x: number, y: number) => void;
  private setAnc(a: number[], live: boolean) {
    const n = (i: number) => Math.max(0, Number(a[i]) | 0);
    const was = this.anc.f;
    this.anc = {
      t: n(0) & ANCIENT_TABLETS_MASK,
      r: n(1) & ANCIENT_RUBBLE_MASK,
      g: n(2) & ANCIENT_GEARS_MASK,
      gp: n(3) & ANCIENT_GEARS_MASK,
      d: ANCIENT.discs.start.map((v, i) => (Number.isInteger(a[4 + i]) && a[4 + i] >= 0 && a[4 + i] < ANCIENT.discs.symbols ? a[4 + i] : v)),
      p: Math.min(ANCIENT.plates.order.length, n(8)),
      x: n(9) & ANCIENT_POINTS_MASK,
      f: n(10) & 3,
      guards: n(11) ? 1 : 0,
      left: n(12),
    };
    // ворота уже были открыты к моменту загрузки (или событие пропущено): без анимации, сразу открыты
    if (this.anc.f & 2 && this.ancAt.gate === null && (!live || !(was & 2))) this.ancAt.gate = -1e9;
    if (!(this.anc.f & 2)) this.ancAt.gate = null;
  }
  /** Ворота храма открыты (флаг templeOpen сервера). */
  get templeOpen(): boolean {
    return (this.anc.f & 2) !== 0;
  }
  /** Открытие ворот: 0 закрыты .. 1 открыты полностью (плавная анимация по событию, при загрузке уже открытых - сразу 1). */
  gateProgress(now: number): number {
    if (!this.templeOpen || this.ancAt.gate === null) return 0;
    return Math.max(0, Math.min(1, (now - this.ancAt.gate) / GATE_MS));
  }
  discSolved(): boolean {
    return discsSolved(this.anc.d);
  }
  platesSolved(): boolean {
    return this.anc.p >= ANCIENT.plates.order.length;
  }
  machineSolved(): boolean {
    return this.anc.gp === ANCIENT_GEARS_MASK;
  }
  /** Сколько загадок решено (механизм, диски, плиты). */
  riddlesSolved(): number {
    return (this.machineSolved() ? 1 : 0) + (this.discSolved() ? 1 : 0) + (this.platesSolved() ? 1 : 0);
  }
  private onAncientIsland(x: number, y: number): boolean {
    const r = TERRITORIES[ANCIENT.territory].rect;
    return this.chapter >= ANCIENT.chapter && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && interiorAt(x, y) < 0;
  }
  /**
   * Действия древнего острова, доступные своей овечке сейчас (зеркало проверок сервера: дальность, лодка/тележка/крылья): расчистить завал, взять шестерню,
   * вставить шестерни, повернуть диск, расшифровать, открыть ворота, прочитать надпись. Не больше трёх, по приоритету.
   */
  ancientActions(): { op: string; arg: number }[] {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat || p.cart || p.flying || !this.onAncientIsland(p.x, p.y)) return [];
    const R = ANCIENT.reach;
    const A = this.anc;
    const out: { op: string; arg: number }[] = [];
    const nearest = <T extends { x: number; y: number; r?: number }>(list: readonly T[], r: (o: T) => number, skip: (o: T) => boolean): number => {
      let best = -1;
      let bd = Infinity;
      list.forEach((o, i) => {
        if (skip(o)) return;
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (d <= r(o) + R && d < bd) [best, bd] = [i, d];
      });
      return best;
    };
    const rb = nearest(ANCIENT.rubble, (o) => o.r, (o) => !!(A.r & (1 << o.id)) || this.ancJobs.has(o.id));
    if (rb >= 0) out.push({ op: "clear", arg: rb });
    const gr = nearest(ANCIENT.gears, (o) => o.r, (o) => !!(A.g & (1 << o.id)));
    if (gr >= 0) out.push({ op: "gear", arg: gr });
    if (!this.machineSolved() && (A.g & ~A.gp) && Math.hypot(p.x - ANCIENT.machine.x, p.y - ANCIENT.machine.y) <= ANCIENT.machine.r + R) out.push({ op: "place", arg: 0 });
    if (!this.discSolved()) {
      const dk = nearest(ANCIENT.discs.at, () => ANCIENT.discs.r, () => false);
      if (dk >= 0) out.push({ op: "turn", arg: dk });
    }
    if (!(A.f & 1) && Math.hypot(p.x - ANCIENT.altar.x, p.y - ANCIENT.altar.y) <= ANCIENT.altar.r + R) out.push({ op: "decipher", arg: 0 });
    if (!(A.f & 2) && Math.hypot(p.x - TEMPLE_ENTRANCE.x, p.y - TEMPLE_ENTRANCE.y) <= TEMPLE_ENTRANCE.r + R) out.push({ op: "open", arg: 0 });
    // надпись: непрочитанная важнее, но прочитанную тоже можно перечитать (подсказка)
    const unread = nearest(ANCIENT.points, (o) => o.r, (o) => !!(A.x & (1 << o.id)));
    const any = unread >= 0 ? unread : nearest(ANCIENT.points, (o) => o.r, () => false);
    if (any >= 0) out.push({ op: "read", arg: any });
    return out.slice(0, 3);
  }
  /** Глава 28, лавка курочек (за слитки): период ассортимента, оборот в слитках, куплено партий по товарам, продано партий по принимаемым товарам. */
  shop = { p: 0, v: 0, b: TRADE_GOODS.map(() => 0), s: TRADE_GOODS.map(() => 0) };
  private setShop(a: number[]) {
    const n = (i: number) => Math.max(0, Math.floor(Number(a[i])) || 0);
    this.shop = {
      p: n(0),
      v: n(1),
      b: TRADE_GOODS.map((g, i) => Math.min(g.stock, n(2 + i))),
      s: TRADE_GOODS.map((g, i) => {
        const k = TRADE_SELLABLE.indexOf(i);
        return k < 0 ? 0 : Math.min(g.intake, n(2 + TRADE_N + k));
      }),
    };
  }
  /** Сколько партий товара ещё можно купить сейчас (0 - нет в наличии или распродано). */
  tradeStockLeft(id: number): number {
    const g = TRADE_GOODS[id];
    if (!g || !tradeInStock(this.seed, this.shop.p, id)) return 0;
    return Math.max(0, g.stock - this.shop.b[id]);
  }
  /** Сколько партий товара лавка ещё готова принять от нас. */
  tradeIntakeLeft(id: number): number {
    const g = TRADE_GOODS[id];
    return g && g.sell > 0 ? Math.max(0, g.intake - this.shop.s[id]) : 0;
  }
  /** Торговля открыта: глава 28 и торговое соглашение. */
  get tradeOpen(): boolean {
    return this.chapter >= HEN.chapter && !!this.hen.pact;
  }
  private setHen(a: number[]) {
    const n = (i: number) => Math.max(0, Number(a[i]) | 0);
    this.hen = { d: [n(0), n(1), n(2), n(3)], fix: n(4), waves: n(5), def: n(6), pact: n(7) ? 1 : 0, left: n(8), total: n(9) || HEN.defense.waves.length };
  }
  /** Сколько нужно доставить ресурса в этом режиме (как на сервере). */
  henNeed(res: (typeof HEN_RES)[number]): number {
    return scaled(HEN.need[res], this.solo);
  }
  henFixedCount(): number {
    let n = 0;
    for (let i = 0; i < HEN.repairs.length; i++) if ((this.hen.fix >> i) & 1) n++;
    return n;
  }
  henDelivered(): boolean {
    return HEN_RES.every((r, i) => this.hen.d[i] >= this.henNeed(r));
  }
  /** Можно запускать оборону: всё доставлено и починено, она ещё не идёт и не пройдена. */
  henCanStart(): boolean {
    return this.hen.def === 0 && this.henDelivered() && this.henFixedCount() >= HEN.repairs.length;
  }
  /** Своя овечка стоит у короля (на острове, на земле): можно говорить, передавать запасы, начинать оборону. */
  nearKing(): boolean {
    const p = this.me;
    return !!p && this.chapter >= HEN.chapter && p.hp > 0 && !p.boat && !p.cart && !p.flying && interiorAt(p.x, p.y) < 0 && Math.hypot(p.x - HEN.king.x, p.y - HEN.king.y) <= HEN.king.r + HEN.reach;
  }
  /** Ближайшая ещё сломанная постройка в досягаемости ремонта (-1 - нет). */
  nearFix(): number {
    const p = this.me;
    if (!p || this.chapter < HEN.chapter || p.hp <= 0 || p.boat || p.cart || p.flying) return -1;
    let best = -1;
    let bd = Infinity;
    for (const o of HEN.repairs) {
      if ((this.hen.fix >> o.id) & 1) continue;
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d <= o.r + HEN.reach && d < bd) [best, bd] = [o.id, d];
    }
    return best;
  }
  /** Курочки паникуют: идёт волна обороны или волки на острове. */
  henPanic(): boolean {
    if (this.hen.def === 2) return true;
    for (const w of this.wolves.values()) if (w.x >= TERRITORIES[HEN.territory].rect.x0 && w.x <= TERRITORIES[HEN.territory].rect.x1 && w.y >= TERRITORIES[HEN.territory].rect.y0 && w.y <= TERRITORIES[HEN.territory].rect.y1) return true;
    return false;
  }
  /** Король рассказал легенду (глава пройдена по сюжету). */
  get henLegendTold(): boolean {
    return (this.lore & (1 << DIALOG_HEN_LEGEND)) !== 0;
  }
  /** Расчистка: пока идёт работа, кирка стучит и летят осколки. */
  private updateAncient(now: number) {
    if (this.ancJobs.size === 0) return;
    for (const [id, j] of [...this.ancJobs]) {
      if (now - j.at > ANCIENT.clearMs + 1500) {
        this.ancJobs.delete(id);
        continue;
      }
      if (now - j.hit < 520) continue;
      j.hit = now;
      const o = ANCIENT.rubble[id];
      const p = this.players[j.slot];
      if (p) this.startWork(p, 2, o.x, o.y, now);
      for (let k = 0; k < 3; k++) this.pushFx({ kind: "chip", x: o.x, y: o.y, vx: (Math.random() - 0.5) * 100, vy: (Math.random() - 0.5) * 100, born: now, life: 480, code: "s", n: k });
      this.onAncientSfx?.("chisel", o.x, o.y);
    }
  }

  /** Событие древнего острова (`Aa`): вид, звук, уведомление. `slot` - кто сделал (для личных уведомлений только своему). */
  private onAncientEvent(kind: number, a: number, b: number, now: number) {
    const mine = (slot: number) => !!this.me && this.players[slot] === this.me;
    const note = (code: string, n = a) => this.onNote?.({ kind: "ancient", code, a: n });
    switch (kind) {
      case 0: {
        const o = ANCIENT.rubble[a];
        if (!o) break;
        this.ancJobs.set(a, { slot: b, at: now, hit: -1e9 });
        if (mine(b)) note("clearStart");
        break;
      }
      case 1: {
        const o = ANCIENT.rubble[a];
        if (!o) break;
        this.ancJobs.delete(a);
        this.ancAt.rubble.set(a, now);
        for (let k = 0; k < 10; k++) this.pushFx({ kind: "chip", x: o.x, y: o.y, vx: (Math.random() - 0.5) * 150, vy: (Math.random() - 0.5) * 150, born: now, life: 640, code: "s", n: k });
        this.pushFx({ kind: "dust", x: o.x, y: o.y, vx: 0, vy: 0, born: now, life: 900, code: "s" });
        this.onAncientSfx?.("rubbleDone", o.x, o.y);
        if (mine(b)) note("cleared");
        break;
      }
      case 2:
        this.ancJobs.delete(a);
        note("clearFail");
        break;
      case 3: {
        const o = ANCIENT.gears[a];
        if (!o) break;
        this.ancAt.gears.set(a, now);
        this.pushFx({ kind: "star", x: o.x, y: o.y - 8, vx: 0, vy: 0, born: now, life: 700 });
        this.onAncientSfx?.("gear", o.x, o.y);
        if (mine(b)) note("gear");
        break;
      }
      case 4:
        this.ancAt.mech = now;
        this.onAncientSfx?.("gearPlace", ANCIENT.machine.x, ANCIENT.machine.y);
        if (mine(b)) note("placed", a);
        break;
      case 5:
        this.ancAt.mech = now;
        this.onAncientSfx?.("mechanism", ANCIENT.machine.x, ANCIENT.machine.y);
        for (let k = 0; k < 8; k++) this.pushFx({ kind: "star", x: ANCIENT.machine.x + (k - 3.5) * 10, y: ANCIENT.machine.y - 10, vx: 0, vy: 0, born: now, life: 800 });
        note("mechanism");
        break;
      case 6: {
        const o = ANCIENT.discs.at[a];
        if (!o) break;
        this.ancAt.discs.set(a, now);
        this.onAncientSfx?.("disc", o.x, o.y);
        break;
      }
      case 7:
        this.ancAt.solved = now;
        this.onAncientSfx?.("discsSolved", ANCIENT.altar.x, ANCIENT.discs.at[0].y);
        this.pushFx({ kind: "ring", x: ANCIENT.altar.x, y: ANCIENT.discs.at[0].y, vx: 0, vy: 0, born: now, life: 700 });
        note("discs");
        break;
      case 8: {
        const o = ANCIENT.plates.at[a];
        if (!o) break;
        this.ancAt.plates.set(a, now);
        this.onAncientSfx?.("plateOk", o.x, o.y);
        this.pushFx({ kind: "star", x: o.x, y: o.y - 6, vx: 0, vy: 0, born: now, life: 600 });
        break;
      }
      case 9: {
        const o = ANCIENT.plates.at[a];
        if (!o) break;
        this.ancAt.wrong = now;
        this.onAncientSfx?.("plateBad", o.x, o.y);
        this.pushFx({ kind: "dust", x: o.x, y: o.y, vx: 0, vy: 0, born: now, life: 600, code: "s" });
        note("plateBad");
        break;
      }
      case 10:
        this.ancAt.solved = now;
        this.onAncientSfx?.("platesSolved", TEMPLE_ENTRANCE.x, ANCIENT.plates.at[2].y);
        note("plates");
        break;
      case 11: {
        const o = ANCIENT.tablets[a];
        if (!o) break;
        this.ancAt.tablets.set(a, now);
        this.pushFx({ kind: "ring", x: o.x, y: o.y, vx: 0, vy: 0, born: now, life: 900 });
        this.pushFx({ kind: "star", x: o.x, y: o.y - 14, vx: 0, vy: 0, born: now, life: 900 });
        this.onAncientSfx?.("tablet", o.x, o.y);
        note("tablet", a);
        break;
      }
      case 12:
        if (mine(b)) note("read", a);
        this.onAncientSfx?.("read", ANCIENT.points[a]?.x ?? 0, ANCIENT.points[a]?.y ?? 0);
        break;
      case 13:
        this.onAncientSfx?.("decipher", ANCIENT.altar.x, ANCIENT.altar.y);
        this.pushFx({ kind: "ring", x: ANCIENT.altar.x, y: ANCIENT.altar.y, vx: 0, vy: 0, born: now, life: 1100 });
        note("decipher");
        break;
      case 14: {
        this.ancAt.gate = now;
        const gx = (TEMPLE_ENTRANCE.x);
        const gy = TEMPLE_ENTRANCE.y - 20;
        this.onAncientSfx?.("gate", gx, gy);
        for (let k = 0; k < 14; k++) this.pushFx({ kind: "dust", x: gx + (Math.random() - 0.5) * 60, y: gy + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 30, vy: -10, born: now + k * 120, life: 1400, code: "s" });
        note("open");
        break;
      }
      case 15:
        this.onAncientSfx?.("guardWake", ANCIENT.plaza.x, ANCIENT.plaza.y);
        this.pushFx({ kind: "ring", x: ANCIENT.plaza.x, y: ANCIENT.plaza.y, vx: 0, vy: 0, born: now, life: 900 });
        note("guardsWake");
        break;
      case 16:
        note("guardsReset");
        break;
      case 17:
        note("guardsDown");
        break;
      default:
        break;
    }
  }

  /** Звук горной добычи, плавильни, капель шахты в точке мира. */
  onMountainSfx?: (name: MountainSfx, x: number, y: number) => void;
  /** Благодарность жителя после лечения: id -> до какого момента показывать эмоцию (локальные мс). */
  resThanks = new Map<number, number>();
  /** Радость освобождённых: id -> локальное время, до которого они радуются. */
  cheer = new Map<number, number>();
  /** Жители королевства (все; показываются первые POP.active, малыши первыми). */
  residents: ResidentView[] = [];
  /** Меняется при любом изменении состава жителей (рендерер пересобирает список показываемых). */
  residentsRev = 0;
  /** Эмоции игроков: слот -> номер и локальное время окончания. */
  emotes = new Map<number, { id: number; until: number }>();
  /** Чат: последние 50 сообщений, пузырьки над овечками (4 с), счётчик чужих сообщений для индикатора. */
  chat: { slot: number; text: string }[] = [];
  /** Сколько сообщений пришло всего (растёт всегда, в отличие от длины обрезаемого журнала): по нему HUD перерисовывает чат. */
  chatTotal = 0;
  /** Помощник королевства; виден, когда построен его домик. */
  helper: HelperView | null = null;
  onHelperNote?: (kind: string) => void;
  /** Помощник стоит рядом с моей овечкой. */
  helperNear(): boolean {
    const me = this.me;
    return !!me && !!this.helper && !!this.sites[HELPER_SITE]?.built && Math.hypot(this.helper.x - me.x, this.helper.y - me.y) < HELPER_NEAR;
  }
  /** Пришло новое сообщение напарника (для всплывающего уведомления). */
  onChatIn?: (slot: number, text: string) => void;
  bubbles = new Map<number, { text: string; until: number }>();
  /** Набор текста: 1 точки, 2 живой текст; когда началось/последний раз обновилось (мс клиента). Только в памяти. */
  typing = new Map<number, { mode: number; text: string; since: number; until: number }>();
  /** Свой режим показа: при «выключено» чужие индикаторы тоже не показываем. */
  showTyping = true;
  chatOther = 0;
  /** Последнее чужое сообщение (для защиты звука от повторной доставки того же события). */
  private lastIn: { slot: number; text: string; at: number } | null = null;
  popCapServer = 0;
  /** Стражники, здоровье строений обороны (-1 нет), осада и затемнение ночи (0..1, плавно). */
  guards: GuardView[] = [];
  structHp: number[] = SITES.map(() => -1);
  siege = { wave: 0, total: 0, left: 0, night: false };
  nightK = 0;
  /** Показываемые жители (кэш по состоянию населения). */
  private shownList: ResidentView[] = [];
  private shownRev = -1;
  /** Серверная шкала времени: смещение (локальное время - tick*100), оценка джиттера и текущая задержка показа. */
  private off: number | null = null;
  private jit = 0;
  private delay = 0;
  private lastT = -1;
  private moveSince = 0;
  /** Зона ходьбы для текущей главы (пересчитывается при смене главы). */
  private walk: Rect[];
  /** Когда территория открылась (для анимации появления): id -> время. */
  territoryAt = new Map<number, number>();
  /** Когда участок здания открылся главой (для плавного проявления); нет записи - открыт давно/при входе. */
  siteAt = new Map<number, number>();
  /** Когда река разлилась на глазах (мс клиента); 0 - вода уже была при входе. */
  riverAt = 0;

  /** Seed королевства: по нему считается ротация редких товаров лавки. */
  seed = 0;

  constructor(w: WelcomeMsg, now: number) {
    this.seed = w.seed;
    this.map = generateMap(w.seed);
    this.mushSpots = mushroomSpots(this.map.nodes);
    this.herbSpots = herbSpots(this.map.nodes);
    this.res = this.map.nodes.map((n) => nodeMax(n.kind));
    // после трав и грибов: они считаются по исходной карте, как на сервере
    for (const [i, x, y] of w.mv ?? []) this.moveNode(i, x, y);
    for (const [i, left] of w.nodes) if (i >= 0 && i < this.res.length) this.res[i] = left;
    this.sites = SITES.map(() => ({ have: {}, built: false, level: 1, stock: 0, builtAt: 0 }));
    this.siteAt.clear();
    for (const s of w.sites) {
      if (this.sites[s.id]) this.sites[s.id] = { have: normalizeHave(s.have), built: s.built, level: Math.max(1, s.level ?? 1), stock: s.stock ?? 0, builtAt: 0 };
    }
    if (w.stats) this.setStats(w.stats);
    this.story = w.story ?? 0;
    this.lore = typeof w.sf === "number" ? w.sf | 0 : 0;
    this.pendingDialogs = (w.dlg ?? []).filter((id) => Number.isInteger(id) && id >= 0 && id < DIALOGS.length);
    this.rod = !!w.rod;
    if (Array.isArray(w.chat)) this.chat = w.chat.slice(-50).map(([slot, text]) => ({ slot, text: String(text) }));
    this.clues = w.clues ?? 0;
    this.boarded = !!w.boarded;
    const rows = w.boats ?? (w.boat ? [[1, ...w.boat] as [number, number, number, number]] : []);
    this.boats = rows.map((b) => this.makeBoat(b[0], b[1], b[2], b[3]));
    this.boat = this.boats[0] ?? this.noBoat();
    if (w.cart) {
      const cart = this.applyCartPose(w.cart.pose, (w.tick ?? 0) * TICK_MS);
      cart.cargo = w.cart.cargo;
      cart.level = clampCartLevel(w.cart.lv);
    }
    this.chests = [];
    for (const r of w.chests ?? []) upsertChest(this.chests, r[0], r[1], r[2], r[3] ?? -1, String(r[4] ?? ""), now, r[5] ?? 1);
    this.boatLvl = w.boatLv ?? 1;
    this.bells = [0, 1].map((i) => ({ until: w.nb?.[i]?.[0] ? now + w.nb[i][0] : 0, cdAt: w.nb?.[i]?.[1] ? now + w.nb[i][1] : 0 }));
    this.residents = (w.residents ?? []).map((r) => ({ id: r[0], kid: r[1] === 1, home: r[2], st: r[3] ?? 0, hp: r[4] ?? 4, lair: r[5] ?? 0, until: r[6] ? now + r[6] : 0, carrier: r[7] ?? 0, food: r[8] ?? 80, water: r[9] ?? 80, job: r[10] ?? 0, cell: r[11] ?? 0, shornUntil: r[12] ? now + r[12] : 0, boatId: r[13] ?? 0 }));
    this.foxCleared = w.foxCleared ?? 0;
    this.beasts = w.beasts ?? 0;
    this.templeReserve = w.tq ?? 0;
    this.fort = w.fort ?? 0;
    this.beast = null;
    if (w.bs) this.applyBeast(w.bs, now);
    this.guardianWave = null;
    this.guardianCracks = [];
    this.guardianRocks = [];
    for (const event of w.guardianFx ?? []) this.applyEvent(event, now);
    if (w.weather) this.weather = w.weather;
    this.bellReadyAt = w.bellReadyAt ?? 0;
    this.benches = (w.benches ?? []).map(([id, x, y, rotation]) => ({ id, x, y, rotation }));
    if (w.camps) this.applyCamps(w.camps, now);
    this.gtools = w.gt ?? 0;
    (w.beds ?? []).slice(0, GARDEN.beds).forEach((b, i) => (this.beds[i] = { c: b[0] ?? 0, soil: b[1] ?? 0, g: b[2] ?? 0, u: 0, w: b[3] ?? 0 }));
    this.bedsBase = true;
    (w.mush ?? []).forEach((ms, i) => (this.mushAt[i] = ms > 0 ? now + ms : 0));
    (w.herb ?? []).forEach((ms, i) => (this.herbAt[i] = ms > 0 ? now + ms : 0));
    if (w.apoth) this.setApoth(w.apoth, now);
    this.mineOpen = w.mo === 1;
    this.goldRes = goldSpots().map((sp) => sp.cap);
    this.goldAt = goldSpots().map(() => 0);
    (w.gold ?? []).slice(0, this.goldRes.length).forEach((g, i) => this.setGold(i, Number(g?.[0]), Number(g?.[1]), now));
    this.setSmelt(w.smelt ?? [0, 0, 0], now);
    if (Array.isArray(w.hn)) this.setHen(w.hn);
    this.ancAt.gate = null;
    this.ancJobs.clear();
    if (Array.isArray(w.an)) this.setAnc(w.an, false);
    if (Array.isArray(w.tr)) this.setShop(w.tr);
    this.caveMobs.clear();
    this.applyCave(w.cm ?? [], now);
    this.popCapServer = w.popCap ?? 0;
    if (w.life) this.life = { kills: w.life.kills ?? 0, resc: w.life.resc ?? 0, trades: w.life.trades ?? 0, grown: w.life.grown ?? 0, waves: w.life.waves ?? 0 };
    if (typeof w.tick === "number") this.off = now - w.tick * TICK_MS;
    if (typeof w.clock === "number") this.clockBase = w.clock;
    this.guards = (w.guards ?? []).map((g) => ({ id: g[0], x: g[1], y: g[2], tx: g[1], ty: g[2], hp: g[3], st: g[4], mode: g[5] ?? 0 }));
    for (const [id, hp] of w.structs ?? []) if (id >= 0 && id < this.structHp.length) this.structHp[id] = hp;
    if (w.siege) this.siege = { wave: w.siege[0] ?? 0, total: w.siege[1] ?? 0, left: w.siege[2] ?? 0, night: w.siege[3] === 1 };
    this.nightK = Math.max(this.siege.night ? 1 : 0, this.off === null ? 0 : darknessOf(this.hour(now)), this.eveningK());
    this.you = w.you;
    this.chapter = w.chapter;
    this.applyEx(w.ex, now);
    this.cap = w.cap;
    this.store = { ...(w.store ?? {}) };
    this.storeCap = w.storeCap ?? 0;
    if (w.tools) this.tools = [0, 1, 2, 3].map((i) => w.tools![i] ?? 0);
    this.code = w.code;
    this.mode = w.mode ?? "coop";
    this.name = w.name ?? "";
    this.claimed = new Set(w.claimed ?? []);
    this.speed = w.speed || PLAYER_SPEED;
    this.zones = INTERIORS.map((d, i) => this.cleanZoneRow(d.id, w.zn?.[i]));
    this.fight = w.wp ?? null;
    this.isleWork.clear();
    this.storm = null;
    this.secret = { k: (w.sx?.[0] ?? 0) & 7, i: (w.sx?.[1] ?? 0) & 7, f: (w.sx?.[2] ?? 0) & 15 };
    if (this.secret.f & 1) this.zones[SECRET.sanctum][0] |= 2;
    this.winter.showAt = 0;
    this.winter.apply(w.winter, now);
    this.walk = this.walkFor((w.fort ?? 0) & 2 ? true : false);
    for (const p of w.players) {
      const view = this.ensurePlayer(p.i, p.name, p.skin, p.online, p.body ?? 0);
      view.wear = p.wear ?? 0;
      view.own = w.fun?.own[p.i] ?? 0;
      view.premium = !!w.fun?.premium?.[p.i];
      view.act = undefined;
    }
    for (const r of w.snap) this.applyPlayerRow(r, null);
    for (const r of w.dk ?? []) {
      const p = this.players[r[0]];
      if (!p) continue;
      p.deck = true;
      p.lv = p.slv = r[1] / 10;
      p.lu = p.slu = r[2] / 10;
      p.dtrack = new Track();
      p.dtrack.push(-1e12, p.lv, p.lu, false);
    }
    this.applyWolves(w.wolves, null);
    this.lastNow = now;
    this.applyWings(w.wings, now);
    this.swings = (w.swings ?? []).map(([id, x, y, rotation]) => ({ id, x, y, rotation }));
    this.swingPlacement = null;
    for (const [slot, k, tune, age] of w.fun?.acts ?? []) this.setAct(slot, k, tune, age, now);
    for (const [slot, , amp] of w.fun?.swing ?? []) this.setSwing(slot, amp, now);
    this.carpet = null;
    this.setCarpet(w.fun?.carpet, now);
    this.carpetReadyAt = now + (w.fun?.cd[this.you] ?? 0);
    this.armory = w.armory ? [w.armory[0] | 0, w.armory[1] | 0, w.armory[2] | 0] : [0, 0, 0];
    this.loot = new Map((w.loot ?? []).map(([id, x, y, code]) => [id, { x, y, code }]));
    this.helper = w.helper ? helperFrom(w.helper, null, now) : null;
  }

  private setStats(a: number[]) {
    this.stats = { w: a[0] ?? 0, s: a[1] ?? 0, f: a[2] ?? 0, i: a[3] ?? 0, kills: a[4] ?? 0, boss: a[5] ?? 0, a: a[6] ?? 0, p: a[7] ?? 0, b: a[8] ?? 0, dep: a[9] ?? 0, trade: a[10] ?? 0, grown: a[11] ?? 0, kk: a[12] ?? 0, resc: a[13] ?? 0, cfree: a[14] ?? 0, wave: a[15] ?? 0, alpha: a[16] ?? 0, fish: a[17] ?? 0, freed: a[18] ?? 0, loaded: a[19] ?? 0, homed: a[20] ?? 0, arr: a[21] ?? 0, plant: a[22] ?? 0, watered: a[23] ?? 0, harvest: a[24] ?? 0, wool: a[25] ?? 0, protected: a[26] ?? Math.max(a[12] ?? 0, a[13] ?? 0), crops: a[27] ?? 0, upg: a[28] ?? 0, hv: a[29] ?? 0, gold: a[30] ?? 0, ingot: a[31] ?? 0 };
  }

  /** Население королевства. */
  get population(): number {
    return this.residents.length + this.guards.length;
  }

  /** Игровые часы королевства на начало серверного времени (из welcome); по умолчанию 07:00 первого дня. */
  clockBase = (CLOCK.startHour / 24) * CLOCK.dayMs;

  /** Игровое время (мс с начала первого дня) в момент локального `now`. Одинаково у обоих игроков: идёт от серверного тика. */
  clockMs(now: number): number {
    return this.clockBase + this.srvNow(now);
  }

  /** Час суток 0..24. */
  hour(now: number): number {
    return hourOf(this.clockMs(now));
  }

  day(now: number): number {
    return dayOf(this.clockMs(now));
  }

  marketOpen(now: number): boolean {
    return isMarketOpen(this.hour(now));
  }

  /** Серверное время комнаты (мс) в момент локального `now`: по ней идут жители и патруль. */
  srvNow(now: number): number {
    return this.off === null ? 0 : now - this.off;
  }

  /** Показываемые жители: как на сервере - малыши первыми, затем взрослые, только дома или раненые, не больше POP.active. */
  shownResidents(): ResidentView[] {
    if (this.residentsRev === this.shownRev) return this.shownList;
    this.shownRev = this.residentsRev;
    const out: ResidentView[] = [];
    for (const r of this.residents) if (r.kid && r.st <= RES_WOUNDED && out.length < POP.active) out.push(r);
    for (const r of this.residents) if (!r.kid && r.st <= RES_WOUNDED && out.length < POP.active) out.push(r);
    this.shownList = out;
    return out;
  }

  /** Позиция жителя `r` (из показываемых) в серверное время T. Пишет в общий RESIDENT_POS; false - не показывается. */
  residentAt(r: ResidentView, T: number): boolean {
    const home = SITES[r.home];
    if (!home || !this.sites[r.home]?.built) return false;
    const works = this.workList();
    if (!r.kid && r.job === SHIPWRIGHT_JOB && r.st === 0 && this.sites[SHIPYARD_SITE]?.built) {
      const slot = this.shipwrightSlot(r.id);
      const W = shipwrightPos(r.id, slot, T, hourOf(this.clockBase + T), shipUnderway(this.ship));
      RESIDENT_POS.x = W.x;
      RESIDENT_POS.y = W.y;
      RESIDENT_POS.a = W.a;
      RESIDENT_POS.o = W.o;
      this.swAct.set(r.id, W.act);
      return W.o >= 0.05;
    }
    const work = !r.kid && works.length ? works[(r.id * 3 + 1) % works.length] : home;
    residentPos(r.id, r.kid, home.x, home.y, home.territory, work.x, work.y, work.territory, T, hourOf(this.clockBase + T));
    return RESIDENT_POS.o >= 0.05;
  }

  /** Что делает корабел прямо сейчас (0 идёт, 1 работает, 2 несёт, 3 кладёт); заполняется в `residentAt`. */
  swAct = new Map<number, number>();
  /** Номер корабела в бригаде: по порядку показываемых жителей, как на сервере (`refreshShown`). */
  private shipwrightSlot(id: number): number {
    let n = 0;
    for (const r of this.shownResidents()) {
      if (r.id === id) return n;
      if (!r.kid && r.job === SHIPWRIGHT_JOB && r.st === 0) n++;
    }
    return n;
  }

  private worksList: (typeof SITES)[number][] | null = null;
  private workList() {
    return this.worksList ??= SITES.filter((d, i) => d.type !== "house" && d.type !== "tower" && d.type !== "bigpier" && d.type !== "shipyard" && d.type !== "shipstore" && this.sites[i].built);
  }

  /** Сколько жителей в каком состоянии (+ стражники). */
  health() {
    const h = { ok: 0, wounded: 0, taken: 0, cursed: 0, guards: this.guards.length };
    for (const r of this.residents) {
      if (r.st === RES_OK) h.ok++;
      else if (r.st === RES_WOUNDED) h.wounded++;
      else if (r.st === RES_TAKEN) h.taken++;
      else if (r.st === RES_CURSED) h.cursed++;
    }
    return h;
  }

  /** Пленники: у носильщика, в логове или проклятые (позиция - волка/логова). */
  captives(now: number): CaptiveInfo[] {
    const out: CaptiveInfo[] = [];
    for (const r of this.residents) {
      if (r.st !== RES_TAKEN && r.st !== RES_CURSED) continue;
      const L = LAIRS[r.lair] ?? LAIRS[0];
      if (r.st === RES_CURSED) {
        const cw = [...this.wolves.values()].find((w) => w.kind === "cursed" && w.carry === r.id) ?? [...this.wolves.values()].find((w) => w.kind === "cursed");
        out.push({ id: r.id, state: "cursed", lair: r.lair, left: 0, x: cw?.x ?? L.x, y: cw?.y ?? L.y });
      } else if (r.carrier < 0) {
        const at = this.eagle ? eaglePos(this.eagle, now) : L;
        out.push({ id: r.id, state: "carried", lair: r.lair, left: 0, x: at.x, y: at.y });
      } else if (r.carrier) {
        const cw = this.wolves.get(r.carrier);
        out.push({ id: r.id, state: "carried", lair: r.lair, left: 0, x: cw?.x ?? L.x, y: cw?.y ?? L.y });
      } else out.push({ id: r.id, state: "lair", lair: r.lair, left: Math.max(0, r.until - now), x: L.x, y: L.y });
    }
    return out;
  }

  /** Позиция стражника: в патруле - по формуле, в бою - сглаженная серверная. */
  guardPos(g: GuardView, now: number) {
    if (g.st === 1) {
      const b = SITES[13];
      RESIDENT_POS.x = b.x;
      RESIDENT_POS.y = b.y + 80;
    } else if (g.mode === 0) {
      const P = guardPatrol(g.id, this.srvNow(now), SITES[13].x, SITES[13].y);
      RESIDENT_POS.x = P.x;
      RESIDENT_POS.y = P.y;
    } else {
      RESIDENT_POS.x = g.x;
      RESIDENT_POS.y = g.y;
    }
    return RESIDENT_POS;
  }

  /** Здоровье строения: [hp, max] или null (не строение обороны / не построено). */
  structOf(id: number): [number, number] | null {
    const d = SITES[id];
    const max = structMaxOf(d.type, this.sites[id].level);
    if (max < 0 || !this.sites[id].built) return null;
    const hp = this.structHp[id];
    return [hp < 0 ? max : Math.min(hp, max), max];
  }

  get guardMax(): number {
    return GUARD_HP[Math.min(GUARD_HP.length, Math.max(1, this.sites[13].level)) - 1];
  }

  /** Вместимость жилья по правилам сервера (из построенных домов и замка). */
  get popCap(): number {
    return popCapOf(SITES.map((d, i) => ({ type: d.type, built: this.sites[i].built, level: this.sites[i].level })));
  }

  /** Сколько малышей среди жителей. */
  get kids(): number {
    let n = 0;
    for (const r of this.residents) if (r.kid) n++;
    return n;
  }

  /** Жители конкретного дома. */
  residentsOf(home: number): ResidentView[] {
    return this.residents.filter((r) => r.home === home);
  }

  /** Сколько жителей живёт в королевстве (по формуле сервера). */
  get villagers(): number {
    return Math.min(POP.active, this.residents.length);
  }

  /** Прогресс цели текущей главы: [есть, нужно]. Для стройки - доставленные ресурсы / вся стоимость (плавная полоска). */
  goalProgress(g: GoalDef): { have: number; need: number; done: boolean } {
    if (g.kind === "build") {
      const def = SITES[g.site];
      const st = this.sites[g.site];
      const costs = siteCost(def, this.solo);
      const need = costs.reduce((n, [, v]) => n + v, 0);
      if (st.built) return { have: need, need, done: true };
      const have = costs.reduce((n, [k, v]) => n + Math.min(v, st.have[k] ?? 0), 0);
      return { have, need, done: false };
    }
    if (g.kind === "gather") {
      const have = this.stats[g.res];
      const need = scaled(g.need, this.solo);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "kills") {
      const need = scaled(g.need, this.solo);
      return { have: Math.min(this.stats.kills, need), need, done: this.stats.kills >= need };
    }
    if (g.kind === "level") {
      const have = this.sites[g.site]?.built ? this.sites[g.site].level : 0;
      return { have: Math.min(have, g.level), need: g.level, done: have >= g.level };
    }
    if (g.kind === "tool") {
      const have = this.tools[g.tool] ?? 0;
      return { have: Math.min(have, g.level), need: g.level, done: have >= g.level };
    }
    if (g.kind === "protect" || g.kind === "curefree" || g.kind === "siege" || g.kind === "guards") {
      const have = g.kind === "protect" ? this.stats.protected : g.kind === "curefree" ? this.stats.cfree : g.kind === "siege" ? this.stats.wave : this.guards.length;
      const target = scaled(g.need, this.solo);
      const need = g.kind === "curefree" && this.story === 3 ? Math.min(target, have) : target;
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "clue") {
      const d = (this.clues >> g.id) & 1;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "beast") {
      const d = (this.beasts >> g.id) & 1;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "fort") {
      const d = g.bit === FORT_BIT.home ? ((this.beasts & 2) && !this.residents.some((r) => r.st === RES_FOX || r.st === RES_WAIT || r.st === RES_BOAT) ? 1 : 0) : this.fort & g.bit ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "rod") return { have: this.rod ? 1 : 0, need: 1, done: this.rod };
    if (g.kind === "boat") return { have: this.boat.built ? 1 : 0, need: 1, done: this.boat.built };
    if (g.kind === "board") return { have: this.boarded ? 1 : 0, need: 1, done: this.boarded };
    if (g.kind === "catch" || g.kind === "provisions") {
      const have = g.kind === "catch" ? this.stats.fish : this.foodTotal();
      const need = scaled(g.need, this.solo);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "stat") {
      const have = this.statHave(g.key);
      const need = this.statNeed(g.key, g.need);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "have") {
      const need = scaled(g.need, this.solo);
      const idx = CHAPTERS[this.chapter - 1]?.goals.indexOf(g) ?? -1;
      const have = idx >= 0 && (this.stats.hv >> idx) & 1 ? need : this.haveCount(g.res);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "upgrades") {
      const need = scaled(g.need, this.solo);
      const built = this.sites.reduce((n, s) => n + (s.built ? Math.max(0, s.level - 1) : 0), 0);
      const have = this.upgradesExhausted() ? need : Math.max(this.stats.upg, built);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "ms") {
      const d = this.hasMs(g.id) ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "zp") {
      const seen = this.storySeen(g.zone);
      const have = g.points.filter((i) => (seen >> i) & 1).length;
      return { have, need: g.points.length, done: have >= g.points.length };
    }
    if (g.kind === "ship") {
      const have = Math.min(this.ship.stage, g.stage);
      return { have, need: g.stage, done: have >= g.stage };
    }
    if (g.kind === "hold") {
      const need = this.holdNeed(g.code);
      const have = Math.min(this.holdOf(g.code), need);
      return { have, need, done: have >= need };
    }
    if (g.kind === "depot") {
      const need = scaled(g.need, this.solo);
      const have = Math.min(this.yard.depot[(SHIP_CODES as readonly string[]).indexOf(g.code)] ?? 0, need);
      return { have, need, done: have >= need };
    }
    if (g.kind === "job") {
      const have = this.residents.filter((r) => r.job === g.job && !r.kid).length;
      return { have: Math.min(have, g.need), need: g.need, done: have >= g.need };
    }
    if (g.kind === "craft") return { have: 0, need: 1, done: false };
    if (g.kind === "explore") {
      const d = INTERIORS[g.zone] && explored(INTERIORS[g.zone], this.zones[g.zone] ?? [1, 0]) ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "meet") {
      const d = this.lore & (1 << DIALOG_HEN_MEET) ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "deliver") {
      const need = this.henNeed(g.res);
      const have = Math.min(this.hen.d[HEN_RES.indexOf(g.res)] ?? 0, need);
      return { have, need, done: have >= need };
    }
    if (g.kind === "repair") {
      const have = this.henFixedCount();
      return { have: Math.min(have, g.need), need: g.need, done: have >= g.need };
    }
    if (g.kind === "defend") {
      const d = this.hen.def === 3 ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "pact") {
      const d = this.hen.pact && this.henLegendTold ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "ruins") {
      const have = popCount(this.anc.x & ANCIENT_POINTS_MASK);
      return { have, need: ANCIENT.points.length, done: have >= ANCIENT.points.length };
    }
    if (g.kind === "tablets") {
      const have = Math.min(g.need, popCount(this.anc.t & ANCIENT_TABLETS_MASK));
      return { have, need: g.need, done: have >= g.need };
    }
    if (g.kind === "riddles") {
      const have = this.riddlesSolved();
      return { have, need: 3, done: have >= 3 };
    }
    if (g.kind === "templeStage" || g.kind === "crown") {
      const done = g.kind === "templeStage" ? this.zoneOpen(TEMPLE_ZONE, g.section) : this.ancientCrown;
      return { have: Number(done), need: 1, done };
    }
    if (g.kind === "decipher" || g.kind === "temple") {
      const d = this.anc.f & (g.kind === "decipher" ? 1 : 2) ? 1 : 0;
      return { have: d, need: 1, done: !!d };
    }
    if (g.kind === "alpha") return { have: this.stats.alpha ? 1 : 0, need: 1, done: !!this.stats.alpha };
    if (g.kind === "deposit" || g.kind === "pop" || g.kind === "grown" || g.kind === "trade" || g.kind === "stock") {
      const have = g.kind === "deposit" ? this.stats.dep : g.kind === "pop" ? this.population : g.kind === "grown" ? this.stats.grown : g.kind === "trade" ? this.stats.trade : this.stored;
      const need = scaled(g.need, this.solo);
      return { have: Math.min(have, need), need, done: have >= need };
    }
    if (g.kind === "boss") return { have: this.stats.boss ? 1 : 0, need: 1, done: !!this.stats.boss };
    // новый вид цели без ветки выше - ошибка сборки, а не зелёная галочка «за босса»
    const unknown: never = g;
    void unknown;
    return { have: 0, need: 1, done: false };
  }

  /** Сколько предметов цели `have` у королевства: склад + рюкзаки всех игроков; 'food' - съедобные коды (как на сервере). */
  haveCount(res: string): number {
    const match = (c: string) => (res === "food" ? isFoodCode(c) : c === res);
    let n = 0;
    for (const c of Object.keys(this.store)) if (match(c)) n += this.store[c];
    for (const p of this.players) if (p) for (const c of p.carry) if (match(c)) n++;
    return n;
  }

  /** «Улучшать больше нечего» (зеркало сервера): есть улучшаемые построенные здания, и все на максимуме. */
  upgradesExhausted(): boolean {
    let any = false;
    for (let i = 0; i < SITES.length; i++) {
      const st = this.sites[i];
      if (!st.built || SITES[i].type === "market" || SITES[i].type === "garden" || maxLevelOf(SITES[i].type) <= 1) continue;
      any = true;
      if (st.level < siteMaxLevel(SITES[i].type, this.chapter)) return false;
    }
    return any;
  }

  /** Счётчики целей `stat`: как на сервере. */
  statHave(key: string): number {
    switch (key) {
      case "zones":
        return (this.foxCleared & 1) + ((this.foxCleared >> 1) & 1);
      case "wait":
        return this.residents.filter((r) => r.st >= RES_WAIT).length + this.stats.homed;
      default:
        return (this.stats as unknown as Record<string, number>)[key] ?? 0;
    }
  }

  statNeed(key: string, need: number): number {
    if (key === "crops" || key === "gold" || key === "ingot") return scaled(need, this.solo);
    if (key === "zones" || key === "arr" || key === "plant" || key === "watered" || key === "harvest" || key === "wool") return need;
    const cap = this.residents.filter((r) => (r.st === RES_FOX && r.cell !== 3) || r.st >= RES_WAIT).length + this.statHave(key);
    return Math.min(need, cap);
  }

  /** Накопленный рост грядки i на серверном времени T. */
  bedGrown(i: number, now: number): number {
    const b = this.beds[i];
    if (!b.c) return 0;
    const T = this.srvNow(now);
    return b.g + Math.max(0, Math.min(T, b.w) - b.u);
  }

  bedStageOf(i: number, now: number): number {
    return bedStage(this.beds[i].c, this.bedGrown(i, now));
  }

  bedWet(i: number, now: number): boolean {
    return this.beds[i].c > 0 && this.beds[i].w > this.srvNow(now);
  }

  get solo(): boolean {
    return this.mode === "solo";
  }

  /** Стоимость постройки с учётом режима (кэшировать не нужно: считается на лету, вызовов мало). */
  costOf(id: number): [ResCode, number][] {
    return siteCost(SITES[id], this.solo);
  }

  /** Цена здания, строящегося со склада, в кодах предметов (ресурсы + шерсть). */
  storeCostOf(id: number): [string, number][] {
    return siteCostCodes(SITES[id], this.solo);
  }

  /** Склад, которым сейчас можно платить: на морских островах он недоступен. */
  reachStore(): Partial<Record<string, number>> {
    const p = this.me;
    return p && this.myZone < 0 && !storeLinkedAt(p.x, p.y) ? {} : this.store;
  }

  /** Всё, чем может платить своя овечка: рюкзак и склад вместе. */
  funds(): Record<string, number> {
    const all: Record<string, number> = { ...(this.reachStore() as Record<string, number>) };
    for (const c of this.me?.carry ?? "") all[c] = (all[c] ?? 0) + 1;
    return all;
  }

  canPay(costs: readonly (readonly [string, number])[]): boolean {
    const all = this.funds();
    return costs.every(([c, n]) => (all[c] ?? 0) >= n);
  }

  /** Чего ещё не хватает площадке: у построек со склада - вся цена, у обычной - то, что не занесли руками. */
  remainingCost(id: number): [string, number][] {
    if (STORE_BUILT.includes(SITES[id].type)) return this.storeCostOf(id);
    const have = this.sites[id].have as Partial<Record<string, number>>;
    return this.costOf(id).map(([c, n]) => [c, Math.max(0, n - (have[c] ?? 0))] as [string, number]).filter(([, n]) => n > 0);
  }

  canPayStoreBuild(id: number): boolean {
    return this.canPay(this.remainingCost(id));
  }

  /** Путешественник стоит у ратуши, пока ратуша построена и сюжетный флаг наступил. */
  get travelerHere(): boolean {
    return !!this.sites[TOWNHALL_SITE]?.built && (this.lore & 1) !== 0;
  }

  /** Вместимость рюкзака по правилам сервера (для подсказок до прихода welcome с новым cap). */
  get capacity(): number {
    return this.cap;
  }

  /** Территория открыта в текущей главе. */
  territoryOpen(id: number): boolean {
    return TERRITORIES[id].chapter <= this.chapter;
  }

  /** Узел виден и доступен (территория открыта, не убран). */
  nodeAlive(i: number): boolean {
    return nodeActive(this.map.nodes[i], this.chapter);
  }

  private ensurePlayer(slot: number, name: string, skin: number, online: boolean, body = 0): PlayerView {
    let p = this.players[slot];
    if (!p) {
      p = {
        slot, name, skin, body, online, x: 0, y: 0, boat: 0, cart: 0, tx: 0, ty: 0, srvStill: true, track: new Track(), swingAt: -1e9, swingAng: 0, armed: true, armedAt: -1e9, boatId: 0, weapon: 0, guard: false, templeArmor: false, hasBow: false, hasShield: false, arrows: 0, auto: true, drawAt: -1e9, shotAt: -1e9, blockAt: -1e9, sit: 0, hasTorch: false, torch: false, torchVisible: false, wings: false, flying: false, flyAt: -1e9, landAt: -1e9, workAt: -1e9, workStart: -1e9, workPeriod: 520, workKind: 0, workX: 0, workY: 0, deck: false, lv: 0, lu: 0, slv: 0, slu: 0, dtrack: new Track(), hp: MAX_HP, ang: 0, moving: false, carry: "", stunned: false, invuln: false, phase: slot * 2,
      };
      this.players[slot] = p;
    }
    p.name = name;
    p.skin = skin;
    p.body = body;
    p.online = online;
    return p;
  }

  /** Партнер зашёл/вышел (`pj`). */
  applyPartner(m: { i: number; name?: string; skin?: number; online: boolean; body?: number; wear?: number }) {
    const p = this.players[m.i];
    if (p && m.wear !== undefined) p.wear = m.wear;
    if (!p) this.ensurePlayer(m.i, m.name ?? "", m.skin ?? 0, m.online, m.body ?? 0);
    else {
      p.online = m.online;
      if (!m.online) this.typing.delete(m.i);
      if (m.name !== undefined) p.name = m.name;
      if (m.skin !== undefined) p.skin = m.skin;
      if (m.body !== undefined) p.body = m.body;
      if (!m.online) p.moving = false;
    }
  }

  /** Свои покупки: скин, телосложение, скорость (клиентский прогноз берёт её же). */
  /** Состояние крыльев себя: VIP, надеты, остаток полёта и перезарядки (мс с момента `now`). */
  vip = false;
  /** Оружейная: [луки, щиты, стрелы] (общие для королевства). */
  armory: [number, number, number] = [0, 0, 0];
  private flapAt = 0;
  flyEndAt = 0;
  wingsCdAt = 0;

  applyWings(w: { vip: boolean; on: boolean; fly: number; cd: number } | undefined, now: number) {
    if (!w) return;
    this.vip = w.vip;
    const p = this.me;
    if (p) {
      p.wings = w.on;
      this.setFlying(p, w.fly > 0, now);
    }
    this.flyEndAt = w.fly > 0 ? now + w.fly : 0;
    this.wingsCdAt = w.cd > 0 ? now + w.cd : 0;
  }

  private setFlying(p: PlayerView, on: boolean, now: number) {
    if (p.flying === on) return;
    p.flying = on;
    if (on) p.flyAt = now;
    else p.landAt = now;
    if (p.slot === this.you) {
      if (on) {
        this.flyEndAt = now + WINGS.maxMs;
        this.wingsCdAt = 0;
      } else {
        this.flyEndAt = 0;
        this.wingsCdAt = now + WINGS.cooldownMs;
      }
      this.onSfx?.(on ? "wingsUp" : "wingsDown");
    }
  }

  applyPerks(m: { skin: number; body: number; wear?: number; own?: number; premium?: boolean; speed: number; wings?: { vip: boolean; on: boolean; fly: number; cd: number } }) {
    this.applyWings(m.wings, this.lastNow);
    const p = this.players[this.you];
    if (p) {
      p.skin = m.skin;
      p.body = m.body;
      p.wear = m.wear ?? p.wear;
      p.own = m.own ?? p.own;
      p.premium = m.premium ?? p.premium;
    }
    this.speed = m.speed || this.speed;
  }

  get me(): PlayerView | undefined {
    return this.players[this.you];
  }

  /** `st` - серверное время знімка (tick*100) или null для welcome. */
  private applyPlayerRow(r: Row, st: number | null) {
    const slot = r[0] as number;
    const p = this.players[slot];
    if (!p) return;
    const x = r[1] as number;
    const y = r[2] as number;
    p.ang = (((r[3] as number) * Math.PI) / 180) % (Math.PI * 2);
    const moving = r[4] === 1;
    p.online = r[5] === 1;
    p.carry = String(r[6] ?? "");
    p.stunned = r[7] === 1;
    // меч: у своей овечки локальное переключение главнее ответа сервера в течение секунды
    if (slot !== this.you || this.lastNow - p.armedAt > 1000) p.armed = r[8] !== 0;
    p.hp = typeof r[9] === "number" ? r[9] : MAX_HP;
    const oldBoat = p.boat;
    p.boat = typeof r[10] === "number" ? r[10] : 0;
    const changedSeat = oldBoat !== p.boat;
    p.boatId = Number(r[12] ?? 0);
    const stance = Number(r[13] ?? 0);
    p.weapon = stance & 1 ? 1 : 0;
    p.guard = (stance & 2) !== 0;
    p.hasTorch = (stance & 512) !== 0;
    p.torch = (stance & 1024) !== 0;
    p.torchVisible = (stance & 2048) !== 0;
    p.templeArmor = (stance & 256) !== 0;
    p.wings = (stance & 64) !== 0;
    this.setFlying(p, (stance & 128) !== 0, this.lastNow);
    p.hasBow = (stance & 4) !== 0;
    p.hasShield = (stance & 8) !== 0;
    p.hasBell = (stance & 4096) !== 0;
    p.bellOn = (stance & 8192) !== 0;
    p.parrot = (stance & 16384) !== 0;
    p.invuln = (stance & 32768) !== 0;
    p.hasArmor = (stance & 65536) !== 0;
    if (slot !== this.you || this.lastNow - this.autoAt > 1000) p.auto = (stance & 16) === 0;
    p.arrows = Number(r[14] ?? 0);
    const benchSeat = Number(r[15] ?? 0);
    const satOnBench = benchSeat < 0 && p.sit !== benchSeat;
    if (slot === this.you && this.inputPw > 0 && !satOnBench) p.sit = 0;
    else if (stance & 32) p.sit = benchSeat || (p.sit > 0 ? p.sit : 1);
    else p.sit = 0;
    const cartRole = Number(r[11] ?? 0);
    const changedCartSeat = p.cart !== cartRole;
    p.cart = cartRole;
    if (slot === this.you) {
      // своя овечка: сервер лишь поправляет; ang/moving ведёт локальный ввод
      p.tx = x;
      p.ty = y;
      p.srvStill = !moving;
      if (p.boat === 1 && (changedSeat || st === null)) this.boatAng = p.ang;
      if (st === null || p.stunned || changedCartSeat || changedSeat || satOnBench) {
        p.x = x;
        p.y = y;
      } else if (Math.hypot(x - p.x, y - p.y) > SNAP_DIST) {
        p.x = x;
        p.y = y;
      }
      return;
    }
    p.moving = moving;
    if (st === null || changedCartSeat || changedSeat) {
      p.x = x;
      p.y = y;
      if (changedCartSeat || changedSeat) p.track = new Track();
      p.track.push(-1e12, x, y, false);
    } else p.track.push(st, x, y, moving);
  }

  private applyWolves(list: number[][], st: number | null) {
    const seen = this.seenIds;
    seen.clear();
    for (const [id, x, y, hp, code] of list) {
      seen.add(id);
      let w = this.wolves.get(id);
      if (!w) {
        const kind = wolfKindOf(code);
        w = { id, boss: code === 1, kind, carry: this.residents.find((r) => r.carrier === id)?.id ?? 0, maxHp: Math.max(hp, 1), x, y, track: new Track(), hp, ang: 0, hurtUntil: 0, kx: 0, ky: 0, kickAt: -1e9 };
        w.track.push(-1e12, x, y, false);
        this.wolves.set(id, w);
        if (st !== null) this.onSfx?.("wolf");
      } else {
        const prev = w.track;
        if (st !== null) {
          prev.push(st, x, y, false);
          const dx = x - w.x;
          const dy = y - w.y;
          if (Math.hypot(dx, dy) > 0.5) w.ang = Math.atan2(dy, dx);
        }
        w.hp = hp;
      }
    }
    if (this.wolves.size !== seen.size) for (const id of this.wolves.keys()) if (!seen.has(id)) this.wolves.delete(id);
  }
  private seenIds = new Set<number>();

  /** Знімок сервера. Позиції беремо лише з новіших за вже застосований (дублі/перестановки ігноруємо), події (ідемпотентні) - завжди. */
  applySnapshot(s: SnapshotMsg, now: number) {
    let st: number | null = null;
    if (s.t > this.lastT) {
      this.lastT = s.t;
      st = s.t * TICK_MS;
      const cand = now - st;
      if (this.off === null) {
        this.off = cand;
        this.jit = 0;
      } else if (cand < this.off) this.off = cand;
      else this.off += (cand - this.off) * 0.005;
      this.jit = Math.max(cand - this.off, this.jit * 0.97);
    }
    if (st !== null) {
      if (s.sn) this.applyNavRow(s.sn, st);
      if (s.dk) this.applyDeckRows(s.dk, st);
      for (const r of s.p) this.applyPlayerRow(r, st);
      if (s.ct) this.applyCartPose(s.ct, st);
      if (s.bt) for (const b of s.bt) this.applyBoatRow(b, st);
    }
    // события раньше списка волков: `k` должен найти волка, которого в этом же кадре уже нет в списке
    if (s.e) for (const e of s.e) this.applyEvent(e, now);
    if (st !== null) this.applyWolves(s.w, st);
    if (s.g) this.applyGuards(s.g);
    if (s.fx) this.applyIsleFoxes(s.fx);
    if (s.cm) this.applyCave(s.cm, now);
    if (s.bs) this.applyBeast(s.bs, now);
    else if (this.beast && !this.beast.dyingAt) this.beast = null;
    if (s.ck) this.applyCamps(s.ck, now);
  }

  private applyNavRow(row: number[], st: number) {
    this.navTrack.push(st, row);
    const sh = this.ship;
    if (sh.launch !== 2) return;
    const was = sh.nav.helm;
    applyNavFlags(sh.nav, row[7], row[8]);
    if (was !== sh.nav.helm) this.navTick++;
    if (navAtBerth(sh.nav)) {
      this.clearDeck();
      const key = this.deckModeOf(sh);
      if (key !== this.deckKey) this.walk = this.walkFor(this.gateOpen);
    }
    this.deckKey = this.deckModeOf(sh);
  }
  /** Растёт, когда меняется рулевой: HUD обновляется. */
  navTick = 0;
  /** Растёт при ударе корпуса о берег (событие `Sk`): звук. */
  shipBumpAt = 0;
  private deckKey = 0;

  private applyDeckRows(rows: number[][], st: number) {
    const seen = new Set<number>();
    for (const r of rows) {
      const p = this.players[r[0]];
      if (!p) continue;
      seen.add(r[0]);
      const lv = r[1] / 10;
      const lu = r[2] / 10;
      if (!p.deck) {
        p.deck = true;
        p.dtrack = new Track();
        p.lv = lv;
        p.lu = lu;
        p.dtrack.push(-1e12, lv, lu, false);
      }
      p.slv = lv;
      p.slu = lu;
      if (p.slot !== this.you) p.dtrack.push(st, lv, lu, true);
    }
    for (const p of this.players) if (p?.deck && !seen.has(p.slot)) p.deck = false;
  }

  private applyCamps(rows: (number | string)[][], now: number) {
    const old = new Map(this.camps.map((c) => [c.id, c]));
    this.camps = rows.map((r) => {
      const id = Number(r[0]);
      const prev = old.get(id);
      const lit = Number(r[3]) === 1;
      return {
        id,
        x: Number(r[1]),
        y: Number(r[2]),
        lit,
        fuel: Number(r[4]),
        pot: Number(r[5]) === 1,
        recipe: Number(r[6]),
        cookMs: Number(r[7]),
        ready: String(r[8] ?? ""),
        syncAt: now,
        litAt: prev ? (lit && !prev.lit ? now : prev.litAt) : lit ? now : -1e9,
        doneAt: prev?.doneAt ?? -1e9,
      };
    });
  }

  /** Оставшееся топливо костра (мс): считается от последней сверки, только пока горит. */
  campFuel(c: CampView, now: number): number {
    return c.lit ? Math.max(0, c.fuel - (now - c.syncAt)) : c.fuel;
  }

  /** Прогресс варки (мс): идёт только пока огонь горит и (если нужен) стоит казан. */
  campCookMs(c: CampView, now: number): number {
    const rc = RECIPES[c.recipe];
    if (!rc) return 0;
    const running = c.lit && c.fuel - (now - c.syncAt) > 0 && (!rc.needsPot || c.pot);
    return Math.min(rc.ms, c.cookMs + (running ? now - c.syncAt : 0));
  }

  /** Идёт ли варка прямо сейчас (огонь горит, казан на месте). */
  campCooking(c: CampView, now: number): boolean {
    const rc = RECIPES[c.recipe];
    return !!rc && c.lit && this.campFuel(c, now) > 0 && (!rc.needsPot || c.pot);
  }

  weatherGroundAt(x: number, y: number) {
    return insideRects(x, y, this.walk);
  }

  bellAction(now: number) {
    const p = this.me, site = SITES[TOWNHALL_SITE];
    if (!p?.online || p.hp <= 0 || p.boat || p.cart || p.flying || this.myZone >= 0 || !this.sites[TOWNHALL_SITE]?.built) return null;
    if (Math.hypot(p.x - site.x, p.y - site.y) > reachOf(site) + 20) return null;
    return { ready: this.srvNow(now) >= this.bellReadyAt };
  }

  private setAct(slot: number, k: number, tune: number, age: number, now: number) {
    const p = this.players[slot];
    if (p) p.act = k ? { k, tune, start: now - age } : undefined;
  }

  private setSwing(slot: number, amp: number, now: number) {
    const p = this.players[slot];
    if (!p) return;
    p.swingStart ??= now;
    p.amp = amp;
  }

  private setCarpet(row: number[] | undefined, now: number) {
    if (!row || !row[6]) {
      // сошли с ковра: ставим своих там, где сервер
      const c = this.carpet;
      this.carpet = null;
      if (c) for (const slot of [c.owner, c.guest]) {
        const p = this.players[slot];
        if (p) { p.x = p.tx; p.y = p.ty; }
      }
      return;
    }
    const [owner, guest, pilot, x, y, deg, phase, left, ask] = row;
    const old = this.carpet;
    // пассажир сошёл, а ковёр остался: ставим его там, где сервер
    if (old && old.guest >= 0 && old.guest !== guest) {
      const p = this.players[old.guest];
      if (p) { p.x = p.tx; p.y = p.ty; }
    }
    this.carpet = {
      owner, guest, pilot, tx: x, ty: y, x: old && old.phase > 1 ? old.x : x, y: old && old.phase > 1 ? old.y : y, ang: (deg * Math.PI) / 180, phase, left, at: now,
      since: old && old.phase === phase ? old.since : now, ask: !!ask,
    };
  }

  /** Пассажир ковра (после взлёта): двигается только вместе с ковром. */
  riding(slot: number) {
    const c = this.carpet;
    return !!c && c.phase > 0 && (c.owner === slot || c.guest === slot);
  }

  /** Что сейчас можно сделать с качелями. */
  swingActions() {
    const p = this.me;
    if (!p?.online || p.hp <= 0 || p.boat || p.cart || p.flying || this.myZone >= 0) return null;
    const near = this.swings.find(q => Math.hypot(p.x - q.x, p.y - q.y) <= SWING.reach);
    const seated = p.sit <= -SWING_SIT;
    const free = !!near && !this.players.some(q => q?.online && q.sit === -(SWING_SIT + near.id));
    const owned = hasFun(p.own ?? 0, "swing");
    return { near: near?.id ?? 0, seated, free, amp: p.amp ?? 1, owned, build: owned && !p.sit && this.swings.length < SWING.max && this.canPay([["w", SWING.cost]]), placement: this.swingPlacement };
  }

  benchActions() {
    const p = this.me;
    if (!p?.online || p.hp <= 0 || p.boat || p.cart || p.flying || this.myZone >= 0) return null;
    const near = this.benches.find(b => Math.hypot(p.x - b.x, p.y - b.y) <= BENCH.reach);
    const seated = p.sit < 0 && p.sit > -SWING_SIT;
    const free = !!near && !this.players.some(q => q?.online && q.sit === -near.id);
    const unlocked = this.sites[SITES.findIndex(s => s.type === "sawmill")]?.built ?? false;
    const build = unlocked && !p.sit && this.benches.length < BENCH.max && this.canPay([["w", BENCH.cost]]);
    return { near: near?.id ?? 0, seated, free, unlocked, build, placement: this.benchPlacement };
  }

  private campNearId = 0;

  /** Ближайший костёр, до которого достаёт овечка (с гистерезисом против дрожания на границе), или null. */
  nearCamp(): CampView | null {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat || p.cart) return null;
    const cur = this.camps.find((c) => c.id === this.campNearId);
    if (cur && Math.hypot(cur.x - p.x, cur.y - p.y) <= CAMP.reach + 14) return cur;
    let best: CampView | null = null;
    let bd = CAMP.reach - 8;
    for (const c of this.camps) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d <= bd) {
        bd = d;
        best = c;
      }
    }
    this.campNearId = best?.id ?? 0;
    return best;
  }

  /** Можно ли построить костёр: хватает ресурсов на складе и не достигнут предел. */
  campBuildState(): "ok" | "poor" | "cap" {
    if (this.camps.length >= CAMP.max) return "cap";
    if (!this.canPay(Object.entries(CAMP.cost))) return "poor";
    return "ok";
  }

  private applyBeast(r: number[], now: number) {
    const b = this.beast;
    const ang = (r[7] * Math.PI) / 180;
    if (b && b.id === r[0]) {
      b.tx = r[2];
      b.ty = r[3];
      b.hp = r[4];
      b.maxHp = r[5];
      b.phase = r[6];
      b.ang = ang;
      b.engaged = r[8] === 1;
      b.wards = r[9] ?? 0;
    } else this.beast = { id: r[0], type: r[1] === 4 ? 4 : r[1] === 3 ? 3 : r[1] === 2 ? 2 : r[1] === 1 ? 1 : 0, x: r[2], y: r[3], tx: r[2], ty: r[3], hp: r[4], maxHp: r[5], phase: r[6], ang, engaged: r[8] === 1, wards: r[9] ?? 0, atk: null, hitAt: -1e9, phaseAt: -1e9, bornAt: now, dyingAt: 0, walk: 0 };
  }

  private applyCartPose(pose: CartPose, st: number): CartView {
    const [x, y, degrees, moving] = pose;
    const ang = degrees * Math.PI / 180;
    const cart = this.cart ??= { x, y, ang, sang: ang, pose, track: new Track(), cargo: "", level: 1, roll: 0, moving: false, localDriver: false, v: 0, pace: 0 };
    cart.pose = pose;
    cart.track.push(st, x, y, moving === 1);
    return cart;
  }

  private applyIsleFoxes(rows: number[][]) {
    const seen = new Set<number>();
    for (const r of rows) {
      seen.add(r[0]);
      const f = this.isleFoxes.get(r[0]);
      if (f) {
        f.tx = r[2];
        f.ty = r[3];
        f.hp = r[4];
        f.target = r[5];
      } else this.isleFoxes.set(r[0], { id: r[0], kind: r[1], x: r[2], y: r[3], tx: r[2], ty: r[3], hp: r[4], target: r[5], hitAt: -1e9, hurtAt: -1e9, ang: 0 });
    }
    for (const id of [...this.isleFoxes.keys()]) if (!seen.has(id)) this.isleFoxes.delete(id);
  }

  private cleanZoneRow(zone: number, raw: unknown): ZoneState {
    const def = INTERIORS[zone];
    const a = Array.isArray(raw) ? raw : [];
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : 0);
    let open = (num(a[0]) & ((1 << def.sections.length) - 1)) | 1 | (def.needs === "gateOpen" ? num(a[0]) & 2 : 0);
    for (let i = 1; i < def.sections.length; i++) if (((open >> i) & 1) && !((open >> (i - 1)) & 1)) open &= ~(1 << i);
    return [open, num(a[1]) & ((1 << def.points.length) - 1)];
  }

  private applyCave(rows: number[][], now: number) {
    const seen = new Set<number>();
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < 7) continue;
      seen.add(r[0]);
      const m = this.caveMobs.get(r[0]);
      if (m) {
        m.tx = r[2];
        m.ty = r[3];
        m.hp = r[4];
        m.maxHp = Math.max(m.maxHp ?? 0, r[4]);
        m.ang = (r[5] * Math.PI) / 180;
        if (r[6] === 1 && m.mode !== 1) {
          m.windAt = now;
          if (m.kind === 4) this.onBeastSfx?.("cubGrowl", m.x, m.y);
        }
        m.mode = r[6];
      } else this.caveMobs.set(r[0], { id: r[0], kind: r[1] >= 0 && r[1] <= 6 ? r[1] : 0, x: r[2], y: r[3], tx: r[2], ty: r[3], hp: r[4], ang: (r[5] * Math.PI) / 180, mode: r[6], hitAt: -1e9, biteAt: -1e9, swoopAt: -1e9, walk: 0, maxHp: r[4], windAt: now, bornAt: now });
    }
    for (const id of [...this.caveMobs.keys()]) if (!seen.has(id)) this.caveMobs.delete(id);
  }

  templeReserve = 0;
  guardianWave: { x: number; y: number; at: number; ang: number } | null = null;

  // ---- секретная ветка «Алмазные врата»
  /** Найденные ключи, вставленные в гнёзда (биты 1 дерево, 2 река, 4 камень) и флаги (1 открыты, 2 осмотрены, 4 хранитель побеждён, 8 сундук вскрыт). */
  secret = { k: 0, i: 0, f: 0 };
  /** Анимации (время `now`, мс): открытие врат, вставка ключей по битам, удары по объектам, ключ над овечкой. */
  secretFx: SecretFx = { openAt: 0, putAt: {}, hit: {}, key: null, lootAt: 0, winAt: 0 };
  get secretOpen(): boolean {
    return (this.secret.f & 1) !== 0;
  }
  get secretMet(): boolean {
    return (this.secret.f & 2) !== 0 || this.secret.k > 0;
  }
  get secretWon(): boolean {
    return (this.secret.f & 4) !== 0;
  }
  get secretClaimed(): boolean {
    return (this.secret.f & 8) !== 0;
  }
  /** Число найденных ключей (0..3) и вставленных в гнёзда. */
  keysFound(): number {
    return [1, 2, 4].filter((b) => this.secret.k & b).length;
  }
  keysPlaced(): number {
    return [1, 2, 4].filter((b) => this.secret.i & b).length;
  }
  /** Кнопка врат: осмотреть (первый раз), вставить найденный ключ, войти (открыты). Нет - рядом нет врат. */
  gateButton(): "look" | "put" | null {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat || p.cart || p.flying || interiorAt(p.x, p.y) >= 0) return null;
    if (Math.hypot(p.x - SECRET.gate.x, p.y - SECRET.gate.y) > SECRET.reach + SECRET.gate.r) return null;
    if (this.secretOpen) return null;
    if (this.secret.k & ~this.secret.i) return "put";
    return this.secretMet ? null : "look";
  }
  /** Врата рядом (панель прогресса). */
  nearGate(): boolean {
    const p = this.me;
    return !!p && p.hp > 0 && !p.boat && interiorAt(p.x, p.y) < 0 && Math.hypot(p.x - SECRET.gate.x, p.y - SECRET.gate.y) <= SECRET.reach + SECRET.gate.r + 60;
  }
  guardianCracks: { x: number; y: number; until: number }[] = [];
  guardianRocks: { x: number; y: number; until: number }[] = [];

  get ancientCrown(): boolean {
    return this.pointSeen(TEMPLE_ZONE, TEMPLE_CROWN_POINT);
  }

  /** Глава 10: вехи и упоминания на карте неизведанных земель (сервер шлёт при каждом изменении). */
  ex: ExState = { ms: 0, m: 0 };
  /** Корабль на стапеле (разобранная строка `ex.sh`): этап, прогресс, спуск. */
  ship: ShipView = parseShip(undefined, 0);
  dinghy: DinghyView = { open: false, stage: 0, out: false, sd: [0, 0, 0, 0] };
  /** Когда шлюпку начали спускать (локально) и шлюпка, которую сейчас поднимают на борт. */
  dinghyDownAt = -1e9;
  dinghyUp: { boat: BoatView; at: number } | null = null;

  /** Лодка-призрак в точке: для шлюпки на балках у борта. */
  ghostBoat(x: number, y: number, ang: number): BoatView {
    return this.makeBoat(DINGHY.id, x, y, (ang * 180) / Math.PI);
  }

  gear = { suit: false, spears: 0, hooked: false };
  /** Огненные стрелы против пиратов и трофейный корабль. */
  flames = 0;
  trophy: TrophyView | null = null;
  /** Плавное положение трофея для рисунка и палубы. */
  trophyPos = { x: 0, y: 0, h: 0 };

  setTrophy(next: TrophyView | null) {
    if (next && !this.trophy) this.trophyPos = { x: next.x, y: next.y, h: next.h };
    this.trophy = next;
  }

  /** Овечка на палубе трофея: её место в локальных координатах корабля. */
  trophyHand(slot: number) {
    return this.trophy?.crew.find((c) => c.slot === slot) ?? null;
  }

  trophyButtons(): TrophyAction[] {
    const me = this.me;
    if (!me?.online || me.hp <= 0 || this.ex.cp) return [];
    return trophyActions(this.trophy, me, this.navNow, this.boatById(DINGHY.id) ?? null, DINGHY.id);
  }
  readonly pirates = new PirateScene();

  /** Кнопки пиратского боя. */
  pirateButtons(): PirateAction[] {
    const me = this.me;
    if (!me?.online || me.hp <= 0 || this.ex.cp) return [];
    return pirateActions(this.pirates, performance.now(), me, this.navNow, this.flames, DINGHY.id);
  }

  /** Лагерь пиратов (плен). */
  readonly camp = new CampScene();

  campButtons(): CampAction[] {
    return this.ex.cp ? campActions(this.camp.row, this.you) : [];
  }

  /** Подводная сцена (спасение и кальмар). */
  readonly sea = new DiveScene();

  /** Кнопки моря: под водой - действия пловца, на палубе и в шлюпке - нырнуть и лебёдка. */
  seaActions(): SeaAction[] {
    if (this.ex.cp) return [];
    const me = this.me;
    if (!me?.online || me.hp <= 0) return [];
    const now = performance.now();
    if (this.sea.inWater(me.slot, now)) return this.sea.actions(me.slot, now);
    const sq = this.ex.sq ?? 0;
    const out: SeaAction[] = [];
    if (sq === 2 && me.deck && this.sea.rescueNow(now)) out.push("dive");
    const nearWreck = Math.hypot(this.navNow.x - WRECK_ZONE.x, this.navNow.y - WRECK_ZONE.y) <= WRECK_ZONE.r;
    if ((sq === 5 || sq === 6) && me.boat > 0 && me.boatId === DINGHY.id && this.gear.suit && nearWreck) out.push("plunge");
    if (sq === 6 && this.gear.hooked && me.deck) out.push("winch");
    return out;
  }

  /** Действия со шлюпкой, доступные своему игроку (те же условия, что у сервера). */
  dinghyActions(): DinghyAction[] {
    if (this.shipLost) return [];
    if (this.ex.cp) return [];
    if (this.trophyHand(this.you)) return [];
    if (this.pirates.boarder(this.you, performance.now())) return [];
    if (this.sea.inWater(this.you, performance.now())) return [];
    const me = this.me;
    const d = this.dinghy;
    if (!me?.online || me.hp <= 0 || !d.open || d.stage < DINGHY.stages.length || this.ship.launch !== 2) return [];
    const L = DINGHY.ladder;
    const nv = this.navNow;
    const atLadder = (side: number) => !!me.deck && Math.hypot(me.lv - L.v * side, me.lu - L.u) <= L.reach;
    const boat = this.boatById(DINGHY.id);
    if (!boat) return !this.ship.nav.moored && this.ship.nav.anchorWant && nv.aK >= 0.98 && Math.abs(nv.v) <= DINGHY.stillV && (atLadder(1) || atLadder(-1)) ? ["lower"] : [];
    if (performance.now() - this.dinghyDownAt < DINGHY.lowerMs) return [];
    const side = worldToDeck(nv.x, nv.y, nv.h, boat.x, boat.y)[0] < 0 ? -1 : 1;
    const [lx, ly] = deckToWorld(nv.x, nv.y, nv.h, (SHIP.beam / 2 + L.off) * side, L.u);
    if (Math.hypot(boat.x - lx, boat.y - ly) > L.reach) return [];
    if (me.boat) return me.boatId === DINGHY.id ? ["ladder"] : [];
    if (!atLadder(side)) return [];
    const crew = this.players.filter((p) => p?.online && p.boat && p.boatId === DINGHY.id).length;
    return crew === 0 ? ["board", "hoist"] : crew < 2 ? ["board"] : [];
  }
  /** Верфь бухты (разобранная строка `ex.y`): прогресс текущей партии, готово у верфи, склад верфи, очередь. */
  yard: YardView = { p: 0, ready: [0, 0, 0, 0], depot: [0, 0, 0, 0], queue: [], at: 0 };
  private hedged: { from: Rect[]; to: Rect[] } | null = null;
  /** Где ходит своя овечка: перед праздничной изгородью - не ближе HEDGE_IN (зеркало playerWalk сервера). */
  private playerWalk(x: number, y: number): Rect[] {
    if (!this.winter.on("festive")) return this.walk;
    if (this.hedged?.from !== this.walk) this.hedged = { from: this.walk, to: hedgeWalk(this.walk, this.chapter, !!this.sites[DOCK_SITE]?.built) };
    return insideRects(x, y, this.hedged.to) ? this.hedged.to : this.walk;
  }

  private walkFor(gate: boolean): Rect[] {
    return walkRects(this.chapter, !!this.sites[DOCK_SITE]?.built, gate, this.zones, !!this.sites[BIGPIER_SITE]?.built, this.ship.stage >= 1 && this.ship.launch === 0, this.deckModeOf(this.ship)).concat(this.winter.walk(PLAYER_BORDER));
  }

  /** Проходимость корабля в мире: 0 - нет (на ходу или не на воде), 1 - у причала при поднятом трапе, 2 - трап опущен (как `shipDeckMode` сервера). */
  private deckModeOf(sh: ShipView): 0 | 1 | 2 {
    if (sh.launch !== 2 || !navAtBerth(sh.nav)) return 0;
    return sh.nav.gwDown ? 2 : 1;
  }

  /** Ход корабля: отсчёты с сервера и поза на момент показа (обновляется в `update`). */
  navTrack = new NavTrack();
  get navNow(): NavNow {
    return this.navTrack.r;
  }

  /** Все игроки сходят на сушу (корабль у причала). */
  private clearDeck() {
    for (const p of this.players) if (p?.deck) p.deck = false;
  }

  /**
   * Управление кораблём для интерфейса: null, если игрок не у корабля. Всё считается так же, как проверяет сервер (рулевое - только у штурвала,
   * трап - с палубы у штурвала или с причала у трапа), а отказ сервера всё равно приходит текстом.
   */
  shipControls(): ShipControls | null {
    if (this.shipLost) return null;
    if (this.ex.cp) return null;
    if (this.trophyHand(this.you)) return null;
    if (this.sea.inWater(this.you, performance.now())) return null;
    const me = this.me;
    const sh = this.ship;
    if (!me?.online || me.hp <= 0 || sh.launch !== 2 || me.boat || me.cart) return null;
    const nav = sh.nav;
    const D = SHIP.nav;
    let pos: [number, number] | null = null;
    if (me.deck) pos = [me.lv, me.lu];
    else if (navAtBerth(nav) && insideRects(me.x, me.y, shipDeckRects(false))) pos = worldToDeck(BERTH.x, BERTH.y, BERTH.h, me.x, me.y);
    const R = SHIP.deck.ramp;
    const nearRamp = navAtBerth(nav) && Math.hypot(me.x - (R.x0 + R.x1) / 2, me.y - (SHIP.berth.y0 + R.u)) <= 110;
    if (!pos && !nearRamp) return null;
    const nearHelm = !!pos && Math.hypot(pos[0] - D.helm.v, pos[1] - D.helm.u) <= D.helmReach;
    const helming = nav.helm === me.slot;
    const nv = this.navNow;
    const helmName = nav.helm >= 0 && !helming ? (this.players[nav.helm]?.name ?? "") : "";
    const partner = this.players.some((p) => p && p.slot !== me.slot && p.online && p.hp > 0 && (p.deck || (navAtBerth(nav) && insideRects(p.x, p.y, shipDeckRects(false)))));
    const canDock = !nav.moored && !nav.docking && Math.hypot(nv.x - BERTH.x, nv.y - BERTH.y) <= D.dockReach;
    const rowing = !nav.moored && !nav.docking && !nav.anchorWant && !nav.sailWant && nv.sK < 0.02 && nv.aK < 0.02;
    return { nearHelm, helming, helmName, partner, moored: nav.moored, docking: nav.docking, anchor: nav.anchorWant, sail: nav.sailWant, gw: nav.gwWant, gwDown: nav.gwDown, canDock, phase: nav.phase, thrust: nav.thrust, rowing, nearRamp, helmFor: this.helmPass > this.lastNow };
  }

  /** Расширенный обзор камеры: я рулевой, или на палубе во время шторма. */
  wideView(): boolean {
    const me = this.me;
    if (!me?.online || me.hp <= 0 || this.ship.launch !== 2) return false;
    return this.ship.nav.helm === me.slot || (!!this.storm && !!me.deck);
  }

  /** Вечер прощания: на 39 главе до сбора всех сумерки держатся, чтобы сцена у причала читалась как вечер. */
  eveningK(): number {
    return this.chapter === 39 && !this.hasMs(MS.farewell) && this.off !== null ? 0.55 : 0;
  }

  /** Кнопки трюма, ремонта и вечера прощания: считаем так же, как проверяет сервер (близость к кораблю/причалу), отказ всё равно придёт текстом. */
  voyageControls(): VoyageControls | null {
    if (this.shipLost) return null;
    if (this.ex.cp) return null;
    if (this.trophyHand(this.you)) return null;
    if (this.sea.inWater(this.you, performance.now())) return null;
    const me = this.me;
    const ch = this.chapter;
    if (!me?.online || me.hp <= 0 || me.boat || me.cart || ch < 37 || ch > 39 || this.ship.launch !== 2) return null;
    const nv = this.navNow;
    const nearShip = me.deck || Math.hypot(me.x - nv.x, me.y - nv.y) <= HOLD_REACH + SHIP.len / 2;
    const nearBerth = me.deck || Math.hypot(me.x - BERTH.x, me.y - BERTH.y) <= FAREWELL_REACH + SHIP.len / 2;
    const incomplete = HOLD_KEYS.some((k) => this.holdOf(k) < this.holdNeed(k));
    const load = nearShip && incomplete;
    const fix = ch === 38 && this.hasMs(MS.back) && !this.hasMs(MS.fix2) && nearShip;
    const ready = ch === 39 && !this.hasMs(MS.farewell) && nearBerth;
    if (!load && !fix && !ready) return null;
    return { load, fix, ready, meReady: this.meReady, readyN: this.ex.r?.length ?? 0, readyTotal: this.ex.rn ?? 0 };
  }

  /** Штурвал передан напарнику: до какого момента он ждёт (локально, мс). */
  helmPass = 0;

  /** Игрок на палубе идущего корабля: рулевой стоит у штурвала. */
  get helmsman(): number {
    return this.ship.launch === 2 ? this.ship.nav.helm : -1;
  }
  hasMs(id: number): boolean {
    return ((this.ex.ms >> id) & 1) === 1;
  }
  /** Начало сцены отплытия по локальным часам (null - сцены нет). */
  finaleAt: number | null = null;
  /** Сколько мс идёт сцена отплытия (null - не идёт). */
  finaleElapsed(now: number): number | null {
    return this.finaleAt === null ? null : Math.max(0, now - this.finaleAt);
  }
  /** Груз в трюме по коду. */
  holdOf(code: string): number {
    const i = (HOLD_KEYS as readonly string[]).indexOf(code);
    return i >= 0 ? (this.ex.h?.[i] ?? 0) : 0;
  }
  /** Нужное количество груза с поправкой на одиночную игру. */
  holdNeed(code: string): number {
    return scaled(HOLD_NEEDS[code as HoldKey] ?? 0, this.solo);
  }
  /** Свой слот отмечен готовым к вечеру прощания. */
  get meReady(): boolean {
    return !!this.ex.r?.includes(this.you);
  }
  /** Пройден ли буй `i` испытания. */
  buoyDone(i: number): boolean {
    return ((this.ex.t ?? 0) >> i & 1) === 1;
  }
  /** Шаг маршрута «затонувший корабль» (`ex.sq`); -1 - состояние сервера ещё не получено. */
  get seaStep(): number {
    return this.off === null ? -1 : (this.ex.sq ?? 0);
  }

  /** Маршрут пиратов (`ex.pq`) и плен (`ex.cp`); -1 - состояние сервера ещё не получено. */
  get pirateStep(): number {
    return this.off === null ? -1 : (this.ex.pq ?? 0);
  }

  /** Корабль разбит штормом (веха `ISLE.storm`); -1 - состояние сервера ещё не получено. */
  get wrecked(): number {
    return this.off === null ? -1 : this.hasMs(ISLE.storm) ? 1 : 0;
  }

  /** «Горизонт» разбит: ни у причала, ни в море его больше нет (новый корабль зарабатывают в кафе). Трофея это не касается. */
  get shipLost(): boolean {
    return this.ex.sw === 1;
  }

  /** Кроличий корабль после главы 12: кто на борту, когда и на сколько отплыл, сколько раз мы приплыли на глазах. */
  rabbit = { mask: 0, from: 0, ms: 0 };
  /** Когда финиширует кролик-соперник в гонке (часы performance.now); 0 - забега не видели. */
  rabbitRace = 0;
  ferried = 0;
  /** Головоломки Варрена, пока идут главы норы. */
  warren: WarrenRow | null = null;

  get inMaze(): boolean {
    return !!this.warren && this.you >= 0 && !!(this.warren.inside & (1 << this.you));
  }

  trials: TrialRow | null = null;
  /** Кафе: целиком приходит событием `cf` при изменении. */
  cafe: CafeState | null = null;

  /** Кто сейчас в кафе (маска слотов): своя карта, узнаётся по координатам. */
  cafeMask(): number {
    const { origin, w, h } = CAFE_LAYOUT;
    return this.players.reduce((m, p) => (p?.online && p.x >= origin.x && p.x <= origin.x + w && p.y >= origin.y && p.y <= origin.y + h ? m | (1 << p.slot) : m), 0);
  }

  kitchen: Kitchen | null = null;

  /** Дверь в норе, кухня и зал, отплытие домой. */
  cafeButtons(): CafeAction[] {
    const me = this.me;
    const k = this.kitchen;
    if (!k || !me || me.hp <= 0) return [];
    // пока идут главы самой норы, домой не отплыть
    // разбитый «Горизонт» не в счёт; прежний целый корабль старых сохранений годится
    const canSail = this.chapter > 60 && this.ex.sw !== 1;
    // от родного причала к кафе - с палубы своего корабля (сервер откажет, если сюжет куда-то ведёт)
    const sh = this.ship;
    if (canSail && sh.launch === 2 && navAtBerth(sh.nav) && !me.boat && (me.deck || insideRects(me.x, me.y, shipDeckRects(false)))) return ["visit"];
    if (this.cafeMask() & (1 << this.you)) return cafeActions(k, this.cafe, this.you, me.x - CAFE_LAYOUT.origin.x, me.y - CAFE_LAYOUT.origin.y, canSail);
    if (interiorAt(me.x, me.y) !== WARREN_ZONE) return [];
    const out: CafeAction[] = [];
    if (Math.hypot(me.x - CAFE_LAYOUT.door[0], me.y - CAFE_LAYOUT.door[1]) <= CAFE_LAYOUT.reach + 20) out.push("enter");
    if (canSail && this.cafe?.bought) out.push("sail");
    return out;
  }

  applyCafe(m: unknown, now: number) {
    this.cafe = parseCafe(m, now) ?? this.cafe;
  }

  /** Выбранный подозреваемый: второй кнопкой называют улику. */
  accusePick = "";

  /** Своя овечка в месте с видом сверху (кафе, лабиринт, трасса): другой ввод, без миникарты. */
  get flatView(): boolean {
    return this.inMaze || this.inRace || !!(this.cafeMask() & (1 << this.you));
  }

  get inRace(): boolean {
    return !!this.trials && this.you >= 0 && !!(this.trials.inside & (1 << this.you));
  }

  trialButtons(): TrialAction[] {
    const me = this.me;
    const t = this.trials;
    if (!t || !me || me.hp <= 0) return [];
    if (!this.inRace && interiorAt(me.x, me.y) !== WARREN_ZONE) return [];
    const def = INTERIORS[WARREN_ZONE];
    const out = trialActions(t, this.you, me.x, me.y, (id) => this.pointSeen(WARREN_ZONE, id), (s) => this.zoneOpen(WARREN_ZONE, s), def.points[23], this.accusePick);
    if (!out.some((a) => a.startsWith("evidence:"))) {
      // отошёл от доски обвинения - выбор забыт
      if (!out.some((a) => a.startsWith("suspect:"))) this.accusePick = "";
    }
    return out;
  }

  bog: BogState | null = null;
  bogFrame: BogFrame | null = null;
  /** События болота для звука: забирает `SwampSound`. */
  bogFx: string[] = [];

  deep: DeepState | null = null;
  deepFrame: DeepFrame | null = null;
  /** Круги Левиафана: броски и разряды. */
  deepMarks: { kind: "lunge" | "shock"; x: number; y: number; at: number }[] = [];
  /** Когда пела раковина (по номеру) - для свечения. */
  deepSung: number[] = [];
  deepFx: [string, number][] = [];
  /** Подпись «без расхода» для овечек с морским даром (переводит компонент). */
  giftLabel = "";

  deepButtons(): DeepAction[] {
    const me = this.me;
    if (!this.deep || !me || me.hp <= 0 || interiorAt(me.x, me.y) !== DEEP_ZONE) return [];
    return deepActions(this.deep, { slot: this.you, x: me.x, y: me.y }, (id) => this.pointSeen(DEEP_ZONE, id));
  }

  oath: OathState | null = null;
  oathFrame: OathFrame | null = null;
  /** Круги корней Стража: где и когда ударят. */
  oathRoots: { x: number; y: number; at: number }[] = [];
  /** Когда объявили затопление половины арены. */
  oathFloodAt = 0;
  oathFx: string[] = [];

  oathButtons(): OathAction[] {
    const me = this.me;
    if (!this.oath || !me || me.hp <= 0 || interiorAt(me.x, me.y) !== OATH_ZONE) return [];
    return oathActions(this.oath, { slot: this.you, x: me.x, y: me.y }, (id) => this.pointSeen(OATH_ZONE, id));
  }

  bogButtons(): BogAction[] {
    const me = this.me;
    if (!this.bog || !me || me.hp <= 0 || interiorAt(me.x, me.y) !== SWAMP_ZONE) return [];
    const others = this.players.flatMap((p, slot) => (p?.online ? [{ slot, x: p.x, y: p.y }] : []));
    return bogActions(this.bog, { slot: this.you, x: me.x, y: me.y, hp: me.hp, maxHp: MAX_HP }, others, (id) => this.pointSeen(SWAMP_ZONE, id));
  }

  warrenButtons(): WarrenAction[] {
    const me = this.me;
    const w = this.warren;
    if (!w || !me || me.hp <= 0) return [];
    if (!this.inMaze && interiorAt(me.x, me.y) !== WARREN_ZONE) return [];
    const map = INTERIORS[WARREN_ZONE].points[3];
    const nearMap = this.zoneOpen(WARREN_ZONE, map.section) && Math.hypot(me.x - map.x, me.y - map.y) <= map.r + INTERIORS[WARREN_ZONE].reach;
    return warrenActions(w, this.you, me.x, me.y, this.pointSeen(WARREN_ZONE, 0), this.pointSeen(WARREN_ZONE, 5), nearMap);
  }

  rabbitAboard(slot: number): boolean {
    return this.myZone === ISLE.zone && ((this.rabbit.mask >> slot) & 1) === 1;
  }

  get captive(): number {
    return this.off === null ? -1 : (this.ex.cp ?? 0);
  }

  applyEx(m: Partial<ExState> | null | undefined, now = 0) {
    this.ex = {
      ms: m?.ms ?? 0,
      m: m?.m ?? 0,
      y: Array.isArray(m?.y) ? m!.y : undefined,
      sh: Array.isArray(m?.sh) ? m!.sh : undefined,
      sd: Array.isArray(m?.sd) ? m!.sd : undefined,
      dg: Array.isArray(m?.dg) ? m!.dg : undefined,
      gr: Array.isArray(m?.gr) ? m!.gr : undefined,
      pf: Array.isArray(m?.pf) ? m!.pf : undefined,
      tr: Array.isArray(m?.tr) ? m!.tr : undefined,
      h: Array.isArray(m?.h) ? m!.h : undefined,
      t: typeof m?.t === "number" ? m.t : undefined,
      r: Array.isArray(m?.r) ? m!.r : undefined,
      rn: typeof m?.rn === "number" ? m.rn : undefined,
      fn: typeof m?.fn === "number" && m.fn >= 0 ? m.fn : undefined,
      d: typeof m?.d === "number" && m.d >= 0 ? m.d : undefined,
      rt: typeof m?.rt === "number" && m.rt >= 0 ? m.rt : undefined,
      sq: typeof m?.sq === "number" && m.sq > 0 ? m.sq : undefined,
      pq: typeof m?.pq === "number" && m.pq > 0 ? m.pq : undefined,
      po: typeof m?.po === "number" && m.po > 0 ? m.po : undefined,
      cp: m?.cp === 1 ? 1 : undefined,
      sw: m?.sw === 1 ? 1 : undefined,
      sg: m?.sg === 1 ? 1 : undefined,
      iv: m?.iv === 1 ? 1 : undefined,
      nx: m?.nx === 1 ? 1 : undefined,
      wp: Array.isArray(m?.wp) ? m!.wp : undefined,
      wq: Array.isArray(m?.wq) ? m!.wq : undefined,
      cr: Array.isArray(m?.cr) ? m!.cr : undefined,
      cs: Array.isArray(m?.cs) ? m!.cs : undefined,
    };
    this.deep = parseDeep(m?.deep);
    if (!this.deep) {
      this.deepFrame = null;
      this.deepMarks = [];
    }
    this.oath = parseOath(m?.oath);
    if (!this.oath) {
      this.oathFrame = null;
      this.oathRoots = [];
    }
    this.bog = parseBog(m?.bog, now);
    if (!this.bog) this.bogFrame = null;
    this.finaleAt = this.ex.fn === undefined ? null : now - this.ex.fn;
    this.warren = this.ex.wp ? parseWarren(this.ex.wp) : null;
    this.trials = this.ex.wq ? parseTrials(this.ex.wq) : null;
    this.kitchen = this.ex.cr ? parseKitchen(this.ex.cr, this.ex.cs ?? []) : null;
    this.yard = parseYard(this.ex.y, now);
    const walkKey = (sh: ShipView) => (sh.stage >= 1 && sh.launch === 0 ? 1 : 0) + this.deckModeOf(sh) * 2;
    const keyWas = walkKey(this.ship);
    this.ship = parseShip(this.ex.sh, now);
    this.ship.sd = SHIP_CODES.map((_, i) => Number(this.ex.sd?.[i]) || 0);
    this.flames = Number(this.ex.pf?.[0]) || 0;
    this.setTrophy(this.ex.tr ? parseTrophy(this.ex.tr) : null);
    const gr = this.ex.gr;
    this.gear = { suit: gr?.[0] === 1, spears: Number(gr?.[1]) || 0, hooked: gr?.[2] === 1 };
    this.sea.hooked = this.gear.hooked;
    const g = this.ex.dg;
    this.dinghy = { open: !!g, stage: Number(g?.[0]) || 0, out: g?.[1] === 1, sd: SHIP_CODES.map((_, i) => Number(g?.[i + 2]) || 0) };
    const row = this.ship.navRow;
    if (row) {
      // ход: у причала или стоит - точка из строки; на ходу позу ведут отсчёты `sn`
      // поза из `ex` нужна только пока своих отсчётов нет (вход в комнату); дальше ход ведут `sn`
      if (this.navTrack.size === 0) {
        this.navTrack.reset(row);
        this.navTrack.at(0);
      }
      if (navAtBerth(this.ship.nav)) this.clearDeck();
    } else if (this.ship.launch !== 2) this.navTrack = new NavTrack();
    if (keyWas !== walkKey(this.ship)) this.walk = this.walkFor(this.gateOpen);
  }

  /** Прогресс текущей партии верфи, мс базового времени (до рецепта): растёт между сообщениями сервера со скоростью бригады. */
  yardProgress(now: number): number {
    const head = this.yard.queue[0];
    if (!head || !this.sites[SHIPYARD_SITE]?.built) return 0;
    const rc = YARD_RECIPES[head.r];
    if (!rc) return 0;
    return Math.max(0, Math.min(rc.ms, this.yard.p + (now - this.yard.at) * this.yardRate()));
  }

  /** Скорость очереди для полосы прогресса (сервер: 1 + 0.4 * вес бригады; вес считаем по корабелам с профессией 9 в дневное время). */
  yardRate(): number {
    return 1 + YARD.speedPerCrew * this.crewWeight();
  }

  /** Вес бригады корабелов (днём, бодрые взрослые с профессией 9 при построенной верфи). */
  crewWeight(): number {
    if (!this.sites[SHIPYARD_SITE]?.built) return 0;
    let w = 0;
    for (const r of this.residents) if (r.job === SHIPWRIGHT_JOB && !r.kid && r.st === 0) w += JOBS[SHIPWRIGHT_JOB].weight;
    return w;
  }

  /** Зона, где сейчас стоит своя овечка (-1 - снаружи). */
  get myZone(): number {
    const p = this.me;
    return p ? interiorAt(p.x, p.y) : -1;
  }

  zoneOpen(zone: number, section: number): boolean {
    const z = this.zones[zone];
    return !!z && (section === 0 || ((z[0] >> section) & 1) === 1);
  }

  /** Осмотренные точки для заданий и подсказок: точка, поднявшая ещё идущий бой, не выполнена. */
  storySeen(zone: number): number {
    const seen = this.zones[zone]?.[1] ?? 0;
    return this.fight?.[0] === zone ? seen & ~(1 << this.fight[1]) : seen;
  }

  /** Точка, волны которой сейчас отбивают (null - боя нет). */
  fightPoint(zone: number): number | null {
    return this.fight?.[0] === zone ? this.fight[1] : null;
  }

  pointSeen(zone: number, point: number): boolean {
    return ((this.zones[zone]?.[1] ?? 0) >> point) & 1 ? true : false;
  }

  /**
   * Кнопка зоны: вход у входа (enter), выход у выхода (exit), осмотр точки рядом (inspect + номер). Нет - null.
   * Зеркало проверок сервера: дальность, лодка/тележка/крылья.
   */
  zoneButton(): { kind: "enter" | "exit" | "inspect"; zone: number; point: number } | null {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat) return null;
    if (this.inMaze || this.inRace) return null;
    const here = interiorAt(p.x, p.y);
    const range = STORY_RANGES[here];
    const stranded = !!range && this.chapter >= range[0] && this.chapter <= range[1];
    if (!p.cart && !p.flying) {
      // вход в зону: снаружи или (тайный архив) из зоны-родителя
      for (const d of INTERIORS) {
        if ((d.parent ?? -1) !== here) continue;
        if (this.chapter < d.chapter || (d.needs === "templeOpen" && !this.templeOpen) || (d.needs === "gateOpen" && !this.secretOpen)) continue;
        if (Math.hypot(p.x - d.entrance.x, p.y - d.entrance.y) <= d.entrance.r + d.reach) return { kind: "enter", zone: d.id, point: -1 };
      }
    }
    if (here < 0) return null;
    const def = INTERIORS[here];
    for (const pt of def.points) {
      if (!this.zoneOpen(here, pt.section) || this.pointSeen(here, pt.id)) continue;
      if (here === WARREN_ZONE && WARREN_PUZZLE_POINTS.includes(pt.id)) continue; // отмечаются головоломкой, не осмотром
      if (here === SWAMP_ZONE && BOG_POINTS.includes(pt.id)) continue;
      if (here === DEEP_ZONE && DEEP_POINTS.includes(pt.id)) continue;
      if (here === OATH_ZONE && (OATH_POINTS.includes(pt.id) || (OATH_UNDER.includes(pt.id) && !this.oath?.divers.find((d) => d.slot === this.you)?.under))) continue;
      if (pt.kind === "ward" && !((this.beast?.wards ?? 0) & (1 << (pt.id - TEMPLE_WARD_FIRST)))) continue;
      if (pt.kind === "altar" && here === 1 && !(this.beasts & TEMPLE_BOSS_BIT)) continue;
      if (pt.kind === "armor" && p.templeArmor) continue;
      if (Math.hypot(p.x - pt.x, p.y - pt.y) <= pt.r + def.reach) return { kind: "inspect", zone: here, point: pt.id };
    }
    if (!stranded && Math.hypot(p.x - def.exit.x, p.y - def.exit.y) <= def.exit.r + def.reach) return { kind: "exit", zone: here, point: -1 };
    return null;
  }

  /** Контрольная точка зоны по текущему состоянию (для подсказок). */
  zoneCheckpoint(zone: number) {
    return checkpointOf(INTERIORS[zone], this.zones[zone]?.[0] ?? 1);
  }

  /** Глава 11: данные для панели шторма и карточки «что делать». */
  isleHud(): IsleHud | null {
    const me = this.me;
    if (!me) return null;
    if (this.storm) {
      const pos = me.deck ? [me.lv, me.lu] : null;
      const tasks = this.storm.tasks.map((t) => ({ ...t, near: !!pos && Math.hypot(pos[0] - STORM_SPOTS[t.spot][0], pos[1] - STORM_SPOTS[t.spot][1]) <= STORM_REACH }));
      return { storm: { ...this.storm, tasks }, goal: null, section: 0, work: null, sea: null, fight: false };
    }
    const sea = this.seaProgress();
    if (sea !== null) return { storm: null, goal: null, section: 0, work: null, sea, fight: false };
    if (this.myZone !== ISLE.zone) return null;
    // после 50 на острове остаётся одно: идти к плоту на кроличий корабль
    if (this.chapter > ISLE.last) return { storm: null, goal: "Ship" as const, section: 9, work: null, sea: null, fight: false };
    const goal = isleGoal(this.chapter, this.storySeen(ISLE.zone));
    if (!goal) return null;
    return { storm: null, goal: goal.id, section: goal.section, work: this.isleWork.get(goal.id) ?? null, sea: null, fight: this.fightPoint(ISLE.zone) === goal.id };
  }

  /** Участок зоны, где стоит своя овечка (-1 - нигде). */
  mySection(): number {
    const p = this.me;
    const z = this.myZone;
    return p && z >= 0 ? sectionAt(INTERIORS[z], p.x, p.y) : -1;
  }

  private applyGuards(rows: number[][]) {
    this.guards = rows.map((g) => {
      const old = this.guards.find((x) => x.id === g[0]);
      return { id: g[0], x: old?.x ?? g[1], y: old?.y ?? g[2], tx: g[1], ty: g[2], hp: g[3], st: g[4], mode: g[5] ?? 0 };
    });
  }

  /** Ресурс переехал: заменяем узел целиком (исходную карту помнят травы и грибы). */
  private moveNode(i: number, x: number, y: number): boolean {
    const n = this.map.nodes[i];
    if (!n) return false;
    this.map.nodes[i] = { ...n, x, y, cleared: false };
    this.shake.delete(i);
    return true;
  }

  private nodePos(i: number) {
    return this.map.nodes[i];
  }

  /** Звук в точке мира (удар партнёра): громкость и панорама по расстоянию, считает слой звука. */
  onSfxAt?: (s: Sfx, x: number, y: number) => void;

  private startWork(p: PlayerView, kind: number, x: number, y: number, now: number) {
    const gap = now - p.workAt;
    if (gap > p.workPeriod * 1.4 + 200) p.workStart = now;
    else p.workPeriod = Math.max(250, Math.min(1500, (p.workPeriod + gap) / 2));
    p.workAt = now;
    p.workKind = kind;
    p.workX = x;
    p.workY = y;
  }

  /** Поза добычи: инструмент виден, пока идут удары (с запасом на один цикл); бой, лодка, тележка, полёт и уход от цели его убирают. */
  workPose(p: PlayerView, now: number): WorkPose | null {
    const w = this.workPoseBase(p, now);
    if (w || !this.farm?.tool || p !== this.me) return w;
    // инструмент огорода в лапах, пока игрок рядом с грядками (или держит кнопку действия)
    const kind = this.farmKindOf(this.farm.tool);
    if (!kind || p.hp <= 0 || p.boat || p.cart || p.flying || p.sit || !this.sites[GARDEN_SITE]?.built) return null;
    if (!this.farm.hold && !nearOpenBed(p.x, p.y, this.sites[GARDEN_SITE].level)) return null;
    return { kind, k: 0.12, alpha: 1, ang: p.ang };
  }

  /** Вид инструмента огорода в лапах (0 - ничего не рисуем: сбор лапами, если ножниц ещё нет). */
  private farmKindOf(tool: number): ToolKind | 0 {
    return tool === 1 ? 3 : tool === 3 ? 4 : tool === 2 ? 5 : tool === 4 && this.gtools & 4 ? 6 : 0;
  }

  private workPoseBase(p: PlayerView, now: number): WorkPose | null {
    if (!p.workKind || !p.online || p.hp <= 0 || p.boat || p.cart || p.flying || p.sit) return null;
    const hold = p.workPeriod * 1.4 + 200;
    const since = now - p.workAt;
    if (since < 0 || since > hold) return null;
    if (now - p.swingAt < 600 || now - p.shotAt < 600 || p.guard) return null;
    if (p.moving && Math.hypot(p.workX - p.x, p.workY - p.y) > 90) return null;
    const alpha = Math.min(1, (now - p.workStart) / 140 + 0.15, (hold - since) / 160);
    return { kind: p.workKind as ToolKind, k: swingLift(since / p.workPeriod), alpha: Math.max(0, alpha), ang: Math.atan2(p.workY - p.y, p.workX - p.x) };
  }

  private setGold(i: number, res: number, ms: number, now: number) {
    const sp = goldSpots()[i];
    if (!sp || !Number.isFinite(res)) return;
    this.goldRes[i] = Math.max(0, Math.min(sp.cap, res | 0));
    this.goldAt[i] = this.goldRes[i] < sp.cap ? now + Math.max(0, Number(ms) || 0) : 0;
  }

  /** Запас месторождения для показа: сколько руды можно взять сейчас. */
  goldLeft(i: number): number {
    return this.goldRes[i] ?? 0;
  }

  /** Месторождение доступно в этой главе (шахтные - только при открытой шахте). */
  goldActive(i: number): boolean {
    const sp = goldSpots()[i];
    return !!sp && this.chapter >= GOLD.chapter && (sp.area === "surface" || this.mineOpen);
  }

  private setSmelt(a: number[], now: number) {
    this.smelt = { q: Math.max(0, Number(a[0]) | 0), p: Math.max(0, Number(a[1]) || 0), d: Math.max(0, Number(a[2]) | 0), at: now };
  }

  private setApoth(a: [number[][], number, number[]], now: number) {
    const q: [number, number][] = [];
    for (const row of Array.isArray(a[0]) ? a[0] : []) {
      const id = Number(row?.[0]);
      const n = Number(row?.[1]);
      if (Number.isInteger(id) && id >= 0 && id < MEDICINES.length && n >= 1) q.push([id, n | 0]);
    }
    this.apoth = { q, p: Number(a[1]) || 0, d: MEDICINES.map((_, i) => Math.max(0, Number(a[2]?.[i]) || 0)), at: now };
  }

  /** Лечебный эффект: зелёные частицы вверх и число восстановленного здоровья (в половинках сердец, как число урона). */
  private spawnHeal(x: number, y: number, healed: number, now: number) {
    for (let k = 0; k < 10; k++) this.pushFx({ kind: "leaf", x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, born: now, life: 900, n: k });
    if (healed > 0) this.pushFx({ kind: "healnum", x, y, vx: 0, vy: -40, born: now, life: 1100, n: healed });
  }

  /** Действие на грядке (своё и напарника): взмах инструмента, частицы и звук. Состояние самой грядки приходит событием Gb. */
  private farmAction(slot: number, op: string, idx: number, crop: number, now: number) {
    const p = this.players[slot];
    const bp = bedPos(idx);
    if (!p || !bp) return;
    const kind = op === "T" ? 3 : op === "A" ? 4 : op === "S" ? 5 : op === "V" ? (this.gtools & 4 ? 6 : 0) : 0;
    if (kind) this.startWork(p, kind, bp.x, bp.y, now);
    const r = () => Math.random() - 0.5;
    const sfx = op === "T" ? "hoe" : op === "S" ? "seedDrop" : op === "A" ? "water" : "harvest";
    if (op === "T") {
      for (let k = 0; k < 7; k++) this.pushFx({ kind: "soil", x: bp.x, y: bp.y, vx: r() * 90, vy: r() * 50, born: now, life: 520, n: k });
      this.pushFx({ kind: "dust", x: bp.x, y: bp.y, vx: 0, vy: 0, born: now, life: 480, code: "w" });
    } else if (op === "S") {
      for (let k = 0; k < 5; k++) this.pushFx({ kind: "seed", x: bp.x + r() * 22, y: bp.y + r() * 10, vx: 0, vy: 0, born: now, life: 480 + k * 40, n: k });
    } else if (op === "A") {
      this.pushFx({ kind: "jet", x: p.x, y: p.y, x2: bp.x, y2: bp.y, vx: 0, vy: 0, born: now, life: 420 });
      for (let k = 0; k < 7; k++) this.pushFx({ kind: "drop", x: bp.x, y: bp.y, vx: r() * 70, vy: r() * 36, born: now + 160, life: 460, n: k });
    } else if (op === "V") {
      const code = GARDEN.crop[crop] || "v";
      for (let k = 0; k < 3; k++) this.pushFx({ kind: "fly", x: bp.x + r() * 14, y: bp.y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now + k * 70, life: 420, code });
      for (let k = 0; k < 5; k++) this.pushFx({ kind: "leaf", x: bp.x + r() * 26, y: bp.y + r() * 10, vx: r() * 50, vy: -20 - Math.random() * 30, born: now, life: 800, n: k });
    }
    if (slot === this.you) this.onSfx?.(sfx);
    else this.onSfxAt?.(sfx, bp.x, bp.y);
  }

  /** Выбрать инструмент огорода (повторный выбор убирает его из лап). */
  farmEquip(tool: 0 | FarmTool) {
    this.farm.tool = this.farm.tool === tool ? 0 : tool;
    this.farm.blocked = "";
    if (!this.farm.tool) this.farm.hold = false;
  }

  farmHold(on: boolean) {
    this.farm.hold = on && this.farm.tool > 0;
    if (!on) this.farm.blocked = "";
  }

  /** Овечка может заниматься грядками прямо сейчас. */
  private farmAble(): PlayerView | undefined {
    const p = this.me;
    if (!p || !p.online || p.hp <= 0 || p.boat || p.cart || p.flying || p.sit || this.carriedChest) return undefined;
    return this.sites[GARDEN_SITE]?.built ? p : undefined;
  }

  /** Рядом с грядками: показать панель инструментов и кнопку действия. */
  farmNear(): boolean {
    const p = this.farmAble();
    return !!p && nearOpenBed(p.x, p.y, this.sites[GARDEN_SITE].level);
  }

  /**
   * Тик удержания кнопки: если пора и рядом есть подходящая грядка - возвращает действие для сервера `u`.
   * Подряд одну грядку не трогаем (ждём ответ сервера), между действиями FARM_MS.
   */
  farmTick(now: number): { op: "T" | "S" | "A" | "V"; idx: number; crop?: number } | null {
    const f = this.farm;
    const p = this.farmAble();
    if (!p || !f.hold || !f.tool) return null;
    if (now < f.nextAt) return null;
    const level = this.sites[GARDEN_SITE].level;
    const idx = pickBed(f.tool, {
      x: p.x,
      y: p.y,
      open: gardenBedsOf(level),
      beds: this.beds,
      stage: (i) => this.bedStageOf(i, now),
      wetLeft: (i) => Math.max(0, this.beds[i].w - this.srvNow(now)),
      pending: this.farmPend,
      now,
    });
    if (idx < 0) {
      f.blocked = "";
      return null;
    }
    const have = (code: string) => this.carriedOf(code);
    f.blocked = "";
    if (f.tool === 1 && !(this.gtools & 1)) f.blocked = "noTool";
    else if (f.tool === 2 && have("e") <= 0) f.blocked = "noSeed";
    else if (f.tool === 3 && !(this.gtools & 2)) f.blocked = "noTool";
    else if (f.tool === 3 && have("q") <= 0) f.blocked = "noWater";
    else if (f.tool === 4) {
      const [n, seeds] = GARDEN.yield[this.beds[idx].c] as readonly number[];
      if (this.carried + n + seeds > this.cap) f.blocked = "full";
    }
    if (f.blocked) return null;
    f.nextAt = now + FARM_MS;
    this.farmPend.set(idx, now + FARM_PENDING_MS);
    const op = f.tool === 1 ? "T" : f.tool === 2 ? "S" : f.tool === 3 ? "A" : "V";
    return op === "S" ? { op, idx, crop: f.crop } : { op, idx };
  }

  private pushFx(f: Fx) {
    if (this.fx.length >= MAX_FX) this.fx.shift();
    this.fx.push(f);
  }

  private applyEvent(e: (string | number)[], now: number) {
    switch (e[0]) {
      case "h": {
        const [, slot, idx, left] = e as number[];
        const n = this.nodePos(idx);
        if (!n) return;
        this.res[idx] = left;
        this.shake.set(idx, now + 260);
        const code = RES_OF_KIND[n.kind];
        const tool = n.kind === "tree" ? 1 : n.kind === "rock" || n.kind === "ore" ? 2 : 0;
        const p = this.players[slot];
        if (tool && p) this.startWork(p, tool, n.x, n.y, now);
        const chips = tool === 1 ? 5 : tool === 2 ? 4 : 3;
        for (let k = 0; k < chips; k++) {
          this.pushFx({ kind: "chip", x: n.x, y: n.y, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, born: now, life: 520, code, n: k });
        }
        if (tool === 2) this.pushFx({ kind: "dust", x: n.x, y: n.y, vx: 0, vy: 0, born: now, life: 520, code });
        if (p) this.pushFx({ kind: "fly", x: n.x, y: n.y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now, life: 320, code });
        const sfx = n.kind === "tree" ? "chop" : n.kind === "rock" || n.kind === "ore" ? "mine" : "fruit";
        if (slot === this.you) this.onSfx?.(sfx);
        else if (tool) this.onSfxAt?.(sfx, n.x, n.y);
        break;
      }
      case "Us":
        this.helper = helperFrom(e.slice(1) as (string | number)[], this.helper, now);
        break;
      case "Ug": {
        const [, idx, left] = e as number[];
        const n = this.nodePos(idx);
        if (!n) return;
        this.res[idx] = left;
        this.shake.set(idx, now + 260);
        const code = RES_OF_KIND[n.kind];
        for (let k = 0; k < 3; k++) this.pushFx({ kind: "chip", x: n.x, y: n.y, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, born: now, life: 520, code, n: k });
        if (this.helper) this.pushFx({ kind: "fly", x: n.x, y: n.y, x2: this.helper.x, y2: this.helper.y, vx: 0, vy: 0, born: now, life: 320, code });
        if (n.kind === "tree" || n.kind === "rock" || n.kind === "ore") this.onSfxAt?.(n.kind === "tree" ? "chop" : "mine", n.x, n.y);
        break;
      }
      case "Ud": {
        const [, id, code] = e as [string, number, string];
        const st = this.sites[id];
        if (st) st.have[code as ResCode] = (st.have[code as ResCode] ?? 0) + 1;
        if (this.helper && SITES[id]) this.pushFx({ kind: "fly", x: this.helper.x, y: this.helper.y, x2: SITES[id].x, y2: SITES[id].y, vx: 0, vy: 0, born: now, life: 380, code });
        break;
      }
      case "Uk": {
        const w = this.wolves.get(e[1] as number);
        if (w) w.hp = e[2] as number;
        break;
      }
      case "Un":
        if (e[1] === "done" && this.helper) this.helper.happyUntil = now + 4000;
        this.onHelperNote?.(String(e[1]));
        break;
      case "n": {
        const [, idx, left, x, y] = e as number[];
        if (x !== undefined && y !== undefined && this.moveNode(idx, x, y)) this.sprouted.set(idx, now);
        this.res[idx] = left;
        break;
      }
      case "d": {
        const [, slot, id, code] = e as [string, number, number, string];
        const st = this.sites[id];
        const p = this.players[slot];
        if (st) st.have[code as ResCode] = (st.have[code as ResCode] ?? 0) + 1;
        if (p && SITES[id]) this.pushFx({ kind: "fly", x: p.x, y: p.y, x2: SITES[id].x, y2: SITES[id].y, vx: 0, vy: 0, born: now, life: 380, code });
        break;
      }
      case "B": {
        this.onSfx?.("build");
        if (e[1] === TOWNHALL_SITE) this.onSfx?.("townhall");
        const id = e[1] as number;
        const st = this.sites[id];
        if (st) {
          st.built = true;
          this.worksList = null;
          st.level = 1;
          st.have = {};
          st.builtAt = now;
          if (id === DOCK_SITE || id === BIGPIER_SITE) this.walk = this.walkFor(this.gateOpen);
        }
        if (id === HELPER_SITE) this.onHelperNote?.("moved");
        if (SITES[id]) {
          this.pushFx({ kind: "ring", x: SITES[id].x, y: SITES[id].y, vx: 0, vy: 0, born: now, life: 900 });
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            this.pushFx({ kind: "star", x: SITES[id].x, y: SITES[id].y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, born: now, life: 800 });
          }
        }
        this.onNote?.({ kind: "built", site: id });
        break;
      }
      case "U": {
        const id = e[1] as number;
        const st = this.sites[id];
        if (st) {
          st.level = e[2] as number;
          st.have = {};
          st.builtAt = now;
        }
        if (SITES[id]) {
          this.pushFx({ kind: "ring", x: SITES[id].x, y: SITES[id].y, vx: 0, vy: 0, born: now, life: 800 });
          for (let k = 0; k < 6; k++) this.pushFx({ kind: "star", x: SITES[id].x + (k - 2.5) * 16, y: SITES[id].y, vx: 0, vy: -70, born: now, life: 700 });
        }
        this.onNote?.({ kind: "upgraded", site: id, level: e[2] as number });
        break;
      }
      case "P": {
        const st = this.sites[e[1] as number];
        if (st) st.stock = e[2] as number;
        break;
      }
      case "T": {
        const [, slot, id, code] = e as [string, number, number, string];
        const p = this.players[slot];
        if (p && SITES[id]) this.pushFx({ kind: "fly", x: SITES[id].x, y: SITES[id].y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now, life: 380, code });
        break;
      }
      case "S":
        this.setStats((e as number[]).slice(1));
        break;
      case "Rq":
        this.onNote?.({ kind: "restartAsk", scope: e[1] === 1 ? "b" : "c", slot: e[2] as number });
        break;
      case "Rn":
        this.onNote?.({ kind: "restartNo", slot: e[1] as number });
        break;
      case "Dg": {
        const id = e[1] as number;
        if (Number.isInteger(id) && id >= 0 && id < DIALOGS.length) {
          this.lore |= 1 << id;
          this.onNote?.({ kind: "dialog", id });
        }
        break;
      }
      case "t": {
        const [, id, wid] = e as number[];
        const w = this.wolves.get(wid);
        if (w && SITES[id]) this.pushFx({ kind: "shot", x: SITES[id].x, y: SITES[id].y, x2: w.x, y2: w.y, vx: 0, vy: 0, born: now, life: 240 });
        break;
      }
      case "C": {
        const prev = this.chapter;
        this.chapter = e[1] as number;
        if (e.length >= 7) this.life = { kills: e[2] as number, resc: e[3] as number, trades: e[4] as number, grown: e[5] as number, waves: e[6] as number };
        this.onSfx?.("chapter");
        if (prev < RIVER.chapter && this.chapter >= RIVER.chapter && prev > 0) {
          this.riverAt = now;
          this.onNote?.({ kind: "river" });
        }
        this.walk = this.walkFor(this.gateOpen);
        if (prev > 0) for (const d of SITES) if (d.chapter > prev && d.chapter <= this.chapter) this.siteAt.set(d.id, now);
        for (const t of TERRITORIES) {
          if (t.chapter > prev && t.chapter <= this.chapter) {
            this.territoryAt.set(t.id, now);
            this.onNote?.({ kind: "territory", id: t.id });
          }
        }
        this.onNote?.({ kind: "chapter", chapter: e[1] as number });
        break;
      }
      case "z": {
        const p = this.players[e[1] as number];
        if (e[1] === this.you) this.onSfx?.("sword");
        // свой замах уже показан сразу по нажатию
        if (p && !(p.slot === this.you && now - p.swingAt < 350)) {
          p.swingAt = now;
          p.swingAng = e[2] as number;
        }
        break;
      }
      case "a": {
        const w = this.wolves.get(e[2] as number);
        if (w) {
          w.hurtUntil = now + 180;
          if (typeof e[3] === "number") w.hp = e[3];
          // отдача: короткий толчок от бьющего (клиентская реакция, позиции решает сервер)
          const hitter = this.players[e[1] as number];
          if (hitter) {
            const dx = w.x - hitter.x;
            const dy = w.y - hitter.y;
            const d = Math.hypot(dx, dy) || 1;
            w.kx = (dx / d) * 10;
            w.ky = (dy / d) * 10;
            w.kickAt = now;
          }
          this.pushFx({ kind: "star", x: w.x, y: w.y, vx: 0, vy: -50, born: now, life: 420 });
          if (typeof e[4] === "number") this.pushFx({ kind: "dmg", x: w.x, y: w.y, vx: 0, vy: -46, born: now, life: 700, n: e[4] });
        }
        break;
      }
      case "N": {
        const [, id, kid, home] = e as number[];
        if (!this.residents.some((r) => r.id === id)) this.residents.push({ id, kid: kid === 1, home, st: 0, hp: kid === 1 ? 2 : 4, lair: 0, until: 0, carrier: 0, food: 80, water: 80, job: 0, cell: 0, shornUntil: 0, boatId: 0 });
        this.residentsRev++;
        const d = SITES[home];
        if (d) this.pushFx({ kind: "star", x: d.x, y: d.y + 40, vx: 0, vy: -60, born: now, life: 700 });
        this.onSfx?.("birth");
        this.onNote?.({ kind: "newResident", kid: kid === 1 });
        break;
      }
      case "Y": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.kid = false;
          this.residentsRev++;
          const d = SITES[r.home];
          if (d) this.pushFx({ kind: "ring", x: d.x, y: d.y + 40, vx: 0, vy: 0, born: now, life: 700 });
          this.onNote?.({ kind: "grownUp" });
        }
        break;
      }
      case "H": {
        const p = this.players[e[1] as number];
        if (p && e[2] !== undefined) p.hp = e[2] as number;
        break;
      }
      case "G": {
        const n = e[2] as number;
        if (n > 0) this.store[e[1] as string] = n;
        else delete this.store[e[1] as string];
        break;
      }
      case "K": {
        this.tools[e[1] as number] = e[2] as number;
        break;
      }
      case "M": {
        this.cap = e[1] as number;
        break;
      }
      case "J": {
        // волк начал захватывать жителя: над ним «!» на всё время предупреждения
        this.windups.set(e[2] as number, { wolf: e[1] as number, until: now + (e[3] as number) });
        this.onSfx?.("wolf");
        break;
      }
      case "j": {
        // захват сорван/прерван/выполнен: «!» гаснет; 1 - сорван ударом
        for (const [rid, u] of this.windups) if (u.wolf === (e[1] as number)) this.windups.delete(rid);
        if (e[2] === 1) {
          const w = this.wolves.get(e[1] as number);
          if (w) this.pushFx({ kind: "ring", x: w.x, y: w.y, vx: 0, vy: 0, born: now, life: 500 });
          this.onNote?.({ kind: "grabStopped" });
        }
        break;
      }
      case "Tp":
        this.story = Math.max(this.story, (e[1] as number) || 2);
        this.onNote?.({ kind: "trap" });
        break;
      case "Tr":
        this.onNote?.({ kind: "trapReset" });
        break;
      case "Fo": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_FOX;
          r.carrier = 0;
          this.residentsRev++;
          this.foxes.push({ rid: r.id, home: r.home, born: now });
          if (this.foxes.length > 12) this.foxes.shift();
        }
        this.story = Math.max(this.story, 2);
        this.onNote?.({ kind: "foxTake", id: e[1] as number });
        break;
      }
      case "Fe":
        this.story = 3;
        this.onNote?.({ kind: "foxEnd" });
        break;
      case "Zd":
        this.dashes.push({ x: e[1] as number, y: e[2] as number, tx: e[3] as number, ty: e[4] as number, from: now, until: now + (e[5] as number) });
        if (this.dashes.length > 8) this.dashes.shift();
        break;
      case "Bl": {
        this.blocks.set(e[1] as number, now + 260);
        this.onSfx?.("hurt");
        break;
      }
      case "Ph":
        this.onNote?.({ kind: "phase", phase: e[2] as number });
        break;
      case "Z": {
        // предупреждение об ударе по площади: красный круг на земле, пока не сработает
        this.slams.push({ x: e[1] as number, y: e[2] as number, r: e[3] as number, from: now, until: now + (e[4] as number) });
        if (this.slams.length > 6) this.slams.shift();
        break;
      }
      case "k": {
        for (const [rid, u] of this.windups) if (u.wolf === (e[1] as number)) this.windups.delete(rid);
        const w = this.wolves.get(e[1] as number);
        if (w && e[2] === 1) {
          this.pushFx({ kind: "ring", x: w.x, y: w.y, vx: 0, vy: 0, born: now, life: w.boss ? 1200 : 600 });
          this.onNote?.({ kind: w.boss ? "bossDown" : w.kind === "alpha" ? "alphaDown" : "wolfDown" });
        }
        this.wolves.delete(e[1] as number);
        break;
      }
      case "D": {
        const p = this.players[e[1] as number];
        if (p) {
          p.hp = 0;
          this.pushFx({ kind: "ring", x: p.x, y: p.y, vx: 0, vy: 0, born: now, life: 900 });
        }
        this.onNote?.({ kind: "died", slot: e[1] as number });
        break;
      }
      case "R": {
        const p = this.players[e[1] as number];
        if (p) {
          p.hp = MAX_HP;
          this.pushFx({ kind: "ring", x: p.x, y: p.y, vx: 0, vy: 0, born: now, life: 800 });
        }
        this.onNote?.({ kind: "respawn", slot: e[1] as number });
        break;
      }
      case "b":
        if (e[1] === this.you) this.onSfx?.("hurt");
        this.onNote?.({ kind: "bite", slot: e[1] as number });
        break;
      case "r": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.hp = e[2] as number;
          if (this.residentAt(r, this.srvNow(now))) this.pushFx({ kind: "dmg", x: RESIDENT_POS.x, y: RESIDENT_POS.y, vx: 0, vy: -46, born: now, life: 700, n: e[3] as number });
        }
        break;
      }
      case "Cl":
        this.clues |= 1 << (e[1] as number);
        this.onNote?.({ kind: "clue", id: e[1] as number });
        break;
      case "Rd":
        this.rod = true;
        this.onNote?.({ kind: "rod" });
        break;
      case "Ep": {
        const [slot, phase, ms] = e.slice(1) as number[];
        const p = this.players[slot];
        if (!p) break;
        if (phase === 1) p.air = { at: now, ms, fall: false, from: 0 };
        else if (phase === 2) p.air = { at: now, ms, fall: true, from: airLift(p, now) };
        else {
          p.air = undefined;
          this.pushFx({ kind: "ring", x: p.x, y: p.y, vx: 0, vy: 0, born: now, life: 500 });
        }
        break;
      }
      case "Eg": {
        const [id, st, x, y, vx, vy, lamb] = e.slice(1) as number[];
        const was = this.eagle?.id === id ? this.eagle : null;
        this.eagle = { id, st, x, y, vx, vy, born: now, lamb: lamb > 0 };
        if (!was) this.onNote?.({ kind: "eagle" });
        // крик: при появлении и перед самым ударом, чтобы успеть отойти или поднять щит
        if (!was || st === EAGLE_DIVE) this.onSfx?.("eagle");
        const r = st === EAGLE_CARRY ? this.residents.find((q) => q.id === lamb) : undefined;
        if (r) {
          r.st = RES_TAKEN;
          r.carrier = -id;
          r.until = 0;
          this.residentsRev++;
          this.onNote?.({ kind: "eagleGrab", id: r.id });
        }
        break;
      }
      case "Wd":
        this.loot.set(e[1] as number, { x: e[2] as number, y: e[3] as number, code: String(e[4]) });
        break;
      case "Wt":
        this.loot.delete(e[1] as number);
        if (e[2] === this.you) this.onSfx?.("fruit");
        break;
      case "Pt":
        this.birds.set(e[1] as number, { id: e[1] as number, x: e[2] as number, y: e[3] as number, vx: e[4] as number, vy: e[5] as number, born: now, hitAt: 0 });
        break;
      case "Px": {
        const id = e[2] as number;
        const b = this.birds.get(id);
        if (b) b.hitAt = now;
        this.feathers.set(id, { id, x: e[3] as number, y: e[4] as number, born: now, pickedAt: 0, mine: false });
        break;
      }
      case "Pp": {
        const slot = e[1] as number;
        const p = this.players[slot];
        if (p) p.arrows = e[3] as number;
        const f = this.feathers.get(e[2] as number);
        if (!f) break;
        f.pickedAt = now;
        f.mine = slot === this.you;
        if (f.mine) this.onSfx?.("fruit");
        break;
      }
      case "Sa": {
        const slot = e[1] as number;
        const p = this.players[slot];
        const ang = e[5] as number;
        this.arrows.set(e[2] as number, { id: e[2] as number, x: e[3] as number, y: e[4] as number, ang, born: now, endAt: 0, endKind: 0, ex: 0, ey: 0, slot });
        if (p) {
          p.shotAt = now;
          p.swingAng = ang;
          p.ang = slot === this.you ? p.ang : ang;
          p.arrows = e[6] as number;
        }
        this.onSfx?.("bowShot");
        break;
      }
      case "Ae": {
        const a = this.arrows.get(e[1] as number);
        if (!a) break;
        a.endAt = now;
        a.ex = e[2] as number;
        a.ey = e[3] as number;
        a.endKind = e[4] as number;
        if (a.endKind === 1) this.onSfx?.("arrowHit");
        else if (a.endKind === 2) this.onSfx?.("arrowStick");
        break;
      }
      // подводная сцена: спасение (I*) и кальмар (O*)
      case "Ik":
        this.onSfx?.("build");
        break;
      case "If":
        this.onSfx?.("hurt");
        break;
      case "Iq":
        this.sea.rescue = parseRescue(e, performance.now());
        break;
      case "Iw":
        if (e[1] === this.you) this.onSfx?.("hurt");
        break;
      case "Is":
        this.sea.rescue = null;
        this.onSfx?.("rescue");
        break;
      case "Oq":
        this.sea.setSquid(parseSquid(e, performance.now()));
        break;
      case "Oa":
        this.sea.warn(e, performance.now());
        break;
      case "Og":
        this.sea.struggles = 0;
        if (e[1] === this.you) this.onSfx?.("hurt");
        break;
      case "Of":
        this.sea.struggles = 0;
        this.onSfx?.("drop");
        break;
      case "Op":
        this.sea.harpoon(e, performance.now());
        if (e[1] === this.you) this.onSfx?.("sword");
        break;
      case "Oh":
        this.sea.hit(e, performance.now());
        this.onSfx?.("chop");
        break;
      case "Ow":
        this.onSfx?.("rescue");
        break;
      case "Ov":
        this.sea.winch = Number(e[1]) || 0;
        break;
      // пираты-еноты (J*)
      case "Ji":
        this.pirates.introAt = performance.now();
        this.onSfx?.("eagle");
        break;
      case "Jq":
        this.pirates.set(parsePirates(e, performance.now()));
        break;
      case "Jp":
        this.onSfx?.("build");
        break;
      case "Ja":
        break;
      case "Jk":
        this.pirates.hit(e[1] as number, performance.now());
        this.onSfx?.("chop");
        break;
      case "Jd":
        this.pirates.gone(e[1] as number, performance.now(), this.navNow);
        this.onSfx?.("drop");
        break;
      case "Jt":
        if (e[1] === this.you) this.onSfx?.("hurt");
        break;
      case "Jf":
        this.onSfx?.("rescue");
        break;
      case "Je": {
        const p = this.players[e[1] as number];
        if (p) this.pirates.arrow(p.x, p.y, performance.now());
        this.onSfx?.("sword");
        break;
      }
      case "Jc":
        this.pirates.clear();
        break;
      case "Jw":
        this.pirates.clear();
        this.onSfx?.(e[1] === 2 || e[1] === 3 ? "chapter" : "rescue");
        break;
      case "Jn":
        this.setTrophy(parseTrophy(e, 1));
        break;
      case "Jh":
        this.onSfx?.("chapter");
        break;
      // плен и побег (m*)
      case "mr":
        this.camp.set(parseCamp(e));
        break;
      case "mc":
        if (e[1] === this.you) this.onSfx?.("hurt");
        break;
      case "mo":
        this.onSfx?.("drop");
        break;
      case "mp":
        this.camp.stone(e[1] as number, e[2] as number, performance.now());
        this.onSfx?.("tap");
        break;
      case "mw":
        this.onSfx?.("wolf");
        break;
      case "me":
        this.camp.clear();
        this.onSfx?.("rescue");
        break;
      case "Bg": {
        // материал на шлюпку: летит к козлам на стапеле
        const [, slot, code, part, count] = e as [string, number, ShipCode, number, number];
        const idx = SHIP_CODES.indexOf(code);
        const p = this.players[slot];
        if (idx < 0) break;
        if (part === this.dinghy.stage) this.dinghy.sd = this.dinghy.sd.map((v, i) => (i === idx ? count : v));
        if (p) this.pushFx({ kind: "haul", x: p.x, y: p.y, vx: part, vy: 1, born: now, life: 700, code, n: count });
        this.onSfx?.("drop");
        break;
      }
      case "Dy": {
        const [, down, x, y, deg] = e as [string, number, number, number, number];
        this.boats = this.boats.filter((b) => b.id !== DINGHY.id);
        if (down) {
          this.boats.push(this.makeBoat(DINGHY.id, x, y, deg));
          this.dinghyDownAt = performance.now();
        } else {
          this.dinghyUp = { boat: this.makeBoat(DINGHY.id, x, y, deg), at: performance.now() };
          this.pickBoat();
        }
        this.dinghy.out = !!down;
        this.onSfx?.("drop");
        break;
      }
      case "Bs": {
        // материал сдан на стройплощадку: предмет летит из овечки на корпус, деталь появляется
        const [, slot, code, stage] = e as [string, number, ShipCode, number, number];
        const idx = SHIP_CODES.indexOf(code);
        const p = this.players[slot];
        if (idx < 0) break;
        if (stage === this.ship.stage) this.ship.sd = this.ship.sd.map((v, i) => (i === idx ? (e[4] as number) : v));
        if (p) this.pushFx({ kind: "haul", x: p.x, y: p.y, vx: stage, vy: 0, born: now, life: 700, code, n: e[4] as number });
        this.onSfx?.("drop");
        break;
      }
      case "Sb": {
        const p = this.players[e[1] as number];
        if (p) p.blockAt = now;
        this.onSfx?.("shieldHit");
        if (p) this.pushFx({ kind: "star", x: p.x + Math.cos(p.ang) * 18, y: p.y + Math.sin(p.ang) * 18, vx: 0, vy: -40, born: now, life: 360 });
        break;
      }
      case "Wp": {
        const p = this.players[e[1] as number];
        if (p) p.weapon = e[2] as number;
        break;
      }
      case "Gd": {
        const p = this.players[e[1] as number];
        if (p) p.guard = e[2] === 1;
        break;
      }
      case "Ay":
        this.armory = [(e[1] as number) | 0, (e[2] as number) | 0, (e[3] as number) | 0];
        break;
      case "Ty": {
        const slot = e[1] as number;
        const mode = e[2] as number;
        if (mode !== 1 && mode !== 2) {
          this.typing.delete(slot);
          break;
        }
        const old = this.typing.get(slot);
        this.typing.set(slot, { mode, text: mode === 2 && typeof e[3] === "string" ? e[3].slice(0, 250) : "", since: old ? old.since : now, until: now + TYPING_MS });
        break;
      }
      case "Wf": {
        const p = this.players[e[1] as number];
        if (p) this.setFlying(p, e[2] === 1, now);
        break;
      }
      case "Nb": {
        const slot = Number(e[1]);
        if (slot !== 0 && slot !== 1) break;
        const left = Number(e[2]) || 0;
        this.bells[slot] = { until: left ? now + left : 0, cdAt: Number(e[3]) ? now + Number(e[3]) : 0 };
        if (left) this.onBell?.("ring", slot);
        break;
      }
      case "Na":
        if (Number(e[1]) !== this.you) this.onBell?.("ask", Number(e[1]));
        break;
      case "Bv":
        this.boatLvl = Number(e[1]) || 1;
        this.onSfx?.("cartUpgrade");
        break;
      case "Cf": {
        this.onSfx?.("forge");
        break;
      }
      case "Ct":
        if (this.cart) {
          this.cart.cargo = String(e[1] ?? "");
          if (e[2] !== undefined) {
            const lv = clampCartLevel(Number(e[2]));
            if (lv > this.cart.level) this.onSfx?.("cartUpgrade");
            this.cart.level = lv;
          }
        }
        break;
      case "Cs": {
        const slot = Number(e[4] ?? -1);
        const { chest, change, from } = upsertChest(this.chests, Number(e[1]), Number(e[2]), Number(e[3]), Number.isFinite(slot) ? slot : -1, String(e[5] ?? ""), now, Number(e[6] ?? 1));
        if (chest.id === this.openChest && chest.carrier >= 0) this.setChestOpen(0, now);
        if (change) {
          // подъём - звук у несущего, установка - у того, кто нёс
          const who = change === 1 ? slot : from;
          const sfx = change === 1 ? "chestLift" : "chestPlace";
          const at = this.players[who];
          if (who === this.you) this.onSfx?.(sfx);
          else this.onSfxAt?.(sfx, at?.x ?? chest.x, at?.y ?? chest.y);
        }
        break;
      }
      case "Bb": {
        const id = (e[3] as number) || this.boats.length + 1;
        if (!this.boats.some((b) => b.id === id)) this.boats.push(this.makeBoat(id, e[1] as number, e[2] as number, Number(e[4] ?? 90)));
        this.onNote?.({ kind: "boatBuilt" });
        break;
      }
      case "Bm": {
        const b = this.boatById((e[4] as number) ?? 0) ?? this.boats[0];
        if (!b) break;
        b.x = e[1] as number;
        b.y = e[2] as number;
        b.ang = (((e[3] as number) * Math.PI) / 180) % (Math.PI * 2);
        b.sang = b.ang;
        b.back = false;
        b.track = new Track();
        b.track.push(-1e12, b.x, b.y, false);
        break;
      }
      case "Br":
        if (e[2] === 1) this.onNote?.({ kind: "boatReturn" });
        break;
      case "Bd": {
        const p = this.players[e[1] as number];
        if (p) {
          p.boat = e[2] as number;
          p.boatId = e[2] === 0 ? 0 : ((e[3] as number) ?? p.boatId);
        }
        if (e[2] !== 0) this.boarded = true;
        if (e[1] === this.you) {
          if (e[2] === 1 && p) this.boatAng = p.ang;
          this.onNote?.({ kind: e[2] === 0 ? "left" : "boarded", role: e[2] as number });
        }
        break;
      }
      case "Fc":
        this.fishing.set(e[1] as number, { st: 1, since: now });
        break;
      case "Fb":
        this.fishing.set(e[1] as number, { st: 2, since: now });
        if (e[1] === this.you) this.onNote?.({ kind: "fishBite" });
        break;
      case "Fx":
        this.fishing.delete(e[1] as number);
        break;
      case "Fm":
        this.fishing.delete(e[1] as number);
        if (e[1] === this.you) this.onNote?.({ kind: "fishLost" });
        break;
      case "Fg": {
        this.fishing.delete(e[1] as number);
        this.catches.push({ slot: e[1] as number, code: String(e[2]), born: now });
        if (this.catches.length > 6) this.catches.shift();
        if (e[1] === this.you) this.onNote?.({ kind: "fishCaught", code: String(e[2]) });
        break;
      }
      case "Ch": {
        const slot = e[1] as number;
        const text = typeof e[2] === "string" ? e[2].slice(0, 250) : "";
        if (!text) break;
        this.chat.push({ slot, text });
        this.chatTotal++;
        if (this.chat.length > 50) this.chat.shift();
        this.bubbles.set(slot, { text, until: now + 4000 });
        this.typing.delete(slot);
        if (slot !== this.you) {
          const prev = this.lastIn;
          const dup = !!prev && prev.slot === slot && prev.text === text && now - prev.at < 1000;
          this.lastIn = { slot, text, at: now };
          this.chatOther++;
          if (!dup) {
            this.onSfx?.("chatIn");
            this.onChatIn?.(slot, text);
          }
        }
        break;
      }
      case "Kb": {
        const c: CampView = { id: e[1] as number, x: e[2] as number, y: e[3] as number, lit: false, fuel: 0, pot: false, recipe: -1, cookMs: 0, ready: "", syncAt: now, litAt: -1e9, doneAt: -1e9 };
        this.camps = [...this.camps.filter((q) => q.id !== c.id), c];
        this.pushFx({ kind: "ring", x: c.x, y: c.y, vx: 0, vy: 0, born: now, life: 600 });
        this.onSfx?.("build");
        this.onNote?.({ kind: "campBuilt" });
        break;
      }
      case "Kl": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) {
          c.fuel = this.campFuel(c, now);
          c.cookMs = this.campCookMs(c, now);
          c.syncAt = now;
          c.lit = e[2] === 1;
          if (c.lit) c.litAt = now;
          else if (c.fuel <= 400) this.onNote?.({ kind: "campOut", id: c.id });
          this.onCampSfx?.(c.lit ? "campLight" : "campOut", c.x, c.y);
        }
        break;
      }
      case "Kw": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) {
          c.fuel = this.campFuel(c, now) + (e[2] as number) * CAMP.fuelPerWoodMs;
          c.cookMs = this.campCookMs(c, now);
          c.syncAt = now;
          this.onCampSfx?.("campWood", c.x, c.y);
        }
        break;
      }
      case "Kp": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) {
          c.fuel = this.campFuel(c, now);
          c.cookMs = this.campCookMs(c, now);
          c.syncAt = now;
          c.pot = e[2] === 1;
          this.onCampSfx?.("campWood", c.x, c.y);
        }
        break;
      }
      case "Kc": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) {
          c.fuel = this.campFuel(c, now);
          c.syncAt = now;
          c.recipe = e[2] as number;
          c.cookMs = 0;
          if (c.recipe >= 0) this.onNote?.({ kind: "campCook", recipe: c.recipe });
        }
        break;
      }
      case "Kd": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) {
          c.fuel = this.campFuel(c, now);
          c.syncAt = now;
          c.recipe = -1;
          c.cookMs = 0;
          c.ready += String(e[2]);
          c.doneAt = now;
          this.onCampSfx?.("campDone", c.x, c.y);
        }
        this.onNote?.({ kind: "dishReady", code: String(e[2]) });
        break;
      }
      case "Kt": {
        const c = this.camps.find((q) => q.id === e[1]);
        if (c) c.ready = c.ready.slice(e[2] as number);
        this.onNote?.({ kind: "dishTaken", n: e[2] as number });
        break;
      }
      case "Qw":
        if (Number(e[3]) >= this.weather[2]) this.weather = [Number(e[1]), Number(e[2]), Number(e[3]), Number(e[4])];
        break;
      case "Sk":
        this.shipBumpAt++;
        break;
      case "Qf":
        if (Number(e[1]) > this.lightningAt) {
          this.lightningAt = Number(e[1]);
          this.thunderVariant = Number(e[2]);
        }
        break;
      case "Ql": {
        const at = Number(e[2]);
        if (at <= this.bellAt) break;
        this.bellAt = at;
        this.bellReadyAt = at + BELL_COOLDOWN;
        playBellAt(this);
        if (e[1] !== this.you) this.onNote?.({ kind: "bell", name: this.players[Number(e[1])]?.name ?? "" });
        break;
      }
      case "Vb":
        this.setAct(e[1] as number, e[2] as number, e[3] as number, e[4] as number, now);
        break;
      case "Vc":
        this.setSwing(e[1] as number, e[3] as number, now);
        break;
      case "Fw": {
        const [id, x, y, rotation] = e.slice(1, 5).map(Number);
        this.swings = [...this.swings.filter(q => q.id !== id), { id, x, y, rotation }];
        this.swingPlacement = null;
        this.onCampSfx?.("campWood", x, y);
        break;
      }
      case "Vd":
        this.swings = this.swings.filter(q => q.id !== e[1]);
        break;
      // ----- зимний сезон -----
      case "Xa": {
        const was = this.winter.on("valley");
        this.winter.apply(String(e[1]), now);
        if (was !== this.winter.on("valley")) this.walk = this.walkFor(this.gateOpen);
        break;
      }
      case "Xm":
        this.winter.festive.move(e[1] as number, e[2] as number, e[3] as number, now);
        break;
      case "Xn":
        this.winter.festive.gifts.push({ from: e[1] as number, to: e[2] as number, color: e[3] as number, item: e[4] as number, born: now });
        this.onWinter?.("stage");
        break;
      case "Xo":
        this.onWinter?.("finish");
        break;
      case "Xs":
        this.winter.madeAt[e[1] as number] = now;
        break;
      case "Xb":
        this.winter.throwBall(e[2] as number, e[3] as number, e[4] as number, e[5] as number, e[6] as number, now);
        this.onWinter?.("throw");
        break;
      case "Xc":
        this.winter.showAt = now;
        this.onWinter?.("lit");
        break;
      case "Xd":
        this.onWinter?.("stage");
        break;
      case "Xi": {
        const [, slot, i, left] = e as number[];
        const fir = FIR_TREES[i];
        if (!fir) return;
        const [x, y] = fir;
        this.winter.fir(i, left, now);
        const p = this.players[slot];
        if (p) this.startWork(p, 1, x, y, now);
        for (let k = 0; k < (left ? 5 : 12); k++) {
          this.pushFx({ kind: "chip", x, y, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, born: now, life: 520, code: "w", n: k });
        }
        if (slot === this.you) this.onSfx?.("chop");
        else this.onSfxAt?.("chop", x, y);
        break;
      }
      case "Xt": {
        const p = this.players[e[1] as number];
        if (p) this.winter.feed(p.x, p.y, String(e[2]), e[3] as number, now);
        this.onWinter?.("build");
        break;
      }
      case "Xf":
        this.winter.lastSki = { slot: e[1] as number, route: e[2] as number, ms: e[3] as number, best: e[4] as number, at: now };
        this.onWinter?.("finish");
        break;
      case "Xe":
        this.winter.lastRun = { slot: e[1] as number, ms: e[2] as number, best: e[3] as number, at: now };
        this.onWinter?.("finish");
        break;
      case "Va":
        this.setCarpet(e.slice(1) as number[], now);
        break;
      case "Ve":
        if (e[1] === this.you) this.carpetReadyAt = now + (e[2] as number);
        break;
      case "Qb": {
        const [id, x, y, rotation] = e.slice(1, 5).map(Number);
        this.benches = [...this.benches.filter(b => b.id !== id), { id, x, y, rotation }];
        if (e[5] === this.you) this.benchPlacement = null;
        this.onCampSfx?.("campWood", x, y);
        break;
      }
      case "Qr": {
        const b = this.benches.find(b => b.id === e[1]);
        if (b) this.onCampSfx?.("campWood", b.x, b.y);
        this.benches = this.benches.filter(b => b.id !== e[1]);
        break;
      }
      case "Ks": {
        const p = this.players[e[1] as number];
        if (p) {
          p.sit = e[2] as number;
          if (p.sit < 0) this.onCampSfx?.("campWood", p.tx, p.ty);
        }
        break;
      }
      case "Ku": {
        const p = this.players[e[1] as number];
        if (p) p.sit = 0;
        break;
      }
      case "Kr":
        this.camps = this.camps.filter((q) => q.id !== e[1]);
        break;
      case "Pr": {
        if (e[1] !== this.you) this.onParrot?.(e[1] as number, e.slice(2));
        break;
      }
      case "Em": {
        if (typeof e[2] === "number" && e[2] >= 0 && e[2] < EMOTE.count) this.emotes.set(e[1] as number, { id: e[2], until: now + EMOTE.showMs });
        break;
      }
      case "Rc": {
        for (let i = 1; i + 1 < e.length; i += 2) {
          const r = this.residents.find((x) => x.id === e[i]);
          if (r) r.cell = e[i + 1] as number;
        }
        this.residentsRev++;
        break;
      }
      case "Ns": {
        // сводка потребностей: [id, сытость, вода, здоровье, ...]
        for (let i = 1; i + 3 < e.length; i += 4) {
          const r = this.residents.find((x) => x.id === e[i]);
          if (r) {
            r.food = e[i + 1] as number;
            r.water = e[i + 2] as number;
            r.hp = e[i + 3] as number;
          }
        }
        this.residentsRev++;
        break;
      }
      case "Fh": {
        const f = this.isleFoxes.get(e[1] as number);
        if (f) f.hitAt = now;
        break;
      }
      case "Fa": {
        const f = this.isleFoxes.get(e[2] as number);
        if (f) {
          f.hp = e[3] as number;
          f.hurtAt = now;
          if (e[5] === 1) this.onBeastSfx?.("foxShield", f.x, f.y);
        }
        break;
      }
      case "Fk":
        this.isleFoxes.delete(e[1] as number);
        break;
      case "Zk":
        this.cones.push({ x: e[1] as number, y: e[2] as number, ang: ((e[3] as number) * Math.PI) / 180, range: e[4] as number, arc: ((e[5] as number) * Math.PI) / 180, from: now, until: now + (e[6] as number) });
        if (this.cones.length > 4) this.cones.shift();
        break;
      case "Yw":
        this.beast = { id: -1, type: e[1] === 4 ? 4 : e[1] === 3 ? 3 : e[1] === 2 ? 2 : e[1] === 1 ? 1 : 0, x: e[2] as number, y: e[3] as number, tx: e[2] as number, ty: e[3] as number, hp: e[4] as number, maxHp: e[4] as number, phase: 1, ang: Math.PI / 2, engaged: false, atk: null, hitAt: -1e9, phaseAt: -1e9, bornAt: now, dyingAt: 0, walk: 0 };
        this.onBeastSfx?.((e[1] as number) >= 3 ? "guardianWake" : (e[1] as number) === 0 ? "bearRoar" : (e[1] as number) === 2 ? "caveRoar" : "kingLaugh", e[2] as number, e[3] as number);
        this.onNote?.({ kind: "beastWake", type: e[1] as number });
        break;
      case "Ya": {
        const b = this.beast;
        if (b) b.atk = { code: e[2] as number, from: now, until: now + (e[4] as number) };
        if (b) b.ang = ((e[3] as number) * Math.PI) / 180;
        this.onBeastAttack?.(e[1] as number, e[2] as number, b?.x ?? 0, b?.y ?? 0, e[4] as number);
        this.beastAttackSound(e[1] as number, e[2] as number, b?.x ?? 0, b?.y ?? 0, e[4] as number, now);
        break;
      }
      case "Yh":
        if (this.beast) {
          this.beast.hp = e[2] as number;
          this.beast.hitAt = now;
        }
        break;
      case "Yp":
        if (this.beast) {
          this.beast.phaseAt = now;
          this.onBeastSfx?.(this.beast.type >= 3 ? "guardianWake" : this.beast.type === 0 ? "bearRoar" : this.beast.type === 2 ? "caveRoar" : "kingRoar", this.beast.x, this.beast.y);
        }
        this.onNote?.({ kind: "beastPhase", type: e[1] as number, phase: e[2] as number });
        break;
      case "Yk":
        if (e[1] !== 4) this.beasts |= 1 << (e[1] as number);
        if (this.beast) {
          this.beast.dyingAt = now;
          this.beast.hp = 0;
        }
        this.foeShots.clear();
        this.onBeastSfx?.((e[1] as number) >= 3 ? "guardianWake" : (e[1] as number) === 0 ? "bearRoar" : (e[1] as number) === 2 ? "caveRoar" : "kingRoar", e[2] as number, e[3] as number);
        this.onNote?.({ kind: "beastDown", type: e[1] as number });
        break;
      case "Yr":
        this.foeShots.clear();
        this.onNote?.({ kind: "beastReset", type: e[1] as number });
        break;
      case "Yd":
        this.beast = null;
        break;
      case "Yj":
        if ((e[7] as number) === 1) this.onBeastSfx?.("archerShot", e[2] as number, e[3] as number);
        this.foeShots.set(e[1] as number, { id: e[1] as number, x: e[2] as number, y: e[3] as number, ang: e[4] as number, speed: e[5] as number, born: now, life: ((e[6] as number) / (e[5] as number)) * 1000, kind: e[7] as number });
        break;
      case "Yx":
        this.foeShots.delete(e[1] as number);
        this.onFoeShotEnd?.(e[2] as number, e[3] as number, e[4] as number);
        break;
      case "Fs": {
        // призванная лиса: появится в следующем снимке; здесь только эффект
        this.pushFx({ kind: "ring", x: e[3] as number, y: e[4] as number, vx: 0, vy: 0, born: now, life: 700 });
        break;
      }
      case "ma":
        this.rabbit = { mask: e[1] as number, from: 0, ms: 0 };
        break;
      case "xg":
        this.deepFrame = parseDeepFrame(e);
        break;
      case "xd": {
        const name = String(e[1]);
        const a = Number(e[2]);
        this.deepFx.push([name, a]);
        if (this.deepFx.length > 8) this.deepFx.shift();
        if (name === "lunge" || name === "shock") this.deepMarks = [...this.deepMarks.filter((m) => m.at > now - 300), { kind: name, x: a, y: Number(e[3]), at: now + (name === "lunge" ? DEEP.boss.lunge.warnMs : DEEP.boss.shock.warnMs) }];
        else if (name === "open" || name === "phase" || name === "defeat") this.deepMarks = [];
        else if (name === "song") this.deepSung[a] = now;
        if ((name === "gasp" || name === "clank") && a !== this.you) break;
        if (name === "gasp" || name === "clank" || name === "wrong" || name === "open" || name === "phase" || name === "defeat") this.onNote?.({ kind: "deep", name });
        break;
      }
      case "xf":
        this.oathFrame = parseOathFrame(e);
        break;
      case "xe": {
        const name = String(e[1]);
        const arg = Number(e[2]);
        this.oathFx.push(name);
        if (this.oathFx.length > 8) this.oathFx.shift();
        if (name === "roots") {
          const p = this.players[arg];
          if (p) this.oathRoots = [...this.oathRoots.filter((m) => m.at > now - 500), { x: p.x, y: p.y, at: now + OATH.rootWarnMs }];
        } else if (name === "flood") this.oathFloodAt = now;
        else if (name === "open" || name === "phase") this.oathRoots = [];
        if ((name === "gasp" || name === "clank") && arg !== this.you) break;
        if (name === "gasp" || name === "clank" || name === "wrong" || name === "flooded" || name === "phase" || name === "kneel") this.onNote?.({ kind: "oath", name });
        break;
      }
      case "bf":
        this.bogFrame = parseBogFrame(e);
        break;
      case "bx": {
        const name = String(e[1]);
        this.bogFx.push(name);
        if (this.bogFx.length > 8) this.bogFx.shift();
        if (e[2] === this.you) this.onNote?.({ kind: "bog", name });
        break;
      }
      case "wr":
        this.rabbitRace = now + (e[1] as number);
        break;
      case "wl":
        this.rabbitRace = 0;
        this.onNote?.({ kind: "raceEnd", first: e[1] === 1 });
        break;
      case "mv":
        this.rabbit.from = now;
        this.rabbit.ms = e[1] as number;
        break;
      case "Zi": {
        // игрок вошёл в зону/вышел из неё (перенос): затемнение экрана; свою позицию задаёт ближайший снимок
        const slot = e[1] as number;
        const zone = e[2] as number;
        const dir = e[3] as number;
        const pv = this.players[slot];
        const def = INTERIORS[zone];
        if (pv && def && slot !== this.you) {
          // партнёр перенёсся: без «скольжения» через весь мир
          const to = dir === 1 ? def.spawn : dir === 2 ? { x: Number(e[4]), y: Number(e[5]) } : def.entrance.out;
          pv.x = to.x;
          pv.y = to.y;
          pv.track = new Track();
          pv.track.push(-1e12, to.x, to.y, false);
        }
        if (slot === this.you) {
          if (this.rabbit.ms && zone !== ISLE.zone && dir === 1) this.ferried++;
          this.rabbit = { mask: 0, from: 0, ms: 0 };
          this.zoneFadeAt = now;
          if (dir === 2) {
            this.onBeastSfx?.("rockfall", Number(e[4]), Number(e[5]));
            break;
          }
          this.onNote?.({ kind: dir === 1 ? "zoneEnter" : "zoneExit", zone });
          if (dir === 1 && def) this.onBeastSfx?.("zoneEnter", def.spawn.x, def.spawn.y);
        }
        break;
      }
      case "Zh": {
        if (e[1] === ISLE.zone) this.isleWork.set(e[2] as number, e[3] as number);
        break;
      }
      case "Vg": {
        this.passage = { pct: e[1] as number, at: performance.now() };
        break;
      }
      case "Wx": {
        this.storm = decodeStorm(e as number[]);
        this.passage = null;
        break;
      }
      case "Zo": {
        const zone = e[1] as number;
        const section = e[2] as number;
        if (this.zones[zone] && INTERIORS[zone] && section > 0 && section < INTERIORS[zone].sections.length) {
          this.zones[zone][0] |= 1 << section;
          this.walk = this.walkFor(this.gateOpen);
          this.sectionAt.set(`${zone}:${section}`, now);
          const cp = INTERIORS[zone].sections[section].checkpoint;
          this.onBeastSfx?.("gateOpen", cp.x, cp.y);
          this.onNote?.({ kind: "sectionOpen", zone, section });
        }
        break;
      }
      case "Zp": {
        const zone = e[1] as number;
        const point = e[2] as number;
        if (this.zones[zone] && INTERIORS[zone]?.points[point]) {
          this.zones[zone][1] |= 1 << point;
          if (INTERIORS[zone].sections.some((s) => s.gates?.some((g) => g.point === point))) this.walk = this.walkFor(this.gateOpen);
          const pt = INTERIORS[zone].points[point];
          this.onBeastSfx?.("inspect", pt.x, pt.y);
          this.onNote?.({ kind: "pointSeen", zone, point });
        }
        break;
      }
      case "Zr": {
        // ошибка в порядке маяков: огни гаснут
        const zone = e[1] as number;
        if (this.zones[zone]) this.zones[zone][1] &= ~(e[2] as number);
        if (this.fight?.[0] === zone && ((e[2] as number) >> this.fight[1]) & 1) this.fight = null;
        break;
      }
      case "Zw":
        if (this.fight?.[0] === (e[1] as number)) this.fight = null;
        break;
      case "Zq":
        this.fight = [e[1] as number, e[4] as number];
        this.onNote?.({ kind: "storyWave", zone: e[1] as number, round: e[2] as number });
        break;
      case "Zb":
        this.onNote?.({ kind: "mineOpened" });
        break;
      case "Xg": {
        const [, k, i, f, extra] = e as number[];
        const wasOpen = this.secretOpen;
        this.secret = { k: k & 7, i: i & 7, f: f & 15 };
        if (extra === 16) this.onNote?.({ kind: "gateLook" });
        if (extra === 1 || extra === 2 || extra === 4) {
          this.secretFx.putAt[extra] = now;
          this.onBeastSfx?.("gateSocket", SECRET.gate.x, SECRET.gate.y);
          this.onNote?.({ kind: "gatePut", bit: extra });
        }
        if (this.secretOpen && !wasOpen) {
          this.secretFx.openAt = now;
          this.zones[SECRET.sanctum][0] |= 2;
          this.walk = this.walkFor(this.gateOpen);
          this.onBeastSfx?.("gateRumble", SECRET.gate.x, SECRET.gate.y);
          this.onNote?.({ kind: "gateOpened" });
        }
        if (extra === 32) {
          this.secretFx.winAt = now;
          this.onNote?.({ kind: "secretWon" });
        }
        break;
      }
      case "Xk": {
        const [, slot, bit, x, y] = e as number[];
        this.secretFx.key = { slot, bit, at: now, x, y };
        this.onBeastSfx?.("keyFound", x, y);
        for (let q = 0; q < 14; q++) this.pushFx({ kind: "chip", x, y, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.5) * 170, born: now, life: 900, code: "c", n: q });
        this.pushFx({ kind: "ring", x, y, vx: 0, vy: 0, born: now, life: 800 });
        this.onNote?.({ kind: "keyFound", bit, mine: slot === this.you });
        break;
      }
      case "Xh": {
        const [, slot, bit, left, max] = e as number[];
        const o = bit === 1 ? SECRET.tree : bit === 4 ? SECRET.rock : null;
        if (!o) break;
        this.secretFx.hit[bit] = { at: now, left, max };
        const p = this.players[slot];
        if (p) this.startWork(p, bit === 1 ? 1 : 2, o.x, o.y, now);
        for (let k = 0; k < 4; k++) this.pushFx({ kind: "chip", x: o.x, y: o.y, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, born: now, life: 520, code: bit === 1 ? "w" : "c", n: k });
        const sfx = bit === 1 ? "chop" : "mine";
        if (slot === this.you) this.onSfx?.(sfx);
        else this.onSfxAt?.(sfx, o.x, o.y);
        break;
      }
      case "Xw":
        if (this.beast && this.beast.type === 4) this.beast.wards = Number(e[1]);
        break;
      case "Xr":
        this.secretFx.lootAt = now;
        this.onNote?.({ kind: "secretLoot" });
        break;
      case "Tv":
        if (e[1] === this.you) this.onNote?.({ kind: "pointSeen", zone: TEMPLE_ZONE, point: Number(e[2]) });
        break;
      case "Tq":
        this.templeReserve = Number(e[1]);
        break;
      case "Tm": {
        if (this.beast?.type === 3) this.beast.wards = Number(e[2]);
        const pt = INTERIORS[TEMPLE_ZONE].points[Number(e[1])];
        if (pt) this.onBeastSfx?.("guardianWard", pt.x, pt.y);
        break;
      }
      case "Tb":
        if (this.beast && this.beast.type >= 3) this.onBeastSfx?.("guardianWard", this.beast.x, this.beast.y);
        break;
      case "Tc":
        this.guardianWave = null;
        this.guardianCracks = [];
        this.guardianRocks = [];
        if (this.myZone === TEMPLE_ZONE) {
          this.slams.length = 0;
          this.cones.length = 0;
        }
        break;
      case "Tj":
        this.guardianWave = { x: Number(e[1]), y: Number(e[2]), at: now + Number(e[3]), ang: Number(e[4] ?? 0) };
        break;
      case "Tl":
        this.guardianRocks = this.guardianRocks.filter((q) => q.until > now);
        this.guardianRocks.push({ x: Number(e[1]), y: Number(e[2]), until: now + Number(e[4]) });
        this.applyEvent(["Z", e[1], e[2], e[3], e[4]], now);
        break;
      case "Tk":
        this.guardianCracks = this.guardianCracks.filter((q) => q.until > now);
        this.guardianCracks.push({ x: Number(e[1]), y: Number(e[2]), until: now + Number(e[3]) });
        break;
      case "Tw":
        this.onBeastSfx?.("inspect", Number(e[1]), Number(e[2]));
        break;
      case "Cr": {
        const x = Number(e[1]);
        const y = Number(e[2]);
        this.onBeastSfx?.("rockfall", x, y);
        if (interiorAt(x, y) !== TEMPLE_ZONE || (this.me && Math.hypot(this.me.x - x, this.me.y - y) < 450)) {
          this.shake.set(2000, now + 400);
        }
        break;
      }
      case "Ca": {
        const m = this.caveMobs.get(e[2] as number);
        if (m) {
          m.hp = e[3] as number;
          m.hitAt = now;
          if (m.kind === 6) {
            this.onBeastSfx?.("crystalHit", m.x, m.y);
            for (let k = 0; k < 4; k++) this.pushFx({ kind: "chip", x: m.x, y: m.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, born: now, life: 480, code: "c", n: k });
          } else if (m.kind === 4) {
            this.onBeastSfx?.("cubHurt", m.x, m.y);
          } else if (m.kind >= 2) {
            this.onAncientSfx?.("guardHit", m.x, m.y);
            for (let k = 0; k < 4; k++) this.pushFx({ kind: "chip", x: m.x, y: m.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, born: now, life: 480, code: "s", n: k });
          } else this.onBeastSfx?.(m.kind === 1 ? "batHurt" : "ratHurt", m.x, m.y);
        }
        break;
      }
      case "Ck": {
        if ((e[4] as number) === 6) {
          this.onBeastSfx?.("crystalBreak", e[2] as number, e[3] as number);
          for (let k = 0; k < 10; k++) this.pushFx({ kind: "chip", x: e[2] as number, y: e[3] as number, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.5) * 170, born: now, life: 700, code: "c", n: k });
        } else if ((e[4] as number) === 4) {
          this.onBeastSfx?.("cubDown", e[2] as number, e[3] as number);
          this.pushFx({ kind: "dust", x: e[2] as number, y: e[3] as number, vx: 0, vy: 0, born: now, life: 800, code: "s" });
        } else if ((e[4] as number) >= 2) {
          this.onAncientSfx?.("guardDown", e[2] as number, e[3] as number);
          for (let k = 0; k < 9; k++) this.pushFx({ kind: "chip", x: e[2] as number, y: e[3] as number, vx: (Math.random() - 0.5) * 150, vy: (Math.random() - 0.5) * 150, born: now, life: 640, code: "s", n: k });
          this.pushFx({ kind: "dust", x: e[2] as number, y: e[3] as number, vx: 0, vy: 0, born: now, life: 800, code: "s" });
        } else this.onBeastSfx?.((e[4] as number) === 1 ? "batHurt" : "ratHurt", e[2] as number, e[3] as number);
        this.pushFx({ kind: "ring", x: e[2] as number, y: e[3] as number, vx: 0, vy: 0, born: now, life: 500 });
        this.caveMobs.delete(e[1] as number);
        break;
      }
      case "Cv": {
        const m = this.caveMobs.get(e[1] as number);
        if (m) {
          m.biteAt = now;
          if (m.kind === 4) this.onBeastSfx?.("cubBite", m.x, m.y);
          else if (m.kind >= 2) this.onAncientSfx?.(m.kind === 2 ? "golemSlam" : "guardBite", m.x, m.y);
          else this.onBeastSfx?.(m.kind === 1 ? "batBite" : "ratBite", m.x, m.y);
        }
        break;
      }
      case "Cw": {
        const m = this.caveMobs.get(e[1] as number);
        if (m) {
          m.swoopAt = now;
          if (m.kind >= 2) this.onAncientSfx?.("golemWind", m.x, m.y);
          else this.onBeastSfx?.("batScreech", m.x, m.y);
        }
        break;
      }
      case "Yg":
        this.onBeastSfx?.("gateOpen", FORT.gate.x, FORT.gate.y);
        this.fort |= 2;
        this.walk = this.walkFor(true);
        this.onNote?.({ kind: "gateOpen" });
        break;
      case "Yc":
        this.fort |= 8;
        this.onNote?.({ kind: "courtReached" });
        break;
      case "Yv":
        this.fort |= 15;
        this.walk = this.walkFor(true);
        this.onNote?.({ kind: "surrender" });
        break;
      case "Zc":
        if ((e[1] as number) === 2) this.fort |= 1;
        this.foxCleared |= 1 << (e[1] as number);
        this.onNote?.({ kind: "zoneCleared", zone: e[1] as number });
        break;
      case "Fr": {
        let n = 0;
        if ((e[1] as number) >= 3) this.onBeastSfx?.("cageOpen", ((e[1] as number) === 3 ? FORT.cagesOuter : FORT.cagesInner).x, ((e[1] as number) === 3 ? FORT.cagesOuter : FORT.cagesInner).y);
        for (let i = 2; i < e.length; i++) {
          const r = this.residents.find((x) => x.id === e[i]);
          if (r) {
            r.st = RES_WAIT;
            r.cell = 0;
            this.cheer.set(r.id, now + 6000);
            n++;
          }
        }
        this.residentsRev++;
        this.onNote?.({ kind: "freedCells", n });
        break;
      }
      case "Fl": {
        let n = 0;
        for (let i = 2; i < e.length; i++) {
          const r = this.residents.find((x) => x.id === e[i]);
          if (r) {
            r.st = RES_BOAT;
            r.boatId = e[1] as number;
            this.cheer.set(r.id, now + 4000);
            n++;
          }
        }
        this.residentsRev++;
        this.onNote?.({ kind: "loadedBoat", n });
        break;
      }
      case "Fu": {
        let n = 0;
        for (let i = 2; i < e.length; i++) {
          const r = this.residents.find((x) => x.id === e[i]);
          if (r) {
            r.st = RES_HOME;
            r.boatId = 0;
            r.until = now + FOX_ISLE.homeMs;
            this.cheer.set(r.id, now + FOX_ISLE.homeMs);
            n++;
          }
        }
        this.residentsRev++;
        this.onNote?.({ kind: "unloadedBoat", n });
        break;
      }
      case "Rs": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = e[2] as number;
          r.until = 0;
          this.residentsRev++;
          if (r.st === RES_OK) this.onNote?.({ kind: "homeAgain", n: r.id });
        }
        break;
      }
      case "Sh": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) r.shornUntil = now + (e[2] as number);
        this.onNote?.({ kind: "sheared" });
        break;
      }
      case "Mu":
        this.mushAt[e[1] as number] = now + (e[2] as number);
        break;
      case "Hb": {
        const j = e[1] as number;
        this.herbAt[j] = now + (e[2] as number);
        const spot = this.herbSpots[j];
        if (spot) {
          for (let k = 0; k < 5; k++) this.pushFx({ kind: "leaf", x: spot.x, y: spot.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 40, born: now, life: 620, n: k });
          this.onSfxAt?.("fruit", spot.x, spot.y);
        }
        break;
      }
      case "Au": {
        const [, slot, idx, left, ms] = e as number[];
        const sp = goldSpots()[idx];
        if (!sp) return;
        const had = this.goldRes[idx] ?? 0;
        this.setGold(idx, left, ms, now);
        if (slot < 0) {
          if (left > had) this.pushFx({ kind: "star", x: sp.x, y: sp.y - 8, vx: 0, vy: 0, born: now, life: 700 });
          break;
        }
        this.shake.set(1000 + idx, now + 260);
        const p = this.players[slot];
        if (p) this.startWork(p, 2, sp.x, sp.y, now);
        for (let k = 0; k < 5; k++) this.pushFx({ kind: "chip", x: sp.x, y: sp.y, vx: (Math.random() - 0.5) * 110, vy: (Math.random() - 0.5) * 110, born: now, life: 520, code: GOLD.code, n: k });
        this.pushFx({ kind: "dust", x: sp.x, y: sp.y, vx: 0, vy: 0, born: now, life: 520, code: GOLD.code });
        if (p) this.pushFx({ kind: "fly", x: sp.x, y: sp.y, x2: p.x, y2: p.y, vx: 0, vy: 0, born: now, life: 320, code: GOLD.code });
        this.onMountainSfx?.("goldPing", sp.x, sp.y);
        break;
      }
      case "Mo":
        this.mineOpen = e[1] === 1;
        break;
      case "Hn": {
        const was = this.hen;
        this.setHen((e as number[]).slice(1));
        const h = this.hen;
        if (h.def !== was.def || h.waves !== was.waves) this.onNote?.({ kind: "henDefense", state: h.def, wave: h.waves + 1, total: h.total });
        if (h.pact && !was.pact) {
          this.onNote?.({ kind: "henPact" });
          this.onHenSfx?.("fanfare", HEN.king.x, HEN.king.y);
        }
        if (h.def === 2 && was.def !== 2) this.onHenSfx?.("alarm", HEN.center.x, HEN.center.y);
        break;
      }
      case "An":
        this.setAnc((e as number[]).slice(1), true);
        break;
      case "Aa":
        this.onAncientEvent(e[1] as number, e[2] as number, e[3] as number, now);
        break;
      case "Ts":
        this.setShop((e as number[]).slice(1));
        break;
      case "Td": {
        const [, slot, dir, id, qty] = e as number[];
        this.onNote?.({ kind: "tradeDeal", slot, dir, id, qty });
        break;
      }
      case "Hg": {
        const [, slot, res, n] = e as number[];
        this.henGaveAt = now;
        const p = this.players[slot];
        if (p) this.pushFx({ kind: "fly", x: p.x, y: p.y, x2: HEN.king.x, y2: HEN.king.y, vx: 0, vy: 0, born: now, life: 520, code: HEN_RES[res] === "f" ? "r" : HEN_RES[res] });
        this.onHenSfx?.("give", HEN.king.x, HEN.king.y);
        this.onNote?.({ kind: "henGave", slot, res, n });
        break;
      }
      case "Hr": {
        const [, id, phase] = e as number[];
        const o = HEN.repairs[id];
        if (!o) break;
        if (phase === 0) {
          this.henJobs.set(id, now);
          this.onNote?.({ kind: "henFixStart", id });
        } else {
          this.henJobs.delete(id);
          if (phase === 1) {
            this.henFixedAt.set(id, now);
            for (let k = 0; k < 8; k++) this.pushFx({ kind: "chip", x: o.x, y: o.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, born: now, life: 560, code: "w", n: k });
            this.pushFx({ kind: "dust", x: o.x, y: o.y, vx: 0, vy: 0, born: now, life: 700, code: "w" });
            this.onHenSfx?.("fixDone", o.x, o.y);
            this.onNote?.({ kind: "henFixed", id });
          } else this.onNote?.({ kind: "henFixFailed", id });
        }
        break;
      }
      case "Sm": {
        const was = this.smelt.d;
        this.setSmelt([e[1] as number, e[2] as number, e[3] as number], now);
        const s = SITES[SMELTER_SITE];
        if (this.smelt.d > was) this.onMountainSfx?.("smeltDone", s.x, s.y);
        break;
      }
      case "Ap": {
        let q: number[][] = [];
        try {
          const parsed: unknown = JSON.parse(String(e[1]));
          if (Array.isArray(parsed)) q = parsed as number[][];
        } catch {
          q = [];
        }
        this.setApoth([q, e[2] as number, String(e[3] ?? "").split(",").map((v) => Number(v) || 0)], now);
        break;
      }
      case "Rh": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.hp = e[2] as number;
          this.resThanks.set(r.id, now + EMOTE.showMs);
          if (this.residentAt(r, this.srvNow(now))) {
            const x = RESIDENT_POS.x;
            const y = RESIDENT_POS.y;
            this.spawnHeal(x, y, e[3] as number, now);
          }
        }
        this.onSfx?.("heal");
        break;
      }
      case "Hl": {
        const p = this.players[e[1] as number];
        if (p) this.spawnHeal(p.x, p.y, e[2] as number, now);
        if (e[1] === this.you) this.onSfx?.("heal");
        else if (p) this.onSfxAt?.("heal", p.x, p.y);
        break;
      }
      case "Gb": {
        this.farmPend.delete(e[1] as number);
        this.beds[e[1] as number] = { c: e[2] as number, soil: e[3] as number, g: e[4] as number, u: this.srvNow(now), w: this.srvNow(now) + (e[5] as number) };
        break;
      }
      case "Gt":
        this.gtools = e[1] as number;
        break;
      case "Gf":
        this.farmAction(e[1] as number, e[2] as string, e[3] as number, e[4] as number, now);
        break;
      case "Jb": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.job = e[2] as number;
          this.residentsRev++;
        }
        break;
      }
      case "V": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_WOUNDED;
          r.until = now + 30_000;
          this.residentsRev++;
          this.onNote?.({ kind: "wounded", id: r.id });
        }
        break;
      }
      case "v": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_OK;
          r.hp = r.kid ? 2 : 4;
          r.until = 0;
          this.residentsRev++;
        }
        break;
      }
      case "A": {
        this.windups.delete(e[1] as number);
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_TAKEN;
          r.carrier = e[2] as number;
          r.lair = e[3] as number;
          r.until = 0;
          this.residentsRev++;
          const w = this.wolves.get(e[2] as number);
          if (w) {
            w.carry = r.id;
            // житель на глазах запрыгивает волку на спину
            if (this.residentAt(r, this.srvNow(now))) this.pushFx({ kind: "hop", x: RESIDENT_POS.x, y: RESIDENT_POS.y, x2: w.x, y2: w.y, vx: 0, vy: 0, born: now, life: 450, n: r.kid ? 1 : 0 });
          }
          this.onNote?.({ kind: "grabbed", id: r.id, lair: r.lair });
        }
        break;
      }
      case "L": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.carrier = 0;
          r.lair = e[2] as number;
          r.until = now + (e[3] as number);
          this.onNote?.({ kind: "delivered", id: r.id, lair: r.lair });
        }
        break;
      }
      case "F": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_OK;
          r.carrier = 0;
          r.until = 0;
          r.hp = r.kid ? 2 : 4;
          this.residentsRev++;
          const x = (e[3] as number) || SITES[r.home]?.x || 0;
          const y = (e[4] as number) || SITES[r.home]?.y || 0;
          this.pushFx({ kind: "ring", x, y, vx: 0, vy: 0, born: now, life: 900 });
          this.pushFx({ kind: "star", x, y, vx: 0, vy: -60, born: now, life: 800 });
          this.onSfx?.("rescue");
          this.onNote?.({ kind: "freed", id: r.id, how: e[2] as number });
        }
        break;
      }
      case "X": {
        const r = this.residents.find((x) => x.id === e[1]);
        if (r) {
          r.st = RES_CURSED;
          r.carrier = e[2] as number;
          r.until = 0;
          this.residentsRev++;
          const w = this.wolves.get(e[2] as number);
          if (w) w.carry = r.id;
          this.onNote?.({ kind: "cursedRes", id: r.id });
        }
        break;
      }
      case "E":
        this.onNote?.({ kind: "guardHired" });
        break;
      case "gd": {
        const g = this.guards.find((x) => x.id === e[1]);
        if (g) {
          g.hp = e[2] as number;
          const P = this.guardPos(g, now);
          this.pushFx({ kind: "dmg", x: P.x, y: P.y, vx: 0, vy: -46, born: now, life: 700, n: e[3] as number });
        }
        break;
      }
      case "ga": {
        const w = this.wolves.get(e[2] as number);
        if (w) {
          w.hurtUntil = now + 180;
          w.hp = e[3] as number;
          this.pushFx({ kind: "star", x: w.x, y: w.y, vx: 0, vy: -50, born: now, life: 380 });
        }
        break;
      }
      case "O": {
        const id = e[1] as number;
        if (id >= 0 && id < this.structHp.length) {
          const was = this.structHp[id];
          this.structHp[id] = e[2] as number;
          if (e[2] === 0 && was !== 0) this.onNote?.({ kind: "structDown", site: id });
        }
        break;
      }
      case "Q": {
        const prev = this.siege;
        this.siege = { wave: e[1] as number, total: e[2] as number, left: e[3] as number, night: e[4] === 1 };
        const done = prev.night && !this.siege.night;
        if (this.siege.wave !== prev.wave || this.siege.night !== prev.night) this.onNote?.({ kind: "siege", wave: this.siege.wave, total: this.siege.total, night: this.siege.night, done });
        break;
      }
      default:
        break;
    }
  }

  /** Стволы стоящих елей долины: то же выталкивание, что на сервере. */
  private collideFirs(p: PlayerView) {
    if (!this.winter.on("valley") || !inValley(p.x, p.y)) return;
    for (let i = 0; i < FIR_TREES.length; i++) {
      const [fx, fy, size] = FIR_TREES[i];
      const r = (FIR_TRUNK * size) / 100;
      if (Math.abs(fx - p.x) >= r || Math.abs(fy - p.y) >= r || this.winter.firs.get(i) === 0) continue;
      const d = Math.hypot(p.x - fx, p.y - fy) || 1;
      if (d >= r) continue;
      const x = fx + ((p.x - fx) / d) * r;
      const y = fy + ((p.y - fy) / d) * r;
      if (insideRects(x, y, this.walk)) [p.x, p.y] = [x, y];
    }
  }

  /** Построенное здание твёрдое, как на сервере (выталкиваем). */
  private collide(p: PlayerView) {
    this.collideFirs(p);
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const R = SOLID_RADIUS[SITES[i].type] ?? 64;
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        const x = SITES[i].x + (dx / d) * R;
        const y = SITES[i].y + (dy / d) * R;
        // за край территории не выталкиваем (как сервер): оттуда moveWithin не выпустит
        if (insideRects(x, y, this.walk)) {
          p.x = x;
          p.y = y;
        }
      }
    }
  }

  /** Лёгкое экспоненциальное сглаживание к цели (с учётом dt); большой разрыв - сразу. */
  private follow(o: { x: number; y: number }, tx: number, ty: number, dt: number) {
    const dx = tx - o.x;
    const dy = ty - o.y;
    if (dx * dx + dy * dy > 90000) {
      o.x = tx;
      o.y = ty;
      return;
    }
    const k = 1 - Math.exp(-dt / REMOTE_SMOOTH);
    o.x += dx * k;
    o.y += dy * k;
  }

  /** Кадр: передбачення свого руху, інтерполяція решти за серверною шкалою часу, старіння ефектів. Усе за dt, без залежності від частоти кадрів. */
  update(now: number) {
    const dtMs = Math.min(100, Math.max(0, now - this.lastNow));
    const dt = dtMs / 1000;
    this.lastNow = now;
    // затримка показу чужих: тік + джиттер; змінюється плавно, щоб не «тягнути» час
    if (this.off !== null) {
      const target = Math.min(320, Math.max(TICK_MS + 10, TICK_MS + this.jit + 10));
      if (this.delay === 0) this.delay = target;
      else {
        const d = target - this.delay;
        this.delay += Math.max(-0.1 * dtMs, Math.min(0.5 * dtMs, d));
      }
    }
    const rt = this.off === null ? 0 : now - this.off - this.delay;
    // ночь осады: затемнение плавное
    const nk = Math.max(this.siege.night ? 1 : 0, this.off === null ? 0 : darknessOf(this.hour(now)));
    this.nightK += Math.max(-dt * 0.5, Math.min(dt * 0.5, nk - this.nightK));
    for (const g of this.guards) {
      if (g.mode === 1 && g.st === 0) {
        const k = 1 - Math.exp(-dt * 10);
        g.x += (g.tx - g.x) * k;
        g.y += (g.ty - g.y) * k;
      }
    }
    // лодки: курс рисуется плавно; под пилотом - его позиция, идущая сама - по знимкам, иначе стоит; след на воде, гребля
    for (const b of this.boats) {
      const pilot = this.players.find((q) => q && q.online && q.boat === 1 && q.boatId === b.id);
      const ox = b.x;
      const oy = b.y;
      if (pilot) {
        b.x = pilot.x;
        b.y = pilot.y;
        b.ang = pilot.ang;
        b.back = false;
      } else if (b.back && this.off !== null) {
        b.track.at(rt);
        this.follow(b, b.track.rx, b.track.ry, dt);
      }
      const target = b.ang;
      let da = target - b.sang;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      b.sang += da * Math.min(1, dt * 8);
      const moved = Math.hypot(b.x - ox, b.y - oy);
      const sp = dt > 0 ? moved / dt : 0;
      b.speed += (Math.min(sp, 260) - b.speed) * Math.min(1, dt * 6);
      b.oar = (b.oar + dt * (2 + b.speed * 0.045) * (pilot || b.back ? 1 : 0)) % (Math.PI * 2);
      if ((pilot?.moving || b.back) && b.speed > 20 && now - b.wakeAt > 70) {
        b.wakeAt = now;
        this.wake.push({ x: b.x - Math.cos(b.sang) * 34, y: b.y - Math.sin(b.sang) * 34, born: now });
      }
    }
    this.pickBoat();
    if (this.eagle && now - this.eagle.born > (this.eagle.st >= 3 ? 5000 : 15_000)) this.eagle = null;
    for (const [id, b] of this.birds) if (b.hitAt ? now - b.hitAt > BIRD_FALL_MS : now - b.born > BIRD_LIFE_MS) this.birds.delete(id);
    for (const [id, f] of this.feathers) if (f.pickedAt ? now - f.pickedAt > FEATHER_PICK_MS : now - f.born > FEATHER_LIFE_MS) this.feathers.delete(id);
    for (const [id, a] of this.arrows) if (a.endAt && now - a.endAt > (a.endKind === 2 ? 2400 : 220)) this.arrows.delete(id);
    let wj = 0;
    for (let i = 0; i < this.wake.length; i++) if (now - this.wake[i].born < 1800) this.wake[wj++] = this.wake[i];
    this.wake.length = wj;
    for (let i = this.catches.length - 1; i >= 0; i--) if (now - this.catches[i].born > 1400) this.catches.splice(i, 1);
    if (this.ship.launch === 2) this.navTrack.at(rt);
    this.updateCart(dt, rt);
    this.winter.festive.update(now, dt);
    const rug = this.carpet;
    if (rug && rug.phase > 1) {
      const k = 1 - Math.exp(-dt * 10);
      rug.x += (rug.tx - rug.x) * k;
      rug.y += (rug.ty - rug.y) * k;
    }
    for (const p of this.players) {
      if (!p) continue;
      if (p.sit > -SWING_SIT) p.swingStart = undefined;
      if (rug && this.riding(p.slot)) {
        p.x = rug.x + (p.slot === rug.owner ? -CARPET.seat : CARPET.seat);
        p.y = rug.y;
        p.ang = rug.ang;
        p.moving = false;
      } else if (this.winter.festive.rides(p.slot) && this.winter.festive.sleigh) {
        // пассажир сидит в санях и движется вместе с ними
        const s = this.winter.festive.sleigh;
        p.x = s.x;
        p.y = s.y;
        p.ang = s.ang;
        p.moving = false;
      } else if (this.winter.holds(p.slot)) {
        // лестница и сани: позицию ведёт сервер, клиент плавно следует за ней
        const k = 1 - Math.exp(-dt * 12);
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        p.moving = this.winter.sledOf(p.slot) >= 0 && Math.hypot(dx, dy) > 3;
        if (p.moving) p.ang = Math.atan2(dy, dx);
        p.x += dx * k;
        p.y += dy * k;
      } else if (p.slot === this.you && this.winter.ski(p.slot) && !p.flying) {
        // перед стартом гонки лыжи стоят
        const still = !p.online || p.stunned || p.hp <= 0 || (this.winter.run(p.slot, now)?.ms ?? 0) < 0;
        if (still) this.winter.stopSki();
        const pw = still ? 0 : this.inputPw;
        const [nx, ny] = this.winter.skiStep(p.x, p.y, this.inputAng, pw, this.speed, dt);
        const moved = Math.hypot(nx - p.x, ny - p.y);
        [p.x, p.y] = moveWithin(this.playerWalk(p.x, p.y), p.x, p.y, nx, ny);
        this.collide(p);
        if (pw > 0) p.ang = this.inputAng;
        p.moving = moved > 0.3;
        // сервер ведёт ту же физику: расхождение мягко гасим
        const ex = p.tx - p.x;
        const ey = p.ty - p.y;
        const far = Math.hypot(ex, ey);
        if (far > 60 || (p.srvStill && far > 2 && !pw)) {
          const k = 1 - Math.exp(-dt * 4);
          p.x += ex * k;
          p.y += ey * k;
        }
      } else if (p.cart && this.cart) {
        const cart = this.cart;
        [p.x, p.y] = p.cart === 1 ? cartPusherPoint(this.walk, this.sites, cart.x, cart.y, cart.sang) : [cart.x, cart.y];
        p.moving = p.cart === 1 && cart.moving;
      } else if (this.sea.inWater(p.slot, performance.now())) {
        p.moving = false;
      } else if (this.trophyHand(p.slot)) {
        // на палубе трофея: положение в координатах его корпуса
        const b = this.trophyHand(p.slot)!;
        const at = this.trophyPos;
        const [x, y] = deckToWorld(at.x, at.y, at.h, b.v, b.u);
        p.moving = Math.hypot(x - p.x, y - p.y) > 0.6;
        if (p.slot === this.you && this.inputPw > 0) p.ang = this.inputAng;
        [p.x, p.y] = [x, y];
      } else if (this.pirates.boarder(p.slot, performance.now())) {
        // на палубе пиратов: положение в координатах их корабля
        const b = this.pirates.boarder(p.slot, performance.now())!;
        const at = this.pirates.pos;
        const [x, y] = deckToWorld(at.x, at.y, at.h, b.v, b.u);
        p.moving = Math.hypot(x - p.x, y - p.y) > 0.6;
        if (p.slot === this.you && this.inputPw > 0) p.ang = this.inputAng;
        [p.x, p.y] = [x, y];
      } else if (p.deck && this.ship.launch === 2) {
        this.stepDeckPlayer(p, dt, rt, now);
      } else if (p.slot === this.you && p.boat > 0) {
        // в лодке: пассажир идёт за сервером, пилот ведёт лодку сам (тот же поворот и скорость, что на сервере) и мягко сверяется
        if (p.boat === 1 && p.online && p.hp > 0 && this.inputPw > 0) {
          let da = this.inputAng - this.boatAng;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          this.boatAng += Math.sign(da) * Math.min(Math.abs(da), BOAT.turn * dt);
          const align = Math.max(0.25, Math.cos(Math.min(Math.abs(da), Math.PI / 2)));
          const sp = BOAT.speed * BOAT.levels[this.boatLvl - 1].speedMul * this.inputPw * align * dt;
          const obstacles = boatObstacles(this.chapter, !!this.sites[DOCK_SITE]?.built);
          const tx = p.x + Math.cos(this.boatAng) * sp;
          const ty = p.y + Math.sin(this.boatAng) * sp;
          // шлюпка ходит в открытом море и не заходит в корпус корабля; точные берега проверит сервер
          if (p.boatId === DINGHY.id) {
            const nv = this.navNow;
            const [v, u] = worldToDeck(nv.x, nv.y, nv.h, tx, ty);
            if (Math.abs(v) >= SHIP.beam / 2 + 8 || u <= -8 || u >= SHIP.len + 8) [p.x, p.y] = [tx, ty];
          } else [p.x, p.y] = moveBoat(obstacles, p.x, p.y, tx, ty, this.chapter);
          p.ang = this.boatAng;
          p.moving = true;
          const ex = p.tx - p.x;
          const ey = p.ty - p.y;
          if (Math.hypot(ex, ey) > 40) {
            const k = 1 - Math.exp(-dt * 3);
            [p.x, p.y] = moveBoat(obstacles, p.x, p.y, p.x + ex * k, p.y + ey * k, this.chapter);
          }
        } else {
          p.moving = false;
          const k = 1 - Math.exp(-dt * 10);
          p.x += (p.tx - p.x) * k;
          p.y += (p.ty - p.y) * k;
        }
      } else if (p.slot === this.you) {
        if (p.online && !p.stunned && p.hp > 0 && this.inputPw > 0) {
          const gm = (p.flying ? WINGS.speedMul : (p.guard ? SHIELD.speedMul : 1)) * this.winter.festive.speedMul(p.slot);
          const nx = p.x + Math.cos(this.inputAng) * this.speed * gm * this.inputPw * dt;
          const ny = p.y + Math.sin(this.inputAng) * this.speed * gm * this.inputPw * dt;
          [p.x, p.y] = p.flying ? moveFlying(this.chapter, this.walk, p.x, p.y, nx, ny) : moveWithin(this.playerWalk(p.x, p.y), p.x, p.y, nx, ny);
          [p.x, p.y] = this.winter.festive.tether(p.slot, p.x, p.y);
          p.ang = this.inputAng;
          p.moving = true;
          if (!p.flying) this.collide(p);
          // сервер уже стоїть, а ми ще йдемо (стіна/будівля на його боці): м'яко підтягуємо, не телепортуємо
          if (p.srvStill && now - this.moveSince > STILL_GRACE_MS) {
            const ex = p.tx - p.x;
            const ey = p.ty - p.y;
            if (Math.hypot(ex, ey) > PULL_DIST) {
              const k = 1 - Math.exp(-dt * 4);
              p.x += ex * k;
              p.y += ey * k;
            }
          }
        } else {
          p.moving = false;
          // зупинились: плавно сходимось із сервером, але лише коли він сам стоїть (інакше його позиція ще «в дорозі»)
          if (p.srvStill) {
            const k = 1 - Math.exp(-dt * 8);
            p.x += (p.tx - p.x) * k;
            p.y += (p.ty - p.y) * k;
          }
        }
      } else if (this.off !== null) {
        p.track.at(rt);
        this.follow(p, p.track.rx, p.track.ry, dt);
        p.moving = p.online && p.track.rmoving;
      }
      if (p.moving) p.phase += dt * 9;
      if (p.flying && p.slot === this.you && now - this.flapAt > 520) {
        this.flapAt = now;
        this.onSfx?.("wingFlap");
      }
    }
    for (const w of this.wolves.values()) {
      if (this.off === null) break;
      w.track.at(rt);
      const dx = w.track.rx - w.x;
      const dy = w.track.ry - w.y;
      if (dx * dx + dy * dy > 1) w.ang = Math.atan2(dy, dx);
      this.follow(w, w.track.rx, w.track.ry, dt);
    }
    // лисы острова: плавно к позиции сервера
    if (this.isleFoxes.size) {
      const k = 1 - Math.pow(0.0005, dt);
      for (const f of this.isleFoxes.values()) {
        const dx = f.tx - f.x;
        const dy = f.ty - f.y;
        if (dx * dx + dy * dy > 4) f.ang = Math.atan2(dy, dx);
        f.x += dx * k;
        f.y += dy * k;
      }
    }
    if (this.caveMobs.size) {
      const k = 1 - Math.pow(0.0005, dt);
      for (const m of this.caveMobs.values()) {
        const dx = m.tx - m.x;
        const dy = m.ty - m.y;
        const d = Math.hypot(dx, dy);
        if (d > 300) {
          m.x = m.tx;
          m.y = m.ty;
        } else {
          m.x += dx * k;
          m.y += dy * k;
          m.walk += d * k;
        }
      }
    }
    this.updateAncient(now);
    this.updateBeast(dt, now);
    // эффекты и тряска без создания массивов в каждом кадре
    let j = 0;
    for (let i = 0; i < this.fx.length; i++) if (now - this.fx[i].born < this.fx[i].life) this.fx[j++] = this.fx[i];
    this.fx.length = j;
    if (this.shake.size) for (const [i, until] of this.shake) if (now > until) this.shake.delete(i);
  }

  /** Игрок на палубе идущего корабля: положение в системе корабля, мир считается от позы корабля на момент показа (никаких телепортаций и расхождений с кораблём). */
  private stepDeckPlayer(p: PlayerView, dt: number, rt: number, now: number) {
    const nv = this.navNow;
    if (p.slot === this.you) {
      const pinned = this.ship.nav.helm === p.slot;
      if (p.online && !p.stunned && p.hp > 0 && this.inputPw > 0 && !pinned) {
        [p.lv, p.lu] = deckStep(p.lv, p.lu, nv.h, this.inputAng, this.speed * this.inputPw * dt);
        p.ang = this.inputAng;
        p.moving = true;
        if (p.srvStill && now - this.moveSince > STILL_GRACE_MS) {
          const ex = p.slv - p.lv;
          const ey = p.slu - p.lu;
          if (Math.hypot(ex, ey) > PULL_DIST) {
            const k = 1 - Math.exp(-dt * 4);
            p.lv += ex * k;
            p.lu += ey * k;
          }
        }
      } else {
        p.moving = false;
        // остановились: сходимся с сервером лишь когда он сам уже стоит (его позиция иначе ещё «в дороге»)
        if (p.srvStill) {
          const k = 1 - Math.exp(-dt * 8);
          p.lv += (p.slv - p.lv) * k;
          p.lu += (p.slu - p.lu) * k;
        }
      }
      if (Math.hypot(p.slv - p.lv, p.slu - p.lu) > 90) {
        p.lv = p.slv;
        p.lu = p.slu;
      }
    } else if (this.off !== null) {
      p.dtrack.at(rt);
      const k = 1 - Math.exp(-dt * 20);
      p.lv += (p.dtrack.rx - p.lv) * k;
      p.lu += (p.dtrack.ry - p.lu) * k;
      p.moving = p.online && p.dtrack.rmoving && Math.hypot(p.dtrack.rx - p.lv, p.dtrack.ry - p.lu) > 0.2;
    }
    // стоящий на палубе поворачивается вместе с кораблём (иначе при повороте корабля персонаж «скользил» бы боком)
    if (!p.moving) p.ang += nv.w * dt;
    [p.x, p.y] = deckToWorld(nv.x, nv.y, nv.h, p.lv, p.lu);
  }

  /** Звук атаки зверя: рёв-предупреждение сразу, удар - когда предупреждение закончится. */
  private beastAttackSound(type: number, code: number, x: number, y: number, ms: number, now: number) {
    const later = (name: BeastSfx) => this.delayed.push({ at: now + ms, name, x, y });
    const bear = type === 0;
    const sfx = this.onBeastSfx;
    if (!sfx) return;
    if (type >= 3) {
      sfx(code === 3 ? "guardianWake" : code === 9 ? "rockWarn" : "guardianWindup", x, y);
      if (code === 10 || code === 7 || code === 2) later("guardianImpact");
      return;
    }
    if (type === 2) {
      // пещерный медведь: предупреждение сейчас, удар - когда оно закончится (обвал звучит по событию `Cr`)
      if (code === 0) later("caveSwipe");
      else if (code === 1) {
        sfx("caveRoar", x, y);
        later("caveCharge");
      } else if (code === 3) sfx("caveRoar", x, y);
      else if (code === 9) sfx("rockWarn", x, y);
      return;
    }
    switch (code) {
      case 0: // удар лапой
        later("bearSwipe");
        break;
      case 1: // рывок: рёв сейчас
        sfx(bear ? "bearRoar" : "kingDash", x, y);
        if (bear) later("bearSlam");
        else later("kingDash");
        break;
      case 2: // удар по площади
        sfx("bearRoar", x, y);
        later("bearSlam");
        break;
      case 3:
        sfx(bear ? "bearRoar" : "kingRoar", x, y);
        break;
      case 4:
        sfx("kingLaugh", x, y);
        break;
      case 5:
        later("kingThrow");
        break;
      case 6:
        later("kingTrap");
        break;
      case 7:
        later("kingSlash");
        break;
      case 8:
        sfx("kingLaugh", x, y);
        later("kingDash");
        break;
    }
  }

  /** Зверь: плавное движение, шаги, срок атаки и исчезновение после победы; секторы и снаряды лис. */
  private updateBeast(dt: number, now: number) {
    if (this.delayed.length) {
      const keep: typeof this.delayed = [];
      for (const d of this.delayed) {
        if (now >= d.at) this.onBeastSfx?.(d.name, d.x, d.y);
        else keep.push(d);
      }
      this.delayed = keep;
    }
    const b = this.beast;
    if (b) {
      if (b.dyingAt) {
        if (now - b.dyingAt > 2500) this.beast = null;
      } else {
        const k = 1 - Math.exp(-dt * 7);
        const dx = b.tx - b.x;
        const dy = b.ty - b.y;
        const moved = Math.hypot(dx, dy);
        if (moved > 0.5 && !b.atk) b.ang = Math.atan2(dy, dx);
        b.x += dx * k;
        b.y += dy * k;
        if (moved > 1.2) {
          b.walk += moved * k;
          const stride = b.type === 0 || b.type === 2 ? 70 : 46;
          const step = Math.floor(b.walk / stride);
          if (step !== this.beastStep) {
            this.beastStep = step;
            this.onBeastSfx?.(b.type >= 3 ? "guardianImpact" : b.type === 0 ? "bearStep" : b.type === 2 ? "caveStep" : "kingStep", b.x, b.y);
          }
        }
        if (b.atk && now > b.atk.until + 400) b.atk = null;
      }
    }
    if (this.cones.length) this.cones = this.cones.filter((c) => now < c.until + 150);
    if (this.foeShots.size) for (const [id, sh] of this.foeShots) if (now - sh.born > sh.life + 200) this.foeShots.delete(id);
  }

  private updateCart(dt: number, rt: number) {
    const cart = this.cart;
    if (!cart) return;
    const [tx, ty, degrees] = cart.pose;
    const me = this.me;
    const localDriver = me?.cart === 1 && me.online;
    const oldX = cart.x;
    const oldY = cart.y;
    const serverAng = degrees * Math.PI / 180;
    if (localDriver) {
      if (!cart.localDriver || Math.hypot(tx - cart.x, ty - cart.y) > SNAP_DIST ||
        !cartPositionClear(this.walk, this.sites, cart.x, cart.y)) {
        [cart.x, cart.y, cart.ang] = [tx, ty, serverAng];
        cart.v = 0;
      }
      const able = !me.stunned && me.hp > 0;
      const live = able && this.inputPw > 0;
      if (!able) cart.v = 0;
      const [step, v] = cartPace(cart.v, live ? this.speed * CART.speedMul * this.inputPw : 0, dt);
      cart.v = able ? v : 0;
      if (able && step > 0) {
        const ang = live ? this.inputAng : cart.ang;
        const { x, y } = cart;
        [cart.x, cart.y] = moveCart(this.walk, this.sites, cart.x, cart.y, cart.x + Math.cos(ang) * step, cart.y + Math.sin(ang) * step);
        if (cart.x !== x || cart.y !== y) cart.ang = Math.atan2(cart.y - y, cart.x - x);
        else cart.v = 0;
      } else {
        cart.ang = serverAng;
      }
      const error = Math.hypot(tx - cart.x, ty - cart.y);
      // пока катимся по инерции или сервер ещё в пути, не тянем назад: колёса не должны дёргаться
      if (error > PULL_DIST || !able || (!live && cart.v === 0 && !cart.pose[3])) {
        const k = 1 - Math.exp(-dt * 9);
        [cart.x, cart.y] = moveCart(this.walk, this.sites, cart.x, cart.y, cart.x + (tx - cart.x) * k, cart.y + (ty - cart.y) * k);
      }
    } else {
      cart.v = 0;
      cart.track.at(rt);
      this.follow(cart, cart.track.rx, cart.track.ry, dt);
      cart.ang = serverAng;
    }
    cart.localDriver = !!localDriver;
    const delta = cart.ang - cart.sang;
    cart.sang += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 14);
    const distance = Math.hypot(cart.x - oldX, cart.y - oldY);
    cart.moving = distance > dt * 3;
    if (dt > 0 && distance < 40) cart.pace += (distance / dt - cart.pace) * Math.min(1, dt * 12);
    if (cart.moving && distance < 40) cart.roll = (cart.roll + distance / 13) % (Math.PI * 2);
  }

  /** Достать/убрать свой меч сразу по нажатию; возвращает новое состояние. */
  toggleArmed(now: number): boolean {
    const p = this.me;
    if (!p) return true;
    p.armed = !p.armed;
    p.armedAt = now;
    return p.armed;
  }

  /** Свой замах мечом сразу по нажатию (без ожидания сервера); false - ещё перезаряжается. */
  swing(now: number): boolean {
    const p = this.me;
    if (!p || !p.armed || !p.online || p.stunned || p.guard || this.carriedChest) return false;
    if (p.weapon === 1) {
      // лук: перезарядка 1,2 с, нужны стрелы; тетива натягивается перед выстрелом
      if (!p.hasBow || p.arrows <= 0 || now - p.shotAt < BOW.shootMs) return false;
      p.shotAt = now;
      p.drawAt = now;
      return true;
    }
    if (now - p.swingAt < SWING_COOLDOWN_MS) return false;
    p.swingAt = now;
    p.swingAng = p.ang;
    return true;
  }

  /** Выбрать оружие локально (сразу), сервер подтвердит. */
  setWeaponLocal(w: number) {
    const p = this.me;
    if (!p) return;
    p.weapon = w;
    p.armed = true;
    p.armedAt = this.lastNow;
  }

  setGuardLocal(on: boolean) {
    const p = this.me;
    if (p) p.guard = on;
  }

  setAutoLocal(on: boolean, now: number) {
    const p = this.me;
    if (!p) return;
    p.auto = on;
    this.autoAt = now;
  }

  /** Рядом есть ресурс, который можно добыть вручную (для кнопки, когда автодобыча выключена). */
  gatherTarget(): boolean {
    const p = this.me;
    if (!p || p.auto || p.hp <= 0 || p.boat || p.cart || this.carriedChest) return false;
    if (this.winter.on("valley") && inValley(p.x, p.y)) {
      return FIR_TREES.some(([x, y, size], i) => this.winter.firs.get(i) !== 0 && Math.hypot(x - p.x, y - p.y) - (FIR_TRUNK * size) / 100 < 52);
    }
    for (let i = 0; i < this.map.nodes.length; i++) {
      if (this.res[i] <= 0 || !nodeActive(this.map.nodes[i], this.chapter)) continue;
      const n = this.map.nodes[i];
      if (n.kind === "ore" && !this.sites[6]?.built) continue;
      if (Math.hypot(n.x - p.x, n.y - p.y) < 52) return true;
    }
    return false;
  }

  /** Новий намір руху від джойстика/клавіатури. true - змінився суттєво (треба слати). */
  setInput(ang: number, pw: number): boolean {
    let da = Math.abs(ang - this.inputAng);
    if (da > Math.PI) da = Math.PI * 2 - da;
    const changed = Math.abs(pw - this.inputPw) > 0.04 || (pw > 0 && da > 0.04);
    if (changed) {
      if (this.inputPw === 0 && pw > 0) this.moveSince = this.lastNow;
      this.inputAng = ang;
      this.inputPw = pw;
    }
    return changed;
  }

  /** Здание, выбранное для кнопки в прошлый раз: удерживается, пока игрок не отошёл дальше «выходного» радиуса. */
  private nearId = -1;

  /**
   * Ближайшее построенное здание, до которого игрок достаёт (для кнопки взаимодействия); -1 если нет.
   * Гистерезис: кнопка появляется на `reach + USE_ENTER`, но пропадает только за `reach + USE_EXIT`
   * (сервер принимает действие до `reach + 20`), а уже выбранное здание не «перебивается» соседним, пока игрок рядом с ним.
   * Так дрожание координат от снапшотов на границе радиуса не включает и выключает кнопку.
   */
  /** Здание можно открыть (панель): построено, либо это площадка, строящаяся со склада и уже открытая главой. */
  siteUsable(i: number): boolean {
    if (this.sites[i].built) return true;
    // площадку можно достроить из панели, когда уже есть склад (до него платить нечем, кроме рюкзака)
    return SITES[i].chapter <= this.chapter && (STORE_BUILT.includes(SITES[i].type) || !!this.sites[SITES.findIndex((s) => s.type === "storage")]?.built);
  }

  nearSite(): number {
    const p = this.me;
    if (!p || p.hp <= 0) {
      this.nearId = -1;
      return -1;
    }
    const cur = this.nearId;
    if (cur >= 0 && this.siteUsable(cur) && Math.hypot(SITES[cur].x - p.x, SITES[cur].y - p.y) <= reachOf(SITES[cur]) + USE_EXIT) return cur;
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < SITES.length; i++) {
      if (!this.siteUsable(i)) continue;
      const d = Math.hypot(SITES[i].x - p.x, SITES[i].y - p.y);
      if (d <= reachOf(SITES[i]) + USE_ENTER && d < bd) {
        bd = d;
        best = i;
      }
    }
    this.nearId = best;
    return best;
  }

  /** Сколько каждого ресурса несёт своя овечка (по символам carry). */
  carriedOf(code: string): number {
    const c = this.me?.carry ?? "";
    let n = 0;
    for (let i = 0; i < c.length; i++) if (c[i] === code) n++;
    return n;
  }

  /** Всего на складе. */
  /** Еда на складе (запасы в дорогу), как на сервере. */
  foodTotal(): number {
    let n = 0;
    for (const k in this.store) if (k !== "q" && (k in NEEDS.foodGain || k in FRUIT_HEAL)) n += this.store[k];
    return n;
  }

  noBoat(): BoatView {
    return { id: 0, built: false, x: BOAT_DOCK.x, y: BOAT_DOCK.y, ang: Math.PI / 2, sang: Math.PI / 2, track: new Track(), back: false, oar: 0, speed: 0, px: 0, py: 0, wakeAt: 0 };
  }

  private makeBoat(id: number, x: number, y: number, deg: number): BoatView {
    const ang = (deg * Math.PI) / 180;
    const b: BoatView = { id, built: true, x, y, ang, sang: ang, track: new Track(), back: false, oar: 0, speed: 0, px: x, py: y, wakeAt: 0 };
    b.track.push(-1e12, x, y, false);
    return b;
  }

  boatById(id: number): BoatView | undefined {
    return this.boats.find((b) => b.id === id);
  }

  /** Лодка, идущая домой сама: [id, x, y, угол°, 1]. */
  private applyBoatRow(r: number[], st: number) {
    const b = this.boatById(r[0]);
    if (!b) return;
    b.ang = (((r[3] ?? 0) * Math.PI) / 180) % (Math.PI * 2);
    b.back = r[4] === 1;
    b.track.push(st, r[1], r[2], true);
    if (!b.back) {
      b.x = r[1];
      b.y = r[2];
    }
  }

  /** «Рабочая» лодка для кнопок: своя; иначе ближайшая со свободным местом в радиусе посадки; иначе просто ближайшая. */
  private pickBoat() {
    const me = this.me;
    if (!this.boats.length) {
      if (this.boat.built) this.boat = this.noBoat();
      return;
    }
    if (me?.boat) {
      this.boat = this.boatById(me.boatId) ?? this.boats[0];
      return;
    }
    let best: BoatView | undefined;
    let bd = Infinity;
    for (const b of this.boats) {
      if (!me) break;
      const full = this.players.filter((q) => q && q.boat > 0 && q.boatId === b.id).length >= 2;
      const d = Math.hypot(b.x - me.x, b.y - me.y) + (full ? 400 : 0);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    this.boat = best ?? this.boats[0];
  }

  /** Своя овечка рядом с лодкой (можно сесть). */
  canBoard(): boolean {
    const p = this.me;
    return !!p && this.boat.built && !p.cart && p.boat === 0 && Math.hypot(this.boat.x - p.x, this.boat.y - p.y) <= BOAT.boardRange && this.players.filter((q) => q && q.boat > 0 && q.boatId === this.boat.id).length < 2;
  }

  atCart(): boolean {
    const p = this.me;
    const cart = this.cart;
    return !!p && p.hp > 0 && p.online && !p.boat && !!cart &&
      (p.cart !== 0 || Math.hypot(p.x - cart.x, p.y - cart.y) <= CART.boardRange - 6);
  }

  /** Уровень и вместимость телеги (нет телеги - 1-й уровень). */
  get cartLevel(): number {
    return this.cart?.level ?? 1;
  }

  cartCap(): number {
    return cartCapOf(this.cartLevel);
  }

  /** Со 2-го уровня телега - хранилище: из неё можно брать в рюкзак. */
  cartTakeLocked(): boolean {
    return cartTakeLocked(this.cartLevel);
  }

  /** Построенная кузница, к которой можно подогнать телегу (первая из построенных). */
  forgeSite(): number {
    return SITES.findIndex((d, i) => d.type === "forge" && this.sites[i]?.built);
  }

  /** Телега стоит у кузницы `site`, а игрок рядом с телегой: можно улучшать. */
  cartAtForge(site = this.forgeSite()): boolean {
    const p = this.me;
    const cart = this.cart;
    if (site < 0 || !this.sites[site]?.built || !cart || !p || p.hp <= 0 || !p.online || p.boat) return false;
    return cartNearForge(SITES[site], cart, p, p.cart !== 0);
  }

  /** Данные для блока «Улучшить телегу»: уровень, цена, хватает ли на складе, рядом ли кузница. */
  cartUpgrade(site = this.forgeSite()) {
    return cartUpgradeState(this.cartLevel, this.store, !!this.cart && site >= 0, this.cartAtForge(site));
  }

  /** Уровень обычных лодок 1..3. */
  boatLvl = 1;
  /** Сигналы колокольчиков по слотам (мс клиента). */
  bells: { until: number; cdAt: number }[] = [{ until: 0, cdAt: 0 }, { until: 0, cdAt: 0 }];
  onBell?: (kind: "ring" | "ask", slot: number) => void;
  /** До какого времени камера показывает напарника. */
  lookUntil = 0;

  /** Где показывать сигнал овечки: она сама, вход на её территорию или выход из своей. null - нечего показать. */
  signalPoint(slot: number): { x: number; y: number } | null {
    const p = this.players[slot];
    if (!p) return null;
    const mine = this.myZone;
    const theirs = interiorAt(p.x, p.y);
    if (mine === theirs) return p;
    if (mine >= 0) return INTERIORS[mine].exit;
    const gate = INTERIORS[theirs].entrance;
    return gate.x > -1000 ? gate : gate.out;
  }

  /** Ключ территории напарника, если она не та же, что у меня ("" - рядом; "outside" - он снаружи). */
  partnerPlace(): string {
    const p = this.players[1 - this.you];
    if (!p) return "";
    const theirs = interiorAt(p.x, p.y);
    if (theirs === this.myZone) return "";
    return theirs < 0 ? "outside" : INTERIORS[theirs].key;
  }

  lookTarget(now: number): { x: number; y: number } | null {
    return this.lookUntil > now ? this.signalPoint(1 - this.you) : null;
  }

  /** Все сундуки на своей овечке (два - только крепкое телосложение). */
  get carriedChests(): ChestView[] {
    return this.chests.filter((c) => c.carrier === this.you);
  }

  /** С такими сундуками можно летать. */
  get chestsAllowFlight(): boolean {
    return this.carriedChests.every((c) => c.lv >= CHEST.flyLevel);
  }

  /** Несёт ли своя овечка сундук (тогда добыча, бой, крылья, рыбалка и телега недоступны). */
  get carriedChest(): ChestView | undefined {
    return this.chests.find((c) => c.carrier === this.you);
  }

  chestById(id: number): ChestView | undefined {
    return this.chests.find((c) => c.id === id);
  }

  /** Сундуки на земле рядом со своей овечкой (ближайший первым). */
  chestsNear(reach = CHEST.reach): ChestView[] {
    const p = this.me;
    return p && p.hp > 0 && p.online && !p.boat && !p.cart ? chestsNearOf(this.chests, p.x, p.y, reach) : [];
  }

  /** Что можно сделать с сундуками прямо сейчас: открыть/поднять ближайший, поставить свой. */
  chestActions(): { near: number; pick: boolean; place: boolean; open: boolean; carried: number[] } {
    const p = this.me;
    const near = this.chestsNear()[0];
    const carried = this.carriedChests;
    const carrying = carried.length > 0;
    // второй сундук поднимает только крепкая овечка после 30-й главы
    const room = !carrying || (carried.length === 1 && p?.body === 2 && this.chapter >= ADVANCED_CHAPTER);
    const free = !!p && p.hp > 0 && p.online && !p.boat && !p.cart && !p.flying && !p.sit;
    return { near: near?.id ?? 0, pick: !!near && free && room, place: carrying && free, open: !!near, carried: carried.map((c) => c.id) };
  }

  /** Панель сундука открыта / закрыта (для крышки и звука). */
  setChestOpen(id: number, now: number) {
    if (this.openChest === id) return;
    const old = this.chestById(this.openChest);
    if (old) old.closeAt = now;
    const chest = this.chestById(id);
    if (chest) chest.openAt = now;
    this.openChest = chest ? id : 0;
  }

  /** Рюкзак своей овечки: [код, сколько] в порядке появления. */
  rucksack(): [string, number][] {
    return countCodes(this.me?.carry ?? "");
  }

  /** Сколько свободно в рюкзаке. */
  get bagFree(): number {
    return Math.max(0, this.cap - this.carried);
  }

  cartAtStore(): boolean {
    const store = SITES[SITE_STORAGE];
    return this.atCart() && !!this.cart && this.sites[SITE_STORAGE].built &&
      Math.hypot(store.x - this.cart.x, store.y - this.cart.y) <= CART.storeRange - 4;
  }

  /** Можно выйти на берег (в лодке и берег близко). */
  canLeave(): boolean {
    const p = this.me;
    if (!p || !p.boat) return false;
    return nearestWalk(this.walk, p.x, p.y)[2] <= BOAT.shoreRange;
  }

  /** Освобождённые, ждущие перевозки (на острове) и в лодке. */
  get waiting(): number {
    return this.residents.filter((r) => r.st === RES_WAIT).length;
  }

  get passengers(): number {
    return this.residents.filter((r) => r.st === RES_BOAT && r.boatId === this.boat.id).length;
  }

  /** Кнопка лодки с жителями: 1 посадить (лодка у острова, есть ждущие), 2 высадить (лодка у домашнего причала, есть пассажиры), 0 - нет. */
  ferryMode(): number {
    const p = this.me;
    if (!p || p.hp <= 0 || !this.boat.built) return 0;
    if (!p.boat && Math.hypot(this.boat.x - p.x, this.boat.y - p.y) > BOAT.boardRange * 1.5) return 0;
    if (this.passengers > 0 && Math.hypot(this.boat.x - BOAT_DOCK.x, this.boat.y - BOAT_DOCK.y) <= FERRY.homeRange) return 2;
    const S = FOX_ISLE.safe;
    if (this.waiting > 0 && this.passengers < FERRY.cap && Math.hypot(this.boat.x - S.x, this.boat.y - S.y) <= FERRY.loadRange) return 1;
    return 0;
  }

  /** Кнопка действия у лис: 1 открыть клетки, 2 открыть ворота крепости, 0 - нет. */
  freeMode(): number {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat || this.chapter < 19) return 0;
    if (this.chapter >= 24 && p.y >= FORT.yard.y0 - 60 && p.x >= FORT.yard.x0 && p.x <= FORT.yard.x1) {
      const G = FORT.gate;
      if (!(this.fort & FORT_BIT.gate) && this.fort & FORT_BIT.yard && Math.hypot(p.x - G.x, p.y - G.y) <= G.reach) return 2;
      const O = FORT.cagesOuter;
      if (this.fort & FORT_BIT.gate && this.residents.some((r) => r.st === RES_FOX && r.cell === 3) && Math.hypot(p.x - O.x, p.y - O.y) <= O.r + FORT.freeReach) return 1;
      return 0;
    }
    if (!this.residents.some((r) => r.st === RES_FOX && r.cell > 0 && r.cell < 3)) return 0;
    for (const Z of FOX_ISLE.zones) if (Math.hypot(p.x - Z.x, p.y - Z.y) <= Z.r + FOX_ISLE.freeReach) return 1;
    return 0;
  }

  /** Кнопка «открыть клетки / ворота»: игрок у центра зоны с пленницами или у ворот крепости. */
  canFree(): boolean {
    return this.freeMode() !== 0;
  }

  /** Ближайший взрослый здоровый житель, которого можно стричь (есть ножницы). */
  shearTarget(now: number): ResidentView | null {
    const p = this.me;
    if (!p || p.hp <= 0 || p.boat || !(this.gtools & 4) || this.off === null) return null;
    const T = this.srvNow(now);
    let best: ResidentView | null = null;
    let bd = 100;
    for (const r of this.shownResidents()) {
      if (r.kid || r.st !== RES_OK || r.shornUntil > now) continue;
      if (!this.residentAt(r, T)) continue;
      const d = Math.hypot(RESIDENT_POS.x - p.x, RESIDENT_POS.y - p.y);
      if (d < bd) {
        bd = d;
        best = r;
      }
    }
    return best;
  }

  /** Есть удочка и вода рядом: с берега, причала или лодки. */
  canFish(): boolean {
    const p = this.me;
    return !!p && !p.cart && !this.carriedChest && this.rod && p.hp > 0 && nearestWater(this.chapter, p.x, p.y).d <= FISH.range - 5;
  }

  get stored(): number {
    let n = 0;
    for (const k in this.store) n += this.store[k];
    return n;
  }

  /** Сумарна кількість у рюкзаку власної овечки (для HUD). */
  get carried(): number {
    return this.me?.carry.length ?? 0;
  }
}
