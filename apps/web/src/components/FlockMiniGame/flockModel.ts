import type { MazeView } from "./flockMaze";
import { moveInMaze, pushOut } from "./flockMazeGrid";
import { radiusOfMass, raceSpeed, stepDash } from "./flockRaceShared";
import {
  RACE_CAMERA_RADIUS,
  RACE_RACING,
  ST_RACING,
  buildRoundView,
  createRaceState,
  rosterOf,
  type RaceClientState,
  type RaceEventMsg,
  type RaceFrameMsg,
  type RaceRoundMsg,
  type RaceRosterMsg,
  type RaceWelcomeMsg,
} from "./flockRaceNet";
import { iceStep, type IceCfg } from "./flockIce";
import { valleyGlide, valleyPushOut, type ValleyCfg } from "./flockValley";
import { twBridgeAdjust, type TreasureCfg } from "./flockTreasure";
import { SnowField, snowFactorOf, type SnowBall, type SnowFx, type SnowShot, type SnowWelcome } from "./flockSnow";
import { candyFactorOf, riverDriftAt, riverExitDepthAt, type CandyCfg } from "./flockCandy";
import {
  decodeBoard,
  decodeState,
  BONUS_CODE,
  FX_FROZEN,
  FX_PIPE,
  type DecodedBoard,
  type DecodedState,
} from "./flockProtocol";
import { FRIEND_PING_MS, PHRASE_MAX_MS } from "./flockPhrases";
import type { LavaBurn, LavaGeom } from "./flockLava";
import { clampToColiseum, parseColiseum, type ColiseumGeo, type ColiseumHud } from "./flockColiseum";
import { createSky, onCloud as skyOnCloud, skyTime, type SkyState, type SkyWelcome } from "./flockSky";
import type { SkyFall } from "./flockSkyRender";
import { deathDone as animDone, skipDeath as animSkip, deathSkippable, startDeath, stepDeath, type DeathAnim, type DeathInfoIn } from "./flockDeathAnim";
import { inWater, terraceOnLand, type CastleCfg, type CastleMsg, type Team } from "./flockCastles";

export interface FlockCfg {
  pid: number;
  arenaId: number;
  world: number;
  chunk: number;
  tickHz: number;
  radiusK: number;
  /** spawnBoost - частка розгону на старті (0.4 = +40%), що спадає до 0 за durations.boost. */
  speed: {
    base: number;
    exp: number;
    min: number;
    boost: number;
    spawnBoost?: number;
    /** «Прискорення» (дзеркало серверного FLOCK_CONFIG.sprint); без поля - старий сервер, кнопки нема. */
    sprint?: { speedBonus: number; burnPerSec: number; minTotalMass: number; floorMass: number; maxSpeedMultiplier: number };
  };
  durations: Record<string, number>;
  magnetRadius: number;
  /** Скільки сервер тримає овечку в паузі після розриву. */
  pauseMs: number;
  resumeToken: string;
  resumed: boolean;
  resumeFailed: boolean;
  /** Радіус огляду від маси: base + perSqrtMass*sqrt(маса), не більше max (дзеркало серверної формули). */
  view: { base: number; perSqrtMass: number; max: number };
  /** Відсування камери при бонусі «Орлиний зір» (1 - немає; без поля - старий сервер). */
  eagleZoom?: number;
  /** Карта «Небо»: параметри хмар, годинник світу, час до падіння (welcome.sky); без поля - не «Небо». */
  sky?: SkyWelcome;
  /** «Арена»: коло, ворота, колони й камені (welcome.coliseum); без поля - інша карта. */
  coliseum?: unknown;
  /** Річка лави карти «Вулкан» (серверна геометрія); без поля - лави нема. */
  lava?: LavaGeom;
  /** Кущі арени: сервер шле їх один раз у welcome (для клієнтів v2); без поля - старий сервер, кущі беремо з пакетів стану. */
  thorns?: { id: number; x: number; y: number; mass: number }[];
  /** Піврозмір спрайта їжі (світові одиниці). Без поля - 8.5 (старий сервер). */
  foodRadius?: number;
  /** Вид карти арени (палітра, flockMaps.ts). Без поля - 0 (старий сервер). */
  map?: number;
  /** Вид кустов карты (bush | autumn | fir); без поля (старый сервер) - по номеру карты. */
  thornStyle?: "bush" | "autumn" | "fir" | "charred" | "night" | "jelly" | "palm" | "cottage";
  /** «Снежная деревня»: сетка снега, снежки на земле, карман и дальность броска (welcome.snow); без поля - другая карта. Формула - flockSnow.ts (дзеркало сервера). */
  snow?: SnowWelcome;
  /** «Рождественская история»: озеро со скольжением и препятствия (welcome.valley). Формулы - flockValley.ts (зеркало сервера). */
  valley?: ValleyCfg;
  /** «Цукеркова країна»: зони карамелі (p - калюжі, s - липка карамель) і частка уповільнення; без поля - інша карта. Формула - candyFactorOf (дзеркало сервера). */
  candy?: CandyCfg;
  /** «Зимовий мороз»: каток і параметри тріщин (welcome.ice); без поля - інша карта. Формула - flockIce.ts (дзеркало сервера). */
  ice?: IceCfg;
  /** «Острів скарбів»: острів, річка, мости й правила (welcome.treasure); без поля - інша карта. Формули - flockTreasure.ts (дзеркало сервера). */
  treasure?: TreasureCfg;
  /** Зірки «Зорепаду», що вже падають або лежать на момент входу (fall - мс до приземлення). */
  stars?: { id: number; x: number; y: number; fall: number; k?: number }[];
  /** Режим арени (без поля - звичайна) і коло «Звужуване коло» на момент входу. */
  mode?: "normal" | "circle" | "castles" | "snow" | "maze";
  /** «Лабіринт»: усе про раунд і формули (docs/flock-maze.md); без поля - інший режим. */
  race?: RaceWelcomeMsg;
  circle?: CircleMsgIn;
  /** Режим «Замки»: геометрія карти, команда гравця, швидкість і масa (welcome). */
  castle?: CastleCfg;
  /** Карта «Ніч»: параметри світла; без поля - звичайне освітлення. */
  night?: NightCfg;
  /** На скільки калюжа уповільнює клітини (частка); без поля - 0.2. */
  rainSlow?: number;
  /** «Дощ», що йде на момент входу: l - лишилось дощу (мс), y - підсихання після нього, d - повне підсихання, p - калюжі [id, x, y, r]. */
  rain?: { l: number; y?: number; d: number; p: [number, number, number, number][] };
  /** «Вітер» на момент входу: a - напрям (рад), w - мс до початку, l - скільки лишилось сносу. */
  wind?: { a: number; w: number; l: number };
  /** Формула сносу (дзеркало сервера): швидкість = windSpeed0 / (1 + маса / windMassHalf). Без полів - вітру нема. */
  /** «Сопілка пастуха»: радіус дії в радіусах клітини власника (без поля - візуал не малюється). */
  pipeRadius?: number;
  windSpeed0?: number;
  windMassHalf?: number;
  /** Серія днів на 1-му місці: p - pid держателя на цій арені (0 - його тут нема), d - днів поспіль. Без поля - серії нема. */
  streak?: { p: number; d: number };
}

/** Карта «Ніч» (welcome.night): параметри світла гравця (дзеркало серверного FLOCK_CONFIG.night; сервер авторитетний). */
export interface NightCfg {
  minR: number;
  perSqrtMass: number;
  maxR: number;
  lanternMul: number;
  jarMul: number;
  /** Наскільки заряд світла від їжі розширює радіус при повному заряді (0.35 = +35%). */
  foodBonus: number;
  chargeCap: number;
  /** Стеля радіуса світла з усіма бонусами. */
  maxTotal: number;
  bossHalo: number;
  margin: number;
}

/** Повідомлення сервера про коло режиму «Звужуване коло» (welcome.circle або подія `cz`). */
export interface CircleMsgIn {
  x: number;
  y: number;
  r0: number;
  r1: number;
  hold: number;
  shrink: number;
  stage: number;
  stages: number;
}

/** Коло в локальному годиннику моделі: t0 - момент отримання, hold/shrink - що лишалось на цю мить. */
export interface RCircle extends CircleMsgIn {
  t0: number;
}

/** Калюжа «Дощу» (світові координати). */
export interface RPuddle {
  id: number;
  x: number;
  y: number;
  r: number;
}

/** «Дощ»: часові мітки в локальному годиннику моделі (мс). Калюжі діють до dryEndsAt, слабшаючи після rainEndsAt. */
export interface RRain {
  rainEndsAt: number;
  dryEndsAt: number;
  dryMs: number;
  puddles: RPuddle[];
}

/** Зірка «Зорепаду»: падає fall мс від t0 (локальний час, мс), потім лежить, поки її не з'їдять. */
export interface RStar {
  id: number;
  x: number;
  y: number;
  t0: number;
  fall: number;
  /** 1 - льодяник з бонуса «Льодяник»; інакше зірка «Зорепаду». */
  k?: number;
}

/** Цукерка «Цукеркового дощу»: падає fall мс від t0 (локальний час), далі коротко лишається на місці удару. */
export interface RCandy {
  id: number;
  x: number;
  y: number;
  t0: number;
  fall: number;
}

