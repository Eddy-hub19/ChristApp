import { describe, expect, it } from "vitest";
import { airLift, KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { INTERIORS, MINE_ENTRANCE, interiorAt, APOTHECARY_SITE, CART, MEDICINES, SITES, SPAWN, USE_ENTER, USE_EXIT, USE_SLACK, reachOf } from "./kingdomMap";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 1, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
  nodes: [], sites: [{ id: 0, have: { wood: 2 }, built: false }, { id: 1, have: {}, built: false }],
  snap: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0], [1, SPAWN.x + 50, SPAWN.y, 0, 0, 1, "", 0]],
  wolves: [], ...over,
});

describe("KingdomWorld", () => {
  it("predicts the pusher's input and keeps the passenger and cargo with the cart after a role change", () => {
    const start = [SPAWN.x, SPAWN.y] as const;
    const w = new KingdomWorld(welcome({
      cart: { pose: [...start, 0, 0], cargo: "w" },
      snap: [
        [0, start[0] - CART.pushOffset, start[1], 0, 0, 1, "", 0, 1, 10, 0, 1],
        [1, ...start, 0, 0, 1, "", 0, 1, 10, 0, 2],
      ],
    }), 0);
    w.setInput(0, 1);
    w.update(100);
    // разгон с места: за 100 мс телега проходит accel * t² / 2
    expect(w.cart!.x).toBeCloseTo(start[0] + CART.accel * 0.1 ** 2 / 2);
    expect(w.players[1].x).toBe(w.cart!.x);

    const parked = start[0] + 22;
    w.applySnapshot({
      t: 2,
      ct: [parked, start[1], 0, 0],
      p: [
        [0, parked, start[1], 0, 0, 1, "", 0, 1, 10, 0, 2],
        [1, parked - CART.pushOffset, start[1], 0, 0, 1, "", 0, 1, 10, 0, 1],
      ],
      w: [],
      e: [["Ct", "wii"]],
    }, 200);
    for (let now = 216; now < 800; now += 16) w.update(now);
    expect(w.cart!.x).toBeCloseTo(parked);
    expect(w.me!.x).toBe(w.cart!.x);
    expect(w.cart!.cargo).toBe("wii");
  });

  it("орёл: событие `Ep` поднимает овечку и опускает её на землю", () => {
    const w = new KingdomWorld(welcome({}), 0);
    const p = w.players[0]!;
    w.applySnapshot({ t: 1, p: [], w: [], e: [["Ep", 0, 1, 2400]] } as never, 100);
    expect(airLift(p, 1700)).toBe(48);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["Ep", 0, 2, 700]] } as never, 2500);
    expect(airLift(p, 2500)).toBe(48);
    expect(airLift(p, 3200)).toBe(0);
    w.applySnapshot({ t: 3, p: [], w: [], e: [["Ep", 0, 0, 0]] } as never, 3300);
    expect(p.air).toBeUndefined();
  });

  it("ресурсы стоят там, где их назначил сервер: welcome `mv` и событие `n` с координатами", () => {
    const base = new KingdomWorld(welcome({}), 0).map.base;
    const w = new KingdomWorld(welcome({ mv: [[base, 700, 300]] }), 0);
    expect(w.map.nodes[base]).toMatchObject({ x: 700, y: 300, cleared: false });
    expect(w.nodeAlive(base)).toBe(true);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["n", 0, 5, 640, 360]] } as never, 100);
    expect(w.map.nodes[0]).toMatchObject({ x: 640, y: 360 });
    expect(w.sprouted.has(0)).toBe(true);
    // без координат (кусты, фрукты) узел остаётся на месте
    w.applySnapshot({ t: 2, p: [], w: [], e: [["n", 1, 5]] } as never, 200);
    expect(w.sprouted.has(1)).toBe(false);
  });

  it("welcome: карта по seed + изменения узлов и площадок (wood -> w)", () => {
    const w = new KingdomWorld(welcome({ nodes: [[3, 2]] }), 0);
    expect(w.map.base).toBe(249);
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

  it("склад, инструменты и вместимость: welcome и события G/K/M", () => {
    const w = new KingdomWorld(welcome({ store: { w: 10, s: 3 }, storeCap: 60, tools: [1, 0, 2, 0] }), 0);
    expect(w.store).toEqual({ w: 10, s: 3 });
    expect(w.stored).toBe(13);
    expect(w.storeCap).toBe(60);
    expect(w.tools).toEqual([1, 0, 2, 0]);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["G", "w", 4], ["G", "s", 0], ["K", 3, 2], ["M", 20]] }, 100);
    expect(w.store).toEqual({ w: 4 });
    expect(w.tools[3]).toBe(2);
    expect(w.cap).toBe(20);
  });

  it("старый welcome без склада не ломает мир", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(w.store).toEqual({});
    expect(w.tools).toEqual([0, 0, 0, 0]);
  });

  it("попадание: урон/здоровье волка из события, число урона и толчок", () => {
    const w = new KingdomWorld(welcome({ wolves: [[7, SPAWN.x + 40, SPAWN.y, 4, 0]] }), 0);
    w.applySnapshot({ t: 1, p: [], w: [[7, SPAWN.x + 40, SPAWN.y, 2, 0]], e: [["a", 0, 7, 2, 2]] }, 100);
    const wolf = w.wolves.get(7)!;
    expect(wolf.hp).toBe(2);
    expect(wolf.kx).toBeGreaterThan(0);
    expect(w.fx.some((f) => f.kind === "dmg" && f.n === 2)).toBe(true);
  });

  it("nearSite: только построенное здание в зоне досягаемости; carriedOf считает по коду", () => {
    const w = new KingdomWorld(welcome({ sites: [{ id: 0, have: {}, built: true }], snap: [[0, 690, 760 + 40, 0, 0, 1, "wwf", 0], [1, 0, 0, 0, 0, 1, "", 0]] }), 0);
    expect(w.nearSite()).toBe(0);
    expect(w.carriedOf("w")).toBe(2);
    expect(w.carriedOf("f")).toBe(1);
    w.me!.x = 1200;
    expect(w.nearSite()).toBe(-1);
  });

  it("nearSite: гистерезис на границе радиуса и удержание выбранного здания", () => {
    const def = SITES[0];
    const R = reachOf(def);
    const w = new KingdomWorld(welcome({ sites: [{ id: 0, have: {}, built: true }], snap: [[0, def.x, def.y + R + 50, 0, 0, 1, "", 0], [1, 0, 0, 0, 0, 1, "", 0]] }), 0);
    expect(w.nearSite()).toBe(-1);
    w.me!.y = def.y + R + USE_ENTER + 1;
    expect(w.nearSite()).toBe(-1); // чуть дальше «входного» радиуса кнопки нет
    w.me!.y = def.y + R + USE_ENTER - 1;
    expect(w.nearSite()).toBe(0);
    // дрожание в пределах гистерезиса не гасит кнопку
    for (const dy of [USE_ENTER + 3, USE_EXIT - 1, USE_ENTER + 1, USE_EXIT]) {
      w.me!.y = def.y + R + dy;
      expect(w.nearSite()).toBe(0);
    }
    // а за «выходным» радиусом (он меньше серверного запаса USE_SLACK) пропадает
    expect(USE_EXIT).toBeLessThan(USE_SLACK);
    w.me!.y = def.y + R + USE_EXIT + 1;
    expect(w.nearSite()).toBe(-1);
    // после исчезновения снова нужен «входной» радиус
    w.me!.y = def.y + R + USE_ENTER + 3;
    expect(w.nearSite()).toBe(-1);
  });

  it("nearSite: соседнее здание не перебивает выбранное, пока игрок у него", () => {
    // две ближайшие друг к другу постройки
    let pair: [number, number] | null = null;
    let best = Infinity;
    for (let i = 0; i < SITES.length; i++)
      for (let j = i + 1; j < SITES.length; j++) {
        const d = Math.hypot(SITES[i].x - SITES[j].x, SITES[i].y - SITES[j].y);
        if (d < best) {
          best = d;
          pair = [i, j];
        }
      }
    const [a, b] = pair!;
    const mx = (SITES[a].x + SITES[b].x) / 2;
    const my = (SITES[a].y + SITES[b].y) / 2;
    const w = new KingdomWorld(welcome({ sites: [{ id: a, have: {}, built: true }, { id: b, have: {}, built: true }], snap: [[0, SITES[a].x + 1, SITES[a].y, 0, 0, 1, "", 0], [1, 0, 0, 0, 0, 1, "", 0]] }), 0);
    expect(w.nearSite()).toBe(a);
    // игрок смещается к середине (ближе к b), но остаётся в зоне a: выбор не прыгает
    w.me!.x = mx;
    w.me!.y = my;
    const inA = Math.hypot(SITES[a].x - mx, SITES[a].y - my) <= reachOf(SITES[a]) + USE_EXIT;
    if (inA) expect(w.nearSite()).toBe(a);
  });

  it("захват: «!» горит по событию J, гаснет по j/A/k; Z рисует круг удара и сам убирается", () => {
    const w = new KingdomWorld(welcome({ chapter: 11, wolves: [[7, SPAWN.x + 40, SPAWN.y, 5, 3]], residents: [[1, 0, 0, 0, 4, 0, 0, 0]] }), 0);
    w.applySnapshot({ t: 1, p: [], w: [[7, SPAWN.x + 40, SPAWN.y, 5, 3]], e: [["J", 7, 1, 3000]] }, 1000);
    expect(w.windups.get(1)).toEqual({ wolf: 7, until: 4000 });
    w.applySnapshot({ t: 2, p: [], w: [[7, SPAWN.x + 40, SPAWN.y, 5, 3]], e: [["j", 7, 1]] }, 1500);
    expect(w.windups.size).toBe(0);
    w.applySnapshot({ t: 3, p: [], w: [[7, SPAWN.x + 40, SPAWN.y, 5, 3]], e: [["J", 7, 1, 3000]] }, 2000);
    w.applySnapshot({ t: 4, p: [], w: [[7, SPAWN.x + 40, SPAWN.y, 5, 3]], e: [["A", 1, 7, 0]] }, 3000);
    expect(w.windups.size).toBe(0);
    w.applySnapshot({ t: 5, p: [], w: [], e: [["Z", 500, 600, 96, 1300]] }, 5000);
    expect(w.slams).toEqual([{ x: 500, y: 600, r: 96, from: 5000, until: 6300 }]);
  });

  it("часы: идут от серверного тика, одинаковы у двух клиентов; жители ночью дома, днём на улице", () => {
    const mk = () => new KingdomWorld(welcome({ tick: 100, clock: 12 * 30_000, sites: [{ id: 0, have: {}, built: true, level: 1 }], residents: [[1, 0, 0, 0, 4, 0, 0, 0]] }), 1000);
    const a = mk();
    const b = mk();
    expect(a.hour(1000)).toBeCloseTo(12 + 10 / 30, 2); // 100 тиков = 10 с = 1/3 часа после полудня
    expect(a.hour(1000 + 30_000)).toBeCloseTo(a.hour(1000) + 1, 6);
    expect(b.hour(31_000)).toBe(a.hour(31_000));
    expect(a.day(1000)).toBe(1);
    expect(a.marketOpen(1000)).toBe(true);
    // 19:00 рынок ещё открыт, 23:00 закрыт, 02:00 следующего дня - ночь, день 2
    expect(new KingdomWorld(welcome({ tick: 0, clock: 19 * 30_000 }), 0).marketOpen(0)).toBe(true);
    expect(new KingdomWorld(welcome({ tick: 0, clock: 22.99 * 30_000 }), 0).marketOpen(0)).toBe(true);
    const late = new KingdomWorld(welcome({ tick: 0, clock: 23 * 30_000 }), 0);
    expect(late.marketOpen(0)).toBe(false);
    const dead = new KingdomWorld(welcome({ tick: 0, clock: 26 * 30_000, sites: [{ id: 0, have: {}, built: true, level: 1 }], residents: [[1, 0, 0, 0, 4, 0, 0, 0]] }), 0);
    expect(dead.day(0)).toBe(2);
    expect(dead.shownResidents().length).toBe(1);
    expect(dead.residentAt(dead.shownResidents()[0], dead.srvNow(0))).toBe(false); // спит
    expect(a.residentAt(a.shownResidents()[0], a.srvNow(1000))).toBe(true);
    // затемнение растёт к ночи
    expect(dead.nightK).toBeGreaterThan(0.9);
    expect(a.nightK).toBe(0);
  });

  it("жители: welcome, рождение (N), рост (Y), население и вместимость", () => {
    const w = new KingdomWorld(
      welcome({ chapter: 8, sites: [{ id: 0, have: {}, built: true, level: 1 }, { id: 3, have: {}, built: true, level: 2 }], residents: [[1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 3, 0]] }),
      0,
    );
    expect(w.population).toBe(3);
    expect(w.popCap).toBe(3 + 4);
    expect(w.residentsOf(0)).toHaveLength(2);
    const rev = w.residentsRev;
    w.applySnapshot({ t: 1, p: [], w: [], e: [["N", 4, 1, 3]] }, 100);
    expect(w.kids).toBe(1);
    expect(w.residentsRev).toBeGreaterThan(rev);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["N", 4, 1, 3]] }, 200);
    expect(w.population).toBe(4); // повтор не дублирует
    w.applySnapshot({ t: 3, p: [], w: [], e: [["Y", 4]] }, 300);
    expect(w.kids).toBe(0);
  });

  it("новые цели: прогресс по складу, уровням и инструментам; счётчики главы из stats", () => {
    const w = new KingdomWorld(welcome({ chapter: 9, store: { w: 30, s: 25 }, tools: [2, 1, 0, 0], stats: [0, 0, 0, 0, 0, 0, 3, 2, 1, 5, 2, 1] }), 0);
    expect(w.stats).toMatchObject({ a: 3, p: 2, b: 1, dep: 5, trade: 2, grown: 1 });
    expect(w.goalProgress({ kind: "stock", need: 40 })).toEqual({ have: 40, need: 40, done: true });
    expect(w.goalProgress({ kind: "trade", need: 4 })).toEqual({ have: 2, need: 4, done: false });
    expect(w.goalProgress({ kind: "tool", tool: 0, level: 2 }).done).toBe(true);
    expect(w.goalProgress({ kind: "tool", tool: 2, level: 1 }).done).toBe(false);
    expect(w.goalProgress({ kind: "gather", res: "a", need: 8 })).toEqual({ have: 3, need: 8, done: false });
    const solo = new KingdomWorld(welcome({ chapter: 9, mode: "solo" }), 0);
    expect(solo.goalProgress({ kind: "stock", need: 40 }).need).toBe(24);
  });

  it("плод собран: событие h даёт код плода и не ломает счёт ресурсов", () => {
    const m = new KingdomWorld(welcome({ chapter: 7 }), 0).map;
    const i = m.nodes.findIndex((n) => n.kind === "apple");
    const w = new KingdomWorld(welcome({ chapter: 7 }), 0);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["h", 0, i, 2]] }, 100);
    expect(w.res[i]).toBe(2);
    expect(w.fx.some((f) => f.kind === "fly" && f.code === "a")).toBe(true);
  });
});


