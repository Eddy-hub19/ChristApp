import { describe, expect, it } from "vitest";
import { KingdomRoom } from "../../../../backend/src/kingdom/kingdom.room";
import { PRODUCTION_CAMPAIGN } from "../../../../backend/src/kingdom/kingdom.campaign";
import { BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE } from "../../../../backend/src/kingdom/kingdom.config";
import { KingdomWorld, type WelcomeMsg, type SnapshotMsg } from "./kingdomWorld";
import { SHIP, shipDeckLocal, insideRects, deckToWorld } from "./kingdomMap";
import { BERTH, NavTrack, angDiff } from "./kingdomNav";

/**
 * Сквозная проверка хода корабля: настоящая серверная комната (10 Hz) -> снапшоты с задержкой -> два клиентских мира (по 60 кадров/с).
 * Это не живая сессия с авторизацией, а то же серверное кодирование и тот же клиентский разбор, что в игре.
 */
const T0 = Date.parse("2030-01-01T00:00:00Z");

function makeRoom() {
  const base = new KingdomRoom(7, () => 0.1, "coop");
  base.addPlayer("a", "A", 0);
  base.addPlayer("b", "B", 1);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 36, mode: "coop" }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  r.addPlayer("a", "A", 0);
  r.addPlayer("b", "B", 1);
  r.setOnline("a", true);
  r.setOnline("b", true);
  r.ship.stage = 8;
  r.ship.launch = 2;
  (r.ship as unknown as { host: { touch(): void } }).host.touch();
  return r;
}

interface Client {
  uid: string;
  w: KingdomWorld;
  inbox: { at: number; snap?: SnapshotMsg; ex?: unknown }[];
}

function connect(r: KingdomRoom, uid: string, now: number): Client {
  const w = new KingdomWorld(r.welcome(uid) as unknown as WelcomeMsg, now);
  return { uid, w, inbox: [] };
}

/** Серверная комната и два клиента: общий цикл кадров (60/с) и тиков (10 Гц) с задержкой доставки. */
function simulate() {
  const r = makeRoom();
  const clients: Client[] = [];
  const held: Record<string, { ang: number; pw: number }> = {};
  const LAT = 70;
  let now = 0;
  let nextTick = 100;
  const frame = 1000 / 60;
  const jump = { nav: 0, pl: 0, at: "" };
  const prev: Record<string, { x: number; y: number }> = {};
  const prevNav = { x: BERTH.x, y: BERTH.y };
  const api = {
    r,
    clients,
    get now() {
      return now;
    },
    jump,
    connect() {
      clients.push(connect(r, "a", now), connect(r, "b", now));
    },
    press(i: number, ang: number, pw: number) {
      const uid = i ? "b" : "a";
      clients[i].w.setInput(ang, pw);
      r.setInput(uid, ang, pw);
      held[uid] = { ang, pw };
    },
    run(ms: number, each?: (t: number) => void) {
      const end = now + ms;
      for (; now < end; now += frame) {
        while (nextTick <= now) {
          if (nextTick % 200 === 0) for (const [uid, h] of Object.entries(held)) if (h.pw > 0) r.setInput(uid, h.ang, h.pw);
          r.step(100);
          const snap = r.snapshot();
          if (snap) for (const c of clients) c.inbox.push({ at: nextTick + LAT, snap: JSON.parse(JSON.stringify(snap)) });
          if (r.takeExDirty()) {
            const ex = JSON.parse(JSON.stringify(r.exView()));
            for (const c of clients) c.inbox.push({ at: nextTick + LAT, ex });
          }
          nextTick += 100;
        }
        for (const c of clients) {
          while (c.inbox.length && c.inbox[0].at <= now) {
            const m = c.inbox.shift()!;
            if (m.snap) c.w.applySnapshot(m.snap, now);
            if (m.ex) c.w.applyEx(m.ex as never, now);
          }
          c.w.update(now);
          for (const p of c.w.players) {
            if (!p?.online) continue;
            const key = `${c.uid}${p.slot}`;
            const q = prev[key];
            if (q) jump.pl = Math.max(jump.pl, Math.hypot(p.x - q.x, p.y - q.y));
            prev[key] = { x: p.x, y: p.y };
          }
        }
        const nv = clients[0].w.navNow;
        const dn = Math.hypot(nv.x - prevNav.x, nv.y - prevNav.y);
        if (dn > jump.nav) jump.at = `${Math.round(now)} dn=${dn.toFixed(2)} v=${nv.v.toFixed(1)} srvv=${r.nav.v.toFixed(1)}`;
        jump.nav = Math.max(jump.nav, dn);
        prevNav.x = nv.x;
        prevNav.y = nv.y;
        each?.(now);
      }
    },
  };
  return api;
}

