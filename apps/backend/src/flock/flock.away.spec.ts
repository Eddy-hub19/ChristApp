import { FLOCK_CONFIG as C } from './flock.config';
import { FlockManager } from './flock.manager';
import * as botsModule from './flock.bots';
import { createSender, SEND_HARD_LIMIT_BYTES, SEND_SOFT_LIMIT_BYTES, STATE_STALE_BYTES } from './flock.transport';
import { packetType, PKT_STATE } from './protocol';

function setup() {
  const sent: { key: string; event: string; payload: any }[] = [];
  let t = 1_000_000;
  let seed = 7;
  const rng = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  // спокойная нагрузка процесса: регулятор ботов оценивает не CPU тестового прогона, а только то, что мы проверяем
  const mgr = new FlockManager((key, event, payload) => sent.push({ key, event, payload }), rng, () => t, {}, { loadProbe: () => ({ loopP99Ms: 1, cpuPct: 5 }) });
  return { mgr, sent, advance: (ms: number) => (t += ms) };
}

describe('клиент «ушёл» (свернул приложение)', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => (ctx = setup()));
  afterEach(() => ctx.mgr.dispose());

  const joinAlive = () => {
    const r = ctx.mgr.join('c1', 'u1', 'Аня', 1);
    if (!r.ok) throw new Error('join');
    const arena = ctx.mgr._arena(1)!;
    return { r, arena, p: arena.world.players.get(r.pid as number)! };
  };

  it('away ставит овечку на паузу, сервер перестаёт слать этому клиенту состояние; back возвращает и шлёт свежий снимок', () => {
    const { arena, p } = joinAlive();
    arena.step();
    expect(ctx.sent.some((m) => m.key === 'c1' && m.event === 's')).toBe(true);
    ctx.mgr.away('c1');
    expect(p.paused).toBe(true);
    ctx.sent.length = 0;
    for (let i = 0; i < 20; i++) arena.step();
    expect(ctx.sent.filter((m) => m.key === 'c1')).toHaveLength(0);
    expect(ctx.mgr.back('c1')).toBe(true);
    expect(p.paused).toBe(false);
    ctx.sent.length = 0;
    arena.step();
    const st = ctx.sent.find((m) => m.key === 'c1' && m.event === 's');
    expect(st).toBeDefined();
    expect(packetType(st!.payload)).toBe(PKT_STATE);
  });

  it('пока клиент «ушёл», овечку не съедят и ввод игнорируется', () => {
    const { arena, p } = joinAlive();
    ctx.mgr.away('c1');
    const mass = p.total;
    ctx.mgr.input('c1', 1, 1, false, false);
    for (let i = 0; i < 200; i++) arena.step();
    expect(p.alive).toBe(true);
    expect(p.total).toBeGreaterThanOrEqual(mass - 1e-6);
  });

  it('боты не удаляются из-за away/back и лага игрока', () => {
    const { arena } = joinAlive();
    const before = [...arena.bots].sort();
    ctx.mgr.away('c1');
    for (let i = 0; i < 100; i++) {
      arena.step();
      ctx.advance(100);
      ctx.mgr.sweep();
    }
    ctx.mgr.back('c1');
    for (let i = 0; i < 50; i++) arena.step();
    expect(ctx.mgr.stats()[0].botsRetiring).toBe(0);
    for (const id of before) expect(arena.bots.has(id)).toBe(true);
  });

  it('повторный вход по токену после away/разрыва не создаёт дубль', () => {
    const { r } = joinAlive();
    ctx.mgr.away('c1');
    ctx.mgr.disconnect('c1');
    const again = ctx.mgr.join('c2', 'u1', 'Аня', 1, { resume: r.token });
    expect(again.ok && again.resumed).toBe(true);
    expect(again.ok && again.pid).toBe(r.pid);
    expect(ctx.mgr.stats()[0].humans).toBe(1);
    const humans = [...ctx.mgr._arena(1)!.world.players.values()].filter((p) => !p.bot);
    expect(humans).toHaveLength(1);
  });

  it('away без возврата: сессия снимается по истечении паузы, как при разрыве', () => {
    joinAlive();
    ctx.mgr.away('c1');
    ctx.advance(C.resumePauseMs + 1);
    ctx.mgr.sweep();
    expect(ctx.mgr.stats()).toHaveLength(0);
  });

  it('мёртвого away не трогает (паузы мёртвым не нужны)', () => {
    const { p } = joinAlive();
    p.alive = false;
    ctx.mgr.away('c1');
    expect(p.paused).toBe(false);
  });
});

