import type { candyWelcome } from './flock.candy';
import { randomBytes } from 'crypto';
import {
  FLOCK_CONFIG,
  BONUS_KINDS,
  bossSkinForMap,
  FLOCK_MAPS,
  type ThornStyle,
  FESTIVE_SKIN_IDS,
  isPhraseId,
  phraseDurationMs,
  isNightOpen,
  SHEPHERD_SKIN,
} from './flock.config';
import {
  CHUNKS_PER_SIDE,
  FlockWorld,
  pickMapId,
  chunkIndexOf,
  type Player,
  type Rng,
} from './flock.engine';
import { initBot, pickBotName, thinkBot } from './flock.bots';
import { initBoss, thinkBoss } from './flock.boss';
import { initMonster, initShepherd, thinkMonster, thinkShepherd } from './flock.monsters';
import { CircleRound, type CircleMsg } from './flock.circle';
import { QuestTracker, type QuestEmit } from './flock.quest-tracker';
import { ColiseumDirector, thinkMob } from './flock.coliseum';
import { coliseumGeometry } from './flock.coliseum.geo';
import { CastleMatch, type TeamSettlement } from './flock.castles';
import { SnowMatch, type TeamMatch } from './flock.snowfight';
import { VALLEY_MAP_ID, valleyAvailable, type ValleyCfg } from './flock.valley';
import { RaceMatch, type RaceSettlement } from './flock.race';
import { MazeCourse } from './flock.maze';
import { sanitizeSay, type SayReject } from './flock.say';
import { AdaptiveRate } from './flock.adaptive';
import {
  BotGovernor,
  ProcessLoadSampler,
  botsForHumans,
  circleBotsForHumans,
  classifyLoad,
  type GovernorDecision,
  type LoadSample,
} from './flock.bot-governor';
import { resolveCpuBudgetMs } from 'src/admin/cpu-benchmark.service';
import {
  BONUS_CODE,
  FX_FROZEN,
  FX_GHOST,
  FX_MAGNET,
  FX_PAUSED,
  FX_PIPE,
  FX_SHIELD,
  FX_SPEED,
  FX_SPRINT,
  encodeBoard,
  encodeState,
  type StateInput,
} from './protocol';

/** Скільки місць таблиці лідерів шле сервер. Місце й масу самого гравця клієнт бере з порядку `map` (усі гравці за масою) і власної маси. */
const BOARD_TOP = 5;

const C = FLOCK_CONFIG;

/** Как часто повторять состав команд в `cm`, даже если он не менялся (страховка от потерянного/пропущенного пакета). */
const TM_REFRESH_MS = 5000;

/** Поразка тигра на «Арені»: кожній людині - чи може бути нагорода (reason - чому ні); нарахування й ліміти - на сервері БД. */
export interface TigerWin {
  winId: string;
  players: { userId: string; connKey: string | null; reason?: 'noHits' | 'short' | 'afk'; hits: number }[];
}

export type SendFn = (
  connKey: string,
  event: string,
  payload: Uint8Array | object,
  /** true: пакет нельзя терять (в кадре состояния есть новые игроки: скин/имя/бот приходят только один раз). */
  reliable?: boolean,
) => void;

interface Session {
  /** Поточний сокет; null = гравець у паузі (чекає повернення). */
  connKey: string | null;
  /** Токен відновлення сесії (віддається в `welcome`, ротується при поверненні). */
  token: string;
  /** Коли пауза спливає (мс, годинник менеджера); null = гравець підключений. */
  pausedUntil: number | null;
  userId: string;
  pid: number;
  arena: Arena;
  knownChunks: Set<number>;
  knownPlayers: Set<number>;
  /** Подпись состава команд, уже отправленного этому клиенту в `cm.tm` (пусто - клиент состава ещё не видел). */
  tmSig: string;
  tmSentAt: number;
  lastInputAt: number;
  /** Коли гравець зайшов на арену (годинник менеджера). */
  joinedAt: number;
  /** Скільки повідомлень вводу прийнято у поточному вікні (rate limit). */
  inputWindowStart: number;
  inputCount: number;
  deadSent: boolean;
  /** Остання позиція й радіус огляду, поки гравець жив: після загибелі ще deathViewMs шлемо стан світу навколо цього місця (клієнт показує анімацію смерті). */
  lastCen: { x: number; y: number; r: number } | null;
  /** Співвідношення сторін екрана клієнта: форма області видимості (площа від нього не залежить). */
  aspect: number;
  /** Нагороду за 1-ше місце в цьому житті вже видано (скидається при народженні). */
  rewardedThisLife: boolean;
  /** Коли востаннє віддавали масу в «Рекорди дня» (годинник світу) і яку. */
  massReportedAt: number;
  massReported: number;
  /** Коли гравець востаннє казав фразу (годинник менеджера) - ліміт частоти. */
  lastPhraseAt: number;
  /** pid -> фраза, яку цей клієнт уже отримав (null = знає, що її нема): шлемо лише зміни й лише для тих, кого бачить. */
  phraseSent: Map<number, { id: number; until: number; text?: string }>;
  /** Свій текст: коли востаннє (годинник менеджера) і часи за останню хвилину - ліміти суворіші за готові фрази. */
  lastCustomAt: number;
  customTimes: number[];
  /** Какие pid в арене - друзья этого игрока: ключ последней отправленной клиенту подсветки друзей (событие `fr`). */
  friendsSent: string;
  /** Старий клієнт (до v2) не знає про кущі з `welcome` - йому кущі йдуть у кожному пакеті стану. */
  thornsInState: boolean;
}

export interface FlockHooks {
  /**
   * Друзья игрока (id пользователей) из кэша в памяти; undefined - ещё не загружены. Нужны синхронно: по ним арена раз в секунду
   * сообщает клиенту, какие овечки на арене - друзья (подсветка и стрелка «Я тут»). Сеть и БД тут не трогаем.
   */
  getFriendIds?: (userId: string) => ReadonlySet<string> | undefined;
  /** Гравець посів 1-ше місце в «Топ-10» з масою від порога (раз за життя). */
  onTop1?: (userId: string, connKey: string | null) => void;
  /** Гравець з'їв «Вожака» (лише людина з сесією). */
  onBossKill?: (userId: string, connKey: string | null) => void;
  /** Найбільша маса поточного життя (для «Рекордів дня»): не частіше writeThrottleMs на гравця, а також при смерті й виході. */
  onMass?: (userId: string, maxMass: number) => void;
  /** Овечка гравця загинула: підсумки життя (для статистики). */
  onDeath?: (
    userId: string,
    run: { maxMass: number; kills: number; topMs: number },
  ) => void;
  /** Тигра на «Арені» повалено: розрахунок нагород (лише сервер, через БД). */
  onTigerDown?: (win: TigerWin) => void;
  /** Події щоденних завдань (лише пам'ять; запис у БД пакетний). */
  onQuest?: QuestEmit;
  /** Людина виграла раунд режиму «Звужуване коло» (рубіни нараховує лише сервер, у межах добового ліміту). */
  onCircleWin?: (userId: string, connKey: string | null) => void;
  /** Матч «Замки» скінчився: вимірювання для нарахування нагород (рубіни нараховує лише шлюз, через БД). */
  onTeamMatchEnd?: (
    s: Omit<TeamSettlement, 'players'> & {
      players: (TeamSettlement['players'][number] & { connKey: string | null })[];
    },
  ) => void;
  /** Раунд гоночного режиму скінчився й переможцю належить нагорода (рубіни нараховує лише шлюз, через БД; ключ раунду - ідемпотентність). */
  onRaceWin?: (s: RaceSettlement & { connKey: string | null }) => void;
  /** Держатель серії днів на 1-му місці (FlockStreak.days > 0) або null; читається при вході на арену. */
  getStreak?: () => { userId: string; days: number } | null;
}

/** normal - звичайна арена; circle - режим «Звужуване коло» (окрема арена). */
export type ArenaMode = 'normal' | 'circle' | 'castles' | 'snow' | 'maze';

/** Командні режими: «Замки» і «Снежки» (спільне лобі сторін, боти, відлік, підсумки). */
export const isTeamMode = (m: ArenaMode) => m === 'castles' || m === 'snow';

class Arena {
  readonly world: FlockWorld;
  /** Прогрес щоденних завдань (null - «Замки» або без хука). */
  readonly quests: QuestTracker | null;
  /** «Арена»: цикл хвиль вовків і тигр (null на інших картах). */
  readonly coliseum: ColiseumDirector | null;
  private coliseumHudAt = -1e9;
  /** Режим «Замки»: матч команд (null - інші режими). */
  readonly castle: TeamMatch | null = null;
  /** Режим «Лабіринт»: гоночний матч (null - інші режими). Світ (world) тут лише тримає pid-заглушки й не тікає. */
  readonly race: RaceMatch | null = null;
  /** «Звужуване коло»: поточний раунд і його стан (running - іде, ended - показуємо підсумки до roundEndAt). */
  private round: CircleRound | null = null;
  private roundState: 'running' | 'ended' = 'running';
  private roundEndAt = 0;
  /** Повідомлення режиму цього тіку: [подія, тіло]; розсилаються всім сесіям арени. */
  private roundMsgs: [string, object][] = [];
  /** Підсумок останнього раунду для тих, хто дивиться картку (і для відновлення). */
  private lastSummary: object | null = null;
  /** Сесії арени за userId (пауза тримає місце в лімiті). */
  readonly sessions = new Map<string, Session>();
  readonly bots = new Set<number>();
  /** «Лавові чудовиська» (лише карта з лавою): не боти за ліміти й таблицю лідерів, свій регулятор. */
  readonly monsters = new Set<number>();
  private monsterRespawn = new Map<number, number>();
  /** «Снежный Вифлеем»: пастухи (pid) і їхні відродження. */
  readonly shepherds = new Set<number>();
  private shepherdRespawn = new Map<number, number>();
  /** «Небо»: останнє розсилання годинника хмар (час світу) і набір pid із «Крильцями». */
  private skySyncAt = -1e9;
  private skyWingsKey = '';
  /** «Снежная деревня»: когда в последний раз ушла пачка изменений сетки снега. */
  private snowSyncAt = -1e9;
  /** Високе навантаження: чудовиськ прибрано (першими, до ботів), повертаються після спокійних оцінок. */
  private monstersShed = false;
  private monstersLowStreak = 0;
  /** Скільки чудовиськ штатно (min..max, випадково при створенні арени). */
  private readonly monsterTarget: number;
  private timer: NodeJS.Timeout | null = null;
  private nextAt = 0;
  private botRespawn = new Map<number, number>();
  /** Сумарний час CPU в тіках (мс) - для замірів і /stats. */
  cpuMs = 0;
  ticks = 0;
  bytesOut = 0;
  /** Розбивка по фазах тіка (мс, сумарно) і "запізнення" таймера (мс) - щоб бачити, де йде CPU і чи пливуть тіки. */
  readonly phase = { think: 0, world: 0, encode: 0, send: 0 };
  readonly lateness = { sum: 0, max: 0, over50: 0, n: 0 };
  packets = 0;
  /** Скільки разів обробка бота кидала помилку (захист від каскаду). */
  botErrors = 0;
  private expectedAt = 0;
  private lastBoardAt = -Infinity;
  private lastFriendsAt = -Infinity;
  /** Спільне для всіх глядачів у цьому тіку: рахуємо один раз, а не по разу на кожного гравця. */
  private shared: {
    fx: Map<number, number>;
    blobs: StateInput['blobs'];
    bonuses: StateInput['bonuses'];
    /** Скільки гравців зараз мають активну фразу (0 - розсилку фраз пропускаємо). */
    phrases: number;
  } = { fx: new Map(), blobs: [], bonuses: [], phrases: 0 };
  /** Буфери buildState: Set-и очищаємо й переиспользуем, а не создаём на каждого игрока каждый тик. */
  private readonly tmpWant = new Set<number>();
  private readonly tmpFresh = new Set<number>();
  private readonly tmpHave = new Set<number>();
  private readonly tmpSeen = new Set<number>();
  /** Кущі не рухаються й не зникають: список будується один раз і йде клієнтам у `welcome`. */
  readonly thornList: StateInput['thorns'];
  /** Вид карти арени (FLOCK_MAPS), обирається при створенні; йде клієнтам у `welcome`. */
  readonly mapId: number;
  /** Коли арена створена (годинник менеджера) і чи її знято з прийому нових гравців (адмін: «змінити карту зараз»). */
  readonly createdAt: number;
  retired = false;
  /** Поточна частота (знижується запобіжником, коли CPU не встигає). */
  readonly rate = new AdaptiveRate();
  /** Боти за навантаженням: регулятор, боти «на виході», журнал рішень для адмінки. */
  readonly governor = new BotGovernor();
  /** Боти, що йдуть: тікають до краю й зникають, коли їх ніхто не бачить (pid -> світовий час початку). */
  readonly retiring = new Map<number, number>();
  readonly decisions: GovernorDecision[] = [];
  /** «Вожак» (не більше одного): pid, коли з'явиться наступного разу (світовий час, null - ще не призначено), початок відходу. */
  private bossId: number | null = null;
  private bossNextAt: number | null = null;
  private bossCeilAt = 0;
  /** Лідер (pid) на початок тіку: вмирає в цьому ж тіку - у момент загибелі місце №1 ще його. */
  private leaderBeforeTick = 0;
  private bossRetiringAt: number | null = null;
  /** Події «Вожака» цього тіку для всіх гравців: { k: 1 } вийшов, { k: 2, n } переможений. */
  private bossMsgs: { k: number; n?: string }[] = [];
  lastSample: LoadSample | null = null;
  private lastLoadEval = -Infinity;
  /** Когда последний раз добавили бота сверх botTarget (плавный набор до maxBots). */
  private lastBotAddAt = -Infinity;
  private lateSnap = { sum: 0, n: 0 };
  private sampler: ProcessLoadSampler | null = null;

