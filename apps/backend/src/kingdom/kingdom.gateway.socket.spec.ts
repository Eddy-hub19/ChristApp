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
import { INTERIORS, SITES, TOOLS, TOWNHALL_SITE } from './kingdom.config';
import type { KingdomRoom, Snapshot } from './kingdom.room';
import type { KingdomWeather } from './kingdom.weather';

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
  /** Ждёт условие (не фиксированное время): серверное состояние видно сразу, а событие до клиента идёт по сети и может отстать на кадр-два. */
  const until = async (cond: () => boolean, ms = 3000) => {
    for (let t = 0; !cond() && t < ms; t += 20) await wait(20);
  };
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
    r.clockBase = 12 * 30_000; // полдень: рынок открыт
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
    expect(r.players[0].carry).not.toContain('a');
    expect(a.connected && b.connected).toBe(true);
  });

  it('этап 3: гонка за найм стражника, похищение видят оба игрока, освобождение носильщика, welcome со состоянием', async () => {
    const a = await connect('ga');
    const b = await connect('gb');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'coop', name: 'G' });
    const w1 = await wa;
    const wb = once(b, 'w');
    b.emit('kj', { skin: 0, code: w1.code });
    await wb;
    const rooms = [...((gw.manager as any).rooms.values() as Iterable<any>)];
    const r = rooms[rooms.length - 1].room as any;
    r.setChapter(11);
    for (const id of [0, 3, 10, 11, 1, 13]) {
      r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
      r.structInit(id);
    }
    r.syncHomes();
    r.nextWolfAt = 1e12;
    r.kidnapAt = 1e12;
    // оба рядом с казармой; в складе хватает ровно на одного стражника
    for (const p of r.players) {
      p.x = SITES[13].x;
      p.y = SITES[13].y + 60;
    }
    r.store = { w: 12, s: 8, i: 4 };
    const errs: string[] = [];
    a.on('ue', (m) => errs.push(m.c));
    b.on('ue', (m) => errs.push(m.c));
    a.emit('u', [13, 'h']);
    b.emit('u', [13, 'h']);
    await wait(300);
    expect(r.guards).toHaveLength(1);
    expect(errs).toEqual(['poor']);
    // похищение: оба клиента получают событие A в своём снимке
    const evA: any[] = [];
    const evB: any[] = [];
    a.on('s', (m) => m.e?.forEach((e: any[]) => evA.push(e)));
    b.on('s', (m) => m.e?.forEach((e: any[]) => evB.push(e)));
    for (const p of r.players) {
      p.x = 1450;
      p.y = 900;
      p.armed = true;
    }
    const res = r.residents.find((x: any) => !x.kid && x.st === 0);
    r.refreshShown(r.time);
    const i = r.shown.indexOf(res);
    const wolf = r.addWolf(r.shownX[i] + 10, r.shownY[i], r.time, false, 'kidnapper', { keep: true, force: true });
    for (let i = 0; i < 80 && res.st !== 2; i++) await wait(100); // 3 секунды предупреждения «!» перед захватом
    expect(res.st).toBe(2);
    await until(() => evA.some((e) => e[0] === 'A' && e[1] === res.id) && evB.some((e) => e[0] === 'A' && e[1] === res.id));
    expect(evA.some((e) => e[0] === 'A' && e[1] === res.id)).toBe(true);
    expect(evB.some((e) => e[0] === 'A' && e[1] === res.id)).toBe(true);
    // игрок убивает носильщика: житель свободен, тот же id
    const total = r.residents.length;
    r.guards.length = 0;
    r.wolves.find((w: any) => w === wolf).hp = 1;
    r.players[0].x = wolf.x + 20;
    r.players[0].y = wolf.y;
    for (let i = 0; i < 40 && res.st !== 0; i++) {
      r.players[0].x = (r.wolves.find((w: any) => w === wolf)?.x ?? wolf.x) + 20;
      r.players[0].y = wolf.y;
      await wait(100);
    }
    expect(r.residents.length).toBe(total);
    expect(res.st).toBe(0);
    await until(() => evB.some((e) => e[0] === 'F' && e[1] === res.id));
    expect(evB.some((e) => e[0] === 'F' && e[1] === res.id)).toBe(true);
    // новый вход: welcome содержит жителей с состоянием и стражников
    const c = await connect('gc');
    expect(a.connected && b.connected && c.connected).toBe(true);
    expect(Array.isArray(r.welcome('ga').residents[0])).toBe(true);
    expect(r.welcome('ga').residents[0].length).toBe(14);
    expect(typeof r.welcome('ga').tick).toBe('number');
  }, 20_000);

  it('флуд пакетами ограничивается, а нормальный игрок не страдает', async () => {
    const a = await connect('fa');
    const wa = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'solo', name: 'F' });
    await wa;
    let calls = 0;
    const mgr = gw.manager as any;
    const orig = mgr.use.bind(mgr);
    mgr.use = (...args: unknown[]) => {
      calls++;
      return orig(...args);
    };
    for (let i = 0; i < 300; i++) a.emit('u', [1, 'D']);
    await wait(500);
    mgr.use = orig;
    expect(calls).toBeLessThan(150);
    expect(calls).toBeGreaterThan(0);
    // затяжной флуд обрывает соединение
    for (let i = 0; i < 1500; i++) a.emit('u', [1, 'D']);
    await wait(300);
    expect(a.connected).toBe(false);
    // обычный темп (20 пакетов/с) проходит целиком
    const b = await connect('fb');
    const wb = once(b, 'w');
    b.emit('kc', { skin: 0, mode: 'solo', name: 'F2' });
    await wb;
    let ok = 0;
    mgr.use = (...args: unknown[]) => {
      ok++;
      return orig(...args);
    };
    for (let i = 0; i < 20; i++) {
      b.emit('u', [1, 'D']);
      await wait(50);
    }
    mgr.use = orig;
    expect(ok).toBe(20);
  });

  it('synchronizes living kingdom actions and restores them for two reconnecting clients', async () => {
    const uidA = 'living-a', uidB = 'living-b';
    const a = await connect(uidA), b = await connect(uidB);
    const welcomeA = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'coop', name: 'Living Kingdom' });
    const { code } = await welcomeA;
    const welcomeB = once(b, 'w');
    b.emit('kj', { skin: 0, code });
    await welcomeB;

    type SceneRoom = {
      setChapter(chapter: number): void;
      benchSpotOk(x: number, y: number): boolean;
      weather: KingdomWeather;
      mineOpen: boolean;
    };
    const rooms = (gw.manager as unknown as { rooms: Map<string, { room: KingdomRoom }> }).rooms;
    const r = rooms.get(code)!.room;
    const scene = r as unknown as SceneRoom;
    scene.setChapter(27);
    scene.mineOpen = true;
    const mill = SITES.findIndex(s => s.type === 'sawmill');
    for (const site of [mill, TOWNHALL_SITE]) Object.assign(r.sites[site], { built: true, level: 1 });
    const [pa, pb] = r.players;
    Object.assign(r.store, { w: 20, l: 2 });
    const snapshots = new Map<Socket, Snapshot>();
    for (const s of [a, b]) s.on('s', (snap: Snapshot) => snapshots.set(s, snap));
    const waitFor = async (condition: () => boolean) => {
      for (let i = 0; i < 60 && !condition(); i++) await wait(30);
      expect(condition()).toBe(true);
    };
    const events: Snapshot['e'] = [];
    b.on('s', (snap: Snapshot) => { if (snap.e) events.push(...snap.e); });

    Object.assign(pa, { x: SITES[mill].x - 80, y: SITES[mill].y, auto: false });
    a.emit('u', [mill, 'm', 4]);
    a.emit('q', ['torch', true]);
    await waitFor(() => !!(Number(snapshots.get(b)?.p[0][13]) & 2048));
    expect(r.store.w).toBe(17);

    let spot: { x: number; y: number } | undefined;
    for (let y = 750; !spot && y < 1400; y += 40) {
      for (let x = 320; x < 1450; x += 40) {
        if (scene.benchSpotOk(x, y)) { spot = { x, y }; break; }
      }
    }
    if (!spot) throw Error('No open bench spot on the home island');
    Object.assign(pa, { x: spot.x - 76, y: spot.y, ang: 0 });
    a.emit('cf', ['benchBuild', 0, 1]);
    await waitFor(() => r.benches.length === 1);
    const bench = r.benches[0];
    Object.assign(pb, { x: bench[1] + 60, y: bench[2], auto: false });
    a.emit('cf', ['benchSit', bench[0]]);
    b.emit('cf', ['benchSit', bench[0]]);
    await waitFor(() => snapshots.get(b)?.p.every(p => p[15] === -bench[0]) === true);
    a.emit('cf', ['benchStand']);
    b.emit('cf', ['benchStand']);
    await waitFor(() => r.players.every(p => p.sit === 0));

    const hall = SITES[TOWNHALL_SITE], error = once(b, 'ue');
    Object.assign(pa, { x: hall.x + 110, y: hall.y });
    Object.assign(pb, { x: hall.x + 110, y: hall.y });
    a.emit('u', [TOWNHALL_SITE, 'bell']);
    await waitFor(() => events.some(e => e[0] === 'Ql'));
    b.emit('u', [TOWNHALL_SITE, 'bell']);
    await expect(error).resolves.toMatchObject({ c: 'cooldown' });

    const now = r.clock();
    scene.weather.restore([3, 2, now - 9000, now + 35_000, now + 100], now);
    await waitFor(() => events.some(e => e[0] === 'Qf'));
    const mine = INTERIORS[0];
    Object.assign(pa, mine.entrance);
    a.emit('zn', ['enter', 0]);
    await waitFor(() => events.some(e => e[0] === 'Zi' && e[1] === 0 && e[3] === 1));
    expect(Number(r.welcome(uidA).snap[0][13]) & 2048).toBe(2048);
    Object.assign(pa, mine.exit);
    a.emit('zn', ['exit', 0]);
    await waitFor(() => events.some(e => e[0] === 'Zi' && e[1] === 0 && e[3] === 0));
    expect(r.welcome(uidB).weather[0]).toBe(3);

    a.close();
    b.close();
    await waitFor(() => r.onlineCount === 0);
    const reconnect = async (uid: string) => {
      const s = await connect(uid);
      const welcome = once(s, 'w');
      s.emit('kk', { skin: 0, code });
      return welcome;
    };
    const sameA = await reconnect(uidA), sameB = await reconnect(uidB);
    expect(sameA.weather).toEqual(sameB.weather);
    expect(sameA.weather[0]).toBe(3);
    expect(sameB.benches).toEqual([bench]);
    expect(Number(sameB.snap[0][13]) & 2048).toBe(2048);
    expect(sameA.snap.every((p: Snapshot['p'][number]) => p[15] === undefined)).toBe(true);
  }, 15_000);
});

