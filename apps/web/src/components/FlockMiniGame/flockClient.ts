import { fpsMeter } from "./flockFps";
import type { ColiseumHud } from "./flockColiseum";
import { prefersReducedMotion } from "./flockSprites";
import createSocket from "socket.io-client";
import { getSocketPath } from "@/lib/apiBase";
import { FlockModel, type CircleMsgIn, type FlockCfg } from "./flockModel";
import type { CastleEndInfo, CastleEvent, CastleMsg, CastleRewardInfo, Team } from "./flockCastles";
import { BTN_SPLIT, BTN_SPRINT, BTN_THROW, encodeInputPacked, packetType, PKT_BOARD, PKT_STATE } from "./flockProtocol";
import type { Dir } from "./flockInputMath";
import { resultsOf, type RaceEventMsg, type RaceFrameMsg, type RaceResultsMsg, type RaceRewardMsg, type RaceRoundMsg, type RaceRosterMsg } from "./flockRaceNet";
import type { RaceResults } from "./flockRace";
import { playFlockSound } from "./flockSound";
import { clipCustom, FRIEND_HERE_ID } from "./flockPhrases";
import { attachFlockSounds } from "./flockSoundDirector";
import {
  clearFlockSession,
  isResumable,
  loadFlockSession,
  saveFlockSession,
  type StoredFlockSession,
} from "./flockSession";

export type FlockStatus =
  | "connecting"
  | "ready"
  /** Пробуємо повернутись у збережену сесію (без лобі). */
  | "resuming"
  | "playing"
  /** Звʼязок втрачено, сокет перепідключається, овечка на паузі на сервері. */
  | "reconnecting"
  | "dead"
  | "full"
  | "error"
  | "afk"
  /** Та сама гра відкрилась в іншому вікні й забрала сесію. */
  | "taken";

/** Повідомлення в лобі: "Сесія завершилась, починаємо заново". */
export type FlockNotice = "expired" | "skinLocked" | "skinUnavailable" | "artifactLocked" | "roundRunning" | "teamUnbalanced" | "teamFull" | "skinSide" | "castlesOff" | "mazeOff" | null;

/** Режим арени: звичайна або «Звужуване коло». */
export type FlockMode = "normal" | "circle" | "castles" | "snow" | "maze";

/** Підсумок раунду «Звужуване коло» (подія `ce`; you - особисто для цього гравця). */
export interface CircleEndInfo {
  winner: { name: string; mass: number } | null;
  top: { name: string; mass: number }[];
  restartMs: number;
  you: { place: number; win: boolean; mass: number };
}

/** Повідомлення стрічки арени: p - pid, n - ім'я, i - id готової фрази (0 - свій текст у x), k - команда («Замки», 0 - нема). */
export interface FeedMsg {
  p: number;
  n: string;
  i: number;
  x?: string;
  k: number;
}

/** Нагорода від сервера: «Ти перший! +10 рубінів». */
export interface RewardInfo {
  amount: number;
  balance: number;
}

export interface DeathInfo {
  survivedMs: number;
  maxMass: number;
  kills: number;
  killed: string[];
  topMs: number;
  killer: string | null;
  /** Згорів у лаві (карта «Вулкан»). */
  burned?: boolean;
  /** Впав з хмари (карта «Небо»). */
  fell?: boolean;
  /** Віднесло шоколадною річкою за край світу (карта «Цукеркова країна»). */
  swept?: boolean;
  /** Провалився під лід (карта «Зимовий мороз»). */
  iced?: boolean;
  /** З'їла акула (карта «Острів скарбів»). */
  shark?: boolean;
  /** Загинув поза колом (режим «Звужуване коло»). */
  zone?: boolean;
  /** pid убивці й ознака «убивця - Вожак» (для анімації смерті). */
  kp?: number;
  kb?: boolean;
}