  constructor(
    readonly id: number,
    private readonly rng: Rng,
    private readonly send: SendFn,
    private readonly now: () => number = Date.now,
    private readonly hooks: FlockHooks = {},
    /** Лаг loop і CPU процесу (у тестах підміняється). За замовчуванням міряє сама арена. */
    private readonly loadProbe?: () => Pick<LoadSample, 'loopP99Ms' | 'cpuPct'>,
    readonly mode: ArenaMode = 'normal',
    /** Карта, задана менеджером (чергування карт, «наступна карта» від адміна); без неї - випадкова. */
    mapOverride?: number,
  ) {
    this.createdAt = now();
    this.mapId =
      mapOverride ??
      (mode === 'castles'
        ? C.teamMode.mapId
        : mode === 'snow'
          ? C.snowFight.mapId
          : mode === 'circle'
          ? C.circle.maps[Math.floor(rng() * C.circle.maps.length)]
          : mode === 'maze'
            ? 0
            : pickMapId(rng));
    this.world = new FlockWorld(rng, this.mapId);
    this.world.keepShotEvents = true; // события бросков живут до рассылки (см. FlockWorld.keepShotEvents)
    this.coliseum = this.world.arena ? new ColiseumDirector(this.world, rng) : null;
    this.quests = !isTeamMode(mode) && mode !== 'maze' && hooks.onQuest ? new QuestTracker(hooks.onQuest, this.mapId) : null;
    if (isTeamMode(mode)) {
      this.castle = mode === 'snow' ? new SnowMatch(this.world, rng) : new CastleMatch(this.world, rng, FLOCK_MAPS.find((m) => m.id === this.mapId)?.castleKind ?? 'river');
      this.world.team = this.castle.rules;
    }
    if (mode === 'maze') {
      this.race = new RaceMatch({ course: new MazeCourse(rng), arenaId: id, rng });
      this.race.onBotRemoved = (pid) => {
        this.bots.delete(pid);
        this.world.removePlayer(pid);
      };
    }
    this.monsterTarget =
      C.monsters.min + Math.floor(rng() * (C.monsters.max - C.monsters.min + 1));
    if (mode === 'circle') this.startRound();
    this.thornList = this.world.thorns.map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      mass: t.mass,
    }));
  }

  get humans() {
    return this.sessions.size;
  }

  start() {
    if (this.timer) return;
    // первая оценка нагрузки - через evalMs после старта, а не сразу (холодный старт не повод убирать ботов)
    this.lastLoadEval = this.now();
    if (!this.loadProbe)
      this.sampler = new ProcessLoadSampler(resolveCpuBudgetMs());
    this.nextAt = Date.now() + 1000 / this.rate.hz;
    this.expectedAt = this.nextAt;
    this.schedule();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.sampler?.dispose();
    this.sampler = null;
  }

  private schedule() {
    this.timer = setTimeout(
      () => {
        const late = Math.max(0, Date.now() - this.nextAt);
        const l = this.lateness;
        l.sum += late;
        l.n++;
        if (late > l.max) l.max = late;
        if (late > 50) l.over50++;
        const hz = this.rate.update(late, Date.now());
        this.step();
        const tickMs = 1000 / hz;
        this.nextAt += tickMs;
        // не наздоганяємо відставання пачкою тіків: перегрузка = просто повільніша гра
        if (this.nextAt < Date.now() - tickMs * 2) this.nextAt = Date.now();
        if (this.timer) this.schedule();
      },
      Math.max(0, this.nextAt - Date.now()),
    );
    this.timer.unref?.();
  }

  /** Штатна кількість ботів: botsByHumans (стеля maxBots); у режимі «Звужуване коло» - старі правила. */
  targetBots() {
    if (this.coliseum) return 0; // на «Арені» лише вовки хвиль
    if (this.castle) return this.castle.wantedBots(1) + this.castle.wantedBots(2);
    if (this.race) return Math.max(0, Math.min(C.maze.bots.max, C.race.maxParticipants - this.race.humansRacing()));
    if (this.mode === 'circle') return circleBotsForHumans(this.humans);
    const n = botsForHumans(this.humans);
    if (this.world.snow) return Math.min(n, C.snow.maxBots);
    return this.world.treasure ? Math.min(n, C.treasure.maxBots) : n;
  }

  /** Скільки ботів має грати зараз: штатна кількість, обмежена навантаженням. */
  wantBots() {
    return this.governor.limit(this.targetBots());
  }

  get activeBots() {
    return this.bots.size - this.retiring.size;
  }

  private addBot() {
    const name = pickBotName(
      this.rng,
      [...this.world.players.values()].map((p) => p.name),
    );
    const p = this.world.addPlayer({
      name,
      skin: FESTIVE_SKIN_IDS[Math.floor(this.rng() * FESTIVE_SKIN_IDS.length)],
      bot: true,
    });
    initBot(p, this.rng);
    this.bots.add(p.id);
  }

  private removeBot(id: number) {
    if (id === this.bossId) {
      this.bossId = null;
      this.bossRetiringAt = null;
      this.bossNextAt = this.world.now + this.bossDelay();
    }
    this.world.removePlayer(id);
    this.bots.delete(id);
    this.retiring.delete(id);
    this.botRespawn.delete(id);
  }

  // ---------- «Звужуване коло» ----------
  /** Після розминки раунд "закритий": нових ботів не додаємо, мертві боти не відроджуються (інакше нема "останнього живого"). */
  private circleLocked() {
    return (
      this.mode === 'circle' &&
      this.round !== null &&
      this.roundState === 'running' &&
      !this.round.inWarmup(this.world.now)
    );
  }

  /** Гравцю можна (пере)народитися: не режим, або раунд на розминці / показує підсумки. */
  canRespawnHere() {
    return !this.circleLocked();
  }

  /** Скільки мс до наступного раунду (для підказки «Раунд ще триває»). */
  roundWaitMs() {
    if (!this.round) return 0;
    if (this.roundState === 'ended') return Math.max(0, this.roundEndAt - this.world.now);
    return Math.max(0, this.round.totalMs - this.round.elapsed(this.world.now));
  }

  /** Стан кола для нового клієнта (welcome). */
  circleSnapshot(): CircleMsg | undefined {
    if (this.mode !== 'circle' || !this.round) return undefined;
    return this.round.snapshot(this.world.now);
  }

  private startRound() {
    const w = this.world;
    const m = C.circle.centerMargin;
    const x = m + this.rng() * (C.worldSize - 2 * m);
    const y = m + this.rng() * (C.worldSize - 2 * m);
    this.round = new CircleRound(x, y, w.now);
    this.roundState = 'running';
    w.circle = { x, y, r: C.circle.startRadius };
    // усі живі (люди й боти) народжуються заново всередині кола; мертві люди вернуться кнопкою «Грати знову»
    for (const p of w.players.values()) {
      if (p.monster) continue;
      if (!p.bot && !p.alive) continue;
      w.respawn(p);
    }
    for (const s of this.sessions.values()) {
      s.rewardedThisLife = false;
      s.knownChunks.clear();
      s.knownPlayers.clear();
      s.tmSig = '';
      s.phraseSent.clear();
    }
    this.botRespawn.clear();
  }

  /** До тіку: радіус кола за годинником і повідомлення про нову стадію. */
  private stepRoundPre() {
    const r = this.round;
    if (!r || this.roundState !== 'running') return;
    const now = this.world.now;
    const z = this.world.circle;
    if (z) z.r = r.radiusAt(now);
    const ev = r.nextEvent(now);
    if (ev) this.roundMsgs.push(['cz', ev]);
  }

  /** Після тіку: чи кінець раунду, або чи час стартувати новий. */
  private stepRoundPost() {
    const r = this.round;
    if (!r) return;
    const w = this.world;
    if (this.roundState === 'ended') {
      if (w.now >= this.roundEndAt) this.startRound();
      return;
    }
    if (r.inWarmup(w.now)) return;
    let alive = 0;
    let humansAlive = 0;
    for (const p of w.players.values()) {
      if (!p.alive || p.monster) continue;
      alive++;
      if (!p.bot) humansAlive++;
    }
    const noHumans = this.sessions.size > 0 && humansAlive === 0;
    if (alive <= 1 || noHumans || r.timeUp(w.now)) this.endRound();
  }

  private endRound() {
    const w = this.world;
    this.roundState = 'ended';
    this.roundEndAt = w.now + C.circle.endHoldMs;
    w.circle = null;
    const alive = [...w.players.values()]
      .filter((p) => p.alive && !p.monster)
      .sort((a, b) => b.total - a.total);
    const winner = alive[0] ?? null;
    const top = alive.slice(0, 3).map((p) => ({ name: p.name, mass: Math.round(p.total) }));
    this.lastSummary = { winner: winner ? { name: winner.name, mass: Math.round(winner.total) } : null, top, restartMs: C.circle.endHoldMs };
    for (const s of this.sessions.values()) {
      const p = w.players.get(s.pid);
      const place = p && p.alive ? alive.findIndex((a) => a.id === p.id) + 1 : 0;
      this.roundMsgs.push([
        'ce:' + s.pid,
        {
          ...this.lastSummary,
          you: { place, win: !!winner && winner.id === s.pid, mass: p ? Math.round(p.maxMass) : 0 },
        },
      ]);
      if (winner && winner.id === s.pid && winner.alive) this.hooks.onCircleWin?.(s.userId, s.connKey);
    }
  }

  // ---------- «Лавові чудовиська» ----------
  /** Скільки чудовиськ має бути зараз: лише на карті з лавою, за людьми обмежено (6 людей - не більше 4), 0 під навантаженням. */
  wantMonsters() {
    const M = C.monsters;
    if (!M.enabled || !this.world.lava || this.monstersShed || !this.hasLiveHuman()) return 0;
    let cap = this.monsterTarget;
    for (const [from, limit] of M.capByHumans) {
      if (this.humans >= from) {
        cap = Math.min(cap, limit);
        break;
      }
    }
    return cap;
  }

  private addMonster() {
    const M = C.monsters;
    const p = this.world.addPlayer({
      name: M.name,
      skin: 0,
      bot: true,
      monster: true,
      monsterMass: M.massMin + this.rng() * (M.massMax - M.massMin),
    });
    initMonster(p, this.rng);
    this.monsters.add(p.id);
  }

  private removeMonster(id: number) {
    this.world.removePlayer(id);
    this.monsters.delete(id);
    this.monsterRespawn.delete(id);
  }

  /** Підганяє чудовиськ під потрібну кількість, відроджує вбитих у лаві (через respawnMs) і дає їм подумати. */
  private stepMonsters() {
    const w = this.world;
    if (!C.monsters.enabled || !w.lava) return;
    const want = this.wantMonsters();
    while (this.monsters.size < want) this.addMonster();
    if (this.monsters.size > want) {
      // зайвих (мертвих першими) просто прибираємо: вони живуть у лаві, а не на очах
      const ids = [...this.monsters].sort(
        (a, b) => Number(w.players.get(a)?.alive ?? 0) - Number(w.players.get(b)?.alive ?? 0),
      );
      for (const id of ids) {
        if (this.monsters.size <= want) break;
        this.removeMonster(id);
      }
    }
    for (const id of this.monsters) {
      const p = w.players.get(id);
      if (!p) {
        this.monsters.delete(id);
        continue;
      }
      if (!p.alive) {
        const at = this.monsterRespawn.get(id) ?? w.now + C.monsters.respawnMs;
        this.monsterRespawn.set(id, at);
        if (w.now >= at) {
          this.monsterRespawn.delete(id);
          w.respawn(p);
        }
        continue;
      }
      thinkMonster(w, p, this.rng);
    }
  }

  // ---------- «Снежный Вифлеем»: пастухи ----------
  /** Пост пастуха №i: рівно по колу навколо печери в центрі світу. */
  private shepherdPost(i: number) {
    const S = C.bethlehem.shepherds;
    const a = (i / S.count) * Math.PI * 2 + Math.PI / 4;
    const mid = C.worldSize / 2;
    return { x: mid + Math.cos(a) * S.postRadius, y: mid + Math.sin(a) * S.postRadius };
  }

  /** Пастухів ставимо, поки на арені є жива людина; під навантаженням (monstersShed) прибираємо разом із чудовиськами. */
  private stepShepherds() {
    const w = this.world;
    const S = C.bethlehem.shepherds;
    if (!w.bethlehem || !C.bethlehem.enabled) return;
    const want = this.monstersShed || !this.hasLiveHuman() ? 0 : S.count;
    if (this.shepherds.size > want) {
      for (const id of [...this.shepherds]) {
        w.removePlayer(id);
        this.shepherds.delete(id);
        this.shepherdRespawn.delete(id);
      }
    }
    for (let i = this.shepherds.size; i < want; i++) {
      const post = this.shepherdPost(i);
      const p = w.addPlayer({
        name: S.name,
        skin: 0,
        bot: true,
        monster: true,
        monsterMass: S.mass,
        monsterSkin: SHEPHERD_SKIN,
        at: post,
      });
      initShepherd(p, this.rng, post);
      this.shepherds.add(p.id);
    }
    for (const id of this.shepherds) {
      const p = w.players.get(id);
      if (!p) {
        this.shepherds.delete(id);
        continue;
      }
      if (!p.alive) {
        const at = this.shepherdRespawn.get(id) ?? w.now + S.respawnMs;
        this.shepherdRespawn.set(id, at);
        if (w.now >= at) {
          this.shepherdRespawn.delete(id);
          w.respawn(p);
        }
        continue;
      }
      thinkShepherd(w, p);
    }
  }

  /**
   * Регулятор навантаження для чудовиськ: при високому їх прибирають ПЕРШИМИ (ботів у цю оцінку не чіпаємо), повертають
   * після lowEvalsToReturn спокійних оцінок поспіль, коли боти вже не обмежені. Повертає true, якщо цю оцінку витратили на них.
   */
  private shedMonsters(level: 'low' | 'normal' | 'high'): boolean {
    if (level === 'high' && !this.monstersShed && (this.monsters.size > 0 || this.coliseum)) {
      this.monstersShed = true;
      this.monstersLowStreak = 0;
      return true;
    }
    if (this.monstersShed) {
      if (level === 'low' && this.governor.loadCap === null) {
        if (++this.monstersLowStreak >= C.monsters.lowEvalsToReturn) this.monstersShed = false;
      } else {
        this.monstersLowStreak = 0;
      }
    }
    return false;
  }

  /** Центри й прямокутники огляду живих людей (так само, як у buildState). */
  private humanViews() {
    const w = this.world;
    const out: { x: number; y: number; hx: number; hy: number }[] = [];
    for (const s of this.sessions.values()) {
      const p = w.players.get(s.pid);
      if (!p || !p.alive) continue;
      const cen = w.centroid(p);
      const R = w.viewRadius(p);
      const sa = Math.sqrt(s.aspect);
      out.push({ x: cen.x, y: cen.y, hx: R * sa * 1.15, hy: (R / sa) * 1.15 });
    }
    return out;
  }

  private nearestHumanDist(
    x: number,
    y: number,
    views: { x: number; y: number }[],
  ) {
    let d = Infinity;
    for (const v of views) d = Math.min(d, Math.hypot(v.x - x, v.y - y));
    return d;
  }

  /**
   * Підганяє ботів під потрібну кількість. Зайвих НЕ видаляємо на очах: вони «йдуть» - тікають до найдальшого
   * від людей кута й зникають, коли їх ніхто не бачить (див. retireStep). Спочатку йдуть найменші, а серед
   * рівних - найдальші від людей. Якщо потрібно більше, спершу скасовуємо «відхід», потім додаємо нових.
   */
  syncBots() {
    if (this.race) return this.syncRaceBots();
    if (this.castle) return this.syncTeamBots();
    const want = this.wantBots();
    let active = this.activeBots;
    if (active < want) {
      for (const id of [...this.retiring.keys()]) {
        if (active >= want) break;
        this.retiring.delete(id);
        active++;
      }
      while (active < want && !this.circleLocked()) {
        // понад стартову кількість боти додаються поступово (botRampMs); до неї - одразу
        if (active >= C.botTarget) {
          if (this.now() - this.lastBotAddAt < C.botRampMs) break;
          this.lastBotAddAt = this.now();
        }
        this.addBot();
        active++;
      }
    } else if (active > want) {
      const views = this.humanViews();
      const w = this.world;
      const cands = [...this.bots]
        .filter((id) => !this.retiring.has(id))
        .map((id) => w.players.get(id)!)
        .filter(Boolean)
        .map((p) => {
          const c = w.centroid(p);
          return { p, dist: this.nearestHumanDist(c.x, c.y, views) };
        })
        .sort((a, b) => a.p.total - b.p.total || b.dist - a.dist);
      for (const { p } of cands) {
        if (active <= want) break;
        this.retiring.set(p.id, w.now);
        active--;
      }
    }
  }

  /** «Лабіринт»: боти добивають слоти гонщиків (не більше maze.bots.max і не більше, ніж дозволяє регулятор); додаємо лише в наборі/відліку, зайвих прибираємо одразу. */
  private syncRaceBots() {
    const race = this.race as RaceMatch;
    const want = this.wantBots();
    let have = race.botCount();
    const open = race.phase === 0 || race.phase === 1;
    while (have < want && open && race.racerSlotsFree() > 0) {
      const name = pickBotName(this.rng, [...this.world.players.values()].map((p) => p.name));
      const skin = FESTIVE_SKIN_IDS[Math.floor(this.rng() * FESTIVE_SKIN_IDS.length)];
      const p = this.world.addPlayer({ name, skin, bot: true });
      this.bots.add(p.id);
      race.add(race.newEntrant(p.id, { userId: null, name, skin, botLevel: have % 2 === 0 ? 1 : 2 }));
      have++;
    }
    while (have > want) {
      const bot = [...race.entrants.values()].find((e) => e.bot);
      if (!bot) break;
      race.remove(bot.pid);
      this.bots.delete(bot.pid);
      this.world.removePlayer(bot.pid);
      have--;
    }
  }

  /** Один тік гоночного режиму: регулятор ботів, крок матчу, розрахунок нагороди й розсилка. */
  private stepRaceTick() {
    const t0 = process.hrtime.bigint();
    const race = this.race as RaceMatch;
    const tA = performance.now();
    if (this.now() - this.lastLoadEval >= C.botLoad.evalMs) {
      this.lastLoadEval = this.now();
      this.evaluateLoad();
    } else {
      this.syncBots();
    }
    race.tick(1000 / this.rate.hz);
    const st = race.takeSettlement();
    if (st) this.hooks.onRaceWin?.({ ...st, connKey: this.sessions.get(st.winnerUserId)?.connKey ?? null });
    const tB = performance.now();
    this.phase.world += tB - tA;
    this.broadcastRace();
    this.cpuMs += Number(process.hrtime.bigint() - t0) / 1e6;
    this.ticks++;
  }

  private broadcastRace() {
    const race = this.race as RaceMatch;
    const t0 = performance.now();
    let sentMs = 0;
    const send = (key: string, ev: string, payload: Uint8Array | object) => {
      const ts = performance.now();
      this.send(key, ev, payload);
      sentMs += performance.now() - ts;
      this.packets++;
    };
    const msgs = race.drain();
    const roster = race.rosterDirty ? race.roster() : null;
    race.rosterDirty = false;
    for (const s of this.sessions.values()) {
      const key = s.connKey;
      if (!key) continue;
      if (roster) send(key, 'rp', roster);
      for (const m of msgs) if (m.to === 0 || m.to === s.pid) send(key, m.ev, m.body);
      const state = race.stateFor(s.pid);
      if (state) {
        this.bytesOut += JSON.stringify(state).length;
        send(key, 'rz', state);
      }
    }
    this.phase.send += sentMs;
    this.phase.encode += performance.now() - t0 - sentMs;
  }

  /** «Замки»: боти добивають команди до teamSize; загалом не більше, ніж дозволяє регулятор навантаження; зайвих прибираємо одразу. */
  private syncTeamBots() {
    const cm = this.castle as TeamMatch;
    const want: Record<number, number> = { 1: cm.wantedBots(1), 2: cm.wantedBots(2) };
    const allowed = this.governor.limit(want[1] + want[2]);
    while (want[1] + want[2] > allowed) {
      if (want[1] >= want[2]) want[1]--;
      else want[2]--;
    }
    for (const team of [1, 2]) {
      const have = cm.botsOf(team);
      for (let i = have.length; i < want[team]; i++) this.addTeamBot(team);
      for (let i = have.length - 1; i >= want[team]; i--) this.removeTeamBot(have[i]);
    }
  }

  private addTeamBot(team: number) {
    const cm = this.castle as TeamMatch;
    const name = pickBotName(this.rng, [...this.world.players.values()].map((p) => p.name));
    const p = this.world.addPlayer({ name, skin: cm.botSkin(team), bot: true, team });
    cm.add(p, team, null);
    this.bots.add(p.id);
  }

  private removeTeamBot(id: number) {
    this.castle?.remove(id);
    this.world.removePlayer(id);
    this.bots.delete(id);
  }

  /** Геометрія «Арени» для welcome: одна й та сама для клієнта й сервера. */
  coliseumWelcome() {
    const g = coliseumGeometry();
    const K = C.coliseum;
    return {
      cx: g.cx,
      cy: g.cy,
      r: g.r,
      gates: [...K.gateAngles],
      gateWidth: K.gateWidth,
      pillars: g.pillars,
      stones: g.stones,
      wall: g.wall,
      waves: K.wavesBeforeTiger,
      /** Стріли, що лежать на землі зараз: [id, x, y, мс до зникнення]. */
      arrows: this.world.arrowItemsSnapshot(),
      carry: K.arrows.maxCarry,
    };
  }

  /** Директор хвиль, HUD (`cw`) і розрахунок нагород за тигра. */
  private stepColiseum() {
    const dir = this.coliseum;
    if (!dir) return;
    const w = this.world;
    const res = dir.step(this.sessions.size, this.monstersShed);
    const win = res.tigerDown;
    if (win) this.settleTiger(win);
    this.flushArrowEvents();
    const tg = dir.phase === 3;
    const due = dir.changed || dir.events.length > 0 || w.now - this.coliseumHudAt >= (tg ? 300 : 1000);
    if (!due) return;
    this.coliseumHudAt = w.now;
    dir.changed = false;
    const msg = { ...dir.hud(), ...(dir.events.length ? { e: dir.events.splice(0) } : {}) };
    for (const s of this.sessions.values()) if (s.connKey) this.send(s.connKey, 'cw', msg);
  }

  /** Події стріл (рідкісні окремі повідомлення, без потоку позицій): 'ra' - стріли на землі, 'as' - постріл, 'ah' - влучання, 'ac' - запас гравця. */
  private flushArrowEvents() {
    const w = this.world;
    if (w.arrowAdd.length || w.arrowDel.length) {
      const msg = { a: w.arrowAdd.splice(0), d: w.arrowDel.splice(0) };
      for (const s of this.sessions.values()) if (s.connKey) this.send(s.connKey, 'ra', msg);
    }
    if (w.shotEvents.length) {
      const msg = w.shotEvents.splice(0);
      for (const s of this.sessions.values()) if (s.connKey) this.send(s.connKey, 'as', msg);
    }
    if (w.hitEvents.length) {
      const msg = w.hitEvents.splice(0);
      for (const s of this.sessions.values()) if (s.connKey) this.send(s.connKey, 'ah', msg);
    }
    if (w.carryEvents.size) {
      for (const s of this.sessions.values()) {
        const n = w.carryEvents.get(s.pid);
        if (n !== undefined && s.connKey) this.send(s.connKey, 'ac', { n });
      }
      w.carryEvents.clear();
    }
  }

  /** Нагороди за тигра рахує сервер (БД): тут лише відбір тих, хто бився, був достатньо довго й не AFK. */
  private settleTiger(win: { pid: number; hits: [number, number][] }) {
    const K = C.coliseum.reward;
    const now = this.now();
    const dmg = new Map(win.hits);
    const players: TigerWin['players'] = [];
    for (const s of this.sessions.values()) {
      const d = dmg.get(s.pid) ?? 0;
      let reason: 'noHits' | 'short' | 'afk' | undefined;
      if (d < K.arrowHitsRequired) reason = 'noHits';
      else if (now - s.joinedAt < K.minPresenceMs) reason = 'short';
      else if (now - s.lastInputAt > K.activeWindowMs) reason = 'afk';
      players.push({ userId: s.userId, connKey: s.connKey, hits: d, ...(reason ? { reason } : {}) });
    }
    this.hooks.onTigerDown?.({ winId: `${this.createdAt}:${this.id}:${this.coliseum!.tigerSeq}`, players });
  }

  private bossDelay() {
    const B = C.boss;
    return B.respawnMinMs + this.rng() * (B.respawnMaxMs - B.respawnMinMs);
  }

  /**
   * Вожака дозволено, доки регулятор навантаження не прибрав усіх звичайних ботів: він іде останнім
   * (високе навантаження, ліміт ботів 0 і жодного бота на арені).
   */
  private bossAllowed() {
    if (this.mode !== 'normal' || this.coliseum) return false; // на «Арені» роль Вожака в тигра
    return !(this.governor.loadCap === 0 && this.bots.size === 0);
  }

  /** Маса найкращого ЖИВОГО гравця-людини (0, якщо таких немає). Вожак і боти не рахуються. */
  private bestHumanMass() {
    let best = 0;
    for (const s of this.sessions.values()) {
      const p = this.world.players.get(s.pid);
      if (p && p.alive && !p.boss && p.total > best) best = p.total;
    }
    return best;
  }

  /** Маса появи й стеля Вожака за масою лідера (див. C.boss.leader*Multiplier); лідера нема або він малий - мінімум. */
  private bossMasses(leader: number) {
    const B = C.boss;
    const spawn = Math.min(
      B.maxMass,
      Math.max(B.startMass, leader * B.leaderSpawnMultiplier),
    );
    const ceil = Math.min(
      B.maxMass,
      Math.max(spawn, leader * B.leaderCeilMultiplier),
    );
    return { spawn, ceil };
  }

  private hasLiveHuman() {
    for (const s of this.sessions.values()) {
      const p = this.world.players.get(s.pid);
      if (p && p.alive && !p.paused && s.connKey) return true;
    }
    return false;
  }

  /** До тіку: поява Вожака, його думки, відхід під навантаженням. */
  private stepBossPre() {
    const B = C.boss;
    if (!B.enabled) return;
    const w = this.world;
    if (this.bossNextAt === null)
      this.bossNextAt =
        w.now +
        B.firstSpawnMinMs +
        this.rng() * (B.firstSpawnMaxMs - B.firstSpawnMinMs);
    if (this.bossId === null) {
      if (
        w.now >= this.bossNextAt &&
        this.bossAllowed() &&
        this.hasLiveHuman()
      ) {
        const m = this.bossMasses(this.bestHumanMass());
        this.bossCeilAt = w.now + B.ceilRefreshMs;
        const p = w.addPlayer({
          name: B.name,
          skin: bossSkinForMap(this.mapId),
          bot: true,
          boss: true,
          bossMass: m.spawn,
          bossCeil: m.ceil,
        });
        initBoss(p, this.rng);
        this.bossId = p.id;
        this.bossMsgs.push({ k: 1 });
      }
      return;
    }
    const p = w.players.get(this.bossId);
    if (!p) {
      this.bossId = null;
      return;
    }
    if (!p.alive) return; // загибель обробляє stepBossPost
    if (w.now >= this.bossCeilAt) {
      this.bossCeilAt = w.now + B.ceilRefreshMs;
      p.bossCeil = this.bossMasses(this.bestHumanMass()).ceil;
    }
    if (this.bossRetiringAt === null && !this.bossAllowed())
      this.bossRetiringAt = w.now;
    if (this.bossRetiringAt !== null) this.retireStep(p.id, p);
    else thinkBoss(w, p, this.rng);
  }

  /** Після тіку: Вожака з'їли - повідомлення, прибрати тіло, відродження через boss.respawn*. */
  private stepBossPost() {
    if (this.bossId === null) return;
    const w = this.world;
    if (C.boss.leaderEatMessage.enabled) {
      for (const d of w.deaths) {
        if (d.killerPid === this.bossId && d.pid === this.leaderBeforeTick && d.pid !== 0) {
          this.bossMsgs.push({ k: 3, n: w.players.get(d.pid)?.name ?? '' });
          break;
        }
      }
    }
    for (const d of w.deaths) {
      if (d.pid !== this.bossId) continue;
      // Вожак згорів у лаві - переможця немає, тож без повідомлення «переміг»
      if (d.killerPid !== 0) this.bossMsgs.push({ k: 2, n: w.players.get(d.killerPid)?.name ?? '' });
      for (const s of this.sessions.values()) {
        if (s.pid === d.killerPid && s.userId) {
          this.hooks.onBossKill?.(s.userId, s.connKey);
          this.hooks.onQuest?.(s.userId, s.connKey, [{ kind: 'boss', n: 1, mode: 'add' }], false);
          break;
        }
      }
      this.removeBot(this.bossId);
      return;
    }
  }

  /** Бот, що йде: тікає до найдальшого від людей кута; прибираємо, коли його не видно жодній людині. */
  private retireStep(id: number, p: Player) {
    const w = this.world;
    if (!p.alive) return this.removeBot(id);
    const me = w.centroid(p);
    const views = this.humanViews();
    const r = 4.2 * Math.sqrt(p.total) + 80;
    const hidden = views.every(
      (v) =>
        Math.abs(me.x - v.x) > v.hx * C.botLoad.retireHideFactor + r ||
        Math.abs(me.y - v.y) > v.hy * C.botLoad.retireHideFactor + r,
    );
    const since = w.now - (this.retiring.get(id) ?? this.bossRetiringAt ?? w.now);
    if (hidden || since > C.botLoad.retireMaxMs) return this.removeBot(id);
    if ((w.tickNo + id) % C.botThinkEvery !== 0) return;
    let best = { x: C.worldSize / 2, y: C.worldSize / 2, d: -1 };
    for (const [cx, cy] of [
      [0, 0],
      [C.worldSize, 0],
      [0, C.worldSize],
      [C.worldSize, C.worldSize],
    ]) {
      const d = this.nearestHumanDist(cx, cy, views);
      if (d > best.d) best = { x: cx, y: cy, d };
    }
    p.angle = Math.atan2(best.y - me.y, best.x - me.x);
    p.power = 1;
  }

  /**
   * Раз на botLoad.evalMs: оцінка навантаження (запізнення тіків арени, лаг event loop, CPU процесу) і рішення
   * регулятора. Публічний для тестів з підміненим `loadProbe` і годинником.
   */
  evaluateLoad(nowMs = this.now()) {
    const l = this.lateness;
    const dn = l.n - this.lateSnap.n;
    const lateMs = dn > 0 ? (l.sum - this.lateSnap.sum) / dn : 0;
    this.lateSnap = { sum: l.sum, n: l.n };
    const proc = this.loadProbe
      ? this.loadProbe()
      : (this.sampler?.sample() ?? { loopP99Ms: 0, cpuPct: 0 });
    const sample: LoadSample = { lateMs, ...proc };
    this.lastSample = sample;
    const before = this.governor.loadCap;
    const level = classifyLoad(sample).level;
    if (this.shedMonsters(level)) {
      // высокая нагрузка: убрали орду монстров, ботов в эту оценку не трогаем
      const d: GovernorDecision = {
        at: nowMs,
        level,
        action: 'remove',
        loadCap: this.governor.loadCap,
        reasons: classifyLoad(sample).reasons,
        sample,
      };
      this.decisions.push(d);
      if (this.decisions.length > 20) this.decisions.shift();
      this.syncBots();
      return d;
    }
    const d = this.governor.evaluate(
      sample,
      this.targetBots(),
      this.activeBots,
      nowMs,
    );
    if (d.action !== 'hold' || before !== d.loadCap) {
      this.decisions.push(d);
      if (this.decisions.length > 20) this.decisions.shift();
    }
    this.syncBots();
    return d;
  }

  step() {
    if (this.race) {
      this.stepRaceTick();
      return;
    }
    const t0 = process.hrtime.bigint();
    const w = this.world;
    const tA = performance.now();
    if (this.now() - this.lastLoadEval >= C.botLoad.evalMs) {
      this.lastLoadEval = this.now();
      this.evaluateLoad();
    } else {
      this.syncBots();
    }
    for (const id of this.bots) {
      try {
      const p = w.players.get(id);
      if (!p) continue;
      if (this.castle) {
        this.castle.thinkBot(p);
        continue;
      }
      if (this.retiring.has(id)) {
        this.retireStep(id, p);
        continue;
      }
      if (!p.alive) {
        // раунд «Звужуване коло» після розминки: мертві боти до нового раунду не відроджуються
        if (this.circleLocked()) continue;
        const at = this.botRespawn.get(id) ?? w.now + C.botRespawnMs;
        this.botRespawn.set(id, at);
        if (w.now >= at) {
          this.botRespawn.delete(id);
          w.respawn(p);
        }
        continue;
      }
      thinkBot(w, p, this.rng);
      } catch (e) {
        // помилка в одному боті не валить тік і нікого не видаляє
        this.botErrors++;
        if (this.botErrors <= 3 || this.botErrors % 1000 === 0) console.error(`flock: bot ${id} think failed (${this.botErrors}): ${String(e)}`);
      }
    }
    if (this.coliseum) for (const id of this.coliseum.mobIds()) { const m = w.players.get(id); if (m) thinkMob(w, m); }
    this.stepRoundPre();
    this.stepMonsters();
    this.stepShepherds();
    this.stepBossPre();
    this.leaderBeforeTick = w.leaderPid;
    const tB = performance.now();
    w.tick(1 / this.rate.hz);
    this.castle?.step(1 / this.rate.hz);
    this.stepRoundPost();
    this.stepBossPost();
    this.stepColiseum();
    this.quests?.step(w, this.sessions.values());
    const tC = performance.now();
    this.phase.think += tB - tA;
    this.phase.world += tC - tB;
    this.broadcast();
    w.snowShotEvents.length = 0;
    this.cpuMs += Number(process.hrtime.bigint() - t0) / 1e6;
    this.ticks++;
  }

  private broadcast() {
    const w = this.world;
    const t0 = performance.now();
    let sentMs = 0;
    const send = (key: string, ev: string, payload: Uint8Array | object, reliable?: boolean) => {
      const ts = performance.now();
      this.send(key, ev, payload, reliable);
      sentMs += performance.now() - ts;
      this.packets++;
    };
    this.syncFriends(send);
    // Таблиця лідерів + мінікарта - одна на всіх, кодується раз і рідко (boardEverySec).
    this.prepareShared();
    const castle = this.castle;
    if (castle) castle.collect();
    const cmSend = !!castle && this.ticks % C.teamMode.stateEveryTicks === 0;
    const endInfo = castle?.takeEnd() ?? null;
    const sendBoard = !castle && w.now - this.lastBoardAt >= C.boardEverySec * 1000;
    if (sendBoard) this.lastBoardAt = w.now;
    let boardBuf: Uint8Array | null = null;
    if (sendBoard) {
      const ranked = w.leaderboard(1000);
      // рубіни за 1-е місце - лише найкращому ЖИВОМУ гравцю: Вожак і боти не рахуються, навіть якщо вище
      if (this.mode === 'normal' && !this.coliseum) this.checkTop1(
          [...ranked].filter((r) => !r.bot && !r.boss).sort((a, b) => b.total - b.chestMass - (a.total - a.chestMass))[0],
        );
      boardBuf = encodeBoard({
        top: ranked.slice(0, BOARD_TOP).map((t) => ({
          pid: t.id,
          mass: t.total,
          bot: t.bot || t.boss || undefined,
          // Вожак лишається в топі з короною
          name: t.boss ? `👑 ${t.name}` : t.name,
        })),
        alive: ranked.length,
        // відсортована за масою: місце гравця = індекс його pid (клієнт рахує сам)
        // «Ніч»: мінікарта без чужих позицій (лише власна, її клієнт малює сам)
        map: (w.night ? [] : ranked).map((r) => {
          const c = w.centroid(r);
          return {
            pid: r.id,
            x: Math.min(255, Math.floor((c.x / C.worldSize) * 256)),
            y: Math.min(255, Math.floor((c.y / C.worldSize) * 256)),
            size: Math.min(255, Math.round(Math.sqrt(r.total) * 4)),
          };
        }),
      });
    }
    // «Зорепад»: події (старт / зірка з'явилась / з'їдена) - одним малим повідомленням усім, без потоку позицій.
    const starMsg = w.starEvents.length ? { e: w.starEvents } : null;
    // «Цукерковий дощ»: нові цукерки (місця падіння й час до удару) одним повідомленням
    const candyRainMsg = w.candyRainEvents.length ? { e: w.candyRainEvents } : null;
    // «Дощ»: старт одним повідомленням (тривалість, підсихання, калюжі); далі клієнти рахують час самі
    const rainMsg = w.rainEvents.length ? w.rainEvents[0] : null;
    // «Вітер»: попередження й початок одним повідомленням (напрям, до початку, тривалість)
    const windMsg = w.windEvents.length ? w.windEvents[0] : null;
    // «Ножиці»: усім - анімація хвилі; клієнт сам вирішує, чи він серед постраждалих
    const scissorsMsgs = w.scissorsEvents.map((e) => ({
      x: e.x,
      y: e.y,
      r: e.r,
      t: e.taker,
      v: e.victims,
      g: e.gain,
    }));
    // лава: клітини, що згоріли (одне мале повідомлення всім; клієнт малює «згоріла» лише у видимому)
    const lavaMsg = w.lavaEvents.length ? { e: w.lavaEvents } : null;
    // «Небо»: клітини, що впали (анімація «сорвался»), і синхронізація годинника хмар + хто з «Крильцями» (раз на syncMs або при зміні)
    const fallMsg = w.fallEvents.length ? { e: w.fallEvents } : null;
    let skyMsg: { t: number; w: number[] } | null = null;
    if (w.sky) {
      const wingPids: number[] = [];
      for (const pl of w.players.values()) if (pl.alive && w.hasEffect(pl, 'wings')) wingPids.push(pl.id);
      const key = wingPids.join(',');
      if (key !== this.skyWingsKey || w.now - this.skySyncAt >= C.sky.syncMs) {
        this.skyWingsKey = key;
        this.skySyncAt = w.now;
        skyMsg = { t: Math.round(w.now), w: wingPids };
      }
    }
    // «Снежная деревня»: изменения сетки снега пачкой раз в syncMs; снежки на земле, броски и попадания - малыми сообщениями
    let snowDelta: { c: number[] } | null = null;
    if (w.snow && w.snow.hasDirty() && w.now - this.snowSyncAt >= C.snow.syncMs) {
      this.snowSyncAt = w.now;
      snowDelta = { c: w.snow.drain() };
    }
    const sbItemsMsg = w.snowItemAdd.length || w.snowItemDel.length ? { a: w.snowItemAdd, d: w.snowItemDel } : null;
    const sbShotsMsg = w.snowShotEvents.length ? w.snowShotEvents : null;
    const sbHitsMsg = w.snowHitEvents.length ? w.snowHitEvents : null;
    const revived = new Set(w.reviveEvents);
    const bossMsgs = this.bossMsgs;
    for (const s of this.sessions.values()) {
      const key = s.connKey;
      if (!key) continue; // у паузі: нікуди слати
      if (s.pausedUntil !== null) continue; // клієнт «пішов» (згорнув застосунок): зайвих даних не шлемо, повний знімок прийде з `back`
      const p = w.players.get(s.pid);
      if (!p) continue;
      // рекорди дня й серія першого місця не враховують масу зі скринь («Острів скарбів»)
      const mm = Math.round(Math.max(0, p.maxMass - p.chestMass));
      if (
        mm > s.massReported &&
        w.now - s.massReportedAt >= C.dailyRecords.writeThrottleMs
      ) {
        s.massReported = mm;
        s.massReportedAt = w.now;
        if (this.mode === 'normal' && !this.coliseum) this.hooks.onMass?.(s.userId, mm);
      }
      if (castle) {
        if (cmSend) send(key, 'cm', this.castleStateFor(s, castle));
        if (endInfo) send(key, 'te', { ...endInfo.summary, you: { team: castle.teamOf(s.pid), pid: s.pid } });
      }
      if (starMsg) send(key, 'z', starMsg);
      if (candyRainMsg) send(key, 'cr', candyRainMsg);
      if (rainMsg) send(key, 'rn', rainMsg);
      if (windMsg) send(key, 'wd', windMsg);
      if (lavaMsg) send(key, 'lv', lavaMsg);
      if (fallMsg) send(key, 'fl', fallMsg);
      if (snowDelta) send(key, 'sn', snowDelta);
      if (sbItemsMsg) send(key, 'sba', sbItemsMsg);
      if (sbShotsMsg) send(key, 'sbs', sbShotsMsg);
      if (sbHitsMsg) send(key, 'sbh', sbHitsMsg);
      const sbCarry = w.snowCarryEvents.get(s.pid);
      if (sbCarry !== undefined) send(key, 'sbc', { n: sbCarry });
      // «Острів скарбів»: підказка «Міст не витримає» лише тому, чию клітину відштовхнуло
      if (w.bridgeHints.length && w.bridgeHints.includes(s.pid)) send(key, 'br', {});
      if (skyMsg) send(key, 'sy', skyMsg);
      for (const m of scissorsMsgs) send(key, 'sc', m);
      // «Хрест»: «Друге життя» - лише самому гравцеві
      if (revived.has(s.pid)) send(key, 'rv', {});
      for (const m of bossMsgs) send(key, 'bm', m);
      for (const [ev, body] of this.roundMsgs) {
        // 'ce:<pid>' - личный итог раунда (только этому игроку)
        if (ev.startsWith('ce:')) {
          if (Number(ev.slice(3)) === s.pid) send(key, 'ce', body);
        } else send(key, ev, body);
      }
      if (!p.alive && !s.deadSent) {
        s.deadSent = true;
        send(key, 'd', {
          survivedMs: Math.round(p.diedAt - p.spawnedAt),
          maxMass: Math.round(p.maxMass),
          kills: p.kills,
          killed: p.killed,
          topMs: Math.round(p.topMs),
          killer: w.players.get(p.killerPid)?.name ?? null,
          burned: p.burned || undefined,
          fell: p.fell || undefined,
          swept: p.swept || undefined,
          iced: p.iced || undefined,
          shark: p.shark || undefined,
          kp: p.killerPid > 0 ? p.killerPid : undefined,
          kb: w.players.get(p.killerPid)?.boss || undefined,
          zone: p.zoneDeath || undefined,
        });
        if (this.mode === 'normal' && !this.coliseum) this.hooks.onMass?.(s.userId, Math.max(0, p.maxMass - p.chestMass));
        this.hooks.onDeath?.(s.userId, {
          maxMass: p.maxMass,
          kills: p.kills,
          topMs: p.topMs,
        });
      }
      // загиблому ще deathViewMs шлемо світ навколо місця загибелі (анімація смерті на клієнті); сервер нічого не чекає
      if (!p.alive && (!s.lastCen || w.now - p.diedAt > C.deathViewMs)) continue;
      const st = this.buildState(s, p);
      const buf = encodeState(st);
      this.bytesOut += buf.length;
      // новые игроки (скин, имя) уходят в кадре один раз: такой кадр не теряем
      send(key, 's', buf, st.players.length > 0);
      this.sendPhrases(s, key, send);
      if (boardBuf) {
        this.bytesOut += boardBuf.length;
        send(key, 'l', boardBuf);
      }
    }
    if (castle && cmSend) castle.drain();
    if (castle && endInfo) {
      this.hooks.onTeamMatchEnd?.({
        ...endInfo.settlement,
        players: endInfo.settlement.players.map((pl) => ({ ...pl, connKey: this.sessions.get(pl.userId)?.connKey ?? null })),
      });
    }
    this.bossMsgs = [];
    this.roundMsgs = [];
    this.phase.send += sentMs;
    this.phase.encode += performance.now() - t0 - sentMs;
  }

  /**
   * `cm` для клиента. Состав команд `tm` (pid -> сторона) почти не меняется, но занимал ~40% каждого сообщения (5 раз в секунду
   * каждому). Шлём его, когда состав изменился, клиент его ещё не видел (вход/возврат) и раз в TM_REFRESH_MS на случай потери.
   * Совместимо со старым клиентом: он делает `tm ?? []` и только дописывает команды в карту, не стирая прежние.
   */
  private castleStateFor(s: Session, castle: NonNullable<Arena['castle']>): object {
    const st = castle.state(s.pid) as { tm?: [number, number][] };
    const tm = st.tm;
    if (!tm) return st;
    let sig = '';
    for (let i = 0; i < tm.length; i++) sig += `${tm[i][0]}:${tm[i][1]},`;
    const now = this.now();
    if (sig === s.tmSig && now - s.tmSentAt < TM_REFRESH_MS) {
      delete st.tm;
    } else {
      s.tmSig = sig;
      s.tmSentAt = now;
    }
    return st;
  }

  /**
   * Подсветка друзей: раз в `friends.syncEverySec` каждому игроку шлём список pid его друзей на этой арене (`fr`), но только
   * если список изменился. Цена - O(min(друзей, игроков арены)) на игрока, без БД; у игроков без друзей - один пустой цикл.
   * Сам pid друга ничего не раскрывает: имя и позицию клиент и так получает штатно (имя в состоянии, позицию - с мини-карты).
   */
  private syncFriends(send: (key: string, ev: string, payload: object) => void) {
    const getIds = this.hooks.getFriendIds;
    if (!getIds) return;
    const nowMs = this.world.now;
    if (nowMs - this.lastFriendsAt < C.friends.syncEverySec * 1000) return;
    this.lastFriendsAt = nowMs;
    for (const s of this.sessions.values()) {
      if (!s.connKey) continue;
      const ids = getIds(s.userId);
      if (!ids) continue; // кэш друзей ещё грузится: оставляем, что клиент уже знает
      const pids: number[] = [];
      if (ids.size > 0) {
        if (ids.size <= this.sessions.size) {
          for (const id of ids) {
            const o = this.sessions.get(id);
            if (o) pids.push(o.pid);
          }
        } else {
          for (const o of this.sessions.values()) if (o !== s && ids.has(o.userId)) pids.push(o.pid);
        }
        pids.sort((a, b) => a - b);
      }
      const key = pids.join(',');
      if (key === s.friendsSent) continue;
      s.friendsSent = key;
      send(s.connKey, 'fr', { p: pids });
    }
  }

  /** 1-ше місце + маса від порога + ще не нагороджений у цьому житті -> хук (рубіни нараховує лише сервер). */
  private checkTop1(first: Player | undefined) {
    if (!first) return;
    for (const s of this.sessions.values()) {
      if (s.pid !== first.id) continue;
      // завдання «1-ше місце з масою N» (поріг у пулі завдань, не залежить від порога рубінів)
      // масу зі скринь («Острів скарбів») не рахуємо: ні в завдання, ні в рубіни за 1-ше місце
      const honest = first.total - first.chestMass;
      if (first.alive && !first.paused && s.connKey) this.hooks.onQuest?.(s.userId, s.connKey, [{ kind: 'top1', n: honest, mode: 'max' }], false);
      if (honest < C.rubies.top1MassThreshold) return;
      if (s.rewardedThisLife || !s.connKey || !first.alive) return;
      s.rewardedThisLife = true;
      this.hooks.onTop1?.(s.userId, s.connKey);
      return;
    }
  }

  /** Прапорці ефектів гравців і списки кущів / кинутої маси / бонусів - одноразово на тік. */
  private prepareShared() {
    const w = this.world;
    const sh = this.shared;
    sh.fx.clear();
    sh.phrases = 0;
    for (const o of w.players.values()) {
      if (!o.alive) continue;
      if (o.phrase && o.phrase.until > w.now) sh.phrases++;
      let fx = 0;
      if (w.isShielded(o)) fx |= FX_SHIELD;
      if (w.isGhost(o)) fx |= FX_GHOST;
      if (w.now < o.frozenUntil) fx |= FX_FROZEN;
      if (o.paused) fx |= FX_PAUSED;
      if (w.hasEffect(o, 'speed')) fx |= FX_SPEED;
      if (o.sprinting) fx |= FX_SPRINT;
      if (w.hasEffect(o, 'magnet')) fx |= FX_MAGNET;
      if (w.hasEffect(o, 'pipe')) fx |= FX_PIPE;
      sh.fx.set(o.id, fx);
    }
    // списки переиспользуем (без новых массивов на каждый тик)
    sh.blobs.length = 0;
    for (const b of w.blobs) sh.blobs.push({ id: b.id, x: b.x, y: b.y });
    sh.bonuses.length = 0;
    for (const b of w.bonuses)
      sh.bonuses.push({
        id: b.id,
        kind: BONUS_CODE.indexOf(b.kind),
        x: b.x,
        y: b.y,
      });
  }

  /**
   * Фрази гравців, яких цей клієнт бачить (після buildState `tmpSeen` = видимі pid): нова або змінена - подією `q`,
   * скинута - `q` з id 0. Хто вийшов із зони - забуваємо, тож при поверненні фраза прийде знову.
   */
  private sendPhrases(
    s: Session,
    key: string,
    send: (key: string, ev: string, payload: object) => void,
  ) {
    const w = this.world;
    const seen = this.tmpSeen;
    if (this.shared.phrases === 0 && s.phraseSent.size === 0) return;
    for (const pid of s.phraseSent.keys()) if (!seen.has(pid)) s.phraseSent.delete(pid);
    for (const pid of seen) {
      const o = w.players.get(pid);
      if (!o) continue;
      const cur = o.phrase && o.phrase.until > w.now ? o.phrase : null;
      const prev = s.phraseSent.get(pid);
      if (cur === (prev ?? null)) continue;
      if (cur) {
        s.phraseSent.set(pid, cur);
        // свій текст - окремою подією `qt` (старі клієнти її ігнорують); готова фраза - як і раніше `q`
        if (cur.text !== undefined) send(key, 'qt', { p: pid, x: cur.text, t: Math.round(cur.until) });
        else send(key, 'q', { p: pid, i: cur.id, t: Math.round(cur.until) });
      } else {
        s.phraseSent.delete(pid);
        // сплила сама - клієнт погасить її за часом; шлемо скидання, лише якщо її зняли раніше строку (смерть / народження)
        if (prev && prev.until > w.now) send(key, 'q', { p: pid, i: 0, t: 0 });
      }
    }
  }

  private buildState(s: Session, p: Player): StateInput {
    const w = this.world;
    let cen = w.centroid(p);
    let R = w.viewRadius(p);
    if (p.alive) s.lastCen = { x: cen.x, y: cen.y, r: R };
    else if (s.lastCen) {
      cen = { x: s.lastCen.x, y: s.lastCen.y, mass: 0 };
      R = s.lastCen.r;
    }
    // область видимості - прямокутник тієї ж площі, що й квадрат R×R, під форму екрана клієнта
    const sa = Math.sqrt(s.aspect);
    let hx = R * sa * 1.15;
    let hy = (R / sa) * 1.15;
    // «Ніч»: шлемо лише те, що в радіусі світла (+запас); Вожак - ще на bossHalo далі (його слабкий ореол)
    const night = w.night;
    const lightR = night ? w.lightRadius(p) * C.night.sendMargin : 0;
    if (night) {
      hx = Math.min(hx, lightR);
      hy = Math.min(hy, lightR);
    }

    // чанки в зоні видимості (+ поле, щоб їжа не "спалахувала" на краю)
    const cs = C.chunkSize;
    const pad = cs * 0.5;
    const x0 = Math.max(0, Math.floor((cen.x - hx - pad) / cs));
    const x1 = Math.min(
      CHUNKS_PER_SIDE - 1,
      Math.floor((cen.x + hx + pad) / cs),
    );
    const y0 = Math.max(0, Math.floor((cen.y - hy - pad) / cs));
    const y1 = Math.min(
      CHUNKS_PER_SIDE - 1,
      Math.floor((cen.y + hy + pad) / cs),
    );
    const want = this.tmpWant;
    want.clear();
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) want.add(cy * CHUNKS_PER_SIDE + cx);

    const forgetChunks: number[] = [];
    for (const idx of s.knownChunks) if (!want.has(idx)) forgetChunks.push(idx);
    for (const idx of forgetChunks) s.knownChunks.delete(idx);
    const chunks: StateInput['chunks'] = [];
    for (const idx of want) {
      if (s.knownChunks.has(idx)) continue;
      s.knownChunks.add(idx);
      chunks.push({ idx, foods: [...w.foodChunks[idx].values()] });
    }
    const fresh = this.tmpFresh;
    fresh.clear();
    for (const c of chunks) fresh.add(c.idx);
    const foodEvents: StateInput['foodEvents'] = [];
    for (const e of w.foodEvents) {
      if (!s.knownChunks.has(e.chunk) && !s.knownChunks.has(e.oldChunk))
        continue;
      // щойно надіслані повним знімком чанки вже містять поточний стан
      if (fresh.has(e.chunk)) continue;
      foodEvents.push({
        op: e.op,
        id: e.food.id,
        x: e.food.x,
        y: e.food.y,
        kind: e.food.kind,
      });
    }

    const cells: StateInput['cells'] = [];
    const seenPids = this.tmpSeen;
    seenPids.clear();
    const castle = this.castle;
    const vteam = castle ? castle.teamOf(p.id) : 0;
    w.queryCells(cen.x, cen.y, Math.max(hx, hy) + (night ? C.night.bossHalo : 0), (c) => {
      const o = w.players.get(c.pid);
      if (!o || !o.alive) return;
      if (castle && c.pid !== p.id && castle.hiddenFrom(vteam, c.pid)) return;
      if (night) {
        if (Math.hypot(c.x - cen.x, c.y - cen.y) > lightR + (o.boss ? C.night.bossHalo : 0)) return;
      } else if (Math.abs(c.x - cen.x) > hx || Math.abs(c.y - cen.y) > hy) return;
      const fx = this.shared.fx.get(c.pid) ?? 0;
      cells.push({ id: c.id, pid: c.pid, x: c.x, y: c.y, mass: c.mass, fx });
      seenPids.add(c.pid);
    });
    // власні клітини завжди
    const have = this.tmpHave;
    have.clear();
    for (const c of cells) have.add(c.id);
    for (const c of p.cells) {
      if (!have.has(c.id)) {
        cells.push({
          id: c.id,
          pid: c.pid,
          x: c.x,
          y: c.y,
          mass: c.mass,
          fx: 0,
        });
      }
    }
    seenPids.add(p.id);
    const players: StateInput['players'] = [];
    for (const pid of seenPids) {
      if (s.knownPlayers.has(pid)) continue;
      const o = w.players.get(pid);
      if (!o) continue;
      s.knownPlayers.add(pid);
      players.push({
        pid,
        skin: o.skin,
        artifact: o.artifact,
        bot: o.bot,
        name: o.name,
      });
    }

    const inView = (x: number, y: number) =>
      night ? Math.hypot(x - cen.x, y - cen.y) <= lightR : Math.abs(x - cen.x) <= hx && Math.abs(y - cen.y) <= hy;
    const pausedInView: StateInput['paused'] = [];
    const nowMs = this.now();
    for (const o of this.sessions.values()) {
      if (o.pausedUntil !== null && seenPids.has(o.pid)) {
        pausedInView.push({
          pid: o.pid,
          remainingMs: Math.max(0, o.pausedUntil - nowMs),
        });
      }
    }
    const effects: StateInput['effects'] = [];
    for (const k of BONUS_KINDS) {
      const until = p.effects[k] ?? 0;
      if (until > w.now)
        effects.push({
          kind: BONUS_CODE.indexOf(k),
          remainingMs: until - w.now,
        });
    }
    // заморожений бачить таймер до кінця заморозки; людина - залишок розгону на старті
    if (w.now < p.frozenUntil)
      effects.push({
        kind: BONUS_CODE.indexOf('freeze'),
        remainingMs: p.frozenUntil - w.now,
      });
    // «Ніч»: заряд світла від їжі - псевдо-ефект (remainingMs = заряд x 100; пакет кодує з точністю 100 мс)
    if (night && p.light >= 0.5)
      effects.push({ kind: BONUS_CODE.indexOf('light'), remainingMs: Math.round(p.light * 100) });
    const boostLeft = w.spawnBoostLeftMs(p);
    if (boostLeft > 0)
      effects.push({
        kind: BONUS_CODE.indexOf('boost'),
        remainingMs: boostLeft,
      });
    return {
      // час сервера (мс): за ним клієнт інтерполює, тож зміна частоти (запобіжник) для нього прозора
      tick: Math.round(w.now),
      alive: true,
      total: p.total,
      selfPid: p.id,
      effects,
      forgetChunks,
      chunks,
      foodEvents,
      players,
      cells,
      thorns: s.thornsInState
        ? this.thornList.filter((t) => inView(t.x, t.y))
        : [],
      blobs: this.shared.blobs.filter((b) => inView(b.x, b.y)),
      bonuses: this.shared.bonuses.filter((b) => inView(b.x, b.y)),
      paused: pausedInView,
    };
  }
}

