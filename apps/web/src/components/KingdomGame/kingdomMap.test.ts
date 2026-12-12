import { describe, expect, it } from "vitest";
import { generateMap, mapHash, screenToWorldAngle, toIso } from "./kingdomMap";

describe("kingdomMap", () => {
  it("золотая карта совпадает с серверной (apps/backend kingdom.map.spec.ts)", () => {
    const m = generateMap(12345);
    expect(m.nodes.length).toBe(58);
    expect(mapHash(m)).toBe(110642337);
  });

  it("джойстик вверх по экрану двигает мир вдоль -x/-y (вверх в изометрии)", () => {
    const a = screenToWorldAngle(0, -1);
    const wx = Math.cos(a);
    const wy = Math.sin(a);
    const { sx, sy } = toIso(wx, wy);
    expect(Math.abs(sx)).toBeLessThan(1e-9);
    expect(sy).toBeLessThan(0);
  });

  it("вправо по экрану = вправо в проекции для любого угла", () => {
    for (let deg = 0; deg < 360; deg += 30) {
      const dx = Math.cos((deg * Math.PI) / 180);
      const dy = Math.sin((deg * Math.PI) / 180);
      const a = screenToWorldAngle(dx, dy);
      const p = toIso(Math.cos(a), Math.sin(a));
      expect(Math.sign(p.sx) * Math.sign(dx) >= 0 || Math.abs(dx) < 1e-9).toBe(true);
      expect(Math.sign(p.sy) * Math.sign(dy) >= 0 || Math.abs(dy) < 1e-9).toBe(true);
    }
  });
});