export interface FlockClientOptions {
  url: string;
  token: string;
  /** Штучна затримка мережі (мс, в обидва боки) - лише для перевірок на повільному каналі. */
  lagMs?: number;
  /** Арена з посилання-запрошення (лише для нового входу). */
  arenaId?: number | null;
  /** Режим, у якому входимо (за замовчуванням звичайна арена). */
  mode?: FlockMode;
  /** Раунд «Звужуване коло» завершився: показати підсумкову картку. */
  onCircleEnd?: (info: CircleEndInfo) => void;
  /** Стартував новий раунд (картку підсумків ховаємо). */
  onCircleStart?: () => void;
  /** «Замки»: події тіку (для звуків і написів), підсумок матчу й результат нагороди. */
  onCastleEvents?: (events: CastleEvent[], team: Team | 0, pid: number) => void;
  onCastleEnd?: (info: CastleEndInfo) => void;
  onCastleReward?: (info: CastleRewardInfo) => void;
  /** Новий матч «Замків» (фаза не «підсумки»): картку ховаємо. */
  onCastleStart?: () => void;
  /** «Лабіринт»: подія раунду (`rv`: чекпойнт, поїдання, відродження, початок лобі тощо) - тости й підказки. */
  onRaceEvent?: (e: RaceEventMsg, myPid: number) => void;
  /** «Лабіринт»: підсумок раунду (`rs`) для картки; raw - сирі дані (виграш, нагорода). */
  onRaceResults?: (res: RaceResults, raw: RaceResultsMsg) => void;
  /** «Лабіринт»: рубіни переможцю підтверджено (`rw`) або відмовлено (ліміт). */
  onRaceReward?: (rw: RaceRewardMsg) => void;
  /** «Лабіринт»: сітка клієнта не збіглась із серверною (хеш) - показати помилку. */
  onRaceError?: (code: "hash") => void;
  /** Мертвого не пускають до кінця раунду: скільки мс чекати. */
  onRoundWait?: (waitMs: number) => void;
  /** Якщо є свіжа збережена сесія - повертатись у неї одразу, без лобі. */
  autoResume?: boolean;
  onStatus: (status: FlockStatus) => void;
  onDeath: (info: DeathInfo) => void;
  /** Анімація смерті почалась (true) / закінчилась чи пропущена (false): інтерфейс на цей час приглушується, керування вимкнене. */
  onDying?: (dying: boolean) => void;
  onNotice?: (notice: FlockNotice) => void;
  onReward?: (reward: RewardInfo) => void;
  /** «Арена»: HUD хвиль `cw` (приходить ~раз на секунду). */
  onColiseumHud?: (hud: ColiseumHud) => void;
  /** «Арена»: тигра повержено - підсумок для гравця (`tw`): нагорода або причина її відсутності, лічильник перемог, скін. */
  onTigerResult?: (res: TigerResult) => void;
  /** «Арена»: ліміт часу раунду - попередження за хвилину (warn) і скидання без нагород (reset). */
  onColiseumNotice?: (kind: "warn" | "reset") => void;
  /** Завдання дня виконано (рідкісна подія `qd`): показати плашку, нагороду забирають у вікні завдань. */
  onQuestDone?: (slot: number) => void;
  /** Стрічка повідомлень арени (подія `qf`): усім в арені, також тим, хто не бачить автора. */
  onFeed?: (m: FeedMsg) => void;
  /** Стартувала подія «Зорепад»: показати напис. */
  onZorepad?: () => void;
  /** «Острів скарбів»: важку клітину відштовхнуло від моста (підказка «Міст не витримає»). */
  onBridgeBlocked?: () => void;
  /** Спрацювали «Ножиці»: ми підібрали (taker), нас підстригли (victim), count - скільки зачепило. */
  /** «Вожак»: 1 - вышел на охоту, 2 - побеждён (name - кто победил). */
  /** Свій текст відхилено сервером (заборонене слово / мут / вимкнено). */
  onSayRejected?: (reason: "profanity" | "muted" | "disabled") => void;
  onBoss?: (e: { kind: 1 | 2 | 3; name: string }) => void;
  onScissors?: (r: { taker: boolean; victim: boolean; count: number; gain: number }) => void;
  /** «Хрест»: нас з'їли, але «Друге життя» одразу повернуло овечку. */
  onRevive?: () => void;
  /** До кімнати зайшов живий гравець (боти подію не шлють): імʼя й скін. */
  onPlayerJoined?: (e: { name: string; skin: number }) => void;
}

/** Підсумок поразки тигра (`tw`, лише цьому гравцеві). Нагороду пише сервер; reason - чому її нема. */
export interface TigerResult {
  counted?: boolean;
  reason?: "noHits" | "short" | "afk" | "daily";
  hits?: number;
  required?: number;
  rubies: number;
  emeralds: number;
  skinId?: number;
  fallback?: { emeralds?: number; rubies?: number };
  wins: number;
  perSkin: number;
  toSkin: number;
  duplicate?: boolean;
  balance?: number;
}

type Sock = ReturnType<typeof createSocket>;

/** Як часто підтверджуємо в сховищі "я на звʼязку" - від цього рахується свіжість токена. */
const HEARTBEAT_MS = 2000;
/** Повідомлення "Сесія завершилась" показуємо лише для свіжих токенів (не через дні). */
const STALE_NOTICE_MS = 10 * 60_000;
/** Версія протоколу: 2+ - кущі приходять один раз у welcome (а не в кожному пакеті стану). */
export const PROTOCOL_VERSION = 2;

