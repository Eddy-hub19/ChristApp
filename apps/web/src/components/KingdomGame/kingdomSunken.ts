/**
 * Затонувший город Лазурь (глава 15, зона 8): подводные улицы, водоросли, колокола, жемчужные залы, подводные огни. Набор kingdomThemeKit.ts.
 */
import { ell, post, prism, WOOD, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const SAND = { l: "#6a8a8e", r: "#4a666a", t: "#86a6a8", line: "rgba(0,0,0,0.3)" };

const kelp = (x: number, y: number, seed: number): Piece =>
  mk(x, y, 100, ({ c, P, z, now }) => {
    const p = P(x, y);
    c.strokeStyle = "#2f8a5a";
    c.lineCap = "round";
    c.lineWidth = 4 * z;
    for (let i = -1; i <= 1; i++) {
      const sw = Math.sin(now / 800 + seed + i) * 6 * z;
      c.beginPath();
      c.moveTo(p.X + i * 6 * z, p.Y);
      c.bezierCurveTo(p.X + i * 6 * z + sw, p.Y - 25 * z, p.X + i * 6 * z - sw, p.Y - 50 * z, p.X + i * 8 * z + sw, p.Y - (70 + (i & 1) * 14) * z);
      c.stroke();
    }
  });

const fish = (x: number, y: number, seed: number): Piece =>
  mk(x, y, 80, ({ c, P, z, now }) => {
    const p = P(x + Math.sin(now / 1500 + seed) * 20, y);
    const dir = Math.cos(now / 1500 + seed) > 0 ? 1 : -1;
    ell(c, p.X, p.Y - 50 * z, 8 * z, 4 * z, "#f0b050");
    c.fillStyle = "#f0b050";
    c.beginPath();
    c.moveTo(p.X - dir * 8 * z, p.Y - 50 * z);
    c.lineTo(p.X - dir * 14 * z, p.Y - 54 * z);
    c.lineTo(p.X - dir * 14 * z, p.Y - 46 * z);
    c.fill();
  });

const markers: Record<string, (a: MarkerArgs) => void> = {
  bell: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 60, 3, WOOD);
    const sw = seen ? Math.sin(now / 160) * 3 * z : 0;
    ell(c, p.X + sw, p.Y - 48 * z, 12 * z, 14 * z, seen ? "#7adbc6" : "#c89a30");
    ell(c, p.X + sw, p.Y - 36 * z, 14 * z, 4 * z, seen ? "#4aa88f" : "#8e6a1c");
  },
  nest: ({ c, P, z, x, y }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 38 * z, 13 * z, "#14262a");
    for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 14 * z, p.Y - 8 * z, 5 * z, 8 * z, "#26363a");
    ell(c, p.X, p.Y - 10 * z, 5 * z, 3 * z, "#d8e84a");
  },
  torch: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 46, 3, WOOD);
    ell(c, p.X, p.Y - 50 * z, 8 * z, 4 * z, "#2a3a3c");
    if (seen) {
      const g = c.createRadialGradient(p.X, p.Y - 62 * z, 1, p.X, p.Y - 62 * z, 32 * z);
      g.addColorStop(0, "#6aa8ff");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(p.X, p.Y - 62 * z, 32 * z * (1 + Math.sin(now / 150) * 0.06), 0, Math.PI * 2);
      c.fill();
    }
  },
  pedestal: ({ c, P, z, x, y, seen }) => {
    const p = P(x, y);
    prism(c, P, z, x - 16, y - 12, x + 16, y + 12, 0, 22, SAND, 1);
    ell(c, p.X, p.Y - 28 * z, 8 * z, 8 * z, seen ? "#f4e8f0" : "#4a5a60");
  },
};

export const sunkenArt = themedArt({
  bg: ["#0b3550", "#05192a"],
  rim: ["#06222e", "#0e3a48"],
  floor: (s) => (s === 5 || s === 9 ? "#5a7e86" : "#4a6a72"),
  strip: (s) => (s === 1 || s === 8 ? "#3a5a62" : null),
  speck: "rgba(10,40,50,0.3)",
  waves: "rgba(170,230,240,0.09)",
  dark: (world, def) => (world.mySection() === 6 ? 0.72 : def.dark),
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [];
    for (let i = 0; i < 4; i++) {
      const x = r.x0 + 20 + rnd() * (r.x1 - r.x0 - 40);
      const y = i % 2 ? r.y1 - 10 : r.y0 + 10;
      if (!def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) out.push(kelp(x, y, i + s));
    }
    out.push(fish(r.x0 + 120, r.y0 + 100, s), fish(r.x0 + 280, r.y0 + 160, s + 3));
    return out;
  },
  markers,
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    for (const s of def.sections) if (world.zoneOpen(def.id, s.id)) out.push({ x: (s.walk[0].x0 + s.walk[0].x1) / 2, y: (s.walk[0].y0 + s.walk[0].y1) / 2, r: 200, k: 0.8, tint: "rgba(120,200,255,0.1)" });
    for (const id of [21, 22, 23]) if (world.pointSeen(def.id, id)) out.push({ x: def.points[id].x, y: def.points[id].y, r: 150, k: 0.9, tint: "rgba(110,170,255,0.22)" });
    return out;
  },
});
