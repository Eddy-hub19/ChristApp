/**
 * Небесный архипелаг (глава 20, зона 13): облачные острова, белый камень, лампы и маяки, остров Короля Бурь. Набор kingdomThemeKit.ts.
 */
import { ell, post, prism, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const SAND = { l: "#c8d4e4", r: "#8fa0bc", t: "#f0f6ff", line: "rgba(40,60,100,0.3)" };

const cloud = (x: number, y: number): Piece =>
  mk(x, y, 100, ({ c, P, z }) => {
    prism(c, P, z, x - 14, y - 26, x + 14, y + 26, 0, 20, SAND, 2);
    const p = P(x, y);
    ell(c, p.X, p.Y - 24 * z, 8 * z, 4 * z, "#ffffff");
  });

const obelisk = (x: number, y: number): Piece =>
  mk(x, y, 140, ({ c, P, z }) => {
    prism(c, P, z, x - 10, y - 10, x + 10, y + 10, 0, 70, SAND, 3);
    prism(c, P, z, x - 5, y - 5, x + 5, y + 5, 70, 12, { ...SAND, t: "#ffffff", l: "#d8e6fa", r: "#9ab4d8" });
  });

const markers: Record<string, (a: MarkerArgs) => void> = {
  nest: ({ c, P, z, x, y }) => {
    const p = P(x, y);
    prism(c, P, z, x - 22, y - 30, x + 22, y + 30, 0, 14, SAND, 1);
    ell(c, p.X, p.Y - 18 * z, 14 * z, 5 * z, "#2a2418");
  },
  torch: ({ c, P, z, x, y, id, seen, now }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 52, 3, SAND);
    ell(c, p.X, p.Y - 56 * z, 8 * z, 4 * z, "#3a2e18");
    if (id >= 21 && id <= 23 ? seen : true) {
      const g = c.createRadialGradient(p.X, p.Y - 66 * z, 1, p.X, p.Y - 66 * z, 34 * z);
      g.addColorStop(0, id >= 21 ? "#fff0a0" : "#ffb040");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(p.X, p.Y - 66 * z, 34 * z * (1 + Math.sin(now / 140) * 0.06), 0, Math.PI * 2);
      c.fill();
    }
  },
};

export const skyArt = themedArt({
  bg: ["#2a4a7a", "#0e1c38"],
  rim: ["#1a2c52", "#4a6a9a"],
  floor: (s) => (s === 9 ? "#e8eef8" : s === 7 ? "#4a4a7a" : "#d0dcec"),
  strip: (s) => (s === 5 || s === 9 ? "#8ab4e8" : null),
  speck: "rgba(30,20,8,0.35)",
  dark: (world, def) => (world.mySection() === 7 ? 0.6 : def.dark),
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [obelisk(r.x0 + 24, r.y0 + 24), obelisk(r.x1 - 24, r.y0 + 24)];
    if (s === 3 || s === 5) out.push(cloud(r.x0 + 60, r.y1 - 40), cloud(r.x1 - 60, r.y1 - 40));
    void def;
    void rnd;
    return out;
  },
  markers,
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    for (const s of def.sections) {
      if (!world.zoneOpen(def.id, s.id)) continue;
      const r = s.walk[0];
      out.push({ x: r.x0 + 24, y: r.y0 + 24, r: 160, k: 0.85, tint: "rgba(255,255,255,0.14)" }, { x: r.x1 - 24, y: r.y0 + 24, r: 160, k: 0.85, tint: "rgba(255,255,255,0.14)" });
    }
    return out;
  },
});