describe("KingdomWorld: этап 3", () => {
  const res = (id: number, home = 0, kid = 0, st = 0) => [id, kid, home, st, 4, 0, 0, 0];
  const base = (over: Partial<WelcomeMsg> = {}) => welcome({ chapter: 11, tick: 100, sites: [{ id: 0, have: {}, built: true, level: 1 }, { id: 1, have: {}, built: true, level: 1 }, { id: 13, have: {}, built: true, level: 2 }], residents: [res(1), res(2), res(3), res(4, 0, 1)], ...over });

  it("welcome: жители с состояниями, стражники, здоровье строений, осада; время комнаты идёт от tick", () => {
    const w = new KingdomWorld(base({ residents: [res(1), [2, 0, 0, 1, 1, 0, 5000, 0], [3, 0, 0, 2, 4, 1, 40000, 0]], guards: [[1, 1000, 540, 6, 0, 0]], structs: [[13, 24, 24]], siege: [2, 3, 4, 1] }), 1000);
    expect(w.health()).toEqual({ ok: 1, wounded: 1, taken: 1, cursed: 0, guards: 1 });
    expect(w.population).toBe(4);
    expect(w.structOf(13)).toEqual([24, 24]);
    expect(w.siege).toEqual({ wave: 2, total: 3, left: 4, night: true });
    expect(w.nightK).toBe(1);
    expect(w.srvNow(1000)).toBe(10000);
    expect(w.captives(1000)[0]).toMatchObject({ id: 3, state: "lair", left: 40000 });
  });

  it("похищение: A -> волк несёт, L -> таймер в логове, F -> дома; id тот же, дублей нет", () => {
    const w = new KingdomWorld(base(), 0);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    w.applySnapshot({ t: 1, p: [], w: [[7, 700, 760, 5, 3]], e: [["A", 2, 7, 0]] }, 100);
    const wolf = w.wolves.get(7)!;
    expect(wolf.kind).toBe("kidnapper");
    expect(wolf.carry).toBe(2);
    expect(w.captives(100)[0]).toMatchObject({ id: 2, state: "carried", x: 700 });
    expect(w.shownResidents().some((r) => r.id === 2)).toBe(false);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["L", 2, 0, 90000]] }, 200);
    expect(w.captives(200)[0]).toMatchObject({ state: "lair" });
    expect(w.captives(200)[0].left).toBeGreaterThan(89000);
    w.applySnapshot({ t: 3, p: [], w: [], e: [["F", 2, 1, 1400, 1400]] }, 300);
    expect(w.health()).toMatchObject({ ok: 4, taken: 0 });
    expect(w.residents.filter((r) => r.id === 2).length).toBe(1);
    expect(w.shownResidents().some((r) => r.id === 2)).toBe(true);
    expect(notes).toEqual(["grabbed", "delivered", "freed"]);
  });

  it("проклятие X и освобождение; ранение V/v; урон по жителю даёт число над ним", () => {
    const w = new KingdomWorld(base(), 0);
    w.applySnapshot({ t: 1, p: [], w: [[9, 1400, 1400, 6, 5]], e: [["X", 3, 9]] }, 100);
    expect(w.health().cursed).toBe(1);
    expect(w.captives(100)[0]).toMatchObject({ state: "cursed", x: 1400 });
    w.applySnapshot({ t: 2, p: [], w: [], e: [["F", 3, 2, 1400, 1400]] }, 200);
    expect(w.health().cursed).toBe(0);
    w.applySnapshot({ t: 3, p: [], w: [], e: [["r", 1, 3, 1], ["V", 1]] }, 300);
    expect(w.health().wounded).toBe(1);
    expect(w.fx.some((f) => f.kind === "dmg" && f.n === 1)).toBe(true);
    expect(w.shownResidents().find((r) => r.id === 1)?.st).toBe(1);
    w.applySnapshot({ t: 4, p: [], w: [], e: [["v", 1]] }, 400);
    expect(w.health().wounded).toBe(0);
  });

  it("стражники: в патруле позиция по формуле, в бою - сглаженная серверная; строения: O; осада: Q", () => {
    const w = new KingdomWorld(base({ guards: [[1, 1000, 560, 8, 0, 0]] }), 0);
    const p0 = { ...w.guardPos(w.guards[0], 0) };
    const p1 = { ...w.guardPos(w.guards[0], 4000) };
    expect(Math.hypot(p1.x - p0.x, p1.y - p0.y)).toBeGreaterThan(10);
    w.applySnapshot({ t: 1, p: [], w: [], g: [[1, 900, 500, 6, 0, 1]], e: [["gd", 1, 6, 2], ["O", 13, 0, 24], ["Q", 1, 3, 3, 1]] }, 100);
    expect(w.guards[0]).toMatchObject({ mode: 1, hp: 6, tx: 900 });
    expect(w.structHp[13]).toBe(0);
    expect(w.siege.night).toBe(true);
    for (let now = 116; now < 1500; now += 16) w.update(now);
    expect(w.guards[0].x).toBeCloseTo(900, 0);
    expect(w.nightK).toBeGreaterThan(0.5);
    expect(w.nightK).toBeLessThan(1);
  });

  it("цели главы 11-15 считаются по статистике, в соло нужно меньше", () => {
    const w = new KingdomWorld(base({ stats: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 2, 1] }), 0);
    expect(w.goalProgress({ kind: "protect", need: 3 })).toMatchObject({ have: 2, need: 3, done: false });
    const progress = Array(27).fill(0);
    progress[26] = 3;
    w.applySnapshot({ t: 1, p: [], w: [], e: [["S", ...progress], ["Fe"]] }, 100);
    expect(w.goalProgress({ kind: "protect", need: 3 }).done).toBe(true);
    expect(w.goalProgress({ kind: "curefree", need: 3 })).toMatchObject({ have: 0, need: 0, done: true });
    expect(w.goalProgress({ kind: "alpha" }).done).toBe(false);
    const solo = new KingdomWorld(base({ mode: "solo" }), 0);
    expect(solo.goalProgress({ kind: "siege", need: 3 }).need).toBe(2);
    expect(solo.goalProgress({ kind: "protect", need: 3 }).need).toBe(2);
  });

  it("звуки: рубка/добыча/плоды, удар, укус, рождение, спасение, глава; итоги жизни из C", () => {
    const w = new KingdomWorld(base({ life: { kills: 2 } as any }), 0);
    const got: string[] = [];
    w.onSfx = (s) => got.push(s);
    const tree = w.map.nodes.findIndex((n) => n.kind === "tree");
    const rock = w.map.nodes.findIndex((n) => n.kind === "rock");
    w.applySnapshot({ t: 1, p: [], w: [], e: [["h", 0, tree, 1], ["h", 0, rock, 1], ["h", 1, tree, 1], ["z", 0, 1], ["b", 0, 5], ["B", 0], ["N", 90, 1, 0], ["F", 2, 1, 0, 0], ["C", 12, 40, 7, 3, 5, 3]] }, 0);
    expect(got).toEqual(["chop", "mine", "sword", "hurt", "build", "birth", "rescue", "chapter"]);
    expect(w.life).toEqual({ kills: 40, resc: 7, trades: 3, grown: 5, waves: 3 });
  });

  it("1.2: Em показывает эмоцию 2.6 с, Ns и Jb обновляют жителей, плохой номер игнорируется", () => {
    const w = new KingdomWorld(welcome({ residents: [[1, 0, 0, 0, 4, 0, 0, 0, 80, 80, 0]] }), 0);
    expect(w.residents[0]).toMatchObject({ food: 80, water: 80, job: 0 });
    w.applySnapshot({ t: 1, p: [], w: [], e: [["Em", 1, 8], ["Em", 0, 99], ["Ns", 1, 33, 12, 3], ["Jb", 1, 2]] }, 100);
    expect(w.emotes.get(1)).toMatchObject({ id: 8 });
    expect(w.emotes.get(1)!.until).toBeGreaterThan(100 + 2000);
    expect(w.emotes.has(0)).toBe(false);
    expect(w.residents[0]).toMatchObject({ food: 33, water: 12, hp: 3, job: 2 });
  });

  it("1.2 3А: ловушка и налёт лисиц: Tp/Fo/Fe/Zd/Bl, увезённые жители скрыты и не пропадают, welcome восстанавливает сюжет", () => {
    const w = new KingdomWorld(welcome({ story: 2, residents: [[1, 0, 0, 0, 4, 0, 0, 0, 80, 80, 1], [2, 1, 0, 0, 2, 0, 0, 0, 70, 60, 0]] }), 0);
    expect(w.story).toBe(2);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    w.applySnapshot({ t: 1, p: [], w: [], e: [["Tp", 2], ["Fo", 1], ["Zd", 100, 100, 300, 100, 900], ["Bl", 5], ["Ph", 7, 2]] }, 100);
    expect(notes).toEqual(expect.arrayContaining(["trap", "foxTake", "phase"]));
    expect(w.residents[0].st).toBe(4);
    expect(w.residents[0]).toMatchObject({ id: 1, job: 1, food: 80, water: 80 });
    expect(w.foxes.length).toBe(1);
    expect(w.dashes.length).toBe(1);
    expect(w.blocks.get(5)).toBeGreaterThan(100);
    expect(w.shownResidents().some((r) => r.id === 1)).toBe(false);
    w.applySnapshot({ t: 2, p: [], w: [], e: [["Fo", 2], ["Fe"]] }, 200);
    expect(w.story).toBe(3);
    expect(w.residents.every((r) => r.st === 4)).toBe(true);
    expect(w.residents.length).toBe(2);
  });

  describe("аптекарская лавка", () => {
    const apothWorld = (over: Partial<WelcomeMsg> = {}) =>
      new KingdomWorld(
        welcome({
          chapter: 26,
          sites: SITES.map((_, id) => ({ id, have: {}, built: id === APOTHECARY_SITE || id === 0, level: 1 })),
          ...over,
        }),
        0,
      );

    it("состояние лавки приходит в приветствии и без него (старый сервер) не ломается", () => {
      const w = apothWorld({ apoth: [[[0, 2], [1, 1]], 1200, [3, 0, 1]] });
      expect(w.apoth.q).toEqual([[0, 2], [1, 1]]);
      expect(w.apoth.d).toEqual([3, 0, 1]);
      const old = apothWorld();
      expect(old.apoth.q).toEqual([]);
      expect(old.apoth.d).toEqual([0, 0, 0]);
      expect(old.apothProgress(500)).toBeNull();
    });

    it("прогресс идёт локально от последней сверки и не превышает время рецепта", () => {
      const w = apothWorld({ apoth: [[[0, 1]], 1000, [0, 0, 0]] });
      expect(w.apothProgress(0)).toEqual({ recipe: 0, ms: 1000 });
      expect(w.apothProgress(2500)?.ms).toBe(3500);
      expect(w.apothProgress(60_000)?.ms).toBe(MEDICINES[0].ms);
      // нет постройки - нет прогресса
      const unbuilt = apothWorld({ sites: SITES.map((_, id) => ({ id, have: {}, built: false })), apoth: [[[0, 1]], 0, [0, 0, 0]] });
      expect(unbuilt.apothProgress(100)).toBeNull();
    });

    it("событие Ap обновляет очередь и готовое; битые данные игнорируются", () => {
      const w = apothWorld();
      w.applySnapshot({ t: 1, p: [], w: [], e: [["Ap", JSON.stringify([[2, 3]]), 400, "0,1,2"]] }, 100);
      expect(w.apoth.q).toEqual([[2, 3]]);
      expect(w.apoth.d).toEqual([0, 1, 2]);
      w.applySnapshot({ t: 2, p: [], w: [], e: [["Ap", "not json", 0, ""]] }, 200);
      expect(w.apoth.q).toEqual([]);
      expect(w.apoth.d).toEqual([0, 0, 0]);
      w.applySnapshot({ t: 3, p: [], w: [], e: [["Ap", JSON.stringify([[9, 5], [0, 0], [1, 2]]), 0, "1"]] }, 300);
      expect(w.apoth.q).toEqual([[1, 2]]);
    });

    it("трава: событие Hb запускает отрастание, до него она не готова", () => {
      const w = apothWorld({ herb: new Array(14).fill(0) });
      expect(w.herbSpots.length).toBeGreaterThan(0);
      expect(w.herbReady(0, 100)).toBe(true);
      w.applySnapshot({ t: 1, p: [], w: [], e: [["Hb", 0, 150_000]] }, 100);
      expect(w.herbReady(0, 5000)).toBe(false);
      expect(w.herbReady(0, 151_000)).toBe(true);
    });

    it("лечение игрока (Hl) показывает эффект, а лечение жителя (Rh) даёт благодарность", () => {
      const w = apothWorld({
        residents: [[7, 0, 0, 0, 1, 0, 0, 0, 80, 80, 0, 0, 0, 0]],
        players: [{ i: 0, name: "A", skin: 0, online: true }, { i: 1, name: "B", skin: 1, online: true }],
      } as Partial<WelcomeMsg>);
      const before = w.fx.length;
      w.applySnapshot({ t: 1, p: [], w: [], e: [["Hl", 0, 4, "D"]] }, 100);
      expect(w.fx.length).toBeGreaterThan(before);
      w.applySnapshot({ t: 2, p: [], w: [], e: [["Rh", 7, 3, 2]] }, 200);
      expect(w.residents.find((r) => r.id === 7)?.hp).toBe(3);
      expect(w.resThanks.get(7)).toBeGreaterThan(200);
    });
  });

  describe("шахта: интерьерная зона", () => {
    const mineWelcome = (x: number, y: number, zn?: number[][]) =>
      welcome({ chapter: 27, zn, snap: [[0, x, y, 0, 0, 1, "", 0], [1, x + 50, y, 0, 0, 1, "", 0]] } as Partial<WelcomeMsg>);

    it("кнопка входа у входа, снаружи зоны нет; внутри - выход и осмотр", () => {
      const def = INTERIORS[0];
      const out = new KingdomWorld(mineWelcome(def.entrance.x, def.entrance.y + 30), 0);
      expect(out.myZone).toBe(-1);
      expect(out.zoneButton()).toMatchObject({ kind: "enter", zone: 0 });
      const far = new KingdomWorld(mineWelcome(def.entrance.x, def.entrance.y + 400), 0);
      expect(far.zoneButton()).toBeNull();
      const inn = new KingdomWorld(mineWelcome(def.spawn.x, def.spawn.y), 0);
      expect(inn.myZone).toBe(0);
      expect(interiorAt(def.spawn.x, def.spawn.y)).toBe(0);
      const pt = def.points[0];
      const at = new KingdomWorld(mineWelcome(pt.x, pt.y), 0);
      expect(at.zoneButton()).toMatchObject({ kind: "inspect", point: 0 });
      const ex = new KingdomWorld(mineWelcome(def.exit.x, def.exit.y), 0);
      expect(ex.zoneButton()?.kind).toBe("exit");
    });

    it("события Zo/Zp/Zb открывают участки, помечают точки и дают уведомления; старый welcome без zn - только участок 0", () => {
      const def = INTERIORS[0];
      const w = new KingdomWorld(mineWelcome(def.spawn.x, def.spawn.y), 0);
      expect(w.zoneOpen(0, 0)).toBe(true);
      expect(w.zoneOpen(0, 1)).toBe(false);
      const kinds: string[] = [];
      w.onNote = (n) => kinds.push(n.kind);
      w.applySnapshot({ t: 1, p: [], w: [], e: [["Zp", 0, 1], ["Zo", 0, 1], ["Zb", 0]] }, 100);
      expect(w.pointSeen(0, 1)).toBe(true);
      expect(w.zoneOpen(0, 1)).toBe(true);
      expect(kinds).toEqual(["pointSeen", "sectionOpen", "mineOpened"]);
      // повторное открытие несуществующего участка игнорируется
      w.applySnapshot({ t: 2, p: [], w: [], e: [["Zo", 0, 99], ["Zo", 5, 1]] }, 200);
      expect(w.zoneOpen(0, 1)).toBe(true);
    });

    it("welcome с zn восстанавливает открытые участки (повреждённое значение чистится)", () => {
      const def = INTERIORS[0];
      const w = new KingdomWorld(mineWelcome(def.spawn.x, def.spawn.y, [[7, 3]]), 0);
      expect(w.zoneOpen(0, 2)).toBe(true);
      expect(w.pointSeen(0, 1)).toBe(true);
      const bad = new KingdomWorld(mineWelcome(def.spawn.x, def.spawn.y, [[-5, 1e9]]), 0);
      expect(bad.zoneOpen(0, 0)).toBe(true);
      expect(bad.zoneOpen(0, 3)).toBe(false);
    });

    it("снимок cm создаёт пещерных врагов, пропавшие удаляются; вход не ломает коллизии у входа в шахту", () => {
      const def = INTERIORS[0];
      const w = new KingdomWorld(mineWelcome(def.spawn.x, def.spawn.y), 0);
      w.applySnapshot({ t: 1, p: [], w: [], cm: [[1, 0, 4400, 450, 4, 0, 0], [2, 1, 4500, 450, 3, 0, 0]] }, 100);
      expect(w.caveMobs.size).toBe(2);
      w.applySnapshot({ t: 2, p: [], w: [], cm: [[2, 1, 4510, 450, 3, 0, 0]] }, 200);
      expect([...w.caveMobs.keys()]).toEqual([2]);
      expect(MINE_ENTRANCE.r).toBeGreaterThan(0);
    });

    it("зверь типа 2 (пещерный медведь): Yw создаёт, Yk отмечает бит 4", () => {
      const w = new KingdomWorld(mineWelcome(INTERIORS[0].spawn.x, INTERIORS[0].spawn.y), 0);
      expect(w.beasts & 4).toBe(0);
      w.applySnapshot({ t: 1, p: [], w: [], e: [["Yk", 2]] }, 100);
      expect(w.beasts & 4).toBe(4);
    });
  });
});