/** Тонкий шар над сокетом: підключення, бінарні пакети -> модель, ввід, відновлення сесії. Без React. */
export class FlockClient {
  model: FlockModel | null = null;
  /** Смерть уже настала, показуємо анімацію; карточка підсумків - після неї (finishDeath). */
  private pendingDeath: DeathInfo | null = null;
  status: FlockStatus = "connecting";
  private socket: Sock | null = null;
  private skin = 0;
  private artifact = 0;
  /** Бонусы выбранного скина для предсказания движения (из /flock/me). */
  private perks: { speed?: number; spawnBoostBonus?: number; spawnBoostMs?: number } = {};
  private mode: FlockMode;
  private team: Team = 1;
  /** «Замки»: карта, обрана в лобі (id); сервер ігнорує її, коли матч уже йде. */
  private castleMap = 0;
  private wantPlay = false;
  private disposed = false;
  private arenaId: number | null;
  private stored: StoredFlockSession | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private readonly lag: number;
  /** Клиент свёрнут: сервер поставил овечку на паузу и ничего не шлёт, ввод мы тоже не шлём. */
  private away = false;
  private readonly onVisible = () => {
    if (document.visibilityState === "hidden") this.goAway();
    else this.comeBack();
  };
  private readonly onOnline = () => this.comeBack();
  private readonly onPageHide = () => {
    this.goAway();
    this.persist(false);
  };

  /** Свернули приложение/вкладку: говорим серверу (пауза овечки, без трафика). Если сокет уже мёртв - сервер сам поставит паузу. */
  private goAway() {
    if (this.away || this.disposed) return;
    if (this.status !== "playing") return;
    this.away = true;
    if (this.socket?.connected) this.socket.emit("aw");
  }

  /**
   * Вернулись: если сокет жив - просим свежий полный снимок (`bk`) и сбрасываем интерполяцию, пропущенное не воспроизводим;
   * если нет - обычное переподключение с resume (backoff и джиттер даёт socket.io).
   */
  private comeBack() {
    if (this.disposed) return;
    const wasAway = this.away;
    this.away = false;
    const s = this.socket;
    if (!s) return;
    if (s.connected) {
      if (wasAway && this.status === "playing") {
        this.model?.resync();
        s.emit("bk");
      }
      return;
    }
    this.nudge();
  }

