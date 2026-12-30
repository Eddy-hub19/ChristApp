import { restrictions } from 'src/restrictions/restriction-registry';
import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { MessageType, Prisma, type User } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_USER_SELECT } from 'src/common/public-user';
import { resolveGlobalRoomId } from 'src/config/global-room';
import { userMayAccessRoomByTitle } from 'src/chat/room-access.util';
import { ChatDay, FREQUENT, rankFrequentChats } from './frequent-chats';
import {
  canUserPostToRoom,
  canUserReadRoom,
} from 'src/chat/user-may-post-to-room';
import { VOICE_META_PREFIX, VOICE_META_SUFFIX } from './voice-message';
import { mediaPreviewLabel } from './media-preview';
import {
  LEGACY_REPLY_PREFIX,
  LEGACY_REPLY_SUFFIX,
  parseLegacyReplyPrefix,
  stripLegacyReplyPrefix,
} from 'src/common/legacy-reply-prefix';

/** Максимум закреплённых сообщений в одном чате. */
export const MAX_PINS_PER_ROOM = 3;

/** Закреплённое сообщение для полоски над чатом: превью без запроса самого сообщения. */
export type RoomPinDto = {
  id: string;
  messageId: string;
  createdAt: string;
  pinnedById: string;
  message: {
    id: string;
    type: string;
    /** Начало текста (до 140 символов); для медиа клиент подписывает по `type`. */
    content: string;
    senderId: string;
    senderName: string;
    senderAvatarUrl: string | null;
  };
};

export type PinMessageResult =
  | { ok: true; alreadyPinned: boolean }
  | { ok: false; reason: 'not-found' | 'limit' };

type UnreadRoomSummaryRow = {
  roomId: string;
  unreadCount: number;
  messageId: string | null;
  messageContent: string | null;
  messageType: MessageType | string | null;
  messageCreatedAt: Date | string | null;
  messageSenderId: string | null;
  messageSenderUsername: string | null;
  /** Сколько других участников дочитали до этого сообщения (RoomReadState.lastReadAt >= createdAt). */
  messageReadByCount?: number | null;
};

type RoomLastMessageSummary = {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  senderUsername: string;
  /** Тип повідомлення — клієнт підписує медіа на мові інтерфейсу. */
  type: string;
  /** Скільки інших учасників прочитали це повідомлення (для галочок біля власного останнього повідомлення). */
  readByCount: number;
};

/** Верхня межа лічильника непрочитаного на одну кімнату (інтерфейс показує «99+»). */
export const UNREAD_COUNT_CAP = 1000;

type RoomUnreadSummary = {
  roomId: string;
  unread: number;
  /** true: в комнате непрочитанного не меньше UNREAD_COUNT_CAP, `unread` — нижняя граница (клиент показывает «999+»). */
  capped: boolean;
  lastMessage: RoomLastMessageSummary | null;
};

export type UnreadSummaryResult = {
  totalUnread: number;
  /** true, если хотя бы в одной комнате счётчик упёрся в лимит: `totalUnread` — нижняя граница. */
  totalCapped?: boolean;
  rooms: RoomUnreadSummary[];
};

export type DeleteOwnMessageResult =
  | { ok: true; messageId: string; roomId: string }
  | { ok: false; reason: 'not-found' | 'not-owner' | 'no-access' };

type DeleteMessageOptions = {
  allowDeleteOthers?: boolean;
};

export type EditOwnMessageResult =
  | {
      ok: true;
      messageId: string;
      roomId: string;
      content: string;
    }
  | {
      ok: false;
      reason: 'not-found' | 'not-owner' | 'no-access' | 'invalid-content';
    };

/** Знімок оригіналу для цитати у відповіді; `deleted` — оригінал уже видалено. */
export type MessageReplyPreview =
  | { id: string; deleted: true }
  | {
      id: string;
      deleted: false;
      username: string;
      senderId: string;
      type: MessageType;
      content: string;
      fileUrl: string | null;
      voiceDuration: number | null;
    };

const REPLY_PREVIEW_CONTENT_MAX = 300;