export interface RCell {
  id: number;
  pid: number;
  /** Позиція для малювання: чужі - інтерполяція між знімками сервера, свої - передбачення. */
  x: number;
  y: number;
  /** Останній знімок сервера (для зʼїдання/камери). */
  tx: number;
  ty: number;
  mass: number;
  tmass: number;
  fx: number;
  /** Фаза погойдування. */
  phase: number;
  /** Швидкість (од/с), оцінена за знімками (для нахилу/погойдування). */
  speed: number;
  /** Історія знімків сервера (до HIST штук, від старих до нових) + найновіший і швидкість (од/мс) між двома останніми. */
  ht: Float64Array;
  hx: Float64Array;
  hy: Float64Array;
  hn: number;
  t1: number;
  x1: number;
  y1: number;
  vx: number;
  vy: number;
  /** «Рождественская история»: скорость скольжения своей клетки. */
  gx?: number;
  gy?: number;
}
export interface RFood {
  id: number;
  x: number;
  y: number;
  kind: number;
}
/** Хвиля «Ножиць» для анімації: t0 - локальний час появи (performance.now). */
export interface RScissorsWave {
  x: number;
  y: number;
  r: number;
  t0: number;
}
export interface RBlob {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  ht: Float64Array;
  hx: Float64Array;
  hy: Float64Array;
  hn: number;
  t1: number;
  x1: number;
  y1: number;
  vx: number;
  vy: number;
}
export interface RDying {
  x: number;
  y: number;
  tx: number;
  ty: number;
  mass: number;
  pid: number;
  fx: number;
  life: number;
}
export interface PlayerMeta {
  skin: number;
  /** Надітий артефакт (0 - нічого; старий сервер не шле - 0). */
  artifact?: number;
  bot: boolean;
  name: string;
}
export interface ActiveEffect {
  kind: string;
  remainingMs: number;
  totalMs: number;
}

/** Звуковые события модели (без аллокаций: числа и строки). arg - доп. параметр (вид еды, вид бонуса, задержка мс). */
export type ModelSoundKind = "food" | "eatCell" | "eaten" | "bonus" | "bonusEnd" | "split" | "throw" | "spawnBoost" | "freeze" | "pipe" | "starFall" | "starPick" | "scissors" | "burn" | "phrase" | "fall";
export type ModelSoundSink = (kind: ModelSoundKind, x: number, y: number, self: boolean, arg?: number | string) => void;

const PHASE_STEP = 1.37;

/** Скільки анімацій розколу вовка малюється одночасно. */
export const MAX_SPLIT_FX = 8;

export class FlockModel {
  cfg: FlockCfg;
  /** Бонусы своего скина (из config /flock/me): клиент предсказывает по ним скорость и разгон на старте. */
  selfPerks: { speed?: number; spawnBoostBonus?: number; spawnBoostMs?: number } = {};
  /** Приёмник звуковых событий (flockSoundDirector); null - звук выключен/не подключён. */
  sound: ModelSoundSink | null = null;
  private ownCount = 0;
  private gotState = false;
  readonly cells = new Map<number, RCell>();
  readonly foods = new Map<number, RFood>();
  readonly blobs = new Map<number, RBlob>();
  readonly dying: RDying[] = [];
  readonly players = new Map<number, PlayerMeta>();
  thorns: { id: number; x: number; y: number; mass: number }[] = [];
  /** Зірки «Зорепаду»: з'являються/зникають за подіями сервера, позицій щотіку нема. */
  readonly stars = new Map<number, RStar>();
  readonly candies = new Map<number, RCandy>();
  /** Тріщини льоду під своїми клітинами (по id клітини) і найбільше з них 0..1: від нього малюється мережа тріщин. */
  private readonly iceLevels = new Map<number, number>();
  iceLevel = 0;
  /** Коло режиму «Звужуване коло» (null - режиму нема або раунд закінчився й чекаємо новий). */
  circle: RCircle | null = null;
  /** Режим «Замки»: останній стан `cm` (null - ще не було) і локальний час його отримання. */
  castle: (CastleMsg & { t0: number; hpMax: number }) | null = null;
  /** «Ніч»: поточний (згладжений) радіус світла і центр - власна клітина; пульс при поїданні. */
  lightR = 0;
  lightX = 0;
  lightY = 0;
  lightPulseAt = -Infinity;
  private prevCharge = 0;
  /** pid -> команда (з `cm.tm`). */
  readonly teams = new Map<number, Team>();
  /** Поточний «Дощ» (null - нема). */
  rain: RRain | null = null;
  /** Коли (локальний час, мс) своя клітина востаннє була під «Сопілкою»: HUD коротко показує «Тебе кличе сопілка!». */
  pipeCalledAt = -Infinity;
  /** «Вітер»: напрям і локальні мітки початку/кінця сносу (мс); null - нема. */
  wind: { angle: number; startAt: number; endsAt: number } | null = null;
  /** «Прискорення» своєї клітини діє цього кадру (для сліду й індикатора). */
  sprintActive = false;
  bonuses: { id: number; kind: string; x: number; y: number }[] = [];
  /** Активні хвилі «Ножиць» (анімація ~SCISSORS_WAVE_MS, потім прибираються при малюванні). */
  readonly scissorsWaves: RScissorsWave[] = [];
  /** Клітини, що згоріли в лаві (анімація «згоріла»). */
  readonly lavaBurns: LavaBurn[] = [];
  /** «Небо»: стан хмар (null - інша карта), клітини, що впали (анімація) і скільки мс своя клітина вже над порожнечею. */
  /** «Арена»: геометрія з welcome (null - інша карта), останній HUD хвиль `cw` і результат поразки тигра `tw` не тут, а в клієнті. */
  coliseum: ColiseumGeo | null = null;
  coliseumHud: ColiseumHud | null = null;
  /** Коли (performance.now) прийшов останній `cw`: від нього рахуємо таймер паузи між хвилями. */
  coliseumHudAt = 0;
  /** «Арена»: стріли на землі (expiresAt - performance.now), стріли в польоті, ефекти влучань і свій запас (carry/carryMax). */
  readonly arrowItems = new Map<number, { id: number; x: number; y: number; expiresAt: number }>();
  readonly shots = new Map<number, { id: number; pid: number; x0: number; y0: number; vx: number; vy: number; at: number; life: number }>();
  readonly hitFx: { x: number; y: number; at: number }[] = [];
  /** Анімації розколу вовка (не більше MAX_SPLIT_FX одночасно). */
  readonly splitFx: { x: number; y: number; r: number; at: number }[] = [];
  carry = 0;
  carryMax = 6;
  /** «Снежная деревня»: уровни снега (null - другая карта), снежки на земле и в полёте, эффекты попаданий, карман. */
  snow: SnowField | null = null;
  readonly snowBalls = new Map<number, SnowBall>();
  readonly snowShots = new Map<number, SnowShot>();
  readonly snowFx: SnowFx[] = [];
  snowCarry = 0;
  snowCarryMax = 3;
  sky: SkyState | null = null;
  /** «Лабіринт»: сітка й стан раунду (null - інший режим). Наповнюється склейкою з welcome (див. flockMaze.createMazeView). */
  maze: MazeView | null = null;
  /** «Лабіринт» (гоночна основа): стан раунду, передбачення ривка, HUD; null - інший режим. */
  race: RaceClientState | null = null;
  readonly falls: SkyFall[] = [];
  selfVoidMs = 0;
  /** Остання клітина власного гравця (для анімації смерті) і сама анімація (null - гравець живий). */
  lastOwn: { x: number; y: number; r: number; skin: number } | null = null;
  death: DeathAnim | null = null;
  effects: ActiveEffect[] = [];
  /** pid -> активна швидка фраза: id і локальний час (годинник кадру) її кінця. Прибирається, коли гравець зник із зони. */
  /** pid овечек на арене, которые являются друзьями игрока (шлёт сервер, событие `fr`; Set заменяется целиком). */
  friends: ReadonlySet<number> = new Set();
  /** pid друга -> «Я тут»: имя и локальный конец показа стрелки. Только для друзей. */
  readonly friendPings = new Map<number, { name: string; end: number }>();
  readonly phrases = new Map<number, { id: number; end: number; /** Свій текст (id = 0). */ text?: string }>();
  /** pid -> локальний час (Date.now), коли пауза гравця спливе. */
  readonly pausedUntil = new Map<number, number>();
  board: DecodedBoard = { top: [], alive: 0, map: [] };
  /** Серія днів на 1-му місці в Топ-10: шлеться один раз у welcome й подією `sk` при зміні (не в пакеті таблиці). */
  streak: { pid: number; days: number } | null = null;
  total = 0;
  alive = false;
  tick = 0;
  /** Камера (згладжена). */
  camX = 0;
  camY = 0;
  camR = 700;
  /** Співвідношення сторін екрана (ширина/висота); сервер шле область такої ж форми. */
  aspect = 1;
  private haveCam = false;
  /** Локальний годинник моделі (мс). У браузері його задає кадр (performance.now), у тестах - сума dt. */
  localNow = 0;
  /**
   * Звʼязок годинників: локальний час - час сервера. Береться з "найраніших" пакетів (асиметрична EMA), тож
   * джитер мережі не псує часову шкалу; затримку інтерполяції беремо з запасом на розкид.
   */
  private clockBase: number | null = null;
  private lastSrvT = -1;
  private spacing = 100;
  /** Затримка відмальовки чужих (мс): ~1.25 інтервалу між знімками + запас; клємпи [110, 260]. */
  interpDelay = 130;
  /** Час сервера, який зараз малюємо для чужих; наздоганяє ціль плавно (до +35% швидкості), а не стрибком. */
  private renderT: number | null = null;

  constructor(cfg: FlockCfg) {
    this.cfg = cfg;
    this.thorns = cfg.thorns ?? [];
    this.applyStreak(cfg.streak);
  }

  chunkOf(x: number, y: number) {
    const n = Math.ceil(this.cfg.world / this.cfg.chunk);
    const cx = Math.min(n - 1, Math.max(0, Math.floor(x / this.cfg.chunk)));
    const cy = Math.min(n - 1, Math.max(0, Math.floor(y / this.cfg.chunk)));
    return cy * n + cx;
  }

  radiusOf(mass: number) {
    return this.cfg.radiusK * Math.sqrt(mass);
  }

