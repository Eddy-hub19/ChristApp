/**
 * Замер командных режимов «Отары» (Замки/Снежки) в настоящем Chrome против локального бэкенда и фронтенда.
 * Только ЛОКАЛЬНАЯ БД (localhost). Нужны: собранный бэкенд (dist/), собранный фронтенд (`next build`, NEXT_PUBLIC_* на 127.0.0.1:3101),
 * Chrome. Скриптовые игроки заполняют команды, настоящий Chrome (эмуляция телефона/ПК, CPU x N) - один из игроков.
 *
 *   BENCH_DB=postgresql://postgres@127.0.0.1:55432/christ node -r ts-node/register/transpile-only -r tsconfig-paths/register \
 *     scripts/flock-team-bench.ts --mode snow --humans 10 --profile phone --throttle 4 --seconds 40 [--dpr 2] [--out file.json]
 *   --mode snow|castles   --humans N (всего людей, вместе с браузером)   --profile phone|desktop
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, openSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from 'pg';
import { connect } from './flock-browser-bench';
import { decodeState, encodeInputPacked } from '../src/flock/protocol';
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
const { io } = require('socket.io-client') as { io: (u: string, o?: object) => Sock };
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
const jwt = require('jsonwebtoken') as typeof import('jsonwebtoken');
type Sock = {
  emit: (e: string, ...a: unknown[]) => void;
  on: (e: string, f: (...a: unknown[]) => void) => void;
  once: (e: string, f: (...a: unknown[]) => void) => void;
  disconnect: () => void;
};

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const MODE = arg('mode', 'snow') as 'snow' | 'castles';
const HUMANS = Number(arg('humans', '6'));
const PROFILE = arg('profile', 'phone') as 'phone' | 'desktop';
const THROTTLE = Number(arg('throttle', PROFILE === 'phone' ? '4' : '1'));
const SECONDS = Number(arg('seconds', '40'));
const DPR_URL = arg('dpr', '');
const OUT = arg('out', '');
/** Все игроки (и браузер) сходятся к центру карты и бьются там: худший случай для клиента (много клеток и снежков в кадре). */
const CLUSTER = arg('cluster', '1') === '1';
const DB = process.env.BENCH_DB ?? '';
const PORT = 3101;
const FRONT_PORT = 3102;
const BASE = `http://127.0.0.1:${PORT}`;
const FRONT = `http://127.0.0.1:${FRONT_PORT}`;
const SECRET = 'load-test-secret';
const CHROME = process.env.LOAD_CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BACKEND_DIR = process.env.BENCH_BACKEND_DIR ?? join(__dirname, '..');
const WEB_DIR = process.env.BENCH_WEB_DIR ?? join(__dirname, '..', '..', 'web');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const view =
  PROFILE === 'phone'
    ? { w: 390, h: 844, dsf: Number(process.env.BENCH_DSF ?? 3), mobile: true }
    : { w: 1440, h: 900, dsf: Number(process.env.BENCH_DSF ?? 2), mobile: false };

const kids: ChildProcess[] = [];
const timers: ReturnType<typeof setInterval>[] = [];
const socks: Sock[] = [];

async function seed(n: number) {
  const host = new URL(DB).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) throw new Error('BENCH_DB должна быть локальной');
  const db = new Client({ connectionString: DB.replace(/\?schema=.*$/, '') });
  await db.connect();
  const users: { id: string; token: string }[] = [];
  for (let i = 0; i < n; i++) {
    const username = `bench${i}`;
    let id: string = (await db.query('SELECT id FROM "User" WHERE username=$1', [username])).rows[0]?.id;
    if (!id) {
      id = randomUUID();
      await db.query('INSERT INTO "User"(id,email,username,nickname,password) VALUES ($1,$2,$3,$3,$4)', [id, `${username}@bench.test`, username, 'x']);
    }
    await db.query(
      `INSERT INTO "OnboardingState"("userId",kind,"welcomeDoneAt","skippedAt","tourDoneAt","updatedAt") VALUES ($1,'legacy',now(),now(),now(),now()) ON CONFLICT DO NOTHING`,
      [id],
    );
    users.push({ id, token: jwt.sign({ sub: id }, SECRET, { expiresIn: '1d' }) });
  }
  await db.end();
  return users;
}

