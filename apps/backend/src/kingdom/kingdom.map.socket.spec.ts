import { DEFAULT_PRICES, KingdomEconomyService } from './economy/economy';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { JwtService } from '@nestjs/jwt';
import type { AddressInfo } from 'net';
import { mkdirSync, writeFileSync } from 'fs';
import { io, type Socket } from 'socket.io-client';
import { KingdomGateway } from './kingdom.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaKingdomStore, PrismaKingdomTestStore } from './kingdom.store';
import { KingdomTesterService } from './kingdom.tester';
import { KingdomShopService } from './kingdom.shop';
import { MemStore } from './kingdom.memstore';

/**
 * Карта глав на настоящем шлюзе: два реальных socket.io-подключения играют, сервер сохраняет комнату, а /kingdom/list отдаёт
 * сводку `map` (сид, здания с уровнями, жители, награды), по которой фронтенд рисует карту. Если задан KINGDOM_MAP_FIXTURES,
 * настоящее приветствие `w` и список сохраняются туда (для проверки фронтенда на живых данных).
 */
describe('KingdomGateway: сводка карты глав по настоящему сохранению', () => {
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
  const room = () => [...((gw.manager as any).rooms.values() as Iterable<any>)][0].room;

  it('список королевств несёт сводку для карты: здания, уровни, награды; новое королевство - пустую', async () => {
    const a = await connect('ua');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'solo', name: 'Карта' });
    const w1 = await wa;
    const fresh = (await gw.manager.list('ua')).rooms[0];
    expect(fresh.map).toMatchObject({ sites: [], res: [], rewarded: [] });
    expect(fresh.map!.seed).toBe(w1.seed);

    const r = room() as any;
    r.setChapter(12);
    r.sites[0] = { have: {}, built: true, level: 2, stock: 0 };
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.dirty = true;
    await (gw.manager as any).saveLive((gw.manager as any).rooms.values().next().value);
    const rooms = (await gw.manager.list('ua')).rooms;
    expect(rooms[0].chapter).toBe(12);
    expect(rooms[0].map!.seed).toBe(w1.seed);
    expect(rooms[0].map!.sites).toEqual(expect.arrayContaining([[0, 2], [1, 1]]));

    const dir = process.env.KINGDOM_MAP_FIXTURES;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/welcome.json`, JSON.stringify(w1));
      writeFileSync(`${dir}/list.json`, JSON.stringify({ limit: 10, rooms }));
    }
  });
});
