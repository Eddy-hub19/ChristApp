import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { JwtService } from '@nestjs/jwt';
import type { AddressInfo } from 'net';
import { io, type Socket } from 'socket.io-client';
import { KingdomGateway } from './kingdom.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaKingdomStore } from './kingdom.store';
import { MemStore } from './kingdom.memstore';
import { SITES, TOOLS } from './kingdom.config';

/** Реальные socket.io-подключения двух игроков к настоящему шлюзу: обработчик `u`, гонки, отсутствие дублирования. */
describe('KingdomGateway: два реальных сокета', () => {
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
        { provide: PrismaKingdomStore, useValue: new MemStore() },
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

  it('склад: гонка двух игроков не дублирует ресурсы; инструмент оплачивается один раз; мусор не роняет шлюз', async () => {
    const a = await connect('ua');
    const b = await connect('ub');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'coop', name: 'T' });
    const w1 = await wa;
    const wb = once(b, 'w');
    b.emit('kj', { skin: 0, code: w1.code });
    await wb;

    const r = room() as any;
    r.setChapter(7);
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.sites[6] = { have: {}, built: true, level: 1, stock: 0 };
    for (const p of r.players) {
      p.x = SITES[1].x;
      p.y = SITES[1].y + 60;
      p.carry = [];
    }
    // 1) гонка за общий запас: оба «заполняют рюкзак» одновременно
    r.store = { w: 15 };
    const errA: string[] = [];
    const errB: string[] = [];
    a.on('ue', (m) => errA.push(m.c));
    b.on('ue', (m) => errB.push(m.c));
    a.emit('u', [1, 'f', 'w']);
    b.emit('u', [1, 'f', 'w']);
    await wait(300);
    const carried = r.players.reduce((n: number, p: any) => n + p.carry.length, 0);
    expect(carried + (r.store.w ?? 0)).toBe(15);
    expect(r.players.every((p: any) => p.carry.length <= r.capacity())).toBe(true);

    // 2) сложить обратно двоим одновременно: ничего не теряется
    a.emit('u', [1, 'D']);
    b.emit('u', [1, 'D']);
    await wait(300);
    expect(r.store.w).toBe(15);
    expect(r.players.every((p: any) => p.carry.length === 0)).toBe(true);

    // 3) инструмент: склада хватает ровно на один уровень меча, жмут оба
    for (const p of r.players) {
      p.x = SITES[6].x;
      p.y = SITES[6].y + 60;
    }
    const c1 = TOOLS.cost[0][0] as Record<string, number>;
    r.store = { ...c1 };
    a.emit('u', [6, 'k', 0]);
    b.emit('u', [6, 'k', 0]);
    await wait(300);
    expect(r.tools[0]).toBe(1);
    expect(Object.values(r.store).every((n) => !n)).toBe(true);
    expect([...errA, ...errB].filter((c) => c === 'poor')).toHaveLength(1);

    // 4) мусорные пакеты не ломают шлюз и не меняют состояние
    const snap = JSON.stringify([r.store, r.tools]);
    for (const bad of [null, 5, 'x', [], [1], [1, 'D', 1, 2, 3], [999, 'D'], [1, {}], [1, 't', 'w', -5], [1, 't', 'w', 1e9], [-1, 'g'], [6, 'k', 9]]) a.emit('u', bad);
    await wait(300);
    expect(JSON.stringify([r.store, r.tools])).toBe(snap);
    expect(a.connected && b.connected).toBe(true);
  });

  it('рынок и плоды по сокету: гонка за один лот не дублирует, `y` лечит, мусор отклоняется', async () => {
    const a = await connect('ma');
    const b = await connect('mb');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'coop', name: 'M' });
    const w1 = await wa;
    const wb = once(b, 'w');
    b.emit('kj', { skin: 0, code: w1.code });
    await wb;
    const rooms = [...((gw.manager as any).rooms.values() as Iterable<any>)];
    const r = rooms[rooms.length - 1].room as any;
    r.setChapter(9);
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    r.sites[12] = { have: {}, built: true, level: 1, stock: 0 };
    for (const p of r.players) {
      p.x = SITES[12].x;
      p.y = SITES[12].y + 60;
      p.carry = [];
    }
    r.store = { w: 5 };
    const errs: string[] = [];
    a.on('ue', (m) => errs.push(m.c));
    b.on('ue', (m) => errs.push(m.c));
    a.emit('u', [12, 'x', 'ws', 1]);
    b.emit('u', [12, 'x', 'ws', 1]);
    await wait(300);
    expect(r.store).toEqual({ s: 2 });
    expect(errs).toEqual(['poor']);
    for (const bad of [[12, 'x'], [12, 'x', 'ws', 'many'], [12, 'x', 5, 5], [12, 'x', 'ws', 11], [12, 'x', 'ws', -1]]) a.emit('u', bad);
    await wait(200);
    expect(r.store).toEqual({ s: 2 });
    // плоды: съесть лечит, повторно без плода - отказ
    r.players[0].carry = ['a'];
    r.players[0].hp = 3;
    a.emit('y', 'a');
    a.emit('y', 'a');
    a.emit('y', { x: 1 });
    await wait(250);
    expect(r.players[0].hp).toBeGreaterThanOrEqual(5);
    expect(r.players[0].hp).toBeLessThanOrEqual(6);
    expect(r.players[0].carry).toEqual([]);
    expect(a.connected && b.connected).toBe(true);
  });
});