  speedOf(mass: number, boosted: boolean, startFactor = 1, sprint = false) {
    const s = this.cfg.speed;
    let v = Math.max(s.min, s.base * Math.pow(mass, s.exp)) * startFactor * (1 + (this.selfPerks.speed ?? 0));
    if (boosted) v *= s.boost;
    if (this.sky && this.hasEffect("wings")) v *= this.sky.wingsSpeed;
    if (sprint && s.sprint) {
      // та сама формула, що на сервері (sprintedMultiplier): +бонус до решти множників, але не вище стелі
      const m = startFactor * (boosted ? s.boost : 1);
      v *= Math.min(m * (1 + s.sprint.speedBonus), Math.max(m, s.sprint.maxSpeedMultiplier)) / m;
    }
    return v;
  }

  /** Чи можна зараз користуватись «Прискоренням» (достатньо маси): для активності кнопки й передбачення. */
  sprintReady(): boolean {
    const sp = this.cfg.speed.sprint;
    return Boolean(sp) && this.alive && this.total >= sp!.minTotalMass && this.total > sp!.floorMass;
  }

  /** Возврат из фона: часы и точка интерполяции пересчитываются по свежим пакетам, пропущенное не догоняем. */
  resync() {
    this.clockBase = null;
    this.renderT = null;
  }

  /** Коло з welcome / події `cz`: далі радіус рахується за локальним часом (circleRadius). */
  applyCircle(msg: CircleMsgIn | null | undefined, recvMs: number = this.localNow) {
    if (!msg || !Number.isFinite(msg.x) || !Number.isFinite(msg.r0)) return;
    this.circle = { ...msg, t0: recvMs };
  }

  /** Стан режиму «Замки» (подія `cm`). Повертає події тіку для звуків і написів. */
  applyCastle(msg: CastleMsg | null | undefined, recvMs: number = this.localNow): CastleMsg["ev"] {
    if (!msg || !Array.isArray(msg.sc) || !Array.isArray(msg.hp)) return undefined;
    const hpMax = Math.max(this.castle?.hpMax ?? 0, msg.hp[0], msg.hp[1], 1);
    this.castle = { ...msg, cr: msg.cr ?? [], ls: msg.ls ?? [], al: msg.al ?? [], tm: msg.tm ?? [], t0: recvMs, hpMax };
    for (const [pid, t] of this.castle.tm) if (t === 1 || t === 2) this.teams.set(pid, t);
    return msg.ev;
  }

  /** «Снежки»: множитель скорости от бонуса «Скорость» (тот же, что на сервере; 1 - бонуса нет). */
  private fightSpeedMul(): number {
    const f = this.cfg.castle?.fight;
    const cs = this.castle;
    if (!f || !cs) return 1;
    return (cs.bf?.[1] ?? 0) - (this.localNow - cs.t0) > 0 ? (f.speedMul ?? 1.35) : 1;
  }

  /** Моя команда в режимі «Замки» (0 - режиму нема). */
  myTeam(): Team | 0 {
    return this.cfg.castle?.team ?? 0;
  }

  /** Скільки мс лишилось до зміни фази за `cm.left` (локальний годинник). */
  castleLeftMs(now: number = this.localNow): number {
    const c = this.castle;
    return c ? Math.max(0, c.left - (now - c.t0)) : 0;
  }

  /** Своє відродження в замку (мс); поки >0 клітина стоїть. */
  castleRespawnMs(now: number = this.localNow): number {
    const c = this.castle;
    return c ? Math.max(0, c.rs - (now - c.t0)) : 0;
  }

  /** Несу камінь: свій pid є серед несучих у `cm.cr`. */
  carryingStone(): boolean {
    return this.castle?.cr.some((r) => r[0] === this.cfg.pid) ?? false;
  }

  /** Радіус кола зараз: до кінця hold стоїть, далі лінійно до r1 за shrink. */
  circleRadius(now: number = this.localNow): number {
    const c = this.circle;
    if (!c) return 0;
    const t = now - c.t0;
    if (t <= c.hold || c.shrink <= 0) return t <= c.hold ? c.r0 : c.r1;
    return c.r0 + (c.r1 - c.r0) * Math.min(1, (t - c.hold) / c.shrink);
  }

  /** Що показати в шапці: розминка, очікування, звуження або фінал; left - секунди до наступної зміни. */
  circleStatus(now: number = this.localNow): { phase: "warmup" | "hold" | "shrink" | "final"; leftMs: number; stage: number; stages: number } | null {
    const c = this.circle;
    if (!c) return null;
    const t = now - c.t0;
    if (t < c.hold) return { phase: c.stage === 0 ? "warmup" : "hold", leftMs: c.hold - t, stage: c.stage, stages: c.stages };
    if (t < c.hold + c.shrink) return { phase: "shrink", leftMs: c.hold + c.shrink - t, stage: c.stage, stages: c.stages };
    return { phase: "final", leftMs: 0, stage: c.stage, stages: c.stages };
  }

  /** Події «Дощу»: msg з welcome (rain) або події "rn": { l, d, y?, p }. */
  applyRain(msg: { l?: number; y?: number; d?: number; p?: unknown } | null | undefined, recvMs: number = this.localNow) {
    if (!msg || !Array.isArray(msg.p)) return;
    const l = Math.max(0, Number(msg.l) || 0);
    const dryMs = Math.max(1, Number(msg.d) || 1);
    const y = msg.y === undefined ? dryMs : Math.max(0, Number(msg.y) || 0);
    this.rain = {
      rainEndsAt: recvMs + l,
      dryEndsAt: recvMs + l + y,
      dryMs,
      puddles: (msg.p as unknown[]).flatMap((q) =>
        Array.isArray(q) && q.length >= 4 ? [{ id: Number(q[0]), x: Number(q[1]), y: Number(q[2]), r: Number(q[3]) }] : [],
      ),
    };
  }

  /** Події «Вітру»: msg з welcome (wind) або події "wd": { a, w, l }. */
  applyWind(msg: { a?: number; w?: number; l?: number } | null | undefined, recvMs: number = this.localNow) {
    if (!msg || !Number.isFinite(msg.a)) return;
    const w = Math.max(0, Number(msg.w) || 0);
    const l = Math.max(0, Number(msg.l) || 0);
    this.wind = { angle: Number(msg.a), startAt: recvMs + w, endsAt: recvMs + w + l };
  }

  /** Стан вітру для HUD: попередження (warn), снос іде (active) або нічого (null); leftMs - до зміни фази. */
  windStatus(now: number = this.localNow): { phase: "warn" | "active"; angle: number; leftMs: number } | null {
    const w = this.wind;
    if (!w || now >= w.endsAt) return null;
    return now < w.startAt ? { phase: "warn", angle: w.angle, leftMs: w.startAt - now } : { phase: "active", angle: w.angle, leftMs: w.endsAt - now };
  }

  /** Швидкість сносу клітини маси mass (од./с): та сама формула, що на сервері. */
  windSpeed(mass: number): number {
    const s0 = this.cfg.windSpeed0;
    if (!s0) return 0;
    return s0 / (1 + mass / (this.cfg.windMassHalf ?? 600));
  }

  /** Клітина всередині куща (менша за кущ, центр у його межах): вітер її не зносить. */
  private insideBush(x: number, y: number, mass: number): boolean {
    const r = this.radiusOf(mass);
    for (const t of this.thorns) {
      const tr = this.radiusOf(t.mass);
      if (r <= tr && Math.hypot(x - t.x, y - t.y) < tr) return true;
    }
    return false;
  }

  /** Сила калюж: 1 - дощ іде, до 0 - підсихають, 0 - немає. */
  rainStrength(now: number = this.localNow): number {
    const r = this.rain;
    if (!r) return 0;
    if (now < r.rainEndsAt) return 1;
    return Math.max(0, (r.dryEndsAt - now) / r.dryMs);
  }

  /** Дощ іде просто зараз (не лише калюжі підсихають). */
  isRaining(now: number = this.localNow): boolean {
    return this.rain !== null && now < this.rain.rainEndsAt;
  }

  /** Множник швидкості від калюж (дзеркало серверного puddleFactor): 1 - сухо, у калюжі 0.8 (слабшає, поки підсихають). */
  puddleFactor(x: number, y: number): number {
    const r = this.rain;
    const slow = this.cfg.rainSlow ?? 0.2;
    if (!r) return 1;
    const f = this.rainStrength();
    if (f <= 0) return 1;
    for (const q of r.puddles) {
      const dx = x - q.x;
      const dy = y - q.y;
      if (dx * dx + dy * dy < q.r * q.r) return 1 - slow * f;
    }
    return 1;
  }

  /** Множник розгіну на старті: 1 + бонус × (залишок / тривалість); 1, якщо сервер не надіслав ефект «boost». */
  startBoostFactor(): number {
    const e = this.effects.find((x) => x.kind === "boost");
    const bonus = (this.cfg.speed.spawnBoost ?? 0) + (this.selfPerks.spawnBoostBonus ?? 0);
    if (!e || bonus <= 0) return 1;
    const total = e.totalMs + (this.selfPerks.spawnBoostMs ?? 0);
    return 1 + (bonus * Math.min(e.remainingMs, total)) / Math.max(1, total);
  }

  /** Скільки мс лишилось у гравця на паузі (0, якщо не на паузі). */
  pauseLeftMs(pid: number, now = Date.now()) {
    const until = this.pausedUntil.get(pid);
    return until ? Math.max(0, until - now) : 0;
  }

  hasEffect(kind: string) {
    return this.effects.some((e) => e.kind === kind);
  }

  /** Місце гравця за масою (1 = лідер): таблиця надсилається одна на всіх, відсортована, тож шукаємо свій pid. */
  rank(): number {
    const i = this.board.map.findIndex((p) => p.pid === this.cfg.pid);
    return i < 0 ? 0 : i + 1;
  }

  ownCells(): RCell[] {
    const out: RCell[] = [];
    for (const c of this.cells.values()) if (c.pid === this.cfg.pid) out.push(c);
    return out;
  }

