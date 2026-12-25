/**
 * Проклятые болота (глава 13, зона 6): мостки над чёрной водой, мёртвые деревья, камыш, туман, светлячки, деревня лягушек, блуждающие огни.
 * Оформление собрано из набора kingdomThemeKit.ts: здесь только то, что у болот своё.
 */
import { ell, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const WISP: Record<number, string> = { 9: "#6af0e0", 10: "#8af06a", 11: "#f0e46a" };
const HERB: Record<number, string> = { 21: "#e5483d", 22: "#4aa3f0", 23: "#f0d24a" };

function deadTree(x: number, y: number, seed: number): Piece {
  return mk(x, y, 110, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 12 * z, 4 * z, "rgba(0,0,0,0.3)");
    c.strokeStyle = "#2f2a22";
    c.lineCap = "round";
    c.lineWidth = 5 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y);
    c.quadraticCurveTo(p.X + 5 * z, p.Y - 40 * z, p.X + (seed % 2 ? 4 : -4) * z, p.Y - 78 * z);
    c.stroke();
    c.lineWidth = 2.6 * z;
    for (const [dx, dy, ex, ey] of [[0, -50, 20, -72], [2, -60, -22, -84], [3, -70, 14, -100]] as const) {
      c.beginPath();
      c.moveTo(p.X + dx * z, p.Y + dy * z);
      c.lineTo(p.X + ex * z * (seed % 2 ? 1 : -1), p.Y + ey * z);
      c.stroke();
    }
  });
}

function reeds(x: number, y: number, seed: number): Piece {
  return mk(x, y, 60, ({ c, P, z, now }) => {
    const p = P(x, y);
    c.strokeStyle = "#6b7a3a";
    c.lineWidth = 2 * z;
    for (let i = -2; i <= 2; i++) {
      const sw = Math.sin(now / 900 + seed + i) * 3 * z;
      c.beginPath();
      c.moveTo(p.X + i * 5 * z, p.Y);
      c.quadraticCurveTo(p.X + i * 5 * z + sw, p.Y - 20 * z, p.X + i * 7 * z + sw, p.Y - (34 + (i & 1) * 8) * z);
      c.stroke();
      ell(c, p.X + i * 7 * z + sw, p.Y - (36 + (i & 1) * 8) * z, 2 * z, 5 * z, "#5a4426");
    }
  });
}

function frog(x: number, y: number, seed: number): Piece {
  return mk(x, y, 60, ({ c, P, z, now }) => {
    const p = P(x, y);
    const hop = Math.max(0, Math.sin(now / 700 + seed)) * 5 * z;
    ell(c, p.X, p.Y + 1 * z, 10 * z, 3.5 * z, "rgba(0,0,0,0.3)");
    ell(c, p.X, p.Y - 7 * z - hop, 10 * z, 8 * z, "#5aa04a");
    ell(c, p.X, p.Y - 5 * z - hop, 6 * z, 4 * z, "#c8e090");
    ell(c, p.X - 5 * z, p.Y - 14 * z - hop, 3 * z, 3 * z, "#e8f0b0");
    ell(c, p.X + 5 * z, p.Y - 14 * z - hop, 3 * z, 3 * z, "#e8f0b0");
    ell(c, p.X - 5 * z, p.Y - 14 * z - hop, 1.2 * z, 1.8 * z, "#111");
    ell(c, p.X + 5 * z, p.Y - 14 * z - hop, 1.2 * z, 1.8 * z, "#111");
  });
}

