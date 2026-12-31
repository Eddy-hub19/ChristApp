import { createServer } from 'http';
import type { AddressInfo } from 'net';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { ChatGateway } from './chat.gateway';

jest.mock('src/messages/messages.service', () => ({ MessagesService: class MessagesService {} }), { virtual: true });
jest.mock('src/prisma/prisma.service', () => ({ PrismaService: class PrismaService {} }), { virtual: true });
jest.mock('src/push/push.service', () => ({ PushService: class PushService {} }), { virtual: true });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Реальные сокеты: клиент с дельтами получает только изменения, старый клиент — прежний полный список. */
describe('ChatGateway: дельты globalOnlineIds', () => {
  let http: ReturnType<typeof createServer>;
  let server: Server;
  let gateway: ChatGateway;
  const clients: Socket[] = [];
  const inbox = { delta: [] as unknown[], deltaFull: [] as unknown[], legacy: [] as unknown[], legacyDelta: [] as unknown[] };

  const sock = (kind: 'delta' | 'legacy') =>
    new Promise<Socket>((resolve) => {
      server.once('connection', (s) => {
        void s.join([(gateway as unknown as { GLOBAL_ROOM: string }).GLOBAL_ROOM]);
        if (kind === 'delta') void s.join('online:delta');
      });
      const c = connect(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, { transports: ['websocket'], forceNew: true });
      clients.push(c);
      if (kind === 'delta') {
        c.on('globalOnlineDelta', (d) => inbox.delta.push(d));
        c.on('globalOnlineIds', (d) => inbox.deltaFull.push(d));
      } else {
        c.on('globalOnlineIds', (d) => inbox.legacy.push(d));
        c.on('globalOnlineDelta', (d) => inbox.legacyDelta.push(d));
      }
      c.on('connect', () => setTimeout(() => resolve(c), 100));
    });

  beforeAll(async () => {
    http = createServer();
    server = new Server(http);
    await new Promise<void>((r) => http.listen(0, r));
    gateway = new ChatGateway(
      {} as never,
      { user: { update: jest.fn().mockResolvedValue({}) } } as never,
      {} as never,
      {} as never,
      {} as never,
      { friendIds: jest.fn().mockResolvedValue(new Set()), peekFriendIds: jest.fn().mockReturnValue(new Set()), onChange: jest.fn() } as never,
      {} as never,
    );
    (gateway as unknown as { server: Server }).server = server;
  });
  afterAll(async () => {
    (gateway as unknown as { onModuleDestroy: () => void }).onModuleDestroy?.();
    clients.forEach((c) => c.close());
    await new Promise((r) => server.close(r));
  });

  it('две смены статуса в одном окне: дельта одним пакетом (seq 1), старому клиенту — полный список', async () => {
    await sock('delta');
    await sock('legacy');
    const publish = (userId: string, isOnline: boolean) =>
      (gateway as unknown as { publishPresenceChange: (c: unknown) => void }).publishPresenceChange({ userId, isOnline, lastSeenAt: null });
    // в снимке для старых клиентов - реальный реестр присутствия, в дельте - зафиксированные изменения
    publish('u1', true);
    publish('u2', true);
    for (let t = 0; t < 4000 && !(inbox.delta.length && inbox.legacy.length); t += 50) await wait(50);
    await wait(150);
    expect(inbox.delta).toEqual([{ seq: 1, added: ['u1', 'u2'], removed: [] }]);
    expect(inbox.deltaFull).toEqual([]); // полный список клиенту с дельтами не шлём
    expect(inbox.legacyDelta).toEqual([]);
    expect(inbox.legacy).toHaveLength(1);
    expect(inbox.legacy[0]).toHaveProperty('ids');
  });

  it('следующее окно: только изменения, seq 2', async () => {
    inbox.delta.length = 0;
    (gateway as unknown as { publishPresenceChange: (c: unknown) => void }).publishPresenceChange({ userId: 'u1', isOnline: false, lastSeenAt: new Date() });
    for (let t = 0; t < 4000 && !inbox.delta.length; t += 50) await wait(50);
    expect(inbox.delta).toEqual([{ seq: 2, added: [], removed: ['u1'], seen: { u1: expect.any(String) } }]);
  });
});