describe('защита тика', () => {
  it('исключение в обработке одного бота не валит тик и не удаляет ботов', () => {
    const ctx = setup();
    try {
      ctx.mgr.join('c1', 'u1', 'Аня', 1);
      const arena = ctx.mgr._arena(1)!;
      const botsBefore = arena.bots.size;
      const spy = jest.spyOn(botsModule, 'thinkBot').mockImplementation(() => {
        throw new Error('boom');
      });
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      expect(() => {
        for (let i = 0; i < 5; i++) arena.step();
      }).not.toThrow();
      expect(arena.botErrors).toBeGreaterThan(0);
      expect(arena.bots.size).toBe(botsBefore);
      spy.mockRestore();
    } finally {
      jest.restoreAllMocks();
      ctx.mgr.dispose();
    }
  });

  it('ошибка отправки одному клиенту не валит тик', () => {
    const mgr = new FlockManager(createSender(() => ({ conn: {}, volatile: { emit() { throw new Error('socket'); } }, emit() { throw new Error('socket'); } } as any)), Math.random, Date.now);
    try {
      mgr.join('c1', 'u1', 'Аня', 1);
      expect(() => mgr._arena(1)!.step()).not.toThrow();
    } finally {
      mgr.dispose();
    }
  });
});

describe('лимит очереди отправки на клиента', () => {
  const fake = (pending: number) => {
    const emitted: string[] = [];
    const sock: any = {
      conn: { transport: { socket: { bufferedAmount: pending } } },
      volatile: { emit: (e: string) => emitted.push(`v:${e}`) },
      emit: (e: string) => emitted.push(e),
      disconnect: jest.fn(),
    };
    return { sock, emitted };
  };

  it('в норме шлёт всё', () => {
    const { sock, emitted } = fake(0);
    const send = createSender(() => sock);
    send('k', 's', new Uint8Array(4));
    send('k', 'l', new Uint8Array(4));
    expect(emitted).toEqual(['s', 'l']);
  });

  it('кадр состояния не теряется: надёжно при малой очереди и всегда, если несёт новых игроков (скины)', () => {
    const calm = fake(0);
    createSender(() => calm.sock)('k', 's', new Uint8Array(4));
    expect(calm.emitted).toEqual(['s']);
    const lag = fake(STATE_STALE_BYTES + 1);
    const send = createSender(() => lag.sock);
    send('k', 's', new Uint8Array(4));
    send('k', 's', new Uint8Array(4), true);
    expect(lag.emitted).toEqual(['v:s', 's']);
  });

  it('реальный socket.io: кадр s доходит после надёжных событий в том же тике', async () => {
    // регрессия: volatile `s` выбрасывался, если перед ним в тике уходили cm/sbs/sbh (терялось до 60% кадров и разовый список игроков)
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { Server } = require('socket.io');
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { io: connect } = require('socket.io-client');
    const srv = new Server(0, { transports: ['websocket'] });
    const port = (srv.httpServer.address() as { port: number }).port;
    const got = { s: 0 };
    const cli = connect(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
    cli.on('s', () => got.s++);
    const sockP = new Promise<any>((r) => srv.on('connection', r));
    await new Promise<void>((r) => cli.on('connect', () => r()));
    const sock = await sockP;
    const send = createSender(() => sock);
    for (let i = 0; i < 100; i++) {
      send(sock.id, 'cm', { n: i });
      send(sock.id, 'sbs', { n: i });
      send(sock.id, 's', new Uint8Array(40));
      await new Promise((r) => setTimeout(r, 5));
    }
    await new Promise((r) => setTimeout(r, 200));
    cli.close();
    await new Promise<void>((r) => srv.close(() => r()));
    expect(got.s).toBe(100);
  });

  it('выше мягкого предела необязательное (таблица) пропускается, состояние и важное идут', () => {
    const { sock, emitted } = fake(SEND_SOFT_LIMIT_BYTES + 1);
    const send = createSender(() => sock);
    send('k', 'l', new Uint8Array(4));
    send('k', 's', new Uint8Array(4));
    send('k', 'd', {});
    expect(emitted).toEqual(['v:s', 'd']);
    expect(sock.disconnect).not.toHaveBeenCalled();
  });

  it('выше жёсткого предела соединение закрывается и ничего не шлётся', () => {
    const { sock, emitted } = fake(SEND_HARD_LIMIT_BYTES + 1);
    const send = createSender(() => sock);
    send('k', 's', new Uint8Array(4));
    expect(sock.disconnect).toHaveBeenCalledWith(true);
    expect(emitted).toEqual([]);
  });

  it('медленный клиент не тормозит тик: тик с зависшим сокетом не дольше обычного', () => {
    const t = (pending: number) => {
      const { sock } = fake(pending);
      const mgr = new FlockManager(createSender(() => sock), Math.random, Date.now);
      mgr.join('c1', 'u1', 'Аня', 1);
      const a = mgr._arena(1)!;
      a.step();
      const t0 = process.hrtime.bigint();
      for (let i = 0; i < 30; i++) a.step();
      const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 30;
      mgr.dispose();
      return ms;
    };
    const normal = t(0);
    const stuck = t(SEND_SOFT_LIMIT_BYTES + 1);
    expect(stuck).toBeLessThan(normal * 3 + 5);
  });
});