  applyState(pkt: ArrayBuffer | Uint8Array | DecodedState, recvMs: number = this.localNow) {
    const s = pkt instanceof ArrayBuffer || pkt instanceof Uint8Array ? decodeState(pkt) : pkt;
    const srvT = s.tick; // час сервера, мс
    const sample = recvMs - srvT;
    if (this.clockBase === null) this.clockBase = sample;
    else this.clockBase += (sample - this.clockBase) * (sample < this.clockBase ? 0.25 : 0.03);
    if (this.lastSrvT >= 0 && srvT > this.lastSrvT) {
      this.spacing += (srvT - this.lastSrvT - this.spacing) * 0.2;
      this.interpDelay = Math.min(260, Math.max(110, this.spacing * 1.25 + 25));
    }
    this.lastSrvT = srvT;
    this.tick = srvT;
    this.alive = s.alive;
    this.total = s.total;
    const prevEffects = this.effects;
    const first = !this.gotState;
    this.gotState = true;
    this.effects = s.effects.map((e) => {
      const kind = BONUS_CODE[e.kind] ?? "speed";
      return { kind, remainingMs: e.remainingMs, totalMs: this.cfg.durations[kind] ?? e.remainingMs };
    });
    if (this.sound && !first) this.soundEffects(prevEffects, s.alive);

    if (s.forgetChunks.length) {
      const forget = new Set(s.forgetChunks);
      for (const f of this.foods.values()) {
        if (forget.has(this.chunkOf(f.x, f.y))) this.foods.delete(f.id);
      }
    }
    for (const ch of s.chunks) for (const f of ch.foods) this.foods.set(f.id, { id: f.id, x: f.x, y: f.y, kind: f.kind });
    for (const e of s.foodEvents) {
      if (e.op === 0) {
        if (this.sound && !first) {
          const f = this.foods.get(e.id);
          if (f && this.nearOwnCell(f.x, f.y)) this.sound("food", f.x, f.y, true, f.kind);
        }
        this.foods.delete(e.id);
      }
      else this.foods.set(e.id, { id: e.id, x: e.x, y: e.y, kind: e.kind });
    }

    for (const p of s.players) this.players.set(p.pid, { skin: p.skin, artifact: p.artifact ?? 0, bot: p.bot, name: p.name });

    const seen = new Set<number>();
    for (const c of s.cells) {
      seen.add(c.id);
      const cur = this.cells.get(c.id);
      if (cur) {
        pushSnap(cur, srvT, c.x, c.y);
        cur.speed = Math.hypot(cur.vx, cur.vy) * 1000;
        cur.tx = c.x;
        cur.ty = c.y;
        cur.tmass = c.mass;
        if (this.sound && !first) {
          const gained = c.fx & ~cur.fx;
          if (gained & FX_FROZEN) this.sound("freeze", c.x, c.y, c.pid === this.cfg.pid);
          if (gained & FX_PIPE) this.sound("pipe", c.x, c.y, c.pid === this.cfg.pid);
        }
        cur.fx = c.fx;
        cur.pid = c.pid;
      } else {
        this.cells.set(c.id, {
          id: c.id,
          pid: c.pid,
          x: c.x,
          y: c.y,
          tx: c.x,
          ty: c.y,
          mass: c.mass,
          tmass: c.mass,
          fx: c.fx,
          phase: (c.id * PHASE_STEP) % (Math.PI * 2),
          speed: 0,
          ...newHist(srvT, c.x, c.y),
        });
      }
    }
    if (this.sound) {
      let own = 0;
      for (const c of s.cells) if (c.pid === this.cfg.pid) own++;
      if (!first && this.ownCount >= 1 && own > this.ownCount) {
        const me = this.firstOwn();
        this.sound("split", me ? me.x : this.camX, me ? me.y : this.camY, true);
      }
      this.ownCount = own;
    }
    if (this.phrases.size) {
      // гравця вже не видно (вийшов із зони / з'їдений): хмаринку забуваємо, сервер надішле її знову, коли він зʼявиться
      const pids = new Set<number>();
      for (const c of s.cells) pids.add(c.pid);
      for (const pid of this.phrases.keys()) if (!pids.has(pid)) this.phrases.delete(pid);
    }
    for (const c of this.cells.values()) {
      if (seen.has(c.id)) continue;
      this.cells.delete(c.id);
      // з'їдену клітину анімуємо: тане в бік найближчого більшого сусіда
      let best: RCell | null = null;
      let bd = 400 * 400;
      for (const o of this.cells.values()) {
        if (o.pid === c.pid || o.tmass < c.tmass) continue;
        const d = (o.tx - c.tx) ** 2 + (o.ty - c.ty) ** 2;
        if (d < bd) {
          bd = d;
          best = o;
        }
      }
      if (best && this.sound && !first) {
        const me = this.cfg.pid;
        if (best.pid === me && c.pid !== me) this.sound("eatCell", c.x, c.y, true);
        else if (c.pid === me) {
          if (s.cells.some((o) => o.pid === me)) this.sound("eaten", c.x, c.y, true);
        } else this.sound("eatCell", c.x, c.y, false);
      }
      // власну загиблу клітину не «топимо» стандартною анімацією: її малює показ смерті
      if (best && this.dying.length < 40 && !(this.death && c.pid === this.cfg.pid)) {
        this.dying.push({ x: c.x, y: c.y, tx: best.x, ty: best.y, mass: c.mass, pid: c.pid, fx: c.fx, life: 1 });
      }
    }

    const seenBlobs = new Set<number>();
    for (const b of s.blobs) {
      seenBlobs.add(b.id);
      const cur = this.blobs.get(b.id);
      if (cur) {
        pushSnap(cur, srvT, b.x, b.y);
        cur.tx = b.x;
        cur.ty = b.y;
      } else {
        this.blobs.set(b.id, { id: b.id, x: b.x, y: b.y, tx: b.x, ty: b.y, ...newHist(srvT, b.x, b.y) });
        if (this.sound && !first && this.nearOwnCell(b.x, b.y, 2.4)) this.sound("throw", b.x, b.y, true);
      }
    }
    for (const id of this.blobs.keys()) if (!seenBlobs.has(id)) this.blobs.delete(id);

    this.pausedUntil.clear();
    const nowLocal = Date.now();
    for (const p of s.paused) this.pausedUntil.set(p.pid, nowLocal + p.remainingMs);

    // кущі сервер шле один раз у welcome; зі стану беремо лише для старого сервера (без cfg.thorns)
    if (!this.cfg.thorns) this.thorns = s.thorns;
    if (this.sound && !first) {
      for (const b of this.bonuses) {
        if (s.bonuses.some((n) => n.id === b.id)) continue;
        const who = this.cellNear(b.x, b.y, 1.5, 60);
        if (who) this.sound("bonus", b.x, b.y, who.pid === this.cfg.pid, b.kind);
      }
    }
    this.bonuses = s.bonuses.map((b) => ({ id: b.id, kind: BONUS_CODE[b.kind] ?? "golden", x: b.x, y: b.y }));
  }

  /** Эффекты своей овечки: появился «разгон» на старте / закончился бонус. */
  private soundEffects(prev: ActiveEffect[], alive: boolean) {
    if (!alive || !this.sound) return;
    const me = this.firstOwn();
    const x = me ? me.x : this.camX;
    const y = me ? me.y : this.camY;
    for (const e of this.effects) {
      if (e.kind === "boost" && !prev.some((p) => p.kind === "boost")) this.sound("spawnBoost", x, y, true);
    }
    for (const p of prev) {
      if (p.kind !== "boost" && p.kind !== "light" && !this.effects.some((e) => e.kind === p.kind)) this.sound("bonusEnd", x, y, true, p.kind);
    }
  }

  private firstOwn(): RCell | null {
    for (const c of this.cells.values()) if (c.pid === this.cfg.pid) return c;
    return null;
  }

