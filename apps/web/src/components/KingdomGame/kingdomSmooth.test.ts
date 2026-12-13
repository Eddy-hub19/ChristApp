import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { SPAWN } from "./kingdomMap";

/**
 * Имитация сети: сервер 10 Hz, доставка с задержкой base + джиттер, клиент рисует 60 кадров/с.
 * Меряем визуальную плавность: рывки (кадры, где скорость сильно отличается от номинальной) и откаты назад.
 */
const SPEED = 120;
const welcome = (): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 1, cap: 12, speed: SPEED, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
  nodes: [], sites: [{ id: 0, have: {}, built: false }, { id: 1, have: {}, built: false }],
  snap: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0], [1, SPAWN.x, SPAWN.y + 200, 0, 0, 1, "", 0]],
  wolves: [],
});

function lcg(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export interface SmoothStats {
  remoteStallFrames: number;
  remoteMaxSpeedRatio: number;
  remoteSpeedCv: number;
  meBackSteps: number;
  meStopBackJump: number;
  meMaxJump: number;
}

export function simulate(base: number, jitter: number, seed = 1): SmoothStats {
  const rnd = lcg(seed);
  const w = new KingdomWorld(welcome(), 0);
  // сервер: игрок 0 (я) бежит по вводу, игрок 1 бежит по прямой
  const srv: { me: { x: number; y: number; ang: number; pw: number }; o: { x: number; y: number } } = { me: { x: SPAWN.x, y: SPAWN.y, ang: 0, pw: 0 }, o: { x: SPAWN.x, y: SPAWN.y + 200 } };
  type Msg = { at: number; fn: () => void };
  const queue: Msg[] = [];
  let lastAt = 0;
  const deliver = (sendAt: number, fn: () => void) => {
    const at = Math.max(lastAt, sendAt + base + rnd() * jitter); // TCP: порядок сохранён
    lastAt = at;
    queue.push({ at, fn });
  };
  const inputs: { at: number; ang: number; pw: number }[] = [
    { at: 500, ang: 0, pw: 1 },
    { at: 1800, ang: 0.6, pw: 1 },
    { at: 3000, ang: 1.5, pw: 1 },
    { at: 4200, ang: 1.5, pw: 0 },
  ];
  const pend: { at: number; ang: number; pw: number }[] = [];
  let tick = 0;
  let nextTick = 100;
  const remoteSpeeds: number[] = [];
  let remoteStall = 0;
  let remoteMax = 0;
  let meBack = 0;
  let meStopBack = 0;
  let meMax = 0;
  let prevR: { x: number; y: number } = { x: SPAWN.x, y: SPAWN.y + 200 };
  let prevM: { x: number; y: number } = { x: SPAWN.x, y: SPAWN.y };
  let prevDir = { x: 0, y: 0 };
  const stopAt = 4200;
  const frame = 1000 / 60;
  for (let now = frame; now < 6500; now += frame) {
    // джиттер кадров (Safari/телефон)
    const tNow = now;
    for (const i of inputs) {
      if (i.at <= tNow && !(i as { sent?: boolean }).sent) {
        (i as { sent?: boolean }).sent = true;
        w.setInput(i.ang, i.pw);
        pend.push({ at: i.at + base / 2 + rnd() * jitter * 0.5, ang: i.ang, pw: i.pw });
      }
    }
    while (nextTick <= tNow) {
      for (let k = pend.length - 1; k >= 0; k--) {
        if (pend[k].at <= nextTick) {
          srv.me.ang = pend[k].ang;
          srv.me.pw = pend[k].pw;
          pend.splice(k, 1);
        }
      }
      if (srv.me.pw > 0) {
        srv.me.x += Math.cos(srv.me.ang) * SPEED * 0.1;
        srv.me.y += Math.sin(srv.me.ang) * SPEED * 0.1;
      }
      if (nextTick >= 800 && nextTick < 5200) {
        srv.o.x += SPEED * 0.1 * Math.cos(0.4);
        srv.o.y += SPEED * 0.1 * Math.sin(0.4);
      }
      tick++;
      const mv = srv.me.pw > 0 ? 1 : 0;
      const ov = nextTick >= 800 && nextTick < 5200 ? 1 : 0;
      const snap = {
        t: tick,
        p: [
          [0, Math.round(srv.me.x), Math.round(srv.me.y), Math.round(((srv.me.ang * 180) / Math.PI + 360) % 360), mv, 1, "", 0],
          [1, Math.round(srv.o.x), Math.round(srv.o.y), 23, ov, 1, "", 0],
        ] as (string | number)[][],
        w: [],
      };
      deliver(nextTick, () => w.applySnapshot(snap, simNow));
      nextTick += 100;
    }
    while (queue.length && queue[0].at <= tNow) {
      simNow = queue[0].at;
      queue.shift()!.fn();
    }
    simNow = tNow;
    w.update(tNow);
    const r = w.players[1];
    const m = w.players[0];
    if (tNow > 1500 && tNow < 5000) {
      const d = Math.hypot(r.x - prevR.x, r.y - prevR.y);
      const nominal = (SPEED * frame) / 1000;
      remoteSpeeds.push(d / nominal);
      if (d < nominal * 0.3) remoteStall++;
      remoteMax = Math.max(remoteMax, d / nominal);
    }
    const dm = { x: m.x - prevM.x, y: m.y - prevM.y };
    const dl = Math.hypot(dm.x, dm.y);
    if (tNow > 600) {
      if (tNow < stopAt && prevDir.x * dm.x + prevDir.y * dm.y < -0.01) meBack++;
      if (tNow >= stopAt && tNow < stopAt + 1500 && prevDir.x * dm.x + prevDir.y * dm.y < -0.01) meStopBack = Math.max(meStopBack, dl);
      meMax = Math.max(meMax, dl / ((SPEED * frame) / 1000));
    }
    if (dl > 0.01) prevDir = dm;
    prevR = { x: r.x, y: r.y };
    prevM = { x: m.x, y: m.y };
  }
  const mean = remoteSpeeds.reduce((a, b) => a + b, 0) / remoteSpeeds.length;
  const cv = Math.sqrt(remoteSpeeds.reduce((a, b) => a + (b - mean) ** 2, 0) / remoteSpeeds.length) / mean;
  return { remoteStallFrames: remoteStall, remoteMaxSpeedRatio: remoteMax, remoteSpeedCv: cv, meBackSteps: meBack, meStopBackJump: meStopBack, meMaxJump: meMax };
}
let simNow = 0;

describe("плавность при задержке сети", () => {
  for (const [base, jit] of [[25, 10], [50, 30], [100, 60], [200, 80]] as [number, number][]) {
    it(`задержка ${base}+${jit} мс`, () => {
      const s = simulate(base, jit);
      process.stdout.write(`lat ${base}+${jit} ` + JSON.stringify({ ...s, remoteSpeedCv: +s.remoteSpeedCv.toFixed(3), remoteMaxSpeedRatio: +s.remoteMaxSpeedRatio.toFixed(2), meStopBackJump: +s.meStopBackJump.toFixed(2), meMaxJump: +s.meMaxJump.toFixed(2) }) + "\n");
      // до исправления: стоянки 9-16 кадров, скачки скорости до 1.8x, CV 0.27-0.40, откат своей овечки при остановке 5-125 ед.
      expect(s.remoteStallFrames).toBe(0);
      expect(s.remoteMaxSpeedRatio).toBeLessThan(1.3);
      expect(s.remoteSpeedCv).toBeLessThan(0.1);
      expect(s.meStopBackJump).toBeLessThan(2);
      expect(s.meMaxJump).toBeLessThan(1.5);
    });
  }
});
