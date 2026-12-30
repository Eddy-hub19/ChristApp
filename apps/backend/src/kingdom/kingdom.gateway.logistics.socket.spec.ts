import { DEFAULT_PRICES, KingdomEconomyService } from './economy/economy';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { JwtService } from '@nestjs/jwt';
import type { AddressInfo } from 'net';
import { io, type Socket } from 'socket.io-client';
import { KingdomGateway } from './kingdom.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaKingdomStore, PrismaKingdomTestStore } from './kingdom.store';
import { KingdomTesterService } from './kingdom.tester';
import { KingdomShopService } from './kingdom.shop';
import { MemStore } from './kingdom.memstore';
import { SITES } from './kingdom.config';

/** Реальные socket.io-подключения двух игроков к настоящему шлюзу: обработчик `u`, гонки, отсутствие дублирования. */
describe('KingdomGateway: телега и сундуки по реальным сокетам', () => {
  let app: INestApplication;
  let gw: KingdomGateway;
  let url: string;
  const socks: Socket[] = [];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        KingdomGateway,
        { provide: JwtService, useValue: { verify: (t: string) => ({ sub: t }) } },
        { provide: PrismaService, useValue: { user: { findUnique: async ({ where }: any) => ({ id: where.id, username: where.id, nickname: null }) }, kingdomReward: { findMany: async () => [] } } },
        { provide: FlockRubiesService, useValue: { selectedSkinOf: async () => 0, canUseSkin: async () => true, awardKingdomChapter: async () => ({ rubies: 0, balance: 0, duplicate: true }) } },
        { provide: KingdomEconomyService, useValue: { load: async () => DEFAULT_PRICES } },
        { provide: KingdomShopService, useValue: { perks: async () => ({ speedLvl: 0, body: 0, bodies: [0] }), activeSkin: async (_u: string, skin?: unknown) => (typeof skin === 'number' ? skin : 0), canUseVipSkin: async () => false, isVip: async () => false } },
        { provide: PrismaKingdomStore, useValue: new MemStore() },
        { provide: PrismaKingdomTestStore, useValue: new MemStore() },
        { provide: KingdomTesterService, useValue: {} },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.useWebSocketAdapter(new IoAdapter(app));
    await app.listen(0);
    gw = mod.get(KingdomGateway);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/kingdom`;
  });
  afterAll(async () => {
    socks.forEach((s) => s.close());
    await app.close();
  });

  const connect = (uid: string) =>
    new Promise<Socket>((res, rej) => {
      const s = io(url, { auth: { token: uid }, transports: ['websocket'], forceNew: true });
      socks.push(s);
      s.on('connect', () => res(s));
      s.on('connect_error', rej);
    });
  const once = <T = any>(s: Socket, ev: string) => new Promise<T>((r) => s.once(ev, r));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const room = () => [...((gw.manager as any).rooms.values() as Iterable<any>)][0].room;

  it('улучшение телеги, запрет забора на 1-м уровне, гонка за сундук и чат не мешают друг другу', async () => {
    const a = await connect('la');
    const b = await connect('lb');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'coop', name: 'T' });
    const w1 = await wa;
    const wb = once(b, 'w');
    b.emit('kj', { skin: 0, code: w1.code });
    await wb;
    const errA: string[] = [];
    const errB: string[] = [];
    a.on('ue', (m) => errA.push(m.c));
    b.on('ue', (m) => errB.push(m.c));

    const r = room() as any;
    r.setChapter(7);
    for (const id of [1, 2, 6]) r.sites[id] = { have: {}, built: true, level: 2, stock: 0 };
    r.store = { w: 400, i: 100 };
    const [pa, pb] = r.players;
    Object.assign(pa, { x: SITES[2].x - 80, y: SITES[2].y });
    expect(r.use(pa.uid, 2, 'C')).toBe('ok');
    const cart = r.cart;
    cart.cargo = ['w', 's'];
    Object.assign(cart, { x: SITES[6].x + 120, y: SITES[6].y });
    for (const p of r.players) Object.assign(p, { x: cart.x + 10, y: cart.y, auto: false, carry: [] });

    // забор из телеги на 1-м уровне запрещён сервером
    a.emit('ct', ['take', 'w', 1]);
    await wait(120);
    expect(errA).toEqual(['lvl']);
    expect(pa.carry).toEqual([]);
    // улучшение: один раз и на один уровень за запрос
    a.emit('u', [6, 'U', 2]);
    b.emit('u', [6, 'U', 2]);
    await wait(150);
    expect(cart.level).toBe(2);
    expect([...errA, ...errB].sort()).toEqual(['lvl', 'none']);
    errA.length = errB.length = 0;
    expect(cart.cargo.sort()).toEqual(['s', 'w']);
    expect(r.store).toEqual({ w: 400 - 20 - 30, i: 100 - 5 - 10 });
    a.emit('ct', ['take', 'w', 1]);
    await wait(120);
    expect(pa.carry).toEqual(['w']);

    // сундук: два игрока одновременно поднимают один и тот же
    r.store = { w: 100, i: 20 };
    Object.assign(pa, { x: SITES[2].x - 80, y: SITES[2].y });
    expect(r.use(pa.uid, 2, 'K')).toBe('ok');
    const chest = r.chests[0];
    for (const p of r.players) Object.assign(p, { x: chest.x, y: chest.y, auto: false });
    errA.length = errB.length = 0;
    a.emit('cb', ['pick', chest.id]);
    b.emit('cb', ['pick', chest.id]);
    await wait(150);
    expect([pa.chest, pb.chest].filter(Boolean)).toEqual([chest.id]);
    expect([...errA, ...errB]).toEqual(['held']);
    // чат на соседнем событии `ch` работает как раньше
    const heard = once(b, 'ev');
    a.emit('ch', 'привет');
    await Promise.race([heard, wait(300)]);
    expect([...errA, ...errB]).toEqual(['held']);
  }, 15000);
});