export interface JoinOptions {
  /** Надітий артефакт (перевірений сервером за БД; 0/немає - нічого). */
  artifact?: number;
  /** Токен відновлення з попереднього `welcome`. */
  resume?: string;
  /** Лише відновлення: якщо сесії вже нема - не створювати нову овечку, а повернути `expired` (клієнт покаже лобі). */
  resumeOnly?: boolean;
  /** Клієнт старої версії: кущі в кожному пакеті стану (нові отримують їх один раз у `welcome`). */
  legacyThorns?: boolean;
  /** Арена з посилання-запрошення. Немає такої (закрита) - заходимо в доступну без жодних повідомлень. */
  arena?: number;
  /** Режим арени: без поля - звичайна; circle - «Звужуване коло» (окрема арена). */
  mode?: ArenaMode;
  /** «Замки»: обрана сторона (1 - вівці, 2 - вовки). */
  team?: number;
  /** «Замки»: обрана карта (id з FLOCK_CONFIG.teamMode.mapIds); діє лише коли матчу ще нема (інакше грають на карті матчу). */
  castleMap?: number;
}

export interface JoinResult {
  ok: boolean;
  error?: 'full' | 'busy' | 'expired' | 'round_running' | 'castles_off' | 'maze_off' | 'team_full' | 'team_unbalanced' | 'bad_team';
  /** Для round_running: скільки мс чекати нового раунду. */
  waitMs?: number;
  pid?: number;
  arenaId?: number;
  humans?: number;
  /** Токен для відновлення сесії після вильоту. */
  token?: string;
  /** Кущі арени (один раз при вході; далі не змінюються). */
  thorns?: { id: number; x: number; y: number; mass: number }[];
  /** Вид карти арени (FLOCK_MAPS). */
  mapId?: number;
  /** Вигляд кущів карти (FLOCK_MAPS[].thornStyle). */
  thornStyle?: ThornStyle;
  /** Річка лави карти «Вулкан» (y0, y1 і мости по x). */
  lava?: { y0: number; y1: number; bridges: { x0: number; x1: number }[] };
  /** Карта «Небо»: час світу на момент входу (мс) і хмари [cx, cy, hx, hy, ax, ay, px, py, fx, fy] (клієнт рахує положення за формулою). */
  sky?: { t: number; c: number[][]; syncMs: number; grace: number; wings: number };
  /** «Арена»: коло, ворота, колони й камні (клієнт малює з цього; сервер рахує по тому ж колу). */
  coliseum?: ReturnType<Arena['coliseumWelcome']>;
  /** «Цукеркова країна»: зони карамелі (p - калюжі, s - липка карамель: [x, y, r]) і частка уповільнення (pf, sf); без поля - інша карта. */
  candy?: ReturnType<typeof candyWelcome>;
  /** «Зимовий мороз»: каток { x, y, r } і параметри тріщин (maxSec, minSec, mh, rec); без поля - інша карта. */
  ice?: { x: number; y: number; r: number; maxSec: number; minSec: number; mh: number; rec: number };
  /** «Острів скарбів»: { cx, cy, r, y0, y1, b: мости [x0, x1][], maxMass, shark, shore }; без поля - інша карта. */
  treasure?: ReturnType<FlockWorld['treasureSnapshot']>;
  /** «Снежная деревня»: сетка снега ({ g, n, lv, ms, d }), снежки на земле, запас и дальность броска; без поля - другая карта. */
  snow?: ReturnType<FlockWorld['snowSnapshot']>;
  /** «Рождественская история»: геометрия и лёд. */
  valley?: ValleyCfg;
  /** Зірки «Зорепаду», що вже падають або лежать (для того, хто зайшов посеред події). */
  stars?: { id: number; x: number; y: number; fall: number }[];
  /** «Дощ» на момент входу (l - лишилось дощу, y - підсихання після нього, d - повне підсихання, p - калюжі). */
  /** Режим арени і стан кола «Звужуване коло» на момент входу (hold/shrink - що лишилось). */
  mode?: ArenaMode;
  /** Карта «Ніч» (темно, світло гравця). */
  night?: boolean;
  circle?: CircleMsg;
  /** «Замки»: твоя команда й геометрія карти. */
  castle?: ReturnType<TeamMatch['welcome']>;
  /** «Лабіринт»: усе для клієнта (фаза, seed, формули, склад учасників); без поля - інший режим. */
  race?: ReturnType<RaceMatch['welcome']>;
  rain?: { l: number; y: number; d: number; p: [number, number, number, number][] };
  /** «Вітер» на момент входу: a - напрям (рад), w - мс до початку (0 - уже дме), l - скільки лишилось сносу. */
  wind?: { a: number; w: number; l: number };
  /** Серія днів на 1-му місці: p - pid держателя на цій арені (0 - його тут нема), d - днів поспіль. Без поля - серії нема. */
  streak?: { p: number; d: number };
  /** Продовжили ту саму овечку (масу, частини, позицію, статистику). */
  resumed?: boolean;
  /** Клієнт прислав токен, але сесія вже завершилась: звичайний вхід. */
  resumeFailed?: boolean;
}

