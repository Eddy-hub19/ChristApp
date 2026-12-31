import { sharedActivity } from 'src/activity/shared-activity.registry';
import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { authUserCache } from 'src/auth/auth-user-cache';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  FLOCK_CONFIG,
  NUM_SKINS,
  isLobbyHiddenSkin,
  isRemovedSkin,
  teamSkinAllowed,
  isFestiveSkin,
  teamViewRadius,
} from './flock.config';
import { speedOf } from './flock.engine';
import { FlockManager, type FlockHooks } from './flock.manager';
import { enemyOf } from './flock.castles';
import { FlockDailyService } from './flock.daily.service';
import { FlockRubiesService } from './flock.rubies.service';
import { FlockAchievementsService } from './flock.achievements.service';
import { FlockQuestsService } from './flock.quests.service';
import { createSender } from './flock.transport';
import { decodeInput } from './protocol';
import { userActivity } from 'src/chat/activity.registry';
import { FriendsService } from 'src/friends/friends.service';

interface FlockSocket extends Socket {
  data: { userId?: string; name?: string };
}

/**
 * Окремий namespace `/flock`: арена не ділить сокет із чатами. Клієнт підключається
 * тільки при відкритій грі. Автентифікація - той самий JWT, що й у чату.
 */
@WebSocketGateway({
  namespace: '/flock',
  cors: { origin: '*' },
})
export class FlockGateway
  implements OnGatewayInit, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly log = new Logger(FlockGateway.name);
  private ns!: Namespace;
  private manager: FlockManager;
  private unsubscribeFriends: (() => void) | null = null;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
    private readonly daily: FlockDailyService,
    private readonly quests: FlockQuestsService,
    private readonly achievements: FlockAchievementsService,
    private readonly friends: FriendsService,
  ) {
    this.manager = new FlockManager(
      createSender((key) => this.ns?.sockets.get(key)),
      Math.random,
      Date.now,
      {
        onTop1: (userId, connKey) => void this.rewardTop1(userId, connKey),
        onBossKill: (userId, connKey) => void this.rewardBossKill(userId, connKey),
        onCircleWin: (userId, connKey) => void this.rewardCircleWin(userId, connKey),
        onTeamMatchEnd: (s) => void this.settleTeamMatch(s),
        onRaceWin: (s) => void this.settleRaceWin(s),
        // щоденні завдання: лише пам'ять (запис у БД пакетний); про виконане - окреме рідкісне повідомлення `qd`
        onQuest: (userId, connKey, events, flush) => {
          this.achievements.credit(userId, events);
          if (flush) void this.achievements.flushUser(userId);
          void this.quests
            .credit(userId, events)
            .then((done) => {
              if (connKey) for (const slot of done) this.ns?.sockets.get(connKey)?.emit('qd', { slot });
              return flush ? this.quests.flushUser(userId) : undefined;
            })
            .catch((e) => this.log.error(`quests: ${String(e)}`));
        },
        onTigerDown: (win) => void this.settleTiger(win),
        onMass: (userId, mass) => void this.daily.recordMass(userId, mass),
        getStreak: () => this.daily.streakHolder,
        getFriendIds: (userId) => this.friends.peekFriendIds(userId),
        onDeath: (userId, run) =>
          void this.rubies
            .recordRun(userId, run)
            .catch((e) => this.log.error(`recordRun: ${String(e)}`)),
      },
    );
    this.daily.onStreakChange(() => this.manager.streakChanged());
    // дружба поменялась: кэш сброшен - грузим заново, пока арена не пересчитала подсветку (до тех пор она ничего не шлёт)
    this.unsubscribeFriends = this.friends.onChange((ids) => {
      for (const id of ids) void this.friends.friendIds(id).catch(() => undefined);
    });
  }

  /** Нагорода за 1-ше місце: сервер пише в БД і лише потім повідомляє клієнта (подія `r`). */
  private async rewardTop1(userId: string, connKey: string | null) {
    try {
      const res = await this.rubies.awardTop1(userId);
      if (res && connKey) this.ns?.sockets.get(connKey)?.emit('r', res);
    } catch (e) {
      this.log.error(`awardTop1: ${String(e)}`);
    }
  }

  /** Нагорода за Вожака: так само пише в БД, а потім шле клієнту подію `r`. */
  private async rewardBossKill(userId: string, connKey: string | null) {
    try {
      const res = await this.rubies.awardBossKill(userId);
      if (res && connKey) this.ns?.sockets.get(connKey)?.emit('r', res);
    } catch (e) {
      this.log.error(`awardBossKill: ${String(e)}`);
    }
  }

  /** Нагорода за перемогу в режимі «Звужуване коло»: у межах добового ліміту арени, пише сервер, клієнту - подія `r`. */
  private async rewardCircleWin(userId: string, connKey: string | null) {
    try {
      const res = await this.rubies.awardCircleWin(userId);
      if (res && connKey) this.ns?.sockets.get(connKey)?.emit('r', res);
    } catch (e) {
      this.log.error(`awardCircleWin: ${String(e)}`);
    }
  }

  /**
   * Матч «Замки» скінчився: кожній людині - картка нагороди (`tr`). Рубіни лише переможцям, що онлайн, у межах умов:
   * не нічия, матч не коротший за minMatchMs, не AFK; ліміти за добу й проти ботів перевіряє БД (flock.rubies.service).
   */
  private async settleTeamMatch(s: Parameters<NonNullable<FlockHooks['onTeamMatchEnd']>>[0]) {
    const T = FLOCK_CONFIG.teamMode;
    for (const pl of s.players) {
      try {
        const botOnly = s.humanMs[enemyOf(pl.team) - 1] < T.botOnlyEnemyHumanMs;
        let reason: 'lose' | 'draw' | 'short' | 'afk' | 'daily' | 'botLimit' | undefined;
        if (s.win === 0) reason = 'draw';
        else if (s.win !== pl.team) reason = 'lose';
        else if (!pl.connKey) continue;
        else if (s.durationMs < T.minMatchMs) reason = 'short';
        else if (pl.actions < T.afkMinActions || pl.moved < T.afkMinMoveDist) reason = 'afk';
        // завдання «перемогти в Замках»: перемога команди гравця в матчі не проти самих ботів, не короткому, гравець не AFK
        if (s.win === pl.team && !botOnly && s.durationMs >= T.minMatchMs && pl.actions >= T.afkMinActions && pl.moved >= T.afkMinMoveDist) {
          void this.quests
            .credit(pl.userId, [{ kind: 'castles', n: 1, mode: 'add' }])
            .then((done) => {
              if (pl.connKey) for (const slot of done) this.ns?.sockets.get(pl.connKey)?.emit('qd', { slot });
              return this.quests.flushUser(pl.userId);
            })
            .catch((e) => this.log.error(`quests: ${String(e)}`));
        }
        let rubies = 0;
        let balance: number | undefined;
        let botLeft: number;
        if (!reason) {
          const res = await this.rubies.awardTeamWin(pl.userId, s.matchId, botOnly);
          rubies = res.rubies;
          balance = res.balance;
          botLeft = res.botLeft;
          reason = res.reason;
        } else {
          botLeft = await this.rubies.botOnlyLeft(pl.userId);
        }
        if (pl.connKey) {
          this.ns?.sockets.get(pl.connKey)?.emit('tr', {
            rubies,
            ...(balance !== undefined ? { balance } : {}),
            ...(reason ? { reason } : {}),
            botOnly,
            botLeft,
            botLimit: T.botOnlyRewardLimit,
          });
        }
      } catch (e) {
        this.log.error(`settleTeamMatch: ${String(e)}`);
      }
    }
  }

  /**
   * Переможець гонки («Лабіринт» і наступні гоночні режими): рубіни нараховує лише сервер, одна транзакція з унікальним ключем раунду,
   * добовий ліміт спільний для всіх гоночних режимів. Клієнту - подія `rw` (картка підсумків уже показана з `reward.pending`).
   */
  private async settleRaceWin(s: Parameters<NonNullable<FlockHooks['onRaceWin']>>[0]) {
    try {
      const res = await this.rubies.awardRaceWin(s.winnerUserId, s.roundKey);
      if (s.connKey) {
        this.ns?.sockets.get(s.connKey)?.emit('rw', {
          rubies: res.rubies,
          balance: res.balance,
          ...(res.reason ? { reason: res.reason } : {}),
          limit: FLOCK_CONFIG.race.reward.dailyWinLimit,
        });
      }
    } catch (e) {
      this.log.error(`settleRaceWin: ${String(e)}`);
    }
  }

  /**
   * Тигра на «Арені» повалено: кожній людині - картка `tw`. Нагорода (рубіни, смарагд, лічильник, скін) - у БД, одна транзакція з унікальним
   * ключем перемоги; без урону, надто коротка присутність і AFK нагороди не мають (reason).
   */
  private async settleTiger(win: Parameters<NonNullable<FlockHooks['onTigerDown']>>[0]) {
    for (const pl of win.players) {
      try {
        let body: object;
        if (pl.reason) {
          body = { reason: pl.reason, hits: pl.hits, required: FLOCK_CONFIG.coliseum.reward.arrowHitsRequired, rubies: 0, emeralds: 0, ...(await this.rubies.coliseumProgressOf(pl.userId)) };
        } else {
          const res = await this.rubies.settleColiseumWin(pl.userId, win.winId);
          body = { ...res, hits: pl.hits, required: FLOCK_CONFIG.coliseum.reward.arrowHitsRequired };
          if (res.counted && !res.duplicate) {
            void this.quests
              .credit(pl.userId, [{ kind: 'tiger', n: 1, mode: 'add' }])
              .then((done) => {
                if (pl.connKey) for (const slot of done) this.ns?.sockets.get(pl.connKey)?.emit('qd', { slot });
                return this.quests.flushUser(pl.userId);
              })
              .catch((e) => this.log.error(`quests: ${String(e)}`));
          }
        }
        if (pl.connKey) this.ns?.sockets.get(pl.connKey)?.emit('tw', body);
      } catch (e) {
        this.log.error(`settleTiger: ${String(e)}`);
      }
    }
  }

  castlesLobby() {
    return this.manager.castlesLobby();
  }

  snowLobby() {
    return this.manager.snowLobby();
  }

  /** Лобі режиму «Лабіринт» (HTTP): фаза раунду й скільки людей. */
  mazeLobby() {
    return this.manager.mazeLobby();
  }

  afterInit(ns: Namespace) {
    this.ns = ns;
    sharedActivity.register('flock', () => this.manager.sharedGroups());
    // Стиснення кадрів (permessage-deflate) їсть CPU на кожен пакет стану, а виграє копійки (пакет ~70 Б).
    // За замовчуванням воно вимкнене; якщо хтось увімкне його в налаштуваннях сервера - скажемо про це в лог.
    const engineOpts = (
      ns.server as unknown as {
        engine?: { opts?: { perMessageDeflate?: unknown } };
      }
    ).engine?.opts;
    if (engineOpts?.perMessageDeflate) {
      this.log.warn(
        'socket.io perMessageDeflate увімкнено: це зайве навантаження на CPU для ігрового namespace /flock',
      );
    }
    ns.use(async (socket: FlockSocket, next) => {
      try {
        const raw =
          socket.handshake.auth?.token ||
          socket.handshake.headers?.authorization ||
          '';
        const token =
          typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
        if (!token) return next(new Error('unauthorized'));
        const payload = this.jwt.verify(token);
        // той самий кеш, що в JwtStrategy: перепідключення (мережа блимнула) не б'є в БД
        const cached = authUserCache.get(payload.sub) as
          | { id: string; username: string; nickname: string | null }
          | undefined;
        const user =
          cached ??
          (await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, username: true, nickname: true },
          }));
        if (!user) return next(new Error('unauthorized'));
        socket.data.userId = user.id;
        socket.data.name = user.nickname ?? user.username;
        next();
      } catch {
        next(new Error('unauthorized'));
      }
    });
  }

  @SubscribeMessage('j')
  async join(
    @ConnectedSocket() client: FlockSocket,
    @MessageBody()
    body: {
      skin?: unknown;
      /** Бажаний артефакт; сервер перевіряє покупку в БД (куплений - надіваємо, інакше `artifact_locked`). */
      artifact?: unknown;
      resume?: unknown;
      arena?: unknown;
      resumeOnly?: unknown;
      /** Режим арени: 'circle' - «Звужуване коло» (окрема арена); без поля - звичайна. */
      mode?: unknown;
      /** «Замки»: сторона (1 - вівці, 2 - вовки). */
      team?: unknown;
      /** «Замки»: карта (id з teamMode.mapIds), якщо матчу ще нема. */
      castleMap?: unknown;
      /** Версія протоколу клієнта: 2+ читає кущі з `welcome`, без поля - старий клієнт. */
      v?: unknown;
    },
  ) {
    const resume =
      typeof body?.resume === 'string' && /^[0-9a-f]{32}$/.test(body.resume)
        ? body.resume
        : undefined;
    const arena =
      typeof body?.arena === 'number' &&
      Number.isInteger(body.arena) &&
      body.arena > 0
        ? body.arena
        : undefined;
    const userId = client.data.userId!;
    // друзья нужны арене синхронно: прогреваем кэш до входа (обычно уже тёплый)
    await this.friends.friendIds(userId).catch(() => undefined);
    const snowFight = body?.mode === 'snow';
    const castles = body?.mode === 'castles' || snowFight;
    const maze = body?.mode === 'maze';
    // Скін ніколи не підміняється мовчки: недоступний (знятий, схований у лобі вовк, поза нумерацією) - явна помилка `skin_unavailable`.
    // Без поля skin (старий клієнт) беремо обраний у профілі.
    const rawSkin = typeof body?.skin === 'number' ? Math.floor(body.skin) : undefined;
    const wanted = rawSkin ?? (castles ? 0 : await this.rubies.selectedSkinOf(userId));
    if (
      !Number.isInteger(wanted) ||
      wanted < 0 ||
      wanted >= NUM_SKINS ||
      (!castles && (isRemovedSkin(wanted) || isLobbyHiddenSkin(wanted)))
    ) {
      client.emit('e', { code: 'skin_unavailable', skin: rawSkin });
      return;
    }
    // Скін перевіряє сервер: платний без покупки на арену не пускаємо (не підміняємо мовчки).
    // Перевіряємо завжди, навіть із resume: токен міг не підійти, і тоді створюється нова овечка з цим скіном.
    const team = typeof body?.team === 'number' ? Math.floor(body.team) : 0;
    // «Замки»: лише безкоштовні скіни своєї сторони, без артефактів
    // «Снежки»: только праздничные скины (в режиме они бесплатны); «Замки»: безкоштовные скины своей стороны
    if (castles && !resume && !(snowFight ? isFestiveSkin(wanted) : teamSkinAllowed(team, wanted))) {
      client.emit('e', { code: 'skin_side' });
      return;
    }
    if (!castles && !(await this.rubies.canUseSkin(userId, wanted))) {
      client.emit('e', { code: 'skin_locked' });
      return;
    }
    // Артефакт: клієнт лише просить, бонус дає сервер за покупкою в БД (підміна неможлива). Без поля (старий клієнт) - береться надітий у профілі.
    const artifact = castles || maze
      ? 0
      : await this.rubies.resolveArtifact(
          userId,
          typeof body?.artifact === 'number' ? Math.floor(body.artifact) : undefined,
        );
    if (artifact === null) {
      client.emit('e', { code: 'artifact_locked' });
      return;
    }
    if (!client.connected) return;
    const res = this.manager.join(
      client.id,
      userId,
      client.data.name ?? 'Овечка',
      wanted,
      {
        artifact,
        resume,
        arena,
        resumeOnly: body?.resumeOnly === true,
        mode: body?.mode === 'circle' ? 'circle' : snowFight ? 'snow' : castles ? 'castles' : maze ? 'maze' : 'normal',
        team,
        castleMap: typeof body?.castleMap === 'number' ? Math.floor(body.castleMap) : undefined,
        legacyThorns: !(typeof body?.v === 'number' && body.v >= 2),
      },
    );
    if (!res.ok) {
      client.emit('e', { code: res.error, resumeFailed: !!res.resumeFailed, waitMs: res.waitMs });
      return;
    }
    userActivity.add(userId, client.id, { kind: 'game', game: 'flock' });
    // обраний скін запам'ятовуємо в профілі (усі пристрої; безкоштовні теж), не блокуючи вхід
    if (!castles && !maze) void this.rubies.rememberSelectedSkin(userId, wanted).catch(() => undefined);
    client.emit('w', {
      pid: res.pid,
      arenaId: res.arenaId,
      resumeToken: res.token,
      resumed: !!res.resumed,
      resumeFailed: !!res.resumeFailed,
      pauseMs: FLOCK_CONFIG.resumePauseMs,
      world: FLOCK_CONFIG.worldSize,
      /** Кущі арени: один раз тут, у пакетах стану їх більше нема (для клієнтів v2+). */
      thorns: res.thorns,
      /** Вид карти арени (палітра на клієнті); без поля (старий сервер) - 0. */
      map: res.mapId,
      /** Вигляд кущів карти (bush | autumn | fir): клієнт малює спрайт за ним; без поля - за номером карти. */
      thornStyle: res.thornStyle,
      /** «Арена»: коло, ворота, колони й камені, стріли на землі, запас стріл; без поля - не «Арена». */
      coliseum: res.coliseum,
      /** Річка лави карти «Вулкан»: { y0, y1, bridges: [{x0,x1}] }; без поля - лави нема. */
      lava: res.lava,
      /** «Цукеркова країна»: { p, s - зони [x, y, r], pf, sf - уповільнення }; без поля - не ця карта. Сервер і клієнт рахують однією формулою (candyFactor). */
      candy: res.candy,
      /** «Зимовий мороз»: каток { x, y, r, maxSec, minSec, mh, rec }; без поля - інша карта. Тріщини клієнт рахує тією самою формулою. */
      ice: res.ice,
      /** «Острів скарбів»: { cx, cy, r, y0, y1, b: мости [x0, x1][], maxMass, shark, shore }; без поля - інша карта. Клієнт рахує воду й міст тими самими формулами. */
      treasure: res.treasure,
      /** «Снежная деревня»: { g, n, lv, ms, d - сетка снега строкой цифр, balls: [id, x, y][], carry, have, range, speed }; без поля - другая карта. */
      snow: res.snow,
      /** «Рождественская история»: геометрия озера, мостов и препятствий; без поля - другая карта. */
      valley: res.valley,
      /** Зірки «Зорепаду» на момент входу: { id, x, y, fall - мс до приземлення }. */
      stars: res.stars,
      /** Карта «Небо»: { t - час світу, c - хмари, syncMs, grace }; без поля - не «Небо». Далі події `sy` (годинник, «Крильця») і `fl` (падіння). */
      sky: res.sky,
      /** «Дощ» на момент входу: { l, y, d, p: [[id, x, y, r]] }; без поля - дощу нема. */
      rain: res.rain,
      /** «Вітер» на момент входу: { a, w, l }; без поля - вітру нема. Сила й формула для передбачення - windSpeed0/windMassHalf. */
      wind: res.wind,
      windSpeed0: speedOf(FLOCK_CONFIG.startMass) * FLOCK_CONFIG.wind.strength,
      windMassHalf: FLOCK_CONFIG.wind.massHalf,
      /** «Сопілка пастуха»: радіус дії в радіусах клітини власника. */
      pipeRadius: FLOCK_CONFIG.pipe.radiusCells,
      /** Режим арени ('circle' - «Звужуване коло») і стан кола: { x, y, r0, r1, hold, shrink, stage, stages }. */
      mode: res.mode,
      circle: res.circle,
      /** Карта «Ніч»: формула радіуса світла (клієнт передбачає ту саму). */
      night: res.night
        ? {
            minR: FLOCK_CONFIG.night.minR,
            perSqrtMass: FLOCK_CONFIG.night.perSqrtMass,
            maxR: FLOCK_CONFIG.night.maxR,
            lanternMul: FLOCK_CONFIG.night.lanternMul,
            jarMul: FLOCK_CONFIG.night.jarMul,
            foodBonus: FLOCK_CONFIG.night.foodBonus,
            chargeCap: FLOCK_CONFIG.night.chargeCap,
            maxTotal: FLOCK_CONFIG.night.maxTotal,
            bossHalo: FLOCK_CONFIG.night.bossHalo,
            margin: FLOCK_CONFIG.night.sendMargin,
          }
        : undefined,
      /** «Замки»: { team, river, castles, steal, speed, mass, carrySlow, waterSlow, seed, world }. */
      castle: res.castle,
      /** «Лабіринт»: { kind, phase, left, seed, maze, move, eat, view, hint, timings, reward, roster, you, vis, ... } - див. docs/flock-maze.md. */
      race: res.race,
      /** На скільки калюжа уповільнює клітини (частка), для передбачення на клієнті. */
      rainSlow: FLOCK_CONFIG.rain.slowFraction,
      /** Серія днів на 1-му місці: { p - pid держателя тут (0 - нема), d - днів }; далі приходить подією `sk`. */
      streak: res.streak,
      /** Піврозмір спрайта їжі (світові одиниці). */
      foodRadius: FLOCK_CONFIG.foodRadius,
      chunk: FLOCK_CONFIG.chunkSize,
      tickHz: FLOCK_CONFIG.tickHz,
      radiusK: FLOCK_CONFIG.radiusK,
      speed: {
        base: FLOCK_CONFIG.baseSpeed,
        exp: FLOCK_CONFIG.speedMassExp,
        min: FLOCK_CONFIG.minSpeed,
        boost: FLOCK_CONFIG.speedMultiplier,
        /** Розгін на старті: +частка швидкості, що спадає до 0 за durations.boost. */
        spawnBoost: FLOCK_CONFIG.spawnBoost.speedBonus,
        /** «Прискорення»: клієнт передбачає ту саму формулу (flockModel.speedOf). */
        sprint: { ...FLOCK_CONFIG.sprint },
      },
      durations: {
        ...FLOCK_CONFIG.bonusDurations,
        boost: FLOCK_CONFIG.spawnBoost.durationMs,
        /** Заряд світла від їжі «Ночі»: remainingMs = заряд x 100. */
        light: FLOCK_CONFIG.night.chargeCap * 100,
      },
      magnetRadius: FLOCK_CONFIG.magnetRadius,
      view: res.race
        ? { base: FLOCK_CONFIG.maze.viewRadius, perSqrtMass: 0, max: FLOCK_CONFIG.maze.viewRadius }
        : res.castle
        ? { base: teamViewRadius(), perSqrtMass: 0, max: teamViewRadius() }
        : {
            base: FLOCK_CONFIG.viewBase,
            perSqrtMass: FLOCK_CONFIG.viewPerSqrtMass,
            max: FLOCK_CONFIG.viewMax,
          },
      /** «Орлиний зір»: у скільки разів камера клієнта відсувається, поки діє бонус. */
      eagleZoom: FLOCK_CONFIG.eagle.zoom,
    });
  }

  @SubscribeMessage('i')
  input(@ConnectedSocket() client: FlockSocket, @MessageBody() body: unknown) {
    // число (одним текстовим кадром) - основний формат; бінарні 3-4 байти - сумісність зі старими клієнтами
    const msg = decodeInput(body as number | ArrayBuffer | Uint8Array);
    if (!msg) return;
    this.manager.input(
      client.id,
      msg.angle,
      msg.power,
      msg.split,
      msg.throw,
      msg.aspect,
      msg.sprint,
    );
  }

  /** Клієнт згорнув застосунок: пауза овечки, без зайвого трафіку (див. FlockManager.away). */
  @SubscribeMessage('aw')
  away(@ConnectedSocket() client: FlockSocket) {
    this.manager.away(client.id);
  }

  /** Клієнт повернувся на тому ж сокеті: зняти паузу й надіслати свіжий знімок (див. FlockManager.back). */
  @SubscribeMessage('bk')
  back(@ConnectedSocket() client: FlockSocket) {
    this.manager.back(client.id);
  }

  /** «Арена»: постріл стрілою (кнопка «Стріла» / F). Без тіла; ліміти (запас, перезарядка, стріл у польоті) перевіряє сервер. */
  @SubscribeMessage('ar')
  arrow(@ConnectedSocket() client: FlockSocket) {
    this.manager.shoot(client.id);
  }

  /** Печатаю в чате игры: 1 - печатает, 0 - закончил. */
  @SubscribeMessage('t')
  typing(@ConnectedSocket() client: FlockSocket, @MessageBody() body: unknown) {
    this.manager.setTyping(client.id, body === 1 || body === true);
  }

  /** «Снежная деревня»: бросок снежка (кнопка «Бросить» / F). Без тела. */
  @SubscribeMessage('sb')
  snowball(@ConnectedSocket() client: FlockSocket) {
    this.manager.throwSnowball(client.id);
  }

  /** Командні режими: «Зіграти ще раз» після підсумків - одразу новий матч. Без тіла. */
  @SubscribeMessage('pa')
  playAgain(@ConnectedSocket() client: FlockSocket) {
    this.manager.playAgain(client.id);
  }

  /** Швидка фраза: тіло - лише id (число). Невідомий id / частота / мертвий гравець - мовчки ігноруються. */
  @SubscribeMessage('q')
  phrase(@ConnectedSocket() client: FlockSocket, @MessageBody() body: unknown) {
    // рядок - свій текст (очищення, фільтр, мут, суворий ліміт); число - готова фраза
    if (typeof body === 'string') {
      const res = this.manager.sayText(client.id, body);
      if (!res.ok && (res.reason === 'profanity' || res.reason === 'muted' || res.reason === 'disabled'))
        client.emit('qr', { r: res.reason });
      return;
    }
    this.manager.say(client.id, body);
  }

  /** Заглушити гравця (свій текст) на minutes хв; 0 - зняти. Лише пам'ять процесу. */
  muteUser(userId: string, minutes: number) {
    return this.manager.muteUser(userId, minutes);
  }
  activeMutes() {
    return this.manager.activeMutes();
  }
  mutedUntil(userId: string) {
    return this.manager.mutedUntil(userId);
  }
  recentSays() {
    return this.manager.recentSays();
  }

  @SubscribeMessage('x')
  leave(@ConnectedSocket() client: FlockSocket) {
    this.manager.leave(client.id);
    if (client.data.userId) userActivity.remove(client.data.userId, client.id, { kind: 'game', game: 'flock' });
  }

  /** Розрив зʼєднання не з волі гравця: овечка лишається в паузі (явний вихід іде через `x`). */
  handleDisconnect(client: FlockSocket) {
    this.manager.disconnect(client.id);
    if (client.data.userId) userActivity.removeSocket(client.data.userId, client.id);
  }

  /** Чи є зараз живі гравці (для статусу "грає в Отару"). */
  getStats() {
    return this.manager.stats();
  }

  /** Арени для адмінки «Процеси»: без важких полів (розбивка тіка, байти), лише те, що показуємо. */
  getAdminStats() {
    return this.manager.stats().map((a) => ({
      id: a.id,
      humans: a.humans,
      bots: a.bots,
      botsActive: a.botsActive,
      botsRetiring: a.botsRetiring,
      botsTarget: a.botsTarget,
      botsLoadCap: a.botsLoadCap,
      hz: a.hz,
      load: a.load,
      decisions: a.decisions.slice(-10),
      mapId: a.mapId,
      mode: a.mode,
      startedAt: a.startedAt,
      mapChangesAt: a.mapChangesAt,
    }));
  }

  /** Адмінка: примусова карта наступної арени й параметри чергування. */
  mapAdmin() {
    return this.manager.mapAdmin();
  }
  setNextMap(id: number | null) {
    return this.manager.setNextMap(id);
  }
  recreateEmptyArenas() {
    return this.manager.recreateEmptyArenas();
  }
  retireArenas() {
    this.manager.retireArenas();
  }

  onModuleDestroy() {
    this.unsubscribeFriends?.();
    this.manager.dispose();
    this.log.log('flock arenas disposed');
  }
}
