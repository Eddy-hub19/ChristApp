import { sharedActivity } from 'src/activity/shared-activity.registry';
import { restrictions } from 'src/restrictions/restriction-registry';
import { FlockInviteLimiter, isFlockInviteContent } from './flock-invite-limit';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import {
  MessagesService,
  type MessageReplyPreview,
} from 'src/messages/messages.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { PushService } from 'src/push/push.service';
import { resolveGlobalRoomId } from 'src/config/global-room';
import { adminCan } from 'src/admin/access/role-registry';
import {
  SHARE_WITH_JESUS_ROOM_PREFIX,
  userMayAccessRoomByTitle,
} from 'src/chat/room-access.util';
import { CHAT_VIEW_KEY, roomViews } from 'src/push/room-view.registry';
import { presence, type PresenceChange } from './presence.registry';
import { userActivity } from './activity.registry';
import { LastSeenWriter } from './last-seen-writer';
import { RoomAccessCache } from './room-access.cache';
import {
  GuessCharacterManager,
  guessCatalog,
} from './guess-character/guess-character.manager';
import { QuizManager } from './quiz/quiz.manager';
import { PuzzleManager, puzzleCatalog } from './puzzle/puzzle.manager';
import { PuzzleUserImagesService } from './puzzle/user-images/puzzle-user-images.service';
import { GameActivityService } from './game-activity/game-activity.service';
import {
  canUserPostToRoom,
  canUserReadRoom,
} from 'src/chat/user-may-post-to-room';
import { MessageType, Prisma } from '@prisma/client';
import { ACCEPTED_CHAT_REACTIONS } from 'src/common/chat-reactions';
import { PUBLIC_USER_SELECT } from 'src/common/public-user';
import { TtlCache } from 'src/common/ttl-cache';
import { UserRateLimiter } from 'src/chat/user-rate-limiter';
import { OnlineDeltaBuffer } from 'src/chat/online-delta';
import { FriendsService } from 'src/friends/friends.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import {
  DOODLE_RUBY_DAILY_CAP,
  DOODLE_WIN_EMERALDS,
  DoodleRunTracker,
} from './doodle-rewards';

const SOCKET_USER_SELECT = {
  ...PUBLIC_USER_SELECT,
  bio: true,
  createdAt: true,
  isActive: true,
} as const;

interface SocketUser {
  id: string;
  username: string;
  nickname: string;
  bubbleStyle?: string;
}

/** Збережене повідомлення, яке розсилається кімнаті подією `newMessage`. */
type NewChatMessageInput = {
  id: string;
  type: MessageType;
  content: string | null;
  fileUrl: string | null;
  voiceDuration?: number | null;
  mediaWidth?: number | null;
  mediaHeight?: number | null;
  fileSize?: number | null;
  albumId?: string | null;
  createdAt: Date;
  senderId: string;
  sender: {
    username: string;
    nickname: string | null;
    bubbleStyle?: string | null;
  };
  replyToId?: string | null;
  replyTo?: MessageReplyPreview | null;
  clientMessageId?: string | null;
};

interface SocketWithUser extends Socket {
  data: {
    user?: SocketUser;
    /** Кімнати, які цей сокет ЗАРАЗ тримає на екрані (див. `roomViewState`). */
    viewedRooms?: Set<string>;
    /** Перевірений контекст гри «Пазли» для цього сокета: рух шлеться ~15 разів на секунду, тож БД на кожен кадр не чіпаємо. */
    puzzleCtx?: {
      userId: string;
      roomId: string;
      players: [string, string];
    };
  };
}

type ReactionEventBody = {
  messageId: string;
  type: string;
  chatId: string;
};

type RoomReadStatesPayload = {
  roomId: string;
  readStates: Array<{
    userId: string;
    lastReadAt: string;
  }>;
};

type EditMessagePayload = {
  messageId?: string;
  content?: string;
};

type DoodleScorePayload = {
  roomId?: string;
  score?: number;
};

type DoodleResetPayload = {
  roomId?: string;
};

type DoodleStatePayload = {
  roomId?: string;
  state?: {
    x?: number;
    y?: number;
    cameraY?: number;
    score?: number;
    alive?: boolean;
    rubies?: number;
    emittedAt?: number;
    skin?: unknown;
  };
};

/** Ігри в особистих чатах. Рахунок і сесію тримає сервер — це єдине джерело правди. */
type GameKind = 'doodle';

type RoomGameSession = {
  kind: GameKind;
  roomId: string;
  /** Номер партії: зростає на кожному скиданні, щоб відкинути пакети з попередньої. */
  round: number;
  startedAt: number;
  /** userId → поточний рахунок у цій партії. */
  scores: Map<string, number>;
};

