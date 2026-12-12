/**
 * ИЗМЕРЕНИЕ командных режимов (не тест): FLOCK_PERF=1. Без реальных таймеров: арену шагаем вручную с поддельными часами
 * (100 мс на тик), поэтому 10 минут матча считаются за секунды. Печатает по каждому режиму/карте/числу людей:
 * время тика (avg/p95/p99/max), фазы (боты/мир/кодирование), байты на одного клиента по событиям, частоту пакетов,
 * рост кучи за матч (после gc), число GC.
 *   FLOCK_PERF=1 node --expose-gc node_modules/.bin/jest src/flock/flock.teamperf.spec.ts
 *   FLOCK_PERF_MIN=10 (минут матча), FLOCK_PERF_ONLY=snow15 (фильтр сценариев)
 */
import { PerformanceObserver, constants } from 'perf_hooks';
import { FlockManager } from './flock.manager';
import { FLOCK_CONFIG } from './flock.config';

const ON = process.env.FLOCK_PERF === '1';
const MIN = Number(process.env.FLOCK_PERF_MIN ?? 3);
const ONLY = process.env.FLOCK_PERF_ONLY;
const pct = (a: number[], p: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

type Scenario = { name: string; mode: 'snow' | 'castles'; map: number; humans: number };
const SCENARIOS: Scenario[] = [];
for (const h of [1, 6, 10]) SCENARIOS.push({ name: `snow15 h=${h}`, mode: 'snow', map: 15, humans: h });
for (const [m, nm] of [[10, 'terraces10'], [4, 'lake4'], [12, 'swamp12']] as const)
  for (const h of [1, 6, 12, 16]) SCENARIOS.push({ name: `${nm} h=${h}`, mode: 'castles', map: m, humans: h });

(ON ? describe : describe.skip)('flock team modes perf (FLOCK_PERF=1)', () => {
  jest.setTimeout(30 * 60_000);
  for (const sc of SCENARIOS) {
    if (ONLY && !sc.name.replace(/ h=.*/, '').includes(ONLY) && !sc.name.includes(ONLY)) continue;
    it(sc.name, () => {
      (FLOCK_CONFIG.teamMode as { mapIds: readonly number[] }).mapIds = [4, 10, 12];
      let clock = 1_000_000;
      const bytes = new Map<string, { n: number; b: number }>();
      const c0 = 'c0';
      const mgr = new FlockManager(
        (key, ev, payload) => {
          if (key !== c0) return;
          const b = payload instanceof Uint8Array ? payload.length : JSON.stringify(payload ?? null).length;
          const x = bytes.get(ev) ?? { n: 0, b: 0 };
          x.n++;
          x.b += b;
          bytes.set(ev, x);
        },
        mulberry(7),
        () => clock,
        {},
        { loadProbe: () => ({ loopP99Ms: 0, cpuPct: 0 }) },
      );
      for (let i = 0; i < sc.humans; i++) {
        const r = mgr.join(`c${i}`, `u${i}`, `P${i}`, 0, { mode: sc.mode, team: (i % 2) + 1, castleMap: sc.map });
        if (!r.ok) throw new Error(`join ${i}: ${r.error}`);
      }
      const arena = [...(mgr as unknown as { arenas: Map<number, ArenaLike> }).arenas.values()][0];
      expect(arena.mapId).toBe(sc.map);
      let gcN = 0;
      let gcMs = 0;
      const obs = new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          gcN++;
          gcMs += e.duration;
        }
      });
      obs.observe({ entryTypes: ['gc'] });
      const gc = (global as { gc?: () => void }).gc;
      gc?.();
      const heap0 = process.memoryUsage().heapUsed;
      const ticks: number[] = [];
      const think: number[] = [];
      const world: number[] = [];
      const enc: number[] = [];
      let packets = 0;
      let peakShots = 0;
      let playingTicks = 0;
      const total = MIN * 60 * 10;
      let lastPh = { think: 0, world: 0, encode: 0, send: 0 };
      const rng = mulberry(99);
      for (let t = 0; t < total; t++) {
        clock += 100;
        for (let i = 0; i < sc.humans; i++) {
          if (t % 2 === 0) mgr.input(`c${i}`, rng() * Math.PI * 2, 1, false, rng() < 0.7);
        }
        const a = process.hrtime.bigint();
        arena.step();
        const dt = Number(process.hrtime.bigint() - a) / 1e6;
        if (arena.castle?.phase === 2) {
          playingTicks++;
          ticks.push(dt);
          const ph = arena.phase;
          think.push(ph.think - lastPh.think);
          world.push(ph.world - lastPh.world);
          enc.push(ph.encode + ph.send - lastPh.encode - lastPh.send);
          peakShots = Math.max(peakShots, arena.world.snowShots?.length ?? 0);
        }
        lastPh = { ...arena.phase };
        packets = arena.packets;
      }
      gc?.();
      const heap1 = process.memoryUsage().heapUsed;
      obs.disconnect();
      const secs = (total * 100) / 1000;
      const bs = [...bytes.entries()].map(([k, v]) => `${k}:${(v.b / secs).toFixed(0)}B/s(${(v.n / secs).toFixed(1)}/s)`);
      const totalB = [...bytes.values()].reduce((a, v) => a + v.b, 0);
      const sState = bytes.get('s');
      const botsN = arena.bots?.size ?? 0;
      console.log(
        `[PERF] ${sc.name} | playingTicks=${playingTicks}/${total} bots=${botsN} | tick avg=${avg(ticks).toFixed(2)} p95=${pct(ticks, 0.95).toFixed(2)} p99=${pct(ticks, 0.99).toFixed(2)} max=${Math.max(0, ...ticks).toFixed(2)} ms (bud30%=30ms) | ` +
          `phases avg think=${avg(think).toFixed(2)} world=${avg(world).toFixed(2)} enc+send=${avg(enc).toFixed(2)} | ` +
          `client0 ${(totalB / secs / 1024).toFixed(1)} KB/s state avg=${sState ? (sState.b / sState.n).toFixed(0) : 0}B | by event: ${bs.join(' ')} | ` +
          `packets/tick(all clients)=${(packets / total).toFixed(1)} | heapΔ=${((heap1 - heap0) / 1e6).toFixed(1)}MB gc=${gcN}/${gcMs.toFixed(0)}ms`,
      );
      mgr.dispose();
    });
  }
});

type ArenaLike = {
  mapId: number;
  step(): void;
  phase: { think: number; world: number; encode: number; send: number };
  packets: number;
  bots?: Set<number>;
  castle?: { phase: number };
  world: { snowShots?: unknown[] };
};

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
void constants;
