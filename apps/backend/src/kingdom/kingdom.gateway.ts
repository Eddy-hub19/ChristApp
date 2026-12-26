import { Logger, type OnModuleDestroy } from '@nestjs/common';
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
import { KingdomShopService, SHOP, isVipSkin, isOceanSkin } from './kingdom.shop';
import { isAdminDashboardUsername } from 'src/config/admin-dashboard';
import { KingdomManager, cleanName, type EnterOpts } from './kingdom.manager';
import { PrismaKingdomStore } from './kingdom.store';

interface KingdomSocket extends Socket {
  data: { userId?: string; name?: string; admin?: boolean };
}

/**
 * Namespace `/kingdom`: окремо від `/flock` і чатів, підключається лише при відкритій грі. Та сама авторизація (JWT + кеш користувача).
 * Події: `kc` (своє королівство), `kk` (продовжити останнє), `kj {code}` (за запрошенням), `i [кут, сила]`, `x`.
 */
/** Лимит пакетов на сокет: пополнение в секунду, ёмкость «ведра», сколько лишних подряд до отключения. */
const FLOOD_RATE = 40;
const FLOOD_BURST = 80;
const FLOOD_KICK = 400;

@WebSocketGateway({ namespace: '/kingdom', cors: { origin: '*' } })
export class KingdomGateway implements OnGatewayInit, OnGatewayDisconnect, OnModuleDestroy {
  private readonly log = new Logger(KingdomGateway.name);
  private ns!: Namespace;
  readonly manager: KingdomManager;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
    private readonly shop: KingdomShopService,
    store: PrismaKingdomStore,
  ) {
    this.manager = new KingdomManager({
      store,
      send: (key, event, payload) => this.ns?.sockets.get(key)?.emit(event, payload),
      reward: (userId, chapter, amount) => this.rubies.awardKingdomChapter(userId, chapter, amount),
      rewardKey: (userId, key, amount) => this.rubies.awardKingdomKey(userId, key, amount),
      finale: (id, state, chapter, uids, amount) =>
        this.rubies.awardKingdomFinale(uids, chapter - 1, amount, (tx) => store.saveFinale(tx, id, state, chapter)),
      claimed: async (userId) => {
        const rows = await this.prisma.kingdomReward.findMany({ where: { userId, key: { startsWith: 'chapter:' } }, select: { key: true } });
        return rows.map((r) => Number(r.key.slice('chapter:'.length))).filter((n) => Number.isInteger(n)).sort((a, b) => a - b);
      },
      nameOf: async (userId) => {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { username: true, nickname: true } });
        return u ? (u.nickname ?? u.username) : null;
      },
      log: (m) => this.log.error(m),
    });
  }

  afterInit(ns: Namespace) {
    this.ns = ns;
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
        socket.data.admin = isAdminDashboardUsername(user.username);
        next();
      } catch {
        next(new Error('unauthorized'));
      }
    });
  }

  /** Скин допустим: обычный (как в «Отаре») или VIP-скин королевства при isVip. */
  private async skinOk(userId: string, skin: number): Promise<boolean> {
    if (!Number.isInteger(skin) || skin < 0) return false;
    if (isVipSkin(skin)) return this.shop.canUseVipSkin(userId, skin);
    if (isOceanSkin(skin)) return this.shop.ownsOceanSkin(userId, skin);
    if (skin === SECRET.skin) return this.shop.ownsDiamondSkin(userId);
    return skin < NUM_SKINS && !isRemovedSkin(skin) && !isLobbyHiddenSkin(skin) && (await this.rubies.canUseSkin(userId, skin));
  }

  private async perksOf(userId: string) {
    const p = await this.shop.perks(userId);
    const canUseWings = p.wingsOwned && await this.shop.isVip(userId);
    return { speedMul: SHOP.speedMul[p.speedLvl] ?? 1, body: p.body, canUseWings, parrotOwned: p.parrotOwned };
  }

  /** Обновить скин и покупки без перезахода: `{skin?}` (после покупки в магазине или смены скина). */
  @SubscribeMessage('pk')
  async refreshPerks(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: { skin?: unknown } | undefined) {
    const userId = c.data.userId!;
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
      else if (code && /^[A-Z2-9]{6}$/.test(code)) opts = { action: kind, code, admin: client.data.admin === true };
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
    const res = await this.manager.enter(client.id, userId, client.data.name ?? 'Овечка', skin, opts, await this.perksOf(userId));
    if (!client.connected) {
      this.manager.leave(client.id);
      return;
    }
    if (!res.ok) client.emit('e', { code: res.error });
    else client.emit('w', res.welcome);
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
    if (Array.isArray(b)) this.manager.input(c.id, b[0], b[1]);
  }

  /** Змах мечем (кнопка). Кулдаун і влучання рахує сервер. */
  /** Достать/убрать меч (`q`, опционально true/false). */
  @SubscribeMessage('q')
  equip(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.manager.equip(c.id, b);
  }

  @SubscribeMessage('z')
  swing(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.swing(c.id);
    if (code === 'noammo' || code === 'guard') c.emit('ue', { c: code });
  }

  /** Оружие: `0` меч, `1` лук. */
  @SubscribeMessage('wp')
  weapon(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.weapon(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Щит: поднять/опустить (`true`/`false`). */
  @SubscribeMessage('gd')
  guard(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.guard(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Крылья: `'on'`/`'off'` надеть/снять, `'up'` взлёт, `'down'` посадка. Доступ проверяется каждый раз. */
  @SubscribeMessage('wg')
  async wings(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const op = Array.isArray(b) ? b[0] : b;
    if (op !== 'on' && op !== 'off' && op !== 'up' && op !== 'down') return;
    const code = this.manager.wings(c.id, await this.shop.canUseWings(c.data.userId!), op);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Автодобыча: включить/выключить (настройка игрока). */
  @SubscribeMessage('ag')
  autoGather(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.manager.autoGather(c.id, Array.isArray(b) ? b[0] : b);
  }

  /** Ручная добыча одним ударом (когда автодобыча выключена). Тихо игнорирует перезарядку и пустое место. */
  @SubscribeMessage('gt')
  gather(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.gather(c.id);
    if (code === 'cap') c.emit('ue', { c: code });
  }

  /** Взаємодія з будівлею: `[siteId, op, a?, b?]`. Помилку (`ue {c}`) отримує лише той, хто питав. */
  @SubscribeMessage('u')
  use(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    if (!Array.isArray(b) || b.length < 2 || b.length > 4) return;
    const code = this.manager.use(c.id, b[0], b[1], b[2], b[3]);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Съесть плод из рюкзака (`y` + код a|p|b): лечит; отказ - `ue`. */
  /** Выбросить из рюкзака: `[код | '*', сколько?]`; отказ - `ue`. */
  @SubscribeMessage('dr')
  drop(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    if (!Array.isArray(b) || b.length < 1 || b.length > 2) return;
    const code = this.manager.drop(c.id, b[0], b[1]);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Сесть в лодку / выйти на берег. */
  @SubscribeMessage('bd')
  board(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.board(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('ct')
  cart(@ConnectedSocket() c: KingdomSocket, @MessageBody() action: unknown) {
    const code = this.manager.cart(c.id, action);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Переносной сундук: поднять, поставить, положить, забрать. */
  @SubscribeMessage('cb')
  chest(@ConnectedSocket() c: KingdomSocket, @MessageBody() action: unknown) {
    const code = this.manager.chest(c.id, action);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Рыбалка: бросок, подсечка или вытащить удочку. */
  @SubscribeMessage('nb')
  neckBell(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, on] = Array.isArray(b) ? b : [b];
    const code = this.manager.neckBell(c.id, op, on);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('fs')
  fish(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.fish(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Голосовой чат: сигнал WebRTC (SDP/ICE) партнёру по королевству. Аудио через сервер не идёт. */
  @SubscribeMessage('vs')
  voice(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.manager.voice(c.id, Array.isArray(b) ? b[0] : b);
  }

  /** Костёр и казан: `[op, id?, arg?]`. */
  @SubscribeMessage('cf')
  camp(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a, x] = Array.isArray(b) ? b : [b];
    const code = this.manager.camp(c.id, op, a, x);
    if (code !== 'ok') c.emit('ue', { c: code, scope: typeof op === 'string' && op.startsWith('bench') ? 'bench' : undefined });
  }

  /** Снять попугая или вернуть его (`true`/`false`), как крылья. */
  @SubscribeMessage('pt')
  parrotWear(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.setParrot(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Реплика своего попугая, чтобы её услышал напарник (только номера фраз). */
  @SubscribeMessage('pr')
  parrot(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.manager.parrot(c.id, b);
  }

  /** Эмоция над овечкой: `[id]`; шлём только номер. */
  @SubscribeMessage('em')
  emote(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.emote(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok' && code !== 'cooldown') c.emit('ue', { c: code });
  }

  /** Этап 3В: открыть клетки у лисиц `fr`, посадить/высадить жителей из лодки `ld`, стричь жителя `sr` [id]. */
  @SubscribeMessage('fr')
  freeCells(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.freeCells(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Интерьерная зона (шахта): `['enter', зона]`, `['exit']`, `['inspect', точка]`. Отказ - `ue`. */
  /** Алмазные врата: `'look'` (осмотр) или `'put'` (вставить ключ). Отказ - `ue`. */
  @SubscribeMessage('sg')
  secretGate(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.secretGate(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('zn')
  zone(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.manager.zone(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Королевство курочек: `['give', ресурс, число]`, `['fix', постройка]`, `['start']`. Отказ - `ue`. */
  /** Глава 10 «За горизонтом»: `['give'|'study'|'mark'|'site'|'plan', аргумент]`. Отказ - `ue`. */
  @SubscribeMessage('ex')
  expedition(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.manager.expedition(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Корабль (глава 10): `['helm'|'unhelm'|'pass'|'anchor'|'sail'|'dock'|'cast'|'gw', 0|1?]`. Отказ - `ue`. */
  @SubscribeMessage('sh')
  ship(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.manager.ship(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Начать главу заново: `['ask', 'c'|'b']`, `['yes']`, `['no']`, `['cancel']`. Отказ - `ue`. */
  @SubscribeMessage('rt')
  restart(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, arg] = Array.isArray(b) ? b : [b];
    const code = this.manager.restart(c.id, op, arg);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('hn')
  hen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a, n] = Array.isArray(b) ? b : [b];
    const code = this.manager.hen(c.id, op, a, n);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Международная торговля слитками: `['buy'|'sell', товар, партий]`. Отказ - `ue`. */
  @SubscribeMessage('tr')
  tradeMsg(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, id, qty] = Array.isArray(b) ? b : [b];
    const code = this.manager.trade(c.id, op, id, qty);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Древний остров: `['read', точка]`, `['clear', валун]`, `['gear', шестерня]`, `['place']`, `['turn', диск]`, `['decipher']`, `['open']`. Отказ - `ue`. */
  @SubscribeMessage('an')
  ancient(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const [op, a] = Array.isArray(b) ? b : [b];
    const code = this.manager.ancient(c.id, op, a);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('ld')
  ferry(@ConnectedSocket() c: KingdomSocket) {
    const code = this.manager.ferry(c.id);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('sr')
  shear(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.shear(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Текст чата: строка до 250 знаков. */
  @SubscribeMessage('ch')
  chat(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.chat(c.id, b);
    if (code !== 'ok' && code !== 'cooldown') c.emit('ue', { c: code });
  }

  /** Набор сообщения: `[0|1|2, text?]` (стоп / точки / живой текст). Не сохраняется нигде. */
  @SubscribeMessage('ty')
  typing(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const a = Array.isArray(b) ? b : [];
    this.manager.typing(c.id, a[0], a[1]);
  }

  /** Сюжетный диалог закрыт игроком: `[id]` (идемпотентно); отказ - `ue`. */
  @SubscribeMessage('dg')
  dialogSeen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.dialogSeen(c.id, Array.isArray(b) ? b[0] : b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  /** Игрок увидел уведомление о новом блоке кампании: `[id блока]` (идемпотентно). */
  @SubscribeMessage('cba')
  campaignSeen(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    this.manager.campaignSeen(c.id, Array.isArray(b) ? b[0] : b);
  }

  @SubscribeMessage('y')
  eat(@ConnectedSocket() c: KingdomSocket, @MessageBody() b: unknown) {
    const code = this.manager.eat(c.id, b);
    if (code !== 'ok') c.emit('ue', { c: code });
  }

  @SubscribeMessage('x')
  leave(@ConnectedSocket() c: KingdomSocket) {
    this.manager.leave(c.id);
  }

  handleDisconnect(c: KingdomSocket) {
    this.manager.leave(c.id);
  }

  getStats() {
    return this.manager.stats();
  }

  async onModuleDestroy() {
    await this.manager.dispose();
    this.log.log('kingdom rooms saved');
  }
}
