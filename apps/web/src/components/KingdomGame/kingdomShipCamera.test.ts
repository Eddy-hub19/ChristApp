import { describe, expect, it } from "vitest";
import { HELM_VIEW, ShipCamera } from "./kingdomShipCamera";

const run = (cam: ShipCamera, seconds: number, on: boolean, heading = 0, speed = 0) => {
  for (let i = 0; i < seconds * 60; i++) cam.step(1 / 60, on, heading, speed);
};
const ship = { x: 1000, y: 1000 };
const me = { sx: 100, sy: 200 };

describe("камера у штурвала", () => {
  it("отдаляется плавно: на телефоне сильнее, чем на компьютере, и возвращается", () => {
    const cam = new ShipCamera();
    cam.step(1 / 60, true, 0, 0);
    expect(cam.zoom(1400, 900)).toBeGreaterThan(0.97);
    run(cam, 5, true);
    expect(cam.zoom(1400, 900)).toBeCloseTo(1 / HELM_VIEW.desktop, 2);
    expect(cam.zoom(390, 844)).toBeCloseTo(1 / HELM_VIEW.phone, 2);
    run(cam, 6, false);
    expect(cam.zoom(390, 844)).toBe(1);
    expect(cam.focus(me, ship, 390, 844, 1).sx).toBeCloseTo(me.sx, 0);
  });

  it("смотрит вперёд по ходу, а на стоянке возвращается к кораблю", () => {
    const cam = new ShipCamera();
    const centre = { sx: 0, sy: (ship.x + ship.y) * 0.4 };
    run(cam, 6, true, Math.PI / 4, 64);
    const ahead = cam.focus(me, ship, 1400, 900, 1);
    expect(ahead.sx).toBeCloseTo(centre.sx, 0);
    expect(ahead.sy - centre.sy).toBeCloseTo(0.17 * 900, -1);
    run(cam, 8, true, Math.PI / 4, 0);
    expect(cam.focus(me, ship, 1400, 900, 1).sy).toBeCloseTo(centre.sy, 0);
  });

  it("при развороте сдвиг меняется без рывка", () => {
    const cam = new ShipCamera();
    run(cam, 6, true, 0, 64);
    const before = cam.focus(me, ship, 1400, 900, 1);
    cam.step(1 / 60, true, Math.PI, 64);
    const after = cam.focus(me, ship, 1400, 900, 1);
    expect(Math.hypot(after.sx - before.sx, after.sy - before.sy)).toBeLessThan(15);
  });
});
