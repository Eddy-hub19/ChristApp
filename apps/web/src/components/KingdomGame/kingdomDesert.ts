/**
 * Пустыня миражей (глава 16, зона 9): дюны, кактусы, кости, дрожащий воздух, миражи, оазис. Набор kingdomThemeKit.ts.
 */
import { ell, poly, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const cactus = (x: number, y: number): Piece =>
  mk(x, y, 90, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 10 * z, 4 * z, "rgba(0,0,0,0.25)");
    c.strokeStyle = "#4f8a3a";
    c.lineCap = "round";
    c.lineWidth = 8 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y);
    c.lineTo(p.X, p.Y - 44 * z);
    c.stroke();
    c.lineWidth = 5 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y - 20 * z);
    c.lineTo(p.X - 12 * z, p.Y - 20 * z);
    c.lineTo(p.X - 12 * z, p.Y - 34 * z);
    c.moveTo(p.X, p.Y - 28 * z);
    c.lineTo(p.X + 11 * z, p.Y - 28 * z);
    c.lineTo(p.X + 11 * z, p.Y - 40 * z);
    c.stroke();
  });

const bones = (x: number, y: number): Piece =>
  mk(x, y, 60, ({ c, P, z }) => {
    const p = P(x, y);
    c.strokeStyle = "#e8e0cc";
    c.lineWidth = 3 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(p.X - 12 * z, p.Y);
    c.lineTo(p.X + 12 * z, p.Y - 3 * z);
    c.moveTo(p.X - 8 * z, p.Y - 7 * z);
    c.lineTo(p.X + 8 * z, p.Y + 3 * z);
    c.stroke();
  });

const markers: Record<string, (a: MarkerArgs) => void> = {
  mirage: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    c.globalAlpha = seen ? 0.35 : 0.55 + 0.2 * Math.sin(now / 300 + x);
    ell(c, p.X, p.Y - 20 * z, 22 * z, 34 * z, seen ? "#9ad8cc" : "#b8e0f0");
    poly(c, [{ X: p.X - 22 * z, Y: p.Y - 4 * z }, { X: p.X - 12 * z, Y: p.Y - 50 * z }, { X: p.X + 12 * z, Y: p.Y - 50 * z }, { X: p.X + 22 * z, Y: p.Y - 4 * z }], seen ? "rgba(150,230,210,0.4)" : "rgba(220,240,255,0.4)");
    c.globalAlpha = 1;
  },
  statue: ({ c, P, z, x, y }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 36 * z, 12 * z, "rgba(0,0,0,0.25)");
    ell(c, p.X, p.Y - 16 * z, 34 * z, 16 * z, "#c8a868");
    ell(c, p.X + 16 * z, p.Y - 34 * z, 14 * z, 14 * z, "#d0b078");
    ell(c, p.X + 20 * z, p.Y - 36 * z, 2 * z, 2 * z, "#222");
  },
};

export const desertArt = themedArt({
  bg: ["#e8c880", "#b8904a"],
  rim: ["#a8803c", "#c8a058"],
  floor: (s) => (s === 6 ? "#9ab05a" : s === 4 || s === 8 ? "#d0aa68" : "#dcb874"),
  strip: (s) => (s === 7 ? "#a8553a" : null),
  speck: "rgba(150,110,50,0.3)",
  dark: (world, def) => (world.mySection() === 5 ? 0.45 : def.dark),
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [];
    for (let i = 0; i < 3; i++) {
      const x = r.x0 + 20 + rnd() * (r.x1 - r.x0 - 40);
      const y = i % 2 ? r.y1 - 10 : r.y0 + 10;
      if (!def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) out.push(i === 2 ? bones(x, y) : cactus(x, y));
    }
    void s;
    return out;
  },
  markers,
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    if (world.pointSeen(def.id, 2)) out.push({ x: def.points[2].x, y: def.points[2].y, r: 160, k: 0.5, tint: "rgba(255,200,100,0.12)" });
    return out;
  },
});