async function up(url: string, cmd: string, args: string[], cwd: string, env: Record<string, string>) {
  try {
    await fetch(url);
    return; // уже запущен
  } catch {
    /* стартуем */
  }
  const log = openSync(join(tmpdir(), `bench-${cmd.replace(/\W/g, '')}-${(args[0] ?? '').replace(/\W/g, '')}.log`), 'w');
  const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', log, log] });
  kids.push(p);
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`не поднялся ${url}`);
}

function scripted(token: string, team: number, castleMap: number | undefined) {
  const s = io(`${BASE}/flock`, { auth: { token }, transports: ['websocket'], forceNew: true });
  socks.push(s);
  const join = () => s.emit('j', { skin: 0, mode: MODE, team, v: 2, castleMap });
  let world = 3200;
  let pos: { x: number; y: number } | null = null;
  s.on('w', (cfg: unknown) => {
    const w = (cfg as { world?: number })?.world;
    if (typeof w === 'number') world = w;
  });
  s.on('s', (buf: unknown) => {
    if (!CLUSTER) return;
    try {
      const st = decodeState(buf as Uint8Array);
      const me = st.cells.find((c) => c.pid === st.selfPid);
      if (me) pos = { x: me.x, y: me.y };
    } catch {
      /* не наш пакет */
    }
  });
  s.on('d', () => setTimeout(join, 2500));
  s.once('connect', join);
  let angle = Math.random() * 6;
  timers.push(
    setInterval(() => {
      if (CLUSTER && pos) {
        const to = Math.atan2(world / 2 - pos.y, world / 2 - pos.x);
        const dist = Math.hypot(world / 2 - pos.x, world / 2 - pos.y);
        angle = dist > 300 ? to + (Math.random() - 0.5) * 0.4 : to + 1.4 + (Math.random() - 0.5) * 1.5;
      } else if (Math.random() < 0.6) angle += (Math.random() - 0.5) * 1.2;
      s.emit('i', encodeInputPacked(angle, 1, Math.random() < 0.7 ? 2 : 0, 1.8));
    }, 100),
  );
}

const q = (o: number[], p: number) => {
  const s = [...o].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0;
};
type Metrics = { metrics: { name: string; value: number }[] };
const toMap = (m: Metrics) => Object.fromEntries(m.metrics.map((x) => [x.name, x.value])) as Record<string, number>;