const newToken = () => randomBytes(16).toString('hex');

/**
 * Менеджер арен "Отари". Арена існує, лише поки в ній є живі гравці:
 * без людей світ повністю знищується (боти "засинають", пам'ять і CPU звільняються).
 *
 * Сесія гравця живе за userId і не прив'язана до сокета: при розриві (не явному виході)
 * овечка лишається на арені в паузі `resumePauseMs`, місце в ліміті за нею зарезервоване.
 */
export type SayOutcome = { ok: true } | { ok: false; reason: SayReject | 'disabled' | 'muted' | 'rate' | 'gone' };

export class FlockManager {
  private readonly arenas = new Map<number, Arena>();
  /** Сесія за поточним сокетом (у паузі запису немає). */
  private readonly byConn = new Map<string, Session>();
  private readonly byUser = new Map<string, Session>();
  private nextArenaId = 1;
  /** Чергування карт: остання вибрана звичайною ареною і карта, яку адмін призначив наступній. */
  private lastMapId = -1;
  private forcedNextMap: number | null = null;
  /** Заглушені гравці (userId -> до коли, годинник менеджера); без БД. */
  private readonly mutes = new Map<string, { until: number; name: string }>();
  /** Останні свої тексти (пам'ять процесу, не БД). */
  private readonly sayLog: { at: number; userId: string; name: string; text: string }[] = [];
  private sweeper: NodeJS.Timeout | null = null;

