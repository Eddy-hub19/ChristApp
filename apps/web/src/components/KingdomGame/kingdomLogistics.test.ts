import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { CART, CART_LEVELS, CHEST, SITES, SPAWN, cartCapOf } from "./kingdomMap";
import { cartTakeLocked, cartUpgradeState, chestCraftState, chestHop, chestLid, chestsNearOf, countCodes, stashLimits, storeLimits, upsertChest, type ChestView } from "./kingdomStashLogic";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 5, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
  nodes: [], sites: [{ id: 0, have: {}, built: false }],
  snap: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0], [1, SPAWN.x + 50, SPAWN.y, 0, 0, 1, "", 0]],
  wolves: [], ...over,
});
const snap = (e: (string | number)[][]) => ({ t: 1, p: [], w: [], e });

describe("stash logic", () => {
  it("лимиты положить/забрать учитывают место и рюкзак", () => {
    expect(stashLimits({ free: 10, bagFree: 5, bagHave: 7, inside: 9 })).toMatchObject({ put: 7, take: 5 });
    expect(stashLimits({ free: 3, bagFree: 50, bagHave: 7, inside: 2 })).toMatchObject({ put: 3, take: 2 });
    expect(stashLimits({ free: 0, bagFree: 5, bagHave: 7, inside: 0 })).toMatchObject({ put: 0, putWhy: "full", take: 0, takeWhy: "empty" });
    expect(stashLimits({ free: 5, bagFree: 0, bagHave: 0, inside: 4 })).toMatchObject({ put: 0, putWhy: "empty", take: 0, takeWhy: "full" });
  });

  it("на 1-м уровне телеги забрать в рюкзак нельзя, со 2-го можно", () => {
    expect(cartTakeLocked(1)).toBe(true);
    expect(cartTakeLocked(2)).toBe(false);
    const l1 = stashLimits({ free: 10, bagFree: 10, bagHave: 1, inside: 5, takeLocked: cartTakeLocked(1) });
    expect(l1).toMatchObject({ take: 0, takeWhy: "lvl", put: 1 });
    expect(stashLimits({ free: 10, bagFree: 10, bagHave: 1, inside: 5, takeLocked: cartTakeLocked(2) }).take).toBe(5);
  });

  it("перенос склад - телега ограничен местом в телеге и на складе", () => {
    expect(storeLimits({ free: 4, storeHave: 10, inside: 6, storeFree: 100 })).toEqual({ load: 4, unload: 6 });
    expect(storeLimits({ free: 40, storeHave: 10, inside: 6, storeFree: 2 })).toEqual({ load: 10, unload: 2 });
  });

  it("улучшение телеги: цена следующего уровня, нехватка, дальность, максимум", () => {
    const rich = { w: 500, i: 500 };
    expect(cartUpgradeState(1, rich, true, true)).toMatchObject({ state: "ok", cap: 30, nextCap: 45, cost: [["w", 30], ["i", 10]] });
    expect(cartUpgradeState(3, rich, true, true)).toMatchObject({ state: "ok", nextCap: 90, cost: [["w", 100], ["i", 50]] });
    expect(cartUpgradeState(2, { w: 59, i: 25 }, true, true).state).toBe("poor");
    expect(cartUpgradeState(2, rich, true, false).state).toBe("far");
    expect(cartUpgradeState(4, rich, true, true)).toMatchObject({ state: "max", maxed: true, cap: 90 });
    expect(cartUpgradeState(1, rich, false, true).state).toBe("none");
    expect(cartUpgradeState(99, rich, true, true).level).toBe(4);
  });

  it("вместимость по уровням 30/45/60/90", () => {
    expect([1, 2, 3, 4].map(cartCapOf)).toEqual([30, 45, 60, 90]);
    expect(cartCapOf(0)).toBe(30);
    expect(cartCapOf(9)).toBe(90);
    expect(CART_LEVELS[0].cost).toEqual(CART.cost);
  });

  it("изготовление сундука: предел 4, цена, железо открыто", () => {
    const st = { w: 12, i: 3 };
    expect(chestCraftState(0, st, true)).toBe("ok");
    expect(chestCraftState(CHEST.max, st, true)).toBe("cap");
    expect(chestCraftState(1, { w: 11, i: 3 }, true)).toBe("poor");
    expect(chestCraftState(1, st, false)).toBe("locked");
  });

  it("подсчёт кодов и анимации", () => {
    expect(countCodes("wwsw")).toEqual([["w", 3], ["s", 1]]);
    const list: ChestView[] = [];
    const { chest } = upsertChest(list, 1, 0, 0, -1, "", 0);
    chest.hopAt = 1000;
    expect(chestHop(chest, 1000 + 190)).toBeCloseTo(0.5, 1);
    expect(chestHop(chest, 5000)).toBe(0);
    chest.openAt = 0;
    expect(chestLid(chest, true, 1e6)).toBe(1);
    chest.closeAt = 100;
    expect(chestLid(chest, false, 1e6)).toBe(0);
  });

  it("upsert: подъём и установка дают переход, обновление груза - нет", () => {
    const list: ChestView[] = [];
    expect(upsertChest(list, 7, 10, 10, -1, "w", 0).change).toBe(0);
    expect(upsertChest(list, 7, 10, 10, -1, "ww", 1).change).toBe(0);
    expect(upsertChest(list, 7, 10, 10, 1, "ww", 2).change).toBe(1);
    const down = upsertChest(list, 7, 20, 20, -1, "ww", 3);
    expect(down).toMatchObject({ change: 2, from: 1 });
    expect(list).toHaveLength(1);
    expect(chestsNearOf(list, 22, 22)[0].id).toBe(7);
    expect(chestsNearOf(list, 900, 900)).toHaveLength(0);
  });
});

