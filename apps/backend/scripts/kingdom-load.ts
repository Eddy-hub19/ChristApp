/**
 * Нагрузочный замер «Королевства отары» (по образцу flock-load.ts).
 *
 *   node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/kingdom-load.ts sim [rooms=50] [seconds=60]
 *   node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/kingdom-load.ts net [rooms=25] [seconds=20]
 *
 * sim - чистый CPU симуляции (шаг комнаты + знимок) без сети: сколько стоит один тик всех комнат.
 * net - настоящий socket.io-сервер в этом процессе (КingdomManager, хранилище в памяти, без БД) + клиенты в дочернем процессе;
 *       считаем CPU серверного процесса (с socket.io) и исходящий трафик. Клиенты - синтетические (случайный ввод), в игре ботов нет.
 *
 * Бюджет: ~0.1 vCPU на всю игру на free-тарифе; цель - 10 комнат (20 игроков) укладываются в ~1/3 этого.
 */
import { spawn } from 'child_process';
import { createServer } from 'http';
import type { AddressInfo } from 'net';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { KINGDOM, SITES } from '../src/kingdom/kingdom.config';
import { KingdomManager } from '../src/kingdom/kingdom.manager';
import { KingdomRoom } from '../src/kingdom/kingdom.room';
import { MemStore } from '../src/kingdom/kingdom.memstore';

const [mode = 'sim', roomsArg, secArg, clientFlag, portArg] = process.argv.slice(2);
const ROOMS = Number(roomsArg ?? (mode === 'sim' ? 50 : 25));
const SECONDS = Number(secArg ?? (mode === 'sim' ? 60 : 20));
const DT = 1000 / KINGDOM.tickHz;
const BUDGET_CPU = 0.1;

const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
const mb = (n: number) => (n / 1024 / 1024).toFixed(1);

function randomWalker(room: KingdomRoom, uid: string, r: () => number) {
  // меняем направление раз в ~1.5 с, иногда стоим
  if (r() < 0.07) room.setInput(uid, r() * Math.PI * 2, r() < 0.2 ? 0 : 1);
}

async function sim() {
  let seed = 1;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rooms: KingdomRoom[] = [];
  for (let i = 0; i < ROOMS; i++) {
    const r = new KingdomRoom(1000 + i, rnd);
    r.addPlayer(`a${i}`, 'A', 0);
    r.addPlayer(`b${i}`, 'B', 1);
    r.setOnline(`a${i}`, true);
    r.setOnline(`b${i}`, true);
    rooms.push(r);
  }
  const ticks = SECONDS * KINGDOM.tickHz;
  const per: number[] = [];
  let bytes = 0;
  let snaps = 0;
  const heap0 = process.memoryUsage().heapUsed;
  for (let t = 0; t < ticks; t++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < rooms.length; i++) {
      const room = rooms[i];
      randomWalker(room, `a${i}`, rnd);
      randomWalker(room, `b${i}`, rnd);
      // ввод не должен «протухать» (клиент шлёт keepalive)
      for (const p of room.players) if (p.pw > 0) room.setInput(p.uid, p.ang, p.pw);
      room.step(DT);
      room.drainSignals();
      const s = room.snapshot();
      if (s) {
        bytes += JSON.stringify(s).length * 2; // два получателя
        snaps++;
      }
    }
    per.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  const avg = per.reduce((a, b) => a + b, 0) / per.length;
  const cpu = (avg * KINGDOM.tickHz) / 1000; // доля одного ядра на реальном 10 Hz
  const players = ROOMS * 2;
  console.log(`sim: ${ROOMS} комнат / ${players} игроков, ${SECONDS} с (${ticks} тиков, в среднем волков/комн.: ${(rooms.reduce((n, r) => n + r.wolves.length, 0) / ROOMS).toFixed(1)})`);
  console.log(`  тик всех комнат: avg ${avg.toFixed(3)} ms  p95 ${q(per, 0.95).toFixed(3)} ms  max ${Math.max(...per).toFixed(3)} ms  (бюджет тика ${DT} ms)`);
  console.log(`  CPU при реальных ${KINGDOM.tickHz} Hz: ${(cpu * 100).toFixed(2)}% одного ядра  = ${((cpu / BUDGET_CPU) * 100).toFixed(0)}% бюджета 0.1 vCPU`);
  console.log(`  на комнату: ${((cpu * 100) / ROOMS).toFixed(3)}% ядра;  ${(avg / ROOMS).toFixed(4)} ms/тик`);
  console.log(`  знімки: ${snaps} шт, ${(bytes / SECONDS / 1024).toFixed(1)} KiB/с исходящих на всех (JSON, до socket.io-обвязки), ${(bytes / SECONDS / players).toFixed(0)} Б/с на игрока`);
  console.log(`  память: +${mb(process.memoryUsage().heapUsed - heap0)} MiB кучи на ${ROOMS} комнат`);
}