  constructor(
    private readonly send: SendFn,
    private readonly rng: Rng = Math.random,
    private readonly now: () => number = Date.now,
    private readonly hooks: FlockHooks = {},
    private readonly opts: {
      /** Лаг loop и CPU процесса вместо реального замера (тесты). */
      loadProbe?: () => Pick<LoadSample, 'loopP99Ms' | 'cpuPct'>;
    } = {},
  ) {
    this.sweeper = setInterval(() => this.sweep(), 1000);
    this.sweeper.unref?.();
  }

  join(
    connKey: string,
    userId: string,
    name: string,
    skin: number,
    opts: JoinOptions = {},
  ): JoinResult {
    let sameConn = this.byConn.get(connKey);
    // перерождення в арені, чия карта вже просрочена/закрита адміном (або вибрана інша карта): нове життя починається на новій карті,
    // а не в старій арені (інакше «Арена», вибрана адміном, ніколи не з'являлась би для того, хто грає раз за разом)
    if (sameConn && sameConn.arena.mode === 'normal' && (opts.mode ?? 'normal') === 'normal' && this.mapExpired(sameConn.arena)) {
      const dead = sameConn.arena.world.players.get(sameConn.pid);
      if (dead && !dead.alive) {
        this.removeSession(sameConn);
        sameConn = undefined;
      }
    }
    if (sameConn?.arena.race) return this.joined(sameConn);
    if (sameConn) {
      // повторний вхід з того ж сокета = переродження
      const p = sameConn.arena.world.players.get(sameConn.pid);
      if (p && !p.alive && !sameConn.arena.canRespawnHere()) {
        // «Звужуване коло»: поки раунд іде, мертвий чекає наступного
        return { ok: false, error: 'round_running', waitMs: sameConn.arena.roundWaitMs() };
      }
      if (p && !p.alive) {
        sameConn.arena.world.setArtifact(p, opts.artifact ?? 0);
        // скін, обраний у лобі після смерті, діє на новому житті (раніше лишався скін минулого життя)
        sameConn.arena.world.setSkin(p, skin);
        // другие зрители уже получили этого игрока (со старым скином) в players[] - пошлём заново, иначе у них останется старый скин
        for (const v of sameConn.arena.sessions.values()) v.knownPlayers.delete(sameConn.pid);
        sameConn.arena.world.respawn(p);
        sameConn.deadSent = false;
        sameConn.rewardedThisLife = false;
        sameConn.knownChunks.clear();
        sameConn.knownPlayers.clear();
        sameConn.tmSig = '';
        sameConn.phraseSent.clear();
        sameConn.lastInputAt = this.now();
      }
      return this.joined(sameConn);
    }

    const prev = this.byUser.get(userId);
    let resumeFailed = false;
    if (opts.resume) {
      if (prev && prev.token === opts.resume) return this.resume(prev, connKey);
      resumeFailed = true;
      if (opts.resumeOnly) return { ok: false, error: 'expired', resumeFailed };
    }
    // явний новий вхід (або токен не підійшов): стара сесія цього користувача (вкладка/пауза) закривається
    if (prev) this.removeSession(prev);

    const mode = opts.mode ?? 'normal';
    const team = opts.team ?? 0;
    if (isTeamMode(mode)) {
      if (!(mode === 'snow' ? C.snowFight.enabled : C.teamMode.enabled)) return { ok: false, error: 'castles_off', resumeFailed };
      if (team !== 1 && team !== 2) return { ok: false, error: 'bad_team', resumeFailed };
      const live = mode === 'snow' ? this.snowArena() : this.castlesArena();
      const verdict = live?.castle?.canJoin(team) ?? 'ok';
      if (verdict !== 'ok') return { ok: false, error: verdict, resumeFailed };
    }
    if (mode === 'maze' && (!C.maze.enabled || !C.race.enabled)) return { ok: false, error: 'maze_off', resumeFailed };
    const arena = this.pickArena(opts.arena, mode, opts.castleMap);
    if (!arena) return { ok: false, error: 'full', resumeFailed };
    const player = arena.world.addPlayer({
      name: name.slice(0, 24) || 'Овечка',
      skin,
      artifact: isTeamMode(mode) || mode === 'maze' ? 0 : opts.artifact,
      ...(isTeamMode(mode) ? { team } : {}),
    });
    arena.castle?.add(player, team, userId);
    arena.race?.add(arena.race.newEntrant(player.id, { userId, name: player.name, skin }));
    const session: Session = {
      connKey,
      token: newToken(),
      pausedUntil: null,
      userId,
      pid: player.id,
      arena,
      knownChunks: new Set(),
      knownPlayers: new Set(),
      tmSig: '',
      tmSentAt: 0,
      lastInputAt: this.now(),
      joinedAt: this.now(),
      inputWindowStart: this.now(),
      inputCount: 0,
      deadSent: false,
      lastCen: null,
      aspect: 1,
      rewardedThisLife: false,
      massReportedAt: 0,
      massReported: 0,
      thornsInState: opts.legacyThorns === true,
      lastPhraseAt: -Infinity,
      lastCustomAt: -Infinity,
      customTimes: [],
      phraseSent: new Map(),
      friendsSent: '',
    };
    arena.sessions.set(userId, session);
    this.byConn.set(connKey, session);
    this.byUser.set(userId, session);
    arena.syncBots();
    arena.start();
    if (this.hooks.getStreak?.()?.userId === userId) this.pushStreak(arena);
    this.pushJoined(arena, session, player.name, skin);
    return { ...this.joined(session), resumeFailed };
  }