describe("chapter 30 client state", () => {
  it("restores an active barrier and attack warning, then updates the campaign on crown claim", () => {
    const now = 5000;
    const ward = INTERIORS[1].points[19];
    const w = new KingdomWorld(welcome({
      chapter: 30,
      zn: [[1, 0], [63, 524287]],
      snap: [[0, ward.x, ward.y, 0, 0, 1, "", 0]],
      bs: [9, 3, 8750, 1075, 245, 350, 2, 0, 1, 7],
      guardianFx: [["Tj", 8750, 1075, 700], ["Tk", 8660, 1080, 900]],
      tq: 400,
    }), now);
    expect(w.beast).toMatchObject({ type: 3, phase: 2, wards: 7 });
    expect(w.zoneButton()).toEqual({ kind: "inspect", zone: 1, point: 19 });
    expect(w.guardianWave?.at).toBe(now + 700);
    expect(w.guardianCracks).toHaveLength(1);
    expect(w.goalProgress({ kind: "crown" }).done).toBe(false);
    w.applySnapshot({ t: 51, p: [], w: [], e: [["Tm", 19, 6], ["Yk", 3, 8750, 1075], ["Tc"], ["Zp", 1, 22], ["Tq", 120], ["C", 31]] }, now + 100);
    expect(w.guardianWave).toBeNull();
    expect(w.guardianCracks).toHaveLength(0);
    expect(w.ancientCrown).toBe(true);
    expect(w.templeReserve).toBe(120);
    expect(w.chapter).toBe(31);
  });
});