async function net() {
  const http = createServer();
  const server = new Server(http, { transports: ['websocket'], serveClient: false });
  const ns = server.of('/kingdom');
  const store = new MemStore();
  let sentMsgs = 0;
  let sentBytes = 0;
  const manager = new KingdomManager({
    store,
    send: (key, ev, payload) => {
      const sock = ns.sockets.get(key);
      if (!sock) return;
      sock.emit(ev, payload);
      if (ev === 's') {
        sentMsgs++;
        sentBytes += JSON.stringify(payload).length;
      }
    },
    reward: async () => ({ rubies: 0, balance: 0, duplicate: true }),
    claimed: async () => [],
    nameOf: async () => null,
  });
  ns.use((s, next) => {
    s.data.userId = String(s.handshake.auth.token);
    next();
  });
  ns.on('connection', (s) => {
    const uid = s.data.userId as string;
    s.on('kc', (b: { skin: number }) => void manager.enter(s.id, uid, uid, b.skin, { action: 'create', mode: 'coop' }).then((r) => (r.ok ? s.emit('w', r.welcome) : s.emit('e', { code: r.error }))));
    s.on('kj', (b: { skin: number; code: string }) => void manager.enter(s.id, uid, uid, b.skin, { action: 'join', code: b.code }).then((r) => (r.ok ? s.emit('w', r.welcome) : s.emit('e', { code: r.error }))));
    s.on('i', (b: unknown) => Array.isArray(b) && manager.input(s.id, b[0], b[1]));
    s.on('disconnect', () => manager.leave(s.id));
  });
  await new Promise<void>((r) => http.listen(0, r));
  const port = (http.address() as AddressInfo).port;
  const child = spawn(process.execPath, ['-r', 'ts-node/register/transpile-only', '-r', 'tsconfig-paths/register', __filename, 'net', String(ROOMS), String(SECONDS), 'client', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  // ждём подключения всех, потом замеряем окно SECONDS секунд
  await new Promise((r) => setTimeout(r, 4000));
  // KLOAD_LATE=1: поздняя глава в каждой комнате (все здания 3 ур., 20 жителей, 3 стражника, пленные, осада с 8 волками)
  let topUp: NodeJS.Timeout | null = null;
  if (process.env.KLOAD_LATE) {
    const rooms = [...(((manager as any).rooms as Map<string, { room: KingdomRoom }>).values())].map((x) => x.room);
    const late = (r: KingdomRoom) => {
      const rr = r as any;
      rr.setChapter(14);
      SITES.forEach((_, id) => {
        r.sites[id] = { have: {}, built: true, level: 3, stock: 0 };
        rr.structInit(id);
      });
      rr.syncHomes();
      r.store = { w: 90, s: 90, i: 90, f: 60, a: 20 };
      for (const p of r.players) {
        p.x = SITES[13].x;
        p.y = SITES[13].y + 60;
        p.armed = true;
      }
      for (let k = 0; k < 3; k++) r.use(r.players[0].uid, 13, 'h');
      r.residents.slice(0, 2).forEach((x, k) => {
        x.st = k === 0 ? 2 : 3;
        x.lair = 0;
        x.until = 1e9;
        if (k === 1) rr.spawnCursedWolf(x, 0);
      });
    };
    rooms.forEach(late);
    topUp = setInterval(() => {
      for (const r of rooms) {
        const rr = r as any;
        for (let k = r.wolves.length; k < 8; k++) rr.addWolf(1500, 100 + k * 30, r.time, false, k % 2 ? 'fast' : 'armored', { keep: true, force: true });
        for (const p of r.players) p.hp = 10;
      }
    }, 3000);
  }
  // KLOAD_SCENE=alpha|fish|boat: сценарии этапа 3Б (бой главы 15, рыбалка, плавание), в каждой из комнат
  let sceneTimer: NodeJS.Timeout | null = null;
  const scene = process.env.KLOAD_SCENE;
  if (scene) {
    const rooms = [...(((manager as any).rooms as Map<string, { room: KingdomRoom }>).values())].map((x) => x.room);
    for (const r of rooms) {
      const rr = r as any;
      rr.setChapter(scene === 'alpha' ? 15 : scene === 'fish' ? 17 : 18);
      for (const id of scene === 'alpha' ? [0, 1, 3, 10, 11] : [0, 1, 3, 15]) {
        r.sites[id] = { have: {}, built: true, level: 2, stock: 0 };
        rr.structInit(id);
      }
      rr.syncHomes();
      r.store = { w: 90, s: 90, i: 40, f: 60 };
      if (scene === 'fish' || scene === 'boat') rr.rod = true;
      if (scene === 'boat') {
        rr.boatBuilt = true;
        rr.boat = { x: 1330, y: 1670, ang: Math.PI / 2 };
        for (const p of r.players) {
          p.x = 1330;
          p.y = 1670;
          r.boardToggle(p.uid);
        }
      }
      if (scene === 'alpha') {
        for (const p of r.players) {
          p.x = 2720;
          p.y = 1280;
          p.armed = true;
        }
        rr.spawnAlpha(r.time);
      }
    }
    sceneTimer = setInterval(() => {
      for (const r of rooms) {
        const rr = r as any;
        if (scene === 'fish') {
          for (const p of r.players) {
            if (!p.fish) {
              p.x = 1330;
              p.y = 1560;
              r.fishAct(p.uid);
            } else if (p.fish.st === 2) r.fishAct(p.uid);
          }
        } else if (scene === 'alpha') {
          for (const p of r.players) {
            p.hp = 10;
            p.deadUntil = 0;
          }
          if (!r.wolves.some((w) => w.trap)) {
            for (const p of r.players) {
              p.x = 2720;
              p.y = 1280;
            }
            rr.stats.alpha = 0;
            rr.spawnAlpha(r.time);
          }
        }
      }
    }, 1500);
  }
  const heapGc = () => {
    (global as unknown as { gc?: () => void }).gc?.();
    return process.memoryUsage().heapUsed;
  };
  const heapA = heapGc();
  const c0 = process.cpuUsage();
  const t0 = Date.now();
  const m0 = sentBytes;
  const n0 = sentMsgs;
  const lag: number[] = [];
  let last = Date.now();
  const lagTimer = setInterval(() => {
    const now = Date.now();
    lag.push(now - last - 20);
    last = now;
  }, 20);
  await new Promise((r) => setTimeout(r, SECONDS * 1000));
  clearInterval(lagTimer);
  if (topUp) clearInterval(topUp);
  if (sceneTimer) clearInterval(sceneTimer);
  const heapB = heapGc();
  const c1 = process.cpuUsage(c0);
  const wall = (Date.now() - t0) / 1000;
  const cpu = (c1.user + c1.system) / 1e6 / wall;
  const st = manager.stats();
  console.log(`net: ${ROOMS} комнат / ${ROOMS * 2} игроков, окно ${wall.toFixed(0)} с;  менеджер: ${JSON.stringify(st)}`);
  console.log(`  CPU сервера (с socket.io): ${(cpu * 100).toFixed(2)}% ядра = ${((cpu / BUDGET_CPU) * 100).toFixed(0)}% бюджета 0.1 vCPU;  на комнату ${((cpu * 100) / ROOMS).toFixed(3)}%`);
  console.log(`  знімков/с: ${((sentMsgs - n0) / wall).toFixed(0)};  исходящий трафик: ${(((sentBytes - m0) / wall) / 1024).toFixed(1)} KiB/с (${(((sentBytes - m0) / wall) / (ROOMS * 2)).toFixed(0)} Б/с на игрока, JSON без обвязки)`);
  console.log(`  задержка event loop: p95 ${q(lag, 0.95)} ms  max ${Math.max(...lag)} ms;  RSS ${mb(process.memoryUsage().rss)} MiB;  куча после GC ${mb(heapA)} -> ${mb(heapB)} MiB`);
  child.kill();
  await manager.dispose();
  console.log(`  записей в БД (у сервера) за прогон: ${store.saves}`);
  void out;
  server.close();
  process.exit(0);
}

async function clients() {
  const port = Number(portArg);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < ROOMS; i++) {
    const mk = (uid: string) => ioClient(`http://127.0.0.1:${port}/kingdom`, { transports: ['websocket'], auth: { token: uid }, reconnection: false });
    const a = mk(`ua${i}`);
    const b = mk(`ub${i}`);
    a.on('connect', () => a.emit('kc', { skin: 0 }));
    a.on('w', (w: { code: string }) => {
      b.emit('kj', { skin: 1, code: w.code });
    });
    for (const s of [a, b]) {
      setInterval(() => {
        if (s.connected && rnd() < 0.07) s.emit('i', [rnd() * Math.PI * 2, rnd() < 0.2 ? 0 : 1]);
      }, 100);
      // keepalive, как у настоящего клиента
      let ang = 0;
      let pw = 0;
      s.on('i-local', () => undefined);
      const orig = s.emit.bind(s);
      s.emit = ((ev: string, ...args: unknown[]) => {
        if (ev === 'i') [ang, pw] = args[0] as [number, number];
        return orig(ev, ...args);
      }) as typeof s.emit;
      setInterval(() => s.connected && pw > 0 && orig('i', [ang, pw]), 400);
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  await new Promise(() => undefined);
}

(mode === 'sim' ? sim() : clientFlag === 'client' ? clients() : net()).catch((e) => {
  console.error(e);
  process.exit(1);
});