describe("KingdomWorld: телега и сундуки", () => {
  it("старый welcome без lv и chests: 1-й уровень, сундуков нет", () => {
    const w = new KingdomWorld(welcome({ cart: { pose: [SPAWN.x, SPAWN.y, 0, 0], cargo: "ww" } }), 0);
    expect(w.cartLevel).toBe(1);
    expect(w.cartCap()).toBe(30);
    expect(w.cartTakeLocked()).toBe(true);
    expect(w.chests).toEqual([]);
    expect(w.carriedChest).toBeUndefined();
  });

  it("welcome с lv и сундуками", () => {
    const w = new KingdomWorld(welcome({
      cart: { pose: [SPAWN.x, SPAWN.y, 0, 0], cargo: "w", lv: 3 },
      chests: [[1, SPAWN.x + 20, SPAWN.y, -1, "wws"], [2, 0, 0, 0, ""]],
    }), 0);
    expect(w.cartLevel).toBe(3);
    expect(w.cartCap()).toBe(60);
    expect(w.cartTakeLocked()).toBe(false);
    expect(w.chests.map((c) => c.id)).toEqual([1, 2]);
    expect(w.carriedChest?.id).toBe(2);
    expect(w.chestsNear().map((c) => c.id)).toEqual([1]);
  });

  it("событие Ct меняет груз и уровень, звук только при повышении", () => {
    const w = new KingdomWorld(welcome({ cart: { pose: [SPAWN.x, SPAWN.y, 0, 0], cargo: "", lv: 1 } }), 0);
    const sfx: string[] = [];
    w.onSfx = (s) => void sfx.push(s);
    w.applySnapshot(snap([["Ct", "ww", 2]]), 100);
    expect(w.cartLevel).toBe(2);
    expect(w.cart!.cargo).toBe("ww");
    w.applySnapshot(snap([["Ct", "w", 2]]), 200);
    expect(sfx).toEqual(["cartUpgrade"]);
    w.applySnapshot(snap([["Ct", "w"]]), 300);
    expect(w.cartLevel).toBe(2);
  });

  it("Cs: поднять и поставить, звуки и действия HUD", () => {
    const w = new KingdomWorld(welcome({ chests: [[1, SPAWN.x + 10, SPAWN.y, -1, ""]] }), 0);
    const sfx: string[] = [];
    w.onSfx = (s) => void sfx.push(s);
    expect(w.chestActions()).toMatchObject({ near: 1, pick: true, open: true, place: false });
    w.applySnapshot(snap([["Cs", 1, SPAWN.x + 10, SPAWN.y, 0, "w"]]), 100);
    expect(w.carriedChest?.cargo).toBe("w");
    expect(sfx).toEqual(["chestLift"]);
    expect(w.chestActions()).toMatchObject({ pick: false, place: true });
    expect(w.chestsNear()).toHaveLength(0);
    // несёт сундук: ни боя, ни ручной добычи, ни рыбалки
    w.me!.armed = true;
    expect(w.swing(1000)).toBe(false);
    w.applySnapshot(snap([["Cs", 1, SPAWN.x + 30, SPAWN.y, -1, "w"]]), 200);
    expect(w.carriedChest).toBeUndefined();
    expect(sfx).toEqual(["chestLift", "chestPlace"]);
    expect(w.chests).toHaveLength(1);
    expect(w.swing(2000)).toBe(true);
  });

  it("чужой подъём слышен позиционно, а не как свой звук", () => {
    const w = new KingdomWorld(welcome({ chests: [[1, SPAWN.x + 10, SPAWN.y, -1, ""]] }), 0);
    const own: string[] = [];
    const at: string[] = [];
    w.onSfx = (s) => void own.push(s);
    w.onSfxAt = (s) => void at.push(s);
    w.applySnapshot(snap([["Cs", 1, SPAWN.x + 10, SPAWN.y, 1, ""]]), 100);
    expect(own).toEqual([]);
    expect(at).toEqual(["chestLift"]);
    expect(w.carriedChest).toBeUndefined();
    expect(w.chestActions().pick).toBe(false);
  });

  it("панель сундука: крышка и закрытие при подъёме", () => {
    const w = new KingdomWorld(welcome({ chests: [[1, SPAWN.x + 10, SPAWN.y, -1, ""]] }), 0);
    w.setChestOpen(1, 500);
    expect(w.openChest).toBe(1);
    expect(w.chests[0].openAt).toBe(500);
    w.applySnapshot(snap([["Cs", 1, SPAWN.x + 10, SPAWN.y, 1, ""]]), 600);
    expect(w.openChest).toBe(0);
    expect(w.chests[0].closeAt).toBe(600);
  });

  it("улучшение у кузницы: телега и игрок рядом", () => {
    const forge = SITES.findIndex((d) => d.type === "forge");
    const f = SITES[forge];
    const w = new KingdomWorld(welcome({
      sites: [{ id: forge, have: {}, built: true }],
      cart: { pose: [f.x + 40, f.y, 0, 0], cargo: "", lv: 1 },
      snap: [[0, f.x + 40 - CART.pushOffset, f.y, 0, 0, 1, "", 0], [1, f.x, f.y, 0, 0, 1, "", 0]],
      store: { w: 30, i: 10 },
    }), 0);
    expect(w.forgeSite()).toBe(forge);
    expect(w.cartAtForge()).toBe(true);
    expect(w.cartUpgrade().state).toBe("ok");
    w.store = { w: 29, i: 10 };
    expect(w.cartUpgrade().state).toBe("poor");
    w.cart!.x = f.x + 900;
    expect(w.cartAtForge()).toBe(false);
    expect(w.cartUpgrade().state).toBe("far");
  });
});
