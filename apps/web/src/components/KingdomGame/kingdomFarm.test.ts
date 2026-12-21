import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { FARM_MS, bedWants, nearOpenBed, pickBed } from "./kingdomFarm";
import { GARDEN, GARDEN_SITE, bedPos } from "./kingdomMap";

const welcome = (carry = "", level = 4, at = bedPos(0)): WelcomeMsg =>
  ({
    v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 24, cap: 12, speed: 120, code: "ABC234",
    players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
    nodes: [], sites: [{ id: GARDEN_SITE, have: {}, built: true, level }],
    snap: [[0, at.x, at.y + 8, 0, 0, 10, carry, 0], [1, at.x + 400, at.y, 0, 0, 10, "", 0]],
    wolves: [], gt: 7,
  }) as unknown as WelcomeMsg;

const world = (carry = "", level = 4) => {
  const w = new KingdomWorld(welcome(carry, level), 0);
  for (const p of w.players) p.online = true;
  return w;
};

describe("farm: выбор грядки", () => {
  const beds = Array.from({ length: 36 }, () => ({ c: 0, soil: 0 }));
  const base = { x: bedPos(0).x, y: bedPos(0).y + 8, open: 12, beds, stage: () => 0, wetLeft: () => 0, pending: new Map<number, number>(), now: 1000 };

  it("каждому инструменту нужна своя грядка", () => {
    expect(bedWants(1, { c: 0, soil: 0 }, 0, 0)).toBe(true);
    expect(bedWants(1, { c: 0, soil: 1 }, 0, 0)).toBe(false);
    expect(bedWants(2, { c: 0, soil: 1 }, 0, 0)).toBe(true);
    expect(bedWants(2, { c: 1, soil: 1 }, 1, 0)).toBe(false);
    expect(bedWants(3, { c: 1, soil: 1 }, 2, 0)).toBe(true);
    expect(bedWants(3, { c: 1, soil: 1 }, 2, GARDEN.wetMs)).toBe(false);
    expect(bedWants(3, { c: 1, soil: 1 }, 4, 0)).toBe(false);
    expect(bedWants(4, { c: 1, soil: 1 }, 4, 0)).toBe(true);
    expect(bedWants(4, { c: 1, soil: 1 }, 3, 0)).toBe(false);
  });

  it("берёт ближайшую подходящую грядку в радиусе и пропускает ожидающие ответа", () => {
    expect(pickBed(1, base)).toBe(0);
    expect(pickBed(1, { ...base, pending: new Map([[0, 5000]]) })).toBe(1);
    expect(pickBed(1, { ...base, pending: new Map([[0, 500]]) })).toBe(0);
    expect(pickBed(1, { ...base, x: 50, y: 50 })).toBe(-1);
    expect(pickBed(4, base)).toBe(-1);
  });

  it("закрытые уровнем грядки не трогаются", () => {
    const west = bedPos(20);
    expect(pickBed(1, { ...base, x: west.x, y: west.y + 8, open: 12 })).toBe(-1);
    expect(pickBed(1, { ...base, x: west.x, y: west.y + 8, open: 24 })).toBe(20);
  });

  it("рядом с грядками учитывает уровень", () => {
    const w = bedPos(30);
    expect(nearOpenBed(w.x, w.y, 4)).toBe(true);
    expect(nearOpenBed(w.x, w.y, 1)).toBe(false);
  });
});

describe("farm: удержание кнопки в мире", () => {
  it("мотыга идёт по грядкам с паузой, одну грядку повторно не трогает, ответ сервера снимает ожидание", () => {
    const w = world();
    w.farmEquip(1);
    expect(w.farmTick(100)).toBeNull();
    w.farmHold(true);
    const a = w.farmTick(100);
    expect(a).toEqual({ op: "T", idx: 0 });
    expect(w.farmTick(100 + FARM_MS - 10)).toBeNull();
    const b = w.farmTick(100 + FARM_MS);
    expect(b?.op).toBe("T");
    expect(b?.idx).not.toBe(0);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["Gb", 0, 0, 1, 0, 0]] } as never, 200);
    expect(w.farm.hold).toBe(true);
  });

  it("без семян, воды и мотыги действие не уходит и показывается причина", () => {
    const w = world();
    w.beds[0] = { c: 0, soil: 1, g: 0, u: 0, w: 0 };
    w.farmEquip(2);
    w.farmHold(true);
    expect(w.farmTick(100)).toBeNull();
    expect(w.farm.blocked).toBe("noSeed");
    w.beds[1] = { c: 1, soil: 1, g: 0, u: 0, w: 0 };
    w.farm.tool = 3;
    expect(w.farmTick(1000)).toBeNull();
    expect(w.farm.blocked).toBe("noWater");
  });

  it("посадка несёт выбранную культуру; семена и вода берутся из рюкзака", () => {
    const w = world("eeq");
    w.beds[0] = { c: 0, soil: 1, g: 0, u: 0, w: 0 };
    w.farmEquip(2);
    w.farm.crop = 3;
    w.farmHold(true);
    expect(w.farmTick(100)).toEqual({ op: "S", idx: 0, crop: 3 });
  });

  it("повторное нажатие на тот же инструмент убирает его из лап и отпускает кнопку", () => {
    const w = world();
    w.farmEquip(1);
    w.farmHold(true);
    w.farmEquip(1);
    expect(w.farm.tool).toBe(0);
    expect(w.farm.hold).toBe(false);
  });

  it("событие Gf: взмах инструмента виден, появляются частицы", () => {
    const w = world();
    const before = w.fx.length;
    w.applySnapshot({ t: 1, p: [], w: [], e: [["Gf", 1, "T", 2, 0]] } as never, 500);
    expect(w.fx.length).toBeGreaterThan(before);
    const pose = w.workPose(w.players[1], 520);
    expect(pose?.kind).toBe(3);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["Gf", 1, "A", 2, 0]] } as never, 900);
    expect(w.workPose(w.players[1], 910)?.kind).toBe(4);
    expect(w.fx.some((f) => f.kind === "jet")).toBe(true);
  });

  it("инструмент в лапах рядом с грядками и убирается вдали", () => {
    const w = world();
    expect(w.workPose(w.players[0], 100)).toBeNull();
    w.farmEquip(3);
    expect(w.workPose(w.players[0], 100)?.kind).toBe(4);
    w.players[0].x = 100;
    w.players[0].y = 100;
    expect(w.workPose(w.players[0], 100)).toBeNull();
  });
});
