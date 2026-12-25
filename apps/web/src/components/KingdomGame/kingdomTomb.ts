/**
 * Гробница Золотого Руна (глава 17, зона 10): пирамида из песчаника, иероглифы, саркофаги, светильники-звёзды, чертог Барана. Набор kingdomThemeKit.ts.
 */
import { ell, post, prism, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const SAND = { l: "#8a6e3e", r: "#5f4a28", t: "#a8884c", line: "rgba(0,0,0,0.35)" };

const sarcophagus = (x: number, y: number): Piece =>
  mk(x, y, 100, ({ c, P, z }) => {
    prism(c, P, z, x - 14, y - 26, x + 14, y + 26, 0, 20, SAND, 2);
    const p = P(x, y);
    ell(c, p.X, p.Y - 24 * z, 8 * z, 4 * z, "#e8c050");
  });

const obelisk = (x: number, y: number): Piece =>
  mk(x, y, 140, ({ c, P, z }) => {
    prism(c, P, z, x - 10, y - 10, x + 10, y + 10, 0, 70, SAND, 3);
    prism(c, P, z, x - 5, y - 5, x + 5, y + 5, 70, 12, { ...SAND, t: "#e8c050", l: "#c8a030", r: "#9a7a20" });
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

export const tombArt = themedArt({
  bg: ["#1c1608", "#0c0904"],
  rim: ["#120d05", "#2a2010"],
  floor: (s) => (s === 9 ? "#8a7040" : s === 7 ? "#4a4458" : "#6a5632"),
  strip: (s) => (s === 5 || s === 9 ? "#7a2a28" : null),
  speck: "rgba(30,20,8,0.35)",
  dark: (world, def) => (world.mySection() === 7 ? 0.78 : def.dark),
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [obelisk(r.x0 + 24, r.y0 + 24), obelisk(r.x1 - 24, r.y0 + 24)];
    if (s === 3 || s === 5) out.push(sarcophagus(r.x0 + 60, r.y1 - 40), sarcophagus(r.x1 - 60, r.y1 - 40));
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
      out.push({ x: r.x0 + 24, y: r.y0 + 24, r: 160, k: 0.85, tint: "rgba(255,190,80,0.16)" }, { x: r.x1 - 24, y: r.y0 + 24, r: 160, k: 0.85, tint: "rgba(255,190,80,0.16)" });
    }
    return out;
  },
});
