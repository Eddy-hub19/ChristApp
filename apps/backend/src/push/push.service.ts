import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webPush from 'web-push';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MessagesService,
  type UnreadSummaryResult,
} from 'src/messages/messages.service';
import { resolveGlobalRoomId } from 'src/config/global-room';
import { AsyncLimiter, mapWithConcurrency } from './async-limiter';
import { userMayAccessRoomByTitle } from 'src/chat/room-access.util';
import { presence } from 'src/chat/presence.registry';
import { CHAT_VIEW_KEY, roomViews } from './room-view.registry';
import {
  DM_PUSH_DELAY_MS,
  FLOCK_INVITE_PUSH_COOLDOWN_MS,
  newMessagesLabel,
} from './push-policy';
import { RegisterPushSubscriptionDto } from './dto/push-subscription.dto';
import { MessageType, Prisma } from '@prisma/client';
import {
  PUSH_RETRY_DELAY_MS,
  PUSH_TTL_SECONDS,
  PushDeliveryStats,
  isRetryablePushStatus,
  summarizeDispatch,
  type PushKind,
  type PushSendResult,
} from './push-delivery';
import {
  buildPushDisplay,
  isFlockInvitePush,
  pushMessageText,
} from './push-text';

type ChatPushNotificationInput = {
  messageId: string;
  roomId: string;
  senderId: string;
  senderUsername: string;
  content: string;
  createdAt: Date;
  messageType?: MessageType;
  fileUrl?: string | null;
  /** Автор повідомлення, на яке це відповідь: йому пуш приходить у вигляді "<імʼя> відповів(ла) вам: …". */
  repliedToUserId?: string;
};

/** Ліміт тіла JSON до шифрування web-push (запас до ~4 КБ після overhead). */
const PUSH_JSON_UTF8_MAX_BYTES = 3600;

