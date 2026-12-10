/**
 * ИЗМЕРЕНИЯ (не тест): включается только FLOCK_PERF=1, по умолчанию пропускается и ничего не нагружает.
 *   FLOCK_PERF=1 FLOCK_PERF_STALL_MS=60000 npx jest src/flock/flock.perf.spec.ts
 * Реальный socket.io-сервер + «клиент», который в какой-то момент перестаёт читать (как телефон, свернувший вкладку),
 * затем возвращается с resume. Печатает: длительность тика (avg/p95/max), сообщения и байты в секунду, буфер отправки,
 * число ботов, память и CPU. Таймеры/боты - настоящие.
 */
import { createServer } from 'http';
import type { AddressInfo } from 'net';
import { Server } from 'socket.io';
import WebSocket from 'ws';
import { FlockManager } from './flock.manager';
import { createSender } from './flock.transport';

const ON = process.env.FLOCK_PERF === '1';
const STALL_MS = Number(process.env.FLOCK_PERF_STALL_MS ?? 60_000);
const NORMAL_MS = Number(process.env.FLOCK_PERF_NORMAL_MS ?? 15_000);
const PINGS = process.env.FLOCK_PERF_NOPONG === '1';

const pct = (a: number[], p: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

(ON ? describe : describe.skip)('flock perf (FLOCK_PERF=1)', () => {
  jest.setTimeout(NORMAL_MS + STALL_MS + 60_000);

  it('нормальный режим -> клиент завис -> вернулся', async () => {
    const http = createServer();
    const io = new Server(http, { transports: ['websocket'], cors: { origin: '*' } });
    const ns = io.of('/flock');
    const realSend = createSender((k) => ns.sockets.get(k));
    const sentBy = new Map<string, number>();
    const mgr = new FlockManager(
      (key, ev, payload) => {
        const k = `${ev}`;
        sentBy.set(k, (sentBy.get(k) ?? 0) + 1);
        realSend(key, ev, payload);
      },
      Math.random,
      Date.now,
    );
    await new Promise<void>((r) => http.listen(0, r));
    const port = (http.address() as AddressInfo).port;

    const ticks: number[] = [];
    let recordTicks = true;
    const lastServerSock: { id: string | null } = { id: null };
    ns.on('connection', (s) => {
      lastServerSock.id = s.id;
      s.on('disconnect', () => {
        mgr.disconnect(s.id);
        log(`server: disconnect ${s.id}; arenas=${mgr.stats().length}`);
      });
    });

    const t0 = Date.now();
    const log = (m: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

    // клиент: engine.io v4 поверх ws
    const stats = { msgs: 0, bytes: 0, byEvent: new Map<string, number>() };
    let ws!: WebSocket;
    const connect = async (): Promise<string> => {
      lastServerSock.id = null;
      ws = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`);
      const mine = ws;
      ws.on('message', (data: Buffer, isBinary: boolean) => {
        if (mine !== ws) return; // хвосты старого сокета не считаем
        stats.msgs++;
        stats.bytes += data.length;
        if (isBinary) {
          stats.byEvent.set('bin', (stats.byEvent.get('bin') ?? 0) + 1);
          return;
        }
        const s = data.toString();
        if (s === '2') {
          if (!PINGS) ws.send('3'); // pong
          return;
        }
        if (s.startsWith('0')) ws.send('40/flock,');
        else {
          const m = /^4[25][0-9-]*\/flock,\["([^"]+)"/.exec(s);
          if (m) stats.byEvent.set(m[1], (stats.byEvent.get(m[1]) ?? 0) + 1);
        }
      });
      await new Promise<void>((r) => ws.on('open', () => r()));
      for (let i = 0; i < 100 && !lastServerSock.id; i++) await new Promise((r) => setTimeout(r, 20));
      return lastServerSock.id!;
    };

    let id = await connect();
    const j = mgr.join(id, 'u-human', 'Perf', 1);
    if (!j.ok) throw new Error('join failed');
    const token = j.token;
    const arena = mgr._arena(1)!;
    // чтобы боты не съели «стоящую» овечку (игрок в реальности двигается): большая масса, иначе сессия закрывается смертью
    if (process.env.FLOCK_PERF_FRAGILE !== '1') for (const pl of arena.world.players.values()) if (!pl.bot) for (const c of pl.cells) c.mass = 3000;
    const origStep = arena.step.bind(arena);
    arena.step = () => {
      const a = process.hrtime.bigint();
      origStep();
      if (recordTicks) ticks.push(Number(process.hrtime.bigint() - a) / 1e6);
    };

    const row = (label: string) => {
      const st = mgr.stats()[0];
      const srv = ns.sockets.get(id);
      const transport = (srv?.conn as unknown as { transport?: { socket?: { bufferedAmount?: number } }; writeBuffer?: unknown[] } | undefined);
      const m = process.memoryUsage();
      log(
        `${label} ticks n=${ticks.length} avg=${(ticks.reduce((a, b) => a + b, 0) / Math.max(1, ticks.length)).toFixed(2)}ms p95=${pct(ticks, 0.95).toFixed(2)} max=${Math.max(0, ...ticks).toFixed(2)} | ` +
          `bots active=${st?.botsActive} total=${st?.bots} retiring=${st?.botsRetiring} cap=${st?.botsLoadCap} hz=${st?.hz} | ` +
          `client msgs=${stats.msgs} bytes=${stats.bytes} | srv bufferedAmount=${transport?.transport?.socket?.bufferedAmount ?? '-'} writeBuffer=${transport?.writeBuffer?.length ?? '-'} | ` +
          `rss=${(m.rss / 1e6).toFixed(0)}MB heap=${(m.heapUsed / 1e6).toFixed(0)}MB`,
      );
    };

    // 1) нормальный режим
    const sec = setInterval(() => row('tick'), 5000);
    await new Promise((r) => setTimeout(r, NORMAL_MS));
    const dur = (Date.now() - t0) / 1000;
    log(`NORMAL: msgs/s=${(stats.msgs / dur).toFixed(1)} KB/s=${(stats.bytes / dur / 1000).toFixed(1)} events=${JSON.stringify([...stats.byEvent])}`);
    row('NORMAL');
    ticks.length = 0;

    // 2) клиент «завис»: сокет перестаёт читать (телефон свернули), пинги не отвечает
    log('--- клиент завис ---');
    if (process.env.FLOCK_PERF_AWAY === '1') mgr.away(id); // клиент успел сказать серверу «ухожу» (событие aw)
    (ws as unknown as { _socket: { pause(): void } })._socket.pause();
    await new Promise((r) => setTimeout(r, STALL_MS));
    row('STALLED');
    const stalled = { ticks: [...ticks] };
    log(`STALLED tick avg=${(stalled.ticks.reduce((a, b) => a + b, 0) / Math.max(1, stalled.ticks.length)).toFixed(2)} p95=${pct(stalled.ticks, 0.95).toFixed(2)} max=${Math.max(0, ...stalled.ticks).toFixed(2)}`);
    ticks.length = 0;

    // 3) возврат: новый сокет + resume
    log('--- возврат ---');
    ws.terminate();
    stats.msgs = 0;
    stats.bytes = 0;
    stats.byEvent.clear();
    id = await connect();
    const r2 = mgr.join(id, 'u-human', 'Perf', 1, { resume: token });
    log(`resume ok=${r2.ok} resumed=${(r2 as { resumed?: boolean }).resumed}`);
    const back0 = Date.now();
    await new Promise((r) => setTimeout(r, 10_000));
    const bdur = (Date.now() - back0) / 1000;
    log(`SERVER send() calls since start by event: ${JSON.stringify([...sentBy])}`);
    log(`AFTER RETURN: msgs/s=${(stats.msgs / bdur).toFixed(1)} KB/s=${(stats.bytes / bdur / 1000).toFixed(1)} events=${JSON.stringify([...stats.byEvent])}`);
    row('RETURNED');
    clearInterval(sec);
    recordTicks = false;
    ws.terminate();
    mgr.dispose();
    io.close();
    http.close();
  });
});
