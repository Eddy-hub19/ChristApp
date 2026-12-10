/**
 * ИЗМЕРЕНИЕ (не тест): FLOCK_PERF=1. Настоящий FlockGateway + FlockManager, режим «Снежки» (snow): 6 людей (3+3) жмут бросок
 * непрерывно + боты. Меряет длительность тика, сообщения/байты в секунду на клиента по событиям и пишет запись рассылки
 * одному клиенту (welcome + все события) в файл FLOCK_CAPTURE - её проигрывает браузерный стенд.
 *   FLOCK_PERF=1 FLOCK_CAPTURE=/path/cap.json npx jest src/flock/flock.snowperf.spec.ts
 */
import { writeFileSync } from 'fs';
import { FlockGateway } from './flock.gateway';
import { FESTIVE_SKIN_IDS } from './flock.config';

const ON = process.env.FLOCK_PERF === '1';
const pct = (a: number[], p: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

(ON ? describe : describe.skip)('snowfight perf', () => {
  jest.setTimeout(120_000);
  it('матч со снежками: тик, трафик, запись', async () => {
    const socks = new Map<string, { events: { t: number; ev: string; payload: unknown; bytes: number }[] }>();
    const mkSock = (id: string) => {
      const rec = { events: [] as { t: number; ev: string; payload: unknown; bytes: number }[] };
      socks.set(id, rec);
      const t0 = Date.now();
      const size = (p: unknown) => (p instanceof Uint8Array ? p.length : JSON.stringify(p ?? null).length);
      const push = (ev: string, payload: unknown): void => {
        rec.events.push({ t: Date.now() - t0, ev, payload, bytes: size(payload) });
      };
      return { id, connected: true, data: { userId: `u-${id}`, name: `P${id}` }, emit: push, volatile: { emit: push }, conn: {}, disconnect() {} };
    };
    const friends = { friendIds: async () => new Set<string>(), peekFriendIds: () => new Set<string>(), onChange: () => () => undefined };
    const daily = { onStreakChange() {}, streakHolder: null, recordMass() {} };
    const noop = {} as never;
    const rubies = { rememberSelectedSkin: async () => undefined, selectedSkinOf: async () => 0, canUseSkin: async () => true, resolveArtifact: async () => 0, recordRun: async () => undefined } as never;
    const gw = new FlockGateway(noop, noop, rubies, daily as never, { credit: async () => [] } as never, { credit() {} } as never, friends as never);
    const clients = new Map<string, ReturnType<typeof mkSock>>();
    (gw as unknown as { ns: unknown }).ns = { sockets: { get: (k: string) => clients.get(k) } };
    const mgr = (gw as unknown as { manager: { input: (...a: unknown[]) => void; _arena: (n: number) => { step: () => void }; dispose: () => void; stats: () => { hz: number; bots: number; humans: number }[] } }).manager;

    const welcomes = new Map<string, unknown>();
    for (let i = 0; i < 6; i++) {
      const c = mkSock(`c${i}`);
      clients.set(c.id, c);
      const origEmit = c.emit;
      c.emit = (ev: string, payload: unknown) => {
        if (ev === 'w') welcomes.set(c.id, payload);
        origEmit(ev, payload);
      };
      await gw.join(c as never, { mode: 'snow', team: (i % 2) + 1, skin: FESTIVE_SKIN_IDS[i % FESTIVE_SKIN_IDS.length], v: 2 });
    }
    expect(welcomes.size).toBe(6);
    const arena = mgr._arena(1) ?? mgr._arena(2) ?? mgr._arena(3)!;
    const ticks: number[] = [];
    const origStep = arena.step.bind(arena);
    arena.step = () => {
      const a = process.hrtime.bigint();
      origStep();
      ticks.push(Number(process.hrtime.bigint() - a) / 1e6);
    };
    const mem0 = process.memoryUsage().heapUsed;
    // 6 людей бросают непрерывно в разные стороны
    const shooters = setInterval(() => {
      for (let i = 0; i < 6; i++) mgr.input(`c${i}`, (i % 2 ? Math.PI : 0) + Math.sin(Date.now() / 700 + i) * 0.6, 1, false, true);
    }, 100);
    const SECS = Number(process.env.FLOCK_PERF_SECS ?? 40);
    await new Promise((r) => setTimeout(r, SECS * 1000));
    clearInterval(shooters);

    const rec = socks.get('c0')!;
    const by = new Map<string, { n: number; b: number }>();
    for (const e of rec.events) {
      const x = by.get(e.ev) ?? { n: 0, b: 0 };
      x.n++;
      x.b += e.bytes;
      by.set(e.ev, x);
    }
    const dur = (rec.events[rec.events.length - 1]?.t ?? 1) / 1000;
    const total = [...by.values()].reduce((a, v) => ({ n: a.n + v.n, b: a.b + v.b }), { n: 0, b: 0 });
    console.log(
      `TICKS n=${ticks.length} avg=${(ticks.reduce((a, b) => a + b, 0) / ticks.length).toFixed(2)}ms p95=${pct(ticks, 0.95).toFixed(2)} max=${Math.max(...ticks).toFixed(2)} | stats=${JSON.stringify(mgr.stats()[0])}\n` +
        `TRAFFIC one client over ${dur.toFixed(0)}s: ${(total.n / dur).toFixed(1)} msg/s, ${(total.b / dur / 1000).toFixed(2)} KB/s\n` +
        [...by].map(([k, v]) => `  ${k}: ${(v.n / dur).toFixed(1)}/s ${(v.b / v.n).toFixed(0)}B avg`).join('\n') +
        `\nheap delta ${((process.memoryUsage().heapUsed - mem0) / 1e6).toFixed(1)}MB`,
    );
    if (process.env.FLOCK_CAPTURE) {
      const enc = (p: unknown) => (p instanceof Uint8Array || Buffer.isBuffer(p) ? { b64: Buffer.from(p as Uint8Array).toString('base64') } : { json: p });
      writeFileSync(process.env.FLOCK_CAPTURE, JSON.stringify({ welcome: welcomes.get('c0'), events: rec.events.map((e) => ({ t: e.t, ev: e.ev, ...enc(e.payload) })) }));
    }
    mgr.dispose();
  });
});
