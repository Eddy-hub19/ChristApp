/**
 * Туманные топи (глава 14, зона 6): мостки над водой, мёртвые деревья, камыш, туман, поселение жаб, блуждающие огни, башня.
 * Два вида одной зоны: отравленное болото и очищенное (точка 29 осмотрена) - второй остаётся навсегда.
 */
import { ell, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { interiorAt } from "./kingdomMap";
import { drawFog } from "./kingdomSwampFog";
import { drawHerb, lilyPiece, toadHut, toadPiece, towerPiece } from "./kingdomSwampVillage";
import type { KingdomWorld } from "./kingdomWorld";
import type { ZoneArt } from "./kingdomZoneArt";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import type { MineLight } from "./kingdomMine";

const WISP: Record<number, string> = { 9: "#6af0e0", 10: "#8af06a", 11: "#f0e46a" };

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
    drawHerb(c, p.X, p.Y, z, now, id - 21, seen);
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

/** Точка, осмотр которой очищает болото навсегда. */
export const SWAMP_ZONE = 6;
export const CLEANSE_POINT = 29;

const theme = (clean: boolean) => themedArt({
  bg: clean ? ["#3f8f96", "#1f5560"] : ["#10201a", "#08120f"],
  rim: clean ? ["#2c6a5a", "#5a9a62"] : ["#0b1511", "#18271f"],
  floor: (s) => (clean ? (s % 3 === 1 ? "#7fae52" : "#8bb85a") : s === 0 || s === 5 || s === 8 ? "#5c4a30" : s === 4 ? "#3e4a38" : "#4d4430"),
  strip: (s) => (s === 1 || s === 8 ? "#6b5a3a" : null),
  speck: clean ? "rgba(46,96,36,0.3)" : "rgba(15,25,15,0.35)",
  waves: clean ? "rgba(220,250,255,0.28)" : "rgba(120,170,140,0.07)",
  dark: (world, def) => {
    if (clean) return 0.08;
    const s = world.mySection();
    if (s === 3) return 0.76;
    return world.chapter === 70 || s === 9 ? 0.66 : def.dark;
  },
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [];
    for (let i = 0; i < 3; i++) {
      const x = r.x0 + 30 + rnd() * (r.x1 - r.x0 - 60);
      const y = i % 2 ? r.y1 - 8 : r.y0 + 8;
      if (!def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 70)) out.push(clean ? liveTree(x, y, Math.round(rnd() * 5)) : deadTree(x, y, Math.round(rnd() * 5)));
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
    // кувшинки у кромки воды: на очищенном - с цветами и гуще
    for (let i = 0; i < (clean ? 7 : 2); i++) {
      const x = r.x0 + 20 + rnd() * (r.x1 - r.x0 - 40);
      const y = i % 2 ? r.y1 + 30 + rnd() * 30 : r.y0 - 30 - rnd() * 30;
      out.push(lilyPiece(x, y, clean ? i : 1));
    }
    if (s === 1) {
      // поселение: пока вода отравлена, жители прячутся; после очистки выходят все
      out.push(toadHut(r.x0 + 70, r.y0 - 6, clean, 1), toadHut(r.x1 - 60, r.y0 - 16, clean, 2), toadHut(r.x0 + 150, r.y1 + 52, clean, 3));
      out.push(toadPiece(r.x0 + 96, r.y0 + 40, { shy: !clean, seed: 4 }));
      if (clean) for (const [dx, dy, seed] of [[200, 30, 5], [250, 220, 6], [70, 200, 7], [340, 210, 8]] as const) out.push(toadPiece(r.x0 + dx, r.y0 + dy, { seed }));
    }
    if (s === 6) out.push(toadHut(r.x0 + 120, r.y0 - 10, true, 9), toadPiece(r.x0 + 168, r.y0 + 34, { elder: true, seed: 2 }));
    return out;
  },
  markers,
  figures: (kind, x, y) => (kind === "totem" ? [toadPiece(x + 40, y + 26, { shy: !clean, seed: 3 })] : []),
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    for (const s of def.sections) {
      if (!world.zoneOpen(def.id, s.id)) continue;
      const r = s.walk[0];
      out.push({ x: r.x0 + 40, y: r.y0 + 24, r: 170, k: 0.85, tint: "rgba(130,230,150,0.15)" });
    }
    if (clean) return out;
    for (const id of [9, 10, 11]) if (world.zoneOpen(def.id, 3) && !world.pointSeen(def.id, id)) out.push({ x: def.points[id].x, y: def.points[id].y, r: 90, k: 0.8, tint: "rgba(140,240,220,0.18)" });
    if (world.pointSeen(def.id, 20)) out.push({ x: def.points[19].x, y: def.points[19].y, r: 140, k: 0.9, tint: "rgba(150,240,110,0.2)" });
    return out;
  },
});

