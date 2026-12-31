import { DEFAULT_PRICES, KingdomEconomyService } from './economy/economy';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { JwtService } from '@nestjs/jwt';
import type { AddressInfo } from 'net';
import { io, type Socket } from 'socket.io-client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { KingdomGateway } from './kingdom.gateway';
import { KingdomShopService } from './kingdom.shop';
import { MemStore } from './kingdom.memstore';
import { PrismaKingdomStore, PrismaKingdomTestStore } from './kingdom.store';
import { KingdomTesterService } from './kingdom.tester';
import { KingdomRoom } from './kingdom.room';
import { interiorAt } from './kingdom.interior';
import { ISLE } from './kingdom.config';
import { INTERIORS } from './kingdom.config';
import { BLOCK3_CHAPTERS as CHAPTERS_11 } from './kingdom.block3';
import { buildScenario, SCENARIO_EVENTS, scenarioLast, type ScenarioEvent } from './kingdom.scenario';

const PLAYERS = [{ uid: 'a', name: 'A', skin: 0 }, { uid: 'b', name: 'B', skin: 0 }];
const launch = (chapter: number, mode: 'solo' | 'coop', event?: ScenarioEvent) => {
  const room = KingdomRoom.restore(buildScenario({ chapter, event, mode, seed: 7, players: PLAYERS }), () => 0.5, { preview: true, sandbox: true });
  for (const p of room.players) room.setOnline(p.uid, true);
  for (let i = 0; i < 10; i++) room.step(100);
  return room;
};

describe('сценарии тестировщика', () => {
  it.each(['solo', 'coop'] as const)('%s: любая глава запускается и не «пролетает» дальше сама', (mode) => {
    const wrong: string[] = [];
    for (let c = 1; c <= scenarioLast(); c++) {
      const room = launch(c, mode);
      if (room.chapter !== c) wrong.push(`${c}->${room.chapter}`);
    }
    expect(wrong).toEqual([]);
  }, 120_000);

  it('сцены главы 11 ставят игроков на свои места', () => {
    const at = (e: ScenarioEvent) => {
      const room = launch(SCENARIO_EVENTS[e].chapter, 'coop', e);
      return { room, zone: interiorAt(room.players[0].x, room.players[0].y) };
    };
    for (const e of ['shipPrep', 'openSea', 'departure', 'storm'] as const) expect(at(e).zone).toBe(-1);
    expect(at('openSea').room.nav.moored).toBe(false);
    expect(at('departure').room.ex.has(ISLE.storm)).toBe(false);
    for (const e of ['awakening', 'wreck', 'partner', 'jungle', 'raft'] as const) expect(at(e).zone).toBe(ISLE.zone);
  });

  it('обычная комната не даёт пользоваться инструментами тестировщика', () => {
    const room = new KingdomRoom(1);
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    room.testGod('a', true);
    expect(room.isGod('a')).toBe(false);
    expect([room.testGive('w', 10), room.testTime(3), room.testClear(), room.testSpawn('a', 'wolves'), room.testDialog(0), room.testLevels(3)]).toEqual([false, false, false, false, false, false]);
  });
});

