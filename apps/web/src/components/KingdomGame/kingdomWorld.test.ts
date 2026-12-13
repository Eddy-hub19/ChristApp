import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { SPAWN } from "./kingdomMap";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 1, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
  nodes: [], sites: [{ id: 0, have: { wood: 2 }, built: false }, { id: 1, have: {}, built: false }],
  snap: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0], [1, SPAWN.x + 50, SPAWN.y, 0, 0, 1, "", 0]],
  wolves: [], ...over,
});

describe("KingdomWorld", () => {
  it("welcome: карта по seed + изменения узлов и площадок (wood -> w)", () => {
    const w = new KingdomWorld(welcome({ nodes: [[3, 2]] }), 0);
    expect(w.map.nodes.length).toBe(121);
    expect(w.res[3]).toBe(2);
    expect(w.sites[0].have.w).toBe(2);
  });

  it("чужая овечка идёт плавно по шкале серверных тиков (с задержкой показа), без скачков и стоянок", () => {
    const w = new KingdomWorld(welcome(), 0);
    let prev = w.players[1].x;
    let maxStep = 0;
    let t = 0;
    for (let now = 16; now <= 2000; now += 16) {
      // сервер шлёт каждые 100 мс, овечка бежит 120 ед/с вправо, доставка с джиттером 0-40 мс
      while ((t + 1) * 100 + ((t * 37) % 40) <= now) {
        t++;
        w.applySnapshot({ t, p: [[1, Math.round(SPAWN.x + 50 + 12 * t), SPAWN.y, 0, 1, 1, "", 0]], w: [] }, now);
      }
      w.update(now);
      const x = w.players[1].x;
      if (now > 600) maxStep = Math.max(maxStep, x - prev);
      expect(x).toBeGreaterThanOrEqual(prev - 1e-6);
      prev = x;
    }
    // номинал 120*0.016 = 1.9 ед/кадр: допускаем не больше ~1.5x
    expect(maxStep).toBeLessThan(3);
    expect(w.players[1].x).toBeGreaterThan(SPAWN.x + 50 + 12 * 12);
  });

  it("устаревший или повторный снапшот не откатывает позиции", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.applySnapshot({ t: 5, p: [[1, SPAWN.x + 100, SPAWN.y, 0, 0, 1, "", 0]], w: [] }, 500);
    w.applySnapshot({ t: 4, p: [[1, SPAWN.x + 10, SPAWN.y, 0, 0, 1, "", 0]], w: [] }, 510);
    for (let now = 520; now < 1500; now += 16) w.update(now);
    expect(w.players[1].x).toBeCloseTo(SPAWN.x + 100, 0);
  });

  it("своя овечка двигается сразу по вводу, сервер не откатывает; после стопа плавно сходится без скачка назад", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.setInput(0, 1);
    w.update(16);
    expect(w.me!.x).toBeGreaterThan(SPAWN.x); // реакция в первом же кадре, без ответа сервера
    for (let t = 32; t <= 1000; t += 16) {
      w.update(t);
      if (t === 304) w.applySnapshot({ t: 3, p: [[0, SPAWN.x + 20, SPAWN.y, 0, 1, 1, "", 0]], w: [] }, t);
    }
    const x1 = w.me!.x;
    expect(x1).toBeGreaterThan(SPAWN.x + 100);
    w.setInput(0, 0);
    let prev = x1;
    w.applySnapshot({ t: 12, p: [[0, x1 + 12, SPAWN.y, 0, 0, 1, "", 0]], w: [] }, 1010);
    for (let t = 1016; t <= 1500; t += 16) {
      w.update(t);
      expect(w.me!.x).toBeGreaterThanOrEqual(prev - 1e-6); // никакого отката назад
      prev = w.me!.x;
    }
    expect(w.me!.x).toBeCloseTo(x1 + 12, 0);
  });

  it("большое расхождение (укус/телепорт) прикрепляет к серверу", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.applySnapshot({ t: 2, p: [[0, SPAWN.x + 400, SPAWN.y, 0, 0, 1, "", 0]], w: [] }, 100);
    expect(w.me!.x).toBe(SPAWN.x + 400);
  });

  it("события: удар по дереву, сдача, постройка с уведомлением, смерть волка", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    w.applySnapshot({ t: 1, p: [], w: [[7, 100, 100, 4]], e: [["h", 0, 5, 3], ["d", 0, 0, "w"], ["B", 0], ["C", 2]] }, 10);
    expect(w.res[5]).toBe(3);
    expect(w.sites[0].built).toBe(true);
    expect(w.chapter).toBe(2);
    expect(notes).toEqual(["built", "territory", "chapter"]);
    expect(w.wolves.size).toBe(1);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["k", 7, 1]] }, 20);
    expect(w.wolves.size).toBe(0);
    expect(notes).toContain("wolfDown");
  });

  it("эффекты ограничены и стареют", () => {
    const w = new KingdomWorld(welcome(), 0);
    for (let i = 0; i < 100; i++) w.applySnapshot({ t: i, p: [], w: [], e: [["h", 0, 1, 2]] }, i);
    expect(w.fx.length).toBeLessThanOrEqual(140);
    w.update(5000);
    expect(w.fx.length).toBe(0);
  });

  it("setInput сообщает об изменении только при заметной разнице", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(w.setInput(1, 1)).toBe(true);
    expect(w.setInput(1.01, 1)).toBe(false);
    expect(w.setInput(2, 1)).toBe(true);
    expect(w.setInput(2, 0)).toBe(true);
  });

  it("главы 2-6: событие C открывает территорию, расширяет ходьбу и шлёт заметки", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    expect(w.territoryOpen(1)).toBe(false);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["C", 2]] }, 100);
    expect(w.chapter).toBe(2);
    expect(w.territoryOpen(1)).toBe(true);
    expect(notes).toContain("territory");
    expect(notes).toContain("chapter");
  });

  it("события U/P/S: уровень, запас, счётчики целей", () => {
    const w = new KingdomWorld(welcome({ chapter: 3 }), 0);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["B", 4], ["P", 4, 3], ["U", 4, 2], ["S", 1, 2, 12, 0, 0, 0]] }, 100);
    expect(w.sites[4].built).toBe(true);
    expect(w.sites[4].stock).toBe(3);
    expect(w.sites[4].level).toBe(2);
    expect(w.goalProgress({ kind: "gather", res: "f", need: 10 })).toEqual({ have: 10, need: 10, done: true });
  });

  it("старое сохранение (без level/stock/stats) читается", () => {
    const w = new KingdomWorld(welcome({ stats: undefined }), 0);
    expect(w.sites[0].level).toBe(1);
    expect(w.stats.kills).toBe(0);
  });

  it("меч: свой замах сразу и с перезарядкой; событие z показывает чужой замах", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(w.swing(1000)).toBe(true);
    expect(w.swing(1200)).toBe(false);
    expect(w.swing(1500)).toBe(true);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["z", 1, 1.5]] }, 2000);
    expect(w.players[1].swingAt).toBe(2000);
    expect(w.players[1].swingAng).toBe(1.5);
  });

  it("соло: стоимость и цели главы уменьшены, claimed читается из welcome", () => {
    const w = new KingdomWorld(welcome({ mode: "solo", claimed: [1, 2], chapter: 3 }), 0);
    expect(w.solo).toBe(true);
    expect(w.claimed.has(2)).toBe(true);
    expect(w.costOf(4)).toEqual([["w", 9], ["s", 3]]);
    expect(w.goalProgress({ kind: "gather", res: "f", need: 10 }).need).toBe(6);
    expect(new KingdomWorld(welcome(), 0).solo).toBe(false);
  });

  it("меч можно убрать и достать: без меча замаха нет, локальный выбор главнее ответа сервера", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(w.me!.armed).toBe(true);
    expect(w.toggleArmed(1000)).toBe(false);
    expect(w.swing(2000)).toBe(false);
    w.update(1100);
    w.applySnapshot({ t: 1, p: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0, 1]], w: [] }, 1100);
    expect(w.me!.armed).toBe(false); // сервер ещё не успел
    w.update(2500);
    w.applySnapshot({ t: 2, p: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0, 0]], w: [] }, 2500);
    expect(w.me!.armed).toBe(false);
    w.applySnapshot({ t: 3, p: [[1, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0, 0]], w: [] }, 2600);
    expect(w.players[1].armed).toBe(false);
  });

  it("здоровье: hp из строки игрока, смерть и возрождение событиями, мёртвая не двигается", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    expect(w.me!.hp).toBe(10);
    w.applySnapshot({ t: 1, p: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0, 1, 7]], w: [] }, 100);
    expect(w.me!.hp).toBe(7);
    w.applySnapshot({ t: 2, p: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0, 1, 0]], w: [], e: [["D", 0]] }, 200);
    expect(w.me!.hp).toBe(0);
    w.setInput(0, 1);
    for (let t = 216; t < 800; t += 16) w.update(t);
    expect(w.me!.x).toBeCloseTo(SPAWN.x, 0);
    w.applySnapshot({ t: 3, p: [[0, SPAWN.x - 40, SPAWN.y, 0, 0, 1, "", 0, 1, 10]], w: [], e: [["R", 0]] }, 900);
    expect(w.me!.hp).toBe(10);
    expect(notes).toEqual(["died", "respawn"]);
  });
});
