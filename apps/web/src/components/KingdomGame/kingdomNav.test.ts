import { describe, expect, it } from "vitest";
import { angDiff, applyNavFlags, atBerth, BERTH, deckStep, emptyNavState, NAV_FLAGS, NavTrack } from "./kingdomNav";

/** Строка хода: [x, y, курс*1000, v*10, ω*1000, якорь%, паруса%, флаги, рулевой+1, трап%]. */
const row = (x: number, y: number, h: number, v = 0, w = 0, flags = 0, helm = 0): number[] => [x, y, Math.round(h * 1000), v * 10, Math.round(w * 1000), 0, 100, flags, helm, 0];

describe("kingdomNav: углы и флаги", () => {
  it("angDiff даёт кратчайшую разность в (-π, π]", () => {
    expect(angDiff(0.1, -0.1)).toBeCloseTo(0.2, 9);
    expect(angDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(-0.2, 9);
    expect(angDiff(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(0.2, 9);
    expect(angDiff(7 * Math.PI, Math.PI)).toBeCloseTo(0, 9);
    expect(Math.abs(angDiff(Math.PI, 0))).toBeCloseTo(Math.PI, 9);
  });

  it("флаги хода раскладываются в состояние, рулевой хранится как слот (+1 на проводе)", () => {
    const s = emptyNavState();
    applyNavFlags(s, NAV_FLAGS.docking | NAV_FLAGS.sailWant | NAV_FLAGS.gwWant, 3);
    expect(s).toEqual({ moored: false, docking: true, anchorWant: false, sailWant: true, gwWant: true, gwDown: false, helm: 2, phase: 0, thrust: 0 });
    applyNavFlags(s, (2 << 6) | (2 << 9), 1);
    expect([s.phase, s.thrust]).toEqual([2, -1]);
    applyNavFlags(s, NAV_FLAGS.moored | NAV_FLAGS.anchorWant | NAV_FLAGS.gwDown, 0);
    expect(s.moored && s.anchorWant && s.gwDown).toBe(true);
    expect(s.helm).toBe(-1);
  });

  it("у причала (игроки в мире) - только пришвартованный и не в процессе подхода", () => {
    const s = emptyNavState();
    expect(atBerth(s)).toBe(true);
    s.docking = true;
    expect(atBerth(s)).toBe(false);
    s.docking = false;
    s.moored = false;
    expect(atBerth(s)).toBe(false);
  });
});

describe("kingdomNav: NavTrack", () => {
  it("сброс ставит единственный отсчёт: корабль там, где сказал сервер", () => {
    const t = new NavTrack();
    t.reset(row(-100, 2000, 1.2, 8, 0.05));
    const r = t.at(123456);
    expect([r.x, r.y]).toEqual([-100, 2000]);
    expect(r.h).toBeCloseTo(1.2, 3);
    expect(r.v).toBeCloseTo(8, 6);
    expect(r.w).toBeCloseTo(0.05, 6);
  });

  it("между отсчётами поза линейна, до первого - первый, после последнего - последний", () => {
    const t = new NavTrack();
    t.push(1000, row(0, 0, 0.5));
    t.push(1100, row(10, 20, 0.7));
    expect(t.at(900).x).toBe(0);
    expect(t.at(1050).x).toBeCloseTo(5, 9);
    expect(t.at(1050).y).toBeCloseTo(10, 9);
    expect(t.at(1050).h).toBeCloseTo(0.6, 9);
    expect(t.at(5000).x).toBe(10);
  });

  it("устаревший или повторный отсчёт игнорируется, буфер ограничен", () => {
    const t = new NavTrack();
    t.push(1000, row(1, 1, 0));
    t.push(1000, row(9, 9, 0));
    t.push(900, row(9, 9, 0));
    expect(t.size).toBe(1);
    for (let i = 1; i < 30; i++) t.push(1000 + i * 100, row(i, i, 0));
    expect(t.size).toBeLessThanOrEqual(10);
  });

  it("курс переходит через ±π без разворота: полный круг по кругу нигде не прыгает", () => {
    const t = new NavTrack();
    let worst = 0;
    let prev = NaN;
    for (let i = 0; i < 120; i++) {
      const h = Math.atan2(Math.sin(i * 0.1), Math.cos(i * 0.1));
      t.push(1000 + i * 100, row(0, 0, h));
      const r = t.at(1000 + i * 100 - 50);
      if (!Number.isNaN(prev)) worst = Math.max(worst, Math.abs(r.h - prev));
      prev = r.h;
    }
    expect(worst).toBeLessThan(0.2);
  });
});

describe("kingdomNav: палуба", () => {
  it("швартовка совпадает с серверной картой", () => {
    expect(BERTH.h).toBeCloseTo(Math.PI / 2, 9);
    expect(BERTH.x).toBe(-252);
    expect(BERTH.y).toBe(2860);
  });

  it("шаг по палубе зависит от курса корабля: ввод «вперёд по курсу» двигает к носу при любом курсе", () => {
    for (const h of [0, 0.9, Math.PI / 2, 2.4, -1.3, Math.PI]) {
      const [lv, lu] = deckStep(0, 200, h, h, 2);
      expect(lv).toBeCloseTo(0, 6);
      expect(lu).toBeCloseTo(202, 6);
    }
  });

  it("шаг в стену каюты или за борт не уводит с палубы", () => {
    let lv = 0;
    let lu = 200;
    for (let i = 0; i < 400; i++) [lv, lu] = deckStep(lv, lu, 0, Math.PI / 2, 3);
    expect(Math.abs(lv)).toBeLessThan(80);
  });
});