const foul = theme(false);
const pure = theme(true);

export const swampCleansed = (world: KingdomWorld) => world.pointSeen(SWAMP_ZONE, CLEANSE_POINT);
const art = (world: KingdomWorld): ZoneArt => (swampCleansed(world) ? pure : foul);

/** Густота тумана по участку: гуще всего на высадке и у башни, пока её лучи не рассеяли его. */
export function swampFog(world: KingdomWorld, section: number): number {
  if (swampCleansed(world)) return 0;
  if (section === 8 || section === 9) return world.pointSeen(SWAMP_ZONE, 26) ? 0.3 : 0.9;
  if (world.pointSeen(SWAMP_ZONE, 26)) return 0.3;
  return section === 0 ? 0.85 : section === 3 ? 0.7 : 0.55;
}

export const swampArt: ZoneArt = {
  floor: (c, P, z, world, def, now, W, H) => art(world).floor(c, P, z, world, def, now, W, H),
  pieces: (world, def) => {
    const base = art(world).pieces(world, def);
    // башня с лучами стоит над своим участком, когда он открыт
    if (!world.zoneOpen(def.id, 8)) return base;
    const r = def.sections[8].walk[0];
    tower ??= towerPiece(r.x1 - 60, r.y0 - 20, () => lit);
    lit = world.pointSeen(SWAMP_ZONE, 24) && world.pointSeen(SWAMP_ZONE, 25);
    if (joined?.base !== base) joined = { base, all: [...base, tower].sort((a, b) => a.d - b.d) };
    return joined.all;
  },
  lights: (world, def) => art(world).lights(world, def),
  dark: (world, def) => art(world).dark(world, def),
  ground: foul.ground,
  over: (c, W, H, world, def, now, scr, z) => {
    const eyes = world.players.filter((p) => p?.online && interiorAt(p.x, p.y) === def.id).map((p) => scr(p.x, p.y));
    drawFog(c, W, H, now, swampFog(world, world.mySection()), eyes, z);
  },
};

let tower: Piece | null = null;
let lit = false;
let joined: { base: Piece[]; all: Piece[] } | null = null;

function liveTree(x: number, y: number, seed: number): Piece {
  return mk(x, y, 110, ({ c, P, z, now }) => {
    const p = P(x, y);
    const sw = Math.sin(now / 1100 + seed) * 2 * z;
    ell(c, p.X, p.Y, 12 * z, 4 * z, "rgba(0,0,0,0.25)");
    c.strokeStyle = "#6a4a2c";
    c.lineCap = "round";
    c.lineWidth = 6 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y);
    c.quadraticCurveTo(p.X + 4 * z, p.Y - 30 * z, p.X + sw, p.Y - 56 * z);
    c.stroke();
    for (const [dx, dy, r] of [[-15, -62, 17], [15, -66, 18], [0, -82, 20]] as const) ell(c, p.X + dx * z + sw, p.Y + dy * z, r * z, r * 0.85 * z, seed % 2 ? "#4f9a46" : "#62ad4c");
  });
}