describe("ход корабля: сервер -> клиент (настоящая серверная комната)", () => {
  const place = (r: KingdomRoom, i: number, v: number, u: number) => {
    const p = r.players[i];
    p.x = SHIP.berth.cx + v;
    p.y = SHIP.berth.y0 + u;
    p.pw = 0;
  };

  it("отход, плавание, второй игрок ходит по палубе: без рывков и расхождений", () => {
    const sim = simulate();
    const { r } = sim;
    place(r, 0, 0, 150);
    place(r, 1, -36, 212);
    expect(r.shipCmd("a", "helm")).toBe("ok");
    expect(r.shipCmd("a", "gw", 0)).toBe("ok");
    for (let i = 0; i < 20; i++) r.step(100);
    sim.connect();
    const [A, B] = [sim.clients[0].w, sim.clients[1].w];
    expect(A.ship.launch).toBe(2);
    expect(A.navNow.x).toBeCloseTo(BERTH.x, 0);
    let outside = 0;
    let deckDev = 0;
    let lag = 0;
    const check = () => {
      for (const c of sim.clients) {
        for (const p of c.w.players) {
          if (!p?.online || !p.deck) continue;
          const R = shipDeckLocal();
          // чужие сглаживаются по углам на пару единиц, свои - строго
          const ok = p.slot === c.w.you ? insideRects(p.lv, p.lu, R) : [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dy]) => insideRects(p.lv + dx, p.lu + dy, R));
          if (!ok) outside++;
          const [wx, wy] = deckToWorld(c.w.navNow.x, c.w.navNow.y, c.w.navNow.h, p.lv, p.lu);
          deckDev = Math.max(deckDev, Math.hypot(wx - p.x, wy - p.y));
        }
      }
      lag = Math.max(lag, Math.hypot(r.nav.x - A.navNow.x, r.nav.y - A.navNow.y));
    };
    sim.run(500, check);
    // «Отчалить»: трап уже поднят, автопилот отводит корабль от причала боком (без рывков), потом штурвал свободен
    expect(r.shipCmd("a", "cast")).toBe("ok");
    sim.run(22000, check);
    expect(r.nav.moored).toBe(false);
    expect(r.nav.docking).toBe(false);
    expect(r.shipCmd("a", "sail", 1)).toBe("ok");
    sim.run(800, check);
    sim.press(1, 1.0, 1);
    sim.run(2000, check);
    sim.press(0, 0.3, 1);
    sim.press(1, -2, 1);
    sim.run(3500, check);
    sim.press(1, 0, 0);
    sim.run(2000, check);
    sim.press(0, 0.3, 0);
    sim.run(1500, check);
    expect(r.nav.moored).toBe(false);
    expect(Math.hypot(r.nav.x - BERTH.x, r.nav.y - BERTH.y)).toBeGreaterThan(150);
    expect(sim.jump.nav).toBeLessThan(2);
    expect(sim.jump.pl).toBeLessThan(3.4);
    expect(deckDev).toBeLessThan(0.01);
    expect(outside).toBe(0);
    expect(lag).toBeLessThan(26);
    expect(A.players[0].deck && A.players[1].deck && B.players[0].deck && B.players[1].deck).toBe(true);
    expect(Math.hypot(A.players[1].x - B.players[1].x, A.players[1].y - B.players[1].y)).toBeLessThan(25);
    expect(Math.hypot(A.navNow.x - r.nav.x, A.navNow.y - r.nav.y)).toBeLessThan(16);
    expect(A.ship.nav.helm).toBe(0);
    expect(B.ship.nav.helm).toBe(0);
    // паруса и якорь у клиента совпадают с сервером
    expect(A.navNow.sK).toBeCloseTo(r.nav.sailK, 1);
    expect(A.ship.nav.sailWant).toBe(true);
  });

  it("причаливание и трап: игроки возвращаются в мир на тех же местах, трап ставится у причала, второй клиент видит то же", () => {
    const sim = simulate();
    const { r } = sim;
    place(r, 0, 0, 150);
    place(r, 1, -36, 212);
    r.shipCmd("a", "helm");
    r.shipCmd("a", "gw", 0);
    for (let i = 0; i < 20; i++) r.step(100);
    sim.connect();
    sim.run(300);
    expect(r.shipCmd("a", "cast")).toBe("ok");
    sim.run(22000);
    expect(sim.clients[1].w.players[1].deck).toBe(true);
    // корабль отошёл от причала и вернулся в зону подхода: паруса убраны, якорь поднят
    r.nav.x = BERTH.x - 190;
    r.nav.y = BERTH.y + 30;
    r.nav.h = BERTH.h + 0.5;
    r.nav.v = 0;
    r.nav.moving = true;
    sim.run(1500);
    expect(r.shipCmd("a", "dock")).toBe("ok");
    const before = sim.clients.map((c) => c.w.players.map((p) => [p.x, p.y]));
    sim.jump.pl = 0;
    sim.jump.nav = 0;
    sim.run(34000);
    expect(r.nav.moored).toBe(true);
    for (const c of sim.clients) {
      expect(c.w.ship.nav.moored).toBe(true);
      expect(c.w.players[0].deck || c.w.players[1].deck).toBe(false);
      expect(Math.hypot(c.w.navNow.x - BERTH.x, c.w.navNow.y - BERTH.y)).toBeLessThan(1);
    }
    // игроки остались на борту у причала: не телепортировались (сдвиг только вместе с кораблём)
    expect(sim.jump.pl).toBeLessThan(3.4);
    expect(sim.jump.nav).toBeLessThan(2);
    void before;
    // клиент и сервер сходятся в положении игроков
    for (const c of sim.clients) for (const p of c.w.players) expect(Math.hypot(p.x - r.players[p.slot].x, p.y - r.players[p.slot].y)).toBeLessThan(6);
    // трап: клиент видит новое состояние и может ходить по нему только после опускания
    // трап опускается сам, как только корабль встал
    expect(r.nav.gwWant).toBe(true);
    sim.run(2500);
    for (const c of sim.clients) {
      expect(c.w.ship.nav.gwDown).toBe(true);
      expect(c.w.navNow.gK).toBeCloseTo(1, 1);
    }
  });

  it("швартовка с юга носом на север: автопилот сам разворачивает и идёт кормой, оба клиента видят те же этапы, швартовы и трап", () => {
    const sim = simulate();
    const { r } = sim;
    place(r, 0, 0, 150);
    place(r, 1, -36, 212);
    r.shipCmd("a", "helm");
    r.shipCmd("a", "gw", 0);
    for (let i = 0; i < 20; i++) r.step(100);
    sim.connect();
    sim.run(300);
    expect(r.shipCmd("a", "cast")).toBe("ok");
    sim.run(22000);
    // вышли на малый ход к точке южнее причала, носом на север
    r.nav.x = BERTH.x - 300;
    r.nav.y = BERTH.y + 250;
    r.nav.h = -Math.PI / 2;
    r.nav.v = 0;
    r.nav.moving = true;
    sim.run(1500);
    sim.jump.nav = 0;
    sim.jump.pl = 0;
    const phases = new Set<number>();
    expect(r.shipCmd("a", "dock")).toBe("ok");
    sim.run(60000, () => {
      for (const c of sim.clients) phases.add(c.w.ship.nav.phase);
    });
    expect(r.nav.moored).toBe(true);
    expect(phases.has(1) && phases.has(2)).toBe(true);
    for (const c of sim.clients) {
      expect(c.w.ship.nav.moored).toBe(true);
      expect(c.w.ship.nav.phase).toBe(0);
      expect(c.w.ship.nav.gwDown).toBe(true);
    }
    expect(sim.jump.nav).toBeLessThan(2);
    expect(sim.jump.pl).toBeLessThan(3.4);
  });

  it("отключение капитана и переподключение: штурвал свободен, новый клиент видит корабль на ходу без скачков", () => {
    const sim = simulate();
    const { r } = sim;
    place(r, 0, 0, 150);
    place(r, 1, -36, 212);
    r.shipCmd("a", "helm");
    r.shipCmd("a", "gw", 0);
    for (let i = 0; i < 20; i++) r.step(100);
    sim.connect();
    sim.run(300);
    r.shipCmd("a", "cast");
    sim.run(22000);
    r.shipCmd("a", "sail", 1);
    sim.run(4000);
    r.setOnline("a", false);
    sim.run(500);
    expect(r.nav.helm).toBe(-1);
    expect(sim.clients[1].w.ship.nav.helm).toBe(-1);
    // капитан вернулся: приветствие даёт корабль, где он сейчас, и игрока на палубе
    r.setOnline("a", true);
    const w2 = new KingdomWorld(r.welcome("a") as unknown as WelcomeMsg, sim.now);
    expect(w2.ship.launch).toBe(2);
    expect(w2.ship.nav.moored).toBe(false);
    expect(Math.hypot(w2.navNow.x - r.nav.x, w2.navNow.y - r.nav.y)).toBeLessThan(3);
    expect(w2.players[1].deck).toBe(true);
  });
});

describe("трек хода", () => {
  it("курс интерполируется через ±π без разворота, неизменный ход не дёргается", () => {
    const t = new NavTrack();
    t.push(0, [0, 0, 3100, 0, 0, 0, 100, 0, 0, 0]);
    t.push(100, [0, 0, -3100, 0, 0, 0, 100, 0, 0, 0]);
    t.at(50);
    expect(Math.abs(Math.abs(t.r.h) - Math.PI)).toBeLessThan(0.1);
    for (let i = 0; i < 5; i++) t.push(200 + i * 100, [10, 20, 500, 400, 0, 0, 100, 1, 0, 100]);
    t.at(1e9);
    expect(t.r.x).toBe(10);
  });
});
