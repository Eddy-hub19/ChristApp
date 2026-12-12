import { ConfigService } from '@nestjs/config';
import * as webPush from 'web-push';
import { presence } from 'src/chat/presence.registry';
import { DM_PUSH_DELAY_MS, FLOCK_INVITE_PUSH_COOLDOWN_MS, newMessagesLabel } from './push-policy';
import { PushService } from './push.service';
import { CHAT_VIEW_KEY, roomViews } from './room-view.registry';

jest.mock('src/prisma/prisma.service', () => ({ PrismaService: class PrismaService {} }), { virtual: true });
jest.mock('web-push', () => {
  class WebPushError extends Error {
    constructor(
      message: string,
      readonly statusCode: number,
    ) {
      super(message);
      this.name = 'WebPushError';
    }
  }
  return { WebPushError, setVapidDetails: jest.fn(), sendNotification: jest.fn() };
});

const GLOBAL = '00000000-0000-0000-0000-000000000001';
const DM_ROOM = 'room-dm';
const DM_TITLE = 'dm:alice:bob';

/** Пуши сведены к двум случаям: непрочитанное личное сообщение и приглашение в «Отару» в личном чате. */
describe('PushService: политика пушей', () => {
  const rooms: Record<string, string> = { [GLOBAL]: 'global', [DM_ROOM]: DM_TITLE, 'room-group': 'Молодёжь' };
  let readAt: Date | null = null;
  const prisma = {
    room: { findUnique: jest.fn(({ where }: { where: { id: string } }) => Promise.resolve(where.id in rooms ? { title: rooms[where.id] } : null)) },
    roomMember: { findMany: jest.fn(() => Promise.resolve([{ userId: 'bob' }])) },
    roomReadState: { findUnique: jest.fn(() => Promise.resolve(readAt ? { lastReadAt: readAt } : null)) },
    watchRoomMember: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    user: { findMany: jest.fn().mockResolvedValue([]) },
    pushSubscription: {
      findMany: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      delete: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const config = { get: (k: string) => ({ WEB_PUSH_PUBLIC_KEY: 'pub', WEB_PUSH_PRIVATE_KEY: 'priv', WEB_PUSH_SUBJECT: 'mailto:t@example.com' })[k] } as unknown as ConfigService;
  let service: PushService;
  let seq = 0;

  const sent = () => (webPush.sendNotification as jest.Mock).mock.calls.map((c) => ({ endpoint: c[0].endpoint as string, payload: JSON.parse(c[1] as string) }));
  const msg = (roomId: string, content: string, extra: Record<string, unknown> = {}) =>
    service.sendChatMessagePush({ messageId: `m${++seq}`, roomId, senderId: 'alice', senderUsername: 'Alice', content, createdAt: new Date(), ...extra } as never);
  const settle = (ms = DM_PUSH_DELAY_MS) => jest.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    readAt = null;
    seq = 0;
    (webPush.sendNotification as jest.Mock).mockResolvedValue(undefined);
    prisma.pushSubscription.findMany.mockResolvedValue([{ id: 's-bob', userId: 'bob', endpoint: 'https://e/bob', p256dh: 'p', auth: 'a' }]);
    service = new PushService(prisma as never, config, { getUnreadTotalsForUsers: jest.fn().mockResolvedValue(new Map([['bob', 3]])) } as never);
    roomViews.clearSocket('sock');
    presence.reset();
  });
  afterEach(() => jest.useRealTimers());

  describe('отключено', () => {
    it('20 сообщений общего чата × 100 устройств: ни одного пуша и ни одного запроса за подписками', async () => {
      prisma.pushSubscription.findMany.mockResolvedValue(Array.from({ length: 100 }, (_, i) => ({ id: `s${i}`, userId: `u${i}`, endpoint: `https://e/${i}`, p256dh: 'p', auth: 'a' })));
      for (let i = 0; i < 20; i++) await msg(GLOBAL, `привет ${i}`);
      await settle(DM_PUSH_DELAY_MS * 2);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
      expect(prisma.pushSubscription.findMany).not.toHaveBeenCalled();
      expect(prisma.room.findUnique).not.toHaveBeenCalled();
    });

    it('групповая комната: ничего не уходит (и приглашение в «Отару» тоже)', async () => {
      await msg('room-group', 'всем привет');
      await msg('room-group', '[[flock-invite:3]]');
      await settle(DM_PUSH_DELAY_MS * 2);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });

    it('приглашение в «Отару» в общем чате не уходит никому', async () => {
      await msg(GLOBAL, '[[flock-invite:3]]');
      await settle(DM_PUSH_DELAY_MS * 2);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });

    it('рассылка админа выключена без явного флага', async () => {
      await expect(service.broadcast({ title: 't', body: 'b', targetUrl: '/' })).rejects.toThrow('push_broadcast_disabled');
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });

    it('тихий read-sync: только при изменении счётчика, не на Apple-подписки, с версией', async () => {
      prisma.pushSubscription.findMany.mockResolvedValue([
        { id: 's-bob', userId: 'bob', endpoint: 'https://fcm.googleapis.com/bob', p256dh: 'p', auth: 'a' },
        { id: 's-ios', userId: 'bob', endpoint: 'https://web.push.apple.com/ios', p256dh: 'p', auth: 'a' },
      ]);
      await service.sendReadSyncPush({ userId: 'bob', roomId: 'room-group' });
      await service.sendReadSyncPush({ userId: 'bob', roomId: 'watch-123' });
      expect(webPush.sendNotification).not.toHaveBeenCalled();
      await service.sendReadSyncPush({ userId: 'bob', roomId: DM_ROOM });
      expect(sent()).toHaveLength(1);
      expect(sent()[0].endpoint).toBe('https://fcm.googleapis.com/bob');
      expect(sent()[0].payload).toMatchObject({ kind: 'read-sync', unreadCount: 3, badgeCount: 3, badgeUserId: 'bob' });
      expect(typeof sent()[0].payload.badgeVersion).toBe('number');
      // счётчик не менялся - второй тихий пуш не нужен
      await service.sendReadSyncPush({ userId: 'bob', roomId: DM_ROOM });
      expect(sent()).toHaveLength(1);
    });

    it('версии бейджа строго растут даже в одну миллисекунду', async () => {
      const snaps = await Promise.all(Array.from({ length: 20 }, () => service.getBadgeSnapshot('bob')));
      const v = snaps.map((x) => x!.version);
      expect(new Set(v).size).toBe(20);
      expect([...v].sort((a, b) => a - b)).toEqual(v);
    });
  });

  describe('(A) личное сообщение', () => {
    it('непрочитанное: один пуш после задержки, не раньше; отправителю ничего; открывает этот чат', async () => {
      await msg(DM_ROOM, 'привет, как дела?');
      await settle(DM_PUSH_DELAY_MS - 1000);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
      await settle(1500);
      const out = sent();
      expect(out).toHaveLength(1);
      expect(out[0].endpoint).toBe('https://e/bob');
      expect(out[0].payload).toMatchObject({ title: 'Alice', body: 'привет, как дела?', targetUrl: '/chat/alice', roomId: DM_ROOM, badgeCount: 3, unreadCount: 3 });
      expect(typeof out[0].payload.badgeVersion).toBe('number');
      expect(prisma.roomMember.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { roomId: DM_ROOM, userId: { not: 'alice' } } }));
    });

    it('прочитано в течение окна: пуш отменяется', async () => {
      await msg(DM_ROOM, 'ты тут?');
      readAt = new Date(Date.now() + 5000);
      await settle(DM_PUSH_DELAY_MS + 100);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });

    it('получатель смотрит именно этот чат: пуша нет', async () => {
      roomViews.setViewing('sock', 'bob', CHAT_VIEW_KEY(DM_ROOM), true);
      await msg(DM_ROOM, 'ты тут?');
      await settle(DM_PUSH_DELAY_MS + 100);
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });

    it('3 сообщения подряд = один объединённый пуш с общим tag чата', async () => {
      await msg(DM_ROOM, 'раз');
      await settle(5000);
      await msg(DM_ROOM, 'два');
      await msg(DM_ROOM, 'три');
      await settle(DM_PUSH_DELAY_MS);
      const out = sent();
      expect(out).toHaveLength(1);
      expect(out[0].payload.body).toBe('3 нові повідомлення');
      expect(out[0].payload.title).toBe('Alice');
      // sw.js строит tag из messageId: одинаковый для чата -> новый пуш заменяет предыдущий
      expect(out[0].payload.messageId).toBe(`dm-${DM_ROOM}`);
    });

    it('20 личных сообщений подряд = 1 пуш', async () => {
      for (let i = 0; i < 20; i++) await msg(DM_ROOM, `сообщение ${i}`);
      await settle(DM_PUSH_DELAY_MS);
      expect(sent()).toHaveLength(1);
      expect(sent()[0].payload.body).toBe('20 нових повідомлень');
    });

    it('частично прочитано: считаются только непрочитанные', async () => {
      const t0 = Date.now();
      await msg(DM_ROOM, 'раз', { createdAt: new Date(t0) });
      await msg(DM_ROOM, 'два', { createdAt: new Date(t0 + 1000) });
      readAt = new Date(t0 + 500);
      await settle(DM_PUSH_DELAY_MS);
      expect(sent()).toHaveLength(1);
      expect(sent()[0].payload.body).toBe('два');
    });

    it('то же событие дважды не даёт дубля', async () => {
      const input = { messageId: 'same', roomId: DM_ROOM, senderId: 'alice', senderUsername: 'Alice', content: 'привет', createdAt: new Date() };
      await service.sendChatMessagePush(input as never);
      await service.sendChatMessagePush(input as never);
      await settle(DM_PUSH_DELAY_MS);
      expect(sent()).toHaveLength(1);
      expect(sent()[0].payload.body).toBe('привет');
    });

    it('недействительная подписка (410) удаляется и не повторяется', async () => {
      (webPush.sendNotification as jest.Mock).mockRejectedValue(new (webPush as unknown as { WebPushError: new (m: string, c: number) => Error }).WebPushError('gone', 410));
      await msg(DM_ROOM, 'привет');
      await settle(DM_PUSH_DELAY_MS);
      expect(webPush.sendNotification).toHaveBeenCalledTimes(1);
      expect(prisma.pushSubscription.delete).toHaveBeenCalledWith({ where: { id: 's-bob' } });
    });
  });

  describe('(B) приглашение в «Отару»', () => {
    it('уходит сразу, только приглашённому, один раз; повтор в пределах лимита молчит', async () => {
      await msg(DM_ROOM, '[[flock-invite:7]]');
      expect(sent()).toHaveLength(1);
      expect(sent()[0].payload).toMatchObject({ title: 'Alice', body: '🐑 Запрошення в Отару', targetUrl: '/chat/alice' });
      await msg(DM_ROOM, '[[flock-invite:7]]');
      await settle(FLOCK_INVITE_PUSH_COOLDOWN_MS - 1000);
      expect(sent()).toHaveLength(1);
      await settle(2000);
      await msg(DM_ROOM, '[[flock-invite:7]]');
      expect(sent()).toHaveLength(2);
    });

    it('приглашённый сейчас в приложении: пуша нет, он видит карточку в чате', async () => {
      presence.connect('sock-bob', 'bob');
      presence.setActive('sock-bob', true);
      await msg(DM_ROOM, '[[flock-invite:7]]');
      expect(webPush.sendNotification).not.toHaveBeenCalled();
    });
  });

  it('текст «N новых сообщений» склоняется', () => {
    expect([1, 2, 5, 11, 21, 24].map(newMessagesLabel)).toEqual([
      '1 нове повідомлення',
      '2 нові повідомлення',
      '5 нових повідомлень',
      '11 нових повідомлень',
      '21 нове повідомлення',
      '24 нові повідомлення',
    ]);
  });
});
