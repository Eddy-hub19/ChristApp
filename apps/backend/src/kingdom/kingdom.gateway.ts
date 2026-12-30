import { sharedActivity } from 'src/activity/shared-activity.registry';
import { flags } from 'src/flags/flag-registry';
import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { funMask } from './kingdom.fun';
import { SECRET } from './kingdom.config';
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
import { NUM_SKINS, isLobbyHiddenSkin, isRemovedSkin } from 'src/flock/flock.config';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { KingdomEconomyService } from './economy/economy';
import { KingdomShopService, SHOP, isVipSkin, isOceanSkin } from './kingdom.shop';
import { adminCan } from 'src/admin/access/role-registry';
import { KingdomManager, cleanName, type EnterOpts } from './kingdom.manager';
import { PrismaKingdomStore, PrismaKingdomTestStore } from './kingdom.store';
import { isScenarioEvent } from './kingdom.scenario';
import { isTestSkin, KingdomTesterService } from './kingdom.tester';
import { TrainingGround } from './tutorial/training';
import { ReplayGround } from './kingdom.replay';

interface KingdomSocket extends Socket {
  data: { userId?: string; name?: string; observeTimer?: ReturnType<typeof setInterval>; test?: boolean; training?: boolean; replay?: boolean };
}

/**
 * Namespace `/kingdom`: окремо від `/flock` і чатів, підключається лише при відкритій грі. Та сама авторизація (JWT + кеш користувача).
 * Події: `kc` (своє королівство), `kk` (продовжити останнє), `kj {code}` (за запрошенням), `i [кут, сила]`, `x`.
 */
/** Лимит пакетов на сокет: пополнение в секунду, ёмкость «ведра», сколько лишних подряд до отключения. */
const FLOOD_RATE = 40;
const FLOOD_BURST = 80;
const FLOOD_KICK = 400;

const OBSERVER_TTL_S = 30 * 60;
const observerSecret = () => `${process.env.JWT_SECRET}:kingdom-observe`;

