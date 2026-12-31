import type { NavHazard } from './flock.nav';
import { generateLava, inLava, lavaBlocked, type LavaLayout } from './flock.lava';
import {
  bankOf,
  generateTreasure,
  inRiverBand as treasureInBand,
  inWater,
  onBridge,
  outsideIsland,
  randomBankPoint,
  treasureBlocked,
  treasureWelcome,
  type TreasureLayout,
} from './flock.treasure';
import { valleyAvailable, valleyBlocked, valleyCovered, valleyGlide, valleyPushOut, type ValleyCfg } from './flock.valley';
import { SnowGrid, segmentCircleHit, segmentClosest } from './flock.snow';
import { iceRinkAt, iceStep, inIce, type IceRink } from './flock.ice';
import { candyFactor, candyWelcome, generateCandy, inAnyCandy, inCurrent, inRiverBand, inSticky, onCookie, type CandyLayout } from './flock.candy';
import type { SlowZone } from './flock.nav';
import { generateSky, inCore, nearestCloudPoint, onCloud, randomCorePoint, type SkyLayout } from './flock.sky';
import {
  BONUS_KINDS,
  FLOCK_CONFIG,
  FLOCK_MAPS,
  isNightOpen,
  NUM_SKINS,
  bossSkinForMap,
  MONSTER_SKIN,
  isSelectableSkin,
  ARTIFACT,
  isArtifactId,
  skinPerkOf,
  type SkinPerk,
  type MapLayout,
  type ThornCfg,
  type BonusKind,
} from './flock.config';
import { SpatialGrid } from './flock.grid';
import { coliseumGeometry } from './flock.coliseum.geo';

import { castleMap, type TeamRules } from './flock.castles';

const C = FLOCK_CONFIG;
const TWO_PI = Math.PI * 2;
const CHUNKS = Math.ceil(C.worldSize / C.chunkSize);

export type Rng = () => number;

/** Додаткова відстань підбору їжі понад радіус клітини (візуальний дотик до спрайта). */
/** Пустий бонус скіна (боти й скіни без бонусу). */
const NO_PERK: SkinPerk = Object.freeze({});
export const FOOD_REACH = C.foodRadius * C.foodTouch;
/** Буфер для stepFood: без виділення масиву на кожну клітину щотіку. */
const EAT: Food[] = [];

export type ThornSpec = { x: number; y: number; mass: number };

/** Маса куща з рівномірним розподілом за радіусом (радіус ~ sqrt(маса)): і вузькі, і широкі кущі трапляються часто. */
function randomThornMass(rng: Rng, cfg: ThornCfg): number {
  const lo = Math.sqrt(cfg.massMin);
  const hi = Math.sqrt(cfg.massMax);
  const k = (lo + rng() * (hi - lo)) / cfg.sizeDivisor;
  return k * k;
}

/**
 * Випадкова розкладка кущів для нової арени: випадкова кількість, мінімальна відстань між кущами й від країв,
 * без центру світу (запасна точка появи), маса (отже й розмір) трохи різна. Чиста функція від rng - тестується окремо.
 */
export function generateThorns(
  rng: Rng,
  cfg: ThornCfg = C.thorns,
  world: number = C.worldSize,
  layout: MapLayout = 'scatter',
  /** Заборонена точка (лава з відступом): кущі там не ставляться. */
  avoid?: (x: number, y: number, mass: number) => boolean,
): ThornSpec[] {
  const count = cfg.min + Math.floor(rng() * (cfg.max - cfg.min + 1));
  const out: ThornSpec[] = [];
  const mid = world / 2;
  const span = world - 2 * cfg.edgeMargin;
  // центри купок (clusters): 3-4 точки, довкола яких сидять кущі
  const hubs =
    layout === 'clusters'
      ? Array.from({ length: 3 + Math.floor(rng() * 2) }, () => ({
          x: cfg.edgeMargin + rng() * span,
          y: cfg.edgeMargin + rng() * span,
        }))
      : [];
  const candidate = (n: number) => {
    if (layout === 'clusters') {
      const h = hubs[n % hubs.length];
      const a = rng() * TWO_PI;
      const d = rng() * world * 0.1;
      return { x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d };
    }
    if (layout === 'village') {
      // половина домиков тесной деревней в центре, остальные разбросаны по краям
      if (n % 2 === 0) {
        const a = rng() * TWO_PI;
        const d = Math.sqrt(rng()) * world * 0.14;
        return { x: mid + Math.cos(a) * d, y: mid + Math.sin(a) * d };
      }
    }
    if (layout === 'bethlehem') {
      // домики вдоль улиц: точка на случайной дороге (по x или по y), с отступом от её края в сторону
      const B = C.bethlehem;
      const lane = world * B.lanes[Math.floor(rng() * B.lanes.length)];
      const along = cfg.edgeMargin + rng() * span;
      const off = (rng() < 0.5 ? -1 : 1) * (B.laneHalf + B.houseGap + Math.sqrt(cfg.massMax) * 2.2 * rng());
      return rng() < 0.5 ? { x: lane + off, y: along } : { x: along, y: lane + off };
    }
    if (layout === 'valley') {
      // половина ёлок - густой лес на юго-востоке, остальные по всей долине (озеро отсекает avoid)
      if (n % 2 === 0) {
        const F = C.valley.forest;
        const a = rng() * TWO_PI;
        const d = Math.sqrt(rng()) * F.r;
        return { x: F.x + Math.cos(a) * d, y: F.y + Math.sin(a) * d };
      }
    }
    if (layout === 'ring') {
      const a = rng() * TWO_PI;
      const d = world * 0.3 + (rng() - 0.5) * world * 0.08;
      return { x: mid + Math.cos(a) * d, y: mid + Math.sin(a) * d };
    }
    return { x: cfg.edgeMargin + rng() * span, y: cfg.edgeMargin + rng() * span };
  };
  const valid = (x: number, y: number) =>
    x >= cfg.edgeMargin &&
    y >= cfg.edgeMargin &&
    x <= world - cfg.edgeMargin &&
    y <= world - cfg.edgeMargin &&
    Math.hypot(x - mid, y - mid) >= cfg.centerClear;
  for (let n = 0; n < count; n++) {
    // «найкращий кандидат»: з кількох випадкових точок беремо ту, що найдалі від уже поставлених, -
    // розсип випадковий, але рівномірний (без злиплих кущів і великих порожніх зон)
    let best: { x: number; y: number } | null = null;
    let bestD = -1;
    let tries = cfg.candidates;
    for (let attempt = 0; attempt < cfg.candidates * 4; attempt++) {
      const { x, y } = candidate(n);
      if (!valid(x, y)) continue;
      if (avoid && avoid(x, y, cfg.massMax)) continue;
      let d = Infinity;
      for (const t of out) d = Math.min(d, Math.hypot(t.x - x, t.y - y));
      if (d < cfg.minGap) continue;
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
      if (--tries <= 0) break;
    }
    if (best) out.push({ ...best, mass: randomThornMass(rng, cfg) });
  }
  return out;
}

/** Номер випадкової карти (за вагами FLOCK_MAPS[].weight; рівні ваги - рівна ймовірність). */
export function pickMapId(rng: Rng, exclude?: number, atMs: number = Date.now()): number {
  // не повторяємо попередню карту підряд (якщо є з чого вибирати); карта режиму не береться, нічна - лише у вікні й з вагою x
  const night = isNightOpen(atMs);
  // карти з weight 0 (вимкнені: «Небо», «Арена») у вибір не потрапляють
  const regular = FLOCK_MAPS.filter((m) => !m.team && m.weight > 0 && (!m.night || night) && (!m.valley || valleyAvailable(atMs)));
  const pool = regular.length > 1 ? regular.filter((m) => m.id !== exclude) : regular;
  let total = 0;
  const wt = (m: (typeof FLOCK_MAPS)[number]) => (m.night ? m.weight * C.night.weightMultiplier : m.weight);
  for (const m of pool) total += wt(m);
  let r = rng() * total;
  for (const m of pool) {
    r -= wt(m);
    if (r < 0) return m.id;
  }
  return pool[pool.length - 1].id;
}

export interface Cell {
  id: number;
  pid: number;
  x: number;
  y: number;
  mass: number;
  /** Імпульс від поділу / кидка / вибуху об кущ, згасає. */
  vx: number;
  vy: number;
  mergeAt: number;
  /** Імунітет до куща (щоб клітина не вибухала щотіку). */
  thornImmuneUntil: number;
  /** Скільки мс центр клітини вже над порожнечею (карта «Небо»). */
  voidMs?: number;
  /** Скільки мс центр клітини вже у воді («Острів скарбів»): після sharkMs її з'їдає акула. */
  waterMs?: number;
  /** Останній берег ШІ-клітини на острові (-1 північний, 1 південний): повертаємо туди, якщо імпульс виніс у воду. */
  bank?: -1 | 1;
  /** «Рождественская история»: скорость скольжения (flock.valley.ts). */
  gx?: number;
  gy?: number;
  /** Тріщини льоду під клітиною 0..1 (карта «Зимовий мороз», див. flock.ice.ts). */
  ice?: number;
}

export interface Player {
  id: number;
  name: string;
  skin: number;
  /** Надітий артефакт (0 - нічого; ARTIFACT.*). Ставить сервер за БД при вході; ботам завжди 0. */
  artifact: number;
  bot: boolean;
  /** «Вожак»: свої розпад і стеля маси, старт із більшою масою. */
  boss: boolean;
  /** «Арена»: вовк хвилі (бот; їсть овець, його їдять овечки) і тигр-бос (урон від дотиків овець замість з'їдання). */
  wolf: boolean;
  tiger: boolean;
  /** «Арена»: осколок вовка після влучання стріли (бот): не полює, тікає від овець, не їсть, живе fragExpiresAt; глибина розколу й pid першого вовка. */
  frag?: boolean;
  fragDepth?: number;
  fragOrigin?: number;
  fragExpiresAt?: number;
  /** Точка появи (ворота «Арени»); без неї - безпечна точка. */
  spawnPoint?: { x: number; y: number };
  /** «Арена»: запас стріл у гравця, час останнього пострілу, запит пострілу цього тіку. */
  arrows: number;
  arrowShotAt: number;
  wantArrow: boolean;
  /** «Снежная деревня»: снежков в кармане, время последнего броска и запрос броска этого тика. */
  snowballs: number;
  snowballShotAt: number;
  wantSnowball: boolean;
  /** Лише тигр: здоров'я у влученнях (hp з максимуму maxHp), хто скільки разів влучив (pid -> влучань), швидкість для упередження. */
  hp?: number;
  maxHp?: number;
  hitsBy?: Map<number, number>;
  vx?: number;
  vy?: number;
  px?: number;
  py?: number;
  /** «Лавове чудовисько» (орда карти «Вулкан»): бот без рубінів і без місця в таблиці лідерів, лаву ігнорує. Маса появи - у bossStart. */
  monster: boolean;
  /** Лише Вожак: маса появи, поріг таяння й поточна стеля маси (залежать від лідера на мить появи). */
  bossStart: number;
  bossDecayFrom: number;
  bossCeil: number;
  /** Лава не вбиває до цього моменту (старт, повернення з паузи, «Хрест»); гравець на паузі захищений завжди. */
  lavaSafeUntil: number;
  /** Загинув у лаві (екран смерті: «згорів»). */
  burned: boolean;
  /** Загинув, впавши з хмари (карта «Небо»). */
  fell: boolean;
  /** Провалився під лід («Зимовий мороз»). */
  iced: boolean;
  /** З'їла акула («Острів скарбів»). */
  shark: boolean;
  /** Скільки маси з'їдено зі скринь («Острів скарбів»): іде в рекорди й топ, але не в рекорди дня, серію першого місця й нагороди. */
  chestMass: number;
  /** Остання підказка «Міст не витримає» (мс світового часу). */
  bridgeHintAt: number;
  /** Відносить річкою за край світу («Цукеркова країна»). */
  swept: boolean;
  /** Були «Крильця» на попередньому тіку (щоб м'яко повернути на хмару, коли вони скінчаться над порожнечею). */
  hadWings: boolean;
  /** Загинув поза колом режиму «Звужуване коло». */
  zoneDeath: boolean;
  alive: boolean;
  /** Карта «Ніч»: заряд світла від їжі (0..night.chargeCap), гасне з часом. */
  light: number;
  /** Режим «Замки»: команда (1 - вівці, 2 - вовки; 0 - звичайна арена). */
  team: number;
  cells: Cell[];
  angle: number;
  power: number;
  effects: Partial<Record<BonusKind, number>>;
  frozenUntil: number;
  /** Коли спливає розгін на старті (мс світового часу). */
  boostUntil: number;
  wantSplit: boolean;
  wantThrow: boolean;
  /** Кнопка «Прискорення» утримується: кожен ввід із нею продовжує до now+SPRINT_HOLD_MS (клієнт шле ~10/с; обрив мережі = відпустив). */
  sprintUntil: number;
  /** «Прискорення» діє цього тіку (кнопка + умови за масою; ботам і паузі - ні). */
  sprinting: boolean;
  lastSplitAt: number;
  lastThrowAt: number;
  spawnedAt: number;
  /** Зимние артефакты: когда в следующий раз сработает «Шапка Санты» / «Подарок» (0 - не заведено, ставится лениво). */
  artSantaAt: number;
  artGiftAt: number;
  /** Пауза після розриву зʼєднання: стоїть, недоторкана, нікого не їсть, ефекти не тікають. */
  paused: boolean;
  pausedAt: number;
  diedAt: number;
  total: number;
  maxMass: number;
  topMs: number;
  killed: string[];
  kills: number;
  killerPid: number;
  /** Лічильники щоденних завдань (читає й обнуляє менеджер арени раз на кілька секунд; без звернень до БД). */
  qFood: number;
  qSprintMs: number;
  /** Скільки разів цей гравець за поточне життя запускав «Зорепад» (ліміт C.zorepad.maxPerPlayerLife). */
  zorepadCount: number;
  /** «Хрест»: «Друге життя» у цьому житті вже використане. */
  reviveUsed: boolean;
  /** Игрок печатает в чате игры: пока now < typingUntil, его не едят (см. C.typing). */
  typingUntil: number;
  typingSince: number;
  typingBlockUntil: number;
  /** Швидка фраза над овечкою (id з FLOCK_CONFIG.phrases.ids; until - мс світового часу). Скидається смертю й народженням. */
  phrase: { id: number; until: number; /** Свій текст (id = 0). */ text?: string } | null;
  /** Довільні дані ШІ. */
  brain?: unknown;
}

/** Вид їжі-шерсті: малюється окремим спрайтом (ножиці її більше не залишають, вид лишається для старих клієнтів). */
export const FOOD_KIND_WOOL = 3;
export interface Food {
  id: number;
  x: number;
  y: number;
  kind: number;
  /** Своя маса (для шерсті після «Ножиць»); без неї - стандартна foodMass. */
  mass?: number;
}
export interface Thorn {
  id: number;
  x: number;
  y: number;
  mass: number;
}
export interface Blob {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornAt: number;
  ownerPid: number;
}
export interface Bonus {
  id: number;
  x: number;
  y: number;
  kind: BonusKind;
}

/** Зірка події «Зорепад»: падає fallMs, підбирається після landAt. */
/** Калюжа «Дощу»: уповільнює клітини, чий центр у колі. */
export interface Puddle {
  id: number;
  x: number;
  y: number;
  r: number;
}

/** «Вітер»: a - напрям (рад), w - за скільки мс почнеться снос, l - скільки мс він триватиме. */
export interface WindEvent {
  a: number;
  w: number;
  l: number;
}

/** Старт дощу: l - скільки мс триватиме дощ, d - скільки підсихають калюжі після нього, p - [id, x, y, r]. */
export interface RainEvent {
  l: number;
  d: number;
  p: [number, number, number, number][];
}

export interface Star {
  id: number;
  x: number;
  y: number;
  landAt: number;
  expiresAt: number;
  /** 0 - зірка «Зорепаду», 1 - льодяник з бонуса «Льодяник». */
  kind?: number;
  mass?: number;
}
/** «Цукерковий дощ»: велика цукерка, що вже підсвічена й ще падає (landAt - мить удару). */
export interface RainCandy {
  id: number;
  x: number;
  y: number;
  landAt: number;
}
/** Подія для клієнтів: [0, тривалість] старт; [1, id, x, y, fallMs] зірка з'явилась; [2, id, pid] з'їдена (pid 0 - зникла сама). */
export type StarEvent =
  | [0, number]
  | [1, number, number, number, number, number?]
  | [2, number, number];

export const FOOD_ADD = 1;
export const FOOD_DEL = 0;
export const FOOD_MOVE = 2;
export interface FoodEvent {
  op: number;
  food: Food;
  chunk: number;
  oldChunk: number;
}

/** Подія «Ножиць» для клієнтів: де спрацювало, радіус, хто підібрав і кого підстригло. */
export interface ScissorsEvent {
  x: number;
  y: number;
  r: number;
  taker: number;
  victims: number[];
  /** Скільки маси отримав той, хто взяв ножиці. */
  gain: number;
}

export interface DeathEvent {
  pid: number;
  killerPid: number;
}

/** Бонуси, що з'являються як звичайні (без рідкісних «Ножиць»: їх спавнить окремий шанс). */
const REGULAR_BONUS_KINDS = BONUS_KINDS.filter(
  (k) => k !== 'scissors' && k !== 'eagle' && k !== 'pipe' && k !== 'lantern' && k !== 'jar' && k !== 'wings' && k !== 'heart' && k !== 'gift' && k !== 'candy',
);

/** Вид їжі «Веселка» (0-2 - трава й квіти; 3 - шерсть після «Ножиць»; 4 - лише карта «Небо»). */
export const RAINBOW_KIND = 4;
/** «Скриня зі скарбом» («Острів скарбів»): цінна їжа. */
export const TREASURE_KIND = 5;

export const radiusOf = (mass: number) => C.radiusK * Math.sqrt(mass);
/**
 * Множник швидкості з «Прискоренням»: +speedBonus до решти бонусів, але не вище maxSpeedMultiplier
 * (і ніколи не нижче того, що було без ривка: ривок швидкість не віднімає).
 */
/** Скільки мс «Прискорення» тримається після останнього вводу з утриманою кнопкою. */
const SPRINT_HOLD_MS = 450;

export const sprintedMultiplier = (m: number) =>
  Math.min(m * (1 + C.sprint.speedBonus), Math.max(m, C.sprint.maxSpeedMultiplier));

export const speedOf = (mass: number) =>
  Math.max(C.minSpeed, C.baseSpeed * Math.pow(mass, C.speedMassExp));
export const chunkIndexOf = (x: number, y: number) => {
  const cx = Math.min(CHUNKS - 1, Math.max(0, Math.floor(x / C.chunkSize)));
  const cy = Math.min(CHUNKS - 1, Math.max(0, Math.floor(y / C.chunkSize)));
  return cy * CHUNKS + cx;
};
export const CHUNKS_PER_SIDE = CHUNKS;