  private castlesArena() {
    for (const a of this.arenas.values()) if (a.mode === 'castles') return a;
    return undefined;
  }

  private snowArena() {
    for (const a of this.arenas.values()) if (a.mode === 'snow') return a;
    return undefined;
  }

  /** Лобі режиму «Снежки»: скільки людей на кожній стороні (HTTP, до входу). */
  snowLobby() {
    const c = this.snowArena()?.castle;
    return {
      enabled: C.snowFight.enabled,
      ...(c?.lobby() ?? { sheep: 0, wolves: 0, phase: 0, leftMs: 0 }),
      map: C.snowFight.mapId,
      maps: [C.snowFight.mapId],
      teamSize: C.snowFight.teamSize,
      maxTeamSize: C.snowFight.maxTeamSize,
    };
  }

  /** Лобі режиму «Замки»: скільки людей на кожній стороні (HTTP, до входу). */
  castlesLobby() {
    const c = this.castlesArena()?.castle;
    const lobby = c?.lobby() ?? { sheep: 0, wolves: 0, phase: 0, leftMs: 0 };
    return {
      enabled: C.teamMode.enabled,
      ...lobby,
      /** Карта матчу, що йде (id), або null - матчу нема й карту обирає гравець; maps - доступні карти. */
      map: this.castlesArena()?.mapId ?? null,
      maps: [...C.teamMode.mapIds],
      teamSize: C.teamMode.teamSize,
      maxTeamSize: C.teamMode.maxTeamSize,
    };
  }