export type PushSubscriptionRecord = {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

/** Сколько пушей чата отправляется одновременно (остальные ждут): не блокируем event loop, где тикает «Отара». */
const CHAT_PUSH_CONCURRENCY = 8;

@Injectable()
export class PushService implements OnModuleDestroy {
  private readonly logger = new Logger(PushService.name);

  private readonly GLOBAL_ROOM = resolveGlobalRoomId();

  /** Лічильники відправки по типах подій (для логів і діагностики). */
  readonly deliveryStats = new PushDeliveryStats();

  /** Одночасно обробляємо не більше двох «чат-пушів»: інакше фонова робота витісняє realtime-запити з пулу БД. */
  private readonly chatPushLimiter = new AsyncLimiter(2);

  private readonly isConfigured: boolean;
  private readonly publicKey: string | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly messagesService: MessagesService,
  ) {
    const publicKey =
      this.configService.get<string>('WEB_PUSH_PUBLIC_KEY')?.trim() || '';
    const privateKey =
      this.configService.get<string>('WEB_PUSH_PRIVATE_KEY')?.trim() || '';
    const subject =
      this.configService.get<string>('WEB_PUSH_SUBJECT')?.trim() ||
      'mailto:notifications@christapp.local';

    if (publicKey && privateKey) {
      webPush.setVapidDetails(subject, publicKey, privateKey);
      this.isConfigured = true;
      this.publicKey = publicKey;
      this.startStatsLog();
      return;
    }

    this.isConfigured = false;
    this.publicKey = null;
    this.logger.warn(
      'Web Push disabled: set WEB_PUSH_PUBLIC_KEY and WEB_PUSH_PRIVATE_KEY in backend environment.',
    );
  }

  /** «Последняя отправка» нужна только для списка устройств: пишем не чаще раза в сутки на подписку (раньше - UPDATE после каждого пуша). */
  private static readonly LAST_USED_WRITE_INTERVAL_MS = 24 * 60 * 60 * 1000;
  private readonly lastUsedWrittenAt = new Map<string, number>();

  private touchLastUsed(subscriptionId: string) {
    const now = Date.now();
    const last = this.lastUsedWrittenAt.get(subscriptionId);
    if (last !== undefined && now - last < PushService.LAST_USED_WRITE_INTERVAL_MS) return;
    if (this.lastUsedWrittenAt.size > 50_000) this.lastUsedWrittenAt.clear();
    this.lastUsedWrittenAt.set(subscriptionId, now);
    // условный UPDATE: после перезапуска сервера свежую отметку из БД не перезаписываем
    void this.prisma.pushSubscription
      .updateMany({
        where: {
          id: subscriptionId,
          OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: new Date(now - PushService.LAST_USED_WRITE_INTERVAL_MS) } }],
        },
        data: { lastUsedAt: new Date(now) },
      })
      .catch(() => undefined);
  }

  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private lastLoggedStats = '';

  /** Раз на 10 хв (якщо щось змінилось) — зведення: скільки пушів відправлено/не вдалось по типах подій. */
  private startStatsLog() {
    this.statsTimer = setInterval(() => {
      const snapshot = JSON.stringify(this.deliveryStats.snapshot());
      if (snapshot === '{}' || snapshot === this.lastLoggedStats) return;
      this.lastLoggedStats = snapshot;
      this.logger.log(`push stats (since start): ${snapshot}`);
    }, 10 * 60 * 1000);
    this.statsTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = null;
  }

  getPublicConfig() {
    return {
      enabled: this.isConfigured,
      publicKey: this.publicKey,
    };
  }

  /**
   * Стан підписок користувача. `endpoint` — підписка ЦЬОГО пристрою (з браузера): чи є вона на сервері.
   * Підписки зберігаються окремо для кожного пристрою, пуш іде на всі.
   */
  async getStatus(userId: string, endpoint?: string) {
    const devices = await this.prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, endpoint: true, userAgent: true, lastUsedAt: true },
    });
    const normalized = endpoint?.trim();

    return {
      enabled: this.isConfigured,
      hasSubscription: devices.length > 0,
      subscriptionsCount: devices.length,
      ...(normalized
        ? { thisDeviceRegistered: devices.some((d) => d.endpoint === normalized) }
        : {}),
      devices: devices.map((d) => ({
        id: d.id,
        current: normalized ? d.endpoint === normalized : false,
        userAgent: d.userAgent?.slice(0, 120) ?? null,
        lastUsedAt: d.lastUsedAt?.toISOString() ?? null,
      })),
    };
  }

  /** Тестове сповіщення на пристрої користувача (усі або лише з даним endpoint) з результатом по кожному. */
  async sendTestPush(userId: string, endpoint?: string) {
    if (!this.isConfigured) {
      return { ok: false as const, code: 'DISABLED' as const, results: [] };
    }
    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId, ...(endpoint?.trim() ? { endpoint: endpoint.trim() } : {}) },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });
    if (!subscriptions.length) {
      return { ok: false as const, code: 'NO_SUBSCRIPTION' as const, results: [] };
    }
    const badge = await this.badgeFields(userId);
    const createdAt = new Date().toISOString();
    const results = await Promise.all(
      subscriptions.map((sub) =>
        this.sendToSubscription(
          sub,
          {
            title: 'ChristApp',
            body: 'Тестове сповіщення ✅',
            targetUrl: '/profile',
            roomId: 'test',
            senderId: '',
            createdAt,
            messageId: `test-${Date.now()}`,
            ...badge,
          },
          'test',
        ),
      ),
    );
    this.logger.log(summarizeDispatch('test', `user=${userId}`, 1, results));
    return {
      ok: results.some((r) => r.ok),
      code: results.some((r) => r.ok) ? ('SENT' as const) : ('FAILED' as const),
      results: results.map((r) => ({ ok: r.ok, status: r.status ?? null, removed: Boolean(r.removed) })),
    };
  }

  /** Пробная отправка рассылки только на собственные устройства автора. */
  async sendPreview(userId: string, input: { title: string; body: string; targetUrl: string }) {
    if (!this.isConfigured) throw new BadRequestException('push_not_configured');
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId }, select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true } });
    const createdAt = new Date().toISOString();
    const results = await Promise.all(
      subs.map((sub) => this.sendToSubscription(sub, { ...input, roomId: 'broadcast', senderId: 'system', createdAt, messageId: `preview-${Date.now()}-${sub.id}` }, 'test')),
    );
    return { devices: subs.length, sent: results.filter((r) => r.ok).length };
  }

  async upsertSubscription(
    userId: string,
    dto: RegisterPushSubscriptionDto,
    userAgent?: string,
  ) {
    const endpoint = dto.endpoint?.trim();
    const p256dh = dto.keys?.p256dh?.trim();
    const auth = dto.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth) {
      throw new BadRequestException('Некорректная push-подписка');
    }

    const expirationTime = typeof dto.expirationTime === 'number' ? String(dto.expirationTime) : null;
    const ua = userAgent?.trim() || null;
    // Повторная регистрация того же устройства (клиент синхронизируется при фокусе/открытии) - без записи, если ничего не изменилось
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: { id: true, userId: true, p256dh: true, auth: true, expirationTime: true, userAgent: true },
    });
    if (
      existing &&
      existing.userId === userId &&
      existing.p256dh === p256dh &&
      existing.auth === auth &&
      existing.expirationTime === expirationTime &&
      existing.userAgent === ua
    ) {
      return { ok: true, subscriptionId: existing.id };
    }

    const subscription = await this.prisma.pushSubscription.upsert({
      where: {
        endpoint,
      },
      update: {
        userId,
        p256dh,
        auth,
        expirationTime:
          typeof dto.expirationTime === 'number'
            ? String(dto.expirationTime)
            : null,
        userAgent: userAgent?.trim() || null,
      },
      create: {
        userId,
        endpoint,
        p256dh,
        auth,
        expirationTime:
          typeof dto.expirationTime === 'number'
            ? String(dto.expirationTime)
            : null,
        userAgent: userAgent?.trim() || null,
      },
    });

    return {
      ok: true,
      subscriptionId: subscription.id,
    };
  }

  async unsubscribe(userId: string, endpoint: string) {
    const normalizedEndpoint = endpoint?.trim();

    if (!normalizedEndpoint) {
      throw new BadRequestException('endpoint обязателен');
    }

    const { count } = await this.prisma.pushSubscription.deleteMany({
      where: {
        userId,
        endpoint: normalizedEndpoint,
      },
    });

    return {
      ok: true,
      removed: count,
    };
  }

  /**
   * Пуш про нове повідомлення. Виконується в обмеженій черзі: для Global це запит по всіх активних
   * користувачах + підрахунок бейджів + відправка, і без ліміту така робота займає весь пул з'єднань БД
   * та затримує `emit` наступних повідомлень.
   */
  sendChatMessagePush(input: ChatPushNotificationInput) {
    return this.chatPushLimiter.run(() => this.dispatchChatMessagePush(input));
  }

  /**
   * Пуши чатов сведены к двум случаям: (A) непрочитанное личное сообщение и (B) приглашение в «Отару» в личном чате.
   * Общий чат и любые групповые комнаты ничего не отправляют (и даже не делают запросов в БД).
   */
  private async dispatchChatMessagePush(input: ChatPushNotificationInput) {
    if (!this.isConfigured) return;
    if (input.roomId === this.GLOBAL_ROOM) return;

    const text = pushMessageText(input.messageType, input.content);
    if (!text) return;

    const room = await this.prisma.room.findUnique({
      where: { id: input.roomId },
      select: { title: true },
    });
    const roomTitle = room?.title ?? null;
    if (!roomTitle?.startsWith('dm:')) return;

    const members = await this.prisma.roomMember.findMany({
      where: { roomId: input.roomId, userId: { not: input.senderId } },
      select: { userId: true },
    });
    const recipientIds = [...new Set(members.map((m) => m.userId))].filter((uid) =>
      userMayAccessRoomByTitle(uid, roomTitle),
    );

    for (const recipientId of recipientIds) {
      if (isFlockInvitePush(input.content)) {
        await this.sendFlockInvitePush(input, recipientId, text, roomTitle);
      } else {
        this.queueDmPush(input, recipientId, text, roomTitle);
      }
    }
  }

  /** Ожидающие пуши личных сообщений: ключ `${roomId}:${recipientId}`. Только в памяти процесса. */
  private readonly pendingDm = new Map<
    string,
    {
      roomId: string;
      roomTitle: string;
      recipientId: string;
      senderId: string;
      senderName: string;
      msgs: { id: string; createdAt: Date; text: string; replyToMe: boolean }[];
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  /**
   * (A) Личное сообщение: пуш не сразу, а через DM_PUSH_DELAY_MS, и только если к этому моменту оно не прочитано
   * и получатель не смотрит этот чат. Сообщения за окно объединяются в один пуш.
   */
  private queueDmPush(
    input: ChatPushNotificationInput,
    recipientId: string,
    text: string,
    roomTitle: string,
  ) {
    const key = `${input.roomId}:${recipientId}`;
    const msg = {
      id: input.messageId,
      createdAt: input.createdAt,
      text,
      replyToMe: recipientId === input.repliedToUserId,
    };
    const pending = this.pendingDm.get(key);
    if (pending) {
      if (pending.msgs.some((m) => m.id === msg.id)) return; // то же событие дважды - один пуш
      pending.msgs.push(msg);
      pending.senderName = input.senderUsername;
      return;
    }
    const timer = setTimeout(() => {
      void this.chatPushLimiter.run(() => this.flushDmPush(key)).catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`DM push failed: ${reason}`);
      });
    }, DM_PUSH_DELAY_MS);
    timer.unref?.();
    this.pendingDm.set(key, {
      roomId: input.roomId,
      roomTitle,
      recipientId,
      senderId: input.senderId,
      senderName: input.senderUsername,
      msgs: [msg],
      timer,
    });
  }

  private async flushDmPush(key: string) {
    const pending = this.pendingDm.get(key);
    if (!pending) return;
    this.pendingDm.delete(key);
    const { roomId, roomTitle, recipientId, senderId } = pending;

    // получатель прямо сейчас смотрит этот чат - он всё видит
    if (roomViews.isViewing(recipientId, CHAT_VIEW_KEY(roomId))) return;

    // повторная проверка «прочитано» перед отправкой
    const read = await this.prisma.roomReadState.findUnique({
      where: { roomId_userId: { roomId, userId: recipientId } },
      select: { lastReadAt: true },
    });
    const unread = pending.msgs.filter((m) => !read || m.createdAt.getTime() > read.lastReadAt.getTime());
    if (!unread.length) return;

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId: recipientId },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });
    if (!subscriptions.length) return;

    const badge = await this.badgeFields(recipientId);

    const last = unread[unread.length - 1];
    const { title, body } =
      unread.length === 1
        ? buildPushDisplay({ kind: 'dm', senderName: pending.senderName, text: last.text, isReplyToRecipient: last.replyToMe })
        : { title: pending.senderName.trim() || 'ChristApp', body: newMessagesLabel(unread.length) };

    const results = await mapWithConcurrency(subscriptions, CHAT_PUSH_CONCURRENCY, (subscription) =>
      this.sendToSubscription(
        subscription,
        {
          title,
          body,
          targetUrl: this.resolveTargetUrl(roomTitle, roomId, senderId, recipientId),
          roomId,
          senderId,
          createdAt: last.createdAt.toISOString(),
          // одинаковый messageId -> одинаковый tag в sw.js: новый пуш этого чата заменяет предыдущий, а не копится
          messageId: `dm-${roomId}`,
          ...badge,
        },
        'chat',
      ),
    );
    this.logger.log(summarizeDispatch('chat', `dm room=${roomId} msgs=${unread.length}`, 1, results));
  }

  /** Недавние приглашения в «Отару»: `${отправитель}:${получатель}` -> время последнего пуша. */
  private readonly flockInvitePushAt = new Map<string, number>();

  /**
   * (B) Приглашение в «Отару» в личном чате: пуш только приглашённому, не чаще раза в FLOCK_INVITE_PUSH_COOLDOWN_MS
   * от одного пригласившего. Если приглашённый сейчас в приложении, он видит карточку приглашения в чате (сокет) - пуш не нужен.
   */
  private async sendFlockInvitePush(
    input: ChatPushNotificationInput,
    recipientId: string,
    text: string,
    roomTitle: string,
  ) {
    if (presence.hasVisibleDevice(recipientId)) return;
    const key = `${input.senderId}:${recipientId}`;
    const now = Date.now();
    const last = this.flockInvitePushAt.get(key);
    if (last !== undefined && now - last < FLOCK_INVITE_PUSH_COOLDOWN_MS) return;
    if (this.flockInvitePushAt.size > 5_000) this.flockInvitePushAt.clear();
    this.flockInvitePushAt.set(key, now);

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId: recipientId },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });
    if (!subscriptions.length) return;

    const { title, body } = buildPushDisplay({ kind: 'dm', senderName: input.senderUsername, text });
    const badge = await this.badgeFields(recipientId);
    const results = await mapWithConcurrency(subscriptions, CHAT_PUSH_CONCURRENCY, (subscription) =>
      this.sendToSubscription(
        subscription,
        {
          title,
          body,
          targetUrl: this.resolveTargetUrl(roomTitle, input.roomId, input.senderId, recipientId),
          roomId: input.roomId,
          senderId: input.senderId,
          createdAt: input.createdAt.toISOString(),
          messageId: input.messageId,
          ...badge,
        },
        'flockInvite',
      ),
    );
    this.logger.log(summarizeDispatch('flockInvite', `room=${input.roomId}`, 1, results));
  }

  private resolveTargetUrl(
    roomTitle: string | undefined,
    roomId: string,
    senderId: string,
    recipientUserId: string,
  ) {
    if (roomId === this.GLOBAL_ROOM) {
      return '/chat/global';
    }

    if (roomTitle?.startsWith('dm:')) {
      // Для приватного чату відкриваємо маршрут за ID співрозмовника (як очікує фронтенд).
      const directIds = roomTitle.split(':').slice(1);
      const counterpartyId =
        directIds.find((id) => id !== recipientUserId) || senderId;
      return `/chat/${counterpartyId}`;
    }

    return `/chat/${roomId}`;
  }

  private async sendToSubscription(
    subscription: PushSubscriptionRecord,
    payload: {
      title: string;
      body: string;
      targetUrl: string;
      roomId: string;
      senderId: string;
      createdAt: string;
      messageId: string;
      /** Лічильник для бейджа (legacy-поле; нові клієнти читають unreadCount + badgeVersion). */
      badgeCount?: number;
      unreadCount?: number;
      /** Монотонна версія лічильника: SW ігнорує пуш зі старішою версією, ніж уже застосована. */
      badgeVersion?: number;
      badgeUserId?: string;
      /**
       * 'read-sync' — службовий пуш: нічого не показувати, лише прибрати сповіщення.
       */
      kind?: 'read-sync';
      readRoomId?: string;
    },
    kind: PushKind,
    extra: { ttl?: number; topic?: string } = {},
  ): Promise<PushSendResult> {
    const pushSubscription: webPush.PushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    };

    const payloadString = this.serializePushPayload(
      payload as unknown as Record<string, unknown>,
    );

    // Службовий read-sync — «тихий» і застарілий за годину; справжні повідомлення живуть добу
    // (телефон без мережі отримає їх, щойно з'явиться зв'язок).
    const options = {
      TTL: extra.ttl ?? (kind === 'readSync' ? 60 * 60 : PUSH_TTL_SECONDS),
      urgency: 'high' as const,
      // однаковий topic: push-сервіс підміняє ще не доставлене повідомлення (повтор дзвінка, скасування)
      ...(extra.topic ? { topic: extra.topic } : {}),
    };

    let retried = false;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await webPush.sendNotification(pushSubscription, payloadString, options);
        const ok: PushSendResult = { ok: true };
        this.deliveryStats.record(kind, ok, retried);
        this.touchLastUsed(subscription.id);
        return ok;
      } catch (error: unknown) {
        const statusCode = this.extractPushHttpStatus(error);

        if (statusCode === 404 || statusCode === 410) {
          await this.removeInvalidPushSubscription(subscription, statusCode);
          const result: PushSendResult = { ok: false, status: statusCode, removed: true };
          this.deliveryStats.record(kind, result, retried);
          return result;
        }

        if (attempt === 0 && isRetryablePushStatus(statusCode) && statusCode !== 401 && statusCode !== 403) {
          retried = true;
          await new Promise((resolve) => setTimeout(resolve, PUSH_RETRY_DELAY_MS));
          continue;
        }

        if (statusCode === 401 || statusCode === 403) {
          this.logger.warn(
            `Push HTTP ${statusCode} (subscriptionId=${subscription.id}) — проверьте WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY и WEB_PUSH_SUBJECT; ключи должны совпадать с фронтом.`,
          );
        } else {
          const bodySnippet =
            error &&
            typeof error === 'object' &&
            'body' in error &&
            typeof (error as { body: unknown }).body === 'string'
              ? ((error as { body: string }).body || '').slice(0, 180)
              : '';
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `Failed to send push (subscriptionId=${subscription.id}) HTTP=${statusCode ?? 'n/a'}: ${reason}${
              bodySnippet ? ` | body: ${bodySnippet}` : ''
            }`,
          );
        }
        const result: PushSendResult = {
          ok: false,
          status: statusCode,
          error: error instanceof Error ? error.message : String(error),
        };
        this.deliveryStats.record(kind, result, retried);
        return result;
      }
    }
    return { ok: false };
  }

  /** Стискає JSON-рядок сповіщення під ліміт провайдера (після шифрування ліміт жорсткіший). */
  private serializePushPayload(payload: Record<string, unknown>): string {
    const maxBytes = PUSH_JSON_UTF8_MAX_BYTES;
    const working: Record<string, unknown> = { ...payload };
    let str = JSON.stringify(working);
    let guard = 0;

    while (Buffer.byteLength(str, 'utf8') > maxBytes && guard < 14) {
      guard += 1;
      const body = String(working.body ?? '');
      if (body.length > 28) {
        working.body = `${body.slice(0, Math.max(24, Math.floor(body.length * 0.82)))}…`;
      } else {
        const title = String(working.title ?? '');
        working.title =
          title.length > 12
            ? `${title.slice(0, Math.max(8, Math.floor(title.length * 0.85)))}…`
            : title;
        working.body = 'Новое сообщение';
      }
      str = JSON.stringify(working);
    }

    if (Buffer.byteLength(str, 'utf8') > maxBytes) {
      str = JSON.stringify({
        title: 'ChristApp',
        body: 'Новое сообщение',
        targetUrl: working.targetUrl,
        roomId: working.roomId,
        messageId: working.messageId,
        createdAt: working.createdAt,
        senderId: working.senderId,
        ...(typeof working.badgeCount === 'number'
          ? { badgeCount: working.badgeCount }
          : {}),
        ...(typeof working.unreadCount === 'number'
          ? { unreadCount: working.unreadCount }
          : {}),
        ...(typeof working.badgeVersion === 'number'
          ? { badgeVersion: working.badgeVersion }
          : {}),
        ...(typeof working.badgeUserId === 'string'
          ? { badgeUserId: working.badgeUserId }
          : {}),
        // Службовий пуш не можна «обрізати» до звичайного — SW показав би порожнє сповіщення.
        ...(working.kind ? { kind: working.kind } : {}),
        ...(working.readRoomId ? { readRoomId: working.readRoomId } : {}),
      });
    }

    return str;
  }

  private extractPushHttpStatus(error: unknown): number | undefined {
    const WebPushErrorCtor = (
      webPush as {
        WebPushError?: new (...args: never[]) => Error & { statusCode: number };
      }
    ).WebPushError;

    if (WebPushErrorCtor && error instanceof WebPushErrorCtor) {
      const sc = error.statusCode;
      return typeof sc === 'number' && Number.isFinite(sc) ? sc : undefined;
    }

    if (error && typeof error === 'object' && 'statusCode' in error) {
      const sc = (error as { statusCode: unknown }).statusCode;
      return typeof sc === 'number' && Number.isFinite(sc) ? sc : undefined;
    }

    return undefined;
  }

  /**
   * Користувач прочитав кімнату — прибираємо її сповіщення зі шторки на ЙОГО інших пристроях
   * і оновлюємо там бейдж. Це службовий (тихий) пуш: SW його не показує.
   */
  async sendReadSyncPush(input: {
    userId: string;
    roomId: string;
    /** Підписка пристрою, який щойно прочитав — їй пуш не потрібен. */
    excludeEndpoint?: string;
  }) {
    if (!this.isConfigured) {
      return;
    }

    // Обычные пуши остались только у личных чатов. Тихий пуш (без уведомления) не только в Safari, но и в
    // Chrome/Edge (генерик «сайт обновлён в фоне», если нет видимого окна) и Firefox (квота) небезопасен,
    // поэтому используем его только там, где уже есть что чистить. Для Киношки (`watch-…`) комнаты в Room нет.
    if (input.roomId.startsWith('watch-')) {
      return;
    }
    const room = await this.prisma.room.findUnique({
      where: { id: input.roomId },
      select: { title: true },
    });
    if (!room?.title?.startsWith('dm:')) {
      return;
    }

    // Лічильник рахуємо першим: якщо він не змінився відносно того, що пристрої вже отримали,
    // тихий пуш не потрібен (кожен «порожній» пуш — ризик для iOS, див. isSilentPushUnsafe).
    const snapshot = await this.getBadgeSnapshot(input.userId);
    if (!snapshot) {
      return;
    }
    if (this.lastBadgePushed.get(input.userId)?.unreadCount === snapshot.unreadCount) {
      return;
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId: input.userId },
      select: {
        id: true,
        userId: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });

    // WebKit (iOS/macOS Safari) вимагає показати сповіщення на кожен пуш, інакше після кількох «тихих»
    // скасовує підписку цілком. Таким пристроям read-sync не шлемо: їхній бейдж виправиться
    // при відкритті застосунку або з наступним видимим пушем (в ньому вже актуальний лічильник).
    const targets = subscriptions.filter(
      (sub) =>
        sub.endpoint !== input.excludeEndpoint &&
        !PushService.isSilentPushUnsafe(sub.endpoint),
    );
    this.rememberBadge(input.userId, snapshot);
    if (!targets.length) {
      return;
    }

    const createdAt = new Date().toISOString();

    const results = await Promise.all(
      targets.map((sub) =>
        this.sendToSubscription(
          sub,
          {
            title: '',
            body: '',
            targetUrl: '/chat',
            roomId: input.roomId,
            senderId: input.userId,
            createdAt,
            messageId: '',
            ...PushService.badgePayload(snapshot, input.userId),
            kind: 'read-sync',
            readRoomId: input.roomId,
          },
          'readSync',
        ),
      ),
    );
    this.logger.debug(
      summarizeDispatch('readSync', `room=${input.roomId} unread=${snapshot.unreadCount} v=${snapshot.version}`, 1, results),
    );
  }

  /** Apple Web Push (iOS і macOS Safari): тихі пуші без сповіщення призводять до скасування підписки. */
  private static isSilentPushUnsafe(endpoint: string): boolean {
    try {
      return new URL(endpoint).hostname.endsWith('push.apple.com');
    } catch {
      return false;
    }
  }

  /** Що ми востаннє віддали пристроям користувача (в памʼяті процесу): дозволяє не слати read-sync без зміни. */
  private readonly lastBadgePushed = new Map<string, { unreadCount: number; version: number }>();

  private rememberBadge(userId: string, snap: { unreadCount: number; version: number }) {
    const prev = this.lastBadgePushed.get(userId);
    if (prev && prev.version > snap.version) return;
    if (this.lastBadgePushed.size > 10_000) this.lastBadgePushed.clear();
    this.lastBadgePushed.set(userId, snap);
  }

  private static badgePayload(
    snap: { unreadCount: number; version: number },
    userId: string,
  ) {
    return {
      /** Одержувач: клієнт ігнорує бейдж, якщо зараз у системі інший акаунт. */
      badgeUserId: userId,
      badgeCount: snap.unreadCount,
      unreadCount: snap.unreadCount,
      badgeVersion: snap.version,
    };
  }

  /**
   * Єдине джерело правди для бейджа: кількість непрочитаного з БД + версія знімка.
   * Версія — час ПОЧАТКУ підрахунку (мс): знімок, що почався пізніше, не може бути «старішим» за попередній,
   * тож клієнт (SW і сторінка) просто відкидає все, що менше вже застосованої версії.
   * Повертає null, якщо порахувати не вдалося — тоді бейдж на пристрої не чіпаємо (краще лишити старий, ніж хибний нуль).
   */
  async getBadgeSnapshot(
    userId: string,
  ): Promise<{ unreadCount: number; version: number } | null> {
    return this.chainBadgeSnapshot(userId, () => this.takeBadgeSnapshot(userId));
  }

  /**
   * Зведення непрочитаного + бейдж за ОДИН підрахунок: чат-частина бейджа береться з тієї самої
   * сводки (сума unread по кімнатах), а не рахується другим запитом. Версія знімка береться до
   * підрахунку і йде в тій самій черзі, що й `getBadgeSnapshot`, тож порядок версій зберігається.
   */
  async getUnreadSummaryWithBadge(userId: string): Promise<{
    summary: UnreadSummaryResult;
    badge: { unreadCount: number; version: number } | null;
  }> {
    let summary: UnreadSummaryResult | null = null;
    let summaryError: unknown = null;
    const badge = await this.chainBadgeSnapshot(userId, async () => {
      this.lastBadgeVersion = Math.max(Date.now(), this.lastBadgeVersion + 1);
      const version = this.lastBadgeVersion;
      const [summaryResult, watchResult] = await Promise.allSettled([
        this.messagesService.getUnreadSummary(userId),
        this.getWatchUnreadTotalsForUsers([userId]),
      ]);
      if (summaryResult.status === 'rejected') {
        summaryError = summaryResult.reason;
        return null;
      }
      summary = summaryResult.value;
      let watchUnread = 0;
      if (watchResult.status === 'fulfilled') {
        watchUnread = watchResult.value.get(userId) ?? 0;
      } else {
        const reason =
          watchResult.reason instanceof Error
            ? watchResult.reason.message
            : String(watchResult.reason);
        this.logger.warn(`Не удалось посчитать badge Киношки: ${reason}`);
      }
      return { unreadCount: summary.totalUnread + watchUnread, version };
    });
    if (summaryError) {
      throw summaryError;
    }
    if (!summary) {
      throw new Error('unread summary unavailable');
    }
    return { summary, badge };
  }

  private chainBadgeSnapshot(
    userId: string,
    take: () => Promise<{ unreadCount: number; version: number } | null>,
  ): Promise<{ unreadCount: number; version: number } | null> {
    // Знімки одного користувача виконуємо послідовно: тоді порядок версій збігається з порядком читання БД.
    const prev = this.snapshotChain.get(userId) ?? Promise.resolve();
    const run = prev.then(take);
    const tail = run.then(
      () => undefined,
      () => undefined,
    );
    this.snapshotChain.set(userId, tail);
    void tail.then(() => {
      if (this.snapshotChain.get(userId) === tail) this.snapshotChain.delete(userId);
    });
    return run;
  }

  private readonly snapshotChain = new Map<string, Promise<void>>();
  /** Остання видана версія: гарантує строгу унікальність і зростання навіть у межах однієї мілісекунди. */
  private lastBadgeVersion = 0;

  private async takeBadgeSnapshot(
    userId: string,
  ): Promise<{ unreadCount: number; version: number } | null> {
    this.lastBadgeVersion = Math.max(Date.now(), this.lastBadgeVersion + 1);
    const version = this.lastBadgeVersion;
    try {
      const totals = await this.getCombinedUnreadBadgeCounts([userId]);
      return { unreadCount: totals.get(userId) ?? 0, version };
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Не удалось посчитать badge (user=${userId}): ${reason}`);
      return null;
    }
  }

  /** Поля бейджа для payload пуша (порожньо, якщо підрахунок не вдався). */
  private async badgeFields(userId: string) {
    const snap = await this.getBadgeSnapshot(userId);
    if (!snap) return {};
    this.rememberBadge(userId, snap);
    return PushService.badgePayload(snap, userId);
  }

  /**
   * Бейдж на іконці застосунку — сума непрочитаного в основному чаті й у чатах Киношки.
   * Підрахунок Киношки — окремий try/catch: якщо він впаде, бейдж чату все одно порахується
   * (як і до появи Киношки), а не обнулиться через побічну фічу.
   */
  private async getCombinedUnreadBadgeCounts(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const [chatTotals, watchTotals] = await Promise.all([
      this.messagesService.getUnreadTotalsForUsers(userIds),
      this.getWatchUnreadTotalsForUsers(userIds).catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Не удалось посчитать badge Киношки: ${reason}`);
        return new Map<string, number>();
      }),
    ]);

    const combined = new Map<string, number>();
    for (const userId of new Set([
      ...chatTotals.keys(),
      ...watchTotals.keys(),
    ])) {
      combined.set(
        userId,
        (chatTotals.get(userId) ?? 0) + (watchTotals.get(userId) ?? 0),
      );
    }
    return combined;
  }

  private async getWatchUnreadTotalsForUsers(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    if (!uniqueUserIds.length) {
      return totals;
    }

    const rows = await this.prisma.$queryRaw<
      Array<{ userId: string; unreadCount: number }>
    >`
      SELECT
        wrm."userId" AS "userId",
        COUNT(wm.id)::int AS "unreadCount"
      FROM "WatchRoomMember" wrm
      JOIN "WatchMessage" wm
        ON wm."roomId" = wrm."roomId"
       AND wm."userId" <> wrm."userId"
       AND wm."type" = 'TEXT'
       AND wm."createdAt" > wrm."lastReadAt"
      WHERE wrm."userId" IN (${Prisma.join(uniqueUserIds)})
        AND wrm.status = 'JOINED'
      GROUP BY wrm."userId"
    `;

    for (const row of rows) {
      totals.set(String(row.userId), Number(row.unreadCount) || 0);
    }

    return totals;
  }

  private async removeInvalidPushSubscription(
    subscription: PushSubscriptionRecord,
    httpStatus: number,
  ) {
    try {
      await this.prisma.pushSubscription.delete({
        where: { id: subscription.id },
      });
    } catch {
      await this.prisma.pushSubscription.deleteMany({
        where: { endpoint: subscription.endpoint },
      });
    }

    this.logger.log(
      `Push subscription removed (HTTP ${httpStatus}, id=${subscription.id}) — подписка недействительна.`,
    );
  }

  /** Сколько устройств и пользователей получат рассылку «всем». */
  /** Новая публикация канала - только подписчикам, не отключившим уведомления этого канала. */
  async sendChannelPush(userIds: string[], input: { channelId: string; title: string; body: string; targetUrl: string }) {
    if (!this.isConfigured || !userIds.length) return;
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId: { in: userIds } },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });
    const createdAt = new Date().toISOString();
    await mapWithConcurrency(subs, CHAT_PUSH_CONCURRENCY, (sub) =>
      this.sendToSubscription(
        sub,
        {
          title: input.title,
          body: input.body,
          targetUrl: input.targetUrl,
          roomId: `channel:${input.channelId}`,
          senderId: 'system',
          createdAt,
          messageId: `channel-${input.channelId}-${Date.now()}`,
        },
        'broadcast',
      ),
    );
  }

  /** Личное уведомление автору отзыва (по кнопке администратора). */
  async sendFeedbackPush(userId: string, input: { title: string; body: string; targetUrl: string; itemId: string }) {
    if (!this.isConfigured) return;
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId },
      select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
    });
    const createdAt = new Date().toISOString();
    await mapWithConcurrency(subs, CHAT_PUSH_CONCURRENCY, (sub) =>
      this.sendToSubscription(
        sub,
        { title: input.title, body: input.body, targetUrl: input.targetUrl, roomId: 'feedback', senderId: 'system', createdAt, messageId: `feedback-${input.itemId}` },
        'broadcast',
      ),
    );
  }

  async countBroadcastRecipients(userIds?: string[]) {
    const rows = await this.prisma.pushSubscription.findMany({
      ...(userIds ? { where: { userId: { in: userIds } } } : {}),
      select: { userId: true },
    });
    return {
      enabled: this.isConfigured,
      devices: rows.length,
      users: new Set(rows.map((r) => r.userId)).size,
    };
  }

  /**
   * Рассылка одного уведомления на все подписанные устройства (админка: «мы переезжаем» и т. п.).
   * Формат полезной нагрузки тот же, что ждёт sw.js; недействительные подписки (404/410) удаляются как обычно.
   */
  async broadcast(input: { title: string; body: string; targetUrl: string; userIds?: string[] }) {
    // Рассылка «всем» отключена вместе с остальными видами пушей; включается только явным PUSH_ADMIN_BROADCAST=true
    if (this.configService.get<string>('PUSH_ADMIN_BROADCAST') !== 'true') {
      throw new BadRequestException('push_broadcast_disabled');
    }
    if (!this.isConfigured) {
      throw new BadRequestException('push_not_configured');
    }
    const subs = await this.prisma.pushSubscription.findMany({
      ...(input.userIds ? { where: { userId: { in: input.userIds } } } : {}),
      select: {
        id: true,
        userId: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });
    const createdAt = new Date().toISOString();
    const stamp = Date.now();
    const results = await mapWithConcurrency(
      subs,
      CHAT_PUSH_CONCURRENCY,
      (sub) =>
        this.sendToSubscription(
          sub,
          {
            title: input.title,
            body: input.body,
            targetUrl: input.targetUrl,
            roomId: 'broadcast',
            senderId: 'system',
            createdAt,
            messageId: `broadcast-${stamp}-${sub.id}`,
          },
          'broadcast',
        ),
    );
    const recipients = new Set(subs.map((s) => s.userId)).size;
    this.logger.log(
      summarizeDispatch('broadcast', `title="${input.title}"`, recipients, results),
    );
    const sent = results.filter((r) => r.ok).length;
    const removed = results.filter((r) => r.removed).length;
    return {
      devices: results.length,
      users: recipients,
      sent,
      removed,
      failed: results.length - sent - removed,
    };
  }
}
