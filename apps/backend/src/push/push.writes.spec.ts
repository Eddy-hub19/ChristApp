import { ConfigService } from '@nestjs/config';
import * as webPush from 'web-push';
import { PushService } from './push.service';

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

/** Сколько раз пуши пишут в PushSubscription: раньше UPDATE на КАЖДУЮ отправку (в админке «Процессы» - 2001 за 5 минут при 1 онлайн). */
describe('PushService: записи в PushSubscription', () => {
  const prisma = {
    pushSubscription: {
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      upsert: jest.fn().mockResolvedValue({ id: 'sub-1' }),
      findUnique: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const config = {
    get: (k: string) => ({ WEB_PUSH_PUBLIC_KEY: 'pub', WEB_PUSH_PRIVATE_KEY: 'priv', WEB_PUSH_SUBJECT: 'mailto:t@example.com' })[k],
  } as unknown as ConfigService;
  let service: PushService;
  const writes = () => prisma.pushSubscription.update.mock.calls.length + prisma.pushSubscription.updateMany.mock.calls.length + prisma.pushSubscription.upsert.mock.calls.length;
  const send = (sub: { id: string; userId: string; endpoint: string; p256dh: string; auth: string }) =>
    (service as unknown as { sendToSubscription: (...a: unknown[]) => Promise<unknown> }).sendToSubscription(
      sub,
      { title: 't', body: 'b', targetUrl: '/chat', roomId: 'r', senderId: 's', createdAt: '', messageId: 'm', badgeCount: 1 },
      'chat',
    );

  beforeEach(() => {
    jest.clearAllMocks();
    (webPush.sendNotification as jest.Mock).mockResolvedValue(undefined);
    service = new PushService(prisma as never, config, {} as never);
  });

  it('рассылка 20 сообщений на 100 устройств: одна запись на устройство, а не по одной на отправку', async () => {
    const subs = Array.from({ length: 100 }, (_, i) => ({ id: `s${i}`, userId: `u${i}`, endpoint: `https://e/${i}`, p256dh: 'p', auth: 'a' }));
    for (let msg = 0; msg < 20; msg++) await Promise.all(subs.map(send));
    expect(webPush.sendNotification).toHaveBeenCalledTimes(2000);
    expect(prisma.pushSubscription.update).not.toHaveBeenCalled();
    expect(prisma.pushSubscription.updateMany).toHaveBeenCalledTimes(100);
  });

  it('метка «последняя отправка» обновляется условно: не перезаписывает свежую', async () => {
    await send({ id: 's1', userId: 'u1', endpoint: 'https://e/1', p256dh: 'p', auth: 'a' });
    const arg = prisma.pushSubscription.updateMany.mock.calls[0][0];
    expect(arg.where.id).toBe('s1');
    expect(arg.where.OR).toEqual([{ lastUsedAt: null }, { lastUsedAt: { lt: expect.any(Date) } }]);
  });

  it('повторная регистрация той же подписки ничего не пишет', async () => {
    prisma.pushSubscription.findUnique.mockResolvedValue({ id: 'sub-1', userId: 'u1', p256dh: 'p', auth: 'a', expirationTime: null, userAgent: 'UA' });
    for (let i = 0; i < 50; i++) {
      const r = await service.upsertSubscription('u1', { endpoint: 'https://e/1', keys: { p256dh: 'p', auth: 'a' } } as never, 'UA');
      expect(r).toEqual({ ok: true, subscriptionId: 'sub-1' });
    }
    expect(writes()).toBe(0);
  });

  it('изменились ключи или пользователь - один upsert; новая подписка создаётся', async () => {
    prisma.pushSubscription.findUnique.mockResolvedValue({ id: 'sub-1', userId: 'u1', p256dh: 'p', auth: 'a', expirationTime: null, userAgent: 'UA' });
    await service.upsertSubscription('u1', { endpoint: 'https://e/1', keys: { p256dh: 'NEW', auth: 'a' } } as never, 'UA');
    await service.upsertSubscription('u2', { endpoint: 'https://e/1', keys: { p256dh: 'p', auth: 'a' } } as never, 'UA');
    prisma.pushSubscription.findUnique.mockResolvedValue(null);
    await service.upsertSubscription('u1', { endpoint: 'https://e/2', keys: { p256dh: 'p', auth: 'a' } } as never, 'UA');
    expect(prisma.pushSubscription.upsert).toHaveBeenCalledTimes(3);
  });

  it('недействительная подписка (410) удаляется сразу и больше не пишется', async () => {
    (webPush.sendNotification as jest.Mock).mockRejectedValue(new (webPush as unknown as { WebPushError: new (m: string, c: number) => Error }).WebPushError('gone', 410));
    const r = (await send({ id: 's9', userId: 'u9', endpoint: 'https://e/9', p256dh: 'p', auth: 'a' })) as { removed?: boolean };
    expect(r.removed).toBe(true);
    expect(prisma.pushSubscription.delete).toHaveBeenCalledTimes(1);
    expect(webPush.sendNotification).toHaveBeenCalledTimes(1);
    expect(prisma.pushSubscription.updateMany).not.toHaveBeenCalled();
  });
});