  private mazeArena() {
    for (const a of this.arenas.values()) if (a.mode === 'maze') return a;
    return undefined;
  }

  /** Лобі режиму «Лабіринт» (HTTP, до входу): фаза й скільки людей у наборі. */
  mazeLobby() {
    const r = this.mazeArena()?.race;
    return {
      enabled: C.maze.enabled && C.race.enabled,
      ...(r?.lobby() ?? { phase: 0, leftMs: 0, humans: 0, max: C.race.maxParticipants }),
    };
  }

  private joined(s: Session): JoinResult {
    return {
      ok: true,
      pid: s.pid,
      arenaId: s.arena.id,
      humans: s.arena.humans,
      token: s.token,
      // у гонці кущів нема (лабіринт малює свої стіни): інакше клієнт намалював би пасовищні кущі всередині печери
      thorns: s.arena.race ? [] : s.arena.thornList,
      mapId: s.arena.mapId,
      thornStyle: FLOCK_MAPS.find((m) => m.id === s.arena.mapId)?.thornStyle,
      lava: s.arena.world.lava ?? undefined,
      sky: s.arena.world.sky
        ? {
            t: Math.round(s.arena.world.now),
            c: s.arena.world.sky.clouds.map((k) => [k.cx, k.cy, k.hx, k.hy, k.ax, k.ay, k.px, k.py, k.fx, k.fy]),
            syncMs: C.sky.syncMs,
            grace: C.sky.fallGraceMs,
            wings: C.sky.wings.speedMultiplier,
          }
        : undefined,
      coliseum: s.arena.world.arena ? s.arena.coliseumWelcome() : undefined,
      candy: s.arena.world.candySnapshot(),
      ice: s.arena.world.iceSnapshot(),
      valley: s.arena.world.valley ?? undefined,
      treasure: s.arena.world.treasureSnapshot(),
      snow: s.arena.world.snowSnapshot(s.pid),
      stars: s.arena.world.starsSnapshot(),
      rain: s.arena.world.rainSnapshot(),
      wind: s.arena.world.windSnapshot(),
      mode: s.arena.mode,
      night: s.arena.world.night ? true : undefined,
      circle: s.arena.circleSnapshot(),
      castle: s.arena.castle?.welcome(s.arena.castle.teamOf(s.pid)),
      race: s.arena.race?.welcome(s.pid),
      streak: this.streakInfo(s.arena) ?? undefined,
    };
  }

  /** Серія днів на 1-му місці для арени (null - ніхто не має серії). */
  private streakInfo(arena: Arena): { p: number; d: number } | null {
    const h = this.hooks.getStreak?.();
    if (!h || h.days <= 0) return null;
    return { p: arena.sessions.get(h.userId)?.pid ?? 0, d: h.days };
  }

  /** Подія `sk` усім на арені (не в кожному пакеті таблиці): серія змінилась або її держатель зайшов / вийшов. */
  private pushStreak(arena: Arena) {
    const m = this.streakInfo(arena) ?? { p: 0, d: 0 };
    for (const s of arena.sessions.values()) {
      if (s.connKey) this.send(s.connKey, 'sk', m);
    }
  }

  /** Подія `pj`: на арену зайшов живий гравець (боти сюди не потрапляють, вони не мають сесій) - решта бачить сповіщення. */
  private pushJoined(arena: Arena, joined: Session, name: string, skin: number) {
    for (const s of arena.sessions.values()) {
      if (s !== joined && s.connKey) this.send(s.connKey, 'pj', { n: name, k: skin });
    }
  }

  /** Викликає шлюз, коли серія змінилась (закрито день): розсилаємо на всі арени. */
  streakChanged() {
    for (const a of this.arenas.values()) this.pushStreak(a);
  }

  /** Арена прожила довше за rotateMs (або знята адміном): нових гравців вона не приймає, вони йдуть на нову карту. */
  private mapExpired(a: Arena) {
    // отключённая в админке «Рождественская история»: новые игроки не попадают, начатая игра продолжается
    if (a.mapId === VALLEY_MAP_ID && !valleyAvailable(this.now())) return true;
    return a.mode === 'normal' && (a.retired || this.now() - a.createdAt >= C.mapRotation.rotateMs);
  }

  /** Карта для нової звичайної арени: задана адміном або випадкова за вагами, не та ж, що була попередньою. */
  private nextMapId(): number {
    const id = this.forcedNextMap ?? pickMapId(this.rng, this.lastMapId, this.now());
    this.forcedNextMap = null;
    this.lastMapId = id;
    return id;
  }

  /** Адмін: карта для наступної створеної арени (null - зняти примус). */
  setNextMap(id: number | null): boolean {
    if (id !== null && !FLOCK_MAPS.some((m) => m.id === id && !m.team && m.weight > 0 && (!m.night || C.night.enabled) && (!m.valley || valleyAvailable(this.now())))) return false;
    this.forcedNextMap = id;
    // карта вибрана - нові гравці мають потрапити саме на неї: звичайні арени з іншою картою закриваємо для нових (хто грає, лишається)
    if (id !== null) for (const a of this.arenas.values()) if (a.mode === 'normal' && a.mapId !== id) a.retired = true;
    return true;
  }

  /** Адмін: нові гравці більше не потрапляють на чинні звичайні арени (ті, хто грає, лишаються до виходу). */
  retireArenas() {
    for (const a of this.arenas.values()) if (a.mode === 'normal') a.retired = true;
  }

  /**
   * Адмін: прибрати звичайні арени без активних людей (їх немає або всі на паузі після обриву зв'язку), щоб наступний вхід створив нову карту
   * (задану «Наступною картою» або випадкову). Арени, де хтось грає, не чіпає. Повертає, скільки арен прибрано.
   */
  recreateEmptyArenas(): number {
    let n = 0;
    for (const a of [...this.arenas.values()]) {
      if (a.mode !== 'normal') continue;
      const sessions = [...a.sessions.values()];
      if (sessions.some((s) => s.pausedUntil === null)) continue;
      for (const s of sessions) this.removeSession(s); // последняя сессия сама снимает арену
      if (this.arenas.has(a.id)) {
        a.stop();
        this.arenas.delete(a.id);
      }
      n++;
    }
    return n;
  }

  mapAdmin() {
    return { nextMap: this.forcedNextMap, lastMap: this.lastMapId, rotateMs: C.mapRotation.rotateMs, nightOpen: isNightOpen(this.now()), nightEnabled: C.night.enabled };
  }

  /** Арена для нового гравця: запрошена (якщо є місце) → будь-яка з місцем → нова (до ліміту). */
  private pickArena(requested?: number, mode: ArenaMode = 'normal', castleMap?: number): Arena | null {
    const cap = mode === 'castles' ? 2 * C.teamMode.maxTeamSize : mode === 'snow' ? 2 * C.snowFight.maxTeamSize : mode === 'maze' ? C.race.maxParticipants : C.maxHumansPerArena;
    const roomy = (a: Arena) => a.mode === mode && a.humans < cap;
    const fresh = (a: Arena) => roomy(a) && !this.mapExpired(a);
    const wanted = requested ? this.arenas.get(requested) : undefined;
    if (wanted && fresh(wanted)) return wanted;
    const any = [...this.arenas.values()].find(fresh);
    if (any) return any;
    // ліміт арен - окремо для звичайних і для режиму «Звужуване коло» (звичайна арена від режиму не залежить)
    // просрочені (30 хв) і закриті адміном арени в ліміт не рахуються: вони лише доживають з тими, хто в них грає, а нові гравці
    // йдуть на нову карту. Інакше при maxArenas = 1 стара карта висіла б вічно. Запобіжник: усього арен режиму не більше 2x ліміту.
    const all = [...this.arenas.values()].filter((a) => a.mode === mode);
    const sameMode = all.filter((a) => !this.mapExpired(a)).length;
    const atLimit =
      mode === 'castles'
        ? !C.teamMode.enabled || sameMode >= C.teamMode.maxArenas
        : mode === 'snow'
          ? !C.snowFight.enabled || sameMode >= C.snowFight.maxArenas
          : mode === 'maze'
          ? !C.maze.enabled || sameMode >= C.maze.maxArenas
          : mode === 'circle'
          ? !C.circle.enabled || sameMode >= C.circle.maxArenas
          : sameMode >= C.maxArenas || all.length >= 2 * C.maxArenas;
    if (atLimit) {
      // нову карту завести нема де: краще стара карта, ніж відмова
      if (mode !== 'normal') return null;
      return (wanted && roomy(wanted) ? wanted : undefined) ?? [...this.arenas.values()].find(roomy) ?? null;
    }
    const arena = new Arena(
      this.nextArenaId++,
      this.rng,
      this.send,
      this.now,
      this.hooks,
      this.opts.loadProbe,
      mode,
      mode === 'normal'
        ? this.nextMapId()
        : mode === 'snow'
          ? C.snowFight.mapId
          : mode === 'castles'
          ? castleMap !== undefined && C.teamMode.mapIds.includes(castleMap)
            ? castleMap
            : C.teamMode.mapId
          : undefined,
    );
    this.arenas.set(arena.id, arena);
    return arena;
  }

  private resume(s: Session, connKey: string): JoinResult {
    // старий сокет ще "живий" (мережа блимнула, сервер не помітив): новий його витісняє
    if (s.connKey && s.connKey !== connKey) {
      const old = s.connKey;
      this.byConn.delete(old);
      this.send(old, 'e', { code: 'taken' });
    }
    s.connKey = connKey;
    s.pausedUntil = null;
    s.token = newToken();
    s.lastInputAt = this.now();
    s.inputWindowStart = this.now();
    s.inputCount = 0;
    s.knownChunks.clear();
    s.knownPlayers.clear();
      s.tmSig = '';
    s.phraseSent.clear();
    s.friendsSent = '\0'; // новый сокет: подсветку друзей шлём заново, даже если пустая
    const p = s.arena.world.players.get(s.pid);
    if (p && !p.alive) s.deadSent = false;
    s.arena.race?.setConnected(s.pid, true);
    s.arena.world.resumePlayer(s.pid, C.resumeShieldMs);
    this.byConn.set(connKey, s);
    return { ...this.joined(s), resumed: true };
  }

  /** Ввід: тільки напрямок/сила/кнопки. Не більше ~40 повідомлень/с на гравця. */
  /** Постріл стрілою: лише «Арена», звичайний ліміт частоти вводу; решту перевіряє рушій. */
  /** «Снежная деревня»: бросок снежка (кнопка «Бросить» / F). Без тела; кулдаун, запас и снарядов в полёте проверяет сервер. */
  /** «Печатаю в чате»: сервер на время ввода не даёт съесть овечку (лимит на частоту, как у ввода). */
  setTyping(connKey: string, on: boolean) {
    const s = this.byConn.get(connKey);
    if (!s) return;
    const t = this.now();
    if (t - s.inputWindowStart >= 1000) {
      s.inputWindowStart = t;
      s.inputCount = 0;
    }
    if (++s.inputCount > 40) return;
    s.arena.world.setTyping(s.pid, on);
  }

