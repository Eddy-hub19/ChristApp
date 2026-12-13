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

  it("чужая овечка плавно идёт к точке снапшота за интервал тика", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.applySnapshot({ t: 1, p: [[1, SPAWN.x + 150, SPAWN.y, 0, 1, 1, "", 0]], w: [] }, 1000);
    w.update(1050);
    const mid = w.players[1].x;
    expect(mid).toBeGreaterThan(SPAWN.x + 50);
    expect(mid).toBeLessThan(SPAWN.x + 150);
    w.update(1100);
    expect(w.players[1].x).toBeCloseTo(SPAWN.x + 150, 0);
  });

  it("своя овечка двигается сразу по вводу (предсказание), сервер не откатывает при движении", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.setInput(0, 1);
    for (let t = 16; t <= 1000; t += 16) w.update(t);
    const x1 = w.me!.x;
    expect(x1).toBeGreaterThan(SPAWN.x + 100);
    w.applySnapshot({ t: 2, p: [[0, SPAWN.x + 90, SPAWN.y, 0, 1, 1, "", 0]], w: [] }, 1000);
    w.update(1016);
    expect(w.me!.x).toBeGreaterThan(x1 - 5);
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
});