const markers: Record<string, (a: MarkerArgs) => void> = {
  totem: ({ c, P, z, x, y, seen, col }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 80, 7, { l: "#6a5a3a", r: "#4a3e28", t: "#82704a", line: "#000" });
    ell(c, p.X, p.Y - 62 * z, 14 * z, 11 * z, "#5aa04a");
    ell(c, p.X - 6 * z, p.Y - 68 * z, 3.4 * z, 3.4 * z, "#e8f0b0");
    ell(c, p.X + 6 * z, p.Y - 68 * z, 3.4 * z, 3.4 * z, "#e8f0b0");
    c.fillStyle = seen ? col : "#222";
    c.fillRect(p.X - 7 * z, p.Y - 56 * z, 14 * z, 3 * z);
  },
  spring: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 30 * z, 11 * z, "#1b1f1a");
    ell(c, p.X, p.Y, 25 * z, 8.5 * z, seen ? "#2a3a30" : "#0d100d");
    c.strokeStyle = "rgba(120,160,140,0.35)";
    c.lineWidth = z;
    c.beginPath();
    c.ellipse(p.X, p.Y, (10 + ((now / 80) % 14)) * z, (4 + ((now / 80) % 14) * 0.35) * z, 0, 0, Math.PI * 2);
    c.stroke();
  },
  wisp: ({ c, P, z, x, y, id, seen, now }) => {
    const p = P(x, y);
    const col = WISP[id] ?? "#8af";
    const bob = Math.sin(now / 500 + id) * 7 * z;
    const g = c.createRadialGradient(p.X, p.Y - 34 * z + bob, 1, p.X, p.Y - 34 * z + bob, 26 * z);
    g.addColorStop(0, seen ? "rgba(255,255,255,0.35)" : col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(p.X, p.Y - 34 * z + bob, 26 * z, 0, Math.PI * 2);
    c.fill();
    ell(c, p.X, p.Y - 34 * z + bob, 4 * z, 4 * z, "#fff");
  },
  stone: ({ c, P, z, x, y, id, seen }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 22 * z, 8 * z, "rgba(0,0,0,0.35)");
    ell(c, p.X, p.Y - 3 * z, 20 * z, 8 * z, id === 12 ? "#4d5a52" : "#5d6a60");
    ell(c, p.X - 3 * z, p.Y - 6 * z, 13 * z, 4 * z, seen ? "#74dbc6" : "#7d8a80");
  },
  herb: ({ c, P, z, x, y, id, seen, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 14 * z, 5 * z, "#3a3a22");
    c.strokeStyle = "#4fa03a";
    c.lineWidth = 2 * z;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      c.moveTo(p.X + i * 5 * z, p.Y);
      c.lineTo(p.X + i * 6 * z, p.Y - 22 * z);
      c.stroke();
    }
    const col = seen ? "#74dbc6" : HERB[id] ?? "#fff";
    ell(c, p.X, p.Y - 26 * z, (6 + Math.sin(now / 400 + id)) * z, 6 * z, col);
  },
  cleared: ({ c, P, z, x, y, seen }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 18 * z, 6 * z, seen ? "#4a6a3a" : "#2a2a1e");
    poly(c, [{ X: p.X - 4 * z, Y: p.Y }, { X: p.X, Y: p.Y - 20 * z }, { X: p.X + 4 * z, Y: p.Y }], seen ? "#6fd04a" : "#4a4a2a");
  },
  cauldron: ({ c, P, z, x, y, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 22 * z, 8 * z, "#2a2a2a");
    ell(c, p.X, p.Y - 14 * z, 18 * z, 14 * z, "#35353a");
    ell(c, p.X, p.Y - 24 * z, 15 * z, 5 * z, "#6ad04a");
    for (let i = 0; i < 3; i++) ell(c, p.X + (i - 1) * 8 * z, p.Y - (28 + ((now / 160 + i * 3) % 12)) * z, 2.2 * z, 2.2 * z, "rgba(160,240,120,0.6)");
  },
  mound: ({ c, P, z, x, y }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 36 * z, 13 * z, "#1b1a14");
    ell(c, p.X, p.Y - 7 * z, 28 * z, 12 * z, "#3a2f28");
    for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 12 * z, p.Y - 15 * z, 5 * z, 4 * z, "#6a2a2a");
  },
  stele: ({ c, P, z, x, y, seen, col }) => {
    const p = P(x, y);
    prism(c, P, z, x - 14, y - 9, x + 14, y + 9, 0, 56, { l: "#4a5a4e", r: "#2f3b32", t: "#66786a", line: "#111" }, 3);
    c.fillStyle = col;
    c.fillRect(p.X - 4 * z, p.Y - 44 * z, 8 * z, 3 * z);
    c.fillRect(p.X - 4 * z, p.Y - 38 * z, 8 * z, 3 * z);
    if (seen) c.fillRect(p.X - 4 * z, p.Y - 32 * z, 8 * z, 3 * z);
  },
  totemSeat: () => {},
};

export const swampArt = themedArt({
  bg: ["#10201a", "#08120f"],
  rim: ["#0b1511", "#18271f"],
  floor: (s) => (s === 0 || s === 5 || s === 8 ? "#5c4a30" : s === 4 ? "#3e4a38" : "#4d4430"),
  strip: (s) => (s === 1 || s === 8 ? "#6b5a3a" : null),
  speck: "rgba(15,25,15,0.35)",
  waves: "rgba(120,170,140,0.07)",
  dark: (world, def) => {
    const s = world.mySection();
    if (s === 3) return 0.76;
    return world.chapter === 70 || s === 9 ? 0.66 : def.dark;
  },
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [];
    for (let i = 0; i < 3; i++) {
      const x = r.x0 + 30 + rnd() * (r.x1 - r.x0 - 60);
      const y = i % 2 ? r.y1 - 8 : r.y0 + 8;
      if (!def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 70)) out.push(deadTree(x, y, Math.round(rnd() * 5)));
    }
    for (let i = 0; i < 6; i++) {
      const x = r.x0 + 16 + rnd() * (r.x1 - r.x0 - 32);
      const y = i % 2 ? r.y1 - 10 : r.y0 + 12;
      if (!def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 55)) out.push(reeds(x, y, i + s));
    }
    // фонарь секции: мостки освещены тусклым зелёным
    out.push(
      mk(r.x0 + 40, r.y0 + 24, 90, ({ c, P, z, now }) => {
        const p = P(r.x0 + 40, r.y0 + 24);
        post(c, P, z, r.x0 + 40, r.y0 + 24, 0, 54, 2, WOOD);
        c.fillStyle = `rgba(150,240,150,${0.7 + Math.sin(now / 300 + s) * 0.1})`;
        c.fillRect(p.X - 4 * z, p.Y - 64 * z, 8 * z, 10 * z);
      }),
    );
    return out;
  },
  markers,
  figures: (kind, x, y, id) => (kind === "door" && id === 3 ? [frog(x - 40, y + 20, 1), frog(x + 44, y + 16, 2)] : kind === "totem" ? [frog(x + 34, y + 20, 3)] : []),
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    for (const s of def.sections) {
      if (!world.zoneOpen(def.id, s.id)) continue;
      const r = s.walk[0];
      out.push({ x: r.x0 + 40, y: r.y0 + 24, r: 170, k: 0.85, tint: "rgba(130,230,150,0.15)" });
    }
    for (const id of [9, 10, 11]) if (world.zoneOpen(def.id, 3) && !world.pointSeen(def.id, id)) out.push({ x: def.points[id].x, y: def.points[id].y, r: 90, k: 0.8, tint: "rgba(140,240,220,0.18)" });
    if (world.pointSeen(def.id, 20)) out.push({ x: def.points[19].x, y: def.points[19].y, r: 140, k: 0.9, tint: "rgba(150,240,110,0.2)" });
    return out;
  },
});