  /** «Зіграти ще раз» в командному матчі: одразу новий матч. Лише для людей, що сидять в такій арені; ліміт - як у кидка. */
  playAgain(connKey: string) {
    const s = this.byConn.get(connKey);
    const castle = s?.arena.castle;
    if (!s || !castle) return;
    const t = this.now();
    if (t - s.inputWindowStart >= 1000) {
      s.inputWindowStart = t;
      s.inputCount = 0;
    }
    if (++s.inputCount > 40) return;
    castle.playAgain(s.pid);
  }

  throwSnowball(connKey: string) {
    const s = this.byConn.get(connKey);
    if (!s || !(s.arena.world.snow || s.arena.castle?.fight)) return;
    const t = this.now();
    if (t - s.inputWindowStart >= 1000) {
      s.inputWindowStart = t;
      s.inputCount = 0;
    }
    if (++s.inputCount > 40) return;
    s.lastInputAt = t;
    if (s.arena.castle?.fight) s.arena.castle.throwStone(s.pid);
    else s.arena.world.queueSnowball(s.pid);
  }

  shoot(connKey: string) {
    const s = this.byConn.get(connKey);
    if (!s || !s.arena.world.arena) return;
    const t = this.now();
    if (t - s.inputWindowStart >= 1000) {
      s.inputWindowStart = t;
      s.inputCount = 0;
    }
    if (++s.inputCount > 40) return;
    s.lastInputAt = t;
    s.arena.world.queueArrow(s.pid);
  }

  input(
    connKey: string,
    angle: number,
    power: number,
    split: boolean,
    thr: boolean,
    aspect = 1,
    sprint = false,
  ) {
    const s = this.byConn.get(connKey);
    if (!s) return;
    const t = this.now();
    if (t - s.inputWindowStart >= 1000) {
      s.inputWindowStart = t;
      s.inputCount = 0;
    }
    if (++s.inputCount > 40) return;
    if (s.pausedUntil !== null) return; // пізній ввід від клієнта, що вже «пішов»
    s.lastInputAt = t;
    if (Number.isFinite(aspect)) {
      s.aspect = Math.max(C.aspectMin, Math.min(C.aspectMax, aspect));
    }
    if (s.arena.race) {
      // «Лабіринт»: прапорець sprint у вводі - кнопка «Ривок»; поділ і кидок не діють
      s.arena.race.input(s.pid, angle, power, sprint);
      return;
    }
    const w = s.arena.world;
    w.setInput(s.pid, angle, power);
    if (s.arena.castle) {
      s.arena.castle.noteInput(s.pid, angle, power);
      if (thr) s.arena.castle.throwStone(s.pid);
      return;
    }
    w.setSprint(s.pid, sprint);
    if (split) w.queueSplit(s.pid);
    if (thr) w.queueThrow(s.pid);
  }

  /**
   * Швидка фраза: лише id зі списку, не частіше за cooldownMs, лише живий гравець не на паузі.
   * Решту (невідомий id, спам, мертвий) мовчки відкидаємо. Розсилка - у тіку, лише тим, хто бачить овечку.
   */
  say(connKey: string, phraseId: unknown): boolean {
    if (!isPhraseId(phraseId)) return false;
    const s = this.byConn.get(connKey);
    if (!s) return false;
    const t = this.now();
    if (t - s.lastPhraseAt < C.phrases.cooldownMs) return false;
    const w = s.arena.world;
    const p = w.players.get(s.pid);
    if (!p || p.bot || !p.alive || p.paused) return false;
    s.lastPhraseAt = t;
    p.phrase = { id: phraseId, until: w.now + phraseDurationMs() };
    this.feed(s, p.name, phraseId, undefined);
    return true;
  }

  /**
   * Стрічка повідомлень арени: подія `qf` усім у арені (також тим, хто не бачить овечку, у кущах і в темряві), поза областю
   * видимості. Лише id фрази або очищений текст, ім'я, команда й pid; нічого не пишеться в БД. Заглушені адміном у стрічку не потрапляють.
   * Старі клієнти невідому подію ігнорують.
   */
  private feed(s: Session, name: string, id: number, text: string | undefined) {
    if (this.mutedUntil(s.userId)) return;
    const msg = { p: s.pid, n: name, i: id, ...(text !== undefined ? { x: text } : {}), k: s.arena.castle?.teamOf(s.pid) || 0 };
    for (const o of s.arena.sessions.values()) if (o.connKey) this.send(o.connKey, 'qf', msg);
  }

  /**
   * Свій текст (<= customMaxLen символів): очищення й фільтр (flock.say.ts), вимикач, мут від адміна, і суворіший ліміт
   * за готові фрази (пауза customCooldownMs + не більше customPerMinute за хвилину). Той самий канал хмаринки.
   * Нічого не пишеться в БД; останні тексти лежать лише в пам'яті для адмінки.
   */
  sayText(connKey: string, raw: unknown): SayOutcome {
    if (!C.phrases.customEnabled) return { ok: false, reason: 'disabled' };
    const s = this.byConn.get(connKey);
    if (!s) return { ok: false, reason: 'gone' };
    const t = this.now();
    const mute = this.mutes.get(s.userId);
    if (mute && mute.until > t) return { ok: false, reason: 'muted' };
    if (mute) this.mutes.delete(s.userId);
    const w = s.arena.world;
    const p = w.players.get(s.pid);
    if (!p || p.bot || !p.alive || p.paused) return { ok: false, reason: 'gone' };
    if (t - s.lastCustomAt < C.phrases.customCooldownMs) return { ok: false, reason: 'rate' };
    s.customTimes = s.customTimes.filter((x) => t - x < 60_000);
    if (s.customTimes.length >= C.phrases.customPerMinute) return { ok: false, reason: 'rate' };
    const res = sanitizeSay(raw);
    if (!res.ok) {
      // спроби з забороненим словом теж рахуються в ліміт (щоб не підбирати обхід фільтра)
      if (res.reason === 'profanity') {
        s.lastCustomAt = t;
        s.customTimes.push(t);
      }
      return res;
    }
    s.lastCustomAt = t;
    s.customTimes.push(t);
    p.phrase = { id: 0, until: w.now + phraseDurationMs(), text: res.text };
    this.feed(s, p.name, 0, res.text);
    this.sayLog.push({ at: Date.now(), userId: s.userId, name: p.name, text: res.text });
    if (this.sayLog.length > C.phrases.customLogSize) this.sayLog.shift();
    return { ok: true };
  }

  /** Останні свої тексти (нові першими) - лише пам'ять, для адмінки «Процеси». */
  recentSays() {
    const t = this.now();
    return [...this.sayLog].reverse().map((m) => ({
      ...m,
      mutedUntil: this.mutes.get(m.userId)?.until && this.mutes.get(m.userId)!.until > t ? this.mutes.get(m.userId)!.until : null,
    }));
  }

  /** Заглушити гравця на `minutes` хв (0 - зняти). Лише пам'ять: після перезапуску мут зникає. Готові фрази лишаються. */
  muteUser(userId: string, minutes: number, name = '') {
    if (!(minutes > 0)) {
      this.mutes.delete(userId);
      return null;
    }
    const until = this.now() + Math.min(minutes, 60 * 24 * 7) * 60_000;
    const known = name || this.byUser.get(userId)?.arena.world.players.get(this.byUser.get(userId)!.pid)?.name || this.mutes.get(userId)?.name || '';
    this.mutes.set(userId, { until, name: known });
    return until;
  }

  /** Усі чинні муті (userId -> until) одним списком: фільтр «Заглушені» в адмінці без запиту на кожного учасника. */
  activeMutes(): Record<string, number> {
    const t = this.now();
    const out: Record<string, number> = {};
    for (const [userId, m] of this.mutes) {
      if (m.until > t) out[userId] = m.until;
    }
    return out;
  }

  mutedUntil(userId: string): number | null {
    const m = this.mutes.get(userId);
    return m && m.until > this.now() ? m.until : null;
  }

  /**
   * Сокет обірвався не з волі гравця (мережа, згорнув, закрив вкладку, iOS вивантажив):
   * овечка лишається на арені в паузі. Мертвий гравець пауз не потребує.
   */
  disconnect(connKey: string) {
    const s = this.byConn.get(connKey);
    if (!s) return;
    this.byConn.delete(connKey);
    if (s.arena.race) {
      // гонка: місце тримаємо resumePauseMs, але з раунду вибуває за race.dropMs (див. RaceMatch)
      s.arena.race.setConnected(s.pid, false);
      s.connKey = null;
      s.pausedUntil = this.now() + C.resumePauseMs;
      return;
    }
    const p = s.arena.world.players.get(s.pid);
    if (!p || !p.alive || C.resumePauseMs <= 0) {
      this.removeSession(s);
      return;
    }
    s.connKey = null;
    s.pausedUntil = this.now() + C.resumePauseMs;
    s.arena.world.pausePlayer(s.pid);
  }

  /**
   * Клієнт згорнув застосунок/вкладку, але сокет ще живий (iOS і Android рвуть його не одразу). Овечку ставимо на паузу
   * одразу (її не можна з'їсти, поки гравця нема), стан більше не шлемо. Сесія живе resumePauseMs, як при розриві.
   * Мертвих і гонку не чіпаємо.
   */
  away(connKey: string) {
    const s = this.byConn.get(connKey);
    if (!s || s.pausedUntil !== null || s.arena.race) return;
    const p = s.arena.world.players.get(s.pid);
    if (!p || !p.alive || C.resumePauseMs <= 0) return;
    s.pausedUntil = this.now() + C.resumePauseMs;
    s.arena.world.pausePlayer(s.pid);
  }

  /** Клієнт повернувся на цьому ж сокеті: знімаємо паузу, шлемо свіжий повний знімок (без відтворення пропущеного). */
  back(connKey: string): boolean {
    const s = this.byConn.get(connKey);
    if (!s || s.pausedUntil === null || s.connKey !== connKey) return false;
    s.pausedUntil = null;
    s.lastInputAt = this.now();
    s.inputWindowStart = this.now();
    s.inputCount = 0;
    s.knownChunks.clear();
    s.knownPlayers.clear();
      s.tmSig = '';
    s.phraseSent.clear();
    s.friendsSent = '\0';
    s.arena.world.resumePlayer(s.pid, C.resumeShieldMs);
    return true;
  }

  /** Явний вихід (хрестик): одразу, без паузи. */
  leave(connKey: string) {
    const s = this.byConn.get(connKey);
    if (s) this.removeSession(s);
  }

  private removeSession(s: Session) {
    if (s.connKey) this.byConn.delete(s.connKey);
    this.byUser.delete(s.userId);
    const arena = s.arena;
    arena.quests?.leave(arena.world, s);
    const leaving = arena.world.players.get(s.pid);
    if (leaving && !arena.coliseum && !arena.race) this.hooks.onMass?.(s.userId, Math.max(0, leaving.maxMass - leaving.chestMass));
    arena.sessions.delete(s.userId);
    arena.castle?.remove(s.pid);
    arena.race?.remove(s.pid);
    arena.world.removePlayer(s.pid);
    if (arena.humans === 0) {
      arena.stop();
      this.arenas.delete(arena.id);
    } else {
      arena.syncBots();
      if (this.hooks.getStreak?.()?.userId === s.userId) this.pushStreak(arena);
    }
  }

  /** Раз на секунду: пауза, що спливла, і AFK. Публічний для тестів з керованим годинником. */
  sweep() {
    const t = this.now();
    for (const s of [...this.byUser.values()]) {
      if (s.pausedUntil !== null) {
        if (t >= s.pausedUntil) this.removeSession(s);
      } else if (s.connKey && t - s.lastInputAt > C.afkKickMs) {
        this.send(s.connKey, 'e', { code: 'afk' });
        this.removeSession(s);
      }
    }
  }

  isActive() {
    return this.arenas.size > 0;
  }

  /** Кто сейчас на одной арене (для «Частых»). */
  sharedGroups(): { users: string[]; open: boolean }[] {
    return [...this.arenas.values()].map((a) => ({
      users: [...a.sessions.values()].filter((s) => s.connKey).map((s) => s.userId),
      open: true,
    }));
  }

  stats() {
    return [...this.arenas.values()].map((a) => ({
      id: a.id,
      humans: a.humans,
      bots: a.bots.size,
      botsActive: a.activeBots,
      botsRetiring: a.retiring.size,
      /** Штатна кількість ботів за людьми й лімітами / ліміт за навантаженням (null - без обмеження). */
      botsTarget: a.targetBots(),
      botsLoadCap: a.governor.loadCap,
      load: a.lastSample,
      decisions: a.decisions.map((d) => ({ ...d })),
      ticks: a.ticks,
      hz: a.rate.hz,
      cpuMsPerTick: a.ticks ? a.cpuMs / a.ticks : 0,
      bytesOut: a.bytesOut,
      packets: a.packets,
      phase: { ...a.phase },
      lateness: { ...a.lateness },
      mapId: a.mapId,
      mode: a.mode,
      startedAt: a.createdAt,
      /** Коли чинна арена перестане приймати нових гравців (карта зміниться для них); null - вже закрита адміном/часом. */
      mapChangesAt: a.mode === 'normal' ? (a.retired ? 0 : a.createdAt + C.mapRotation.rotateMs) : null,
    }));
  }

  /** Тільки для тестів і замірів. */
  _arena(id: number) {
    return this.arenas.get(id);
  }

  dispose() {
    if (this.sweeper) clearInterval(this.sweeper);
    for (const a of this.arenas.values()) a.stop();
    this.arenas.clear();
    this.byConn.clear();
    this.byUser.clear();
  }
}

export { chunkIndexOf };
