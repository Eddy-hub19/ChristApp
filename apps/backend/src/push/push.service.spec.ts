import { ConfigService } from '@nestjs/config';
import * as webPush from 'web-push';
import { PushService } from './push.service';

jest.mock(
  'src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

jest.mock('web-push', () => {
  class WebPushError extends Error {
    statusCode: number;
    constructor(message: string, statusCode: number) {
      super(message);
      this.name = 'WebPushError';
      this.statusCode = statusCode;
    }
  }

  return {
    WebPushError,
    setVapidDetails: jest.fn(),
    sendNotification: jest.fn(),
  };
});

type PrismaMock = {
  room: {
    findUnique: jest.Mock;
  };
  user: {
    findMany: jest.Mock;
  };
  roomMember: {
    findMany: jest.Mock;
  };
  pushSubscription: {
    count: jest.Mock;
    upsert: jest.Mock;
    deleteMany: jest.Mock;
    findMany: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
    findUnique: jest.Mock;
    delete: jest.Mock;
  };
  watchRoomMember: {
    findMany: jest.Mock;
  };
  $queryRaw: jest.Mock;
};


function createPrismaMock(): PrismaMock {
  return {
    room: {
      findUnique: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    roomMember: {
      findMany: jest.fn(),
    },
    pushSubscription: {
      count: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn().mockResolvedValue(null),
      delete: jest.fn(),
    },
    watchRoomMember: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
}

function createConfigMock(): Pick<ConfigService, 'get'> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'WEB_PUSH_PUBLIC_KEY') return 'public-key';
      if (key === 'WEB_PUSH_PRIVATE_KEY') return 'private-key';
      if (key === 'WEB_PUSH_SUBJECT') return 'mailto:test@example.com';
      return undefined;
    }),
  };
}

describe('PushService', () => {
  let prisma: PrismaMock;
  let config: Pick<ConfigService, 'get'>;
  let messagesService: { getUnreadTotalsForUsers: jest.Mock };
  let service: PushService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = createPrismaMock();
    config = createConfigMock();
    messagesService = {
      // Бейдж рахується пакетно: userId → кількість непрочитаних.
      getUnreadTotalsForUsers: jest
        .fn()
        .mockImplementation((userIds: string[]) =>
          Promise.resolve(new Map(userIds.map((id) => [id, 2]))),
        ),
    };
    service = new PushService(
      prisma as never,
      config as ConfigService,
      messagesService as never,
    );

    (webPush.sendNotification as jest.Mock).mockResolvedValue(undefined);
    prisma.pushSubscription.update.mockResolvedValue({});
    prisma.pushSubscription.deleteMany.mockResolvedValue({ count: 0 });
    prisma.pushSubscription.delete.mockResolvedValue({});
  });

  describe('status and test push', () => {
    it('reports whether THIS device is registered and lists devices', async () => {
      prisma.pushSubscription.findMany.mockResolvedValue([
        { id: 'a', endpoint: 'https://e/a', userAgent: 'iPhone', lastUsedAt: null },
        { id: 'b', endpoint: 'https://e/b', userAgent: 'Mac', lastUsedAt: new Date('2026-01-01') },
      ]);
      const status = await service.getStatus('u2', 'https://e/b');
      expect(status).toMatchObject({ hasSubscription: true, subscriptionsCount: 2, thisDeviceRegistered: true });
      expect(status.devices.map((d) => d.current)).toEqual([false, true]);
      expect((await service.getStatus('u2', 'https://e/zzz')).thisDeviceRegistered).toBe(false);
    });

    it('sends a test push and reports the per-device result', async () => {
      prisma.pushSubscription.findMany.mockResolvedValue([
        { id: 'a', userId: 'u2', endpoint: 'https://e/a', p256dh: 'k', auth: 'a' },
      ]);
      const res = await service.sendTestPush('u2', 'https://e/a');
      expect(res).toMatchObject({ ok: true, code: 'SENT', results: [{ ok: true, status: null, removed: false }] });
      prisma.pushSubscription.findMany.mockResolvedValue([]);
      expect(await service.sendTestPush('u2')).toMatchObject({ ok: false, code: 'NO_SUBSCRIPTION' });
    });
  });
});