describe('режим тестировщика: настоящие сокеты', () => {
  let app: INestApplication;
  let gw: KingdomGateway;
  let url: string;
  const socks: Socket[] = [];
  const testers = new Set(['ta', 'tb']);
  const store = new MemStore();
  const testStore = new MemStore();
  const awarded: string[] = [];
  const extra = new Map<string, Record<string, unknown>>();
  const results: unknown[] = [];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        KingdomGateway,
        KingdomTesterService,
        { provide: JwtService, useValue: { verify: (t: string) => ({ sub: t }) } },
        {
          provide: PrismaService,
          useValue: {
            user: { findUnique: async ({ where }: any) => ({ id: where.id, username: where.id, nickname: null, kingdomTester: testers.has(where.id) }) },
            kingdomReward: { findMany: async () => [] },
            kingdomTestResult: { findFirst: async () => null, create: async ({ data }: any) => void results.push(data) },
            kingdomTestRoom: {
              findUnique: async ({ where }: any) => {
                const r = await testStore.find(where.id);
                return r ? { ...r, ...extra.get(where.id) } : null;
              },
              updateMany: async ({ where, data }: any) => void extra.set(where.id, { ...extra.get(where.id), ...data }),
              update: async ({ where, data }: any) => {
                if (data.state) await testStore.save(where.id, data.state, data.chapter);
                extra.set(where.id, { ...extra.get(where.id), scenario: data.scenario });
              },
            },
          },
        },
        {
          provide: FlockRubiesService,
          useValue: { selectedSkinOf: async () => 0, canUseSkin: async () => true, awardKingdomChapter: async (u: string) => (awarded.push(u), { rubies: 1, balance: 1, duplicate: false }) },
        },
        { provide: KingdomEconomyService, useValue: { load: async () => DEFAULT_PRICES } },
        { provide: KingdomShopService, useValue: { perks: async () => ({ speedLvl: 0, body: 0, bodies: [0] }), activeSkin: async (_u: string, skin?: unknown) => (typeof skin === 'number' ? skin : 0), canUseVipSkin: async () => false, isVip: async () => false, canUseWings: async () => false } },
        { provide: PrismaKingdomStore, useValue: store },
        { provide: PrismaKingdomTestStore, useValue: testStore },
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
  const cmd = (s: Socket, op: string, arg?: unknown) => s.emitWithAck('tt', [op, arg]) as Promise<{ ok: boolean; error?: string; info?: any }>;
  const enter = async (s: Socket, kind: string, body: object) => {
    const w = once(s, 'w');
    s.emit('te', [kind, { skin: 0, ...body }]);
    return w;
  };

  it('без доступа тестовую комнату не создать и не открыть, команды отклоняются', async () => {
    const x = await connect('nobody');
    const e = once(x, 'e');
    x.emit('te', ['create', { mode: 'solo' }]);
    expect(await e).toEqual({ code: 'closed', reason: 'revoked' });
    expect(testStore.rows.size).toBe(0);
    expect(await cmd(x, 'give', { code: 'w', n: 5 })).toEqual({ ok: false, error: 'forbidden' });
  });

  it('создание с главой, кооператив, команды и изоляция от обычной игры', async () => {
    const a = await connect('ta');
    const w = await enter(a, 'create', { mode: 'coop', chapter: 45 });
    expect(w).toMatchObject({ test: true, chapter: 45 });
    expect(store.rows.size).toBe(0);
    const b = await connect('tb');
    expect((await enter(b, 'join', { code: w.code })).chapter).toBe(45);

    // смена главы доходит до обоих
    const rsA = once(a, 'rs');
    const rsB = once(b, 'rs');
    expect(await cmd(a, 'scenario', { chapter: 12 })).toEqual({ ok: true });
    await Promise.all([rsA, rsB]);
    expect((await enter(a, 'open', { code: w.code })).chapter).toBe(12);
    await enter(b, 'open', { code: w.code });

    const weather = once(b, 's');
    expect((await cmd(a, 'weather', 3)).ok).toBe(true);
    await weather;
    for (const [op, arg] of [['give', { code: 'w', n: 100 }], ['god', true], ['heal'], ['rubies', 750], ['buy', 'parrot'], ['buy', 'ocean:110'], ['spawn', 'wolves'], ['clear'], ['save'], ['step', 1], ['result', { ok: true, note: 'ok' }]] as const) {
      expect([op, (await cmd(a, op, arg)).ok]).toEqual([op, op !== 'buy' || arg !== 'ocean:110']);
    }
    const { info } = await cmd(a, 'info');
    expect(info).toMatchObject({ god: false, checkpoint: true, perks: { rubies: 150, parrot: true } });
    expect(results).toHaveLength(1);
    expect(awarded).toEqual([]);
    expect(store.rows.size).toBe(0);
    expect((await gw.manager.list('ta')).rooms).toEqual([]);
    expect((await gw.testManager.list('ta')).rooms).toHaveLength(1);

    // отзыв доступа выгоняет из активной комнаты и закрывает повторный вход
    testers.delete('tb');
    const closed = once(b, 'e');
    await gw.revokeTester('tb');
    expect(await closed).toEqual({ code: 'closed', reason: 'revoked' });
    expect((await cmd(b, 'give', { code: 'w', n: 1 })).ok).toBe(false);
    const again = once(b, 'e');
    b.emit('te', ['open', { code: w.code }]);
    expect(await again).toEqual({ code: 'closed', reason: 'revoked' });

    // отзыв без уведомления сервера: первая же команда замечает и выгоняет
    testers.delete('ta');
    const out = once(a, 'e');
    expect((await cmd(a, 'give', { code: 'w', n: 1 })).error).toBe('forbidden');
    expect(await out).toEqual({ code: 'closed', reason: 'revoked' });
    testers.add('ta').add('tb');
  });

  it('обычной комнате команды тестировщика недоступны даже у тестировщика', async () => {
    const a = await connect('ta');
    const w = once(a, 'w');
    a.emit('kc', { skin: 0, mode: 'solo', name: 'N' });
    await w;
    expect(await cmd(a, 'scenario', { chapter: 30 })).toEqual({ ok: false, error: 'forbidden' });
    expect([...store.rows.values()][0].chapter).toBe(1);
  });
});

describe('сцены главы 11', () => {
  it('в начале каждой подглавы участок с её целью уже открыт', () => {
    for (let chapter = 42; chapter <= 50; chapter++) {
      const room = launch(chapter, 'solo');
      const goal = CHAPTERS_11[chapter - 41].goals.find((g) => g.kind === 'zp');
      if (goal?.kind !== 'zp') continue;
      const pt = INTERIORS[goal.zone].points[goal.points[0]];
      expect([chapter, (room.zones[goal.zone][0] >> pt.section) & 1]).toEqual([chapter, 1]);
    }
  });
});


describe('перезапуск главы в тестовой комнате', () => {
  it('«Начать главу заново» сбрасывает осмотренное после входа в главу', () => {
    const room = launch(42, 'solo');
    const zones = (room as unknown as { zones: [number, number][] }).zones;
    const before = zones[ISLE.zone][1];
    zones[ISLE.zone][1] |= 1 << 29;
    expect(room.restartCmd('a', 'ask', 'c')).toBe('ok');
    expect((room as unknown as { zones: [number, number][] }).zones[ISLE.zone][1]).toBe(before);
  });
});