export class FlockWorld {
  now = 0;
  tickNo = 0;
  readonly players = new Map<number, Player>();
  readonly cellsById = new Map<number, Cell>();
  readonly foodById = new Map<number, Food>();
  readonly foodChunks: Map<number, Food>[] = Array.from(
    { length: CHUNKS * CHUNKS },
    () => new Map(),
  );
  readonly thorns: Thorn[] = [];
  readonly blobs: Blob[] = [];
  readonly bonuses: Bonus[] = [];
  readonly foodEvents: FoodEvent[] = [];
  /** «Зорепад»: зірки на арені й події цього тіку (очищаються щотіку, як foodEvents). */
  readonly stars: Star[] = [];
  readonly starEvents: StarEvent[] = [];
  /** «Цукерковий дощ»: цукерки, що ще не впали, і події цього тіку ([id, x, y, мс до удару]). */
  readonly rainCandies: RainCandy[] = [];
  readonly candyRainEvents: [number, number, number, number][] = [];
  private candyRainNextAt = 0;
  private nextCandyId = 1;
  readonly scissorsEvents: ScissorsEvent[] = [];
  /** pid гравців, що цього тіку ожили від «Хреста» (очищається щотіку). */
  readonly reviveEvents: number[] = [];
  /** «Дощ»: поточна подія (null - нема) і калюжі; rainEvents - що розіслати цього тіку (старт). */
  private rain: { endsAt: number; dryUntil: number } | null = null;
  readonly puddles: Puddle[] = [];
  /** Режим «Звужуване коло»: поточне коло (null - режиму нема). Клітини поза ним втрачають масу (stepCircle). */
  circle: { x: number; y: number; r: number } | null = null;
  readonly rainEvents: RainEvent[] = [];
  private rainNextAt = 0;
  /** «Вітер»: поточна подія (startAt - початок сносу, у світовому часі; до нього - лише попередження) і її повідомлення цього тіку. */
  private wind: { startAt: number; endsAt: number; angle: number } | null = null;
  private windNextAt = 0;
  readonly windEvents: WindEvent[] = [];
  private zActive = false;
  private zUntil = 0;
  private zNextSpawnAt = 0;
  private zNextStartAt = 0;
  private nextStarId = 1;
  readonly deaths: DeathEvent[] = [];
  /** Клітини, що цього тіку згоріли в лаві: [x, y, радіус] (очищається щотіку). */
  readonly lavaEvents: [number, number, number][] = [];
  /** Клітини, що цього тіку впали з хмари: [x, y, радіус] (очищається щотіку). */
  readonly fallEvents: [number, number, number][] = [];
  /** Хмари (лише карта «Небо»). */
  readonly sky: SkyLayout | null = null;
  /** «Веселок» на полі (не більше C.sky.rainbow.maxCount). */
  private rainbowCount = 0;
  private rainbowTimer = 0;
  /** Річка лави (лише карта «Вулкан»). */
  readonly lava: LavaLayout | null = null;
  /** Хто зараз перший за масою (для "часу в топ-1"). */
  leaderPid = 0;
  /** Заборонені для ШІ смуги (див. flock.nav.ts); лавова карта заповнює. */
  hazards: NavHazard[] = [];
  /** «Цукеркова країна»: зони карамелі, створені разом з ареною (null - інша карта). */
  candy: CandyLayout | null = null;
  /** «Зимовий мороз»: каток по центру (null - інша карта). */
  ice: IceRink | null = null;
  /** «Рождественская история»: геометрия и лёд (null - другая карта). */
  valley: ValleyCfg | null = null;
  /** «Острів скарбів»: острів, річка й мости (null - інша карта). */
  treasure: TreasureLayout | null = null;
  /** Коло острова для ШІ (flock.nav): поза ним вода. */
  island: { cx: number; cy: number; r: number } | null = null;
  /** Скрині на березі: id їжі й коли зникне. */
  private readonly chests: { id: number; expiresAt: number }[] = [];
  private nextChestAt = 0;
  /** Береги чергуються для їжі, бонусів, звізд і точок появи: на обох порівну. */
  private bankToggle: -1 | 1 = 1;
  /** Гравці, чия клітина щойно відштовхнута від моста (їм іде підказка «Міст не витримає»). */
  readonly bridgeHints: number[] = [];
  /** «Снежная деревня»: сетка снега с общими тропами (null - другая карта). */
  snow: SnowGrid | null = null;
  /** Снежки на земле, в полёте и события тика (manager рассылает: 'sba' предметы, 'sbs' броски, 'sbh' попадания, 'sbc' карман). */
  readonly snowItems: { id: number; x: number; y: number }[] = [];
  private readonly snowShots: { id: number; pid: number; x0: number; y0: number; vx: number; vy: number; t0: number; endT: number; lastT: number; blocked: boolean }[] = [];
  private nextSnowId = 1;
  private snowballTimer = 0;
  readonly snowItemAdd: [number, number, number][] = [];
  readonly snowItemDel: number[] = [];
  /**
   * true: события бросков не стираются в начале тика, их очищает менеджер после рассылки. Бросок «Снежков» (кнопка, боты) происходит
   * ДО world.tick: раньше событие стиралось в начале тика, `sbs` не уходил и клиенты не видели полёт снежка (видели только попадание).
   */
  keepShotEvents = false;
  readonly snowShotEvents: { id: number; pid: number; x: number; y: number; vx: number; vy: number; life: number }[] = [];
  readonly snowHitEvents: { id: number; x: number; y: number; pid: number; k: 0 | 1 | 2; m: number }[] = [];
  readonly snowCarryEvents = new Map<number, number>();
  /** Ті самі зони для ШІ: боти об'їжджають липку карамель, калюжі - слабше (flock.nav). */
  slowZones: SlowZone[] = [];
  /** Режим «Замки»: правила рушія (null - звичайна арена). Ставить менеджер до першого гравця. */
  team: TeamRules | null = null;
  /** Карта «Ніч»: темно, гравець бачить лише в радіусі світла (lightRadius). */
  readonly night: boolean;
  /** «Снежный Вифлеем»: пастухи, печера, огоньки (FLOCK_CONFIG.bethlehem). */
  readonly bethlehem: boolean;

  private readonly cellGrid = new SpatialGrid<Cell>(220);
  private nextPid = 1;
  private nextCellId = 1;
  private nextFoodId = 1;
  private nextThornId = 1;
  private nextBlobId = 1;
  /** «Арена»: коло (центр, радіус); null на інших картах. */
  readonly arena: { cx: number; cy: number; r: number } | null = null;
  /** Скільки їжі тримаємо на полі (на «Арені» менше). */
  private foodCap: number = C.maxFood;
  /** Тигра повержено цього тіку: [pid тигра, [pid овечки, урон][]]; менеджер читає й очищає. */
  readonly tigerDown: { pid: number; hits: [number, number][] }[] = [];
  /** Стріли на землі, в польоті й події цього тіку (менеджер розсилає й очищає). */
  readonly arrowItems: { id: number; x: number; y: number; expiresAt: number }[] = [];
  private readonly shots: { id: number; pid: number; x0: number; y0: number; vx: number; vy: number; t0: number; endT: number; lastT: number }[] = [];
  private nextArrowId = 1;
  private arrowTimer = 0;
  readonly arrowAdd: [number, number, number, number][] = [];
  readonly arrowDel: number[] = [];
  readonly shotEvents: { id: number; pid: number; x: number; y: number; vx: number; vy: number; t: number; life: number }[] = [];
  readonly hitEvents: { id: number; x: number; y: number; pid: number; hp: number; max: number; sp?: number }[] = [];
  /** Нові осколки вовків (pid): директор бере їх у свій перелік, щоб вести ШІ й розчинення. */
  readonly newMobs: number[] = [];
  /** Регулятор навантаження просить не розколювати вовків (стріла просто вбиває). */
  fragsAllowed = true;
  /** Гравці, у яких цього тіку змінився запас стріл (pid -> новий запас). */
  readonly carryEvents = new Map<number, number>();
  private readonly geo = coliseumGeometry();
  private nextBonusId = 1;
  private bonusTimer = 0;

  constructor(
    private readonly rng: Rng = Math.random,
    /** Вид карти (FLOCK_MAPS): задає розкладку й параметри кущів. */
    readonly mapId: number = 0,
  ) {
    const map = FLOCK_MAPS.find((m) => m.id === mapId) ?? FLOCK_MAPS[0];
    this.night = !!(map.night || map.bethlehem);
    this.bethlehem = !!map.bethlehem;
    if (map.coliseum) this.arena = { cx: C.worldSize / 2, cy: C.worldSize / 2, r: C.coliseum.radius };
    this.foodCap = map.coliseum ? C.coliseum.maxFood : C.maxFood;
    if (C.rain.maps.includes(mapId)) this.rainNextAt = this.rollRainDelay();
    if (C.wind.maps.includes(mapId)) this.windNextAt = this.rollWindDelay();
    if (map.lava) {
      this.lava = generateLava(rng, C.worldSize);
      this.hazards = [
        {
          y0: this.lava.y0,
          y1: this.lava.y1,
          gaps: this.lava.bridges.map((b) => ({ x0: b.x0, x1: b.x1 })),
        },
      ];
    }
    if (map.sky) this.sky = generateSky(rng, C.worldSize, C.sky);
    if (map.candy) {
      this.candy = generateCandy(rng, C.worldSize, C.candy);
      this.candyRainNextAt = this.now + C.candy.rain.intervalMs;
      this.slowZones = [
        ...this.candy.sticky.map((z) => ({ ...z, k: 1 })),
        ...this.candy.puddles.map((z) => ({ ...z, k: 0.5 })),
      ];
    }
    if (map.ice) {
      this.ice = iceRinkAt(C.worldSize, C.ice);
      // боти об'їжджають каток так само, як липку карамель
      this.slowZones = [{ x: this.ice.x, y: this.ice.y, r: this.ice.r, k: 1 }];
    }
    if (map.valley) this.valley = C.valley;
    if (map.snow) this.snow = new SnowGrid(C.worldSize, C.snow);
    if (map.treasure) {
      const t = (this.treasure = generateTreasure(rng, C.worldSize, C.treasure));
      this.island = { cx: t.cx, cy: t.cy, r: t.r };
      // ШІ: річка - заборонена смуга з мостами; важчі за bridgeMaxMass мостами не користуються (maxR)
      this.hazards = [
        { y0: t.y0, y1: t.y1, gaps: t.bridges.map((b) => ({ x0: b.x0, x1: b.x1 })), maxR: radiusOf(C.treasure.bridgeMaxMass) },
      ];
    }
    const treasure = this.treasure;
    const candy = this.candy;
    const ice = this.ice;
    const lava = this.lava;
    const sky = this.sky;
    const arena = this.arena;
    const valley = this.valley;
    const avoid = valley
      ? // ёлки только вне озера и не вплотную к домам и скалам
        (x: number, y: number, mass: number) =>
          Math.hypot(x - valley.cx, y - valley.cy) < valley.lakeR + radiusOf(mass) + 30 || valleyBlocked(valley, x, y, radiusOf(mass) + 70)
      : arena
      ? (x: number, y: number, mass: number) => Math.hypot(x - arena.cx, y - arena.cy) > arena.r - 140 - radiusOf(mass)
      : lava
      ? (x: number, y: number, mass: number) => lavaBlocked(lava, x, y, C.lava.clearMargin + radiusOf(mass))
      : sky
        ? // кущі лише в «ядрі» хмари: воно завжди під хмарою, тож кущ не повисне над порожнечею
          (x: number, y: number, mass: number) => !inCore(sky, x, y, radiusOf(mass) + 20)
        : candy
          ? // мармеладні зарості не в карамелі: інакше кущ-укриття сидів би в липкій зоні
            (x: number, y: number, mass: number) =>
              inAnyCandy(candy, x, y, radiusOf(mass) + 10) || (candy.river !== null && inRiverBand(candy.river, y, radiusOf(mass) + 10))
          : ice
            ? // на катку кущів нема (він має бути чистим льодом)
              (x: number, y: number, mass: number) => inIce(ice, x, y, radiusOf(mass) + 20)
            : treasure
              ? // «Острів скарбів»: кущі лише на березі, не ближче shoreMargin від води
                (x: number, y: number, mass: number) => treasureBlocked(treasure, x, y, radiusOf(mass) + C.treasure.shoreMargin)
              : undefined;
    if (map.team) {
      // «Замки»: кущі-укриття задає карта; їжі нема
      for (const t of castleMap(map.castleKind ?? 'river').bushes) this.thorns.push({ id: this.nextThornId++, ...t });
      return;
    }
    for (const t of generateThorns(rng, { ...C.thorns, ...map.thorns }, C.worldSize, map.layout, avoid))
      this.thorns.push({ id: this.nextThornId++, ...t });
    if (treasure) this.balanceThornsByBank(treasure);
    if (this.snow) {
      // вокруг домиков снег расчищен; на открытом снегу сразу лежит полный запас снежков
      for (const t of this.thorns) this.snow.carveCottage(t.x, t.y, radiusOf(t.mass));
      for (let i = 0; i < C.snow.ball.fieldCap; i++) this.addSnowball();
    }
    for (let i = 0; i < this.foodCap; i++) this.spawnFood();
  }

  // ---------- id (u16, з обгорткою; пропускаємо зайняті) ----------
  private nextId(counter: number, has: (id: number) => boolean) {
    let id = counter;
    for (let i = 0; i < 65535; i++) {
      if (id > 65535) id = 1;
      if (!has(id)) return id;
      id++;
    }
    throw new Error('flock: id space exhausted');
  }

  /** Випадкова точка всередині арени (відступ margin від стіни; spread < 1 - ближче до центру). */
  private arenaPoint(margin: number, spread = 1): [number, number] {
    const a = this.arena!;
    const ang = this.rng() * TWO_PI;
    const d = Math.sqrt(this.rng()) * (a.r - margin) * spread;
    return [a.cx + Math.cos(ang) * d, a.cy + Math.sin(ang) * d];
  }

  /** Ворота «Арени» (i-ті): точка трохи всередині стіни. */
  gatePoint(i: number): { x: number; y: number } {
    const a = this.arena!;
    const ang = (C.coliseum.gateAngles[i % C.coliseum.gateAngles.length] * Math.PI) / 180;
    return { x: a.cx + Math.cos(ang) * (a.r - 90), y: a.cy + Math.sin(ang) * (a.r - 90) };
  }

  /** Стіна «Арени»: клітина не виходить за коло. */
  private clampArena(c: Cell, r: number) {
    const a = this.arena;
    if (!a) return;
    const lim = a.r - r * 0.3;
    const dx = c.x - a.cx;
    const dy = c.y - a.cy;
    const d = Math.hypot(dx, dy);
    if (d > lim) {
      c.x = a.cx + (dx / d) * lim;
      c.y = a.cy + (dy / d) * lim;
    }
  }

  /** Центральна стіна «Арени»: кругла клітина виштовхується з прямокутника (найближчою стороною). */
  private pushOutOfWall(c: Cell, r: number) {
    const a = this.arena;
    if (!a) return;
    const hw = C.coliseum.wall.w / 2;
    const hh = C.coliseum.wall.h / 2;
    const dx = c.x - a.cx;
    const dy = c.y - a.cy;
    const qx = Math.max(-hw, Math.min(hw, dx));
    const qy = Math.max(-hh, Math.min(hh, dy));
    const ox = dx - qx;
    const oy = dy - qy;
    const d = Math.hypot(ox, oy);
    if (d >= r) return;
    if (d > 1e-6) {
      c.x = a.cx + qx + (ox / d) * r;
      c.y = a.cy + qy + (oy / d) * r;
    } else {
      // центр усередині стіни: виштовхуємо за найближчу сторону
      const px = hw - Math.abs(dx);
      const py = hh - Math.abs(dy);
      if (px < py) c.x = a.cx + Math.sign(dx || 1) * (hw + r);
      else c.y = a.cy + Math.sign(dy || 1) * (hh + r);
    }
  }

  private rand(min: number, max: number) {
    return min + this.rng() * (max - min);
  }

  // ---------- гравці ----------
  /** Номер скіна не-боса: у межах нумерації, без зарезервованого скіна «Вожака». */
  private humanSkin(skin: number) {
    const id = Math.max(0, Math.min(NUM_SKINS - 1, Math.floor(skin) || 0));
    return !isSelectableSkin(id) ? 0 : id;
  }

  addPlayer(opts: {
    name: string;
    skin: number;
    artifact?: number;
    bot?: boolean;
    boss?: boolean;
    /** Маса появи Вожака (за лідером); без неї - boss.startMass. */
    bossMass?: number;
    bossCeil?: number;
    /** «Лавове чудовисько»: скін MONSTER_SKIN, маса появи monsterMass (у bossStart), без щита й артефакта. */
    monster?: boolean;
    monsterMass?: number;
    /** Скин «чудовиська» (пастух «Вифлеема»); без поля - MONSTER_SKIN. */
    monsterSkin?: number;
    /** «Арена»: вовк або тигр з масою появи `mass` у точці `at`. */
    wolf?: boolean;
    tiger?: boolean;
    /** Осколок вовка: глибина розколу й pid вихідного вовка (маса появи - у mass). */
    frag?: { depth: number; origin: number };
    mass?: number;
    /** Тигр: здоров'я у влученнях. */
    hits?: number;
    at?: { x: number; y: number };
    /** Режим «Замки»: команда гравця (1 - вівці, 2 - вовки). */
    team?: number;
  }): Player {
    const id = this.nextId(this.nextPid, (i) => this.players.has(i));
    this.nextPid = id + 1;
    const player: Player = {
      id,
      name: opts.name,
      skin: opts.boss
        ? bossSkinForMap(this.mapId)
        : opts.monster
          ? (opts.monsterSkin ?? MONSTER_SKIN)
          : opts.tiger
            ? C.coliseum.tigerSkin
            : opts.wolf
              ? opts.skin
              : this.humanSkin(opts.skin),
      artifact: !opts.bot && isArtifactId(opts.artifact) ? opts.artifact : 0,
      bot: !!opts.bot,
      boss: !!opts.boss,
      monster: !!opts.monster,
      wolf: !!opts.wolf,
      tiger: !!opts.tiger,
      spawnPoint: opts.at,
      ...(opts.frag ? { frag: true, fragDepth: opts.frag.depth, fragOrigin: opts.frag.origin, fragExpiresAt: this.now + C.coliseum.fragmentLifetimeMs } : {}),
      arrows: 0,
      arrowShotAt: -1e9,
      wantArrow: false,
      snowballs: 0,
      snowballShotAt: -1e9,
      wantSnowball: false,
      ...(opts.tiger ? { hp: opts.hits ?? 1, maxHp: opts.hits ?? 1, hitsBy: new Map<number, number>(), vx: 0, vy: 0 } : {}),
      bossStart: opts.wolf || opts.tiger ? (opts.mass ?? 40) : opts.monster ? (opts.monsterMass ?? C.monsters.massMin) : (opts.bossMass ?? C.boss.startMass),
      bossDecayFrom: (opts.bossMass ?? C.boss.startMass) * C.boss.decayFromFraction,
      bossCeil: opts.bossCeil ?? C.boss.maxMass,
      lavaSafeUntil: 0,
      burned: false,
      fell: false,
      iced: false,
      shark: false,
      chestMass: 0,
      bridgeHintAt: 0,
      swept: false,
      hadWings: false,
      zoneDeath: false,
      alive: false,
      team: opts.team ?? 0,
      light: 0,
      cells: [],
      angle: 0,
      power: 0,
      effects: {},
      frozenUntil: 0,
      boostUntil: 0,
      wantSplit: false,
      wantThrow: false,
      sprintUntil: 0,
      sprinting: false,
      lastSplitAt: -1e9,
      lastThrowAt: -1e9,
      spawnedAt: this.now,
      artSantaAt: 0,
      artGiftAt: 0,
      paused: false,
      pausedAt: 0,
      diedAt: 0,
      total: 0,
      maxMass: 0,
      topMs: 0,
      killed: [],
      kills: 0,
      killerPid: 0,
      qFood: 0,
      qSprintMs: 0,
      phrase: null,
      zorepadCount: 0,
      reviveUsed: false,
      typingUntil: 0,
      typingSince: 0,
      typingBlockUntil: 0,
    };
    this.players.set(id, player);
    this.respawn(player);
    return player;
  }