  constructor(private readonly opts: FlockClientOptions) {
    this.lag = Math.max(0, opts.lagMs ?? 0);
    this.arenaId = opts.arenaId ?? null;
    this.mode = opts.mode ?? "normal";
    this.connect();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.onVisible);
      window.addEventListener("online", this.onOnline);
      window.addEventListener("pageshow", this.onOnline);
      window.addEventListener("pagehide", this.onPageHide);
    }
  }

  private setStatus(s: FlockStatus) {
    if (this.disposed) return;
    this.status = s;
    this.opts.onStatus(s);
  }

  private later(fn: () => void) {
    if (this.lag > 0) setTimeout(() => !this.disposed && fn(), this.lag);
    else fn();
  }

  /** Повернулись у застосунок / зʼявилась мережа: якщо сокет не живий - підштовхуємо перепідключення. */
  private nudge() {
    const s = this.socket;
    if (!s || this.disposed) return;
    if (!s.connected && this.status !== "taken" && this.status !== "afk") s.connect();
  }

  private connect() {
    const socket = createSocket(this.opts.url, {
      path: getSocketPath(),
      auth: { token: this.opts.token },
      transports: ["websocket"],
      reconnection: true,
      // Пауза на сервері триває resumePauseMs (зараз 60 с, приходить у welcome як pauseMs); перепідключаємось, поки є сенс, а далі сервер скаже "expired".
      reconnectionAttempts: Infinity,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2000,
    });
    this.socket = socket;
    socket.on("connect", () => {
      const saved = loadFlockSession();
      if (this.wantPlay) {
        // розрив посеред гри: той самий токен, нову овечку не створюємо
        const have = this.stored ?? saved;
        if (have) this.emitResume(have);
        else socket.emit("j", { v: PROTOCOL_VERSION, skin: this.skin, artifact: this.artifact, ...(this.arenaId ? { arena: this.arenaId } : {}), ...this.modeFields() }); // ще не встигли отримати welcome
      } else if (this.opts.autoResume !== false && saved && isResumable(saved)) {
        this.skin = saved.skin;
        this.wantPlay = true;
        this.emitResume(saved);
      } else {
        if (saved && !isResumable(saved)) {
          clearFlockSession();
          // вернулись пізніше за паузу: звичайний вхід, але чесно скажемо, що попередня гра завершилась
          if (Date.now() - saved.savedAt < STALE_NOTICE_MS) this.opts.onNotice?.("expired");
        }
        this.setStatus("ready");
      }
    });
    socket.on("connect_error", () => {
      if (this.pendingDeath) return;
      if (this.status === "playing") this.setStatus("reconnecting");
      else if (this.status !== "reconnecting" && this.status !== "resuming") this.setStatus("error");
    });
    socket.on("disconnect", (reason: string) => {
      if (this.disposed || reason === "io client disconnect") return;
      if (this.status === "afk" || this.status === "taken" || this.status === "full") return;
      // розрив під час анімації смерті: одразу підсумки (сесії вже нема)
      if (this.pendingDeath) {
        this.finishDeath();
        return;
      }
      if (this.status === "playing" || this.status === "resuming") {
        this.persist(false);
        this.setStatus("reconnecting");
      } else if (this.status !== "dead") {
        this.setStatus("connecting");
      }
    });
    socket.on("w", (cfg: FlockCfg) => {
      this.later(() => {
        this.model = new FlockModel(cfg);
        attachFlockSounds(this.model);
        this.model.selfPerks = this.perks;
        // повтор входу ("Грати знову") лишається в тому ж режимі, у якому ми зараз
        this.mode = cfg.mode === "circle" ? "circle" : cfg.mode === "castles" ? "castles" : cfg.mode === "snow" ? "snow" : cfg.mode === "maze" ? "maze" : "normal";
        if (cfg.castle) this.team = cfg.castle.team;
        this.model.initSky(cfg.sky, performance.now());
        this.model.initColiseum(cfg.coliseum);
        this.model.initSnow(cfg.snow);
        this.model.applyStarsSnapshot(cfg.stars, performance.now());
        this.model.applyCandyRainSnapshot(performance.now());
        this.model.applyRain(cfg.rain, performance.now());
        this.model.applyWind(cfg.wind, performance.now());
        this.model.applyCircle(cfg.circle, performance.now());
        if (cfg.mode === "maze") {
          const ok = this.model.initRace(cfg.race, performance.now());
          if (!ok) console.error("flock: maze welcome without race fields");
          else if (this.model.race?.hashOk === false) {
            console.error("flock: maze grid hash mismatch (client != server)");
            this.opts.onRaceError?.("hash");
          }
          const rs = cfg.race?.results;
          if (rs) this.opts.onRaceResults?.(resultsOf(rs, cfg.pid), rs);
        }
        this.stored = {
          token: cfg.resumeToken,
          arenaId: cfg.arenaId,
          skin: this.skin,
          savedAt: Date.now(),
          pauseMs: cfg.pauseMs,
          connected: true,
        };
        this.persist(true);
        this.startHeartbeat();
        if (this.away) this.socket?.emit("aw"); // переподключились, пока приложение свёрнуто: овечка снова на паузу
        this.arenaId = null; // запрошена арена діє лише для першого входу
        this.opts.onNotice?.(null);
        this.setStatus("playing");
      });
    });
    socket.on("s", (buf: ArrayBuffer) => {
      this.later(() => {
        if (!this.model || packetType(buf) !== PKT_STATE) return;
        // Виняток у обробнику socket.io-client трактує як "parse error" і РВЕ зʼєднання - тож ловимо самі.
        try {
          const meter = fpsMeter();
          const t0 = meter ? performance.now() : 0;
          this.model.applyState(buf, performance.now());
          if (meter) meter.packet(performance.now() - t0);
        } catch (e) {
          console.error("flock: bad state packet", e);
        }
      });
    });
    socket.on("l", (buf: ArrayBuffer) => {
      this.later(() => {
        if (!this.model || packetType(buf) !== PKT_BOARD) return;
        try {
          this.model.applyBoard(buf);
        } catch (e) {
          console.error("flock: bad board packet", e);
        }
      });
    });
    socket.on("d", (info: DeathInfo) => {
      this.later(() => {
        if (this.model) {
          this.model.carry = 0; // запас стріл губиться зі смертю (сервер теж його скидає)
          this.model.snowCarry = 0;
        }
        // смерть = сесії більше нема: після неї відновлювати нічого
        this.wantPlay = false;
        this.stopHeartbeat();
        clearFlockSession();
        this.stored = null;
        playFlockSound(info?.burned ? "burn" : info?.fell || info?.swept || info?.iced || info?.shark ? "fall" : "death", { self: true });
        // «Замки» і клієнт без моделі: без показу смерті, одразу підсумки як раніше
        if (!this.model || this.mode === "castles" || this.mode === "snow" || this.mode === "maze" || this.pendingDeath) {
          this.setStatus("dead");
          this.opts.onDeath(info);
          return;
        }
        // статус лишається "playing": сцена й світ навколо малюються далі; підсумки - у finishDeath
        this.pendingDeath = info;
        this.model.beginDeath(info, performance.now(), prefersReducedMotion());
        this.opts.onDying?.(true);
      });
    });
    socket.on("z", (msg: { e?: unknown }) => {
      this.later(() => {
        if (!this.model) return;
        if (this.model.applyStarEvents(msg?.e, performance.now())) {
          playFlockSound("starWarn", { self: true });
          this.opts.onZorepad?.();
        }
      });
    });
    // «Цукерковий дощ»: нові цукерки (місце падіння й час до удару)
    socket.on("cr", (msg: { e?: unknown }) => {
      this.later(() => {
        if (!this.model) return;
        if (this.model.applyCandyRain(msg?.e, performance.now())) playFlockSound("starWarn", { self: true });
      });
    });
    // «Дощ»: один раз на подію (тривалість, підсихання, калюжі); далі час рахує модель
    socket.on("rn", (msg: { l?: number; d?: number; p?: unknown }) => {
      this.later(() => this.model?.applyRain(msg, performance.now()));
    });
    // «Вітер»: попередження й початок одним повідомленням (напрям, до початку, тривалість)
    socket.on("wd", (msg: { a?: number; w?: number; l?: number }) => {
      this.later(() => this.model?.applyWind(msg, performance.now()));
    });
    socket.on("qt", (msg: unknown) => {
      this.later(() => this.model?.applyText(msg, performance.now()));
    });
    socket.on("qr", (msg: { r?: unknown }) => {
      const r = msg?.r;
      if (r === "profanity" || r === "muted" || r === "disabled") this.opts.onSayRejected?.(r);
    });
    // «Небо»: падіння клітин і синхронізація годинника хмар
    socket.on("fl", (msg: unknown) => {
      this.later(() => this.model?.applyFall(msg, performance.now()));
    });
    socket.on("sy", (msg: unknown) => {
      this.later(() => this.model?.applySkySync(msg, performance.now()));
    });
    socket.on("br", () => {
      this.later(() => this.opts.onBridgeBlocked?.());
    });
    socket.on("lv", (msg: unknown) => {
      this.later(() => this.model?.applyLava(msg, performance.now()));
    });
    socket.on("sc", (msg: unknown) => {
      this.later(() => {
        if (!this.model) return;
        const r = this.model.applyScissors(msg, performance.now());
        if (r && (r.taker || r.victim)) this.opts.onScissors?.(r);
      });
    });
    socket.on("pj", (msg: { n?: unknown; k?: unknown } | null) => {
      if (!msg || typeof msg.n !== "string" || !msg.n) return;
      const name = msg.n.slice(0, 24);
      const skin = typeof msg.k === "number" ? msg.k : 0;
      this.later(() => this.opts.onPlayerJoined?.({ name, skin }));
    });
    socket.on("sk", (msg: unknown) => {
      this.later(() => this.model?.applyStreak(msg));
    });
    socket.on("rv", (msg: Partial<RaceEventMsg> | null) => {
      this.later(() => {
        if (!this.model) return;
        // у гоночних режимах `rv` несе подію раунду з полем k (звичайне «Друге життя» приходить порожнім)
        if (msg && typeof (msg as { k?: unknown }).k === "string") {
          const e = msg as RaceEventMsg;
          this.model.applyRaceEvent(e, performance.now());
          if (e.k === "cp" || e.k === "fin") playFlockSound("bonus", { self: true });
          else if (e.k === "go") playFlockSound("starWarn", { self: true });
          this.opts.onRaceEvent?.(e, this.model.cfg.pid);
          return;
        }
        playFlockSound("revive", { self: true });
        this.opts.onRevive?.();
      });
    });
    // «Лабіринт»: початок відліку (seed нової сітки), склад учасників, стан кожного тіку, підсумок і нагорода
    socket.on("rr", (msg: RaceRoundMsg) => {
      this.later(() => {
        if (!this.model?.race) return;
        const ok = this.model.applyRaceRound(msg, performance.now());
        if (!ok) {
          console.error("flock: maze grid hash mismatch (client != server)");
          this.opts.onRaceError?.("hash");
        }
      });
    });
    socket.on("rp", (list: RaceRosterMsg[]) => {
      this.later(() => this.model?.applyRaceRoster(list));
    });
    socket.on("rz", (f: RaceFrameMsg) => {
      this.later(() => {
        if (!this.model?.race) return;
        // Виняток у обробнику socket.io-client трактує як "parse error" і РВЕ зʼєднання - ловимо самі.
        try {
          this.model.applyRaceFrame(f, performance.now());
        } catch (e) {
          console.error("flock: bad race frame", e);
        }
      });
    });
    socket.on("rs", (rs: RaceResultsMsg) => {
      this.later(() => {
        if (!this.model?.race || !rs || !Array.isArray(rs.rows)) return;
        this.opts.onRaceResults?.(resultsOf(rs, this.model.cfg.pid), rs);
      });
    });
    socket.on("rw", (rw: RaceRewardMsg) => {
      this.later(() => {
        if (typeof rw?.rubies === "number") this.opts.onRaceReward?.(rw);
      });
    });
    // сервер: какие овечки арены - друзья этого игрока (приходит при изменении, не в каждом пакете)
    socket.on("fr", (msg: unknown) => {
      this.later(() => this.model?.applyFriends(msg));
    });
    socket.on("qf", (msg: Partial<FeedMsg> | null) => {
      if (!msg || typeof msg.p !== "number" || typeof msg.n !== "string" || typeof msg.i !== "number") return;
      // «Я тут» от друга: стрелка к нему (не-друзья модель игнорирует)
      if (msg.i === FRIEND_HERE_ID) {
        const pid = msg.p;
        const name = msg.n.slice(0, 32);
        this.later(() => this.model?.applyFriendHere(pid, name, performance.now()));
      }
      this.opts.onFeed?.({ p: msg.p, n: msg.n.slice(0, 32), i: msg.i, x: typeof msg.x === "string" ? msg.x.slice(0, 80) : undefined, k: typeof msg.k === "number" ? msg.k : 0 });
    });
    socket.on("q", (msg: unknown) => {
      this.later(() => this.model?.applyPhrase(msg, performance.now()));
    });
    socket.on("bm", (msg: { k?: unknown; n?: unknown }) => {
      // 1 - вышел на охоту, 3 - съел лидера (низкий рог, второй - ниже); 2 - побеждён (светлый звук)
      if (msg?.k === 1) playFlockSound("bossHorn", { self: true });
      else if (msg?.k === 3) playFlockSound("bossHorn", { self: true, pitch: 0.8 });
      else if (msg?.k === 2) playFlockSound("bonus", { self: true });
      if (msg?.k === 1 || msg?.k === 2 || msg?.k === 3) this.opts.onBoss?.({ kind: msg.k, name: typeof msg.n === "string" ? msg.n : "" });
    });
    // «Арена»: HUD хвиль (звуки: ріг тигра, дзвіночок хвилі) і підсумок поразки тигра
    socket.on("cw", (msg: ColiseumHud) => {
      this.later(() => {
        const ev = this.model?.applyColiseumHud(msg);
        if (ev?.includes("tiger")) playFlockSound("bossHorn", { self: true });
        if (ev?.includes("wave")) playFlockSound("starWarn", { self: true });
        if (ev?.includes("tigerDown")) playFlockSound("bonus", { self: true });
        if (ev?.includes("roundWarn")) {
          playFlockSound("starWarn", { self: true });
          this.opts.onColiseumNotice?.("warn");
        }
        if (ev?.includes("roundReset")) {
          playFlockSound("bonusEnd", { self: true });
          this.opts.onColiseumNotice?.("reset");
        }
        if (this.model?.coliseumHud) this.opts.onColiseumHud?.(this.model.coliseumHud);
      });
    });
    // «Арена»: стріли (рідкісні повідомлення, без потоку позицій): на землі, постріл, влучання, власний запас
    socket.on("ra", (msg: { a?: [number, number, number, number][]; d?: number[] }) => {
      this.later(() => this.model?.applyArrowItems(msg));
    });
    socket.on("as", (list: { id: number; pid: number; x: number; y: number; vx: number; vy: number; life: number }[]) => {
      this.later(() => {
        this.model?.applyShots(list);
        if (this.model && list?.some((s) => s.pid === this.model!.cfg.pid)) playFlockSound("throw", { self: true });
      });
    });
    socket.on("ah", (list: { id: number; x: number; y: number; pid: number; sp?: number }[]) => {
      this.later(() => {
        if (!this.model) return;
        const own = this.model.applyHits(list);
        playFlockSound("starPick", own ? { self: true } : { self: true, pitch: 0.8 });
      });
    });
    socket.on("ac", (m: { n?: number }) => {
      this.later(() => {
        if (this.model && typeof m?.n === "number") this.model.carry = m.n;
      });
    });
    // «Снежная деревня»: сетка снега пачкой, снежки на земле, броски, попадания и карман (рідкісні повідомлення)
    socket.on("sn", (msg: { c?: number[] }) => {
      this.later(() => this.model?.applySnow(msg));
    });
    socket.on("sba", (msg: { a?: [number, number, number][]; d?: number[] }) => {
      this.later(() => this.model?.applySnowItems(msg));
    });
    socket.on("sbs", (list: { id: number; pid: number; x: number; y: number; vx: number; vy: number; life: number }[]) => {
      this.later(() => {
        this.model?.applySnowShots(list);
        if (this.model && list?.some((s) => s.pid === this.model!.cfg.pid)) playFlockSound("throw", { self: true });
      });
    });
    socket.on("sbh", (list: { id: number; x: number; y: number; pid: number; k: 0 | 1 | 2; m: number }[]) => {
      this.later(() => {
        if (!this.model) return;
        const mine = this.model.applySnowHits(list);
        if (mine) playFlockSound("starWarn", { self: true });
      });
    });
    socket.on("sbc", (m: { n?: number }) => {
      this.later(() => {
        if (!this.model || typeof m?.n !== "number") return;
        if (m.n > this.model.snowCarry) playFlockSound("starPick", { self: true });
        this.model.snowCarry = m.n;
      });
    });
    socket.on("tw", (res: TigerResult) => {
      if (typeof res?.wins === "number") this.opts.onTigerResult?.(res);
    });
    socket.on("qd", (m: { slot?: number }) => {
      if (typeof m?.slot === "number") this.opts.onQuestDone?.(m.slot);
    });
    socket.on("r", (r: RewardInfo) => {
      if (typeof r?.amount === "number" && typeof r?.balance === "number") this.opts.onReward?.(r);
    });
    // «Звужуване коло»: нова стадія кола (клієнти самі рахують радіус за часом) і підсумок раунду
    socket.on("cz", (msg: CircleMsgIn) => {
      this.later(() => {
        if (!this.model) return;
        this.model.applyCircle(msg, performance.now());
        if (msg?.stage === 0) this.opts.onCircleStart?.();
      });
    });
    // «Замки»: стан матчу (~5 Гц), підсумок і нагорода
    socket.on("cm", (msg: CastleMsg) => {
      this.later(() => {
        if (!this.model) return;
        const prevPh = this.model.castle?.ph;
        const ev = this.model.applyCastle(msg, performance.now());
        if (prevPh === 3 && msg.ph !== 3) this.opts.onCastleStart?.();
        if (ev?.length) this.opts.onCastleEvents?.(ev, this.model.myTeam(), this.model.cfg.pid);
      });
    });
    socket.on("te", (info: CastleEndInfo) => {
      this.later(() => this.opts.onCastleEnd?.(info));
    });
    socket.on("tr", (info: CastleRewardInfo) => {
      this.later(() => this.opts.onCastleReward?.(info));
    });
    socket.on("ce", (info: CircleEndInfo) => {
      this.later(() => this.opts.onCircleEnd?.(info));
    });
    socket.on("e", (e: { code?: string; waitMs?: number }) => {
      if (e?.code === "round_running") {
        // «Звужуване коло»: поки раунд іде, мертвий чекає наступного - лобі з підказкою
        this.wantPlay = false;
        this.opts.onNotice?.("roundRunning");
        this.opts.onRoundWait?.(Math.max(0, Number(e.waitMs) || 0));
        this.setStatus("ready");
        return;
      }
      if (e?.code === "maze_off") {
        this.wantPlay = false;
        this.opts.onNotice?.("mazeOff");
        this.setStatus("ready");
        return;
      }
      if (e?.code === "team_unbalanced" || e?.code === "team_full" || e?.code === "skin_side" || e?.code === "castles_off") {
        this.wantPlay = false;
        this.opts.onNotice?.(e.code === "team_unbalanced" ? "teamUnbalanced" : e.code === "team_full" ? "teamFull" : e.code === "skin_side" ? "skinSide" : "castlesOff");
        this.setStatus("ready");
        return;
      }
      if (e?.code === "skin_unavailable") {
        // скін знятий, схований чи поза нумерацією: сервер його не підміняє, лобі просить обрати інший
        this.wantPlay = false;
        this.opts.onNotice?.("skinUnavailable");
        this.setStatus("ready");
      } else if (e?.code === "skin_locked") {
        // скін не куплено: сервер на арену не пустив, повертаємось у лобі
        this.wantPlay = false;
        this.opts.onNotice?.("skinLocked");
        this.setStatus("ready");
      } else if (e?.code === "artifact_locked") {
        // артефакт не куплений (или отозван): сервер на арену не пустил, возвращаемся в лобби
        this.wantPlay = false;
        this.opts.onNotice?.("artifactLocked");
        this.setStatus("ready");
      } else if (e?.code === "full") {
        this.wantPlay = false;
        this.setStatus("full");
      } else if (e?.code === "afk") {
        this.wantPlay = false;
        this.stopHeartbeat();
        clearFlockSession();
        this.setStatus("afk");
      } else if (e?.code === "expired") {
        // сесія вже завершилась: лобі з повідомленням, нова гра - за кнопкою
        this.wantPlay = false;
        this.stopHeartbeat();
        clearFlockSession();
        this.stored = null;
        this.opts.onNotice?.("expired");
        this.setStatus("ready");
      } else if (e?.code === "taken") {
        this.wantPlay = false;
        this.stopHeartbeat();
        this.setStatus("taken");
        this.socket?.disconnect();
      } else {
        this.setStatus("error");
      }
    });
  }

  private emitResume(saved: StoredFlockSession | null) {
    if (!saved || !isResumable(saved)) {
      // токен прострочений: сервер його вже не тримає
      clearFlockSession();
      this.stored = null;
      this.wantPlay = false;
      this.opts.onNotice?.(saved ? "expired" : null);
      this.setStatus("ready");
      return;
    }
    this.stored = saved;
    this.setStatus("resuming");
    this.socket?.emit("j", { v: PROTOCOL_VERSION, skin: saved.skin, resume: saved.token, resumeOnly: true });
  }

  private persist(connected: boolean) {
    if (!this.stored) return;
    this.stored = { ...this.stored, savedAt: Date.now(), connected };
    saveFlockSession(this.stored);
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => {
      if (this.socket?.connected && this.status === "playing") this.persist(true);
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  /** Увійти в арену (або відродитись після "Тебе з'їли"). */
  join(skin: number, artifact = 0, mode: FlockMode = this.mode, perks: { speed?: number; spawnBoostBonus?: number; spawnBoostMs?: number } = {}, team?: Team, castleMap?: number) {
    this.perks = mode === "castles" || mode === "snow" || mode === "maze" ? {} : perks;
    if (team) this.team = team;
    if (castleMap !== undefined) this.castleMap = castleMap;
    if (mode === "castles" || mode === "snow" || mode === "maze") artifact = 0;
    this.mode = mode;
    this.skin = skin;
    this.artifact = artifact;
    this.wantPlay = true;
    this.opts.onNotice?.(null);
    if (this.model) this.model.resetCamera();
    if (this.socket?.connected) {
      this.socket.emit("j", { v: PROTOCOL_VERSION, skin, artifact, ...(this.arenaId ? { arena: this.arenaId } : {}), ...this.modeFields() });
    }
  }

  /** Поля режиму для `j`: circle / castles (з командою); звичайна арена - без полів. */
  private modeFields() {
    if (this.mode === "circle") return { mode: "circle" };
    if (this.mode === "castles") return { mode: "castles", team: this.team, ...(this.castleMap ? { castleMap: this.castleMap } : {}) };
    if (this.mode === "snow") return { mode: "snow", team: this.team };
    if (this.mode === "maze") return { mode: "maze" };
    return {};
  }

  /** Кінець (або пропуск) анімації смерті: показуємо підсумки. Якщо гравець уже вийшов - нічого. */
  finishDeath() {
    const info = this.pendingDeath;
    if (!info) return;
    this.pendingDeath = null;
    if (this.model) this.model.death = null;
    this.opts.onDying?.(false);
    if (this.disposed) return;
    this.setStatus("dead");
    this.opts.onDeath(info);
  }

  /** Нажатие во время анимации: пропуск (не раньше skipAfterMs). */
  skipDeath() {
    if (this.pendingDeath) this.model?.skipDeath(performance.now());
  }

  sendInput(dir: Dir, split: boolean, thr: boolean, aspect = 1, sprint = false) {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing" || this.pendingDeath || this.away) return;
    // одне число = один текстовий кадр socket.io (бінарне вкладення коштує вдвічі більше на сервері)
    const packed = encodeInputPacked(dir.angle, dir.power, (split ? BTN_SPLIT : 0) | (thr ? BTN_THROW : 0) | (sprint ? BTN_SPRINT : 0), aspect);
    const send = () => s.emit("i", packed);
    if (this.lag > 0) setTimeout(send, this.lag);
    else send();
  }

  /** «Арена»: постріл (кнопка «Стріла» / F); запас і перезарядку перевіряє сервер, без тіла. */
  sendArrow() {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing" || this.pendingDeath || !this.model?.coliseum || this.model.carry <= 0) return;
    s.emit("ar");
  }

  /** «Снежная деревня»: бросок снежка (кнопка «Бросить» / F); запас и перезарядку проверяет сервер, без тела. */
  sendSnowball() {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing" || this.pendingDeath || !(this.model?.snow || this.model?.cfg.castle?.fight) || (this.model.snow && this.model.snowCarry <= 0)) return;
    s.emit("sb");
  }

  /** Командные режимы: «Сыграть ещё раз» после итогов - сервер сразу начинает новый матч (короткий отсчёт). Старый сервер событие игнорирует. */
  sendPlayAgain() {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing" || !this.model?.cfg.castle) return;
    s.emit("pa");
  }

  /** Печатаю в чате игры: сервер на это время не даёт съесть овечку (сигнал надо повторять, пока идёт ввод). */
  sendTyping(on: boolean) {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing") return;
    s.emit("t", on ? 1 : 0);
  }

  /** Швидка фраза: по мережі лише id (сервер перевіряє список і ліміт частоти). */
  sendPhrase(id: number) {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing") return;
    s.emit("q", id);
  }

  /** Свій текст у хмаринку (сервер очищає, фільтрує й обмежує частоту); ліміт довжини - CUSTOM_MAX_LEN (flockPhrases.ts), 77 символів. */
  sendText(text: string) {
    const s = this.socket;
    if (!s?.connected || this.status !== "playing") return;
    s.emit("q", clipCustom(text));
  }

  /** Явний вихід (хрестик): сервер одразу прибирає овечку, без паузи; токен забуваємо. */
  /** Назад у лобі (без виходу з гри): після поразки на «Арені» або по Esc із живої гри; нова гра - за кнопкою «Грати». */
  toLobby(leaveArena = false) {
    // з живої гри (Esc): явний вихід з арени, без паузи на сервері
    if (leaveArena) {
      try {
        this.socket?.emit("x");
      } catch {
        /* ignore */
      }
    }
    this.pendingDeath = null;
    this.wantPlay = false;
    this.stopHeartbeat();
    clearFlockSession();
    this.stored = null;
    this.setStatus("ready");
  }

  leave() {
    this.pendingDeath = null;
    this.wantPlay = false;
    this.stopHeartbeat();
    clearFlockSession();
    this.stored = null;
    try {
      this.socket?.emit("x");
    } catch {
      /* ignore */
    }
    this.dispose();
  }

  /**
   * Закрити клієнт БЕЗ явного виходу (розмонтування, перехід на іншу сторінку): сервер побачить
   * розрив і потримає овечку в паузі; токен лишається для повернення.
   */
  dispose() {
    if (this.disposed) return;
    this.pendingDeath = null;
    if (this.status === "playing" || this.status === "reconnecting") this.persist(false);
    this.disposed = true;
    this.stopHeartbeat();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisible);
      window.removeEventListener("online", this.onOnline);
      window.removeEventListener("pageshow", this.onOnline);
      window.removeEventListener("pagehide", this.onPageHide);
    }
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
  }
}