@WebSocketGateway({ namespace: '/kingdom', cors: { origin: '*' } })
export class KingdomGateway implements OnGatewayInit, OnGatewayDisconnect, OnModuleDestroy {
  private readonly log = new Logger(KingdomGateway.name);
  private ns!: Namespace;
  readonly manager: KingdomManager;
  /** Тестовые королевства: своё хранилище, без наград и рубинов. */
  readonly testManager: KingdomManager;
  /** «Глава 0»: личные учебные поляны в памяти, без БД, наград и рубинов. */
  readonly training: TrainingGround;
  /** Повторное прохождение пройденных глав: личные копии в памяти, без наград. */
  readonly replay: ReplayGround;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
    private readonly shop: KingdomShopService,
    store: PrismaKingdomStore,
    testStore: PrismaKingdomTestStore,
    private readonly tester: KingdomTesterService,
    economy: KingdomEconomyService,
  ) {
    const nameOf = async (userId: string) => {
      const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { username: true, nickname: true } });
      return u ? (u.nickname ?? u.username) : null;
    };
    const nothing = () => Promise.resolve({ rubies: 0, balance: 0, duplicate: true });
    this.testManager = new KingdomManager({
      store: testStore,
      send: (key, event, payload) => this.ns?.sockets.get(key)?.emit(event, payload),
      reward: nothing,
      rewardKey: nothing,
      claimed: () => Promise.resolve([]),
      nameOf,
      preview: () => true,
      sandbox: true,
      log: (m) => this.log.error(m),
    });
    this.training = new TrainingGround({
      send: (key, event, payload) => this.ns?.sockets.get(key)?.emit(event, payload),
      nameOf,
      log: (m) => this.log.error(m),
    });
    this.replay = new ReplayGround({
      send: (key, event, payload) => this.ns?.sockets.get(key)?.emit(event, payload),
      nameOf,
      log: (m) => this.log.error(m),
    });
    this.manager = new KingdomManager({
      chapterOpen: (chapter, uid) => flags.chapterOpen(chapter, uid),
      store,
      send: (key, event, payload) => this.ns?.sockets.get(key)?.emit(event, payload),
      rewardOf: async (chapter) => (await economy.load()).get(`reward:${chapter}`),
      secretReward: async () => (await economy.load()).get('reward:secret'),
      reward: (userId, chapter, amount) => this.rubies.awardKingdomChapter(userId, chapter, amount),
      rewardKey: (userId, key, amount) => this.rubies.awardKingdomKey(userId, key, amount),
      finale: (id, state, chapter, uids, amount) =>
        this.rubies.awardKingdomFinale(uids, chapter - 1, amount, (tx) => store.saveFinale(tx, id, state, chapter)),
      carpetReady: (userId, readyAt) => {
        const carpetReadyAt = new Date(readyAt);
        return this.prisma.kingdomPerk.upsert({ where: { userId }, create: { userId, carpetReadyAt }, update: { carpetReadyAt } });
      },
      claimed: async (userId) => {
        const rows = await this.prisma.kingdomReward.findMany({ where: { userId, key: { startsWith: 'chapter:' } }, select: { key: true } });
        return rows.map((r) => Number(r.key.slice('chapter:'.length))).filter((n) => Number.isInteger(n)).sort((a, b) => a - b);
      },
      nameOf,
      log: (m) => this.log.error(m),
    });
  }

  afterInit(ns: Namespace) {
    this.ns = ns;
    sharedActivity.register('kingdom', () => this.manager.sharedGroups());
    // защита от флуда: у каждого сокета «ведро» на все события (обычный игрок шлёт до ~15 пакетов/с), лишние молча отбрасываются,
    // а при долгом переполнении соединение закрывается
    ns.on('connection', (s: KingdomSocket) => {
      let tokens = FLOOD_BURST;
      let at = Date.now();
      let over = 0;
      s.use((_packet, next) => {
        const now = Date.now();
        tokens = Math.min(FLOOD_BURST, tokens + ((now - at) / 1000) * FLOOD_RATE);
        at = now;
        if (tokens >= 1) {
          tokens--;
          over = 0;
          next();
          return;
        }
        if (++over > FLOOD_KICK) s.disconnect(true);
      });
    });
    ns.use(async (socket: KingdomSocket, next) => {
      try {
        const raw = socket.handshake.auth?.token || socket.handshake.headers?.authorization || '';
        const token = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
        if (!token) return next(new Error('unauthorized'));
        const payload = this.jwt.verify(token);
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

  /** Менеджер комнаты, в которой сейчас сокет. */
  private of(c: KingdomSocket): KingdomManager {
    return c.data.replay ? this.replay.manager : c.data.training ? this.training.manager : c.data.test ? this.testManager : this.manager;
  }

  /**
   * Билет наблюдателя: выдаётся только админ-API (права и журнал там). Подписан отдельным ключом, поэтому не годится
   * как токен входа, а токен входа не годится как билет.
   */
  issueObserverTicket(userId: string, code: string): { ticket: string; expiresIn: number } {
    return { ticket: this.jwt.sign({ sub: userId, room: code }, { secret: observerSecret(), expiresIn: OBSERVER_TTL_S }), expiresIn: OBSERVER_TTL_S };
  }

  private readObserverTicket(ticket: unknown, userId: string): { code: string; exp: number } | null {
    if (typeof ticket !== 'string') return null;
    try {
      const p = this.jwt.verify<{ sub: string; room: string; exp: number }>(ticket, { secret: observerSecret() });
      return p.sub === userId && adminCan(userId, 'games.manage') ? { code: p.room, exp: p.exp * 1000 } : null;
    } catch {
      return null;
    }
  }

  /** Административное наблюдение: `{ticket}`. Единственный вход в этот режим; обычные `kk`/`kj` его не включают. */
  @SubscribeMessage('ob')
  async observe(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { ticket?: unknown } | undefined) {
    const userId = c.data.userId!;
    const access = this.readObserverTicket(b?.ticket, userId);
    if (!access) {
      c.emit('e', { code: 'closed', reason: 'revoked' });
      return;
    }
    this.testManager.leave(c.id);
    this.training.manager.leave(c.id);
    this.replay.manager.leave(c.id);
    c.data.replay = false;
    c.data.test = false;
    c.data.training = false;
    const res = await this.manager.observe(c.id, access.code);
    if (!c.connected) return void this.manager.leave(c.id);
    if (!res.ok) {
      c.emit('e', { code: res.error });
      return;
    }
    c.emit('w', res.welcome);
    // срок билета и права действуют и на уже открытое наблюдение
    clearInterval(c.data.observeTimer);
    c.data.observeTimer = setInterval(() => {
      if (!this.manager.isObserving(c.id)) return clearInterval(c.data.observeTimer);
      if (Date.now() < access.exp && adminCan(userId, 'games.manage')) return;
      clearInterval(c.data.observeTimer);
      this.manager.leave(c.id);
      c.emit('e', { code: 'closed', reason: 'revoked' });
    }, 15_000);
  }

  /** Отозвать доступ тестировщика: активные подключения выгоняются сразу. */
  async revokeTester(userId: string): Promise<void> {
    await this.testManager.kickUser(userId);
  }

  /** Скин допустим: обычный (как в «Отаре») или VIP-скин королевства при isVip. */
  private async skinOk(userId: string, skin: number): Promise<boolean> {
    if (!Number.isInteger(skin) || skin < 0) return false;
    if (isVipSkin(skin)) return this.shop.canUseVipSkin(userId, skin);
    if (isOceanSkin(skin)) return this.shop.ownsOceanSkin(userId, skin);
    if (skin === SECRET.skin) return this.shop.ownsDiamondSkin(userId);
    return skin < NUM_SKINS && !isRemovedSkin(skin) && !isLobbyHiddenSkin(skin) && (await this.shop.canUseFlockSkin(userId, skin));
  }

  private async perksOf(userId: string) {
    const p = await this.shop.perks(userId);
    const premium = await this.shop.isVip(userId);
    const canUseWings = p.wingsOwned && premium;
    return { speedMul: SHOP.speedMul[p.speedLvl] ?? 1, body: p.body, canUseWings, parrotOwned: p.parrotOwned, funOwn: funMask(p.funOwned), wear: funMask(p.wear), premium, carpetReadyAt: p.carpetReadyAt };
  }

  /** Обновить скин и покупки без перезахода: `{skin?}` (после покупки в магазине или смены скина). */
  @SubscribeMessage('pk')
  async refreshPerks(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown } | undefined) {
    const userId = c.data.userId!;
    // в тестовой комнате параметры задаёт только панель тестировщика
    if (c.data.training || c.data.replay) return;
    if (c.data.test) return this.tester.apply(this.testManager, c.id);
    const raw = typeof b?.skin === 'number' ? Math.floor(b.skin) : await this.rubies.selectedSkinOf(userId);
    if (!(await this.skinOk(userId, raw))) {
      c.emit('ue', { c: 'skin' });
      return;
    }
    this.manager.applyPerks(c.id, raw, await this.perksOf(userId));
  }

  private async enter(client: KingdomSocket, body: { skin?: unknown; code?: unknown; mode?: unknown; name?: unknown } | undefined, kind: 'create' | 'open' | 'join') {
    const userId = client.data.userId!;
    let opts: EnterOpts;
    if (kind === 'create') {
      opts = { action: 'create', mode: body?.mode === 'solo' ? 'solo' : 'coop', name: cleanName(body?.name) };
    } else {
      const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : undefined;
      if (code === undefined && kind === 'open') opts = { action: 'latest' };
      else if (code && /^[A-Z2-9]{6}$/.test(code)) opts = { action: kind, code };
      else {
        client.emit('e', { code: 'notfound' });
        return;
      }
    }
    // Скін: просимо в клієнта, перевіряє сервер (той самий canUseSkin, що й в «Отарі»); без поля - обраний у профілі.
    const raw = typeof body?.skin === 'number' ? Math.floor(body.skin) : undefined;
    const skin = raw ?? (await this.rubies.selectedSkinOf(userId));
    if (!(await this.skinOk(userId, skin))) {
      client.emit('e', { code: 'skin' });
      return;
    }
    if (!client.connected) return;
    this.testManager.leave(client.id);
    this.training.manager.leave(client.id);
    this.replay.manager.leave(client.id);
    client.data.replay = false;
    client.data.test = false;
    client.data.training = false;
    const res = await this.manager.enter(client.id, userId, client.data.name ?? 'Овечка', skin, opts, await this.perksOf(userId));
    if (!client.connected) {
      this.manager.leave(client.id);
      return;
    }
    if (!res.ok) client.emit('e', { code: res.error });
    else client.emit('w', res.welcome);
  }

  /**
   * Тестовое королевство: `['create', {mode, name, chapter?, event?}]`, `['open'|'join', {code}]`.
   * Права проверяются по БД, клиентским флагам не доверяем.
   */
  @SubscribeMessage('te')
  async testEnter(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const userId = c.data.userId!;
    const [kind, raw] = Array.isArray(b) ? b : [b];
    const body = (raw && typeof raw === 'object' ? raw : {}) as { skin?: unknown; code?: unknown; mode?: unknown; name?: unknown; chapter?: unknown; event?: unknown };
    if (kind !== 'create' && kind !== 'open' && kind !== 'join') return;
    if (!(await this.tester.allowed(userId))) {
      c.emit('e', { code: 'closed', reason: 'revoked' });
      return;
    }
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (kind !== 'create' && !/^[A-Z2-9]{6}$/.test(code)) {
      c.emit('e', { code: 'notfound' });
      return;
    }
    const skin = typeof body.skin === 'number' && isTestSkin(body.skin) ? body.skin : 0;
    const opts: EnterOpts = kind === 'create' ? { action: 'create', mode: body.mode === 'solo' ? 'solo' : 'coop', name: cleanName(body.name) } : { action: kind, code };
    this.manager.leave(c.id);
    this.training.manager.leave(c.id);
    this.replay.manager.leave(c.id);
    c.data.replay = false;
    c.data.training = false;
    c.data.test = true;
    const name = c.data.name ?? 'Овечка';
    let res = await this.testManager.enter(c.id, userId, name, skin, opts);
    if (res.ok && kind === 'create') {
      // новая комната сразу готовится под выбранную главу или сцену
      const welcome = res.welcome as { code: string };
      const event = isScenarioEvent(body.event) ? body.event : undefined;
      const chapter = typeof body.chapter === 'number' ? body.chapter : 1;
      this.testManager.leave(c.id);
      await this.testManager.evict(welcome.code, 'left');
      this.tester.perksOf(welcome.code, userId, skin);
      await this.tester.prepare(welcome.code, userId, name, { chapter, event });
      res = await this.testManager.enter(c.id, userId, name, skin, { action: 'open', code: welcome.code });
      const session = this.testManager.session(c.id);
      if (session) this.tester.sceneWeather(session.room, { chapter, event });
    }
    if (!c.connected) {
      this.testManager.leave(c.id);
      return;
    }
    if (!res.ok) {
      c.emit('e', { code: res.error });
      return;
    }
    const roomCode = (res.welcome as { code: string }).code;
    this.tester.perksOf(roomCode, userId, skin);
    c.emit('w', { ...res.welcome, test: true });
    this.tester.apply(this.testManager, c.id);
  }

  /** «Глава 0»: войти на свою учебную поляну (повторный вход открывает ту же). */
  @SubscribeMessage('tn')
  async trainingEnter(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown } | undefined) {
    const userId = c.data.userId!;
    const raw = typeof b?.skin === 'number' ? Math.floor(b.skin) : await this.rubies.selectedSkinOf(userId);
    const skin = (await this.skinOk(userId, raw)) ? raw : 0;
    this.manager.leave(c.id);
    this.testManager.leave(c.id);
    this.replay.manager.leave(c.id);
    c.data.replay = false;
    c.data.test = false;
    c.data.training = true;
    const res = await this.training.enter(c.id, userId, c.data.name ?? 'Овечка', skin);
    if (!c.connected) return void this.training.manager.leave(c.id);
    if (!res.ok) c.emit('e', { code: res.error });
    else c.emit('w', res.welcome);
  }

  /** «Глава 0» пройдена или пропущена: поляна больше не нужна. */
  @SubscribeMessage('tnx')
  async trainingDone(@ConnectedSocket() c: KingdomSocket) {
    if (!c.data.training) return;
    this.training.manager.leave(c.id);
    c.data.training = false;
    await this.training.drop(c.data.userId!);
  }

  /**
   * Повторить пройденную главу: `{chapter, skin?}`. Пройдена ли она, решает сервер по своим королевствам игрока; глава должна быть
   * доступна конфигом кампании. Настоящее королевство не открывается и не меняется.
   */
  @SubscribeMessage('rp')
  async replayEnter(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { chapter?: unknown; skin?: unknown } | undefined) {
    const userId = c.data.userId!;
    const chapter = b?.chapter;
    const { rooms } = await this.manager.list(userId);
    if (typeof chapter !== 'number' || !Number.isInteger(chapter) || chapter < 1 || !rooms.some((r) => chapter < r.chapter && chapter <= r.end)) {
      c.emit('e', { code: 'notfound' });
      return;
    }
    const raw = typeof b?.skin === 'number' ? Math.floor(b.skin) : await this.rubies.selectedSkinOf(userId);
    const skin = (await this.skinOk(userId, raw)) ? raw : 0;
    this.manager.leave(c.id);
    this.testManager.leave(c.id);
    this.training.manager.leave(c.id);
    c.data.test = false;
    c.data.training = false;
    c.data.replay = true;
    const res = await this.replay.enter(c.id, userId, c.data.name ?? 'Овечка', skin, chapter);
    if (!c.connected) return void this.replay.manager.leave(c.id);
    if (!res.ok) c.emit('e', { code: res.error });
    else c.emit('w', res.welcome);
  }

  /** Повторное прохождение окончено или брошено. */
  @SubscribeMessage('rpx')
  async replayDone(@ConnectedSocket() c: KingdomSocket) {
    if (!c.data.replay) return;
    this.replay.manager.leave(c.id);
    c.data.replay = false;
    await this.replay.drop(c.data.userId!);
  }

  /** Команда панели тестировщика: `[op, arg?]`, ответ - через ack. */
  @SubscribeMessage('tt')
  async testCommand(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    if (!c.data.test) return { ok: false, error: 'forbidden' };
    const res = await this.tester.run(this.testManager, c.id, c.data.name ?? '', op, arg);
    if (res.error === 'forbidden') await this.revokeTester(c.data.userId!);
    return res;
  }

  /** Новое королевство: `{skin, mode: 'solo'|'coop', name?}`. */
  @SubscribeMessage('kc')
  create(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown; mode?: unknown; name?: unknown }) {
    return this.enter(c, b, 'create');
  }

  /** Продолжить: `{skin, code}` - конкретное королевство, без кода - последнее. */
  @SubscribeMessage('kk')
  continueGame(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown; code?: unknown }) {
    return this.enter(c, b, 'open');
  }

  /** Приглашение по коду (кооператив). */
  @SubscribeMessage('kj')
  join(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown; code?: unknown }) {
    return this.enter(c, b, 'join');
  }

  /** Намір руху: `[кут (рад), сила 0..1]`. Усе інше сервер вирішує сам. */
  @SubscribeMessage('i')
  input(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    if (Array.isArray(b)) this.of(c).input(c.id, b[0], b[1]);
  }

  /** Змах мечем (кнопка). Кулдаун і влучання рахує сервер. */
  /** Достать/убрать меч (`q`, опционально true/false). */
  @SubscribeMessage('q')
  equip(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.of(c).equip(c.id, b);
  }

  @SubscribeMessage('z')
  swing(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).swing(c.id);
    if (code === 'noammo' || code === 'guard') c.emit('ue', { c: code });
  }

  /** Оружие: `0` меч, `1` лук. */
  @SubscribeMessage('wp')
  weapon(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).weapon(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Щит: поднять/опустить (`true`/`false`). */
  @SubscribeMessage('gd')
  guard(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).guard(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Крылья: `'on'`/`'off'` надеть/снять, `'up'` взлёт, `'down'` посадка. Доступ проверяется каждый раз. */
  @SubscribeMessage('wg')
  async wings(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const op = Array.isArray(b) ? b[0] : b;
    if (op !== 'on' && op !== 'off' && op !== 'up' && op !== 'down') return;
    const test = c.data.test ? this.testManager.session(c.id) : null;
    const can = test ? this.tester.perksOf(test.code, test.uid).wings : await this.shop.canUseWings(c.data.userId!);
    const code = this.of(c).wings(c.id, can, op);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Автодобыча: включить/выключить (настройка игрока). */
  /** Статистика глав: спрашивают один раз при открытии карты. */
  @SubscribeMessage('st')
  chapterTimes(@ConnectedSocket() c: KingdomSocket) {
    return { times: this.of(c).chapterStats(c.id) ?? {} };
  }

  @SubscribeMessage('ag')
  autoGather(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.of(c).autoGather(c.id, Array.isArray(b) ? b[0] : b);
  }

  /** Ручная добыча одним ударом (когда автодобыча выключена). Тихо игнорирует перезарядку и пустое место. */
  @SubscribeMessage('gt')
  gather(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).gather(c.id);
    if (code === 'cap') c.emit('ue', { c: code });
  }

  /** Взаємодія з будівлею: `[siteId, op, a?, b?]`. Помилку (`ue {c}`) отримує лише той, хто питав. */
  @SubscribeMessage('u')
  use(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    if (!Array.isArray(b) || b.length < 2 || b.length > 4) return;
    const code = this.of(c).use(c.id, b[0], b[1], b[2], b[3]);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Съесть плод из рюкзака (`y` + код a|p|b): лечит; отказ - `ue`. */
  /** Выбросить из рюкзака: `[код | '*', сколько?]`; отказ - `ue`. */
  @SubscribeMessage('dr')
  drop(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    if (!Array.isArray(b) || b.length < 1 || b.length > 2) return;
    const code = this.of(c).drop(c.id, b[0], b[1]);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Сесть в лодку / выйти на берег. */
  @SubscribeMessage('bd')
  board(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).board(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('ct')
  cart(@ConnectedSocket() c: KingdomSocket, @MessageBody() action: unknown) {
    const code = this.of(c).cart(c.id, action);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Поручение помощнику: [поручение, сколько доставить (0 - без ограничения)]. */
  @SubscribeMessage('hl')
  helper(@ConnectedSocket() c: KingdomSocket, @MessageBody() body: unknown) {
    const [order, amount] = Array.isArray(body) ? body : [body];
    const code = this.of(c).helper(c.id, order, amount);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Переносной сундук: поднять, поставить, положить, забрать. */
  @SubscribeMessage('cb')
  chest(@ConnectedSocket() c: KingdomSocket, @MessageBody() action: unknown) {
    const code = this.of(c).chest(c.id, action);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Рыбалка: бросок, подсечка или вытащить удочку. */
  @SubscribeMessage('nb')
  neckBell(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, on] = Array.isArray(b) ? b : [b];
    const code = this.of(c).neckBell(c.id, op, on);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('fs')
  fish(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).fish(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Голосовой чат: сигнал WebRTC (SDP/ICE) партнёру по королевству. Аудио через сервер не идёт. */
  @SubscribeMessage('vs')
  voice(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.of(c).voice(c.id, Array.isArray(b) ? b[0] : b);
  }

  /** Костёр и казан: `[op, id?, arg?]`. */
  @SubscribeMessage('cf')
  camp(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a, x] = Array.isArray(b) ? b : [b];
    const code = this.of(c).camp(c.id, op, a, x);
    if (code !== 'ok') c.emit('ue', { c: code, scope: typeof op === 'string' && op.startsWith('bench') ? 'bench' : undefined });
  }

  /** Снять попугая или вернуть его (`true`/`false`), как крылья. */
  @SubscribeMessage('pt')
  parrotWear(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).setParrot(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Реплика своего попугая, чтобы её услышал напарник (только номера фраз). */
  @SubscribeMessage('pr')
  parrot(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.of(c).parrot(c.id, b);
  }

  /** Эмоция над овечкой: `[id]`; шлём только номер. */
  /** Танец и инструменты: `[вид, мелодия]`, вид 0 - прекратить. Владение проверяет комната. */
  @SubscribeMessage('fa')
  funAct(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [kind, tune] = Array.isArray(b) ? b : [b];
    const code = this.of(c).act(c.id, kind, tune);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Ковёр-самолёт: call, join, decline, land, pass, accept, deny. Premium и перезарядка - из БД на каждый вызов. */
  @SubscribeMessage('fc')
  async carpet(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const op = Array.isArray(b) ? b[0] : b;
    if (c.data.test || c.data.training || c.data.replay) return;
    if (op === 'call') this.manager.refreshFun(c.id, await this.perksOf(c.data.userId!));
    const code = this.manager.carpet(c.id, op);
    if (code !== 'ok') c.emit('ue', { c: `carpet_${code}` });
  }

  @SubscribeMessage('em')
  emote(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).emote(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok' && code !== 'cooldown') c.emit('ue', { c: code });
  }

  /** Этап 3В: открыть клетки у лисиц `fr`, посадить/высадить жителей из лодки `ld`, стричь жителя `sr` [id]. */
  @SubscribeMessage('fr')
  freeCells(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).freeCells(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Интерьерная зона (шахта): `['enter', зона]`, `['exit']`, `['inspect', точка]`. Отказ - `ue`. */
  /** Алмазные врата: `'look'` (осмотр) или `'put'` (вставить ключ). Отказ - `ue`. */
  @SubscribeMessage('sg')
  secretGate(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).secretGate(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('zn')
  zone(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.of(c).zone(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Королевство курочек: `['give', ресурс, число]`, `['fix', постройка]`, `['start']`. Отказ - `ue`. */
  /** Глава 10 «За горизонтом»: `['give'|'study'|'mark'|'site'|'plan', аргумент]`. Отказ - `ue`. */
  @SubscribeMessage('ex')
  expedition(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.of(c).expedition(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Корабль (глава 10): `['helm'|'unhelm'|'pass'|'anchor'|'sail'|'dock'|'cast'|'gw', 0|1?]`. Отказ - `ue`. */
  @SubscribeMessage('sh')
  ship(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.of(c).ship(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Начать главу заново: `['ask', 'c'|'b']`, `['yes']`, `['no']`, `['cancel']`. Отказ - `ue`. */
  @SubscribeMessage('rt')
  restart(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.of(c).restart(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('hn')
  hen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a, n] = Array.isArray(b) ? b : [b];
    const code = this.of(c).hen(c.id, op, a, n);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Международная торговля слитками: `['buy'|'sell', товар, партий]`. Отказ - `ue`. */
  @SubscribeMessage('tr')
  tradeMsg(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, id, qty] = Array.isArray(b) ? b : [b];
    const code = this.of(c).trade(c.id, op, id, qty);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Древний остров: `['read', точка]`, `['clear', валун]`, `['gear', шестерня]`, `['place']`, `['turn', диск]`, `['decipher']`, `['open']`. Отказ - `ue`. */
  @SubscribeMessage('an')
  ancient(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a] = Array.isArray(b) ? b : [b];
    const code = this.of(c).ancient(c.id, op, a);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('ld')
  ferry(@ConnectedSocket() c: KingdomSocket) {
    const code = this.of(c).ferry(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('sr')
  shear(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).shear(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Текст чата: строка до 250 знаков. */
  @SubscribeMessage('ch')
  chat(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).chat(c.id, b);
    if (code !== 'ok' && code !== 'cooldown') c.emit('ue', { c: code });
  }

  /** Набор сообщения: `[0|1|2, text?]` (стоп / точки / живой текст). Не сохраняется нигде. */
  @SubscribeMessage('ty')
  typing(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const a = Array.isArray(b) ? b : [];
    this.of(c).typing(c.id, a[0], a[1]);
  }

  /** Сюжетный диалог закрыт игроком: `[id]` (идемпотентно); отказ - `ue`. */
  @SubscribeMessage('dg')
  dialogSeen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).dialogSeen(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Игрок увидел уведомление о новом блоке кампании: `[id блока]` (идемпотентно). */
  @SubscribeMessage('cba')
  campaignSeen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.of(c).campaignSeen(c.id, Array.isArray(b) ? b[0] : b);
  }

  @SubscribeMessage('y')
  eat(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.of(c).eat(c.id, b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('x')
  leave(@ConnectedSocket() c: KingdomSocket) {
    this.manager.leave(c.id);
    this.testManager.leave(c.id);
    this.training.manager.leave(c.id);
    this.replay.manager.leave(c.id);
  }

  handleDisconnect(c: KingdomSocket) {
    clearInterval(c.data.observeTimer);
    this.manager.leave(c.id);
    this.testManager.leave(c.id);
    this.training.manager.leave(c.id);
    this.replay.manager.leave(c.id);
  }

  getStats() {
    const a = this.manager.stats();
    const b = this.testManager.stats();
    return { rooms: a.rooms + b.rooms, active: a.active + b.active, players: a.players + b.players };
  }

  async onModuleDestroy() {
    await this.manager.dispose();
    await this.testManager.dispose();
    await this.training.manager.dispose();
    await this.replay.manager.dispose();
    this.log.log('kingdom rooms saved');
  }
}