/** @deprecated використовуйте DeleteOwnMessageResult */
export type DeleteOwnGlobalMessageResult = DeleteOwnMessageResult;

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);
  private readonly GLOBAL_ROOM = resolveGlobalRoomId();

  constructor(private prisma: PrismaService) {}

  private assertNotMuted(userId: string) {
    if (restrictions.has(userId, 'chat_mute')) throw new ForbiddenException('chat_muted');
  }

  userCanPostToRoom(userId: string, roomId: string) {
    return canUserPostToRoom(this.prisma, userId, roomId);
  }

  userCanReadRoom(userId: string, roomId: string) {
    return canUserReadRoom(this.prisma, userId, roomId);
  }

  async createMessage(content: string, userId: string) {
    this.assertNotMuted(userId);
    return this.prisma.message.create({
      data: {
        type: MessageType.TEXT,
        content,
        fileUrl: null,
        senderId: userId,
        roomId: this.GLOBAL_ROOM,
      },
      include: {
        sender: { select: PUBLIC_USER_SELECT },
      },
    });
  }

  async createRoomMessage(
    params: {
      replyToId?: string | null;
      clientMessageId?: string | null;
      /**
       * Уже известный автор (напр. из сокета): тогда insert идёт одним запросом, без `include`.
       * `create` с `include` Prisma выполняет транзакцией BEGIN/INSERT/SELECT/SELECT/COMMIT — это 5 обращений к БД до `emit`.
       */
      sender?: Pick<User, 'username' | 'nickname'> & {
        bubbleStyle?: string | null;
      };
    } & (
      | {
          roomId: string;
          senderId: string;
          type: 'TEXT';
          content: string;
        }
      | {
          roomId: string;
          senderId: string;
          type: 'VOICE';
          content: string;
          voiceDuration?: number;
        }
      | {
          roomId: string;
          senderId: string;
          type: 'IMAGE';
          fileUrl: string;
          content?: string;
          mediaWidth?: number;
          mediaHeight?: number;
        }
      | {
          roomId: string;
          senderId: string;
          type: 'FILE';
          fileUrl: string;
          content?: string;
          fileSize?: number;
        }
      | {
          roomId: string;
          senderId: string;
          type: 'VIDEO_NOTE';
          fileUrl: string;
        }
      | {
          /** Системная запись: content - служебный ключ (раньше «Пропущенный звонок», `call:missed`). */
          roomId: string;
          senderId: string;
          type: 'SYSTEM';
          content: string;
        }
    ),
  ) {
    const { roomId, senderId, type } = params;
    if (type !== 'SYSTEM') this.assertNotMuted(senderId);
    const content =
      type === 'VIDEO_NOTE' ? null : (params.content?.trim() || null);
    const fileUrl =
      type === 'IMAGE' || type === 'FILE' || type === 'VIDEO_NOTE'
        ? params.fileUrl
        : null;
    const voiceDuration = type === 'VOICE' ? params.voiceDuration : null;
    const data = {
      type: type as MessageType,
      content,
      fileUrl,
      voiceDuration: voiceDuration || null,
      mediaWidth: type === 'IMAGE' ? (params.mediaWidth ?? null) : null,
      mediaHeight: type === 'IMAGE' ? (params.mediaHeight ?? null) : null,
      fileSize: type === 'FILE' ? (params.fileSize ?? null) : null,
      replyToId: params.replyToId ?? null,
      clientMessageId: params.clientMessageId ?? null,
      senderId,
      roomId,
    };
    const created = params.sender
      ? {
          ...(await this.prisma.message.create({ data })),
          sender: params.sender,
        }
      : await this.prisma.message.create({
          data,
          include: {
            sender: { select: PUBLIC_USER_SELECT },
          },
        });
    const [withReply] = await this.attachReplies([created]);
    return withReply;
  }

  /** Повідомлення, вже збережене під цим clientMessageId (повторна відправка того самого), або null. */
  async findByClientMessageId(senderId: string, clientMessageId: string) {
    const existing = await this.prisma.message.findUnique({
      where: { senderId_clientMessageId: { senderId, clientMessageId } },
      include: { sender: { select: PUBLIC_USER_SELECT } },
    });
    if (!existing) return null;
    const [withReply] = await this.attachReplies([existing]);
    return withReply;
  }

  /**
   * Перевіряє, що `replyToId` — існуюче повідомлення тієї ж кімнати; повертає його
   * автора (для пуша "відповів вам") або null, якщо відповідь некоректна.
   */
  async resolveReplyTarget(
    roomId: string,
    replyToId: string | null | undefined,
  ): Promise<{ id: string; senderId: string } | null> {
    const id = typeof replyToId === 'string' ? replyToId.trim() : '';
    if (!id) return null;
    const target = await this.prisma.message.findUnique({
      where: { id },
      select: { id: true, roomId: true, senderId: true },
    });
    if (!target || target.roomId !== roomId) return null;
    return { id: target.id, senderId: target.senderId };
  }

  /** Додає `replyTo` (знімок оригіналу або позначку "видалено") до повідомлень із `replyToId`. */
  async attachReplies<T extends { replyToId: string | null }>(
    rows: T[],
  ): Promise<Array<T & { replyTo: MessageReplyPreview | null }>> {
    const ids = [
      ...new Set(rows.map((row) => row.replyToId).filter(Boolean)),
    ] as string[];
    const originals = ids.length
      ? await this.prisma.message.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            type: true,
            content: true,
            fileUrl: true,
            voiceDuration: true,
            senderId: true,
            sender: { select: { username: true, nickname: true } },
          },
        })
      : [];
    const byId = new Map(originals.map((row) => [row.id, row]));
    return rows.map((row) => {
      if (!row.replyToId) return { ...row, replyTo: null };
      const original = byId.get(row.replyToId);
      const replyTo: MessageReplyPreview = original
        ? {
            id: original.id,
            deleted: false,
            username: original.sender.nickname || original.sender.username,
            senderId: original.senderId,
            type: original.type,
            // Спочатку чистимо старий префікс [[reply:…]], і лише потім обрізаємо: префікс довший
            // за ліміт, тож зворотний порядок лишав у цитаті обрізок службового тексту.
            content: stripLegacyReplyPrefix(original.content).slice(
              0,
              REPLY_PREVIEW_CONTENT_MAX,
            ),
            fileUrl: original.fileUrl,
            voiceDuration: original.voiceDuration,
          }
        : { id: row.replyToId, deleted: true };
      return { ...row, replyTo };
    });
  }

  /**
   * Позначає голосове як прослухане `userId` (власні повідомлення не рахуються).
   * Повертає `null`, якщо повідомлення не голосове, чуже недоступне або це власне голосове.
   */
  async markVoiceListened(
    messageId: string,
    userId: string,
  ): Promise<{ roomId: string; senderId: string } | null> {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: { id: true, roomId: true, senderId: true, type: true },
    });
    if (!message || message.type !== 'VOICE' || message.senderId === userId) {
      return null;
    }
    if (!(await this.userCanPostToRoom(userId, message.roomId))) {
      return null;
    }
    await this.prisma.voiceMessageListen.upsert({
      where: { messageId_userId: { messageId, userId } },
      create: { messageId, userId },
      update: {},
    });
    return { roomId: message.roomId, senderId: message.senderId };
  }

  /**
   * Старіша частина історії: повідомлення суворо раніше `beforeId`. З `untilId` читає
   * стільки, скільки треба, щоб дійти до цього повідомлення (але не більше `limit`).
   */
  async getRoomMessagesBefore(
    roomId: string,
    beforeId: string,
    options: { limit?: number; untilId?: string } = {},
  ) {
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 500);
    const [before, until] = await Promise.all([
      this.prisma.message.findFirst({
        where: { id: beforeId, roomId },
        select: { createdAt: true },
      }),
      options.untilId
        ? this.prisma.message.findFirst({
            where: { id: options.untilId, roomId },
            select: { createdAt: true },
          })
        : Promise.resolve(null),
    ]);
    if (!before) return { messages: [], hasMore: false };

    const rows = await this.prisma.message.findMany({
      where: {
        roomId,
        createdAt: {
          lt: before.createdAt,
          ...(until ? { gte: until.createdAt } : {}),
        },
      },
      include: {
        sender: { select: PUBLIC_USER_SELECT },
        reactions: { orderBy: { createdAt: 'asc' } },
        voiceListens: { select: { userId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse();
    return { messages: await this.attachReplies(page), hasMore };
  }

  /**
   * Пошук текстових повідомлень кімнати (без урахування регістру), найновіші першими.
   * `beforeId` - продовження: лише повідомлення старіші за нього. Службові символи LIKE екрануються самим Prisma.
   */
  async searchRoomMessages(
    roomId: string,
    query: string,
    options: { limit?: number; beforeId?: string } = {},
  ) {
    const q = query.trim();
    if (q.length < 2) return { messages: [], hasMore: false };
    const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
    const before = options.beforeId
      ? await this.prisma.message.findFirst({
          where: { id: options.beforeId, roomId },
          select: { createdAt: true },
        })
      : null;
    const rows = await this.prisma.message.findMany({
      where: {
        roomId,
        type: 'TEXT',
        content: { contains: q, mode: 'insensitive' },
        ...(before ? { createdAt: { lt: before.createdAt } } : {}),
      },
      select: {
        id: true,
        content: true,
        createdAt: true,
        sender: { select: { id: true, username: true, nickname: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });
    return {
      messages: rows.slice(0, limit).map((r) => ({
        id: r.id,
        content: r.content ?? '',
        createdAt: r.createdAt,
        senderId: r.sender.id,
        senderName: r.sender.nickname || r.sender.username,
      })),
      hasMore: rows.length > limit,
    };
  }

  /**
   * Останні `limit` повідомлень кімнати (хронологічно: старі → нові).
   * Раніше використовувався order asc + take — поверталися найстаріші N повідомлень,
   * через що при великій історії нові зникали після перезавантаження.
   */
  async getRoomMessages(roomId: string, limit = 50, skip = 0) {
    const rows = await this.prisma.message.findMany({
      where: { roomId },
      include: {
        sender: { select: PUBLIC_USER_SELECT },
        reactions: {
          orderBy: { createdAt: 'asc' },
        },
        voiceListens: { select: { userId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip,
    });
    return this.attachReplies(rows.reverse());
  }

  /**
   * Только новые сообщения: строго позже `afterId` (хронологически). Клиент с кешем спрашивает так «что нового с моего
   * последнего сообщения»: пустой массив, если ничего нет. Если `afterId` не найден (удалён) - отдаём последние `limit`,
   * клиент сливает их с кешем по id.
   */
  async getRoomMessagesAfter(roomId: string, afterId: string, limit = 200) {
    const after = await this.prisma.message.findFirst({
      where: { id: afterId, roomId },
      select: { createdAt: true },
    });
    if (!after) return this.getRoomMessages(roomId, limit, 0);

    const rows = await this.prisma.message.findMany({
      where: { roomId, createdAt: { gt: after.createdAt } },
      include: {
        sender: { select: PUBLIC_USER_SELECT },
        reactions: { orderBy: { createdAt: 'asc' } },
        voiceListens: { select: { userId: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return this.attachReplies(rows);
  }

  async getAll(limit = 50, skip = 0) {
    return this.prisma.message.findMany({
      include: { sender: { select: PUBLIC_USER_SELECT } },
      orderBy: { createdAt: 'asc' },
      take: limit,
      skip,
    });
  }

  /** Повідомлення лише загальної кімнати (без приватних та інших кімнат). */
  async getGlobalRoomMessages(limit = 50, skip = 0) {
    return this.getRoomMessages(this.GLOBAL_ROOM, limit, skip);
  }

  /**
   * Видалення свого повідомлення: загальний чат або будь-яка кімната, де користувач — учасник (приватні чати тощо).
   */
  async deleteMessageForUser(
    messageId: string,
    userId: string,
    options: DeleteMessageOptions = {},
  ): Promise<DeleteOwnMessageResult> {
    const canDeleteOthers = options.allowDeleteOthers === true;
    const existingMessage = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        roomId: true,
        senderId: true,
      },
    });

    if (!existingMessage) {
      return { ok: false, reason: 'not-found' };
    }

    const isOwner = existingMessage.senderId === userId;

    if (!isOwner && !canDeleteOthers) {
      return { ok: false, reason: 'not-owner' };
    }

    const messageRoomId = existingMessage.roomId;

    if (isOwner && messageRoomId !== this.GLOBAL_ROOM) {
      const member = await this.prisma.roomMember.findUnique({
        where: {
          roomId_userId: {
            roomId: messageRoomId,
            userId,
          },
        },
      });
      if (!member) {
        return { ok: false, reason: 'no-access' };
      }

      const room = await this.prisma.room.findUnique({
        where: { id: messageRoomId },
        select: { title: true },
      });
      if (!room || !userMayAccessRoomByTitle(userId, room.title)) {
        return { ok: false, reason: 'no-access' };
      }
    }

    await this.prisma.message.delete({
      where: {
        id: existingMessage.id,
      },
    });

    return {
      ok: true,
      messageId: existingMessage.id,
      roomId: existingMessage.roomId,
    };
  }

  async deleteOwnMessage(
    messageId: string,
    userId: string,
  ): Promise<DeleteOwnMessageResult> {
    return this.deleteMessageForUser(messageId, userId, {
      allowDeleteOthers: false,
    });
  }

  /** @deprecated використовуйте deleteOwnMessage */
  async deleteOwnGlobalMessage(
    messageId: string,
    userId: string,
  ): Promise<DeleteOwnMessageResult> {
    return this.deleteOwnMessage(messageId, userId);
  }

  async editOwnMessage(
    messageId: string,
    userId: string,
    nextContent: string,
  ): Promise<EditOwnMessageResult> {
    // Клієнт не має надсилати службовий префікс, але якщо надіслав — не зберігаємо його двічі.
    const normalizedContent = stripLegacyReplyPrefix(nextContent).trim();
    if (!normalizedContent) {
      return { ok: false, reason: 'invalid-content' };
    }

    const existingMessage = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        roomId: true,
        senderId: true,
        type: true,
        content: true,
      },
    });

    if (!existingMessage) {
      return { ok: false, reason: 'not-found' };
    }

    if (existingMessage.senderId !== userId) {
      return { ok: false, reason: 'not-owner' };
    }

    if (existingMessage.type !== MessageType.TEXT) {
      return { ok: false, reason: 'invalid-content' };
    }

    const messageRoomId = existingMessage.roomId;

    if (messageRoomId !== this.GLOBAL_ROOM) {
      const member = await this.prisma.roomMember.findUnique({
        where: {
          roomId_userId: {
            roomId: messageRoomId,
            userId,
          },
        },
      });
      if (!member) {
        return { ok: false, reason: 'no-access' };
      }

      const room = await this.prisma.room.findUnique({
        where: { id: messageRoomId },
        select: { title: true },
      });
      if (!room || !userMayAccessRoomByTitle(userId, room.title)) {
        return { ok: false, reason: 'no-access' };
      }
    }

    // Старе повідомлення-відповідь тримає цитату префіксом у тексті: при редагуванні лишаємо її,
    // інакше після правки цитата зникла б. Користувач бачить і редагує лише чистий текст.
    const existingRaw = existingMessage.content ?? '';
    const prefixEnd = existingRaw.startsWith(LEGACY_REPLY_PREFIX)
      ? existingRaw.indexOf(LEGACY_REPLY_SUFFIX, LEGACY_REPLY_PREFIX.length)
      : -1;
    const keptPrefix =
      prefixEnd === -1 || !parseLegacyReplyPrefix(existingRaw).meta
        ? ''
        : existingRaw.slice(0, prefixEnd + LEGACY_REPLY_SUFFIX.length);

    const updated = await this.prisma.message.update({
      where: { id: existingMessage.id },
      data: {
        content: `${keptPrefix}${normalizedContent}`,
      },
      select: {
        id: true,
        roomId: true,
        content: true,
      },
    });

    return {
      ok: true,
      messageId: updated.id,
      roomId: updated.roomId,
      content: normalizedContent,
    };
  }

  /** Закреплённые сообщения чата по порядку закрепления (самое раннее первым). */
  async getRoomPins(roomId: string): Promise<RoomPinDto[]> {
    const rows = await this.prisma.messagePin.findMany({
      where: { roomId },
      orderBy: { createdAt: 'asc' },
      take: MAX_PINS_PER_ROOM,
      select: {
        id: true,
        messageId: true,
        createdAt: true,
        pinnedById: true,
        message: {
          select: {
            id: true,
            type: true,
            content: true,
            senderId: true,
            sender: {
              select: { username: true, nickname: true, avatarUrl: true },
            },
          },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      messageId: row.messageId,
      createdAt: row.createdAt.toISOString(),
      pinnedById: row.pinnedById,
      message: {
        id: row.message.id,
        type: String(row.message.type),
        content: stripLegacyReplyPrefix(row.message.content ?? '')
          .trim()
          .slice(0, 140),
        senderId: row.message.senderId,
        senderName: row.message.sender.nickname || row.message.sender.username,
        senderAvatarUrl: row.message.sender.avatarUrl ?? null,
      },
    }));
  }

  /** Закрепляет сообщение комнаты: идемпотентно, не больше MAX_PINS_PER_ROOM. Права проверяет вызывающий. */
  async pinMessage(
    roomId: string,
    messageId: string,
    userId: string,
  ): Promise<PinMessageResult> {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: { roomId: true },
    });
    if (!message || message.roomId !== roomId) {
      return { ok: false, reason: 'not-found' };
    }
    const existing = await this.prisma.messagePin.findUnique({
      where: { roomId_messageId: { roomId, messageId } },
      select: { id: true },
    });
    if (existing) {
      return { ok: true, alreadyPinned: true };
    }
    const count = await this.prisma.messagePin.count({ where: { roomId } });
    if (count >= MAX_PINS_PER_ROOM) {
      return { ok: false, reason: 'limit' };
    }
    try {
      await this.prisma.messagePin.create({
        data: { roomId, messageId, pinnedById: userId },
      });
    } catch (err) {
      // Гонка двух одновременных закреплений: уникальный индекс не даст задвоить.
      if ((err as { code?: string })?.code !== 'P2002') throw err;
      return { ok: true, alreadyPinned: true };
    }
    return { ok: true, alreadyPinned: false };
  }

  /** Снимает закрепление; true, если оно было. */
  async unpinMessage(roomId: string, messageId: string): Promise<boolean> {
    const result = await this.prisma.messagePin.deleteMany({
      where: { roomId, messageId },
    });
    return result.count > 0;
  }

  async markRoomAsRead(
    roomId: string,
    userId: string,
    lastReadAt = new Date(),
  ) {
    await this.prisma.roomReadState.upsert({
      where: {
        roomId_userId: {
          roomId,
          userId,
        },
      },
      update: {
        lastReadAt,
      },
      create: {
        roomId,
        userId,
        lastReadAt,
      },
    });
  }

  /**
   * Непрочитані по кожному з користувачів — пакетно.
   * Потрібно для бейджа в пуші: per-user виклик `getUnreadSummary` давав N важких запитів
   * на кожне повідомлення, тож у великих кімнатах бейдж просто не рахувався.
   */
  async getUnreadTotalsForUsers(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    if (!uniqueUserIds.length) {
      return totals;
    }

    for (const userId of uniqueUserIds) {
      totals.set(userId, 0);
    }

    const memberRows = await this.prisma.roomMember.findMany({
      where: { userId: { in: uniqueUserIds } },
      select: { userId: true, roomId: true },
    });

    const candidateRoomIds = Array.from(
      new Set<string>([
        this.GLOBAL_ROOM,
        ...memberRows.map((row) => row.roomId),
      ]),
    );

    const rooms = await this.prisma.room.findMany({
      where: { id: { in: candidateRoomIds } },
      select: { id: true, title: true },
    });
    const titleByRoomId = new Map(rooms.map((room) => [room.id, room.title]));
    const globalRoomExists = titleByRoomId.has(this.GLOBAL_ROOM);

    // Пари (користувач, кімната) з тим самим фільтром доступу, що й у решті чату.
    const pairs: Array<{ userId: string; roomId: string }> = [];
    for (const userId of uniqueUserIds) {
      const roomIds = new Set<string>(
        memberRows
          .filter((row) => row.userId === userId)
          .map((row) => row.roomId),
      );
      if (globalRoomExists) {
        roomIds.add(this.GLOBAL_ROOM);
      }
      for (const roomId of roomIds) {
        const title = titleByRoomId.get(roomId);
        if (title === undefined) {
          continue;
        }
        if (!userMayAccessRoomByTitle(userId, title)) {
          continue;
        }
        pairs.push({ userId, roomId });
      }
    }

    if (!pairs.length) {
      return totals;
    }

    const pairValues = Prisma.join(
      pairs.map((pair) => Prisma.sql`(${pair.userId}, ${pair.roomId}::uuid)`),
    );

    const rows = await this.prisma.$queryRaw<
      Array<{ userId: string; unreadCount: number }>
    >`
      WITH scope("userId", "roomId") AS (
        VALUES ${pairValues}
      )
      SELECT
        s."userId" AS "userId",
        SUM(c.n)::int AS "unreadCount"
      FROM scope s
      LEFT JOIN "RoomReadState" rrs
        ON rrs."roomId" = s."roomId"
       AND rrs."userId" = s."userId"
      CROSS JOIN LATERAL (
        SELECT COUNT(*)::int AS n
        FROM (
          SELECT 1
          FROM "Message" m
          WHERE m."roomId" = s."roomId"
            AND m."senderId" <> s."userId"
            AND m."type" <> 'SYSTEM'::"MessageType"
            AND m."createdAt" > COALESCE(rrs."lastReadAt", to_timestamp(0))
          LIMIT ${UNREAD_COUNT_CAP}
        ) capped
      ) c
      GROUP BY s."userId"
    `;

    for (const row of rows) {
      totals.set(String(row.userId), Number(row.unreadCount) || 0);
    }

    return totals;
  }

  /** Комнаты для вкладки «Частые»: личные и групповые, доступные пользователю; общий чат и «Уголок» не в счёт. */
  async getFrequentRoomIds(userId: string): Promise<string[]> {
    const memberRows = await this.prisma.roomMember.findMany({
      where: { userId },
      select: { roomId: true, room: { select: { title: true } } },
    });
    const roomIds = memberRows
      .filter(
        (row) =>
          row.roomId !== this.GLOBAL_ROOM &&
          !row.room.title.startsWith('share-with-jesus:') &&
          userMayAccessRoomByTitle(userId, row.room.title),
      )
      .map((row) => row.roomId);
    if (!roomIds.length) return [];

    const rows = await this.prisma.$queryRaw<ChatDay[]>`
      SELECT
        m."roomId"::text AS "roomId",
        FLOOR(EXTRACT(EPOCH FROM (NOW() - m."createdAt")) / 86400)::int AS "ageDays",
        COUNT(*) FILTER (WHERE m."senderId" = ${userId})::int AS "mine",
        COUNT(*) FILTER (WHERE m."senderId" <> ${userId})::int AS "theirs"
      FROM "Message" m
      WHERE m."roomId" IN (${Prisma.join(roomIds.map((id) => Prisma.sql`${id}::uuid`))})
        AND m."type" <> 'SYSTEM'::"MessageType"
        AND m."createdAt" > NOW() - ${FREQUENT.windowDays}::int * INTERVAL '1 day'
      GROUP BY 1, 2
    `;
    return rankFrequentChats(rows);
  }

  async getUnreadSummary(userId: string): Promise<UnreadSummaryResult> {
    // Один запит одразу по всіх доступних кімнатах:
    // unread + останнє повідомлення по кожній кімнаті.
    try {
      return await this.fetchUnreadSummaryRows(userId);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `getUnreadSummary failed for userId=${userId}: ${message}`,
        err,
      );
      throw err;
    }
  }

  private async fetchUnreadSummaryRows(
    userId: string,
  ): Promise<UnreadSummaryResult> {
    const memberRows = await this.prisma.roomMember.findMany({
      where: { userId },
      select: { roomId: true },
    });

    const roomIds = Array.from(
      new Set<string>([
        this.GLOBAL_ROOM,
        ...memberRows.map((row) => row.roomId),
      ]),
    );

    const roomsMeta = await this.prisma.room.findMany({
      where: { id: { in: roomIds } },
      select: { id: true, title: true },
    });

    const roomIdsForAccess = roomIds.filter((rid) => {
      if (rid === this.GLOBAL_ROOM) {
        return true;
      }
      const room = roomsMeta.find((r) => r.id === rid);
      if (!room) {
        return false;
      }
      return userMayAccessRoomByTitle(userId, room.title);
    });

    // Останнє повідомлення кімнати — LATERAL ... LIMIT 1 по індексу (roomId, createdAt):
    // DISTINCT ON сканував усі повідомлення доступних кімнат (у загальній їх сотні тисяч).
    // Лічильник непрочитаного обмежений UNREAD_COUNT_CAP на кімнату: інтерфейс і так показує «99+»,
    // а повний COUNT по загальній кімнаті для того, хто її не відкривав, сканує всю історію.
    const rows = await this.prisma.$queryRaw<UnreadRoomSummaryRow[]>`
      SELECT
        ar.id AS "roomId",
        (
          SELECT COUNT(*)::int
          FROM (
            SELECT 1
            FROM "Message" m
            WHERE m."roomId" = ar.id
              AND m."senderId" <> ${userId}
              AND m."type" <> 'SYSTEM'::"MessageType"
              AND m."createdAt" > COALESCE(rrs."lastReadAt", to_timestamp(0))
            LIMIT ${UNREAD_COUNT_CAP}
          ) capped
        ) AS "unreadCount",
        lm."messageId" AS "messageId",
        lm."messageContent" AS "messageContent",
        lm."messageType" AS "messageType",
        lm."messageCreatedAt" AS "messageCreatedAt",
        lm."messageSenderId" AS "messageSenderId",
        lm."messageSenderUsername" AS "messageSenderUsername",
        lm."messageReadByCount" AS "messageReadByCount"
      FROM "Room" ar
      LEFT JOIN "RoomReadState" rrs
        ON rrs."roomId" = ar.id
       AND rrs."userId" = ${userId}
      LEFT JOIN LATERAL (
        SELECT
          m.id AS "messageId",
          m.content AS "messageContent",
          m.type AS "messageType",
          m."createdAt" AS "messageCreatedAt",
          m."senderId" AS "messageSenderId",
          u.username AS "messageSenderUsername",
          (
            SELECT COUNT(*)::int
            FROM "RoomReadState" rr
            WHERE rr."roomId" = m."roomId"
              AND rr."userId" <> m."senderId"
              AND rr."lastReadAt" >= m."createdAt"
          ) AS "messageReadByCount"
        FROM "Message" m
        INNER JOIN "User" u ON u.id = m."senderId"
        WHERE m."roomId" = ar.id
        ORDER BY m."createdAt" DESC
        LIMIT 1
      ) lm ON TRUE
      WHERE ar.id IN (${Prisma.join(roomIdsForAccess)})
      ORDER BY lm."messageCreatedAt" DESC NULLS LAST, ar.id ASC
    `;

    const rooms = rows
      .map((row) => ({
        roomId: String(row.roomId),
        unread: Number(row.unreadCount) || 0,
        capped: (Number(row.unreadCount) || 0) >= UNREAD_COUNT_CAP,
        lastMessage: this.toLastMessageSummary(row),
      }))
      .sort((left, right) => {
        const leftTs = left.lastMessage
          ? new Date(left.lastMessage.createdAt).getTime()
          : 0;
        const rightTs = right.lastMessage
          ? new Date(right.lastMessage.createdAt).getTime()
          : 0;

        if (leftTs !== rightTs) {
          return rightTs - leftTs;
        }

        return right.unread - left.unread;
      });

    const totalUnread = rooms.reduce((sum, room) => sum + room.unread, 0);

    return {
      totalUnread,
      totalCapped: rooms.some((room) => room.capped),
      rooms,
    };
  }

  private toLastMessageSummary(
    row: UnreadRoomSummaryRow,
  ): RoomLastMessageSummary | null {
    if (
      !row.messageId ||
      !row.messageCreatedAt ||
      !row.messageSenderId ||
      !row.messageSenderUsername
    ) {
      return null;
    }

    const normalizedContent = this.resolveUnreadPreview(row);
    const normalizedCreatedAt = this.normalizeSummaryCreatedAt(
      row.messageCreatedAt,
    );
    if (!normalizedContent) {
      return null;
    }

    if (!normalizedCreatedAt) {
      return null;
    }

    return {
      id: row.messageId,
      content: normalizedContent,
      createdAt: normalizedCreatedAt,
      senderId: row.messageSenderId,
      senderUsername: row.messageSenderUsername,
      type: String(row.messageType ?? 'TEXT'),
      readByCount: Math.max(0, Number(row.messageReadByCount) || 0),
    };
  }

  private normalizeSummaryCreatedAt(
    value: Date | string | null | undefined,
  ): string | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        return null;
      }

      return value.toISOString();
    }

    if (typeof value === 'string') {
      const parsedDate = new Date(value);
      if (Number.isNaN(parsedDate.getTime())) {
        return null;
      }

      return parsedDate.toISOString();
    }

    return null;
  }

  private resolveUnreadPreview(row: UnreadRoomSummaryRow): string | null {
    return (
      mediaPreviewLabel(row.messageType, row.messageContent) ??
      this.normalizeMessagePreview(row.messageContent)
    );
  }

  private normalizeMessagePreview(content: string | null | undefined) {
    const rawContent = String(content || '');
    const trimmed = rawContent.trim();

    if (
      trimmed.startsWith(VOICE_META_PREFIX) &&
      trimmed.endsWith(VOICE_META_SUFFIX)
    ) {
      // метку отдаём как есть: клиент подписывает голосовое на языке интерфейса
      return trimmed;
    }

    return stripLegacyReplyPrefix(rawContent).replace(/\s+/g, ' ').trim();
  }
}
