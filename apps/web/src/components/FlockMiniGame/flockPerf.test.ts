/**
 * ИЗМЕРЕНИЕ (не тест): включается FLOCK_PERF=1, по умолчанию пропускается.
 *   FLOCK_PERF=1 npx vitest run src/components/FlockMiniGame/flockPerf.test.ts
 * Сколько стоит «пачка» накопленных пакетов состояния, которая приходит разом после возврата из фона.
 */
import { describe, it } from "vitest";
import { FlockModel, type FlockCfg } from "./flockModel";
import type { DecodedState } from "./flockProtocol";

const cfg: FlockCfg = {
  pid: 1, arenaId: 1, world: 3200, chunk: 320, tickHz: 10, radiusK: 4.2,
  speed: { base: 330, exp: -0.18, min: 62, boost: 1.5 }, durations: { speed: 7000 }, magnetRadius: 340,
  view: { base: 400, perSqrtMass: 6.5, max: 1100 }, pauseMs: 60000, resumeToken: "0123456789abcdef0123456789abcdef",
  resumed: false, resumeFailed: false,
};

const OTHERS = 40;
const state = (tick: number): DecodedState => ({
  tick, alive: true, total: 300, selfPid: 1, effects: [], forgetChunks: [], chunks: [],
  foodEvents: Array.from({ length: 6 }, (_, i) => ({ op: i % 2, id: tick * 10 + i, x: 100 + i, y: 100, kind: 0 })),
  players: Array.from({ length: OTHERS + 1 }, (_, i) => ({ pid: i + 1, skin: i % 6, bot: i > 0, name: `P${i}` })),
  cells: Array.from({ length: OTHERS + 1 }, (_, i) => ({ id: i + 1, pid: i + 1, x: 500 + i * 30 + (tick % 100), y: 500 + i * 7, mass: 60 + i, fx: 0 })),
  thorns: [], blobs: [], bonuses: [], paused: [],
});

(process.env.FLOCK_PERF === "1" ? describe : describe.skip)("flock client perf (FLOCK_PERF=1)", () => {
  it("applyState: обычный поток и пачка после возврата из фона", () => {
    const m = new FlockModel(cfg);
    let t = 1000;
    const one: number[] = [];
    for (let i = 0; i < 200; i++) {
      t += 100;
      const a = performance.now();
      m.applyState(state(t), t);
      one.push(performance.now() - a);
      m.step(0.016, { angle: 0, power: 1 }, t);
    }
    const avg = one.reduce((a, b) => a + b, 0) / one.length;
    for (const secs of [30, 45, 60]) {
      const n = secs * 10;
      const m2 = new FlockModel(cfg);
      let tt = 1000;
      for (let i = 0; i < 20; i++) { tt += 100; m2.applyState(state(tt), tt); }
      const burstStart = tt;
      const a = performance.now();
      for (let i = 0; i < n; i++) { tt += 100; m2.applyState(state(tt), burstStart + 20); } // все пришли «одновременно»
      const burst = performance.now() - a;
      console.log(`applyState avg=${avg.toFixed(3)}ms | пачка ${secs}с = ${n} пакетов: ${burst.toFixed(1)}ms (x4-6 на телефоне ~ ${(burst * 5).toFixed(0)}ms одним куском основного потока)`);
    }
  });

  it("после пачки: насколько кадр отстаёт от свежих данных (renderT vs lastSrvT) и сколько кадров до нормы", () => {
    const m = new FlockModel(cfg);
    let local = 1000;
    let srv = 1000;
    // 20 с нормального потока: пакет каждые 100 мс, кадр каждые ~16 мс
    const feed = (ms: number, deliver: boolean) => {
      for (let t = 0; t < ms; t += 100) {
        srv += 100;
        local += 100;
        if (deliver) m.applyState(state(srv), local);
        for (let k = 0; k < 6; k++) m.step(0.016, { angle: 0, power: 1 }, local - 100 + k * 16);
      }
    };
    feed(5000, true);
    // фон 45 с: пакеты копятся (srv идёт, local идёт, но кадры и разбор стоят)
    const stale: number[] = [];
    for (let i = 0; i < 450; i++) { srv += 100; stale.push(srv); }
    local += 45_000;
    for (const t of stale) m.applyState(state(t), local); // пачка разом
    const lag = () => (m as unknown as { lastSrvT: number }).lastSrvT - ((m as unknown as { renderT: number | null }).renderT ?? 0);
    const out: string[] = [];
    // дальше обычный поток
    for (let i = 0; i < 40; i++) {
      srv += 100;
      local += 100;
      m.applyState(state(srv), local);
      for (let k = 0; k < 6; k++) m.step(0.016, { angle: 0, power: 1 }, local - 100 + k * 16);
      if (i % 5 === 0) out.push(`${i * 100}мс:${lag().toFixed(0)}`);
    }
    console.log("отставание отрисовки от свежих данных (мс) после пачки: " + out.join(" "));
  });
});