  /** (Пере)народити гравця з початковою масою в безпечній точці. */
  respawn(p: Player) {
    for (const c of p.cells) this.cellsById.delete(c.id);
    p.cells = [];
    if (this.team) {
      const spot = this.team.spawnPoint(p);
      this.addCell(p, spot.x, spot.y, this.team.mass);
      p.alive = true;
      p.effects = {};
      p.frozenUntil = 0;
      p.boostUntil = 0;
      p.spawnedAt = this.now;
      p.paused = false;
      p.maxMass = p.total = this.team.mass;
      p.topMs = 0;
      p.killed = [];
      p.kills = 0;
      p.killerPid = 0;
      p.phrase = null;
      p.wantSplit = p.wantThrow = false;
      p.sprintUntil = 0;
      p.sprinting = false;
      return;
    }
    const spot = p.spawnPoint ?? (p.monster ? this.lavaSpawn() : this.safeSpawn());
    this.addCell(p, spot.x, spot.y, p.boss || p.monster || p.wolf || p.tiger ? p.bossStart : C.startMass);
    p.alive = true;
    p.effects = {};
    p.frozenUntil = 0;
    p.boostUntil = this.now + this.spawnBoostDurationMs(p);
    p.spawnedAt = this.now;
    p.artSantaAt = p.artGiftAt = 0;
    p.paused = false;
    p.light = 0;
    const start = p.boss || p.monster || p.wolf || p.tiger ? p.bossStart : C.startMass;
    p.maxMass = start;
    p.total = start;
    p.topMs = 0;
    p.killed = [];
    p.kills = 0;
    p.killerPid = 0;
    p.phrase = null;
    p.zorepadCount = 0;
    p.reviveUsed = false;
    p.typingUntil = 0;
    p.typingSince = 0;
    p.typingBlockUntil = 0;
    p.arrows = 0;
    p.wantArrow = false;
    p.snowballs = 0;
    p.wantSnowball = false;
    p.wantSplit = p.wantThrow = false;
    p.sprintUntil = 0;
    p.sprinting = false;
    // коротка недоторканність після народження (чудовиська її не мають: з'являються в лаві, куди гравцям не можна)
    if (!p.monster && !p.wolf && !p.tiger) {
      p.effects.shield = this.now + this.spawnShieldMsOf(p);
      p.lavaSafeUntil = this.now + this.spawnShieldMsOf(p);
    }
    p.burned = false;
    p.fell = false;
    p.iced = false;
    p.shark = false;
    p.chestMass = 0;
    p.swept = false;
    p.hadWings = false;
    p.zoneDeath = false;
  }

  removePlayer(pid: number) {
    const p = this.players.get(pid);
    if (!p) return;
    for (const c of p.cells) this.cellsById.delete(c.id);
    this.players.delete(pid);
  }

  /** Точка для чудовиська: випадкове місце в річці лави (у світі без лави - звичайна безпечна точка). */
  private lavaSpawn() {
    const lava = this.lava;
    if (!lava) return this.safeSpawn();
    return {
      x: this.rand(200, C.worldSize - 200),
      y: lava.y0 + this.rng() * (lava.y1 - lava.y0),
    };
  }