@WebSocketGateway({
  cors: { origin: '*' },
})
export class ChatGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server!: Server;

  // Загальний чат — це просто кімната
  private readonly GLOBAL_ROOM = resolveGlobalRoomId();

  /** Участники комнат (кеш на минуту): кому слать «прочитано» на личный канал, пока он на списке чатов, а не в комнате. */
  private readonly roomMemberIdsCache = new Map<
    string,
    { at: number; ids: string[] }
  >();

  /** Автору баг-репорта Kingdom: статус его репорта изменился (клиент перечитывает список и счётчик). */
  notifyKingdomBugFeedback(userId: string) {
    this.server?.to(`user:${userId}`).emit('kingdomBugFeedback', {});
  }

  /** Участники комнаты из кеша не старше `maxAgeMs`. */
  private async roomMemberIds(roomId: string, maxAgeMs: number): Promise<string[]> {
    let entry = this.roomMemberIdsCache.get(roomId);
    if (!entry || Date.now() - entry.at > maxAgeMs) {
      const members = await this.prisma.roomMember.findMany({
        where: { roomId },
        select: { userId: true },
      });
      entry = { at: Date.now(), ids: members.map((m) => m.userId) };
      this.roomMemberIdsCache.set(roomId, entry);
      if (this.roomMemberIdsCache.size > 2000) {
        const oldest = this.roomMemberIdsCache.keys().next().value;
        if (oldest !== undefined) this.roomMemberIdsCache.delete(oldest);
      }
    }
    return entry.ids;
  }

  /**
   * Оповещает остальных участников комнаты на их личные каналы (`user:<id>`), что `userId` прочитал чат:
   * список чатов отправителя обновляет галочки сразу. Общий чат не трогаем: в нём все сокеты и так в комнате.
   */
  private async notifyReadToMembers(
    roomId: string,
    userId: string,
    lastReadAt: string,
  ): Promise<void> {
    if (roomId === this.GLOBAL_ROOM) return;
    const ids = await this.roomMemberIds(roomId, 60_000);
    for (const memberId of ids) {
      if (memberId === userId) continue;
      this.server
        ?.to(`user:${memberId}`)
        .emit('roomReadUpdated', { roomId, userId, lastReadAt });
    }
  }

  /** Спільний «plasma» фон кімнати (лише в пам’яті WS; без БД). */
  private readonly roomPlasmaBackground = new Map<string, boolean>();

  /** `${roomId}:${kind}` → ігрова сесія кімнати (у пам'яті WS; партія живе, поки живе кімната). */
  private readonly gameSessions = new Map<string, RoomGameSession>();

  /** «Вгадай персонажа»: сесія живе в пам'яті сервера й переживає вихід гравців із гри. Знімки йдуть кожному гравцеві окремо (`user:<id>`), бо в них є таємниця загадувача. */
  private readonly guessCharacter = new GuessCharacterManager(
    (userId, event, payload) => {
      this.server?.to(`user:${userId}`).emit(event, payload);
    },
  );

  /** «Біблійна вікторина» на швидкість для двох: сесія в пам'яті сервера, знімки йдуть кожному гравцеві окремо (`user:<id>`). */
  private readonly quiz = new QuizManager(
    (userId, event, payload) => {
      this.server?.to(`user:${userId}`).emit(event, payload);
    },
    Math.random,
    Date.now,
    ({ players, winner }) => {
      // счётчики партий и побед для профиля; ничья - только партия
      void this.prisma
        .$transaction([
          this.prisma.user.updateMany({
            where: { id: { in: players } },
            data: { quizGames: { increment: 1 } },
          }),
          ...(winner
            ? [
                this.prisma.user.update({
                  where: { id: winner },
                  data: { quizWins: { increment: 1 } },
                }),
              ]
            : []),
        ])
        .catch(() => undefined);
    },
  );

  /** «Пазли»: сесія в пам'яті сервера, переживає вихід гравців; знімки йдуть кожному гравцеві окремо (`user:<id>`). */
  private readonly puzzle = new PuzzleManager((userId, event, payload) => {
    this.server?.to(`user:${userId}`).emit(event, payload);
  });

  /** Кеш доступу до кімнат для частих подій (набір, перегляд, heartbeat ігор, ходи): без нього кожна коштувала 2-3 запити до БД. */
  private readonly roomAccess = new RoomAccessCache();

  /** `User.lastSeenAt`: лише при переході в офлайн, з тротлінгом на користувача. */
  private readonly lastSeen = new LastSeenWriter((userId, lastSeenAt) =>
    this.prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt },
      select: { id: true },
    }),
  );

  /** «Грає в …» у чаті: лише в пам'яті, без БД і пушів (heartbeat + TTL). */
  private readonly gameActivity = new GameActivityService();
  private gameActivitySweeper: ReturnType<typeof setInterval> | null = null;

  /**
   * `${userId}:${roomId}` → коли востаннє слали read-sync.
   * Клієнт позначає кімнату прочитаною на кожне нове повідомлення, а службовий пуш дорогий
   * (квота браузера + батарея), тож шлемо його не частіше за раз на кілька секунд.
   */
  private readonly lastReadSyncAt = new Map<string, number>();

  private static readonly READ_SYNC_THROTTLE_MS = 2_000;
  private readonly pendingReadSync = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  private static readonly ALLOWED_REACTIONS = ACCEPTED_CHAT_REACTIONS;
  private static readonly ATTACK_WINDOW_MS = 10 * 60 * 1000;
  private static readonly SOCKET_BAN_MS = 15 * 60 * 1000;

  private static readonly ATTACK_PATTERNS: RegExp[] = [
    /<\s*script\b/i,
    /javascript\s*:/i,
    /on(?:error|load|click|mouseover)\s*=/i,
    /\bunion\s+select\b/i,
    /\bdrop\s+table\b/i,
    /\b(?:rm\s+-rf|wget\s+|curl\s+|powershell\s+-enc|cmd\.exe\b)\b/i,
    /\.\.[/\\]/,
    /%3c\s*script|%00|\\x[0-9a-f]{2}/i,
  ];

  constructor(
    private jwt: JwtService,
    private prisma: PrismaService,
    private messagesService: MessagesService,
    private pushService: PushService,
    private puzzleImages: PuzzleUserImagesService,
    private friends: FriendsService,
    private flockRubies: FlockRubiesService,
  ) {}

  /** Doodle: проверка наград (рубины за кристаллы, изумруды за 50 000). */
  private readonly doodleRuns = new DoodleRunTracker();

  // userId → timestamps of suspicious attempts
  private readonly suspiciousAttempts = new Map<string, number[]>();

  // userId → epoch ms until blocked
  private readonly tempBlockedUsers = new Map<string, number>();

  /** Запрошення в «Отару» у загальному чаті: не частіше разу на хвилину від користувача. */
  private readonly flockInviteLimiter = new FlockInviteLimiter();

  private unsubscribePresence: (() => void) | null = null;
  private unsubscribeActivity: (() => void) | null = null;
  private unsubscribeFriends: (() => void) | null = null;

  /** true після onModuleDestroy — щоб відкладені задачі (напр. sweeper ігрової активності) не запускались знову. */
  private destroyed = false;

  /**
   * Після старту бекенду ніхто не онлайн, доки не надішле `active` (реєстр лише в пам'яті; `lastSeenAt` у БД лишається).
   * Клієнти, що перепідключились у фоні, онлайн не стають — тільки ті, у кого застосунок видно.
   */
  /** Событие в личные комнаты пользователей (каналы: новая публикация). */
  /** Всем подключённым (сокеты без авторизации отключаются ещё при подключении). */
  broadcast(event: string, payload: unknown) {
    this.server?.emit(event, payload);
  }

  notifyUsers(userIds: readonly string[], event: string, payload: unknown) {
    for (const userId of userIds) this.server?.to(`user:${userId}`).emit(event, payload);
  }

  onModuleInit() {
    sharedActivity.register('chat-game', () => this.gameActivity.groups());
    presence.reset();
    this.unsubscribePresence = presence.onChange((change) =>
      this.publishPresenceChange(change),
    );
    presence.start();
    // «Играет / смотрит кино / слушает радио»: изменение видят только друзья (шапка чата, список чатов)
    this.unsubscribeActivity = userActivity.onChange((change) =>
      this.emitToFriends(change.userId, 'userActivityChanged', change),
    );
    // Дружба изменилась: затронутым людям сразу пересылаем, кого они теперь видят в сети, и просим клиент обновить список
    this.unsubscribeFriends = this.friends.onChange((ids) =>
      this.publishFriendsChanged(ids),
    );
  }

  async onModuleDestroy() {
    this.destroyed = true;
    this.unsubscribePresence?.();
    this.unsubscribePresence = null;
    this.unsubscribeActivity?.();
    this.unsubscribeActivity = null;
    this.unsubscribeFriends?.();
    this.unsubscribeFriends = null;
    presence.stop();
    const lastSeenFlushed = this.lastSeen.dispose();
    for (const timer of this.pendingReadSync.values()) clearTimeout(timer);
    this.pendingReadSync.clear();
    this.guessCharacter.disposeAll();
    this.quiz.disposeAll();
    this.puzzle.disposeAll();
    if (this.globalIdsTimer) clearTimeout(this.globalIdsTimer);
    if (this.gameActivitySweeper) clearInterval(this.gameActivitySweeper);
    this.gameActivitySweeper = null;
    await lastSeenFlushed;
  }

  /**
   * Користувач змінив стиль пузирів: оновлюємо знімок у його відкритих сокетах (їхні нові повідомлення беруть стиль
   * звідти) і повідомляємо всіх - клієнти перемальовують його повідомлення без перезавантаження.
   */
  notifyBubbleStyleChanged(userId: string, bubbleStyle: string) {
    this.socketUserCache.invalidate(userId);
    for (const socket of this.server.sockets.sockets.values()) {
      const data = (socket as SocketWithUser).data;
      if (data.user?.id === userId) data.user.bubbleStyle = bubbleStyle;
    }
    this.server.emit('userBubbleStyleChanged', { userId, bubbleStyle });
  }

  /**
   * Сеть и статус видят только друзья: событие уходит в персональные комнаты `user:<id>` друзей человека (одним вызовом, без
   * перебора всех сокетов). Всем остальным уходит лишь общий счётчик «онлайн».
   */
  private publishPresenceChange(change: PresenceChange) {
    if (!change.isOnline) {
      // Пишемо лише при переході в офлайн і не частіше за раз на 15 с на людину (швидке «згорнув-розгорнув»).
      this.lastSeen.schedule(change.userId, change.lastSeenAt ?? new Date());
    }
    // «Онлайн: N» уходит вместе со списком id одним коалесцированным вызовом (раз в 2 с), а не каждому сокету на каждый переход.
    this.onlineDelta.record(change.userId, change.isOnline);
    this.scheduleGlobalOnlineIds();
    const presencePayload = {
      userId: change.userId,
      isOnline: change.isOnline,
      lastSeenAt: change.lastSeenAt?.toISOString() ?? null,
    };
    this.emitToFriends(change.userId, 'userPresenceChanged', presencePayload);
    this.server.to(this.ADMINS_ROOM).emit('userPresenceChanged', presencePayload);
  }

  private readonly ADMINS_ROOM = 'admins';

  /** Админы с открытым сокетом (по username из подключения). */
  private readonly adminUserIds = new Set<string>();

  private isAdminUserId(userId: string): boolean {
    return this.adminUserIds.has(userId);
  }

  private globalIdsTimer: NodeJS.Timeout | null = null;
  private readonly onlineDelta = new OnlineDeltaBuffer();
  /** Сокеты, заявившие поддержку дельт (`auth.onlineDeltas`). */
  private readonly ONLINE_DELTA_ROOM = 'online:delta';

  /**
   * Список всех, кто сейчас в сети, - для общего чата («1/120 в сети», раздел «В сети»). Не чаще раза в 2 с: пачка входов/выходов
   * схлопывается в одну рассылку. Один массив id (десятки-сотни коротких строк), без профилей.
   */
  private scheduleGlobalOnlineIds() {
    if (this.globalIdsTimer) return;
    this.globalIdsTimer = setTimeout(() => {
      this.globalIdsTimer = null;
      this.server.emit('onlineCount', presence.onlineCount());
      const delta = this.onlineDelta.take();
      if (!delta) return;
      // Клиенты с поддержкой дельт получают только изменения; остальным (старые версии) — прежний полный список.
      this.server.to(this.ONLINE_DELTA_ROOM).emit('globalOnlineDelta', delta);
      this.server
        .to(this.GLOBAL_ROOM)
        .except(this.ONLINE_DELTA_ROOM)
        .emit('globalOnlineIds', { ids: presence.onlineUserIds() });
    }, 2000);
    this.globalIdsTimer.unref?.();
  }

  /** Событие всем друзьям человека (кэш друзей в памяти; ошибка БД не должна ронять обработчик присутствия). */
  private emitToFriends(userId: string, event: string, payload: unknown) {
    const peek = this.friends.peekFriendIds(userId);
    const send = (ids: ReadonlySet<string>) => {
      if (ids.size === 0) return;
      const rooms: string[] = [];
      for (const id of ids) rooms.push(`user:${id}`);
      this.server.to(rooms).emit(event, payload);
    };
    if (peek) return send(peek);
    void this.friends
      .friendIds(userId)
      .then(send)
      .catch((err) =>
        console.error(
          '[WS] emitToFriends failed:',
          err instanceof Error ? err.message : err,
        ),
      );
  }

  /**
   * Снимок для одного человека: кто из ЕГО друзей в сети и чем заняты. `count` - общий онлайн (одно число, не список).
   * Идём по друзьям, а не по всем онлайн: цена зависит от числа друзей.
   */
  private async emitOnlinePresence(
    target: { emit: (event: string, ...args: unknown[]) => unknown },
    userId: string,
  ) {
    try {
      const friends = await this.friends.friendIds(userId);
      const userIds: string[] = [];
      const activities: Record<string, unknown> = {};
      const sawAll = this.isAdminUserId(userId);
      // Админу - все, кто в сети; остальным - только их друзья.
      if (sawAll) userIds.push(...presence.onlineUserIds());
      for (const id of friends) {
        if (!sawAll && presence.isOnline(id)) userIds.push(id);
        const activity = userActivity.get(id);
        if (activity) activities[id] = activity;
      }
      const count = presence.onlineCount();
      target.emit('onlineCount', count);
      target.emit('onlineUsers', { userIds, count, activities });
      target.emit('globalOnlineIds', {
        ids: presence.onlineUserIds(),
        seq: this.onlineDelta.seq,
      });
    } catch (err) {
      console.error(
        '[WS] emitOnlinePresence failed:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  private publishFriendsChanged(userIds: string[]) {
    for (const id of userIds) {
      const room = this.server.to(`user:${id}`);
      room.emit('friends:changed', {});
      void this.emitOnlinePresence(room, id);
    }
  }

  private isAttackPayload(content: string): boolean {
    return ChatGateway.ATTACK_PATTERNS.some((pattern) => pattern.test(content));
  }

  private isUserTemporarilyBlocked(userId: string): boolean {
    const blockedUntil = this.tempBlockedUsers.get(userId);
    if (!blockedUntil) {
      return false;
    }
    if (Date.now() >= blockedUntil) {
      this.tempBlockedUsers.delete(userId);
      return false;
    }
    return true;
  }

  private registerSuspiciousAttempt(userId: string): number {
    const now = Date.now();
    const recent = (this.suspiciousAttempts.get(userId) ?? []).filter(
      (ts) => now - ts <= ChatGateway.ATTACK_WINDOW_MS,
    );
    recent.push(now);
    this.suspiciousAttempts.set(userId, recent);
    return recent.length;
  }

  private async handleSuspiciousMessage(
    client: SocketWithUser,
    user: SocketUser,
    roomId: string,
  ) {
    const attempts = this.registerSuspiciousAttempt(user.id);

    client.emit('securityFlag', {
      level: attempts >= 2 ? 'danger' : 'warning',
      reason: 'suspicious-message',
      message:
        attempts >= 2
          ? 'Подозрительная активность. Вы временно ограничены.'
          : 'Сообщение заблокировано системой защиты.',
    });
    client.emit(
      'error',
      attempts >= 2
        ? 'Подозрительная активность. Доступ временно ограничен.'
        : 'Сообщение заблокировано системой защиты.',
    );

    if (attempts === 1) {
      return;
    }

    if (attempts === 2) {
      await client.leave(roomId);
      client.emit('roomModerationKick', {
        roomId,
        reason: 'suspicious-message',
      });
      return;
    }

    const blockedUntil = Date.now() + ChatGateway.SOCKET_BAN_MS;
    this.tempBlockedUsers.set(user.id, blockedUntil);
    client.emit('securityBlocked', {
      until: new Date(blockedUntil).toISOString(),
      reason: 'suspicious-message',
      message: 'Подключение временно ограничено системой безопасности.',
    });
    client.emit(
      'error',
      'Подключение временно ограничено системой безопасности.',
    );
    client.disconnect(true);
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }

  private getShareWithJesusRoomTitle(userId: string) {
    return `${SHARE_WITH_JESUS_ROOM_PREFIX}${userId}`;
  }

  /** Комната «Поделись с Иисусом» уже создана и пользователь в ней: повторные upsert при каждом (пере)подключении не нужны. */
  private readonly jesusRoomEnsured = new Map<string, string>();

  private async ensureShareWithJesusRoomForUser(
    userId: string,
  ): Promise<string> {
    const known = this.jesusRoomEnsured.get(userId);
    if (known) return known;
    const roomTitle = this.getShareWithJesusRoomTitle(userId);

    const room = await this.prisma.room.upsert({
      where: {
        title: roomTitle,
      },
      update: {},
      create: {
        title: roomTitle,
      },
      select: {
        id: true,
      },
    });

    await this.prisma.roomMember.upsert({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId,
        },
      },
      update: {},
      create: {
        roomId: room.id,
        userId,
      },
    });

    if (this.jesusRoomEnsured.size >= 5000) {
      const oldest = this.jesusRoomEnsured.keys().next().value;
      if (oldest !== undefined) this.jesusRoomEnsured.delete(oldest);
    }
    this.jesusRoomEnsured.set(userId, room.id);
    return room.id;
  }

  private normalizeToken(tokenCandidate: unknown) {
    if (typeof tokenCandidate !== 'string') return '';
    return tokenCandidate.replace(/^Bearer\s+/i, '').trim();
  }

  /** Лимиты по пользователю (все его вкладки вместе). Запас большой: обычный человек их не заметит. */
  private readonly sendLimiter = new UserRateLimiter(30, 10_000);
  private readonly typingLimiter = new UserRateLimiter(1, 1_000);

  private readonly socketUserCache = new TtlCache<
    Prisma.UserGetPayload<{ select: typeof SOCKET_USER_SELECT }> | null
  >(15_000, 2000);

  private async resolveSocketUser(client: SocketWithUser) {
    if (client.data.user) return client.data.user;

    const authToken = client.handshake.auth?.token;
    const headerAuth = client.handshake.headers?.authorization;
    const token = this.normalizeToken(authToken || headerAuth || '');

    if (!token) return undefined;

    try {
      const payload = this.jwt.verify(token);
      // явный select: в снимок сокета (живёт всё соединение) не должны попадать пароль и email
      // Короткий кэш + single-flight: при массовом переподключении (деплой, обрыв сети) тысячи сокетов
      // не превращаются в тысячи одинаковых SELECT User. Снимок и так живёт всё соединение.
      const user = await this.socketUserCache.get(payload.sub, () =>
        this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: SOCKET_USER_SELECT,
        }),
      );

      if (!user) return undefined;

      // Створюємо об'єкт, що відповідає інтерфейсу SocketUser
      const socketUser = {
        ...user,
        nickname: user.nickname ?? user.username, // Якщо ніка немає, беремо логін
      };

      client.data.user = socketUser;
      return socketUser;
    } catch {
      return undefined;
    }
  }

  // ================= ПІДКЛЮЧЕННЯ =================
  async handleConnection(client: SocketWithUser) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      console.warn('[WS] Unauthorized socket connection');
      client.emit('error', 'Не авторизован');
      client.disconnect();
      return;
    }

    if (this.isUserTemporarilyBlocked(user.id)) {
      const blockedUntil = this.tempBlockedUsers.get(user.id) ?? Date.now();
      client.emit('securityBlocked', {
        until: new Date(blockedUntil).toISOString(),
        reason: 'temporary-block',
        message: 'Подключение временно ограничено системой безопасности.',
      });
      client.emit(
        'error',
        'Подключение временно ограничено системой безопасности.',
      );
      client.disconnect(true);
      return;
    }

    // Сокет міг закритись, поки ми перевіряли токен: handleDisconnect для нього вже відпрацював би
    // вхолосту, і пристрій лишився б у реєстрі «привидом».
    if (!client.connected) return;
    presence.connect(client.id, user.id);

    try {
      // Підключаємо до загального чату
      client.join(this.GLOBAL_ROOM);
      // Персональна кімната: сюди йдуть події, потрібні й екрану зі списком чатів (він не входить у кімнати).
      client.join(`user:${user.id}`);
      // Подписка на дельты «кто в сети» ДО отправки полного снимка: так между снимком и дельтами нет окна, где событие теряется.
      if (client.handshake.auth?.onlineDeltas) client.join(this.ONLINE_DELTA_ROOM);
      // Админ видит сеть и «был в сети» всех: ему уходят те же события присутствия, что друзьям человека.
      if (adminCan(user.id, 'users.view')) {
        client.join(this.ADMINS_ROOM);
        this.adminUserIds.add(user.id);
      }

      await this.emitMyRooms(client, user.id);

      // Сокет не рахується онлайном, поки клієнт не пришле `presence:state` (застосунок видно); новому
      // клієнту одразу віддаємо поточний список, далі зміни приходять розсилкою.
      void this.emitOnlinePresence(client, user.id);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] Post-connect initialization error:', reason);
      client.emit('error', 'Ошибка инициализации чата');
    }
  }

  // ================= RESOLVE SHARE WITH JESUS ROOM =================
  /**
   * Швидко резолвить кімнату «Поділися з Ісусом» для поточного користувача та гарантує членство.
   * Повертає roomId лише власнику (тому інший користувач не зможе отримати чужий roomId через цей метод).
   */
  @SubscribeMessage('resolveShareWithJesusRoomId')
  async handleResolveShareWithJesusRoomId(
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('shareWithJesusRoomIdResolved', {
        ok: false,
        roomId: '',
        error: 'Не авторизован',
      });
      return;
    }

    const roomTitle = this.getShareWithJesusRoomTitle(user.id);
    const roomId = await this.ensureShareWithJesusRoomForUser(user.id);

    client.emit('shareWithJesusRoomIdResolved', {
      ok: true,
      roomId,
      roomTitle,
    });
  }

  // ================= ВІДКЛЮЧЕННЯ =================
  async handleDisconnect(client: SocketWithUser) {
    const user = client.data.user;
    if (!user) return;

    this.clearActiveRoomViewsForSocket(client);
    void this.broadcastGameActivity(this.gameActivity.removeSocket(client.id));

    const userId = user.id;
    presence.disconnect(client.id);
    // Остання вкладка користувача закрилась: ігри ставляться на паузу (5 с на повернення).
    if (presence.socketCount(userId) === 0) {
      this.adminUserIds.delete(userId);
      this.guessCharacter.userDisconnected(userId);
      this.quiz.userDisconnected(userId);
      this.puzzle.userDisconnected(userId);
    }
  }

  /**
   * Клієнт повідомляє, чи застосунок на цьому пристрої зараз видно: `active: true` — відкрили/повернулись
   * і далі раз на ~20 с (heartbeat); `false` — згорнули, заблокували, закрили. Без heartbeat 45 с пристрій
   * вважається таким, що пішов.
   */
  @SubscribeMessage('presence:state')
  async handlePresenceState(
    @MessageBody() body: { active?: boolean } | undefined,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    // Клієнт шле це одразу на `connect`, коли handleConnection ще перевіряє токен: чекаємо авторизацію
    // й реєструємо пристрій самі, інакше перший `active` після (пере)підключення губився б.
    const user = await this.resolveSocketUser(client);
    if (!user || !client.connected) return;
    presence.connect(client.id, user.id);
    presence.setActive(client.id, Boolean(body?.active), user.id);
  }

  // ================= ПРИЄДНАННЯ ДО КІМНАТИ =================
  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @MessageBody()
    body: { roomId: string; limit?: number; skip?: number } | string,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body === 'string' ? body : body?.roomId;
    const limit =
      typeof body === 'string'
        ? 50
        : Math.max(1, Math.min(body?.limit ?? 50, 200));
    const skip = typeof body === 'string' ? 0 : Math.max(0, body?.skip ?? 0);

    if (!roomId) {
      client.emit('error', 'roomId обязателен');
      return;
    }

    try {
      // Перевіряємо доступ до кімнати
      // Сначала кэш положительных результатов (RoomAccessCache): повторный вход в чат не стоит 2-3 запросов.
      // Отказ и «dm: читать можно без членства» по-прежнему проверяются в БД.
      const hasAccess =
        (await this.roomAccess.resolve(this.prisma, user.id, roomId)) !== null ||
        (await canUserReadRoom(this.prisma, user.id, roomId));
      if (!hasAccess) {
        client.emit('error', 'Нет доступа');
        return;
      }

      // 🔹 Додаємо сокет у кімнату
      await client.join(roomId);

      // 🔹 Надсилаємо історію кімнати
      const history = await this.messagesService.getRoomMessages(
        roomId,
        limit,
        skip,
      );

      const pins = await this.messagesService.getRoomPins(roomId);

      const readStates = await this.prisma.roomReadState.findMany({
        where: { roomId },
        select: {
          userId: true,
          lastReadAt: true,
        },
      });

      // Кімната відкрита у користувача: вважаємо поточний зріз прочитаним.
      const readAt = new Date();
      await this.messagesService.markRoomAsRead(roomId, user.id, readAt);
      // Інші пристрої/вкладки цього користувача звіряють лічильник одразу, без періодичного опитування.
      client.to(`user:${user.id}`).emit('unreadChanged', { roomId });
      client.to(roomId).emit('roomReadUpdated', {
        roomId,
        userId: user.id,
        lastReadAt: readAt.toISOString(),
      });
      void this.notifyReadToMembers(
        roomId,
        user.id,
        readAt.toISOString(),
      ).catch(() => undefined);

      const readStatesPayload = {
        roomId,
        readStates: [
          ...readStates
            .filter((item) => item.userId !== user.id)
            .map((item) => ({
              userId: item.userId,
              lastReadAt: item.lastReadAt.toISOString(),
            })),
          {
            userId: user.id,
            lastReadAt: readAt.toISOString(),
          },
        ],
      } satisfies RoomReadStatesPayload;

      // Данные о прочтении едут вместе с историей (клиент кладёт их в кеш), отдельное событие оставлено для старых клиентов.
      client.emit('roomHistory', {
        roomId,
        messages: history,
        plasmaBackground: this.roomPlasmaBackground.get(roomId) ?? false,
        readStates: readStatesPayload.readStates,
        pins,
      });

      client.emit('roomReadStates', readStatesPayload);

      client.to(roomId).emit('userJoinedRoom', {
        roomId,
        userId: user.id,
        username: user.nickname || user.username,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] joinRoom failed:', {
        roomId,
        userId: user.id,
        reason,
      });
      client.emit('error', 'Ошибка загрузки истории');
    }
  }

  @SubscribeMessage('setRoomPlasma')
  async handleSetRoomPlasma(
    @MessageBody() body: { roomId: string; enabled?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      return;
    }

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) {
      client.emit('error', 'roomId обязателен');
      return;
    }

    const hasAccess = await canUserPostToRoom(this.prisma, user.id, roomId);
    if (!hasAccess) {
      client.emit('error', 'Нет доступа');
      return;
    }

    const enabled = Boolean(body?.enabled);
    this.roomPlasmaBackground.set(roomId, enabled);
    this.server.to(roomId).emit('roomPlasma', { roomId, enabled });
  }

  @SubscribeMessage('markRoomRead')
  async handleMarkRoomRead(
    @MessageBody() body: { roomId: string } | string,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      return;
    }

    const roomId = typeof body === 'string' ? body : body?.roomId;
    if (!roomId) {
      client.emit('error', 'roomId обязателен');
      return;
    }

    const hasAccess = await this.roomAccess.resolve(
      this.prisma,
      user.id,
      roomId,
    );
    if (!hasAccess) {
      client.emit('error', 'Нет доступа');
      return;
    }

    const readAt = new Date();
    await this.messagesService.markRoomAsRead(roomId, user.id, readAt);
    client.to(`user:${user.id}`).emit('unreadChanged', { roomId });
    client.to(roomId).emit('roomReadUpdated', {
      roomId,
      userId: user.id,
      lastReadAt: readAt.toISOString(),
    });
    void this.notifyReadToMembers(roomId, user.id, readAt.toISOString()).catch(
      () => undefined,
    );

    // Інші пристрої цієї ж людини: прибрати сповіщення кімнати зі шторки й оновити бейдж.
    this.scheduleReadSync(user.id, roomId, () => {
      void this.pushService
        .sendReadSyncPush({ userId: user.id, roomId })
        .catch((error: unknown) => {
          const reason = error instanceof Error ? error.message : String(error);
          console.error('[Push] sendReadSyncPush failed:', {
            roomId,
            userId: user.id,
            reason,
          });
        });
    });
  }

  @SubscribeMessage('roomTyping')
  async handleRoomTyping(
    @MessageBody()
    body: { roomId: string; isTyping: boolean; activity?: 'text' | 'voice' },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) return;

    // «Печатает…» — не чаще раза в секунду на пользователя; «перестал» (isTyping: false) пропускаем всегда.
    if (body?.isTyping && !this.typingLimiter.allow(`${user.id}:${roomId}`)) return;

    const hasAccess = await this.roomAccess.resolve(
      this.prisma,
      user.id,
      roomId,
    );
    if (!hasAccess) return;

    client.to(roomId).emit('userTyping', {
      roomId,
      userId: user.id,
      username: user.nickname || user.username,
      handle: user.username,
      isTyping: Boolean(body?.isTyping),
      activity: body?.activity === 'voice' ? 'voice' : 'text',
    });
  }

  // ================= «ГРАЄ В …» =================

  /** Надсилає актуальний стан кімнат усім їхнім учасникам (через `user:<id>`); у БД і пуші нічого не йде. */
  private async broadcastGameActivity(roomIds: string[]) {
    if (!this.server) return;
    for (const roomId of new Set(roomIds)) {
      try {
        // кэш участников (15 с): sweep раз в 5 с и каждое включение/выключение игры больше не бьют в БД каждый раз
        const memberIds = await this.roomMemberIds(roomId, 15_000);
        if (memberIds.length === 0) continue;
        this.server
          .to(memberIds.map((id) => `user:${id}`))
          .emit('presence:activity', {
            roomId,
            activities: this.gameActivity.snapshot(roomId),
          });
      } catch {
        // статус — другорядна річ: помилка БД не повинна ламати сокет
      }
    }
  }

  private ensureGameActivitySweeper() {
    if (this.gameActivitySweeper || this.destroyed) return;
    this.gameActivitySweeper = setInterval(() => {
      void this.broadcastGameActivity(this.gameActivity.sweep(Date.now()));
      this.guessCharacter.sweepIdle();
      this.quiz.sweepIdle();
      this.puzzle.sweepIdle();
    }, 5_000);
    this.gameActivitySweeper.unref?.();
  }

  /** `game: null` — гру закрито; повтор тієї ж гри раз на ~15 с — heartbeat. */
  @SubscribeMessage('presence:activity')
  async handleGameActivity(
    @MessageBody()
    body: { roomId?: string; game?: string | null; mode?: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;
    const now = Date.now();
    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    const game = body?.game ?? null;
    if (game !== null && typeof game !== 'string') return;
    // Зміну гри/режиму й зняття статусу ліміт не відкидає — лише надлишкові heartbeat-и.
    const critical = this.gameActivity.isStateChange(
      client.id,
      roomId,
      game,
      body?.mode,
    );
    if (!this.gameActivity.allow(client.id, now, critical)) {
      if (this.gameActivity.noteDropped(now)) {
        this.logger.warn(
          `presence:activity: події відкидаються лімітом (разом ${this.gameActivity.droppedCount})`,
        );
      }
      return;
    }

    if (!roomId || roomId === this.GLOBAL_ROOM) return;
    if (
      game !== null &&
      !(await this.roomAccess.resolve(this.prisma, user.id, roomId))
    ) {
      return;
    }

    this.ensureGameActivitySweeper();
    const changed = this.gameActivity.set(
      client.id,
      { id: user.id, username: user.nickname || user.username },
      roomId,
      game,
      now,
      body?.mode,
    );
    await this.broadcastGameActivity(changed);
  }

  /** Клієнт щойно підключився: віддаємо, хто вже грає в його чатах. */
  @SubscribeMessage('presence:activity-sync')
  async handleGameActivitySync(@ConnectedSocket() client: SocketWithUser) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;
    const active = this.gameActivity.activeRoomIds();
    if (active.length === 0) return;
    const mine = await this.prisma.roomMember.findMany({
      where: { userId: user.id, roomId: { in: active } },
      select: { roomId: true },
    });
    for (const { roomId } of mine) {
      client.emit('presence:activity', {
        roomId,
        activities: this.gameActivity.snapshot(roomId),
      });
    }
  }

  /**
   * Читання кімнати → тихий пуш на інші пристрої (прибрати сповіщення, оновити бейдж). Не частіше за
   * READ_SYNC_THROTTLE_MS на кімнату, але БЕЗ втрат: якщо подія потрапила у вікно, одна відкладена
   * відправка піде в його кінці — інакше після швидкого «прочитано» на шторці лишались би застарілі сповіщення.
   */
  private scheduleReadSync(userId: string, roomId: string, send: () => void) {
    const key = `${userId}:${roomId}`;
    const now = Date.now();
    const last = this.lastReadSyncAt.get(key) ?? 0;
    const wait = ChatGateway.READ_SYNC_THROTTLE_MS - (now - last);

    if (wait <= 0) {
      this.lastReadSyncAt.set(key, now);
      send();
    } else if (!this.pendingReadSync.has(key)) {
      const timer = setTimeout(() => {
        this.pendingReadSync.delete(key);
        this.lastReadSyncAt.set(key, Date.now());
        send();
      }, wait);
      timer.unref?.();
      this.pendingReadSync.set(key, timer);
    }

    // Мапа не має рости нескінченно: прибираємо записи, що вже й так протухли.
    if (this.lastReadSyncAt.size > 2000) {
      for (const [entryKey, at] of this.lastReadSyncAt) {
        if (now - at >= ChatGateway.READ_SYNC_THROTTLE_MS) {
          this.lastReadSyncAt.delete(entryKey);
        }
      }
    }
  }

  /** Знімає «перегляди» сокета, що відключився (усі) або вийшов із кімнати (одна). */
  private clearActiveRoomViewsForSocket(
    client: SocketWithUser,
    roomId?: string,
  ) {
    const userId = client.data.user?.id;
    if (!userId) {
      return;
    }
    if (!roomId) {
      client.data.viewedRooms?.clear();
      roomViews.clearSocket(client.id);
      return;
    }
    client.data.viewedRooms?.delete(roomId);
    roomViews.setViewing(client.id, userId, CHAT_VIEW_KEY(roomId), false);
  }

  /** Клієнт повідомляє, що кімната з'явилась/зникла з екрана (фокус, згортання, вихід). */
  @SubscribeMessage('roomViewState')
  async handleRoomViewState(
    @MessageBody() body: { roomId?: string; active?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) return;

    const hasAccess = await this.roomAccess.resolve(
      this.prisma,
      user.id,
      roomId,
    );
    if (!hasAccess) return;

    const viewed = (client.data.viewedRooms ??= new Set<string>());
    const shouldBeActive = Boolean(body?.active);

    if (shouldBeActive) {
      if (viewed.has(roomId)) {
        return;
      }
      viewed.add(roomId);
      roomViews.setViewing(client.id, user.id, CHAT_VIEW_KEY(roomId), true);
      return;
    }

    if (!viewed.has(roomId)) {
      return;
    }
    viewed.delete(roomId);
    roomViews.setViewing(client.id, user.id, CHAT_VIEW_KEY(roomId), false);
  }

  // ================= ІГРОВІ СЕСІЇ (сервер — джерело правди) =================

  private gameSessionKey(roomId: string, kind: GameKind) {
    return `${roomId}:${kind}`;
  }

  private getOrCreateGameSession(roomId: string, kind: GameKind) {
    const key = this.gameSessionKey(roomId, kind);
    const existing = this.gameSessions.get(key);
    if (existing) {
      return existing;
    }

    const created: RoomGameSession = {
      kind,
      roomId,
      round: 1,
      startedAt: Date.now(),
      scores: new Map<string, number>(),
    };
    this.gameSessions.set(key, created);
    return created;
  }

  private serializeGameSession(session: RoomGameSession) {
    return {
      roomId: session.roomId,
      game: session.kind,
      round: session.round,
      startedAt: session.startedAt,
      scores: Object.fromEntries(session.scores),
    };
  }

  private broadcastGameSession(session: RoomGameSession) {
    this.server
      .to(session.roomId)
      .emit('gameSession', this.serializeGameSession(session));
  }

  /**
   * Рахунок приходить від клієнта, але зберігає його лише сервер.
   * Повертає сесію, тільки якщо значення справді змінилося — щоб не розсилати снапшот на кожен тік.
   */
  private recordGameScore(
    roomId: string,
    kind: GameKind,
    userId: string,
    rawScore: number,
  ): RoomGameSession | null {
    if (!Number.isFinite(rawScore)) {
      return null;
    }

    const score = Math.max(0, Math.min(999999, Math.floor(rawScore)));
    const session = this.getOrCreateGameSession(roomId, kind);
    if (session.scores.get(userId) === score) {
      return null;
    }

    session.scores.set(userId, score);
    return session;
  }

  private resetGameSession(roomId: string, kind: GameKind) {
    const session = this.getOrCreateGameSession(roomId, kind);
    session.round += 1;
    session.startedAt = Date.now();
    session.scores.clear();
    return session;
  }

  private clearGameSessionsForRoom(roomId: string) {
    for (const kind of ['doodle'] as const) {
      this.gameSessions.delete(this.gameSessionKey(roomId, kind));
    }
  }

  /** Клієнт просить актуальний стан партії: при відкритті гри, реконекті або пізньому вході. */
  @SubscribeMessage('gameSync')
  async handleGameSync(
    @MessageBody() body: { roomId?: string; game?: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    const kind: GameKind = 'doodle';
    if (!roomId) return;

    const hasAccess = await this.roomAccess.resolve(
      this.prisma,
      user.id,
      roomId,
    );
    if (!hasAccess) return;

    const session = this.getOrCreateGameSession(roomId, kind);
    client.emit('gameSession', this.serializeGameSession(session));
  }

  /** Замер круговой задержки для игр: клиент считает время до ack. */
  @SubscribeMessage('latency-ping')
  handleLatencyPing() {
    return { ok: true };
  }

  @SubscribeMessage('doodle-score')
  async handleDoodleScore(
    @MessageBody() body: DoodleScorePayload,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) return;

    const access = await this.roomAccess.resolve(this.prisma, user.id, roomId);
    if (!access?.title?.startsWith('dm:')) return;

    const rawScore = Number(body?.score);
    if (!Number.isFinite(rawScore)) return;
    const score = Math.max(0, Math.min(999999, Math.floor(rawScore)));

    const session = this.recordGameScore(roomId, 'doodle', user.id, score);
    this.server.to(roomId).emit('doodle-score-updated', {
      roomId,
      userId: user.id,
      score,
    });
    if (session) {
      this.broadcastGameSession(session);
    }
  }

  @SubscribeMessage('doodle-reset')
  async handleDoodleReset(
    @MessageBody() body: DoodleResetPayload,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) return;

    const access = await this.roomAccess.resolve(this.prisma, user.id, roomId);
    if (!access?.title?.startsWith('dm:')) return;

    const session = this.resetGameSession(roomId, 'doodle');
    this.server.to(roomId).emit('doodle-reset', {
      roomId,
    });
    this.broadcastGameSession(session);
  }

  @SubscribeMessage('doodle-state')
  async handleDoodleState(
    @MessageBody() body: DoodleStatePayload,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) return;

    const access = await this.roomAccess.resolve(this.prisma, user.id, roomId);
    if (!access?.title?.startsWith('dm:')) return;

    const state = body?.state;
    if (!state) return;

    const x = Number(state.x);
    const y = Number(state.y);
    const cameraY = Number(state.cameraY);
    const score = Number(state.score);
    const emittedAt = Number(state.emittedAt);
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(cameraY) ||
      !Number.isFinite(score)
    ) {
      return;
    }

    const scoreSession = this.recordGameScore(roomId, 'doodle', user.id, score);

    // награды: рубины за кристаллы и изумруды за 50 000 (темп и число кристаллов проверяет сервер)
    const verdict = this.doodleRuns.update(
      user.id,
      Math.max(0, Math.floor(score)),
      Number(state.rubies),
      Boolean(state.alive),
      Date.now(),
    );
    if (verdict.newRubies > 0 || verdict.win) {
      void (async () => {
        try {
          const r =
            verdict.newRubies > 0
              ? await this.flockRubies.awardDoodleRubies(
                  user.id,
                  verdict.newRubies,
                  DOODLE_RUBY_DAILY_CAP,
                )
              : { rubies: 0 };
          const w = verdict.win
            ? await this.flockRubies.awardDoodleWin(
                user.id,
                DOODLE_WIN_EMERALDS,
              )
            : { emeralds: 0 };
          if (r.rubies > 0 || w.emeralds > 0)
            client.emit('doodle-reward', {
              rubies: r.rubies,
              emeralds: w.emeralds,
            });
        } catch (e) {
          this.logger?.error?.(`doodle reward: ${String(e)}`);
        }
      })();
    }

    const skin = await this.flockRubies
      .doodleSkinToShow(user.id, state.skin)
      .catch(() => 'default');
    this.server.to(roomId).emit('doodle-state-updated', {
      roomId,
      userId: user.id,
      state: {
        skin,
        x,
        y,
        cameraY,
        score: Math.max(0, Math.min(999999, Math.floor(score))),
        alive: Boolean(state.alive),
        emittedAt: Number.isFinite(emittedAt)
          ? Math.floor(emittedAt)
          : Date.now(),
      },
    });

    if (scoreSession) {
      this.broadcastGameSession(scoreSession);
    }
  }

  /**
   * Учасники приватного чату dm:a:b — лише вони можуть грати вдвох у «Вгадай персонажа» / «Пазли».
   * З `solo` будь-яка кімната, до якої є доступ, годиться як контейнер одиночної гри (сесія ключується `<room>:solo:<user>`).
   */
  private async pairGameContext(
    client: SocketWithUser,
    rawRoomId: unknown,
    solo = false,
  ): Promise<{
    userId: string;
    roomId: string;
    players: [string, string];
  } | null> {
    const user = await this.resolveSocketUser(client);
    if (!user) return null;
    const roomId = typeof rawRoomId === 'string' ? rawRoomId.trim() : '';
    if (!roomId) return null;
    const access = await this.roomAccess.resolve(this.prisma, user.id, roomId);
    if (!access) return null;
    const parts = access.title?.split(':') ?? [];
    if (parts.length === 3 && parts[0] === 'dm') {
      return { userId: user.id, roomId, players: [parts[1], parts[2]] };
    }
    if (solo) return { userId: user.id, roomId, players: [user.id, user.id] };
    return null;
  }

  // ───────────── «Біблійна вікторина» (дуель) ─────────────

  @SubscribeMessage('quiz-sync')
  async handleQuizSync(
    @MessageBody() body: { roomId?: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(client, body?.roomId);
    if (!ctx) return;
    await client.join(ctx.roomId);
    this.quiz.sync(ctx.roomId, ctx.players, ctx.userId);
  }

  @SubscribeMessage('quiz-presence')
  async handleQuizPresence(
    @MessageBody() body: { roomId?: string; present?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(client, body?.roomId);
    if (!ctx) return;
    this.quiz.setPresence(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      Boolean(body?.present),
    );
  }

  @SubscribeMessage('quiz-ready')
  async handleQuizReady(
    @MessageBody() body: { roomId?: string; ready?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(client, body?.roomId);
    if (!ctx) return;
    this.quiz.setReady(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      Boolean(body?.ready),
    );
  }

  @SubscribeMessage('quiz-answer')
  async handleQuizAnswer(
    @MessageBody() body: { roomId?: string; choice?: number },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(client, body?.roomId);
    if (!ctx) return;
    this.quiz.answer(ctx.roomId, ctx.players, ctx.userId, body?.choice);
  }

  // ───────────── «Вгадай персонажа» ─────────────

  /** Відкрили гру / реконект: присутність, актуальний стан (лише цьому гравцеві) і каталог персонажів. */
  @SubscribeMessage('guess-session-sync')
  async handleGuessSessionSync(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    await client.join(ctx.roomId);
    client.emit('guess-catalog', guessCatalog());
    this.guessCharacter.sync(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
    );
  }

  @SubscribeMessage('guess-presence')
  async handleGuessPresence(
    @MessageBody() body: { roomId?: string; solo?: boolean; present?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.setPresence(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      Boolean(body?.present),
    );
  }

  @SubscribeMessage('guess-level')
  async handleGuessLevel(
    @MessageBody() body: { roomId?: string; solo?: boolean; level?: number },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.selectLevel(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.level,
    );
  }

  @SubscribeMessage('guess-ready')
  async handleGuessReady(
    @MessageBody() body: { roomId?: string; solo?: boolean; ready?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.setReady(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.ready !== false,
    );
  }

  @SubscribeMessage('guess-pick')
  async handleGuessPick(
    @MessageBody()
    body: { roomId?: string; solo?: boolean; character?: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.pick(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.character,
    );
  }

  @SubscribeMessage('guess-ask')
  async handleGuessAsk(
    @MessageBody() body: { roomId?: string; solo?: boolean; trait?: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.ask(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.trait,
    );
  }

  @SubscribeMessage('guess-guess')
  async handleGuessGuess(
    @MessageBody()
    body: { roomId?: string; solo?: boolean; character?: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.guess(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.character,
    );
  }

  @SubscribeMessage('guess-next')
  async handleGuessNext(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.next(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
    );
  }

  @SubscribeMessage('guess-abort')
  async handleGuessAbort(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.abort(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
    );
  }

  /** Відповідь на запит суперника «наступний раунд» / «завершити матч» (або скасування власного). */
  @SubscribeMessage('guess-respond')
  async handleGuessRespond(
    @MessageBody() body: { roomId?: string; solo?: boolean; accept?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.pairGameContext(
      client,
      body?.roomId,
      body?.solo === true,
    );
    if (!ctx) return;
    this.guessCharacter.respond(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.accept === true,
    );
  }

  // ───────────── «Пазли» ─────────────

  /** Контекст гри для сокета: перевіряється в БД один раз (при `puzzle-session-sync`), далі береться з пам'яті сокета. */
  private async puzzleContext(client: SocketWithUser, rawRoomId: unknown) {
    const roomId = typeof rawRoomId === 'string' ? rawRoomId.trim() : '';
    const cached = client.data.puzzleCtx;
    if (cached && cached.roomId === roomId) return cached;
    const ctx =
      (await this.pairGameContext(client, roomId)) ??
      (await this.selfRoomContext(client, roomId));
    if (ctx) client.data.puzzleCtx = ctx;
    return ctx;
  }

  /**
   * Одиночні «Пазли» поза особистим чатом (сторінка «Ігри»): власна кімната «Поділися з Ісусом» як контейнер.
   * Доступна лише власнику; сесія solo ключується `<room>:solo:<user>`, тож чужих гравців немає.
   */
  private async selfRoomContext(client: SocketWithUser, roomId: string) {
    const user = await this.resolveSocketUser(client);
    if (!user || !roomId) return null;
    const access = await this.roomAccess.resolve(this.prisma, user.id, roomId);
    if (!access || access.title !== this.getShareWithJesusRoomTitle(user.id)) {
      return null;
    }
    return {
      userId: user.id,
      roomId,
      players: [user.id, user.id] as [string, string],
    };
  }

  /** Відкрили гру / реконект: присутність, актуальний стан і каталог картин. */
  @SubscribeMessage('puzzle-session-sync')
  async handlePuzzleSessionSync(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    client.data.puzzleCtx = undefined;
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    await client.join(ctx.roomId);
    client.emit('puzzle-catalog', puzzleCatalog());
    this.puzzle.sync(ctx.roomId, ctx.players, ctx.userId, body?.solo === true);
  }

  @SubscribeMessage('puzzle-presence')
  async handlePuzzlePresence(
    @MessageBody() body: { roomId?: string; solo?: boolean; present?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.setPresence(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      Boolean(body?.present),
    );
  }

  @SubscribeMessage('puzzle-select')
  async handlePuzzleSelect(
    @MessageBody()
    body: {
      roomId?: string;
      solo?: boolean;
      mode?: unknown;
      character?: unknown;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.select(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.mode,
      body?.character,
    );
  }

  /** Сразу играть выбранной картинкой по id (своя только что загруженная или из «Мої картинки»). */
  @SubscribeMessage('puzzle-play-image')
  async handlePuzzlePlayImage(
    @MessageBody()
    body: {
      roomId?: string;
      solo?: boolean;
      imageId?: unknown;
      count?: unknown;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    // реестр обновляется после загрузки, но при нескольких инстансах картинки может ещё не быть: подтягиваем её из БД
    await this.puzzleImages.ensureLoaded(body?.imageId);
    this.puzzle.playImage(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.imageId,
      body?.count,
    );
  }

  @SubscribeMessage('puzzle-count')
  async handlePuzzleCount(
    @MessageBody() body: { roomId?: string; solo?: boolean; count?: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.setCount(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.count,
    );
  }

  @SubscribeMessage('puzzle-start')
  async handlePuzzleStart(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.start(ctx.roomId, ctx.players, ctx.userId, body?.solo === true);
  }

  @SubscribeMessage('puzzle-again')
  async handlePuzzleAgain(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.again(ctx.roomId, ctx.players, ctx.userId, body?.solo === true);
  }

  @SubscribeMessage('puzzle-lobby')
  async handlePuzzleLobby(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.toLobby(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
    );
  }

  @SubscribeMessage('puzzle-grab')
  async handlePuzzleGrab(
    @MessageBody() body: { roomId?: string; solo?: boolean; group?: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.grab(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.group,
    );
  }

  @SubscribeMessage('puzzle-move')
  async handlePuzzleMove(
    @MessageBody()
    body: {
      roomId?: string;
      solo?: boolean;
      group?: unknown;
      x?: unknown;
      y?: unknown;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.move(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.group,
      body?.x,
      body?.y,
    );
  }

  @SubscribeMessage('puzzle-drop')
  async handlePuzzleDrop(
    @MessageBody()
    body: {
      roomId?: string;
      solo?: boolean;
      group?: unknown;
      x?: unknown;
      y?: unknown;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.drop(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.group,
      body?.x,
      body?.y,
    );
  }

  @SubscribeMessage('puzzle-cursor')
  async handlePuzzleCursor(
    @MessageBody()
    body: { roomId?: string; solo?: boolean; x?: unknown; y?: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.cursor(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
      body?.x,
      body?.y,
    );
  }

  @SubscribeMessage('puzzle-gather')
  async handlePuzzleGather(
    @MessageBody() body: { roomId?: string; solo?: boolean },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const ctx = await this.puzzleContext(client, body?.roomId);
    if (!ctx) return;
    this.puzzle.gather(
      ctx.roomId,
      ctx.players,
      ctx.userId,
      body?.solo === true,
    );
  }

  // ================= ВИХІД ІЗ КІМНАТИ =================
  @SubscribeMessage('leaveRoom')
  async handleLeaveRoom(
    @MessageBody() roomId: string,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = client.data.user;

    this.clearActiveRoomViewsForSocket(client, roomId);

    // 🔹 Видаляємо сокет із кімнати
    await client.leave(roomId);

    if (user) {
      client.to(roomId).emit('userLeftRoom', {
        roomId,
        userId: user.id,
        username: user.nickname || user.username,
      });
    }

    // Кімната спорожніла — партію більше нема кому продовжувати.
    if (!this.server.sockets.adapter.rooms.get(roomId)?.size) {
      this.clearGameSessionsForRoom(roomId);
    }
  }

  /** Видалити себе з кімнати (приватні чати та інші, окрім загального і «Поділися з Ісусом»). */
  @SubscribeMessage('removeSelfFromRoom')
  async handleRemoveSelfFromRoom(
    @MessageBody() body: { roomId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'Не авторизован',
      });
      return;
    }

    const roomId = typeof body?.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'roomId обязателен',
      });
      return;
    }

    if (roomId === this.GLOBAL_ROOM) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'Общий чат нельзя удалить',
      });
      return;
    }

    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, title: true },
    });

    if (!room) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'Комната не найдена',
      });
      return;
    }

    if (room.title.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX)) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'Этот чат нельзя удалить из списка',
      });
      return;
    }

    const member = await this.prisma.roomMember.findUnique({
      where: {
        roomId_userId: {
          roomId,
          userId: user.id,
        },
      },
    });

    if (!member) {
      client.emit('removeSelfFromRoomResult', {
        ok: false,
        error: 'Нет доступа к чату',
      });
      return;
    }

    await this.prisma.roomMember.delete({
      where: {
        roomId_userId: {
          roomId,
          userId: user.id,
        },
      },
    });
    this.roomAccess.invalidate(user.id, roomId);
    // вышел из своей комнаты «Поделись с Иисусом» — следующий ensure обязан вернуть членство
    if (this.jesusRoomEnsured.get(user.id) === roomId) this.jesusRoomEnsured.delete(user.id);

    await this.prisma.roomReadState.deleteMany({
      where: { roomId, userId: user.id },
    });

    await client.leave(roomId);

    client.emit('removeSelfFromRoomResult', {
      ok: true,
      roomId,
    });

    await this.emitMyRooms(client, user.id);
  }

  // ================= СТВОРЕННЯ ПРИВАТНОЇ КІМНАТИ =================
  @SubscribeMessage('createPrivateRoom')
  async handleCreatePrivateRoom(
    @MessageBody() body: { title: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return;
    }

    const title = body?.title?.trim();
    if (!title) {
      client.emit('error', 'Название комнаты обязательно');
      return;
    }

    const existingRoom = await this.prisma.room.findUnique({
      where: { title },
      select: { id: true, title: true },
    });

    if (existingRoom) {
      client.emit('roomExists', {
        roomId: existingRoom.id,
        title: existingRoom.title,
      });
      return;
    }

    const room = await this.prisma.room.create({
      data: {
        title,
        members: {
          create: {
            userId: user.id,
          },
        },
      },
    });

    await client.join(room.id);

    client.emit('roomCreated', {
      roomId: room.id,
      title: room.title,
    });

    await this.emitMyRooms(client, user.id);
  }

  // ================= ВІДКРИТТЯ DIRECT-КІМНАТИ =================
  @SubscribeMessage('openDirectRoom')
  async handleOpenDirectRoom(
    @MessageBody() body: { targetUserId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return;
    }

    const targetUserId = body?.targetUserId;
    if (!targetUserId) {
      client.emit('error', 'targetUserId обязателен');
      return;
    }

    if (targetUserId === user.id) {
      client.emit('error', 'Нельзя создать чат с собой');
      return;
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, nickname: true },
    });

    if (!targetUser) {
      client.emit('error', 'Пользователь не найден');
      return;
    }

    const [idA, idB] = [user.id, targetUser.id].sort();
    const title = `dm:${idA}:${idB}`;

    let room = await this.prisma.room.findUnique({
      where: { title },
      select: { id: true, title: true },
    });

    if (!room) {
      room = await this.prisma.room.create({
        data: {
          title,
          members: {
            create: [{ userId: user.id }, { userId: targetUser.id }],
          },
        },
        select: { id: true, title: true },
      });
    } else {
      await this.prisma.roomMember.upsert({
        where: {
          roomId_userId: {
            roomId: room.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          roomId: room.id,
          userId: user.id,
        },
      });

      await this.prisma.roomMember.upsert({
        where: {
          roomId_userId: {
            roomId: room.id,
            userId: targetUser.id,
          },
        },
        update: {},
        create: {
          roomId: room.id,
          userId: targetUser.id,
        },
      });
    }

    await client.join(room.id);

    client.emit('directRoomOpened', {
      roomId: room.id,
      title: room.title,
      targetUserId: targetUser.id,
      targetUsername: targetUser.nickname || targetUser.username,
    });

    await this.emitMyRooms(client, user.id);

    // Одним расчётом и одной рассылкой в личную комнату `user:<id>` (все сокеты/вкладки человека),
    // а не fetchSockets() по всем соединениям + отдельный подсчёт на каждый сокет.
    if (this.hasUserSockets(targetUser.id)) {
      const rooms = await this.getMyRoomsForUser(targetUser.id);
      this.server.to(`user:${targetUser.id}`).emit('myRooms', { rooms });
    }
  }

  /** Есть ли у пользователя открытые сокеты (комната `user:<id>` в адаптере) — без перебора всех соединений. */
  private hasUserSockets(userId: string): boolean {
    return (this.server.sockets.adapter.rooms.get(`user:${userId}`)?.size ?? 0) > 0;
  }

  // ================= ЗАПРОШЕННЯ КОРИСТУВАЧА ДО КІМНАТИ =================
  @SubscribeMessage('inviteUserToRoom')
  async handleInviteUserToRoom(
    @MessageBody() body: { roomId: string; userId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const inviter = await this.resolveSocketUser(client);
    if (!inviter) {
      client.emit('error', 'Не авторизован');
      return;
    }

    const roomId = body?.roomId;
    const invitedUserId = body?.userId;

    if (!roomId || !invitedUserId) {
      client.emit('error', 'roomId и userId обязательны');
      return;
    }

    if (roomId === this.GLOBAL_ROOM) {
      client.emit('error', 'В глобальный чат приглашение не требуется');
      return;
    }

    const roomMeta = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: { title: true },
    });

    if (!roomMeta) {
      client.emit('error', 'Комната не найдена');
      return;
    }

    if (roomMeta.title.startsWith('dm:')) {
      client.emit(
        'error',
        'В личный чат нельзя приглашать других пользователей',
      );
      return;
    }

    if (roomMeta.title.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX)) {
      client.emit('error', 'В этот чат нельзя приглашать других пользователей');
      return;
    }

    const inviterHasAccess = await canUserPostToRoom(
      this.prisma,
      inviter.id,
      roomId,
    );
    if (!inviterHasAccess) {
      client.emit('error', 'Нет доступа к комнате');
      return;
    }

    const invitedUser = await this.prisma.user.findUnique({
      where: { id: invitedUserId },
      select: { id: true, username: true, nickname: true },
    });

    if (!invitedUser) {
      client.emit('error', 'Пользователь не найден');
      return;
    }

    const existingMember = await this.prisma.roomMember.findUnique({
      where: {
        roomId_userId: {
          roomId,
          userId: invitedUser.id,
        },
      },
    });

    if (existingMember) {
      client.emit('roomMemberExists', {
        roomId,
        userId: invitedUser.id,
      });
      return;
    }

    await this.prisma.roomMember.create({
      data: {
        roomId,
        userId: invitedUser.id,
      },
    });

    this.server.to(roomId).emit('userInvitedToRoom', {
      roomId,
      invitedUserId: invitedUser.id,
      invitedUsername: invitedUser.nickname || invitedUser.username,
      invitedByUserId: inviter.id,
      invitedByUsername: inviter.nickname || inviter.username,
    });

    client.emit('roomUserInvited', {
      roomId,
      userId: invitedUser.id,
      username: invitedUser.nickname || invitedUser.username,
    });

    this.server.to(`user:${invitedUser.id}`).emit('userInvitedToRoom', {
      roomId,
      invitedUserId: invitedUser.id,
    });
  }

  /** Поточний список онлайну на вимогу: списки людей (кінотеатр) відкриваються вже після підключення. */
  @SubscribeMessage('getOnlineUsers')
  async handleGetOnlineUsers(@ConnectedSocket() client: SocketWithUser) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return;
    }
    await this.emitOnlinePresence(client, user.id);
  }

  // ================= МОЇ КІМНАТИ =================
  @SubscribeMessage('getMyRooms')
  async handleGetMyRooms(
    @ConnectedSocket() client: SocketWithUser,
    @MessageBody() body?: { withLastMessageAt?: boolean },
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return;
    }

    await this.emitMyRooms(client, user.id, {
      withLastMessageAt: body?.withLastMessageAt === true,
    });
  }

  // ================= НАДСИЛАННЯ ПОВІДОМЛЕННЯ =================
  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody()
    body: {
      roomId: string;
      content?: string;
      type?: string;
      fileUrl?: string;
      replyToId?: string;
      /** Клієнтський id відправки: повтор з тим самим id не створює дубль, ехо повертає його назад. */
      clientMessageId?: string;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) return;

    if (!this.sendLimiter.allow(user.id)) {
      client.emit('error', 'Слишком много сообщений. Подождите несколько секунд.');
      return;
    }

    if (this.isUserTemporarilyBlocked(user.id)) {
      const blockedUntil = this.tempBlockedUsers.get(user.id) ?? Date.now();
      client.emit('securityBlocked', {
        until: new Date(blockedUntil).toISOString(),
        reason: 'temporary-block',
        message:
          'Отправка сообщений временно ограничена системой безопасности.',
      });
      client.emit(
        'error',
        'Отправка сообщений временно ограничена системой безопасности.',
      );
      client.disconnect(true);
      return;
    }

    if (restrictions.has(user.id, 'chat_mute')) {
      client.emit('error', 'Администратор временно запретил вам отправлять сообщения.');
      return;
    }

    const { roomId } = body;

    if (!roomId) {
      client.emit('error', 'roomId обязателен');
      return;
    }

    const normalizedType = String(body?.type || '')
      .trim()
      .toLowerCase();
    const isVideoNote = normalizedType === 'video_note';

    const normalizedContent = String(body?.content || '').trim();
    const normalizedFileUrl = String(body?.fileUrl || '').trim();

    if (!isVideoNote && !normalizedContent) {
      return;
    }

    if (isVideoNote && !normalizedFileUrl) {
      client.emit('error', 'fileUrl обязателен для video_note');
      return;
    }

    if (!isVideoNote && this.isAttackPayload(normalizedContent)) {
      console.warn('[WS] suspicious message blocked', {
        roomId,
        userId: user.id,
        username: user.username,
      });
      await this.handleSuspiciousMessage(client, user, roomId);
      return;
    }

    try {
      // Усе, що потрібно ДО збереження, читаємо паралельно: до `emit` лишається один RTT до БД + insert.
      const clientMessageId = this.normalizeClientMessageId(
        body?.clientMessageId,
      );
      const [hasAccess, existing, replyTarget] = await Promise.all([
        canUserPostToRoom(this.prisma, user.id, roomId),
        // Ідемпотентність: повтор з уже збереженим clientMessageId лише повертає ехо відправнику (решта вже отримала).
        clientMessageId
          ? this.messagesService.findByClientMessageId(user.id, clientMessageId)
          : null,
        // Некоректний replyToId (чужа кімната, видалене) тихо ігноруємо — це звичайне повідомлення.
        this.messagesService.resolveReplyTarget(roomId, body?.replyToId),
      ]);
      if (!hasAccess) {
        client.emit('error', 'Нет доступа');
        return;
      }

      if (existing) {
        if (existing.roomId === roomId) {
          client.emit(
            'newMessage',
            this.buildNewMessagePayload(roomId, existing),
          );
        }
        return;
      }

      if (
        !isVideoNote &&
        roomId === this.GLOBAL_ROOM &&
        isFlockInviteContent(normalizedContent)
      ) {
        const retryAfterSec = this.flockInviteLimiter.tryAcquire(user.id);
        if (retryAfterSec > 0) {
          client.emit('flockInviteRateLimited', {
            roomId,
            retryAfterSec,
            clientMessageId,
          });
          return;
        }
      }

      let message;
      try {
        message = isVideoNote
          ? await this.messagesService.createRoomMessage({
              type: 'VIDEO_NOTE',
              fileUrl: normalizedFileUrl,
              senderId: user.id,
              sender: {
                username: user.username,
                nickname: user.nickname,
                bubbleStyle: user.bubbleStyle,
              },
              roomId,
              replyToId: replyTarget?.id,
              clientMessageId,
            })
          : await this.messagesService.createRoomMessage({
              type: 'TEXT',
              content: normalizedContent,
              senderId: user.id,
              sender: {
                username: user.username,
                nickname: user.nickname,
                bubbleStyle: user.bubbleStyle,
              },
              roomId,
              replyToId: replyTarget?.id,
              clientMessageId,
            });
      } catch (createError) {
        // Гонка двох однакових відправок: унікальний індекс відхилив другу — віддаємо ехо першої.
        const code = (createError as { code?: string } | null)?.code;
        const raced =
          code === 'P2002' && clientMessageId
            ? await this.messagesService.findByClientMessageId(
                user.id,
                clientMessageId,
              )
            : null;
        if (!raced) throw createError;
        if (raced.roomId === roomId) {
          client.emit('newMessage', this.buildNewMessagePayload(roomId, raced));
        }
        return;
      }

      await this.broadcastNewChatMessage(roomId, message, {
        repliedToUserId: replyTarget?.senderId,
      });
      void this.refreshListsAfterFirstDirectMessage(roomId);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] sendMessage failed:', {
        roomId,
        userId: user.id,
        reason,
      });
      client.emit('error', 'Ошибка сохранения сообщения');
    }
  }

  @SubscribeMessage('deleteMessage')
  async handleDeleteMessage(
    @MessageBody() body: { messageId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('deleteMessageResult', {
        ok: false,
        messageId: '',
        error: 'Не авторизован',
      });
      return;
    }

    const messageId = body?.messageId?.trim();
    if (!messageId) {
      client.emit('deleteMessageResult', {
        ok: false,
        messageId: '',
        error: 'messageId обязателен',
      });
      return;
    }

    try {
      const canModerateMessages = adminCan(user.id, 'chat.moderate');
      const result = await this.messagesService.deleteMessageForUser(
        messageId,
        user.id,
        {
          allowDeleteOthers: canModerateMessages,
        },
      );

      if (!result.ok) {
        const errorMessage =
          result.reason === 'not-found'
            ? 'Сообщение не найдено'
            : result.reason === 'not-owner'
              ? 'Можно удалять только свои сообщения'
              : result.reason === 'no-access'
                ? 'Нет доступа к этому чату'
                : 'Не удалось удалить сообщение';

        client.emit('deleteMessageResult', {
          ok: false,
          messageId,
          error: errorMessage,
        });
        return;
      }

      this.server.to(result.roomId).emit('messageDeleted', {
        messageId: result.messageId,
        roomId: result.roomId,
      });

      client.emit('deleteMessageResult', {
        ok: true,
        messageId: result.messageId,
        roomId: result.roomId,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] deleteMessage failed:', {
        messageId,
        userId: user.id,
        reason,
      });

      client.emit('deleteMessageResult', {
        ok: false,
        messageId,
        error: 'Ошибка удаления сообщения',
      });
    }
  }

  @SubscribeMessage('editMessage')
  async handleEditMessage(
    @MessageBody() body: EditMessagePayload,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('editMessageResult', {
        ok: false,
        messageId: '',
        error: 'Не авторизован',
      });
      return;
    }

    const messageId =
      typeof body?.messageId === 'string' ? body.messageId.trim() : '';
    const content =
      typeof body?.content === 'string' ? body.content.trim() : '';
    if (restrictions.has(user.id, 'chat_mute')) {
      client.emit('editMessageResult', {
        ok: false,
        messageId,
        error: 'Администратор временно запретил вам отправлять сообщения.',
      });
      return;
    }
    if (!messageId) {
      client.emit('editMessageResult', {
        ok: false,
        messageId: '',
        error: 'messageId обязателен',
      });
      return;
    }
    if (!content) {
      client.emit('editMessageResult', {
        ok: false,
        messageId,
        error: 'Текст сообщения не может быть пустым',
      });
      return;
    }

    try {
      const result = await this.messagesService.editOwnMessage(
        messageId,
        user.id,
        content,
      );
      if (!result.ok) {
        const errorMessage =
          result.reason === 'not-found'
            ? 'Сообщение не найдено'
            : result.reason === 'not-owner'
              ? 'Можно редактировать только свои сообщения'
              : result.reason === 'no-access'
                ? 'Нет доступа к этому чату'
                : 'Неверные данные для редактирования';

        client.emit('editMessageResult', {
          ok: false,
          messageId,
          error: errorMessage,
        });
        return;
      }

      this.server.to(result.roomId).emit('messageEdited', {
        messageId: result.messageId,
        roomId: result.roomId,
        content: result.content,
        isEdited: true,
      });

      client.emit('editMessageResult', {
        ok: true,
        messageId: result.messageId,
        roomId: result.roomId,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] editMessage failed:', {
        messageId,
        userId: user.id,
        reason,
      });

      client.emit('editMessageResult', {
        ok: false,
        messageId,
        error: 'Ошибка редактирования сообщения',
      });
    }
  }

  /**
   * Закрепление и открепление: в личных чатах могут оба участника, в общем - только админ. Ограничение в 3 закрепа на чат,
   * при успехе вся комната получает свежий список (`pinsUpdated`), при закреплении - ещё `messagePinned` для системной строки.
   */
  private async resolvePinAccess(
    client: SocketWithUser,
    data: { chatId?: unknown; messageId?: unknown },
  ): Promise<{
    user: NonNullable<Awaited<ReturnType<ChatGateway['resolveSocketUser']>>>;
    chatId: string;
    messageId: string;
  } | null> {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return null;
    }
    const chatId = typeof data?.chatId === 'string' ? data.chatId.trim() : '';
    const messageId =
      typeof data?.messageId === 'string' ? data.messageId.trim() : '';
    if (!chatId || !messageId) {
      client.emit('error', 'messageId и chatId обязательны');
      return null;
    }
    const hasAccess = await canUserPostToRoom(this.prisma, user.id, chatId);
    const isGlobal = chatId === this.GLOBAL_ROOM;
    if (!hasAccess || (isGlobal && !adminCan(user.id, 'chat.moderate'))) {
      client.emit('pinError', { messageId, reason: 'forbidden' });
      return null;
    }
    return { user, chatId, messageId };
  }

  @SubscribeMessage('pin-message')
  async handlePinMessage(
    @ConnectedSocket() client: SocketWithUser,
    @MessageBody() data: { chatId?: string; messageId?: string },
  ) {
    const ctx = await this.resolvePinAccess(client, data);
    if (!ctx) return;
    const result = await this.messagesService.pinMessage(
      ctx.chatId,
      ctx.messageId,
      ctx.user.id,
    );
    if (!result.ok) {
      client.emit('pinError', {
        messageId: ctx.messageId,
        reason: result.reason,
      });
      return;
    }
    const pins = await this.messagesService.getRoomPins(ctx.chatId);
    this.server.to(ctx.chatId).emit('pinsUpdated', {
      roomId: ctx.chatId,
      pins,
    });
    if (!result.alreadyPinned) {
      // Только для системной строки в открытом чате: без пуша и без записи в историю сообщений.
      this.server.to(ctx.chatId).emit('messagePinned', {
        roomId: ctx.chatId,
        messageId: ctx.messageId,
        userId: ctx.user.id,
        name: ctx.user.nickname || ctx.user.username,
      });
    }
  }

  @SubscribeMessage('unpin-message')
  async handleUnpinMessage(
    @ConnectedSocket() client: SocketWithUser,
    @MessageBody() data: { chatId?: string; messageId?: string },
  ) {
    const ctx = await this.resolvePinAccess(client, data);
    if (!ctx) return;
    await this.messagesService.unpinMessage(ctx.chatId, ctx.messageId);
    const pins = await this.messagesService.getRoomPins(ctx.chatId);
    this.server.to(ctx.chatId).emit('pinsUpdated', {
      roomId: ctx.chatId,
      pins,
    });
  }

  @SubscribeMessage('toggle-reaction')
  async handleReaction(
    @ConnectedSocket() client: SocketWithUser,
    @MessageBody() data: ReactionEventBody,
  ) {
    const user = await this.resolveSocketUser(client);
    if (!user) {
      client.emit('error', 'Не авторизован');
      return;
    }

    const messageId =
      typeof data?.messageId === 'string' ? data.messageId.trim() : '';
    const chatId = typeof data?.chatId === 'string' ? data.chatId.trim() : '';
    const type = typeof data?.type === 'string' ? data.type.trim() : '';

    if (!messageId || !chatId || !type) {
      client.emit('error', 'messageId, chatId и type обязательны');
      return;
    }

    if (!ChatGateway.ALLOWED_REACTIONS.has(type)) {
      client.emit('error', 'Неподдерживаемая реакция');
      client.emit('reactionError', { messageId, reason: 'unsupported' });
      return;
    }

    const hasAccess = await canUserPostToRoom(this.prisma, user.id, chatId);
    if (!hasAccess) {
      client.emit('error', 'Нет доступа');
      client.emit('reactionError', { messageId, reason: 'forbidden' });
      return;
    }

    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: { id: true, roomId: true },
    });

    if (!message || message.roomId !== chatId) {
      client.emit('error', 'Сообщение не найдено');
      client.emit('reactionError', { messageId, reason: 'not-found' });
      return;
    }

    const existing = await this.prisma.reaction.findFirst({
      where: { userId: user.id, messageId, type },
      select: { id: true },
    });

    if (existing) {
      await this.prisma.reaction.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.reaction.create({
        data: { userId: user.id, messageId, type },
      });
    }

    const updatedReactions = await this.prisma.reaction.findMany({
      where: { messageId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        userId: true,
        type: true,
        createdAt: true,
      },
    });

    this.server.to(chatId).emit('update-message-reactions', {
      messageId,
      reactions: updatedReactions,
    });
  }

  /** Знімок реалтайму для адмін-панелі: сокети, онлайн-користувачі, активні кімнати. */
  getRealtimeStats() {
    return {
      connectedSockets: this.server?.engine?.clientsCount ?? 0,
      onlineUsers: presence.onlineCount(),
      activeRooms: this.server?.sockets?.adapter?.rooms?.size ?? 0,
    };
  }

  /** Повідомляє кімнату, що голосове прослухали (для індикатора в відправника). */
  emitVoiceListened(roomId: string, messageId: string, userId: string) {
    this.server.to(roomId).emit('voiceListened', { roomId, messageId, userId });
  }

  /**
   * Після збереження повідомлення в БД: read receipt, сокет і push (як при sendMessage).
   */
  async broadcastNewChatMessage(
    roomId: string,
    message: NewChatMessageInput,
    options: { repliedToUserId?: string } = {},
  ) {
    // Read receipt відправника пишемо паралельно з розсилкою, а не перед нею: `emit` не чекає запису в БД.
    const readReceipt = this.messagesService
      .markRoomAsRead(roomId, message.senderId, message.createdAt)
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        console.error('[WS] markRoomAsRead failed:', {
          roomId,
          userId: message.senderId,
          reason,
        });
      });

    // Список чатов не входит в комнаты (сокет входит в комнату только при открытии переписки), поэтому, кроме
    // самой комнаты, шлём и на личные каналы участников. Одна рассылка на несколько комнат: сокет, который в
    // обеих (открытая переписка), получает событие один раз. Общий чат не трогаем: в нём и так все сокеты.
    let targets: string[] = [roomId];
    if (roomId !== this.GLOBAL_ROOM) {
      try {
        const ids = await this.roomMemberIds(roomId, 5_000);
        targets = [roomId, ...ids.map((id) => `user:${id}`)];
      } catch (err) {
        console.error(
          '[WS] member lookup for newMessage failed:',
          err instanceof Error ? err.message : err,
        );
      }
    }
    this.server
      .to(targets)
      .emit('newMessage', this.buildNewMessagePayload(roomId, message));

    void this.pushService
      .sendChatMessagePush({
        messageId: message.id,
        roomId,
        senderId: message.senderId,
        senderUsername: message.sender.nickname || message.sender.username,
        content: message.content ?? '',
        messageType: message.type,
        fileUrl: message.fileUrl,
        createdAt: message.createdAt,
        repliedToUserId: options.repliedToUserId,
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        console.error('[Push] sendChatMessagePush failed:', {
          roomId,
          userId: message.senderId,
          reason,
        });
      });

    await readReceipt;
  }

  /** Тіло події `newMessage`; `clientMessageId` повертається відправнику, щоб ехо замінило саме його «бульбашку». */
  private buildNewMessagePayload(roomId: string, message: NewChatMessageInput) {
    return {
      id: message.id,
      content: message.content ?? '',
      type: message.type,
      fileUrl: message.fileUrl ?? undefined,
      voiceDuration: message.voiceDuration ?? undefined,
      mediaWidth: message.mediaWidth ?? undefined,
      mediaHeight: message.mediaHeight ?? undefined,
      fileSize: message.fileSize ?? undefined,
      albumId: message.albumId ?? undefined,
      username: message.sender.nickname || message.sender.username,
      handle: message.sender.username,
      bubbleStyle: message.sender.bubbleStyle ?? 'default',
      senderId: message.senderId,
      createdAt: message.createdAt,
      roomId,
      reactions: [],
      replyToId: message.replyToId ?? undefined,
      replyTo: message.replyTo ?? undefined,
      clientMessageId: message.clientMessageId ?? undefined,
    };
  }

  private normalizeClientMessageId(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const value = raw.trim();
    return value && value.length <= 64 && /^[\w-]+$/.test(value)
      ? value
      : undefined;
  }

  private async emitMyRooms(
    client: SocketWithUser,
    userId: string,
    opts?: { withLastMessageAt?: boolean },
  ) {
    const rooms = await this.getMyRoomsForUser(userId, opts);
    client.emit('myRooms', { rooms });
  }

  /** `withLastMessageAt` — для списків «Надіслати в чат» (сортування за активністю); звичайний виклик лишається без зайвих підзапитів. */
  /** Личные чаты, где сообщение уже есть: пустой чат в списке не показываем, а после первого сообщения - добавляем обоим. */
  private readonly nonEmptyDirectRooms = new Set<string>();

  private async refreshListsAfterFirstDirectMessage(roomId: string) {
    if (this.nonEmptyDirectRooms.has(roomId)) return;
    try {
      const room = await this.prisma.room.findUnique({
        where: { id: roomId },
        select: { title: true, _count: { select: { messages: true } } },
      });
      if (!room || !room.title.startsWith('dm:')) return;
      if (this.nonEmptyDirectRooms.size > 20_000) this.nonEmptyDirectRooms.clear();
      this.nonEmptyDirectRooms.add(roomId);
      if (room._count.messages !== 1) return;
      const [, idA, idB] = room.title.split(':');
      for (const id of [idA, idB]) {
        if (!id) continue;
        const rooms = await this.getMyRoomsForUser(id);
        this.server.to(`user:${id}`).emit('myRooms', { rooms });
      }
    } catch (err) {
      console.error(
        '[WS] refreshListsAfterFirstDirectMessage failed:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  /** Из переданных личных комнат оставляет те, где есть хотя бы одно сообщение (известные — из кэша, остальные одним запросом). */
  private async nonEmptyDirectRoomIds(roomIds: string[]): Promise<Set<string>> {
    const result = new Set<string>();
    const unknown: string[] = [];
    for (const id of roomIds) {
      if (this.nonEmptyDirectRooms.has(id)) result.add(id);
      else unknown.push(id);
    }
    if (!unknown.length) return result;
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT r.id::text AS id
      FROM unnest(${unknown}::uuid[]) AS r(id)
      WHERE EXISTS (SELECT 1 FROM "Message" m WHERE m."roomId" = r.id)
    `;
    if (this.nonEmptyDirectRooms.size > 20_000) this.nonEmptyDirectRooms.clear();
    for (const row of rows) {
      result.add(row.id);
      this.nonEmptyDirectRooms.add(row.id);
    }
    return result;
  }

  private async getMyRoomsForUser(
    userId: string,
    opts?: { withLastMessageAt?: boolean },
  ) {
    try {
      await this.ensureShareWithJesusRoomForUser(userId);

      const hasValidGlobalRoomId = this.isUuid(this.GLOBAL_ROOM);

      const where = hasValidGlobalRoomId
        ? {
            OR: [{ id: this.GLOBAL_ROOM }, { members: { some: { userId } } }],
          }
        : {
            members: { some: { userId } },
          };

      const rooms = await this.prisma.room.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          title: true,
          createdAt: true,
          ...(opts?.withLastMessageAt
            ? {
                messages: {
                  orderBy: { createdAt: 'desc' as const },
                  take: 1,
                  select: { createdAt: true },
                },
              }
            : {}),
          members: {
            where: {
              userId: {
                not: userId,
              },
            },
            select: {
              user: {
                select: { ...PUBLIC_USER_SELECT, lastSeenAt: true },
              },
            },
            take: 1,
          },
        },
      });

      // Личный чат без единого сообщения в списке не показываем (открыли профиль -> «Написать» -> вышли).
      // Достаточно знать «есть ли хоть одно» — EXISTS по индексу, а не COUNT(*) по каждой комнате (включая общую).
      const [friendIds, nonEmptyDms] = await Promise.all([
        this.friends.friendIds(userId),
        this.nonEmptyDirectRoomIds(
          rooms.filter((r) => r.title.startsWith('dm:')).map((r) => r.id),
        ),
      ]);
      return rooms
        .filter(
          (room) =>
            room.id === this.GLOBAL_ROOM ||
            (userMayAccessRoomByTitle(userId, room.title) &&
              !(room.title.startsWith('dm:') && !nonEmptyDms.has(room.id))),
        )
        .map((room) => {
          const directPeer = room.members[0]?.user;
          return {
            id: room.id,
            title: room.title,
            createdAt: room.createdAt,
            ...('messages' in room
              ? {
                  lastMessageAt:
                    (
                      room.messages as Array<{ createdAt: Date }>
                    )[0]?.createdAt.toISOString() ?? null,
                }
              : {}),
            ...(directPeer
              ? {
                  directPeer: {
                    id: directPeer.id,
                    username: directPeer.username,
                    nickname: directPeer.nickname,
                    avatarUrl: directPeer.avatarUrl,
                    // «был в сети» видят только друзья
                    lastSeenAt: friendIds.has(directPeer.id)
                      ? (directPeer.lastSeenAt?.toISOString() ?? null)
                      : null,
                  },
                }
              : {}),
          };
        });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('[WS] emitMyRooms failed:', reason);
      return [];
    }
  }
}
