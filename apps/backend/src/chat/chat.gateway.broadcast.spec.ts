import { createServer } from 'http';
import type { AddressInfo } from 'net';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { ChatGateway } from './chat.gateway';

jest.mock('src/messages/messages.service', () => ({ MessagesService: class MessagesService {} }), { virtual: true });
jest.mock('src/prisma/prisma.service', () => ({ PrismaService: class PrismaService {} }), { virtual: true });
jest.mock('src/push/push.service', () => ({ PushService: class PushService {} }), { virtual: true });

const ROOM = 'dm-room-1';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Реальные сокеты: получатель на списке чатов не входит в комнату переписки, а сообщение до него обязано дойти. */
describe('ChatGateway.broadcastNewChatMessage: доставка на список чатов', () => {
  let http: ReturnType<typeof createServer>;
  let server: Server;
  let gateway: ChatGateway;
  const clients: Socket[] = [];
  const inbox: Record<string, string[]> = { a: [], b: [], c: [] };

  const sock = (uid: string, rooms: string[]) =>
    new Promise<Socket>((resolve) => {
      server.once('connection', (s) => {
        void s.join([`user:${uid}`, ...rooms]);
      });
      const c = connect(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, { transports: ['websocket'], forceNew: true });
      clients.push(c);
      c.on('newMessage', (m: { id: string }) => inbox[uid].push(m.id));
      c.on('connect', () => setTimeout(() => resolve(c), 100));
    });

  beforeAll(async () => {
    http = createServer();
    server = new Server(http);
    await new Promise<void>((r) => http.listen(0, r));
    const prisma = { roomMember: { findMany: jest.fn().mockResolvedValue([{ userId: 'a' }, { userId: 'b' }]) } };
    gateway = new ChatGateway(
      {} as never,
      prisma as never,
      { markRoomAsRead: jest.fn().mockResolvedValue(undefined) } as never,
      { sendChatMessagePush: jest.fn().mockResolvedValue(undefined) } as never,
      {} as never,
      { friendIds: jest.fn(), peekFriendIds: jest.fn(), onChange: jest.fn() } as never,
      {} as never,
    );
    (gateway as unknown as { server: Server }).server = server;
  });
  afterAll(async () => {
    clients.forEach((c) => c.close());
    await new Promise((r) => server.close(r));
  });

  it('участник на списке чатов получает сообщение один раз, открывший переписку тоже один раз, посторонний не получает', async () => {
    await sock('a', []); // получатель: список чатов, комнату не открывал
    await sock('b', [ROOM]); // отправитель: в комнате и на личном канале (оба адреса)
    await sock('c', []); // не участник
    await gateway.broadcastNewChatMessage(ROOM, {
      id: 'm1',
      content: 'привет',
      type: 'TEXT',
      senderId: 'b',
      createdAt: new Date(),
      sender: { username: 'b', nickname: null },
    } as never);
    for (let t = 0; t < 3000 && !(inbox.a.length && inbox.b.length); t += 20) await wait(20);
    await wait(100); // запас на возможный дубль или лишнюю доставку
    expect(inbox.a).toEqual(['m1']);
    expect(inbox.b).toEqual(['m1']);
    expect(inbox.c).toEqual([]);
  });
});