  private safeSpawn() {
    if (this.sky) {
      // «Небо»: лише ядро хмари, подалі від інших клітин і кущів
      let bp: [number, number] = [C.worldSize / 2 - this.sky.cell / 2, C.worldSize / 2 - this.sky.cell / 2];
      let bd = -1;
      for (let i = 0; i < 8; i++) {
        const pt = randomCorePoint(this.sky, this.rng, 80);
        if (!pt) continue;
        let d = Infinity;
        for (const c of this.cellsById.values()) d = Math.min(d, Math.hypot(c.x - pt[0], c.y - pt[1]) - radiusOf(c.mass));
        for (const t of this.thorns) d = Math.min(d, Math.hypot(t.x - pt[0], t.y - pt[1]) - radiusOf(t.mass));
        if (d > bd) {
          bd = d;
          bp = pt;
        }
      }
      return { x: bp[0], y: bp[1] };
    }
    // запасна точка - центр світу; на карті з лавою центр у річці, тож береться ділянка над нею
    let best = this.lava
      ? { x: C.worldSize / 2, y: this.lava.y0 - 300 }
      : this.ice
        ? { x: C.worldSize / 2, y: C.worldSize / 2 - C.ice.radius - 200 }
        : this.treasure
          ? { x: C.worldSize / 2, y: this.treasure.y0 - 400 }
          : this.valley
            ? { x: this.valley.cx, y: this.valley.cy - this.valley.islandR + 80 }
            : { x: C.worldSize / 2, y: C.worldSize / 2 };
    let bestD = -1;
    if (this.treasure) this.bankToggle = this.bankToggle === 1 ? -1 : 1;
    const spawnBank = this.bankToggle;
    for (let i = 0; i < 8; i++) {
      let x = this.rand(150, C.worldSize - 150);
      let y = this.rand(150, C.worldSize - 150);
      // «Звужуване коло»: нові гравці з'являються всередині кола, а не поза ним (там одразу втрата маси)
      if (this.circle) {
        const a = this.rng() * TWO_PI;
        const d = Math.sqrt(this.rng()) * this.circle.r * 0.85;
        x = Math.min(C.worldSize - 150, Math.max(150, this.circle.x + Math.cos(a) * d));
        y = Math.min(C.worldSize - 150, Math.max(150, this.circle.y + Math.sin(a) * d));
      }
      if (this.arena) [x, y] = this.arenaPoint(260, 0.8);
      if (this.treasure) {
        // «Острів скарбів»: гравці з'являються по черзі на обох берегах (берег один на виклик, а не на кандидата: найкраща з 8 точок не зміщує баланс)
        const pt = randomBankPoint(this.treasure, this.rng, spawnBank, C.treasure.shoreMargin + 160);
        if (!pt) continue;
        [x, y] = pt;
      }
      if (this.lavaBlockedAt(x, y, C.lava.clearMargin + 160)) continue;
      let d = Infinity;
      for (const c of this.cellsById.values()) {
        const dd = Math.hypot(c.x - x, c.y - y) - radiusOf(c.mass);
        if (dd < d) d = dd;
      }
      for (const t of this.thorns) {
        const dd = Math.hypot(t.x - x, t.y - y) - radiusOf(t.mass);
        if (dd < d) d = dd;
      }
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    return best;
  }

  private addCell(p: Player, x: number, y: number, mass: number) {
    const id = this.nextId(this.nextCellId, (i) => this.cellsById.has(i));
    this.nextCellId = id + 1;
    const cell: Cell = {
      id,
      pid: p.id,
      x,
      y,
      mass,
      vx: 0,
      vy: 0,
      mergeAt: this.now + C.mergeDelayMs,
      thornImmuneUntil: 0,
    };
    p.cells.push(cell);
    this.cellsById.set(id, cell);
    return cell;
  }

  /** Ввід від клієнта: тільки напрямок і сила (0..1). Усе інше рахує сервер. */
  setInput(pid: number, angle: number, power: number) {
    const p = this.players.get(pid);
    if (!p || !Number.isFinite(angle) || !Number.isFinite(power)) return;
    p.angle = angle;
    p.power = Math.max(0, Math.min(1, power));
  }
  setSprint(pid: number, on: boolean) {
    const p = this.players.get(pid);
    if (p) p.sprintUntil = on ? this.now + SPRINT_HOLD_MS : 0;
  }
  queueSplit(pid: number) {
    const p = this.players.get(pid);
    if (p) p.wantSplit = true;
  }
  queueArrow(pid: number) {
    const p = this.players.get(pid);
    if (p) p.wantArrow = true;
  }
  /** «Снежная деревня»: запрос броска снежка (кнопка «Бросить» / F). Лимиты проверяет сервер. */
  queueSnowball(pid: number) {
    const p = this.players.get(pid);
    if (p) p.wantSnowball = true;
  }
  queueThrow(pid: number) {
    const p = this.players.get(pid);
    if (p) p.wantThrow = true;
  }

  /** Гравець відключився не за власним бажанням: тримаємо його овечку на арені в режимі паузи. */
  pausePlayer(pid: number) {
    const p = this.players.get(pid);
    if (!p || !p.alive || p.paused) return;
    p.paused = true;
    p.pausedAt = this.now;
    p.power = 0;
    p.wantSplit = p.wantThrow = false;
    p.sprintUntil = 0;
    p.sprinting = false;
  }

  /**
   * Повернення після паузи: усі таймери, що йшли "у світовому часі", зсуваємо на тривалість паузи,
   * щоб бонуси, злиття частин і статистика не "згоріли" поки гравця не було. Далі - короткий щит.
   */
  resumePlayer(pid: number, shieldMs: number) {
    const p = this.players.get(pid);
    if (!p) return;
    if (p.paused) {
      const delta = Math.max(0, this.now - p.pausedAt);
      for (const k of Object.keys(p.effects) as BonusKind[]) {
        const until = p.effects[k] ?? 0;
        if (until > p.pausedAt) p.effects[k] = until + delta;
      }
      if (p.frozenUntil > p.pausedAt) p.frozenUntil += delta;
      if (p.boostUntil > p.pausedAt) p.boostUntil += delta;
      for (const c of p.cells) {
        c.mergeAt += delta;
        if (c.thornImmuneUntil > p.pausedAt) c.thornImmuneUntil += delta;
      }
      p.spawnedAt += delta;
      if (p.artSantaAt > 0) p.artSantaAt += delta;
      if (p.artGiftAt > 0) p.artGiftAt += delta;
      p.paused = false;
    }
    p.effects.shield = Math.max(
      p.effects.shield ?? 0,
      this.now + shieldMs,
    );
    p.lavaSafeUntil = Math.max(p.lavaSafeUntil, this.now + shieldMs);
  }

  /** Артефакт гравця (боти - завжди 0, навіть якщо поле підмінили). */
  hasArtifact(p: Player, a: number) {
    if (this.team || p.bot || p.artifact !== a) return false;
    // зимние артефакты (9-13) действуют только на зимних картах
    return a < ARTIFACT.santaHat || C.artifacts.winterMaps.includes(this.mapId);
  }

  /** Бонус обраного скіна (боти й гравці без бонусного скіна - порожньо). */
  perk(p: Player): SkinPerk {
    return p.bot || this.team ? NO_PERK : (skinPerkOf(p.skin) ?? NO_PERK);
  }

  /** Скільки снігових куль гравець носить у кишені: база карти + бонус скіна (напр. «Сніговик»). */
  snowCapOf(p: Player) {
    const cleats = this.hasArtifact(p, ARTIFACT.iceCleats) ? C.artifacts.cleatsSnowCarry : 0;
    return Math.max(C.snow.ball.maxCarry + (this.perk(p).snowCarry ?? 0), cleats);
  }

  /** Тривалість стартового щита гравця (з бонусом скіна). */
  spawnShieldMsOf(p: Player) {
    return C.spawnShieldMs + (this.perk(p).shieldBonusMs ?? 0);
  }

  /** Обраний скін при повторному вході (перерождення з того ж сокета): без цього овечка ожила б у скіні минулого життя. */
  setSkin(p: Player, skin: number) {
    if (!p.bot && !p.boss && !p.monster && !p.tiger) p.skin = this.humanSkin(skin);
  }

  /** Новий артефакт при повторному вході (перерождення з того ж сокета). */
  setArtifact(p: Player, artifact: number) {
    p.artifact = !p.bot && isArtifactId(artifact) ? artifact : 0;
  }

  /**
   * «Шапка священника»: маса не тане перші priestHatFreeMs життя й перші priestHatFreeMs кожного
   * priestHatPeriodMs від початку життя (spawnedAt зсувається на тривалість паузи, тож пауза не рахується).
   */
  private priestHatActive(p: Player) {
    if (!this.hasArtifact(p, ARTIFACT.priestHat)) return false;
    const A = C.artifacts;
    const age = Math.max(0, this.now - p.spawnedAt);
    return age % A.priestHatPeriodMs < A.priestHatFreeMs;
  }

  /**
   * Радіус світла гравця на карті «Ніч»: корінь від маси (між minR і maxR) x бонус (сильніший із «Ліхтарика» / «Пляшки»)
   * x (1 + foodBonus * заряд від їжі), не більше maxTotal. Клієнт рахує ту саму формулу.
   */
  lightRadius(p: Player) {
    const N = C.night;
    const base = Math.min(N.maxR, N.minR + N.perSqrtMass * Math.sqrt(p.total));
    const mul = this.hasEffect(p, 'lantern') ? N.lanternMul : this.hasEffect(p, 'jar') ? N.jarMul : 1;
    return Math.min(N.maxTotal, base * mul * (1 + N.foodBonus * Math.min(1, p.light / N.chargeCap)));
  }

  isShielded(p: Player) {
    return (p.effects.shield ?? 0) > this.now;
  }
  /** Клиент сообщает «печатаю» (on) / «закончил» (!on). Защита держится graceMs после последнего сигнала, не дольше maxMs подряд, затем пауза cooldownMs. */
  setTyping(pid: number, on: boolean) {
    const p = this.players.get(pid);
    if (!p || !p.alive) return;
    if (!on) {
      p.typingUntil = 0;
      p.typingSince = 0;
      return;
    }
    if (this.now < p.typingBlockUntil) return;
    if (this.now >= p.typingUntil) p.typingSince = this.now;
    p.typingUntil = this.now + C.typing.graceMs;
  }
  isTyping(p: Player) {
    if (this.now >= p.typingUntil) return false;
    if (this.now - p.typingSince >= C.typing.maxMs) {
      p.typingUntil = 0;
      p.typingSince = 0;
      p.typingBlockUntil = this.now + C.typing.cooldownMs;
      return false;
    }
    return true;
  }
  isGhost(p: Player) {
    return (p.effects.ghost ?? 0) > this.now;
  }
  hasEffect(p: Player, k: BonusKind) {
    return (p.effects[k] ?? 0) > this.now;
  }

  /** Точка в забороненій для об'єктів зоні лави (з відступом). Без лави - завжди false. */
  private lavaBlockedAt(x: number, y: number, margin: number = C.lava.clearMargin) {
    if (this.sky !== null) return !inCore(this.sky, x, y, Math.max(0, margin - C.lava.clearMargin));
    // «Цукеркова країна»: їжа, бонуси й точки появи не в липкій карамелі (той самий відступ, що й біля лави)
    if (this.candy !== null) {
      const extra = Math.max(0, margin - C.lava.clearMargin);
      // і не в шоколадній річці, окрім печенек-плотів
      const river = this.candy.river;
      if (river && inRiverBand(river, y, extra) && !onCookie(river, x, y, extra + 20)) return true;
      return inSticky(this.candy, x, y, extra);
    }
    // «Острів скарбів»: нічого не з'являється у воді, на мосту й ближче shoreMargin до води
    if (this.treasure !== null) return treasureBlocked(this.treasure, x, y, C.treasure.shoreMargin + Math.max(0, margin - C.lava.clearMargin));
    // «Рождественская история»: не внутри ёлки, домов и скал
    if (this.valley !== null) return valleyBlocked(this.valley, x, y, Math.max(0, margin - C.lava.clearMargin) + 10);
    // «Зимовий мороз»: їжа, бонуси й точки появи не на катку
    if (this.ice !== null) return inIce(this.ice, x, y, Math.max(0, margin - C.lava.clearMargin));
    return this.lava !== null && lavaBlocked(this.lava, x, y, margin);
  }

  /** Лише лава (без хмар): для зірок «Зорепаду», що можуть падати й над порожнечею. */
  private lavaOnlyAt(x: number, y: number, margin: number) {
    if (this.treasure !== null) return treasureBlocked(this.treasure, x, y, C.treasure.shoreMargin);
    return this.lava !== null && lavaBlocked(this.lava, x, y, margin);
  }

  /** Центр клітини зараз над хмарою (на інших картах - завжди true). */
  private overGround(x: number, y: number, margin = 0) {
    return this.sky === null || onCloud(this.sky, x, y, this.now, margin);
  }

  // ---------- спавн ----------
  /** «Рождественская история»: еду не видно под крышей, кроной или кустом-ёлкой. */
  private foodUnderDecor(x: number, y: number) {
    const v = this.valley;
    if (v === null) return false;
    return valleyCovered(v, x, y, C.worldSize) || this.thorns.some((t) => Math.hypot(t.x - x, t.y - y) < radiusOf(t.mass) + C.foodRadius);
  }

  private spawnFood() {
    if (this.foodById.size >= this.foodCap) return;
    const id = this.nextId(this.nextFoodId, (i) => this.foodById.has(i));
    this.nextFoodId = id + 1;
    let x = this.rand(20, C.worldSize - 20);
    let y = this.rand(20, C.worldSize - 20);
    if (this.arena) [x, y] = this.arenaPoint(40);
    if (this.treasure) {
      // «Острів скарбів»: їжа по черзі на обох берегах (рівно порівну), не в річці й не ближче shoreMargin від води
      const pt = this.treasureBankPoint(C.treasure.shoreMargin + C.foodRadius);
      if (!pt) return;
      [x, y] = pt;
    }
    if (this.sky) {
      const pt = randomCorePoint(this.sky, this.rng, C.foodRadius + 10);
      if (!pt) return;
      [x, y] = pt;
    }
    // не в лаві й не впритул до неї (кілька спроб; лава - вузька смуга, тож майже завжди вистачає однієї)
    const blocked = () => this.lavaBlockedAt(x, y, C.lava.clearMargin + C.foodRadius) || this.foodUnderDecor(x, y);
    // на «Рождественской истории» декора много - попыток больше
    for (let t = 0; t < (this.valley ? 14 : 6) && blocked(); t++) {
      x = this.rand(20, C.worldSize - 20);
      y = this.rand(20, C.worldSize - 20);
    }
    if (blocked()) return;
    const food: Food = { id, x, y, kind: Math.floor(this.rng() * 3) };
    this.foodById.set(id, food);
    const chunk = chunkIndexOf(food.x, food.y);
    this.foodChunks[chunk].set(id, food);
    this.foodEvents.push({ op: FOOD_ADD, food, chunk, oldChunk: chunk });
  }

  private removeFood(food: Food) {
    if (food.kind === TREASURE_KIND) {
      const i = this.chests.findIndex((c) => c.id === food.id);
      if (i >= 0) this.chests.splice(i, 1);
    }
    if (food.kind === RAINBOW_KIND) this.rainbowCount = Math.max(0, this.rainbowCount - 1);
    this.foodById.delete(food.id);
    const chunk = chunkIndexOf(food.x, food.y);
    this.foodChunks[chunk].delete(food.id);
    this.foodEvents.push({ op: FOOD_DEL, food, chunk, oldChunk: chunk });
  }

  private spawnBonus() {
    if (this.bonuses.length >= C.maxBonuses) return;
    const id = this.nextId(this.nextBonusId, (i) =>
      this.bonuses.some((b) => b.id === i),
    );
    this.nextBonusId = id + 1;
    // «Ножиці» рідкісні: окремий шанс, і не більше одних на полі
    const scissors =
      !this.bonuses.some((b) => b.kind === 'scissors') &&
      this.rng() < C.scissors.spawnChance;
    const eagle = !scissors && this.rng() < C.eagle.spawnChance;
    // «Сопілка пастуха» рідкісна: на полі не більше однієї
    const pipe =
      !scissors &&
      !eagle &&
      !this.bonuses.some((b) => b.kind === 'pipe') &&
      this.rng() < C.pipe.spawnChance;
    // «Ліхтарик» і «Пляшка зі світлячками»: лише на «Ночі», на полі не більше одного кожного
    const lantern =
      this.night && !scissors && !eagle && !pipe && !this.bonuses.some((b) => b.kind === 'lantern') && this.rng() < C.night.lanternChance;
    const jar =
      this.night && !scissors && !eagle && !pipe && !lantern && !this.bonuses.some((b) => b.kind === 'jar') && this.rng() < C.night.jarChance;
    // «Крильця»: лише «Небо», рідкісні, на полі не більше одних
    const wings =
      !!this.sky && !scissors && !eagle && !pipe && !this.bonuses.some((b) => b.kind === 'wings') && this.rng() < C.sky.wings.spawnChance;
    // «Серце», «Подарунок», «Льодяник»: рідкісні, на полі не більше одного кожного
    const special = !scissors && !eagle && !pipe && !wings && !lantern && !jar;
    const rare = (k: BonusKind, chance: number) =>
      special && !this.bonuses.some((b) => b.kind === k) && this.rng() < chance;
    const heart = rare('heart', C.heart.spawnChance);
    const gift = !heart && rare('gift', C.gift.spawnChance);
    const candy = !heart && !gift && rare('candy', C.lollipop.spawnChance);
    const kind: BonusKind = heart
      ? 'heart'
      : gift
      ? 'gift'
      : candy
      ? 'candy'
      : wings
      ? 'wings'
      : lantern
      ? 'lantern'
      : jar
        ? 'jar'
        : scissors
      ? 'scissors'
      : eagle
        ? 'eagle'
        : pipe
          ? 'pipe'
          : REGULAR_BONUS_KINDS[Math.floor(this.rng() * REGULAR_BONUS_KINDS.length)];
    let bx = this.rand(120, C.worldSize - 120);
    let by = this.rand(120, C.worldSize - 120);
    if (this.arena) [bx, by] = this.arenaPoint(140);
    if (this.treasure) {
      const pt = this.treasureBankPoint(C.treasure.shoreMargin + 40);
      if (!pt) return;
      [bx, by] = pt;
    }
    if (this.sky) {
      const pt = randomCorePoint(this.sky, this.rng, 60);
      if (!pt) return;
      [bx, by] = pt;
    }
    for (let t = 0; t < 6 && this.lavaBlockedAt(bx, by, C.lava.clearMargin + 40); t++) {
      bx = this.rand(120, C.worldSize - 120);
      by = this.rand(120, C.worldSize - 120);
    }
    if (this.lavaBlockedAt(bx, by, C.lava.clearMargin + 40)) return;
    this.bonuses.push({ id, x: bx, y: by, kind });
  }

  // ---------- публічні запити (боти, протокол) ----------
  queryCells(x: number, y: number, r: number, cb: (c: Cell) => void) {
    this.cellGrid.query(x, y, r, cb);
  }

  foodNear(x: number, y: number, r: number, cb: (f: Food) => void) {
    const cs = C.chunkSize;
    const x0 = Math.max(0, Math.floor((x - r) / cs));
    const x1 = Math.min(CHUNKS - 1, Math.floor((x + r) / cs));
    const y0 = Math.max(0, Math.floor((y - r) / cs));
    const y1 = Math.min(CHUNKS - 1, Math.floor((y + r) / cs));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const f of this.foodChunks[cy * CHUNKS + cx].values()) cb(f);
      }
    }
  }

  centroid(p: Player) {
    let m = 0;
    let x = 0;
    let y = 0;
    for (const c of p.cells) {
      m += c.mass;
      x += c.x * c.mass;
      y += c.y * c.mass;
    }
    return m > 0 ? { x: x / m, y: y / m, mass: m } : { x: 0, y: 0, mass: 0 };
  }

  viewRadius(p: Player) {
    if (this.team) return this.team.viewRadius;
    const r = Math.min(
      C.viewMax,
      C.viewBase + C.viewPerSqrtMass * Math.sqrt(p.total),
    );
    // «Орлиний зір» (+ хвіст, поки камера клієнта повертається): ботів це не стосується - вони не користуються viewRadius
    return (p.effects.eagle ?? 0) + C.eagle.graceMs > this.now
      ? r * C.eagle.viewMultiplier
      : r;
  }

  // ---------- тік ----------
  tick(dt: number) {
    this.now += dt * 1000;
    this.tickNo++;
    this.foodEvents.length = 0;
    this.starEvents.length = 0;
    this.candyRainEvents.length = 0;
    this.bridgeHints.length = 0;
    this.scissorsEvents.length = 0;
    this.reviveEvents.length = 0;
    this.deaths.length = 0;
    this.lavaEvents.length = 0;
    this.fallEvents.length = 0;
    this.rainEvents.length = 0;
    this.windEvents.length = 0;
    this.snowItemAdd.length = 0;
    this.snowItemDel.length = 0;
    if (!this.keepShotEvents) this.snowShotEvents.length = 0;
    this.snowHitEvents.length = 0;
    this.snowCarryEvents.clear();
    const nowMs = this.now;
    if (this.team) {
      this.tickTeam(dt);
      return;
    }

    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.paused) {
        // стоїмо: імпульс (поділ/кидок) плавно згасає, керування й злиття не працюють
        p.power = 0;
        p.sprinting = false;
        this.moveCells(p, dt);
        continue;
      }
      if (p.wantSplit) this.doSplit(p);
      if (p.wantThrow) this.doThrow(p);
      p.wantSplit = p.wantThrow = false;
      this.stepSprint(p, dt);
      this.moveCells(p, dt);
      this.mergeOwn(p, dt);
    }

    this.stepWinterArtifacts();
    this.stepWind(dt);
    this.stepRiver(dt);

    this.cellGrid.clear();
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      for (const c of p.cells) this.cellGrid.insert(c);
    }

    this.stepMagnet(dt);
    this.stepPipe(dt);
    this.stepBlobs(dt);
    this.stepCellVsCell();
    if (this.arena) this.stepArrows(dt);
    if (this.snow) this.stepSnow(dt);
    this.stepFood();
    this.stepThorns();
    this.stepLava(dt);
    this.stepIce(dt);
    this.stepTreasure(dt);
    this.stepChests();
    this.stepSky(dt);
    this.stepCircle(dt);
    this.stepBonuses();

    // total, decay, статистика
    let leader: Player | null = null;
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      let total = 0;
      // «Шапка священника»: у свої вікна маса не тане
      const noDecay = this.priestHatActive(p);
      const from = p.boss ? p.bossDecayFrom : p.wolf || p.tiger ? Infinity : C.decayFromMass;
      const rate = p.boss ? C.boss.decayPerSec : C.decayPerSec;
      for (const c of p.cells) {
        if (!p.paused && c.mass > from && !noDecay) {
          // «Вожак» тане лише від надлишку над порогом (м'яко, без обвалу); решта - від усієї маси
          c.mass -= (p.boss ? c.mass - from : c.mass) * rate * (1 - (this.perk(p).decaySlow ?? 0)) * dt;
        }
        total += c.mass;
      }
      // «Вожак»: стеля маси - зайве зникає, щоб не захопив арену
      if (p.boss && total > p.bossCeil) {
        const k = p.bossCeil / total;
        for (const c of p.cells) c.mass *= k;
        total = p.bossCeil;
      }
      // чудовиська: стеля маси - надлишок після з'їдених гравців зникає
      if (p.monster && total > C.monsters.ceilMass) {
        const k = C.monsters.ceilMass / total;
        for (const c of p.cells) c.mass *= k;
        total = C.monsters.ceilMass;
      }
      p.total = total;
      if (this.night && p.light > 0 && !p.paused) p.light = Math.max(0, p.light - C.night.chargeDecayPerSec * dt);
      if (total > p.maxMass) p.maxMass = total;
      // «Вожак» не лідер: від нього не відганяємо зірки «Зорепаду» і йому не йде час першого місця; чудовиська - теж
      if (!p.boss && !p.monster && !p.wolf && !p.tiger && (!leader || total > leader.total)) leader = p;
    }
    this.leaderPid = leader?.id ?? 0;
    if (leader && !leader.paused) leader.topMs += dt * 1000;

    this.stepZorepad();
    this.stepCandyRain();
    this.stepRain();
    this.stepWindPlan();

    // поповнення їжі (порціями, щоб не стрибало)
    for (let i = 0; i < C.foodRegrowPerTick && this.foodById.size < this.foodCap; i++)
      this.spawnFood();
    this.bonusTimer += dt * 1000;
    if (this.bonusTimer >= C.bonusSpawnEveryMs) {
      this.bonusTimer = 0;
      this.spawnBonus();
    }
    void nowMs;
  }

  /** «Замки»: лише рух із правилами режиму (швидкість, вода, камінь); без поїдання, їжі, бонусів, розпаду маси. */
  private tickTeam(dt: number) {
    const rules = this.team as TeamRules;
    this.cellGrid.clear();
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.paused) {
        p.power = 0;
        continue;
      }
      const dx = Math.cos(p.angle);
      const dy = Math.sin(p.angle);
      for (const c of p.cells) {
        const v = rules.speed(p, c) * p.power;
        const r = radiusOf(c.mass);
        c.x = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.x + dx * v * dt));
        c.y = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.y + dy * v * dt));
        this.cellGrid.insert(c);
      }
      p.total = rules.mass;
    }
    if (rules.fight) this.stepSnowShots();
    this.leaderPid = 0;
  }

  /** Скільки мс лишилось розгону на старті (0 - не діє: бот, час вийшов або маса вже за порогом). */
  spawnBoostLeftMs(p: Player): number {
    if (p.bot || p.total >= C.spawnBoost.massLimit) return 0;
    return Math.max(
      0,
      Math.min(this.spawnBoostDurationMs(p), p.boostUntil - this.now),
    );
  }

  /** Тривалість розгону на старті (з бонусом скіна «Грозова»). */
  spawnBoostDurationMs(p: Player) {
    return C.spawnBoost.durationMs + (this.perk(p).spawnBoostMs ?? 0);
  }

  /** Множник швидкості від розгіну: 1 + speedBonus * (залишок / тривалість), тобто плавно спадає до 1. */
  spawnBoostFactor(p: Player): number {
    const left = this.spawnBoostLeftMs(p);
    const bonus = C.spawnBoost.speedBonus + (this.perk(p).spawnBoostBonus ?? 0);
    return 1 + (bonus * left) / this.spawnBoostDurationMs(p);
  }

  /**
   * «Прискорення»: умови (кнопка, не бот, не пауза, не заморожений, маса не менша за minTotalMass) і спалювання маси.
   * Згоріла маса просто зникає; загальна маса не падає нижче max(startMass, floorMass). Щит і інші ефекти не чіпаємо.
   */
  private stepSprint(p: Player, dt: number) {
    const S = C.sprint;
    const floor = Math.max(C.startMass, S.floorMass);
    p.sprinting =
      this.now < p.sprintUntil &&
      !p.bot &&
      !p.paused &&
      this.now >= p.frozenUntil &&
      p.total >= S.minTotalMass &&
      p.total > floor;
    if (!p.sprinting) return;
    let total = 0;
    for (const c of p.cells) total += c.mass;
    if (total <= floor) {
      p.sprinting = false;
      return;
    }
    p.qSprintMs += dt * 1000;
    const burn = Math.min(total * S.burnPerSec * (1 - (this.perk(p).sprintBurnLess ?? 0)) * dt, total - floor);
    const k = (total - burn) / total;
    for (const c of p.cells) c.mass *= k;
  }

  private speedFor(p: Player, c: Cell) {
    if (this.now < p.frozenUntil) return 0;
    if (p.tiger) return C.coliseum.tiger.speedPx;
    let m = p.monster ? C.monsters.speedMultiplier : this.spawnBoostFactor(p);
    if (this.hasEffect(p, 'speed')) m *= C.speedMultiplier;
    if (this.hasEffect(p, 'wings')) m *= C.sky.wings.speedMultiplier;
    if (this.hasArtifact(p, ARTIFACT.shoes)) m *= 1 + C.artifacts.shoesSpeedBonus;
    if (this.hasArtifact(p, ARTIFACT.iceCleats)) m *= 1 + C.artifacts.cleatsSpeedBonus;
    if (this.snowflakers.length) m *= this.snowflakeFactor(p, c);
    const perkSpeed = this.perk(p).speed;
    if (perkSpeed) m *= 1 + perkSpeed;
    if (p.sprinting) m = sprintedMultiplier(m);
    return (
      Math.min(speedOf(c.mass) * m, C.maxSpeedHard) *
      this.puddleFactor(c.x, c.y, this.perk(p).puddleLess) *
      (this.candy ? candyFactor(this.candy, c.x, c.y) : 1) *
      (this.snow ? this.snow.factorAt(c.x, c.y) : 1)
    );
  }

  private moveCells(p: Player, dt: number) {
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    const decay = Math.exp(-C.impulseFriction * dt);
    for (const c of p.cells) {
      const s = this.speedFor(p, c) * p.power;
      let mx = dx * s;
      let my = dy * s;
      if (this.valley) {
        // замороженная клетка стоит, а не катится по инерции
        if (s === 0) c.gx = c.gy = 0;
        else [mx, my] = valleyGlide(this.valley, c, mx, my, dt);
      }
      c.x += (mx + c.vx) * dt;
      c.y += (my + c.vy) * dt;
      c.vx *= decay;
      c.vy *= decay;
      const r = radiusOf(c.mass);
      // «Цукеркова країна»: у руслі шоколадної ріки краю світу нема (загорожі теж) - клітина може піти за межу, і ріка її віднесе
      const exit = this.canLeaveWorld(p, c);
      if (!exit) c.x = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.x));
      else c.x = Math.min(C.worldSize + C.candy.river.exitKillDepth, Math.max(-C.candy.river.exitKillDepth, c.x));
      c.y = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.y));
      this.clampArena(c, r);
      this.pushOutOfWall(c, r);
      if (this.valley) valleyPushOut(this.valley, c, r);
    }
  }

  private mergeOwn(p: Player, dt: number) {
    const cells = p.cells;
    if (cells.length < 2) return;
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i];
        const b = cells[j];
        const ra = radiusOf(a.mass);
        const rb = radiusOf(b.mass);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const canMerge = this.now >= a.mergeAt && this.now >= b.mergeAt;
        if (canMerge) {
          if (d < Math.max(ra, rb) * 0.9) {
            this.mergeInto(p, a, b);
            j--;
            // a могла змінити масу - повторно перевіряємо з тим самим i
          } else if (this.now >= Math.max(a.mergeAt, b.mergeAt) + C.autoGatherDelayMs) {
            // авто-сбор: части сами подтягиваются друг к другу (лёгкая движется больше), пока не сольются
            const step = Math.min(C.autoGatherSpeed * dt, d - Math.max(ra, rb) * 0.8);
            if (step > 0) {
              const wa = b.mass / (a.mass + b.mass);
              a.x += (dx / d) * step * wa;
              a.y += (dy / d) * step * wa;
              b.x -= (dx / d) * step * (1 - wa);
              b.y -= (dy / d) * step * (1 - wa);
            }
          }
        } else if (d < ra + rb) {
          const push = ((ra + rb - d) / 2) * Math.min(1, dt * 12);
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  private mergeInto(p: Player, a: Cell, b: Cell) {
    const total = a.mass + b.mass;
    a.x = (a.x * a.mass + b.x * b.mass) / total;
    a.y = (a.y * a.mass + b.y * b.mass) / total;
    a.vx += b.vx;
    a.vy += b.vy;
    a.mass = total;
    this.dropCell(p, b);
  }

  private dropCell(p: Player, c: Cell) {
    const i = p.cells.indexOf(c);
    if (i >= 0) p.cells.splice(i, 1);
    this.cellsById.delete(c.id);
  }

  private doSplit(p: Player) {
    if (this.now - p.lastSplitAt < C.splitCooldownMs) return;
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    const snapshot = [...p.cells];
    for (const c of snapshot) {
      if (p.cells.length >= C.maxCellsPerPlayer) break;
      if (c.mass < C.minSplitMass) continue;
      const half = c.mass / 2;
      c.mass = half;
      c.mergeAt = this.now + C.mergeDelayMs;
      p.lastSplitAt = this.now;
      const piece = this.addCell(p, c.x, c.y, half);
      piece.vx = dx * C.splitImpulse;
      piece.vy = dy * C.splitImpulse;
    }
  }

  private doThrow(p: Player) {
    if (this.now - p.lastThrowAt < C.throwCooldownMs) return;
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    for (const c of p.cells) {
      if (c.mass < C.minThrowMass) continue;
      if (this.blobs.length >= C.maxBlobs) return;
      p.lastThrowAt = this.now;
      c.mass -= C.throwMass;
      const r = radiusOf(c.mass);
      const id = this.nextId(this.nextBlobId, (i) =>
        this.blobs.some((b) => b.id === i),
      );
      this.nextBlobId = id + 1;
      this.blobs.push({
        id,
        x: c.x + dx * (r + 6),
        y: c.y + dy * (r + 6),
        vx: dx * C.throwImpulse,
        vy: dy * C.throwImpulse,
        bornAt: this.now,
        ownerPid: p.id,
      });
    }
  }

  private stepMagnet(dt: number) {
    for (const p of this.players.values()) {
      if (!p.alive || p.paused) continue;
      // бонус «Магніт» сильніший і не складається з артефактом: діє лише він
      let radius: number;
      let pull: number;
      if (this.hasEffect(p, 'magnet')) {
        radius = C.magnetRadius;
        pull = C.magnetPull;
      } else if (this.hasArtifact(p, ARTIFACT.magnet)) {
        radius = C.artifacts.magnetRadius;
        pull = C.artifacts.magnetPull * (1 + C.artifacts.magnetPullBonus);
      } else continue;
      for (const c of p.cells) {
        this.foodNear(c.x, c.y, radius, (f) => {
          const dx = c.x - f.x;
          const dy = c.y - f.y;
          const d = Math.hypot(dx, dy);
          if (d > radius || d < 1) return;
          const step = Math.min(d, pull * dt);
          const oldChunk = chunkIndexOf(f.x, f.y);
          // їжа, що тягнеться магнітом, не заходить у лаву: стоїть на березі
          const nx = f.x + (dx / d) * step;
          const ny = f.y + (dy / d) * step;
          if (this.lava && inLava(this.lava, nx, ny)) return;
          // і не виходить за «ядро» хмари: їжа не повисає над порожнечею
          if (this.sky && !inCore(this.sky, nx, ny, 0)) return;
          f.x = nx;
          f.y = ny;
          const chunk = chunkIndexOf(f.x, f.y);
          if (chunk !== oldChunk) {
            this.foodChunks[oldChunk].delete(f.id);
            this.foodChunks[chunk].set(f.id, f);
          }
          this.foodEvents.push({ op: FOOD_MOVE, food: f, chunk, oldChunk });
        });
      }
    }
  }

  private stepBlobs(dt: number) {
    const decay = Math.exp(-5 * dt);
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i];
      b.x = Math.min(C.worldSize - 5, Math.max(5, b.x + b.vx * dt));
      b.y = Math.min(C.worldSize - 5, Math.max(5, b.y + b.vy * dt));
      b.vx *= decay;
      b.vy *= decay;
      let eaten = false;
      this.cellGrid.query(b.x, b.y, 80, (c) => {
        if (eaten) return;
        const owner = this.players.get(c.pid);
        if (!owner || owner.paused || this.isGhost(owner)) return;
        if (c.pid === b.ownerPid && this.now - b.bornAt < 350) return;
        if (Math.hypot(c.x - b.x, c.y - b.y) < radiusOf(c.mass)) {
          c.mass +=
            C.throwMass * 0.85 * (this.hasEffect(owner, 'double') ? 2 : 1);
          eaten = true;
        }
      });
      // кинута маса, що приземлилась у лаву, згорає
      if (!eaten && this.lava && inLava(this.lava, b.x, b.y)) eaten = true;
      // кинута маса, що впала повз хмару, зникає
      if (!eaten && !this.overGround(b.x, b.y)) eaten = true;
      if (eaten) this.blobs.splice(i, 1);
    }
  }

  private stepCellVsCell() {
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || this.isGhost(p)) continue;
      for (const a of [...p.cells]) {
        if (!this.cellsById.has(a.id)) continue;
        const ra = radiusOf(a.mass);
        this.cellGrid.query(a.x, a.y, ra + 80, (b) => {
          if (
            b.pid === a.pid ||
            !this.cellsById.has(b.id) ||
            !this.cellsById.has(a.id)
          )
            return;
          // тигр їсть будь-яку овечку, яку наздогнав, незалежно від маси
          if (!p.tiger && a.mass < b.mass * C.eatRatio) return;
          const victim = this.players.get(b.pid);
          if (!victim || !victim.alive || victim.paused) return;
          if (this.arena && this.coliseumNoEat(p, victim, b.mass)) return;
          // боти не чіпають новачків (жорстке правило рушія, а не лише ШІ)
          if (
            p.bot &&
            !victim.bot &&
            this.now - victim.spawnedAt < C.botGraceMs
          )
            return;
          if (this.isShielded(victim) || this.isGhost(victim) || this.isTyping(victim)) return;
          const rb = radiusOf(b.mass);
          if (Math.hypot(a.x - b.x, a.y - b.y) >= ra - rb * C.eatOverlap)
            return;
          this.eatCell(p, a, victim, b);
        });
      }
    }
  }

  /**
   * «Арена»: овечки заодно (не їдять одна одну), вовки й тигр - одна сторона; овечка тигра не з'їдає (його б'ють дотиками, див. stepTiger).
   * true - пара не взаємодіє (поїдання нема).
   */
  private coliseumNoEat(eater: Player, victim: Player, victimMass = 0): boolean {
    if (eater.frag) return true; // осколки нікого не їдять
    // осколок їстівний для овечки лише коли легший за середню овечку (fragEdibleMass)
    if (victim.frag && victimMass > C.coliseum.fragEdibleMass) return true;
    const eMob = eater.wolf || eater.tiger;
    const vMob = victim.wolf || victim.tiger;
    if (eMob === vMob) return true; // овечка-овечка або вовк-вовк (тигр-вовк теж)
    return victim.tiger; // овечка тигра не їсть
  }

  // ---------- «Снежная деревня»: снег и снежки ----------
  /** Снег и снежки для welcome: полная сетка, снежки на земле и карман игрока pid. */
  snowSnapshot(pid: number) {
    if (!this.snow) return undefined;
    const B = C.snow.ball;
    return {
      ...this.snow.welcome(),
      balls: this.snowItems.map((b) => [b.id, Math.round(b.x), Math.round(b.y)] as [number, number, number]),
      carry: this.players.get(pid) ? this.snowCapOf(this.players.get(pid)!) : B.maxCarry,
      have: this.players.get(pid)?.snowballs ?? 0,
      range: B.range,
      speed: B.speed,
    };
  }

  /** Попадает ли точка в домик (круг куста) с запасом pad. */
  private inCottage(x: number, y: number, pad: number): boolean {
    for (const t of this.thorns) if (Math.hypot(t.x - x, t.y - y) < radiusOf(t.mass) + pad) return true;
    return false;
  }

  private addSnowball() {
    const B = C.snow.ball;
    for (let k = 0; k < 16; k++) {
      const x = B.spawnMargin + this.rng() * (C.worldSize - 2 * B.spawnMargin);
      const y = B.spawnMargin + this.rng() * (C.worldSize - 2 * B.spawnMargin);
      if (this.inCottage(x, y, B.spawnMargin)) continue;
      const id = this.nextSnowId++ % 65535 || 1;
      this.snowItems.push({ id, x, y });
      this.snowItemAdd.push([id, Math.round(x), Math.round(y)]);
      return;
    }
  }

  /** «Снежки»: бросок без запаса снежков (кулдаун и правила - в матче). Домик-сугроб обрывает полёт. Возвращает false, если бросать нечем. */
  fireFightShot(p: Player, ang: number, speed: number, range: number): boolean {
    const c = p.cells[0];
    if (!c || !p.alive || p.paused) return false;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let reach = range;
    let blocked = false;
    for (const t of this.thorns) {
      const u = segmentCircleHit(c.x, c.y, c.x + dx * range, c.y + dy * range, t.x, t.y, radiusOf(t.mass) * 0.92);
      if (u !== null && u * range < reach) {
        reach = u * range;
        blocked = true;
      }
    }
    const life = Math.max(1, Math.round((reach / speed) * 1000));
    const id = this.nextSnowId++ % 65535 || 1;
    this.snowShots.push({ id, pid: p.id, x0: c.x, y0: c.y, vx: dx * speed, vy: dy * speed, t0: this.now, endT: this.now + life, lastT: this.now, blocked });
    this.snowShotEvents.push({ id, pid: p.id, x: Math.round(c.x), y: Math.round(c.y), vx: Math.round(dx * speed), vy: Math.round(dy * speed), life });
    return true;
  }

  /** Бросок: цель - ближайший чужой в конусе вокруг курсора, иначе по курсору; домик обрывает полёт. */
  private fireSnowball(p: Player) {
    const B = C.snow.ball;
    if (!p.alive || p.paused || p.snowballs <= 0 || this.now - p.snowballShotAt < B.cooldownMs) return;
    let inFlight = 0;
    for (const s of this.snowShots) if (s.pid === p.id) inFlight++;
    if (inFlight >= B.maxInFlight) return;
    const me = this.centroid(p);
    let ang = p.angle;
    const cone = (B.aimConeDeg * Math.PI) / 180;
    let bestD = Infinity;
    for (const o of this.players.values()) {
      if (o.id === p.id || !o.alive || o.paused) continue;
      for (const c of o.cells) {
        const d = Math.hypot(c.x - me.x, c.y - me.y);
        if (d > B.aimRange || d >= bestD) continue;
        let da = Math.atan2(c.y - me.y, c.x - me.x) - p.angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > cone) continue;
        bestD = d;
        ang = Math.atan2(c.y - me.y, c.x - me.x);
      }
    }
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    // дальность: range или до первого домика на пути (домик, внутри которого стоит бросающий, не мешает)
    let reach: number = B.range;
    let blocked = false;
    for (const t of this.thorns) {
      const u = segmentCircleHit(me.x, me.y, me.x + dx * B.range, me.y + dy * B.range, t.x, t.y, radiusOf(t.mass) * 0.92);
      if (u !== null && u * B.range < reach) {
        reach = u * B.range;
        blocked = true;
      }
    }
    const life = Math.max(1, Math.round((reach / B.speed) * 1000));
    const id = this.nextSnowId++ % 65535 || 1;
    this.snowShots.push({ id, pid: p.id, x0: me.x, y0: me.y, vx: dx * B.speed, vy: dy * B.speed, t0: this.now, endT: this.now + life, lastT: this.now, blocked });
    this.snowShotEvents.push({ id, pid: p.id, x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(dx * B.speed), vy: Math.round(dy * B.speed), life });
    p.snowballs--;
    p.snowballShotAt = this.now;
    this.snowCarryEvents.set(p.id, p.snowballs);
  }

  /** Снег под клетками, подбор и респавн снежков, броски и попадания (всё серверное). */
  private stepSnow(dt: number) {
    const B = C.snow.ball;
    const grid = this.snow;
    if (!grid) return;
    // тропы: каждая живая клетка пробивает снег под собой (шире у крупных)
    for (const p of this.players.values()) {
      if (!p.alive || p.paused) continue;
      for (const c of p.cells) grid.clearAround(c.x, c.y, radiusOf(c.mass), dt);
    }
    // респавн по таймеру: снежков всегда много
    this.snowballTimer += dt * 1000;
    if (this.snowballTimer >= B.respawnEveryMs) {
      this.snowballTimer = 0;
      for (let k = 0; k < 2 && this.snowItems.length < B.fieldCap; k++) this.addSnowball();
    }
    // подбор касанием (только люди: боты снежки не берут)
    for (let i = this.snowItems.length - 1; i >= 0; i--) {
      const it = this.snowItems[i];
      let taker: Player | null = null;
      this.cellGrid.query(it.x, it.y, 160, (c) => {
        if (taker) return;
        const o = this.players.get(c.pid);
        if (!o || o.bot || !o.alive || o.paused || o.snowballs >= this.snowCapOf(o)) return;
        if (Math.hypot(c.x - it.x, c.y - it.y) < radiusOf(c.mass) + B.pickupReach) taker = o;
      });
      if (!taker) continue;
      const t: Player = taker;
      t.snowballs++;
      this.snowCarryEvents.set(t.id, t.snowballs);
      this.snowItemDel.push(it.id);
      this.snowItems.splice(i, 1);
    }
    // броски
    for (const p of this.players.values()) {
      if (!p.wantSnowball) continue;
      p.wantSnowball = false;
      if (!p.bot) this.fireSnowball(p);
    }
    this.stepSnowShots();
  }

  /** Полёт снежков: проверяем отрезок этого тика; первый по ходу враг получает урон (бросающий массу не получает). «Снежки»: попадание решает правило матча (fight). */
  private stepSnowShots() {
    const B = C.snow.ball;
    const fight = this.team?.fight;
    for (let i = this.snowShots.length - 1; i >= 0; i--) {
      const sh = this.snowShots[i];
      const t1 = Math.min(this.now, sh.endT);
      const ax = sh.x0 + (sh.vx * (sh.lastT - sh.t0)) / 1000;
      const ay = sh.y0 + (sh.vy * (sh.lastT - sh.t0)) / 1000;
      const bx = sh.x0 + (sh.vx * (t1 - sh.t0)) / 1000;
      const by = sh.y0 + (sh.vy * (t1 - sh.t0)) / 1000;
      let bestU = Infinity;
      let hitP: Player | null = null;
      let hitC: Cell | null = null;
      for (const o of this.players.values()) {
        if (o.id === sh.pid || !o.alive || o.paused) continue;
        if (fight && !fight.canHit(sh.pid, o)) continue;
        for (const c of o.cells) {
          const { u, dist } = segmentClosest(ax, ay, bx, by, c.x, c.y);
          if (u < bestU && dist <= radiusOf(c.mass) + (fight ? fight.hitPad : B.hitPad)) {
            bestU = u;
            hitP = o;
            hitC = c;
          }
        }
      }
      if (hitP && hitC) {
        const hx = Math.round(ax + (bx - ax) * bestU);
        const hy = Math.round(ay + (by - ay) * bestU);
        if (fight) {
          this.snowHitEvents.push({ id: sh.id, x: hx, y: hy, pid: hitP.id, k: fight.onHit(sh.pid, hitP) ? 1 : 2, m: 0 });
        } else if (this.isShielded(hitP) || this.isGhost(hitP)) {
          this.snowHitEvents.push({ id: sh.id, x: hx, y: hy, pid: hitP.id, k: 2, m: 0 });
        } else {
          const before = hitC.mass;
          const dmg = Math.max(B.damageMin, before * B.damagePct);
          hitC.mass = Math.max(Math.min(before, C.startMass), before - dmg);
          this.snowHitEvents.push({ id: sh.id, x: hx, y: hy, pid: hitP.id, k: 1, m: Math.round(before - hitC.mass) });
        }
        this.snowShots.splice(i, 1);
        continue;
      }
      sh.lastT = t1;
      if (this.now >= sh.endT) {
        // долетел до конца: разбился о домик или просто упал
        this.snowHitEvents.push({ id: sh.id, x: Math.round(bx), y: Math.round(by), pid: 0, k: 0, m: sh.blocked ? 1 : 0 });
        this.snowShots.splice(i, 1);
      }
    }
  }

  // ---------- «Арена»: стріли ----------
  /** Стріли на землі для welcome: [id, x, y, мс до зникнення]. */
  arrowItemsSnapshot(): [number, number, number, number][] {
    return this.arrowItems.map((a) => [a.id, Math.round(a.x), Math.round(a.y), Math.max(0, Math.round(a.expiresAt - this.now))]);
  }

  private addArrowItem(x: number, y: number) {
    const A = C.coliseum.arrows;
    const id = this.nextArrowId++ % 65535 || 1;
    this.arrowItems.push({ id, x, y, expiresAt: this.now + A.lifetimeMs });
    this.arrowAdd.push([id, Math.round(x), Math.round(y), A.lifetimeMs]);
  }

  private humanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.bot) n++;
    return n;
  }

  private inPillar(x: number, y: number, pad: number) {
    for (const [px, py, pr] of this.geo.pillars) if (Math.hypot(x - px, y - py) < pr + pad) return true;
    return false;
  }

  /** Дальність польоту стріли по променю (x, y, dx, dy - одиничний): до стіни кола, колони або range. */
  private arrowReach(x: number, y: number, dx: number, dy: number): number {
    let best: number = C.coliseum.arrows.range;
    // стіна: промінь з точки всередині кола перетинає коло радіуса r
    const ox = x - this.geo.cx;
    const oy = y - this.geo.cy;
    const b = ox * dx + oy * dy;
    const c = ox * ox + oy * oy - this.geo.r * this.geo.r;
    const disc = b * b - c;
    if (disc > 0) best = Math.min(best, -b + Math.sqrt(disc));
    for (const [px, py, pr] of this.geo.pillars) {
      const qx = x - px;
      const qy = y - py;
      const bb = qx * dx + qy * dy;
      const cc = qx * qx + qy * qy - pr * pr;
      const d2 = bb * bb - cc;
      if (d2 >= 0) {
        const t = -bb - Math.sqrt(d2);
        if (t > 0 && t < best) best = t;
      }
    }
    return Math.max(0, best);
  }

  private findTiger(): Player | null {
    for (const p of this.players.values()) if (p.tiger && p.alive) return p;
    return null;
  }

  private fireArrow(p: Player) {
    const A = C.coliseum.arrows;
    if (!p.alive || p.paused || p.arrows <= 0 || this.now - p.arrowShotAt < A.cooldownMs) return;
    let inFlight = 0;
    for (const s of this.shots) if (s.pid === p.id) inFlight++;
    if (inFlight >= A.maxInFlight) return;
    const me = this.centroid(p);
    let ang = p.angle;
    const tiger = this.findTiger();
    if (tiger && tiger.cells[0]) {
      const tc = this.centroid(tiger);
      const dist = Math.hypot(tc.x - me.x, tc.y - me.y);
      if (dist <= A.aimRange) {
        // упередження: час польоту t, коли |T + vT*t - S| = v*t (розв'язок квадрата); без розв'язку - просто в тигра
        const rx = tc.x - me.x;
        const ry = tc.y - me.y;
        const vx = tiger.vx ?? 0;
        const vy = tiger.vy ?? 0;
        const a = vx * vx + vy * vy - A.speed * A.speed;
        const b = 2 * (rx * vx + ry * vy);
        const c = rx * rx + ry * ry;
        let t = dist / A.speed;
        const disc = b * b - 4 * a * c;
        if (Math.abs(a) > 1e-6 && disc >= 0) {
          const t1 = (-b - Math.sqrt(disc)) / (2 * a);
          const t2 = (-b + Math.sqrt(disc)) / (2 * a);
          const best = Math.min(...[t1, t2].filter((v) => v > 0));
          if (Number.isFinite(best)) t = best;
        }
        ang = Math.atan2(ry + vy * t, rx + vx * t);
      }
    }
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const reach = this.arrowReach(me.x, me.y, dx, dy);
    const life = Math.round((reach / A.speed) * 1000);
    const id = this.nextArrowId++ % 65535 || 1;
    this.shots.push({ id, pid: p.id, x0: me.x, y0: me.y, vx: dx * A.speed, vy: dy * A.speed, t0: this.now, endT: this.now + life, lastT: this.now });
    this.shotEvents.push({ id, pid: p.id, x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(dx * A.speed), vy: Math.round(dy * A.speed), t: Math.round(this.now), life });
    p.arrows--;
    p.arrowShotAt = this.now;
    this.carryEvents.set(p.id, p.arrows);
  }

  /** «Арена»: стріли на землі (поява, підбір, зникнення), постріли й влучання в тигра; тигр без дотикового урону. */
  private stepArrows(dt: number) {
    const A = C.coliseum.arrows;
    // зникнення старих
    for (let i = this.arrowItems.length - 1; i >= 0; i--) {
      if (this.now >= this.arrowItems[i].expiresAt) {
        this.arrowDel.push(this.arrowItems[i].id);
        this.arrowItems.splice(i, 1);
      }
    }
    // поява
    const humans = this.humanCount();
    this.arrowTimer += dt * 1000;
    if (this.arrowTimer >= A.spawnEveryMs) {
      this.arrowTimer = 0;
      if (humans > 0 && this.arrowItems.length < A.fieldCapBase + A.fieldCapPerPlayer * humans) {
        for (let k = 0; k < 6; k++) {
          const [x, y] = this.arenaPoint(80);
          if (this.inPillar(x, y, 30)) continue;
          this.addArrowItem(x, y);
          break;
        }
      }
    }
    // підбір дотиком (лише люди, живі, не на паузі)
    for (let i = this.arrowItems.length - 1; i >= 0; i--) {
      const it = this.arrowItems[i];
      let taker: Player | null = null;
      this.cellGrid.query(it.x, it.y, 160, (c) => {
        if (taker) return;
        const o = this.players.get(c.pid);
        if (!o || o.bot || !o.alive || o.paused || o.arrows >= A.maxCarry) return;
        if (Math.hypot(c.x - it.x, c.y - it.y) < radiusOf(c.mass) + A.pickupReach) taker = o;
      });
      if (!taker) continue;
      const t: Player = taker;
      t.arrows++;
      this.carryEvents.set(t.id, t.arrows);
      this.arrowDel.push(it.id);
      this.arrowItems.splice(i, 1);
    }
    // постріли: запит -> снаряд
    for (const p of this.players.values()) {
      if (p.wantArrow) {
        p.wantArrow = false;
        if (!p.bot) this.fireArrow(p);
      }
    }
    // тигр: швидкість для упередження, регенерація (за замовчуванням вимкнена), маса постійна
    const tiger = this.findTiger();
    if (tiger && tiger.cells[0]) {
      const tc = this.centroid(tiger);
      if (tiger.px !== undefined && dt > 0) {
        tiger.vx = (tc.x - tiger.px) / dt;
        tiger.vy = (tc.y - (tiger.py ?? tc.y)) / dt;
      }
      tiger.px = tc.x;
      tiger.py = tc.y;
      tiger.cells[0].mass = tiger.bossStart;
      if (A.regenHitsPerSec > 0 && tiger.hp !== undefined && tiger.maxHp && tiger.hp < tiger.maxHp) tiger.hp = Math.min(tiger.maxHp, tiger.hp + A.regenHitsPerSec * dt);
    }
    // снаряд: позиція = формула від часу; перевіряємо лише відрізок цього тіку проти тигра й вовків з осколками (що раніше по ходу)
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const t1 = Math.min(this.now, sh.endT);
      const ax = sh.x0 + (sh.vx * (sh.lastT - sh.t0)) / 1000;
      const ay = sh.y0 + (sh.vy * (sh.lastT - sh.t0)) / 1000;
      const bx = sh.x0 + (sh.vx * (t1 - sh.t0)) / 1000;
      const by = sh.y0 + (sh.vy * (t1 - sh.t0)) / 1000;
      const sx = bx - ax;
      const sy = by - ay;
      const len2 = sx * sx + sy * sy;
      const along = (cx: number, cy: number) => (len2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * sx + (cy - ay) * sy) / len2)) : 0);
      let tigerU = Infinity;
      if (tiger && tiger.alive && tiger.cells[0] && tiger.hp !== undefined && tiger.hitsBy) {
        const tc = tiger.cells[0];
        const R = radiusOf(tc.mass) * A.hitRadiusK + A.hitRadiusPad;
        const u = along(tc.x, tc.y);
        if (Math.hypot(ax + sx * u - tc.x, ay + sy * u - tc.y) <= R) tigerU = u;
      }
      // вовки й осколки (не тигр): перший за ходом стріли
      let mobU = Infinity;
      let mobHit: { p: Player; c: Cell } | null = null;
      for (const mp of this.players.values()) {
        if (!mp.wolf || !mp.alive || mp.paused) continue;
        // у перші секунди після появи біля воріт вовка не розколоти (стріла його пролітає)
        if (!mp.frag && this.now - mp.spawnedAt < C.coliseum.splitGraceMs) continue;
        const mc = mp.cells[0];
        if (!mc) continue;
        const R = radiusOf(mc.mass) * A.hitRadiusK + A.hitRadiusPad;
        const u = along(mc.x, mc.y);
        if (u < mobU && Math.hypot(ax + sx * u - mc.x, ay + sy * u - mc.y) <= R) {
          mobU = u;
          mobHit = { p: mp, c: mc };
        }
      }
      if (tigerU <= mobU && tigerU < Infinity && tiger && tiger.hitsBy && tiger.hp !== undefined) {
        tiger.hp -= 1;
        tiger.hitsBy.set(sh.pid, (tiger.hitsBy.get(sh.pid) ?? 0) + 1);
        this.hitEvents.push({ id: sh.id, x: Math.round(ax + sx * tigerU), y: Math.round(ay + sy * tigerU), pid: sh.pid, hp: Math.max(0, Math.ceil(tiger.hp - 1e-6)), max: tiger.maxHp ?? 0 });
        this.shots.splice(i, 1);
        if (tiger.hp <= 1e-6) {
          tiger.alive = false;
          tiger.diedAt = this.now;
          tiger.killerPid = 0;
          this.tigerDown.push({ pid: tiger.id, hits: [...tiger.hitsBy.entries()] });
        }
        continue;
      }
      if (mobHit) {
        // влучання по вовках і осколках НЕ рахуються в «влучання» для приза (hitsBy лише в тигра)
        const hx = Math.round(ax + sx * mobU);
        const hy = Math.round(ay + sy * mobU);
        const ev: { id: number; x: number; y: number; pid: number; hp: number; max: number; sp?: number } = { id: sh.id, x: hx, y: hy, pid: sh.pid, hp: 0, max: 0 };
        const sp = this.hitMob(mobHit.p, mobHit.c);
        if (sp > 0) ev.sp = sp;
        this.hitEvents.push(ev);
        this.shots.splice(i, 1);
        continue;
      }
      sh.lastT = t1;
      if (this.now >= sh.endT) this.shots.splice(i, 1);
    }
  }

  private enemyCount() {
    let n = 0;
    for (const p of this.players.values()) if ((p.wolf || p.tiger) && p.alive) n++;
    return n;
  }

  private fragCountOf(origin: number) {
    let n = 0;
    for (const p of this.players.values()) if (p.frag && p.alive && p.fragOrigin === origin) n++;
    return n;
  }

  /** Маса вбитого без розколу лишається їжею на місці (одна «шерсть» із власною масою): ніщо не береться з повітря й не зникає. */
  private dropMassAsFood(x: number, y: number, mass: number) {
    if (mass <= 0 || this.foodById.size >= this.foodCap + 40) return;
    const id = this.nextId(this.nextFoodId, (i) => this.foodById.has(i));
    this.nextFoodId = id + 1;
    const food: Food = { id, x, y, kind: 3, mass };
    this.foodById.set(id, food);
    const chunk = chunkIndexOf(x, y);
    this.foodChunks[chunk].set(id, food);
    this.foodEvents.push({ op: FOOD_ADD, food, chunk, oldChunk: chunk });
  }

  /**
   * Стріла влучила у вовка або осколок. Повертає радіус вовка, якщо він розколовся (для анімації), інакше 0.
   * Правила: розкол на arrowSplitParts рівних частин (маса зберігається); не глибше arrowSplitDepth; масу нижче arrowSplitMinMass просто прибирає;
   * ліміт осколків на вовка й стеля ворожих клітин на арені (coliseumEnemyCap) чи регулятор навантаження - вбиває без розколу (маса лишається їжею).
   * Стріла випадає лише з вихідного вовка (глибина 0), з осколків - ніколи.
   */
  private hitMob(p: Player, c: Cell): number {
    const K = C.coliseum;
    const depth = p.fragDepth ?? 0;
    const mass = c.mass;
    const r = radiusOf(mass);
    if (depth === 0 && this.rng() < K.arrows.wolfDropChance) this.addArrowItem(c.x, c.y);
    const parts = K.arrowSplitParts;
    const origin = p.fragOrigin ?? p.id;
    if (mass < K.arrowSplitMinMass) {
      this.removePlayer(p.id); // зовсім дрібний: зникає без розколу й без їжі
      return 0;
    }
    const noSplit = depth >= K.arrowSplitDepth || !this.fragsAllowed || this.enemyCount() + parts - 1 > K.coliseumEnemyCap || this.fragCountOf(origin) + parts - 1 > K.maxFragmentsPerWolf || mass / parts < K.arrowSplitMinMass;
    const x = c.x;
    const y = c.y;
    if (noSplit) {
      this.removePlayer(p.id);
      this.dropMassAsFood(x, y, mass);
      return 0;
    }
    const base = this.rng() * Math.PI * 2;
    const skin = p.skin;
    const name = p.name;
    this.removePlayer(p.id);
    for (let k = 0; k < parts; k++) {
      const ang = base + (k / parts) * Math.PI * 2;
      const nm = mass / parts;
      const f = this.addPlayer({ name, skin, bot: true, wolf: true, mass: nm, at: { x: x + Math.cos(ang) * r * 0.4, y: y + Math.sin(ang) * r * 0.4 }, frag: { depth: depth + 1, origin } });
      const fc = f.cells[0];
      if (fc) {
        fc.vx = Math.cos(ang) * K.splitImpulse;
        fc.vy = Math.sin(ang) * K.splitImpulse;
      }
      this.newMobs.push(f.id);
    }
    return Math.round(r);
  }

  /** Тигр: здоров'я у влученнях змінило максимум (людей стало більше/менше): поточне перераховується пропорційно. */
  rescaleTiger(t: Player, newMax: number) {
    if (!t.maxHp || t.hp === undefined || newMax === t.maxHp) return;
    t.hp = (t.hp / t.maxHp) * newMax;
    t.maxHp = newMax;
  }

  private eatCell(eater: Player, a: Cell, victim: Player, b: Cell) {
    a.mass += victim.boss ? b.mass * C.boss.eatMassGain : b.mass;
    this.dropCell(victim, b);
    if (victim.cells.length === 0 && this.tryRevive(victim, b)) return;
    if (victim.cells.length === 0) {
      victim.alive = false;
      victim.diedAt = this.now;
      victim.killerPid = eater.id;
      victim.phrase = null;
      eater.kills++;
      if (this.arena && victim.wolf && !victim.frag && this.rng() < C.coliseum.arrows.wolfDropChance) this.addArrowItem(b.x, b.y);
      if (eater.killed.length < 8) eater.killed.push(victim.name);
      this.deaths.push({ pid: victim.id, killerPid: eater.id });
    }
  }

  /**
   * «Хрест» - «Друге життя»: раз за життя, коли з'їли останню клітину, гравець одразу оживає на тому ж місці
   * з reviveMassFraction маси (за останнім відомим totalом) і коротким щитом, щоб його не з'їли знову в ту ж мить.
   */
  private tryRevive(victim: Player, last: Cell): boolean {
    if (this.hasEffect(victim, 'heart')) return this.reviveByHeart(victim, last);
    if (victim.reviveUsed || !this.hasArtifact(victim, ARTIFACT.cross)) return false;
    const A = C.artifacts;
    victim.reviveUsed = true;
    // воскресіння = нове життя: «Зорепад» цього гравця знову доступний
    victim.zorepadCount = 0;
    const mass = Math.max(C.startMass, victim.total * A.reviveMassFraction);
    const cell = this.addCell(victim, last.x, last.y, mass);
    cell.thornImmuneUntil = this.now + A.reviveShieldMs;
    victim.total = mass;
    victim.effects.shield = Math.max(
      victim.effects.shield ?? 0,
      this.now + A.reviveShieldMs,
    );
    victim.lavaSafeUntil = Math.max(victim.lavaSafeUntil, this.now + A.reviveShieldMs);
    this.reviveEvents.push(victim.id);
    return true;
  }

  /** «Серце»: одноразове воскресіння на тому ж місці з частиною маси й коротким щитом; бонус зникає. */
  private reviveByHeart(victim: Player, last: Cell): boolean {
    const H = C.heart;
    delete victim.effects.heart;
    victim.zorepadCount = 0;
    const mass = Math.max(C.startMass, victim.total * H.reviveMassFraction);
    const cell = this.addCell(victim, last.x, last.y, mass);
    cell.thornImmuneUntil = this.now + H.reviveShieldMs;
    victim.total = mass;
    victim.effects.shield = Math.max(victim.effects.shield ?? 0, this.now + H.reviveShieldMs);
    victim.lavaSafeUntil = Math.max(victim.lavaSafeUntil, this.now + H.reviveShieldMs);
    this.reviveEvents.push(victim.id);
    return true;
  }

  private stepFood() {
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || p.frag || this.isGhost(p)) continue;
      const perk = this.perk(p);
      const base =
        C.foodMass *
        (this.hasEffect(p, 'double') ? 2 : 1) *
        (this.hasArtifact(p, ARTIFACT.crown) ? 1 + C.artifacts.crownFoodBonus : 1) *
        (1 + (perk.foodMass ?? 0));
      const reachK = 1 + (perk.foodReach ?? 0);
      const gfK = 1 + (perk.grassFlowerMass ?? 0);
      for (const c of p.cells) {
        // підбір за візуальним дотиком: край клітини торкається спрайта їжі (foodReach), а не лише центр усередині
        const reach = (radiusOf(c.mass) + FOOD_REACH) * reachK;
        EAT.length = 0;
        this.foodNear(c.x, c.y, reach, (f) => {
          if (Math.hypot(f.x - c.x, f.y - c.y) < reach) EAT.push(f);
        });
        for (const f of EAT) {
          if (!this.foodById.has(f.id)) continue;
          this.removeFood(f);
          if (f.kind === TREASURE_KIND) {
            // «Скриня зі скарбом»: маса одразу, але не «з'їсти їжу» (завдання) і не серія першого місця (chestMass віднімається там)
            const m = f.mass ?? C.foodMass * C.treasure.chests.massFoods;
            c.mass += m;
            p.chestMass += m;
            continue;
          }
          p.qFood++;
          // шерсть несе свою масу (зрізану «Ножицями»), без подвоєння: маса не береться з повітря
          if (f.kind === RAINBOW_KIND) {
            // «Веселка»: маса як кілька звичайних їжин і заряд ускорення на кілька секунд
            c.mass += base * C.sky.rainbow.massFoods;
            p.boostUntil = Math.max(p.boostUntil, this.now + C.sky.rainbow.boostMs);
            continue;
          }
          c.mass += f.mass ?? (f.kind === 0 || f.kind === 1 ? base * gfK : base);
          if (this.night && !p.bot) p.light = Math.min(C.night.chargeCap, p.light + (C.night.foodCharge[f.kind] ?? 1));
        }
      }
    }
  }

  /** «Острів скарбів»: випадкова точка твердого берега, береги чергуються (на обох порівну). */
  private treasureBankPoint(margin: number): [number, number] | null {
    const t = this.treasure;
    if (!t) return null;
    this.bankToggle = this.bankToggle === 1 ? -1 : 1;
    return randomBankPoint(t, this.rng, this.bankToggle, margin);
  }

  /** Кущі острова: на обох берегах порівну (зайві з більшого берега прибираємо). */
  private balanceThornsByBank(t: TreasureLayout) {
    const north = this.thorns.filter((x) => bankOf(t, x.y) < 0);
    const south = this.thorns.filter((x) => bankOf(t, x.y) > 0);
    const extra = Math.abs(north.length - south.length);
    const from = north.length > south.length ? north : south;
    for (const th of from.slice(0, extra)) {
      const i = this.thorns.indexOf(th);
      if (i >= 0) this.thorns.splice(i, 1);
    }
  }

  /**
   * «Острів скарбів»: вода й мости. Клітина, чий центр у воді (поза колом острова або в річці поза мостом), через sharkMs гине
   * (її з'їдає акула; маса нікому; остання клітина - смерть гравця, shark). Новачок (newbieSafeMs від появи), стартовий щит і пауза
   * у воді не гинуть: їх м'яко виштовхує на найближчий берег (як у лаві); «Привид» і бонус «Щит» не рятують.
   * Міст витримує клітину масою не більше bridgeMaxMass: важча на міст не заходить і зі стоячої на ньому її м'яко зсуває на найближчий берег.
   */
  private stepTreasure(dt: number) {
    const t = this.treasure;
    if (!t) return;
    const T = C.treasure;
    const mid = (t.y0 + t.y1) / 2;
    for (const p of this.players.values()) {
      if (!p.alive || p.monster) continue;
      const safe = !T.sharks || p.paused || this.now < p.lavaSafeUntil || this.now - p.spawnedAt < T.newbieSafeMs;
      for (const c of [...p.cells]) {
        // важка клітина на мосту (або заходить на нього): зсув на найближчий берег, без шкоди
        if (c.mass > T.bridgeMaxMass && treasureInBand(t, c.y) && onBridge(t, c.x) && !outsideIsland(t, c.x, c.y)) {
          const step = T.pushOutSpeed * dt;
          if (c.y < mid) c.y = Math.max(t.y0 - 1, c.y - step);
          else c.y = Math.min(t.y1 + 1, c.y + step);
          c.vy = 0;
          if (this.now - p.bridgeHintAt > 2000) {
            p.bridgeHintAt = this.now;
            this.bridgeHints.push(p.id);
          }
          continue;
        }
        // ШІ (боти й Вожак) воду за стіну не вважають: страховка, якщо плавний поворот проніс клітину за берег або повз міст
        if ((p.bot || p.boss) && inWater(t, c.x, c.y)) this.keepAiOnLand(t, c);
        if (!inWater(t, c.x, c.y)) {
          if (c.waterMs) c.waterMs = undefined;
          if (p.bot || p.boss) {
            const bk = bankOf(t, c.y);
            if (bk !== 0) c.bank = bk;
          }
          continue;
        }
        if (safe) {
          c.waterMs = undefined;
          const step = T.pushOutSpeed * dt;
          if (outsideIsland(t, c.x, c.y)) {
            // до берега по радіусу, до кола
            const dx = c.x - t.cx;
            const dy = c.y - t.cy;
            const d = Math.hypot(dx, dy) || 1;
            const k = Math.max(0, d - step - 1) / d;
            c.x = t.cx + dx * Math.min(1, Math.max(k, (t.r - 2) / d));
            c.y = t.cy + dy * Math.min(1, Math.max(k, (t.r - 2) / d));
          } else if (c.y < mid) c.y = Math.max(t.y0 - 1, c.y - step);
          else c.y = Math.min(t.y1 + 1, c.y + step);
          continue;
        }
        c.waterMs = (c.waterMs ?? 0) + dt * 1000;
        if (c.waterMs < T.sharkMs) continue;
        this.dropCell(p, c);
        if (p.cells.length > 0) continue;
        p.alive = false;
        p.shark = true;
        p.diedAt = this.now;
        p.killerPid = 0;
        p.phrase = null;
        this.deaths.push({ pid: p.id, killerPid: 0 });
      }
    }
  }

  /**
   * Страховка для ШІ на острові: клітину у воді повертає на землю. За колом - на коло; у смузі річки поза мостом - до краю найближчого
   * моста (якщо він поруч), інакше на найближчий берег. Тихо, без шкоди й без імпульсу.
   */
  private keepAiOnLand(t: TreasureLayout, c: Cell) {
    c.vx = c.vy = 0;
    if (outsideIsland(t, c.x, c.y)) {
      const dx = c.x - t.cx;
      const dy = c.y - t.cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = (t.r - 4) / d;
      c.x = t.cx + dx * k;
      c.y = t.cy + dy * k;
    }
    if (!treasureInBand(t, c.y) || onBridge(t, c.x)) return;
    // у смузі річки поза мостом: до краю найближчого моста (якщо поруч), інакше на найближчий берег
    let best: { x0: number; x1: number } | null = null;
    let bestD = Infinity;
    for (const b of t.bridges) {
      const d = c.x < b.x0 ? b.x0 - c.x : c.x - b.x1;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best && bestD <= 90 && c.mass <= C.treasure.bridgeMaxMass) {
      c.x = c.x < best.x0 ? best.x0 + 2 : best.x1 - 2;
      return;
    }
    // повертаємо на берег, звідки клітина прийшла (імпульс поділу не має переносити ШІ через річку), інакше на найближчий
    const home = c.bank ?? (c.y < (t.y0 + t.y1) / 2 ? -1 : 1);
    c.y = home < 0 ? t.y0 - 2 : t.y1 + 2;
    // на березі в самому куті острова: ще й досередини, щоб не опинитись знову за колом
    const dy = c.y - t.cy;
    const maxDx = Math.sqrt(Math.max(0, (t.r - 4) ** 2 - dy * dy));
    if (Math.abs(c.x - t.cx) > maxDx) c.x = t.cx + Math.sign(c.x - t.cx) * maxDx;
  }

  /** «Скрині зі скарбом»: з'являються на берегах (не на мостах, не у воді) до максимуму й зникають через lifetimeMs. */
  private stepChests() {
    const t = this.treasure;
    if (!t) return;
    const Ch = C.treasure.chests;
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const ch = this.chests[i];
      if (this.now < ch.expiresAt) continue;
      const f = this.foodById.get(ch.id);
      if (f) this.removeFood(f);
      else this.chests.splice(i, 1);
    }
    if (this.chests.length >= Ch.max || this.now < this.nextChestAt) return;
    this.nextChestAt = this.now + Ch.spawnEveryMs;
    const pt = this.treasureBankPoint(C.treasure.shoreMargin + 60);
    if (!pt) return;
    const id = this.nextId(this.nextFoodId, (i) => this.foodById.has(i));
    this.nextFoodId = id + 1;
    const food: Food = { id, x: pt[0], y: pt[1], kind: TREASURE_KIND, mass: C.foodMass * Ch.massFoods };
    this.foodById.set(id, food);
    const chunk = chunkIndexOf(food.x, food.y);
    this.foodChunks[chunk].set(id, food);
    this.foodEvents.push({ op: FOOD_ADD, food, chunk, oldChunk: chunk });
    this.chests.push({ id, expiresAt: this.now + Ch.lifetimeMs });
  }

  /** Острів для welcome (один раз; далі не змінюється): усе для малювання й дзеркальних формул на клієнті. */
  treasureSnapshot() {
    return this.treasure ? treasureWelcome(this.treasure, C.treasure) : undefined;
  }

  /**
   * Лава: клітина, чий центр у лаві поза мостом, згоряє (маса нікому, кожна клітина окремо; остання - смерть гравця).
   * Не вбиває новачка на стартовому щиті, гравця на паузі й після «Хреста»: їх м'яко виштовхує на найближчий берег.
   * «Привид» і бонус «Щит» від лави не рятують.
   */
  private stepLava(dt: number) {
    const lava = this.lava;
    if (!lava) return;
    const mid = (lava.y0 + lava.y1) / 2;
    for (const p of this.players.values()) {
      if (!p.alive || p.monster) continue;
      const safe = p.paused || this.now < p.lavaSafeUntil;
      for (const c of [...p.cells]) {
        if (!inLava(lava, c.x, c.y)) continue;
        if (safe) {
          const step = C.lava.pushOutSpeed * dt;
          if (c.y < mid) c.y = Math.max(lava.y0 - 1, c.y - step);
          else c.y = Math.min(lava.y1 + 1, c.y + step);
          continue;
        }
        this.burnCell(p, c);
      }
    }
  }

  /** «Звужуване коло»: поза колом клітина втрачає масу (частка або мінімум за секунду), зовсім мала - зникає; гравець без клітин гине. */
  private stepCircle(dt: number) {
    const z = this.circle;
    if (!z) return;
    const Z = C.circle;
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || p.monster) continue;
      for (const c of [...p.cells]) {
        if (Math.hypot(c.x - z.x, c.y - z.y) <= z.r) continue;
        c.mass -= Math.max(c.mass * Z.outsideLossPerSec, Z.outsideMinLossPerSec) * dt;
        if (c.mass >= Z.dieBelowMass) continue;
        this.dropCell(p, c);
        if (p.cells.length > 0) continue;
        p.alive = false;
        p.zoneDeath = true;
        p.diedAt = this.now;
        p.killerPid = 0;
        p.phrase = null;
        this.deaths.push({ pid: p.id, killerPid: 0 });
        break;
      }
    }
  }

  /**
   * Карта «Небо»: клітина, чий центр довше fallGraceMs над порожнечею (поза хмарами) і без «Крильців», падає. Маса нікому, кожна клітина
   * окремо; остання - смерть гравця (`fell`). Новачка на стартовому щиті, гравця на паузі й після «Хреста» не вбиваємо: м'яко
   * повертаємо на найближчу хмару. Коли «Крильця» скінчились над порожнечею - так само (вікно wingsEndSafeMs).
   */
  private stepSky(dt: number) {
    const sky = this.sky;
    if (!sky) return;
    const S = C.sky;
    this.stepRainbow(dt);
    for (const p of this.players.values()) {
      if (!p.alive || p.monster || p.boss) continue;
      const wings = this.hasEffect(p, 'wings');
      if (p.hadWings && !wings) p.lavaSafeUntil = Math.max(p.lavaSafeUntil, this.now + S.wingsEndSafeMs);
      p.hadWings = wings;
      const safe = p.paused || this.now < p.lavaSafeUntil;
      for (const c of [...p.cells]) {
        if (onCloud(sky, c.x, c.y, this.now)) {
          c.voidMs = 0;
          continue;
        }
        if (wings) {
          c.voidMs = 0;
          continue;
        }
        if (safe) {
          c.voidMs = 0;
          const [tx, ty] = nearestCloudPoint(sky, c.x, c.y, this.now, radiusOf(c.mass) * 0.3);
          const d = Math.hypot(tx - c.x, ty - c.y);
          if (d > 0.5) {
            const step = Math.min(d, S.pushOutSpeed * dt);
            c.x += ((tx - c.x) / d) * step;
            c.y += ((ty - c.y) / d) * step;
          }
          continue;
        }
        c.voidMs = (c.voidMs ?? 0) + dt * 1000;
        if (c.voidMs >= S.fallGraceMs) this.fallCell(p, c);
      }
      if (p.bot) this.guardSky(p);
    }
    // «Вожак» теж ходить лише по хмарах (не падає: його ведемо стражем)
    for (const p of this.players.values()) if (p.alive && p.boss) this.guardSky(p);
  }

  /** «Веселка»: раз на spawnEveryMs, якщо їх менше за maxCount, виростає нова в ядрі випадкової хмари. */
  private stepRainbow(dt: number) {
    const R = C.sky.rainbow;
    this.rainbowTimer += dt * 1000;
    if (this.rainbowTimer < R.spawnEveryMs) return;
    this.rainbowTimer = 0;
    if (this.rainbowCount >= R.maxCount || !this.sky) return;
    const pt = randomCorePoint(this.sky, this.rng, C.foodRadius + 30);
    if (!pt) return;
    const id = this.nextId(this.nextFoodId, (i) => this.foodById.has(i));
    this.nextFoodId = id + 1;
    const food: Food = { id, x: pt[0], y: pt[1], kind: RAINBOW_KIND };
    this.foodById.set(id, food);
    const chunk = chunkIndexOf(food.x, food.y);
    this.foodChunks[chunk].set(id, food);
    this.foodEvents.push({ op: FOOD_ADD, food, chunk, oldChunk: chunk });
    this.rainbowCount++;
  }

  /**
   * «Зимовий мороз»: тріщини під кожною клітиною (flock.ice.ts). Не на паузі й не під стартовим щитом. Дійшли до 1 - клітина провалюється під лід
   * (маса нікому); остання клітина - смерть гравця (`iced`).
   */
  private stepIce(dt: number) {
    const rink = this.ice;
    if (!rink) return;
    for (const p of this.players.values()) {
      if (!p.alive || p.monster) continue;
      const safe = p.paused || this.spawnShielded(p);
      for (const c of [...p.cells]) {
        const on = !safe && inIce(rink, c.x, c.y);
        const next = iceStep(c.ice ?? 0, on, c.mass, dt, C.ice);
        c.ice = next > 0 ? next : undefined;
        if (next < 1) continue;
        this.dropCell(p, c);
        if (p.cells.length > 0) continue;
        p.alive = false;
        p.iced = true;
        p.diedAt = this.now;
        p.killerPid = 0;
        p.phrase = null;
        this.deaths.push({ pid: p.id, killerPid: 0 });
      }
    }
  }

  /** Каток для welcome (один раз; далі не змінюється) і параметри формули: клієнт малює тріщини тією самою формулою. */
  iceSnapshot() {
    const r = this.ice;
    return r ? { x: r.x, y: r.y, r: r.r, maxSec: C.ice.maxSec, minSec: C.ice.minSec, mh: C.ice.massHalf, rec: C.ice.recoverPerSec } : undefined;
  }

  private fallCell(p: Player, c: Cell) {
    this.fallEvents.push([Math.round(c.x), Math.round(c.y), Math.round(radiusOf(c.mass))]);
    this.dropCell(p, c);
    if (p.cells.length > 0) return;
    p.alive = false;
    p.fell = true;
    p.diedAt = this.now;
    p.killerPid = 0;
    p.phrase = null;
    this.deaths.push({ pid: p.id, killerPid: 0 });
  }

  /**
   * Страж ШІ на «Небі» (боти й «Вожак»): дивиться вперед по курсу туди, де буде хмара в момент приходу, і, якщо там порожнеча,
   * повертає курс до найближчого безпечного напрямку; зовсім без виходу - до найближчої хмари. Дешево: до 19 перевірок на ШІ за тік.
   */
  private guardSky(p: Player) {
    const sky = this.sky;
    if (!sky || p.cells.length === 0 || p.paused) return;
    const cc = this.centroid(p);
    const c0 = p.cells[0];
    const r = radiusOf(c0.mass);
    const speed = Math.max(60, this.speedFor(p, c0));
    const look = Math.max(110, speed * 0.9) + r;
    const margin = r * C.sky.botEdgeK;
    const safeAt = (a: number) => {
      const d = look;
      const x = cc.x + Math.cos(a) * d;
      const y = cc.y + Math.sin(a) * d;
      return onCloud(sky, x, y, this.now + (d / speed) * 1000, margin) && onCloud(sky, cc.x + Math.cos(a) * d * 0.5, cc.y + Math.sin(a) * d * 0.5, this.now + (d / speed) * 500, margin * 0.5);
    };
    if (safeAt(p.angle)) return;
    for (let k = 1; k <= 9; k++) {
      for (const s of [1, -1]) {
        const a = p.angle + s * k * 0.35;
        if (safeAt(a)) {
          p.angle = a;
          return;
        }
      }
    }
    const [tx, ty] = nearestCloudPoint(sky, cc.x, cc.y, this.now + 800, margin);
    p.angle = Math.atan2(ty - cc.y, tx - cc.x);
  }

  private burnCell(p: Player, c: Cell) {
    this.lavaEvents.push([Math.round(c.x), Math.round(c.y), Math.round(radiusOf(c.mass))]);
    this.dropCell(p, c);
    if (p.cells.length > 0) return;
    p.alive = false;
    p.burned = true;
    p.diedAt = this.now;
    p.killerPid = 0;
    p.phrase = null;
    this.deaths.push({ pid: p.id, killerPid: 0 });
  }

  private stepThorns() {
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || p.monster || p.tiger || this.isGhost(p)) continue;
      // «Щит»: кущі й ялинки не рвуть клітини носія (боти й режим «Замки» - hasArtifact дає false)
      if (this.hasArtifact(p, ARTIFACT.shield)) continue;
      // popCell додає шматки в кінець p.cells: ітеруємо по початковій довжині без копії масиву
      const n = p.cells.length;
      for (let i = 0; i < n; i++) {
        const c = p.cells[i];
        if (
          c.mass <= C.thornMass * C.thornPopRatio ||
          this.now < c.thornImmuneUntil
        )
          continue;
        const r = radiusOf(c.mass);
        for (const t of this.thorns) {
          const tr = radiusOf(t.mass);
          // клітина менша за кущ може залізти всередину (ховається) і не рветься
          if (r <= tr) continue;
          if (Math.hypot(c.x - t.x, c.y - t.y) < r - tr * 0.3) {
            this.popCell(p, c);
            break;
          }
        }
      }
    }
  }

  private popCell(p: Player, c: Cell) {
    const room = C.maxCellsPerPlayer - p.cells.length;
    const pieces = Math.min(C.thornPieces, room);
    c.thornImmuneUntil = this.now + 1500;
    c.mergeAt = this.now + C.mergeDelayMs;
    if (pieces <= 0) return;
    const pieceMass = (c.mass * 0.5) / pieces;
    c.mass *= 0.5;
    for (let i = 0; i < pieces; i++) {
      const ang = (i / pieces) * TWO_PI + this.rng() * 0.5;
      const piece = this.addCell(p, c.x, c.y, pieceMass);
      piece.vx = Math.cos(ang) * C.splitImpulse;
      piece.vy = Math.sin(ang) * C.splitImpulse;
      piece.thornImmuneUntil = this.now + 1500;
    }
  }

  private stepBonuses() {
    for (let i = this.bonuses.length - 1; i >= 0; i--) {
      const b = this.bonuses[i];
      let taker: Player | null = null;
      let takerCell: Cell | null = null;
      this.cellGrid.query(b.x, b.y, 66, (c) => {
        if (taker) return;
        const pl = this.players.get(c.pid);
        if (!pl || pl.paused || pl.wolf || pl.tiger) return; // у паузі й вовкам з тигром бонуси не діставаються
        if ((b.kind === 'wings' || b.kind === 'heart' || b.kind === 'gift' || b.kind === 'candy') && pl.bot) return; // ботам не діставаються
        if (Math.hypot(c.x - b.x, c.y - b.y) < radiusOf(c.mass) + C.bonusReach) {
          taker = pl;
          takerCell = c;
        }
      });
      if (!taker || !takerCell) continue;
      this.bonuses.splice(i, 1);
      this.applyBonus(taker, takerCell, b.kind);
    }
  }

  applyBonus(p: Player, cell: Cell, kind: BonusKind) {
    if (kind === 'gift') {
      const pool = C.gift.pool;
      kind = pool[Math.floor(this.rng() * pool.length)] as BonusKind;
    }
    if (kind === 'candy') {
      this.dropLollipops(cell.x, cell.y);
      return;
    }
    if (kind === 'golden') {
      let big = cell;
      for (const c of p.cells) if (c.mass > big.mass) big = c;
      big.mass += Math.max(C.goldenMinMass, big.mass * C.goldenMassFraction);
      return;
    }
    if (kind === 'scissors') {
      this.applyScissors(p, cell);
      return;
    }
    if (kind === 'freeze') {
      const near: { p: Player; d: number }[] = [];
      for (const o of this.players.values()) {
        if (o === p || !o.alive || o.paused) continue;
        if (this.hasArtifact(o, ARTIFACT.iceCleats)) continue; // «Ледоступы»: заморозка не берёт
        if (this.arena && !p.wolf && !p.tiger && !o.wolf && !o.tiger) continue; // «Арена»: своїх не морозить
        const cc = this.centroid(o);
        const d = Math.hypot(cc.x - cell.x, cc.y - cell.y);
        if (d <= C.freezeRadius) near.push({ p: o, d });
      }
      near.sort((a, b) => a.d - b.d);
      for (const n of near.slice(0, C.freezeMaxTargets)) {
        n.p.frozenUntil = this.now + this.bonusMs(p, C.bonusDurations.freeze) * (1 - (this.perk(n.p).freezeLess ?? 0));
      }
      return;
    }
    p.effects[kind] = this.now + this.bonusMs(p, C.bonusDurations[kind]);
  }

  /** Носители «Снежинки» этого тика (обновляется в stepWinterArtifacts): соперники рядом двигаются медленнее. */
  private snowflakers: { p: Player; x: number; y: number }[] = [];

  private snowflakeFactor(p: Player, c: Cell): number {
    const R = C.artifacts.snowflakeRadius;
    for (const s of this.snowflakers) {
      if (s.p === p) continue;
      if (Math.hypot(c.x - s.x, c.y - s.y) <= R) return 1 - C.artifacts.snowflakeSlow;
    }
    return 1;
  }

  /** Зимние артефакты: «Шапка Санты» (случайный бонус раз в santaPeriodMs), «Подарок» (еда рядом раз в giftPeriodMs), список «Снежинок». */
  private stepWinterArtifacts() {
    this.snowflakers.length = 0;
    if (this.team || !C.artifacts.winterMaps.includes(this.mapId)) return;
    const A = C.artifacts;
    for (const p of this.players.values()) {
      if (p.bot || !p.alive || p.paused || p.artifact < ARTIFACT.santaHat) continue;
      const big = p.cells.reduce<Cell | null>((b, c) => (!b || c.mass > b.mass ? c : b), null);
      if (!big) continue;
      if (p.artifact === ARTIFACT.snowflake) this.snowflakers.push({ p, x: big.x, y: big.y });
      if (p.artifact === ARTIFACT.santaHat) {
        if (p.artSantaAt === 0) p.artSantaAt = this.now + A.santaPeriodMs;
        else if (this.now >= p.artSantaAt) {
          p.artSantaAt = this.now + A.santaPeriodMs;
          this.applyBonus(p, big, REGULAR_BONUS_KINDS[Math.floor(this.rng() * REGULAR_BONUS_KINDS.length)]);
        }
      } else if (p.artifact === ARTIFACT.gift) {
        if (p.artGiftAt === 0) p.artGiftAt = this.now + A.giftPeriodMs;
        else if (this.now >= p.artGiftAt) {
          p.artGiftAt = this.now + A.giftPeriodMs;
          this.spawnFoodNear(big.x, big.y, A.giftFoodCount, A.giftRadius);
        }
      }
    }
  }

  /** Еда рядом с точкой (подарок): в границах мира, не в лаве; лимит foodCap не превышается. */
  private spawnFoodNear(x: number, y: number, n: number, radius: number) {
    for (let i = 0; i < n; i++) {
      if (this.foodById.size >= this.foodCap + n) return;
      const ang = this.rng() * Math.PI * 2;
      const d = radius * (0.35 + 0.65 * this.rng());
      const fx = Math.min(C.worldSize - 20, Math.max(20, x + Math.cos(ang) * d));
      const fy = Math.min(C.worldSize - 20, Math.max(20, y + Math.sin(ang) * d));
      if (this.lavaBlockedAt(fx, fy, C.lava.clearMargin + C.foodRadius)) continue;
      const id = this.nextId(this.nextFoodId, (k) => this.foodById.has(k));
      this.nextFoodId = id + 1;
      const food: Food = { id, x: fx, y: fy, kind: Math.floor(this.rng() * 3) };
      this.foodById.set(id, food);
      const chunk = chunkIndexOf(food.x, food.y);
      this.foodChunks[chunk].set(id, food);
      this.foodEvents.push({ op: FOOD_ADD, food, chunk, oldChunk: chunk });
    }
  }

  /** Тривалість підібраного бонуса з «Пісочним годинником» (+30%). */
  private bonusMs(p: Player, ms: number) {
    const art = (this.hasArtifact(p, ARTIFACT.hourglass) ? 1 + C.artifacts.hourglassDurationBonus : 1) * (this.hasArtifact(p, ARTIFACT.star) ? 1 + C.artifacts.starDurationBonus : 1);
    return ms * art * (1 + (this.perk(p).bonusDuration ?? 0));
  }

  /** «Ножиці»: хвиля навколо клітини, що підібрала бонус; зрізана маса йде тому, хто взяв (правила - у C.scissors). */
  private applyScissors(taker: Player, cell: Cell) {
    const S = C.scissors;
    const R = Math.max(S.minRadius, radiusOf(cell.mass) * S.radiusMul);
    const victims: number[] = [];
    let cutTotal = 0;
    for (const o of this.players.values()) {
      if (o === taker || !o.alive) continue;
      if (this.arena && !taker.wolf && !taker.tiger && !o.wolf && !o.tiger) continue; // «Арена»: своїх не ріже
      if (S.immunePaused && o.paused) continue;
      if (S.immuneShield && this.isShielded(o)) continue;
      if (this.now - o.spawnedAt < S.newbieImmuneMs) continue;
      let total = 0;
      for (const c of o.cells) total += c.mass;
      if (total <= S.massThreshold) continue;
      const hit = o.cells.filter(
        (c) => Math.hypot(c.x - cell.x, c.y - cell.y) <= R,
      );
      if (!hit.length) continue;
      // нижче minMassAfter не опускаємо: якщо половини забагато, зменшуємо зріз пропорційно
      let want = 0;
      for (const c of hit) want += c.mass * S.cutFraction;
      const minAfter = o.boss
        ? Math.max(S.minMassAfter, C.boss.scissorsMinMassAfter)
        : S.minMassAfter;
      const allowed = Math.max(0, total - minAfter);
      const k = want > allowed ? allowed / want : 1;
      if (k <= 0) continue;
      for (const c of hit) {
        const cut = c.mass * S.cutFraction * k;
        c.mass -= cut;
        cutTotal += cut;
      }
      victims.push(o.id);
    }
    // виграш того, хто взяв: частка зрізаного, але не більше maxGainOfOwnMass його поточної маси
    let ownMass = 0;
    for (const c of taker.cells) ownMass += c.mass;
    const gain = Math.min(
      cutTotal * S.takerShare,
      ownMass * S.maxGainOfOwnMass,
    );
    if (gain > 0) cell.mass += gain;
    this.scissorsEvents.push({
      x: Math.round(cell.x),
      y: Math.round(cell.y),
      r: Math.round(R),
      taker: taker.id,
      victims,
      gain: Math.round(gain),
    });
  }

  // ---------- «Дощ» ----------
  private rollRainDelay() {
    const R = C.rain;
    return this.now + R.intervalMinMs + this.rng() * (R.intervalMaxMs - R.intervalMinMs);
  }

  /** Дощ іде просто зараз (калюжі ще й підсихають після нього - див. puddleFactor). */
  rainActive() {
    return this.rain !== null && this.now < this.rain.endsAt;
  }

  /** Множник швидкості від калюж у точці: 1 - сухо; у калюжі 1 - slowFraction (лінійно слабшає, поки калюжі підсихають). */
  puddleFactor(x: number, y: number, less = 0): number {
    const rain = this.rain;
    if (!rain || this.puddles.length === 0) return 1;
    const f = this.now < rain.endsAt ? 1 : Math.max(0, (rain.dryUntil - this.now) / C.rain.dryMs);
    for (const q of this.puddles) {
      const dx = x - q.x;
      const dy = y - q.y;
      if (dx * dx + dy * dy < q.r * q.r) return 1 - C.rain.slowFraction * f * (1 - less);
    }
    return 1;
  }

  /** Точка в калюжі з запасом (для ботів: туди за їжею не йдуть, поки калюжі діють). */
  inPuddle(x: number, y: number, margin = 0): boolean {
    if (!this.rain) return false;
    for (const q of this.puddles) {
      const rr = q.r + margin;
      const dx = x - q.x;
      const dy = y - q.y;
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }

  /** Зони карамелі «Цукеркової країни» для welcome (один раз; далі не змінюються). */
  candySnapshot() {
    return this.candy
      ? candyWelcome(
          this.candy,
          { v0: speedOf(C.startMass) * C.candy.river.strength, massHalf: C.candy.river.massHalf, exitKillDepth: C.candy.river.exitKillDepth },
          {
            r: C.candy.rain.candyRadius,
            br: C.candy.rain.blastRadius,
            pending: this.rainCandies.map((k) => ({ id: k.id, x: Math.round(k.x), y: Math.round(k.y), fall: Math.max(1, Math.round(k.landAt - this.now)) })),
          },
        )
      : undefined;
  }

  /** Стан дощу для нового клієнта (welcome): l - лишилось дощу, y - лишилось підсихання після нього, d - повне підсихання. */
  rainSnapshot() {
    const rain = this.rain;
    if (!rain) return undefined;
    return {
      l: Math.max(0, Math.round(rain.endsAt - this.now)),
      y: Math.max(0, Math.round(rain.dryUntil - Math.max(this.now, rain.endsAt))),
      d: C.rain.dryMs,
      p: this.puddles.map((q) => [q.id, Math.round(q.x), Math.round(q.y), Math.round(q.r)] as [number, number, number, number]),
    };
  }

  private stepRain() {
    if (!C.rain.maps.includes(this.mapId)) return;
    const R = C.rain;
    const rain = this.rain;
    if (rain) {
      if (this.now >= rain.dryUntil) {
        this.rain = null;
        this.puddles.length = 0;
        this.rainNextAt = this.rollRainDelay();
      }
      return;
    }
    if (this.now < this.rainNextAt || this.zActive) return;
    let human = false;
    for (const p of this.players.values()) {
      if (p.alive && !p.bot && !p.paused) {
        human = true;
        break;
      }
    }
    if (!human) return;

    const duration = R.durationMinMs + this.rng() * (R.durationMaxMs - R.durationMinMs);
    this.rain = { endsAt: this.now + duration, dryUntil: this.now + duration + R.dryMs };
    this.puddles.length = 0;
    const want = R.puddlesMin + Math.floor(this.rng() * (R.puddlesMax - R.puddlesMin + 1));
    const half = C.worldSize / 2;
    const lo = R.edgeMargin;
    const hi = C.worldSize - R.edgeMargin;
    for (let attempt = 0; attempt < want * 30 && this.puddles.length < want; attempt++) {
      const r = R.puddleRadiusMin + this.rng() * (R.puddleRadiusMax - R.puddleRadiusMin);
      const x = lo + this.rng() * (hi - lo);
      const y = lo + this.rng() * (hi - lo);
      if (Math.hypot(x - half, y - half) < R.centerClear + r) continue;
      if (this.puddles.some((q) => Math.hypot(x - q.x, y - q.y) < q.r + r + R.gap)) continue;
      let underPlayer = false;
      for (const p of this.players.values()) {
        if (!p.alive || p.bot) continue;
        for (const c of p.cells) {
          if (Math.hypot(x - c.x, y - c.y) < r + R.gap) underPlayer = true;
        }
      }
      if (underPlayer) continue;
      this.puddles.push({ id: this.puddles.length + 1, x, y, r });
    }
    this.rainEvents.push({
      l: Math.round(duration),
      d: R.dryMs,
      p: this.puddles.map((q) => [q.id, Math.round(q.x), Math.round(q.y), Math.round(q.r)] as [number, number, number, number]),
    });
  }

  // ---------- «Вітер» ----------
  private rollWindDelay() {
    const W = C.wind;
    return this.now + W.intervalMinMs + this.rng() * (W.intervalMaxMs - W.intervalMinMs);
  }

  /** Снос зараз іде (попередження до початку не рахується). */
  windActive() {
    return this.wind !== null && this.now >= this.wind.startAt && this.now < this.wind.endsAt;
  }

  /** Швидкість сносу клітини (од./с): та сама формула на клієнті (flockModel.windSpeed). */
  static windSpeedFor(mass: number) {
    return (speedOf(C.startMass) * C.wind.strength) / (1 + mass / C.wind.massHalf);
  }

  /** Вітер для нового клієнта (welcome): a - напрям, w - до початку (0 - уже дме), l - скільки лишилось сносу. */
  windSnapshot() {
    const w = this.wind;
    if (!w) return undefined;
    return {
      a: w.angle,
      w: Math.max(0, Math.round(w.startAt - this.now)),
      l: Math.max(0, Math.round(w.endsAt - Math.max(this.now, w.startAt))),
    };
  }

  /** Планування: після інтервалу (за наявності людей і без «Зорепаду») - попередження й подія. */
  private stepWindPlan() {
    if (!C.wind.maps.includes(this.mapId)) return;
    const W = C.wind;
    if (this.wind) {
      if (this.now >= this.wind.endsAt) {
        this.wind = null;
        this.windNextAt = this.rollWindDelay();
      }
      return;
    }
    if (this.now < this.windNextAt || this.zActive) return;
    let human = false;
    for (const p of this.players.values()) {
      if (p.alive && !p.bot && !p.paused) {
        human = true;
        break;
      }
    }
    if (!human) return;
    const duration = W.durationMinMs + this.rng() * (W.durationMaxMs - W.durationMinMs);
    const angle = this.rng() * TWO_PI;
    this.wind = { startAt: this.now + W.warnMs, endsAt: this.now + W.warnMs + duration, angle };
    this.windEvents.push({ a: angle, w: W.warnMs, l: Math.round(duration) });
  }

  /** Клітина всередині куща: менша за кущ і її центр у його межах (ховається). */
  private insideBush(c: Cell) {
    const r = radiusOf(c.mass);
    for (const t of this.thorns) {
      const tr = radiusOf(t.mass);
      if (r <= tr && Math.hypot(c.x - t.x, c.y - t.y) < tr) return true;
    }
    return false;
  }

  /** Під стартовим щитом новичка (не бонус «Щит»). */
  private spawnShielded(p: Player) {
    return this.now - p.spawnedAt < this.spawnShieldMsOf(p);
  }

  /** Один вектор на тік: усі клітини зносяться в бік вітру; на краю світу упираються в межу. */
  private stepWind(dt: number) {
    if (!this.windActive() || !this.wind) return;
    const dx = Math.cos(this.wind.angle);
    const dy = Math.sin(this.wind.angle);
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || this.spawnShielded(p)) continue;
      for (const c of p.cells) {
        if (this.insideBush(c)) continue;
        const v = FlockWorld.windSpeedFor(c.mass) * dt;
        const r = radiusOf(c.mass);
        c.x = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.x + dx * v));
        c.y = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.y + dy * v));
      }
    }
  }

  /** Швидкість течії шоколадної ріки для клітини маси mass (од./с): та сама формула на клієнті (welcome.candy.river: v0, mh). */
  static riverSpeedFor(mass: number) {
    const R = C.candy.river;
    return (speedOf(C.startMass) * R.strength) / (1 + mass / R.massHalf);
  }

  /** Клітина в руслі шоколадної ріки (центр по y), не на паузі й не під стартовим щитом: їй можна виходити за край світу. */
  private canLeaveWorld(p: Player, c: Cell) {
    const river = this.candy?.river;
    return Boolean(river) && !p.paused && !this.spawnShielded(p) && inRiverBand(river!, c.y);
  }

  /**
   * «Цукеркова країна»: течія зносить клітини поза печеньками й кущами. Там, де ріка впирається в край світу, загорожі нема:
   * течія виносить клітину за межу, і коли центр зайшов за край на exitKillDepth, її віднесло (маса нікому). Остання клітина - смерть гравця.
   */
  private stepRiver(dt: number) {
    const river = this.candy?.river;
    if (!river) return;
    const depth = C.candy.river.exitKillDepth;
    for (const p of this.players.values()) {
      if (!p.alive || p.paused || this.spawnShielded(p)) continue;
      for (const c of [...p.cells]) {
        if (inCurrent(river, c.x, c.y) && !this.insideBush(c)) {
          c.x += river.dir * FlockWorld.riverSpeedFor(c.mass) * dt;
        }
        if (inRiverBand(river, c.y)) {
          if (c.x < -depth || c.x > C.worldSize + depth) {
            this.sweepCell(p, c);
            continue;
          }
        } else {
          const r = radiusOf(c.mass);
          c.x = Math.min(C.worldSize - r * 0.3, Math.max(r * 0.3, c.x));
        }
      }
    }
  }

  private sweepCell(p: Player, c: Cell) {
    this.dropCell(p, c);
    if (p.cells.length > 0) return;
    p.alive = false;
    p.swept = true;
    p.diedAt = this.now;
    p.killerPid = 0;
    p.phrase = null;
    this.deaths.push({ pid: p.id, killerPid: 0 });
  }

  // ---------- «Сопілка пастуха» ----------
  /** Клітини, що менші за клітину власника сопілки й у радіусі, тягнуться до нього (пошук через просторову сітку). */
  private stepPipe(dt: number) {
    const P = C.pipe;
    for (const owner of this.players.values()) {
      if (!owner.alive || owner.paused || !this.hasEffect(owner, 'pipe')) continue;
      for (const oc of owner.cells) {
        const reach = P.radiusCells * radiusOf(oc.mass);
        this.cellGrid.query(oc.x, oc.y, reach, (t) => {
          if (t.pid === owner.id || t.mass >= oc.mass) return;
          const tp = this.players.get(t.pid);
          if (!tp || !tp.alive || tp.paused || tp.boss || tp.monster || this.spawnShielded(tp)) return;
          const dx = oc.x - t.x;
          const dy = oc.y - t.y;
          const d = Math.hypot(dx, dy);
          if (d > reach || d < 1) return;
          const step = Math.min(d, P.pullFraction * speedOf(t.mass) * dt);
          const nx = t.x + (dx / d) * step;
          const ny = t.y + (dy / d) * step;
          // біля лави не тягнемо: берег лишається безпечним
          if (this.lava && this.lavaBlockedAt(nx, ny, C.lava.clearMargin)) return;
          // «Сопілка» не затягує в просвіт між хмарами
          if (!this.overGround(nx, ny, 10)) return;
          t.x = nx;
          t.y = ny;
        });
      }
    }
  }

  // ---------- «Зорепад» ----------
  /** Зірки для нового клієнта (welcome): скільки мс лишилось до приземлення (0 - уже лежить). */
  starsSnapshot() {
    return this.stars.map((s) => ({
      id: s.id,
      x: Math.round(s.x),
      y: Math.round(s.y),
      fall: Math.max(0, Math.round(s.landAt - this.now)),
      ...(s.kind ? { k: s.kind } : {}),
    }));
  }

  /** Падіння/підбір зірок і льодяників; працює завжди (льодяники падають з бонуса на будь-якій карті). */
  private stepStars() {
    const Z = C.zorepad;
    // підбір приземлених зірок і зникання старих
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      if (this.now >= s.expiresAt) {
        this.stars.splice(i, 1);
        this.starEvents.push([2, s.id, 0]);
        continue;
      }
      if (this.now < s.landAt) continue;
      let taker: Player | null = null;
      let takerCell: Cell | null = null;
      this.cellGrid.query(s.x, s.y, 260, (c) => {
        if (taker) return;
        const pl = this.players.get(c.pid);
        if (!pl || !pl.alive || pl.paused || this.isGhost(pl)) return;
        if (Math.hypot(c.x - s.x, c.y - s.y) < radiusOf(c.mass) + (s.kind === 1 ? C.lollipop.pickupReach : Z.pickupReach)) {
          taker = pl;
          takerCell = c;
        }
      });
      if (!taker || !takerCell) continue;
      this.stars.splice(i, 1);
      (takerCell as Cell).mass += s.mass ?? Z.starMass;
      this.starEvents.push([2, s.id, (taker as Player).id]);
    }
  }

  private stepZorepad() {
    this.stepStars();
    if (this.arena || this.candy) return; // на «Арені» й у «Цукерковій країні» (там цукерковий дощ) «Зорепаду» нема
    const Z = C.zorepad;
    if (!this.zActive) {
      const starter = this.now >= this.zNextStartAt ? this.zorepadStarter() : null;
      if (starter) {
        starter.zorepadCount++;
        this.zActive = true;
        this.zUntil = this.now + Z.durationMs;
        this.zNextSpawnAt = this.now;
        this.zNextStartAt =
          this.now +
          Z.cooldownMinMs +
          this.rng() * (Z.cooldownMaxMs - Z.cooldownMinMs);
        this.starEvents.push([0, Z.durationMs]);
      }
      return;
    }
    if (this.now >= this.zUntil) {
      this.zActive = false;
      return;
    }
    while (this.now >= this.zNextSpawnAt) {
      this.zNextSpawnAt += Z.spawnEveryMs;
      this.spawnStar();
    }
  }

  /**
   * Хто запускає подію: найбільша жива людина (не на паузі) з масою від triggerMass, яка ще не вичерпала
   * maxPerPlayerLife запусків у цьому житті; на арені має бути хоча б minAlive живих гравців.
   */
  private zorepadStarter(): Player | null {
    const Z = C.zorepad;
    // під час дощу «Зорепад» чекає його кінця (дощ і зорепад не йдуть разом)
    if (this.rainActive() || this.wind) return null;
    let alive = 0;
    let starter: Player | null = null;
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      alive++;
      if (p.bot || p.paused || p.total < Z.triggerMass) continue;
      if (p.zorepadCount >= Z.maxPerPlayerLife) continue;
      if (!starter || p.total > starter.total) starter = p;
    }
    return alive >= Z.minAlive ? starter : null;
  }

  // ---------- «Цукерковий дощ» ----------
  /** Час запуску: раз на intervalMs, якщо на арені є жива людина. Цукерки лягають по черзі, кожна з попередженням warnMs. */
  private stepCandyRain() {
    if (!this.candy) return;
    const R = C.candy.rain;
    // удар: розкидаємо клітини навколо цукерки
    for (let i = this.rainCandies.length - 1; i >= 0; i--) {
      const k = this.rainCandies[i];
      if (this.now < k.landAt) continue;
      this.rainCandies.splice(i, 1);
      this.candyImpact(k.x, k.y);
    }
    if (this.now < this.candyRainNextAt) return;
    let humans = false;
    for (const p of this.players.values()) if (p.alive && !p.bot && !p.paused) humans = true;
    if (!humans) return; // нікому дивитись: чекаємо
    this.candyRainNextAt = this.now + R.intervalMs;
    const n = R.countMin + Math.floor(this.rng() * (R.countMax - R.countMin + 1));
    const targets: Player[] = [];
    for (const p of this.players.values()) if (p.alive && !p.paused && !p.boss && !p.monster && !p.wolf && !p.tiger) targets.push(p);
    const lo = R.edgeMargin;
    const hi = C.worldSize - R.edgeMargin;
    for (let i = 0; i < n; i++) {
      let x = this.rand(lo, hi);
      let y = this.rand(lo, hi);
      if (targets.length && this.rng() < R.nearPlayerShare) {
        const c = this.centroid(targets[Math.floor(this.rng() * targets.length)]);
        const a = this.rng() * TWO_PI;
        const d = this.rng() * R.nearPlayerRadius;
        x = Math.min(hi, Math.max(lo, c.x + Math.cos(a) * d));
        y = Math.min(hi, Math.max(lo, c.y + Math.sin(a) * d));
      }
      const fall = Math.round(R.warnMs + (n > 1 ? (i / (n - 1)) * R.spreadMs : 0));
      const id = this.nextCandyId++;
      this.rainCandies.push({ id, x, y, landAt: this.now + fall });
      this.candyRainEvents.push([id, Math.round(x), Math.round(y), fall]);
    }
  }

  /** Удар цукерки: усіх у blastRadius відкидає від центра, чим ближче - тим сильніше. Нічого не вбиває; під щитом новачка й на паузі не чіпає. */
  private candyImpact(x: number, y: number) {
    const R = C.candy.rain;
    this.cellGrid.query(x, y, R.blastRadius + 200, (c) => {
      const p = this.players.get(c.pid);
      if (!p || !p.alive || p.paused || this.spawnShielded(p)) return;
      let dx = c.x - x;
      let dy = c.y - y;
      let d = Math.hypot(dx, dy);
      if (d > R.blastRadius) return;
      if (d < 1) {
        const a = this.rng() * TWO_PI;
        dx = Math.cos(a);
        dy = Math.sin(a);
        d = 1;
      }
      const k = 1 - d / R.blastRadius;
      const power = R.impulse * (0.25 + 0.75 * k);
      c.vx += (dx / d) * power;
      c.vy += (dy / d) * power;
    });
  }

  /** «Льодяник»: count льодяників падають навколо точки по черзі, кожен несе mass маси. */
  private dropLollipops(cx: number, cy: number) {
    const L = C.lollipop;
    for (let i = 0; i < L.count; i++) {
      const id = this.nextId(this.nextStarId, (n) => this.stars.some((s) => s.id === n));
      this.nextStarId = id + 1;
      const ang = this.rng() * Math.PI * 2;
      const r = L.minRadius + this.rng() * (L.radius - L.minRadius);
      const x = Math.min(C.worldSize - 40, Math.max(40, cx + Math.cos(ang) * r));
      const y = Math.min(C.worldSize - 40, Math.max(40, cy + Math.sin(ang) * r));
      const fall = L.fallMs + i * L.staggerMs;
      const landAt = this.now + fall;
      this.stars.push({ id, x, y, landAt, expiresAt: landAt + L.lifetimeMs, kind: 1, mass: L.mass });
      this.starEvents.push([1, id, Math.round(x), Math.round(y), fall, 1]);
    }
  }

  private spawnStar() {
    const Z = C.zorepad;
    if (this.stars.filter((s) => !s.kind).length >= Z.maxStars) return;
    const pos = this.pickStarPos();
    if (!pos) return;
    const id = this.nextId(this.nextStarId, (i) =>
      this.stars.some((s) => s.id === i),
    );
    this.nextStarId = id + 1;
    const landAt = this.now + Z.fallMs;
    this.stars.push({
      id,
      x: pos.x,
      y: pos.y,
      landAt,
      expiresAt: landAt + Z.lifetimeMs,
    });
    this.starEvents.push([
      1,
      id,
      Math.round(pos.x),
      Math.round(pos.y),
      Z.fallMs,
    ]);
  }

  /** Точка для зірки: подалі від лідера (поруч - нічого, далі - рідко), здебільшого біля менших за нього. */
  private pickStarPos(): { x: number; y: number } | null {
    const Z = C.zorepad;
    const leader = this.players.get(this.leaderPid);
    const lc = leader && leader.alive ? this.centroid(leader) : null;
    const smaller: Player[] = [];
    if (leader && lc) {
      for (const p of this.players.values())
        if (p.alive && p !== leader && p.total < leader.total) smaller.push(p);
    }
    const lo = Z.edgeMargin;
    const hi = C.worldSize - Z.edgeMargin;
    for (let attempt = 0; attempt < 12; attempt++) {
      let x: number;
      let y: number;
      if (smaller.length && this.rng() < Z.nearSmallerShare) {
        const c = this.centroid(
          smaller[Math.floor(this.rng() * smaller.length)],
        );
        const a = this.rng() * TWO_PI;
        const d = this.rng() * Z.nearSmallerRadius;
        x = c.x + Math.cos(a) * d;
        y = c.y + Math.sin(a) * d;
      } else {
        x = this.rand(lo, hi);
        y = this.rand(lo, hi);
      }
      if (this.treasure) {
        // «Острів скарбів»: зорі падають по черзі на обох берегах
        const pt = this.treasureBankPoint(C.treasure.shoreMargin + 40);
        if (!pt) continue;
        [x, y] = pt;
      }
      x = Math.min(hi, Math.max(lo, x));
      y = Math.min(hi, Math.max(lo, y));
      if (this.lavaOnlyAt(x, y, C.lava.clearMargin + 60)) continue;
      if (lc) {
        const dl = Math.hypot(x - lc.x, y - lc.y);
        if (dl < Z.leaderClearRadius) continue;
        if (dl < Z.leaderSparseRadius) {
          const k =
            (dl - Z.leaderClearRadius) /
            (Z.leaderSparseRadius - Z.leaderClearRadius);
          if (this.rng() > k) continue;
        }
      }
      return { x, y };
    }
    return null;
  }

  leaderboard(limit = 10) {
    return [...this.players.values()]
      .filter((p) => p.alive && !p.monster && !p.wolf && !p.tiger)
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  aliveCount() {
    let n = 0;
    for (const p of this.players.values()) if (p.alive) n++;
    return n;
  }
}