describe("KingdomWorld: урон и неуязвимость", () => {
  const row = (stunned: number, stance: number) => [0, SPAWN.x, SPAWN.y, 0, 0, 1, "", stunned, 1, 9, 0, 0, 0, stance];

  it("бит 32768 включает мигание только у своей овечки из строки", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.applySnapshot({ t: 1, p: [row(0, 32768)], w: [] } as never, 100);
    expect(w.me!.invuln).toBe(true);
    expect(w.players[1].invuln).toBe(false);
    w.applySnapshot({ t: 2, p: [row(0, 0)], w: [] } as never, 200);
    expect(w.me!.invuln).toBe(false);
  });

  it("удерживаемый стик двигает овечку сразу после оглушения", () => {
    const w = new KingdomWorld(welcome(), 0);
    w.setInput(0, 1);
    w.applySnapshot({ t: 1, p: [row(1, 32768)], w: [] } as never, 100);
    w.update(116);
    const x = w.me!.x;
    w.update(132);
    expect(w.me!.x).toBe(x);
    w.applySnapshot({ t: 2, p: [row(0, 32768)], w: [] } as never, 340);
    w.update(356);
    w.update(372);
    expect(w.me!.x).toBeGreaterThan(x);
  });
});

describe("KingdomWorld: общий счёт «рюкзак + склад»", () => {
  const rows = [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "ww", 0], [1, SPAWN.x + 50, SPAWN.y, 0, 0, 1, "wwwww", 0]];

  it("складывает свой рюкзак и склад, чужой рюкзак не считает; на морском острове - только рюкзак", () => {
    const w = new KingdomWorld(welcome({ store: { w: 3 }, snap: rows } as Partial<WelcomeMsg>), 0);
    expect(w.funds().w).toBe(5);
    expect(w.canPay([["w", 6]])).toBe(false);
    [w.me!.x, w.me!.y] = [3820, 1680];
    expect(w.funds().w).toBe(2);
  });
});
