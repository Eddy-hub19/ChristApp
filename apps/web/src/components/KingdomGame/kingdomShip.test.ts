import { emptyNavState } from "./kingdomNav";
import { describe, expect, it } from "vitest";
import * as srv2 from "../../../../backend/src/kingdom/kingdom.block2";
import * as srvMap from "../../../../backend/src/kingdom/kingdom.map";
import { SHIP, SHIP_STAGES, SHIP_NEEDS, SHIP_CODES, shipwrightPos, walkRects, insideRects, shipSlipRect } from "./kingdomMap";
import { parseShip } from "./kingdomWorld";
import { deckU, sheer, DECK_SPOTS, shipPlace, deckHalf, anchorStep, shipDeckLift, railSlice, RAIL_SLICES } from "./kingdomShip";

describe("корабль: зеркало сервера", () => {
  it("размеры, этапы и материалы совпадают", () => {
    expect(SHIP).toMatchObject({ len: srv2.SHIP.len, beam: srv2.SHIP.beam, slip: srv2.SHIP.slip, berth: srv2.SHIP.berth, crewRef: srv2.SHIP.crewRef, launchMs: srv2.SHIP.launchMs });
    expect(SHIP_STAGES).toEqual(srv2.SHIP_STAGES);
    const sum: Record<string, number> = { P: 0, F: 0, R: 0, S: 0 };
    for (const st of SHIP_STAGES) for (const c of SHIP_CODES) sum[c] += st.need[c] ?? 0;
    expect(sum).toEqual(SHIP_NEEDS);
  });

  it("корабелы при стройке идут по тому же маршруту, что и на сервере", () => {
    for (let id = 1; id <= 3; id++) {
      for (let T = 0; T < 300_000; T += 3300) {
        const a = shipwrightPos(id, id - 1, T, 12, true);
        const b = srvMap.shipwrightPos(id, id - 1, T, 12, true);
        expect([a.x, a.y, a.act]).toEqual([b.x, b.y, b.act]);
      }
    }
  });

  it("корпус на стапеле непроходим: область ходьбы как на сервере", () => {
    const a = walkRects(36, false, false, [], true, true);
    const b = srvMap.walkRects(36, false, false, [], true, true);
    expect(a).toEqual(b);
    const h = shipSlipRect();
    expect(insideRects((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, a)).toBe(false);
    expect(insideRects(h.x1 + 20, (h.y0 + h.y1) / 2, a)).toBe(true);
  });
});

describe("корабль: состояние и положение", () => {
  it("строка сервера разбирается, мусор безопасен", () => {
    const v = parseShip([3, 4000, 1, 0, 0, 100], 500);
    expect(v).toMatchObject({ stage: 3, p: 4000, building: true, launch: 0, rate: 1, at: 500 });
    expect(parseShip([9, 0, 1, 1, 2000, 0], 10_000).launchAt).toBe(8000);
    const junk = parseShip([99, -5, 1, 7, NaN, -3] as number[], 0);
    expect(junk.stage).toBe(9);
    expect(junk.building).toBe(false);
    expect(junk.launch).toBe(0);
    expect(junk.rate).toBe(0);
    expect(parseShip(undefined, 0).stage).toBe(0);
  });

  it("на стапеле по этапу, спуск скользит по полозьям и приходит к причалу", () => {
    expect(shipPlace(parseShip(undefined, 0), 0)).toBeNull();
    expect(shipPlace(parseShip([0, 0, 1, 0, 0, 100], 0), 0)).toMatchObject({ stage: 0, water: 0, afloat: false });
    const slip = shipPlace(parseShip([4, 0, 0, 0, 0, 0], 0), 0)!;
    expect([slip.x, slip.y, slip.stage]).toEqual([SHIP.slip.cx, SHIP.slip.y0, 4]);
    const launch = parseShip([9, 0, 0, 1, 0, 0], 1000);
    const at = (ms: number) => shipPlace(launch, 1000 + ms)!;
    expect(at(0).y).toBe(SHIP.slip.y0);
    expect(at(2000).y).toBeGreaterThan(SHIP.slip.y0);
    expect(at(2000).x).toBe(SHIP.slip.cx);
    let prev = SHIP.slip.y0 - 1;
    for (let t = 0; t <= SHIP.launchMs; t += 250) {
      const p = at(t);
      expect(p.y).toBeGreaterThan(prev);
      prev = p.y;
      expect(p.water).toBeGreaterThanOrEqual(0);
      expect(p.water).toBeLessThanOrEqual(1);
    }
    const end = at(SHIP.launchMs);
    expect([end.x, end.y, end.water, end.afloat]).toEqual([SHIP.berth.cx, SHIP.berth.y0, 1, true]);
    expect(shipPlace(parseShip([8, 0, 0, 2, 0, 0], 0), 5)).toMatchObject({ x: SHIP.berth.cx, y: SHIP.berth.y0, afloat: true });
  });

  it("палуба: места для двух игроков и шести стражников внутри бортов и вне мачт и каюты", () => {
    expect(DECK_SPOTS).toHaveLength(8);
    for (const [v, u] of DECK_SPOTS) {
      const half = Math.max(0, ((SHIP.beam / 2) * (1 - Math.pow(Math.abs(u / SHIP.len - 0.4) / 0.6, 1.9))) ** 1);
      expect(Math.abs(v)).toBeLessThan(half);
      expect(u).toBeGreaterThan(125);
      expect(u).toBeLessThan(SHIP.len - 60);
      for (const mu of [0.4 * SHIP.len, 0.69 * SHIP.len]) expect(Math.hypot(v, u - mu)).toBeGreaterThan(26);
    }
    // расстояния между стоящими: не вплотную
    for (let i = 0; i < DECK_SPOTS.length; i++) for (let j = i + 1; j < DECK_SPOTS.length; j++) expect(Math.hypot(DECK_SPOTS[i][0] - DECK_SPOTS[j][0], DECK_SPOTS[i][1] - DECK_SPOTS[j][1])).toBeGreaterThan(36);
    expect(deckU(200)).toBeLessThan(sheer(200 / SHIP.len));
  });
});

describe("палуба, трап и якорь", () => {
  it("таблица палубы сервера равна формуле корпуса, область ходьбы совпадает с сервером", () => {
    expect(SHIP.deck).toEqual(srv2.SHIP.deck);
    SHIP.deck.half.forEach((h, i) => expect(Math.abs(h - deckHalf(i * SHIP.deck.step))).toBeLessThan(0.06));
    expect(walkRects(36, false, false, [], true, false, 2)).toEqual(srvMap.walkRects(36, false, false, [], true, false, 2));
  });

  it("восемь мест на палубе проходимы и поднимаются над водой вместе с палубой", () => {
    const walk = walkRects(36, false, false, [], true, false, 2);
    for (const [v, u] of DECK_SPOTS) {
      expect(insideRects(SHIP.berth.cx + v, SHIP.berth.y0 + u, walk)).toBe(true);
      expect(shipDeckLift(SHIP.berth.cx + v, SHIP.berth.y0 + u)).toBeCloseTo(deckU(u) - 18, 5);
    }
  });

  it("высота пола: настил 0, по трапу растёт монотонно до палубы, за бортом 0", () => {
    const y = SHIP.berth.y0 + SHIP.deck.ramp.u;
    expect(shipDeckLift(-120, y)).toBe(0);
    let prev = 0;
    for (let x = -150; x >= -200; x -= 5) {
      const h = shipDeckLift(x, y);
      expect(h).toBeGreaterThanOrEqual(prev);
      prev = h;
    }
    expect(prev).toBeGreaterThan(25);
    expect(shipDeckLift(-400, y)).toBe(0);
  });

  it("корабль на ходу: скорость только при спуске, у причала след отсутствует", () => {
    const mk = (launch: 0 | 1 | 2, k: number) => ({ stage: 9, sd: [0, 0, 0, 0], p: 0, building: false, launch, launchT: 0, launchAt: launch === 1 ? 0 : null, rate: 1, at: 0, _k: k, nav: emptyNavState(), navRow: null });
    expect(shipPlace(mk(2, 0), 0)?.speed).toBe(0);
    expect(shipPlace(mk(1, 0), SHIP.launchMs * 0.8)?.speed).toBeGreaterThan(0.05);
    expect(shipPlace(mk(1, 0), SHIP.launchMs * 1.2)?.speed).toBe(0);
  });

  it("полосы ограждения идут по порядку вдоль борта и не пересекаются", () => {
    let prevX = Infinity;
    for (let i = 0; i < RAIL_SLICES; i++) {
      const s = railSlice(i);
      expect(s.x1).toBeGreaterThan(s.x0);
      if (i > 0) expect(s.x1 - 3).toBeLessThanOrEqual(prevX + 0.01);
      expect(i === 0 || s.depth > railSlice(i - 1).depth).toBe(true);
      prevX = s.x0 + 3;
    }
  });

  it("якорь поднимается и опускается плавно за 3.2 с и не перелетает цель", () => {
    let k = 1;
    for (let t = 0; t < 1600; t += 100) k = anchorStep(k, 0, 100);
    expect(k).toBeCloseTo(0.5, 5);
    for (let t = 0; t < 3000; t += 100) k = anchorStep(k, 0, 100);
    expect(k).toBe(0);
    expect(anchorStep(0.99, 1, 500)).toBe(1);
    expect(anchorStep(0.3, 0.3, 100)).toBe(0.3);
  });
});