  /** Ближайшая клітина, до якої від точки не далі радіуса*k + запас (для «хто підібрав/з'їв»). */
  private cellNear(x: number, y: number, k: number, slack: number, onlyOwn = false): RCell | null {
    let best: RCell | null = null;
    let bd = Infinity;
    for (const c of this.cells.values()) {
      if (onlyOwn && c.pid !== this.cfg.pid) continue;
      const lim = this.radiusOf(c.tmass) * k + slack;
      const d = Math.min(Math.hypot(c.x - x, c.y - y), Math.hypot(c.tx - x, c.ty - y));
      if (d < lim && d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  /** Своя клітина поруч (їжа/бросок): запас на затримку й магніт. */
  private nearOwnCell(x: number, y: number, k = 1.25): boolean {
    const slack = 60 + (this.hasEffect("magnet") ? this.cfg.magnetRadius : 0);
    return this.cellNear(x, y, k, slack, true) !== null;
  }

  /** Зірки, що вже були на арені, коли ми зайшли (з welcome). */
  applyStarsSnapshot(list: { id: number; x: number; y: number; fall: number; k?: number }[] | undefined, recvMs: number) {
    for (const s of list ?? []) this.stars.set(s.id, { id: s.id, x: s.x, y: s.y, t0: recvMs, fall: Math.max(1, s.fall), k: s.k });
  }

  /** Цукерки, що вже падали, коли ми зайшли (welcome.candy.rain.pending). */
  applyCandyRainSnapshot(recvMs: number) {
    for (const k of this.cfg.candy?.rain?.pending ?? []) this.candies.set(k.id, { id: k.id, x: k.x, y: k.y, t0: recvMs, fall: Math.max(1, k.fall) });
  }

  /** Нові цукерки «Цукеркового дощу»: [[id, x, y, мс до удару], ...]. Повертає, скільки додано. */
  applyCandyRain(events: unknown, recvMs: number = this.localNow): number {
    if (!Array.isArray(events)) return 0;
    let n = 0;
    for (const e of events) {
      if (!Array.isArray(e) || e.length < 4) continue;
      const fall = Math.max(1, Number(e[3]) || 1);
      this.candies.set(Number(e[0]), { id: Number(e[0]), x: Number(e[1]), y: Number(e[2]), t0: recvMs, fall });
      this.sound?.("starFall", Number(e[1]), Number(e[2]), false, Math.max(0, fall - 420));
      n++;
    }
    return n;
  }

  /**
   * Події «Зорепаду»: [0, мс] старт, [1, id, x, y, fallMs] зірка з'явилась, [2, id, pid] з'їдена/зникла.
   * Повертає тривалість, якщо в пакеті був старт події (для напису «Зорепад!»), інакше 0.
   */
  applyStarEvents(events: unknown, recvMs: number = this.localNow): number {
    if (!Array.isArray(events)) return 0;
    let started = 0;
    for (const e of events) {
      if (!Array.isArray(e)) continue;
      if (e[0] === 0) started = Number(e[1]) || 1;
      else if (e[0] === 1) {
        const fall = Math.max(1, Number(e[4]) || 1000);
        this.stars.set(e[1], { id: e[1], x: e[2], y: e[3], t0: recvMs, fall, k: Number(e[5]) || 0 });
        this.sound?.("starFall", e[2], e[3], false, Math.max(0, fall - 420));
      } else if (e[0] === 2) {
        const st = this.stars.get(e[1]);
        if (st && Number(e[2]) > 0) this.sound?.("starPick", st.x, st.y, Number(e[2]) === this.cfg.pid);
        this.stars.delete(e[1]);
      }
    }
    return started;
  }

  /**
   * Подія «Ножиць» ({x, y, r, t: хто підібрав, v: кого підстригло}): додає хвилю для анімації.
   * Повертає, чи ми той, хто підібрав, чи нас підстригли, і скільки гравців зачепило.
   */
  applyScissors(msg: unknown, recvMs: number = this.localNow): { taker: boolean; victim: boolean; count: number; gain: number } | null {
    const e = msg as { x?: number; y?: number; r?: number; t?: number; v?: number[]; g?: number } | null;
    if (!e || typeof e.x !== "number" || typeof e.y !== "number" || typeof e.r !== "number") return null;
    if (this.scissorsWaves.length >= 8) this.scissorsWaves.shift();
    this.scissorsWaves.push({ x: e.x, y: e.y, r: e.r, t0: recvMs });
    this.sound?.("scissors", e.x, e.y, e.t === this.cfg.pid);
    const victims = Array.isArray(e.v) ? e.v : [];
    return { taker: e.t === this.cfg.pid, victim: victims.includes(this.cfg.pid), count: victims.length, gain: typeof e.g === "number" ? e.g : 0 };
  }

  /** Клітини, що згоріли в лаві: [[x, y, r], ...] - короткий спалах на їхньому місці (не більше 24 одночасно). */
  applyLava(msg: unknown, recvMs: number = this.localNow) {
    const list = (msg as { e?: unknown } | null)?.e;
    if (!Array.isArray(list)) return;
    for (const e of list) {
      if (!Array.isArray(e) || typeof e[0] !== "number" || typeof e[1] !== "number") continue;
      if (this.lavaBurns.length >= 24) this.lavaBurns.shift();
      this.lavaBurns.push({ x: e[0], y: e[1], r: Number(e[2]) || 20, t0: recvMs });
      this.sound?.("burn", e[0], e[1], false);
    }
  }

  /** «Арена»: геометрія кола з welcome. */
  initColiseum(raw: unknown) {
    this.coliseum = parseColiseum(raw);
    this.coliseumHud = null;
    this.arrowItems.clear();
    this.shots.clear();
    this.carry = 0;
    const r = raw as { arrows?: [number, number, number, number][]; carry?: number } | null | undefined;
    if (typeof r?.carry === "number") this.carryMax = r.carry;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    for (const a of r?.arrows ?? []) this.arrowItems.set(a[0], { id: a[0], x: a[1], y: a[2], expiresAt: now + a[3] });
  }

  /** Подія `cw`: HUD хвиль; повертає короткі події ('wave' | 'tiger' | 'tigerDown') для звуків і підказок. */
  applyColiseumHud(msg: ColiseumHud): ColiseumHud["e"] {
    if (!this.coliseum || typeof msg?.ph !== "number") return undefined;
    this.coliseumHud = msg;
    this.coliseumHudAt = typeof performance !== "undefined" ? performance.now() : 0;
    return msg.e;
  }

  /** «Снежная деревня»: сетка снега, снежки на земле и карман из welcome. */
  initSnow(w: SnowWelcome | undefined) {
    this.snow = w ? new SnowField(w) : null;
    this.snowBalls.clear();
    this.snowShots.clear();
    this.snowFx.length = 0;
    this.snowCarry = w?.have ?? 0;
    if (w) this.snowCarryMax = w.carry;
    for (const b of w?.balls ?? []) this.snowBalls.set(b[0], { id: b[0], x: b[1], y: b[2] });
  }

  /** Событие `sn`: пачка изменений уровней снега (idx * 8 + уровень). */
  applySnow(msg: { c?: number[] } | undefined) {
    this.snow?.apply(msg?.c);
  }

  /** Событие `sba`: снежки на земле появились (a: [id, x, y]) или исчезли (d: id). */
  applySnowItems(msg: { a?: [number, number, number][]; d?: number[] } | undefined) {
    for (const id of msg?.d ?? []) this.snowBalls.delete(id);
    for (const a of msg?.a ?? []) this.snowBalls.set(a[0], { id: a[0], x: a[1], y: a[2] });
  }

  /** Событие `sbs`: броски. Позиция - прямая от (x, y) со скоростью (vx, vy) за `life` мс от прихода сообщения. */
  applySnowShots(list: { id: number; pid: number; x: number; y: number; vx: number; vy: number; life: number }[] | undefined, nowMs: number = typeof performance !== "undefined" ? performance.now() : 0) {
    for (const s of list ?? []) this.snowShots.set(s.id, { id: s.id, pid: s.pid, x0: s.x, y0: s.y, vx: s.vx, vy: s.vy, at: nowMs, life: s.life });
  }

  /** Событие `sbh`: снежок упал, попал или отражён. Возвращает true, если попали в нас (для звука). */
  applySnowHits(list: { id: number; x: number; y: number; pid: number; k: 0 | 1 | 2; m: number }[] | undefined, nowMs: number = typeof performance !== "undefined" ? performance.now() : 0): boolean {
    let mine = false;
    for (const h of list ?? []) {
      this.snowShots.delete(h.id);
      if (this.snowFx.length >= 24) this.snowFx.shift();
      this.snowFx.push({ x: h.x, y: h.y, at: nowMs, k: h.k, m: h.m });
      if (h.k === 1 && h.pid === this.cfg.pid) mine = true;
    }
    return mine;
  }

  /** Подія `ra`: стріли на землі з'явились (a: [id, x, y, ttlMs]) або зникли (d: id). */
  applyArrowItems(msg: { a?: [number, number, number, number][]; d?: number[] }, nowMs: number = typeof performance !== "undefined" ? performance.now() : 0) {
    for (const id of msg?.d ?? []) this.arrowItems.delete(id);
    for (const a of msg?.a ?? []) this.arrowItems.set(a[0], { id: a[0], x: a[1], y: a[2], expiresAt: nowMs + a[3] });
  }

  /** Подія `as`: постріли. Позиція - пряма від (x, y) зі швидкістю (vx, vy) за `life` мс від приходу повідомлення. */
  applyShots(list: { id: number; pid: number; x: number; y: number; vx: number; vy: number; life: number }[], nowMs: number = typeof performance !== "undefined" ? performance.now() : 0) {
    for (const s of list ?? []) this.shots.set(s.id, { id: s.id, pid: s.pid, x0: s.x, y0: s.y, vx: s.vx, vy: s.vy, at: nowMs, life: s.life });
  }

  /** Подія `ah`: влучання - стріла зникає, у точці спалах. Повертає true, якщо влучила наша стріла. */
  applyHits(list: { id: number; x: number; y: number; pid: number; sp?: number }[], nowMs: number = typeof performance !== "undefined" ? performance.now() : 0): boolean {
    let own = false;
    for (const h of list ?? []) {
      this.shots.delete(h.id);
      this.hitFx.push({ x: h.x, y: h.y, at: nowMs });
      if (h.sp && this.splitFx.length < MAX_SPLIT_FX) this.splitFx.push({ x: h.x, y: h.y, r: h.sp, at: nowMs });
      if (h.pid === this.cfg.pid) own = true;
    }
    return own;
  }

  /** «Небо»: ініціалізація хмар з welcome. */
  initSky(w: SkyWelcome | undefined, recvMs: number = this.localNow) {
    if (w) this.sky = createSky(w, this.cfg.world, recvMs);
  }

  /** Подія `sy`: годинник світу (перепривʼязка якоря) і pid із «Крильцями». */
  applySkySync(msg: unknown, recvMs: number = this.localNow) {
    const s = this.sky;
    const e = msg as { t?: unknown; w?: unknown } | null;
    if (!s || !e || typeof e.t !== "number") return;
    s.srv = e.t;
    s.local = recvMs;
    s.wings = new Set(Array.isArray(e.w) ? (e.w as unknown[]).filter((v): v is number => typeof v === "number") : []);
  }

  /** Подія `fl`: клітини, що впали з хмари ([[x, y, r], ...]) - анімація «сорвался». */
  applyFall(msg: unknown, recvMs: number = this.localNow) {
    const list = (msg as { e?: unknown } | null)?.e;
    if (!Array.isArray(list)) return;
    for (const e of list) {
      if (!Array.isArray(e) || typeof e[0] !== "number" || typeof e[1] !== "number") continue;
      if (this.falls.length >= 24) this.falls.shift();
      this.falls.push({ x: e[0], y: e[1], r: Number(e[2]) || 20, t0: recvMs });
      this.sound?.("fall", e[0], e[1], false);
    }
  }

  /** Своя клітина над порожнечею: рахуємо час для кільця-попередження (без «Крильців»). */
  private trackVoid(dt: number) {
    const s = this.sky;
    if (!s) return;
    const t = skyTime(s, this.localNow);
    let over = false;
    if (!this.hasEffect("wings") && !this.hasEffect("shield")) {
      for (const c of this.ownCells()) {
        if (!skyOnCloud(s, c.x, c.y, t)) {
          over = true;
          break;
        }
      }
    }
    this.selfVoidMs = over ? this.selfVoidMs + dt * 1000 : 0;
  }

  /** Серія днів на 1-му місці ({p: pid держателя, d: днів}); d <= 0 - серії нема. */
  applyStreak(msg: unknown) {
    const e = msg as { p?: unknown; d?: unknown } | null;
    if (!e || typeof e.d !== "number" || typeof e.p !== "number") return;
    this.streak = e.d > 0 && e.p > 0 ? { pid: e.p, days: e.d } : null;
  }

  /**
   * Подія `q` ({p: pid, i: id фрази (0 - скинути), t: кінець у часі сервера, мс}). Час сервера переводимо в локальний
   * годинник кадру через звʼязок годинників зі станів; не довше PHRASE_MAX_MS від отримання.
   */
  applyPhrase(msg: unknown, recvMs: number = this.localNow) {
    const e = msg as { p?: unknown; i?: unknown; t?: unknown } | null;
    if (!e || typeof e.p !== "number" || typeof e.i !== "number") return;
    if (e.i <= 0) {
      this.phrases.delete(e.p);
      return;
    }
    const cap = recvMs + PHRASE_MAX_MS;
    const end = typeof e.t === "number" && this.clockBase !== null ? e.t + this.clockBase : cap;
    if (end <= recvMs) return;
    this.phrases.set(e.p, { id: e.i, end: Math.min(end, cap) });
    this.soundPhrase(e.p);
  }

  /** Событие `fr`: какие pid арены - друзья. Стрелки к тем, кто перестал быть другом (или вышел с арены), гасим. */
  applyFriends(msg: unknown) {
    const list = (msg as { p?: unknown } | null)?.p;
    if (!Array.isArray(list)) return;
    const next = new Set<number>();
    for (const v of list) if (typeof v === "number" && Number.isInteger(v)) next.add(v);
    this.friends = next;
    for (const pid of this.friendPings.keys()) if (!next.has(pid)) this.friendPings.delete(pid);
  }

  /** Друг сказал «Я тут» (лента `qf`, её получают все на арене): показываем стрелку к нему. Не-друзья игнорируются. */
  applyFriendHere(pid: number, name: string, recvMs: number = this.localNow) {
    if (!this.friends.has(pid) || pid === this.cfg.pid) return;
    this.friendPings.set(pid, { name, end: recvMs + FRIEND_PING_MS });
  }

  /** Где сейчас друг: живая клетка, если она в зоне видимости, иначе точка с мини-карты (раз в ~1.5 с). null - позиция неизвестна. */
  friendPosition(pid: number): { x: number; y: number } | null {
    let best: RCell | null = null;
    for (const c of this.cells.values()) if (c.pid === pid && (!best || c.mass > best.mass)) best = c;
    if (best) return { x: best.x, y: best.y };
    const e = this.board.map.find((m) => m.pid === pid);
    if (!e) return null;
    const cell = this.cfg.world / 256;
    return { x: e.x * cell + cell / 2, y: e.y * cell + cell / 2 };
  }

  /** Подія `qt` (свій текст): ({p: pid, x: текст, t: кінець у часі сервера}). Замінює попередню хмаринку гравця. */
  applyText(msg: unknown, recvMs: number = this.localNow) {
    const e = msg as { p?: unknown; x?: unknown; t?: unknown } | null;
    if (!e || typeof e.p !== "number" || typeof e.x !== "string" || !e.x) return;
    const cap = recvMs + PHRASE_MAX_MS;
    const end = typeof e.t === "number" && this.clockBase !== null ? e.t + this.clockBase : cap;
    if (end <= recvMs) return;
    this.phrases.set(e.p, { id: 0, end: Math.min(end, cap), text: e.x.slice(0, 80) });
    this.soundPhrase(e.p);
  }

  private soundPhrase(pid: number) {
    if (!this.sound) return;
    for (const c of this.cells.values()) {
      if (c.pid === pid) {
        this.sound("phrase", c.x, c.y, pid === this.cfg.pid);
        return;
      }
    }
  }

  // ------------------------------------------------------------------ «Лабіринт» (гоночна основа)

  /** Остання серверна мітка часу кадру `rz` (щоб tick зростав монотонно). */
  private raceTick = 0;

  /** Welcome режиму: стан раунду, сітка (якщо seed уже є) і відвідані клітини. Повертає false, якщо сервер не прислав потрібних полів. */
  initRace(w: RaceWelcomeMsg | undefined, recvMs: number): boolean {
    const st = createRaceState(w, recvMs);
    if (!st || !w) return false;
    this.race = st;
    this.raceTick = 0;
    // пасовищних кущів у печері нема (навіть якщо старий сервер їх надіслав)
    this.thorns = [];
    // камера ближче за радіус видимості сервера (900): на телефоні клітина інакше була б у кілька пікселів
    const camR = Math.min(this.cfg.view.max, RACE_CAMERA_RADIUS);
    this.cfg.view = { base: camR, perSqrtMass: 0, max: camR };
    // їжа лабіринту дрібна за замовчуванням (foodRadius звичайної арени): збільшуємо її відмальовку
    this.cfg.foodRadius = Math.max(this.cfg.foodRadius ?? 8.5, 22);
    this.maze = buildRoundView(st, st.seed, w.maze, w.vis);
    this.syncLit(st.mine.cp);
    return true;
  }

  /** Лампи-факели: перші `cp` запалені. */
  private syncLit(cp: number) {
    const m = this.maze;
    if (!m) return;
    for (let i = 0; i < m.lit.length; i++) m.lit[i] = i < cp;
  }

  /** Склад учасників (`rp`): імена й скіни для малювання. */
  applyRaceRoster(list: RaceRosterMsg[] | undefined) {
    const r = this.race;
    if (!r || !Array.isArray(list)) return;
    r.roster = rosterOf(list, r.roster);
    const me = r.roster.get(this.cfg.pid);
    if (me) r.status = me.st;
  }

  /** Початок відліку (`rr`): новий seed - нова сітка, нові клітини й їжа. Повертає false при розбіжності хешу сітки. */
  applyRaceRound(msg: RaceRoundMsg, recvMs: number): boolean {
    const r = this.race;
    if (!r) return true;
    r.round = msg.id ?? r.round;
    if (msg.roster) r.roster = rosterOf(msg.roster, r.roster);
    this.maze = buildRoundView(r, typeof msg.seed === "number" ? msg.seed : null, msg.maze, undefined);
    r.dash.leftMs = 0;
    r.dash.cdMs = 0;
    r.dash.held = false;
    r.mine = { ...r.mine, cp: 0, dashLeftMs: 0, dashCdMs: 0, protectLeftMs: 0, dissolveLeftMs: 0, at: recvMs };
    r.hint = null;
    this.resetRaceWorld();
    return r.hashOk !== false;
  }

  /** Нова гонка: прибираємо клітини й їжу попереднього раунду, камера стрибає на старт. */
  resetRaceWorld() {
    this.cells.clear();
    this.foods.clear();
    this.dying.length = 0;
    this.haveCam = false;
    this.raceTick = 0;
    this.clockBase = null;
    this.lastSrvT = -1;
    const m = this.maze;
    if (m) {
      m.dissolving.clear();
      m.protectedUntil.clear();
      m.roundMs = 0;
    }
  }

  /** Подія `rv` (чекпойнт, ривок, відродження тощо): оновлює стан; решту (тости, підсумки) бере інтерфейс. */
  applyRaceEvent(e: RaceEventMsg, recvMs: number) {
    const r = this.race;
    if (!r) return;
    switch (e.k) {
      case "go":
        r.hint = { kind: "go", at: recvMs };
        break;
      case "cp":
        r.mine.cp = e.i;
        this.syncLit(e.i);
        r.hint = { kind: "checkpoint", at: recvMs };
        break;
      case "respawn":
        r.mine.cp = typeof e.cp === "number" ? e.cp : 0;
        this.syncLit(r.mine.cp);
        r.dash.leftMs = 0;
        break;
      case "lobby":
        r.mine.cp = 0;
        this.syncLit(0);
        this.resetRaceWorld();
        break;
      default:
        break;
    }
  }

  /** Кадр `rz`: ПЕРЕТВОРЮЄМО на звичайний знімок стану (клітини) і лишаємо інтерполяцію/звуки/камеру існуючій моделі. */
  applyRaceFrame(f: RaceFrameMsg, recvMs: number) {
    const r = this.race;
    if (!r || !f || !Array.isArray(f.m)) return;
    const prevPhase = r.phase;
    r.phase = f.p;
    r.phaseLeftMs = f.l;
    r.phaseAt = recvMs;
    r.elapsedMs = f.e;
    r.status = f.st;
    r.place = f.pl;
    r.racers = f.n;
    r.specPid = f.sp ?? 0;
    r.lastFrameAt = recvMs;
    const maze = this.maze;
    const focusPid = f.sp ?? this.cfg.pid;
    const [mx, my, mass, dashLeft, dashCd, protectLeft, cp, dissolveLeft] = f.m;
    if (!f.sp) {
      r.mine = { x: mx, y: my, mass, dashLeftMs: dashLeft, dashCdMs: dashCd, protectLeftMs: protectLeft, cp, dissolveLeftMs: dissolveLeft, at: recvMs };
      // ривок: підтягуємо локальне передбачення до серверного, якщо розбіглись
      if (Math.abs(r.dash.cdMs - dashCd) > 250 || Math.abs(r.dash.leftMs - dashLeft) > 250) {
        r.dash.cdMs = dashCd;
        r.dash.leftMs = dashLeft;
      }
      if (maze && cp !== maze.lit.filter(Boolean).length) this.syncLit(cp);
    }
    if (maze) {
      maze.roundMs = f.p === RACE_RACING ? f.e : 0;
      if (f.nv) for (const i of f.nv) if (i >= 0 && i < maze.visited.length) maze.visited[i] = 1;
    }
    const cells: DecodedState["cells"] = [];
    const flags = new Map<number, number>();
    if (maze) {
      // m = моя клітина (або лідера, якщо я глядач), c = решта в радіусі огляду
      cells.push({ id: focusPid, pid: focusPid, x: mx, y: my, mass, fx: 0 });
      flags.set(focusPid, (protectLeft > 0 ? 1 : 0) | (dissolveLeft > 0 ? 2 : 0));
      for (const c of f.c ?? []) {
        if (!Array.isArray(c) || c.length < 5) continue;
        cells.push({ id: c[0], pid: c[0], x: c[1], y: c[2], mass: c[3], fx: 0 });
        flags.set(c[0], c[4]);
      }
    }
    const players: DecodedState["players"] = [];
    for (const [pid, meta] of r.roster) players.push({ pid, skin: meta.skin, bot: false, name: meta.name });
    const tick = Math.max(this.raceTick + 1, Math.round(recvMs));
    this.raceTick = tick;
    this.applyState(
      {
        tick,
        alive: f.st === ST_RACING || f.st === 2,
        total: mass,
        selfPid: this.cfg.pid,
        effects: [],
        forgetChunks: [],
        chunks: [],
        foodEvents: [],
        players,
        cells,
        thorns: [],
        blobs: [],
        bonuses: [],
        paused: [],
      },
      recvMs,
    );
    // їжа: сервер шле лише ту, що лежить у радіусі огляду (повний список кожного кадру)
    const next = new Set<number>();
    for (const fd of f.f ?? []) {
      if (!Array.isArray(fd) || fd.length < 3) continue;
      next.add(fd[0]);
      if (!this.foods.has(fd[0])) this.foods.set(fd[0], { id: fd[0], x: fd[1], y: fd[2], kind: 0 });
    }
    const focus = this.cells.get(focusPid);
    for (const fd of [...this.foods.values()]) {
      if (next.has(fd.id)) continue;
      this.foods.delete(fd.id);
      if (this.sound && focus && prevPhase === f.p && Math.hypot(fd.x - focus.x, fd.y - focus.y) < this.radiusOf(focus.mass) * 1.6 + 60) this.sound("food", fd.x, fd.y, focusPid === this.cfg.pid, 0);
    }
    // захист і розчинення: прапорці клітин -> стан для малювання
    if (maze) {
      for (const [pid, fl] of flags) {
        if (fl & 1) maze.protectedUntil.set(pid, recvMs + 400);
        else maze.protectedUntil.delete(pid);
        if (fl & 2) {
          if (!maze.dissolving.has(pid)) maze.dissolving.set(pid, recvMs);
        } else maze.dissolving.delete(pid);
      }
      if (protectLeft > 0 && !f.sp) maze.protectedUntil.set(this.cfg.pid, recvMs + protectLeft);
    }
  }

  /** Прогнозований крок моєї клітини в лабіринті: та сама формула, що на сервері (moveInMaze + raceSpeed + stepDash). */
  private stepRaceOwn(c: RCell, dt: number, input: { angle: number; power: number; sprint?: boolean }) {
    const r = this.race!;
    const g = this.maze!.grid;
    const dtMs = dt * 1000;
    const canMove = r.phase === RACE_RACING && r.status === ST_RACING && r.mine.dissolveLeftMs - (this.localNow - r.mine.at) <= 0;
    const mult = stepDash(r.dash, canMove && Boolean(input.sprint), dtMs, r.move);
    if (!canMove) return;
    const mass = c.tmass;
    const rad = radiusOfMass(mass, r.move.radiusK);
    const speed = raceSpeed(mass, r.move) * mult * input.power;
    const mxv = Math.cos(input.angle) * speed * dt;
    const myv = Math.sin(input.angle) * speed * dt;
    [c.x, c.y] = moveInMaze(g, c.x, c.y, mxv, myv, rad);
  }

  applyBoard(pkt: ArrayBuffer | Uint8Array) {
    this.board = decodeBoard(pkt);
  }

  /**
   * Крок кадру. Чужі клітини малюємо у минулому на `interpDelay` мс - між двома знімками сервера (лінійна
   * інтерполяція; якщо знімок запізнюється - коротка екстраполяція за швидкістю). Свої - ПЕРЕДБАЧЕННЯ за
   * вводом (рух одразу), а сервер м'яко підтягує до свого знімка, екстрапольованого "на зараз".
   * `now` - локальний час кадру (performance.now()); без нього рахуємо від dt (тести).
   */
  step(dt: number, input: { angle: number; power: number; sprint?: boolean }, now?: number) {
    dt = Math.min(dt, 0.1);
    this.localNow = now ?? this.localNow + dt * 1000;
    this.trackVoid(dt);
    const base = this.clockBase ?? this.localNow;
    const srvNow = this.localNow - base; // оцінка поточного часу сервера
    const target = srvNow - this.interpDelay; // момент, який хочемо малювати для чужих
    if (this.renderT === null || Math.abs(target - this.renderT) > 800) this.renderT = target;
    else {
      // після затримки пакетів (пачка) наздоганяємо трохи швидше за реальний час, а не стрибаємо
      const err = target - this.renderT;
      this.renderT += dt * 1000 * (1 + Math.max(-0.25, Math.min(0.35, err / 400)));
    }
    // не забігаємо за дані: поки пакетів нема, тримаємось (екстраполяція до 120 мс), інакше після пачки був би стрибок
    if (this.lastSrvT >= 0 && this.renderT > this.lastSrvT + 120) this.renderT = this.lastSrvT + 120;
    const tr = this.renderT;
    const kMass = 1 - Math.exp(-dt * 9);
    const kOther = 1 - Math.exp(-dt * 16);
    const boosted = this.hasEffect("speed");
    const startFactor = this.startBoostFactor();
    const frozen = this.cells.size > 0 && this.ownCells().every((c) => (c.fx & FX_FROZEN) !== 0);
    const dx = Math.cos(input.angle);
    const dy = Math.sin(input.angle);
    const world = this.cfg.world;
    if (this.rain && this.localNow >= this.rain.dryEndsAt) this.rain = null;
    if (this.wind && this.localNow >= this.wind.endsAt) this.wind = null;
    const windOn = this.wind !== null && this.localNow >= this.wind.startAt;
    const wdx = this.wind ? Math.cos(this.wind.angle) : 0;
    const wdy = this.wind ? Math.sin(this.wind.angle) : 0;
    const castle = this.cfg.castle;
    const raceMode = this.race !== null && this.maze !== null;
    const carry = castle ? this.carryingStone() : false;
    const sprinting = !castle && !raceMode && Boolean(input.sprint) && !frozen && this.sprintReady();
    this.sprintActive = sprinting;
    let iceMax = 0;
    for (const c of this.cells.values()) {
      c.mass += (c.tmass - c.mass) * kMass;
      if (c.pid === this.cfg.pid) {
        if (raceMode) {
          this.stepRaceOwn(c, dt, input);
        } else if (castle) {
          // «Замки»: однакова швидкість; вода й камінь сповільнюють, у замку під час відродження - стоїмо
          if (this.castleRespawnMs() <= 0) {
            // «Кристальні болота»: поза островами й мостами - трясовина, що сповільнює (та сама формула, що на сервері)
            const mud = castle.kind === "swamp" && castle.terraces && !terraceOnLand(castle.terraces, c.x, c.y) ? 1 - (castle.mudSlow ?? 0) : 1;
            const v = castle.speed * (inWater(castle.river, c.x, c.y) ? 1 - castle.waterSlow : 1) * mud * (carry ? 1 - castle.carrySlow : 1) * this.fightSpeedMul() * input.power;
            c.x = Math.min(world, Math.max(0, c.x + dx * v * dt));
            c.y = Math.min(world, Math.max(0, c.y + dy * v * dt));
          }
        } else if (frozen) {
          c.gx = c.gy = 0;
        } else {
          const v = this.speedOf(c.mass, boosted, startFactor, sprinting) * input.power * this.puddleFactor(c.x, c.y) * candyFactorOf(this.cfg.candy, c.x, c.y) * snowFactorOf(this.snow, c.x, c.y);
          // у руслі шоколадної ріки краю світу нема: можна зайти за межу (сервер віднесе клітину)
          const exit = riverExitDepthAt(this.cfg.candy, c.y);
          const valley = this.cfg.valley;
          const [mx, my] = valley ? valleyGlide(valley, c, dx * v, dy * v, dt) : [dx * v, dy * v];
          c.x = Math.min(world + exit, Math.max(-exit, c.x + mx * dt));
          c.y = Math.min(world, Math.max(0, c.y + my * dt));
          if (valley) valleyPushOut(valley, c, this.radiusOf(c.mass));
          // стіна «Арени»: те саме коло, що на сервері
          if (this.coliseum) [c.x, c.y] = clampToColiseum(this.coliseum, c.x, c.y, this.radiusOf(c.mass));
        }
        // снос вітром (ту саму формулу рахує сервер); на паузі й у кущі не діє
        if (!castle && !raceMode && windOn && !this.insideBush(c.x, c.y, c.mass)) {
          const wv = this.windSpeed(c.mass) * dt;
          c.x = Math.min(world, Math.max(0, c.x + wdx * wv));
          c.y = Math.min(world, Math.max(0, c.y + wdy * wv));
        }
        // «Острів скарбів»: міст не витримує важку клітину - м'який зсув до берега (та сама формула, що на сервері)
        if (this.cfg.treasure && !castle && !raceMode) {
          const ny = twBridgeAdjust(this.cfg.treasure, c.x, c.y, c.mass, this.cfg.treasure.push * dt);
          if (ny !== null) c.y = ny;
        }
        // течія шоколадної ріки (та сама формула, що на сервері): діє поза печеньками й кущами
        if (!castle && !raceMode && this.cfg.candy?.river) {
          const rd = riverDriftAt(this.cfg.candy, c.x, c.y, c.mass);
          if (rd !== 0 && !this.insideBush(c.x, c.y, c.mass)) {
            const exit = riverExitDepthAt(this.cfg.candy, c.y);
            c.x = Math.min(world + exit, Math.max(-exit, c.x + rd * dt));
          }
        }
        // тріщини льоду під своєю клітиною («Зимовий мороз»): та сама формула, що на сервері
        if (this.cfg.ice && !castle && !raceMode) {
          const ice = this.cfg.ice;
          const on = Math.hypot(c.x - ice.x, c.y - ice.y) < ice.r;
          const next = iceStep(this.iceLevels.get(c.id) ?? 0, on, c.mass, dt, ice);
          if (next > 0) this.iceLevels.set(c.id, next);
          else this.iceLevels.delete(c.id);
          if (next > iceMax) iceMax = next;
        }
        // ціль: знімок сервера, екстрапольований до "зараз" за його ж швидкістю (враховує поділ/імпульси)
        const age = Math.min(250, Math.max(0, srvNow - c.t1));
        const ex = c.x1 + c.vx * age - c.x;
        const ey = c.y1 + c.vy * age - c.y;
        const dist = Math.hypot(ex, ey);
        if (dist > 400) {
          c.x += ex;
          c.y += ey;
        } else if (dist > 6) {
          const k = 1 - Math.exp(-dt * (dist > 60 ? 10 : 4));
          c.x += ex * k;
          c.y += ey * k;
        }
        // лабіринт: корекція під сервер ніколи не заводить клітину в стіну
        if (raceMode) [c.x, c.y] = pushOut(this.maze!.grid, c.x, c.y, radiusOfMass(c.tmass, this.race!.move.radiusK));
      } else {
        sampleSnap(c, tr);
      }
      c.phase += dt * (3 + Math.min(c.speed, 300) / 40);
    }
    if (this.cfg.ice) {
      this.iceLevel = iceMax;
      for (const id of this.iceLevels.keys()) if (!this.cells.has(id)) this.iceLevels.delete(id);
    }
    for (const b of this.blobs.values()) sampleSnap(b, tr);
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.life -= dt * 7;
      d.x += (d.tx - d.x) * kOther;
      d.y += (d.ty - d.y) * kOther;
      if (d.life <= 0) this.dying.splice(i, 1);
    }

    // камера по центру мас власних клітин
    let m = 0;
    let cx = 0;
    let cy = 0;
    let big: RCell | null = null;
    const camPid = this.race && this.race.specPid ? this.race.specPid : this.cfg.pid;
    for (const c of this.cells.values()) {
      if (c.pid !== camPid) continue;
      m += c.mass;
      cx += c.x * c.mass;
      cy += c.y * c.mass;
      if (!big || c.mass > big.mass) big = c;
    }
    if (big) this.lastOwn = { x: big.x, y: big.y, r: this.radiusOf(big.mass), skin: this.players.get(this.cfg.pid)?.skin ?? 0 };
    if (m > 0) {
      cx /= m;
      cy /= m;
      this.lightX = cx;
      this.lightY = cy;
      const v = this.cfg.view;
      const eagle = this.hasEffect("eagle") ? (this.cfg.eagleZoom ?? 1) : 1;
      const targetR = Math.min(v.max, v.base + v.perSqrtMass * Math.sqrt(m)) * eagle;
      if (!this.haveCam) {
        this.camX = cx;
        this.camY = cy;
        this.camR = targetR;
        this.haveCam = true;
      } else {
        const kc = 1 - Math.exp(-dt * 10);
        this.camX += (cx - this.camX) * kc;
        this.camY += (cy - this.camY) * kc;
        this.camR += (targetR - this.camR) * (1 - Math.exp(-dt * 2.5));
      }
    }
    this.stepLight(dt);
    if (this.death) stepDeath(this, this.death, this.localNow, dt);
  }

  /** Погиб: камера лишається на місці, запускаємо анімацію смерті (кінець - `deathFinished`). */
  beginDeath(info: DeathInfoIn, now: number, reduced: boolean) {
    this.death = startDeath(this, info, now, reduced);
  }

  skipDeath(now: number) {
    if (this.death && deathSkippable(this.death, now)) animSkip(this.death, now);
  }

  /** Анімація смерті закінчилась (час вийшов або пропущена). */
  deathFinished(now: number): boolean {
    return this.death !== null && animDone(this.death, now);
  }

  /** Заряд світла від їжі (0..chargeCap): сервер шле його псевдо-ефектом «light», remainingMs / 100. */
  lightCharge(): number {
    const n = this.cfg.night;
    if (!n) return 0;
    const e = this.effects.find((x) => x.kind === "light");
    return e ? Math.min(n.chargeCap, e.remainingMs / 100) : 0;
  }

  /** Цільовий радіус світла за тією ж формулою, що на сервері (масa, бонус, заряд; бонуси не складаються - діє сильніший). */
  lightTarget(): number {
    const n = this.cfg.night;
    if (!n) return 0;
    const base = Math.min(n.maxR, n.minR + n.perSqrtMass * Math.sqrt(Math.max(0, this.total)));
    const mul = Math.max(this.hasEffect("lantern") ? n.lanternMul : 1, this.hasEffect("jar") ? n.jarMul : 1);
    const charge = n.chargeCap > 0 ? this.lightCharge() / n.chargeCap : 0;
    return Math.min(n.maxTotal, base * mul * (1 + n.foodBonus * charge));
  }

  /** Множник м'якого пульсу світла після поїдання (1 -> 1.04 -> 1 за ~450 мс). */
  lightPulse(now: number = this.localNow): number {
    const k = (now - this.lightPulseAt) / 450;
    return k >= 0 && k < 1 ? 1 + 0.04 * Math.sin(k * Math.PI) : 1;
  }

  /** Крок радіуса світла: плавно (експонента) наздоганяє ціль; зростання заряду запускає пульс. */
  private stepLight(dt: number) {
    if (!this.cfg.night) return;
    const charge = this.lightCharge();
    if (charge > this.prevCharge + 0.5) this.lightPulseAt = this.localNow;
    this.prevCharge = charge;
    const target = this.lightTarget();
    if (this.lightR <= 0) this.lightR = target;
    else this.lightR += (target - this.lightR) * (1 - Math.exp(-dt * 6));
  }

  resetCamera() {
    this.lightR = 0;
    this.haveCam = false;
  }
}

/**
 * Масштаб "світ -> екран". Сервер шле прямокутник площі (2R)² під форму екрана
 * (півсторони R*sqrt(a)*1.15 і R/sqrt(a)*1.15), тож видима область (R*sqrt(a) × R/sqrt(a)) завжди менша за надіслану.
 */
export function viewScale(width: number, height: number, camR: number) {
  return Math.sqrt(width * height) / (2 * camR * 1.04);
}

/** Скільки знімків тримаємо: 8 = ~800 мс при 10 Гц - вистачає і на затримку інтерполяції, і на пачку пакетів після затримки мережі. */
const HIST = 8;

type Snap = {
  x: number;
  y: number;
  ht: Float64Array;
  hx: Float64Array;
  hy: Float64Array;
  hn: number;
  t1: number;
  x1: number;
  y1: number;
  vx: number;
  vy: number;
};

function newHist(t: number, x: number, y: number) {
  const ht = new Float64Array(HIST);
  const hx = new Float64Array(HIST);
  const hy = new Float64Array(HIST);
  ht[0] = t;
  hx[0] = x;
  hy[0] = y;
  return { ht, hx, hy, hn: 1, t1: t, x1: x, y1: y, vx: 0, vy: 0 };
}

/** Додає знімок (час сервера мс, позиція); пакети з несвіжим часом ігноруємо. */
function pushSnap(c: Snap, t: number, x: number, y: number) {
  if (t <= c.t1) return;
  if (c.hn === HIST) {
    c.ht.copyWithin(0, 1);
    c.hx.copyWithin(0, 1);
    c.hy.copyWithin(0, 1);
    c.hn--;
  }
  const i = c.hn++;
  c.ht[i] = t;
  c.hx[i] = x;
  c.hy[i] = y;
  const dt = t - c.t1;
  c.vx = (x - c.x1) / dt;
  c.vy = (y - c.y1) / dt;
  c.t1 = t;
  c.x1 = x;
  c.y1 = y;
}

/**
 * Позиція в момент `tr` (час сервера): лінійна інтерполяція між двома знімками, що його охоплюють;
 * новіше за останній знімок - коротка екстраполяція за швидкістю, давніше за найстаріший - він же.
 */
function sampleSnap(c: Snap, tr: number) {
  const n = c.hn;
  if (tr >= c.ht[n - 1]) {
    const ext = Math.min(tr - c.ht[n - 1], 120);
    c.x = c.x1 + c.vx * ext;
    c.y = c.y1 + c.vy * ext;
    return;
  }
  if (tr <= c.ht[0]) {
    c.x = c.hx[0];
    c.y = c.hy[0];
    return;
  }
  let i = n - 2;
  while (i > 0 && c.ht[i] > tr) i--;
  const f = (tr - c.ht[i]) / (c.ht[i + 1] - c.ht[i]);
  c.x = c.hx[i] + (c.hx[i + 1] - c.hx[i]) * f;
  c.y = c.hy[i] + (c.hy[i + 1] - c.hy[i]) * f;
}