async function main() {
  const users = await seed(HUMANS);
  await up(`${BASE}/`, 'node', ['dist/src/main.js'], BACKEND_DIR, {
    DATABASE_URL: DB, JWT_SECRET: SECRET, PORT: String(PORT), NO_COLOR: '1', DOTENV_CONFIG_PATH: '/dev/null', NODE_ENV: 'development', CORS_ORIGIN: FRONT,
  });
  await up(`${FRONT}/`, 'npx', ['next', 'start', '-p', String(FRONT_PORT)], WEB_DIR, {
    NEXT_PUBLIC_API_URL: BASE, NEXT_PUBLIC_WS_URL: BASE, NEXT_PUBLIC_USE_DIRECT_API: '1',
  });

  const castleMap = MODE === 'castles' ? 10 : undefined;
  // скриптовые игроки: сначала волки (2), чтобы браузер (овцы) не упёрся в дисбаланс
  for (let i = 1; i < HUMANS; i++) {
    scripted(users[i].token, i % 2 === 1 ? 2 : 1, castleMap);
    await sleep(450); // пачка входов с одного адреса упирается в лимит частоты входов
  }

  const port = 9700 + Math.floor(Math.random() * 200);
  const chrome = spawn(
    CHROME,
    ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ft-'))}`, '--no-first-run', '--disable-extensions', '--mute-audio', `--window-size=${view.w},${view.h}`, ...(process.env.BENCH_CHROME_FLAGS ? process.env.BENCH_CHROME_FLAGS.split(' ') : [])],
    { stdio: 'ignore' },
  );
  kids.push(chrome);
  const cdp = await connect(port);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Performance.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: view.w, height: view.h, deviceScaleFactor: view.dsf, mobile: view.mobile });
  if (view.mobile) {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    });
  }
  let wsBytes = 0;
  let wsFrames = 0;
  let wsOn = false;
  const wsBy = new Map<string, { n: number; b: number }>();
  (cdp as unknown as { ws: { on: (e: string, f: (raw: unknown) => void) => void } }).ws.on('message', (raw: unknown) => {
    const m = JSON.parse(String(raw));
    if (m.method === 'Network.webSocketFrameReceived' && wsOn) {
      const d: string = m.params.response.payloadData ?? '';
      const opcode = m.params.response.opcode; // 1 text, 2 binary (base64)
      const b = opcode === 2 ? Math.floor((d.length * 3) / 4) : d.length;
      wsBytes += b;
      wsFrames++;
      const ev = opcode === 1 ? (/^4[25][0-9-]*\/flock,\["([^"]+)"/.exec(d)?.[1] ?? 'other') : 'bin';
      const x = wsBy.get(ev) ?? { n: 0, b: 0 };
      x.n++;
      x.b += b;
      wsBy.set(ev, x);
    }
  });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      try {
        localStorage.setItem('christ_access_token', ${JSON.stringify(users[0].token)});
        localStorage.setItem('christapp:flock:whatsNew:${users[0].id}', '999');
        ${process.env.BENCH_SNOW === '0' ? "localStorage.setItem('christapp:snow', '0');" : ''}
      } catch (e) {}
      window.__ops = {};
      if (${process.env.BENCH_OPS === '1'}) {
        const P = CanvasRenderingContext2D.prototype;
        for (const k of ['fillRect','fill','stroke','drawImage','arc','ellipse','createRadialGradient','createLinearGradient','createPattern','fillText','save','clip','strokeRect','putImageData','getImageData','measureText','beginPath','setLineDash']) {
          const o = P[k]; P[k] = function () { window.__ops[k] = (window.__ops[k] || 0) + 1; if (k === 'drawImage' || k === 'fillRect') { const a = arguments; const w = k === 'fillRect' ? a[2] : (a.length >= 5 ? a[3] : 0), h = k === 'fillRect' ? a[3] : (a.length >= 5 ? a[4] : 0); window.__ops[k + 'Area'] = (window.__ops[k + 'Area'] || 0) + Math.abs(w * h); } return o.apply(this, arguments); };
        }
        const cv = HTMLCanvasElement.prototype; const gc = cv.getContext; cv.getContext = function () { window.__ops.getContext = (window.__ops.getContext || 0) + 1; return gc.apply(this, arguments); };
      }
      window.__b = { on: false, last: 0, frames: [], long: [], mut: 0, big: [], t0: 0 };
      const tick = (t) => { const b = window.__b; if (b.on) { if (b.last) { b.frames.push(t - b.last); if (t - b.last > 100) b.big.push([Math.round(t - b.t0), Math.round(t - b.last), b.mut, (window.__flockModel && window.__flockModel.castle ? window.__flockModel.castle.ph : -1)]); } b.last = t; } requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      try { new PerformanceObserver((l) => { if (window.__b.on) for (const e of l.getEntries()) window.__b.long.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { new MutationObserver((ms) => { if (window.__b.on) window.__b.mut += ms.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); });
    `,
  });
  await cdp.send('Page.navigate', { url: `${FRONT}/ru/games/flock?flockDebug=1&fps=1${DPR_URL ? `&dpr=${DPR_URL}` : ''}` });
  const waitFor = async (js: string, tries = 120) => {
    for (let i = 0; i < tries; i++) {
      if (await cdp.eval<boolean>(`(() => { ${js} })()`)) return true;
      await sleep(500);
    }
    return false;
  };
  const ok1 = await waitFor(`const b = document.querySelector('button[aria-label="Режимы"]'); if (!b || b.disabled) return false; b.click(); return true;`);
  const title = MODE === 'snow' ? 'Снежки' : 'Замки';
  const ok2 = await waitFor(`const b = [...document.querySelectorAll('[data-testid="flock-modes"] button')].find(x => x.textContent.includes('${title}') && !x.disabled); if (!b) return false; b.click(); return true;`);
  const lobbyId = MODE === 'snow' ? 'flock-snow-lobby' : 'flock-castles-lobby';
  const ok3 = await waitFor(`const s = document.querySelector('[data-testid="${lobbyId}"]'); if (!s) return false; const t = s.querySelector('button[aria-pressed]:not([disabled])'); if (!t) return false; if (t.getAttribute('aria-pressed') !== 'true') t.click(); return true;`);
  await sleep(600);
  const ok4 = await waitFor(`const s = document.querySelector('[data-testid="${lobbyId}"]'); if (!s) return false; const bs = [...s.querySelectorAll('button')].filter(x => x.textContent.trim() === 'Играть' && !x.disabled); const b = bs[bs.length-1]; if (!b) return false; b.click(); return true;`);
  if (!ok4) console.error('lobby buttons:', await cdp.eval<string>(`JSON.stringify([...document.querySelectorAll('[data-testid="${lobbyId}"] button')].map(b => [b.textContent.trim().slice(0,30), b.disabled]))`));
  console.error(`ui: modes=${ok1} mode=${ok2} team=${ok3} play=${ok4}`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  const playing = await waitFor(`const m = window.__flockModel; return !!(m && m.castle && m.castle.ph === 2);`, 120);
  console.error(`playing=${playing}`);
  await sleep(4000);
  const key = (code: string, down: boolean) =>
    cdp.send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code === 'KeyW' ? 'w' : 'f', windowsVirtualKeyCode: code === 'KeyW' ? 87 : 70 });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  await sleep(2500); // запуск профилировщика сам подвешивает главный поток на ~0,7 с: в замер это не берём
  await cdp.eval('window.__b.frames=[];window.__b.long=[];window.__b.mut=0;window.__b.last=0;window.__b.big=[];window.__b.t0=performance.now();window.__b.on=true;1');
  wsOn = true;
  await cdp.eval('window.__ops && (window.__ops = {}); 1');
  const m0 = toMap(await cdp.send<Metrics>('Performance.getMetrics'));
  const t0 = Date.now();
  for (let i = 0; Date.now() - t0 < SECONDS * 1000; i++) {
    let ang = i / 6;
    if (CLUSTER) {
      const a = await cdp.eval<number | null>(`(() => { const m = window.__flockModel; const c = m && m.ownCells && m.ownCells()[0]; if (!c) return null; const w = m.cfg.world / 2; const d = Math.hypot(w - c.x, w - c.y); const to = Math.atan2(w - c.y, w - c.x); return d > 300 ? to : to + 1.4; })()`);
      if (typeof a === 'number') ang = a;
    }
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: view.w / 2 + Math.cos(ang) * view.w * 0.35, y: view.h / 2 + Math.sin(ang) * view.h * 0.3 });
    if (i % 3 === 0) {
      await key('KeyF', true);
      await key('KeyW', true);
      await sleep(40);
      await key('KeyF', false);
      await key('KeyW', false);
    }
    await sleep(210);
  }
  const ops = await cdp.eval<Record<string, number>>('JSON.parse(JSON.stringify(window.__ops||{}))');
  const wall = (Date.now() - t0) / 1000;
  wsOn = false;
  const prof = await cdp.send<{
    profile: { nodes: { id: number; callFrame: { functionName: string; url: string } }[]; samples: number[]; timeDeltas: number[] };
  }>('Profiler.stop');
  const m1 = toMap(await cdp.send<Metrics>('Performance.getMetrics'));
  const b = (await cdp.eval<{ frames: number[]; long: number[]; mut: number; big: number[][] }>('JSON.parse(JSON.stringify(window.__b))'))!;
  const hud = await cdp.eval<string>(`(() => { const e = [...document.querySelectorAll('div')].find(d => /^FPS /.test(d.textContent || '') && d.children.length === 0); return e ? e.textContent : ''; })()`).catch(() => '');
  const byId = new Map(prof.profile.nodes.map((n) => [n.id, n]));
  const self = new Map<string, number>();
  const { samples, timeDeltas } = prof.profile;
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const n = byId.get(samples[i]);
    if (!n) continue;
    const f = n.callFrame;
    const file = (f.url.split('/').pop() ?? '').split('?')[0];
    const name = `${f.functionName || '(anon)'} ${file.replace(/\.[0-9a-f]{8,}\.js$/, '.js')}`;
    const dt = (timeDeltas[i] ?? 0) / 1000;
    total += dt;
    self.set(name, (self.get(name) ?? 0) + dt);
  }
  const top = [...self.entries()].sort((a, c) => c[1] - a[1]).slice(0, 30).map(([k, v]) => ({ fn: k, ms: Math.round(v), pct: Math.round((v / total) * 1000) / 10 }));
  // самый длинный непрерывный отрезок без простоя (главный поток занят) и чем он занят
  let runMs = 0, bestMs = 0, bestFrom = 0, from = 0;
  const idleIds = new Set(prof.profile.nodes.filter((n) => n.callFrame.functionName === '(idle)').map((n) => n.id));
  for (let i = 0; i < samples.length; i++) {
    const dt = (timeDeltas[i] ?? 0) / 1000;
    if (idleIds.has(samples[i])) {
      if (runMs > bestMs) { bestMs = runMs; bestFrom = from; }
      runMs = 0;
      from = i + 1;
    } else runMs += dt;
  }
  if (runMs > bestMs) { bestMs = runMs; bestFrom = from; }
  const worst = new Map<string, number>();
  for (let i = bestFrom, acc = 0; i < samples.length && acc < bestMs; i++) {
    const dt = (timeDeltas[i] ?? 0) / 1000;
    acc += dt;
    const f = byId.get(samples[i])?.callFrame;
    if (!f) continue;
    const k = `${f.functionName || '(anon)'} ${((f.url.split('/').pop() ?? '').split('?')[0]).replace(/\.[0-9a-f]{8,}\.js$/, '.js')}`;
    worst.set(k, (worst.get(k) ?? 0) + dt);
  }
  const worstTop = [...worst.entries()].sort((a, c) => c[1] - a[1]).slice(0, 12).map(([k, v]) => ({ fn: k, ms: Math.round(v) }));
  const idle = [...self.entries()].filter(([k]) => k.startsWith('(idle)')).reduce((a, [, v]) => a + v, 0);
  const fr = b.frames;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const res = {
    mode: MODE, cluster: CLUSTER, humans: HUMANS, profile: PROFILE, throttle: THROTTLE, dsf: view.dsf, dprUrl: DPR_URL || null, playing, seconds: Math.round(wall),
    fps: r1(fr.length / wall),
    frameAvgMs: r1(fr.reduce((a, x) => a + x, 0) / Math.max(1, fr.length)),
    frameP95Ms: r1(q(fr, 0.95)), frameP99Ms: r1(q(fr, 0.99)), frameMaxMs: r1(Math.max(0, ...fr)),
    framesOver33: fr.filter((x) => x > 33.4).length, framesOver50: fr.filter((x) => x > 50).length,
    longTasks: b.long.length, longTaskTotalMs: Math.round(b.long.reduce((a, x) => a + x, 0)), longTaskMaxMs: Math.round(Math.max(0, ...b.long)),
    domMutationsPerSec: Math.round(b.mut / wall),
    busyPct: r1(((m1.TaskDuration - m0.TaskDuration) / wall) * 100),
    scriptPct: r1(((m1.ScriptDuration - m0.ScriptDuration) / wall) * 100),
    layoutPct: r1(((m1.LayoutDuration - m0.LayoutDuration) / wall) * 100),
    stylePct: r1(((m1.RecalcStyleDuration - m0.RecalcStyleDuration) / wall) * 100),
    layoutsPerSec: Math.round((m1.LayoutCount - m0.LayoutCount) / wall), styleRecalcsPerSec: Math.round((m1.RecalcStyleCount - m0.RecalcStyleCount) / wall),
    heapMB: r1(m1.JSHeapUsedSize / 1e6), heapGrowMB: r1((m1.JSHeapUsedSize - m0.JSHeapUsedSize) / 1e6), domNodes: m1.Nodes,
    net: { KBs: r1(wsBytes / wall / 1024), framesPerSec: r1(wsFrames / wall), byEvent: Object.fromEntries([...wsBy.entries()].map(([k, v]) => [k, `${(v.b / wall).toFixed(0)}B/s ${(v.n / wall).toFixed(1)}/s`])) },
    opsPerFrame: Object.fromEntries(Object.entries(ops ?? {}).map(([k, v]) => [k, Math.round((v / Math.max(1, b.frames.length)) * (k.endsWith('Area') ? 0.001 : 1) * 10) / 10])), bigFrames: b.big, hud, worstBusyRunMs: Math.round(bestMs), worstBusyRunTop: worstTop, profileTotalMs: Math.round(total), idleMs: Math.round(idle), topSelf: top,
  };
  console.log(JSON.stringify(res, null, 1));
  if (OUT) writeFileSync(OUT, JSON.stringify(res, null, 1));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    for (const t of timers) clearInterval(t);
    for (const s of socks) s.disconnect();
    for (const k of kids) k.kill();
    setTimeout(() => process.exit(), 300);
  });
