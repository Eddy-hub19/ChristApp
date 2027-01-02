/**
 * Затопленный храм (глава 15, зона 7): зелёные каменные залы над водой, корни, чаши, зеркала, светильники, зал клятвы и покои Стража.
 * Два вида: под проклятием и освобождённый (точка 29 осмотрена). Набор kingdomThemeKit.ts; здесь только то, что у храма своё.
 */
import { ell, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { mk, themedArt, type MarkerArgs } from "./kingdomThemeKit";
import { fresco } from "./kingdomWardenFresco";
import { drawWardenGuardian } from "./kingdomWardenBoss";
import type { KingdomWorld } from "./kingdomWorld";
import type { ZoneArt } from "./kingdomZoneArt";
import type { MineLight } from "./kingdomMine";

const LAMP: Record<number, string> = { 18: "#6aa0f0", 19: "#6aa0f0", 20: "#6af0c0" };
const STONE = { l: "#3f4f46", r: "#2a362f", t: "#5a6e62", line: "rgba(0,0,0,0.35)" };

const column = (x: number, y: number): Piece =>
  mk(x, y, 140, ({ c, P, z }) => {
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 0, 90, STONE, 4);
    prism(c, P, z, x - 16, y - 16, x + 16, y + 16, 90, 8, STONE);
  });

const markers: Record<string, (a: MarkerArgs) => void> = {
  root: ({ c, P, z, x, y, seen }) => {
    const p = P(x, y);
    c.strokeStyle = seen ? "#6a8a4a" : "#4a3a26";
    c.lineCap = "round";
    c.lineWidth = 7 * z;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      c.moveTo(p.X + i * 12 * z, p.Y);
      c.bezierCurveTo(p.X + i * 20 * z, p.Y - 20 * z, p.X - i * 14 * z, p.Y - 40 * z, p.X + i * 6 * z, p.Y - (seen ? 30 : 64) * z);
      c.stroke();
    }
  },
  pool: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    prism(c, P, z, x - 20, y - 14, x + 20, y + 14, 0, 10, STONE);
    ell(c, p.X, p.Y - 11 * z, 16 * z, 6 * z, seen ? "#6af0e0" : "#1b3a40");
    if (seen) ell(c, p.X, p.Y - 11 * z, (8 + ((now / 90) % 8)) * z, 3 * z, "rgba(160,255,240,0.3)");
  },
  mirror: ({ c, P, z, x, y, id, seen }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 10, 8, STONE);
    const tilt = seen ? 10 : -10;
    poly(c, [{ X: p.X - 14 * z, Y: p.Y - 12 * z }, { X: p.X + 14 * z, Y: p.Y - 12 * z + tilt * z * 0.4 }, { X: p.X + 14 * z, Y: p.Y - 60 * z }, { X: p.X - 14 * z, Y: p.Y - 60 * z - tilt * z * 0.4 }], seen ? "rgba(150,255,240,0.85)" : "rgba(170,190,200,0.7)");
    void id;
  },
  torch: ({ c, P, z, x, y, id, seen, now }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 50, 4, STONE);
    ell(c, p.X, p.Y - 54 * z, 9 * z, 5 * z, "#2a2f2c");
    if (seen) {
      const col = LAMP[id] ?? "#6af0c0";
      const g = c.createRadialGradient(p.X, p.Y - 66 * z, 1, p.X, p.Y - 66 * z, 34 * z);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(p.X, p.Y - 66 * z, 34 * z * (1 + Math.sin(now / 160) * 0.06), 0, Math.PI * 2);
      c.fill();
    }
  },
  echo: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    c.strokeStyle = seen ? "rgba(110,220,200,0.5)" : "rgba(140,200,255,0.8)";
    c.lineWidth = 2 * z;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.ellipse(p.X, p.Y, (22 + i * 10 + Math.sin(now / 400 + i) * 2) * z, (8 + i * 4) * z, 0, 0, Math.PI * 2);
      c.stroke();
    }
  },
  warden: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    drawWardenGuardian(c, p.X, p.Y, z, now, { free: seen });
  },
  oath: ({ c, P, z, x, y, seen, now }) => {
    const p = P(x, y);
    prism(c, P, z, x - 22, y - 16, x + 22, y + 16, 0, 20, STONE, 1);
    ell(c, p.X, p.Y - 26 * z, 12 * z, 5 * z, seen ? "#74dbc6" : `rgba(110,200,120,${0.4 + 0.3 * Math.sin(now / 400)})`);
  },
};

export const WARDEN_ZONE = 7;
export const FREED_POINT = 29;

const theme = (free: boolean) => themedArt({
  bg: free ? ["#5aa8b4", "#2a6a72"] : ["#0e1e1c", "#06100f"],
  rim: free ? ["#4a7a62", "#8ab878"] : ["#09130f", "#16271f"],
  floor: (s) => (free ? (s === 9 ? "#c8c49a" : s === 8 ? "#b8bc94" : "#aeb690") : s === 9 ? "#46594a" : s === 8 ? "#3e5046" : "#3a4a42"),
  strip: (s) => (s === 1 || s === 9 ? (free ? "#d8c878" : "#2a4036") : null),
  speck: free ? "rgba(70,110,50,0.3)" : "rgba(10,25,20,0.35)",
  waves: free ? "rgba(220,250,255,0.28)" : "rgba(130,200,190,0.16)",
  dark: (world, def) => (free ? 0.08 : world.chapter === 80 ? 0.62 : world.mySection() === 6 ? 0.75 : def.dark),
  decor: (def, s, r, rnd) => {
    const out: Piece[] = [column(r.x0 + 24, r.y0 + 22), column(r.x1 - 24, r.y1 - 20)];
    out.push(
      mk(r.x0 + 70, r.y1 - 12, 90, ({ c, P, z, now }) => {
        const p = P(r.x0 + 70, r.y1 - 12);
        post(c, P, z, r.x0 + 70, r.y1 - 12, 0, 44, 2, WOOD);
        c.fillStyle = `rgba(120,240,190,${0.7 + Math.sin(now / 260 + s) * 0.1})`;
        c.fillRect(p.X - 4 * z, p.Y - 54 * z, 8 * z, 10 * z);
      }),
    );
    // фрески: клятва в своём зале, забытая запись о волках - в хранилище записей
    if (s === 1) out.push(fresco(r.x0 + 130, r.y0 + 2, "oath"), fresco(r.x0 + 270, r.y0 + 2, "guard"));
    if (s === 7) out.push(fresco(r.x0 + 200, r.y0 + 2, "curse"));
    // на свободе храм зарастает цветами, под проклятием - по залам стоит вода с корнями
    for (let i = 0; i < 8; i++) {
      const fx = r.x0 + 20 + rnd() * (r.x1 - r.x0 - 40);
      const fy = r.y0 + 20 + rnd() * (r.y1 - r.y0 - 40);
      if (def.points.some((q) => Math.hypot(q.x - fx, q.y - fy) < 50)) continue;
      out.push(
        mk(fx, fy, 60, ({ c, P, z, now }) => {
          const p = P(fx, fy);
          if (free) {
            ell(c, p.X, p.Y, 9 * z, 4 * z, "#5f9a42");
            ell(c, p.X, p.Y - 5 * z, 4 * z, 3 * z, i % 2 ? "#ffd3e4" : "#ffe27a");
            return;
          }
          const wob = 1 + Math.sin(now / 700 + i * 2) * 0.08;
          ell(c, p.X, p.Y, (18 + (i % 3) * 7) * z * wob, (7 + (i % 3) * 3) * z * wob, "rgba(50,130,150,0.45)");
        }, -80),
      );
    }
    return out;
  },
  markers,
  lights: (world, def): MineLight[] => {
    const out: MineLight[] = [];
    for (const s of def.sections) {
      if (!world.zoneOpen(def.id, s.id)) continue;
      const r = s.walk[0];
      out.push({ x: r.x0 + 70, y: r.y1 - 12, r: 190, k: 0.86, tint: "rgba(110,240,190,0.16)" });
    }
    for (const id of [18, 19, 20]) if (world.pointSeen(def.id, id)) out.push({ x: def.points[id].x, y: def.points[id].y, r: 160, k: 0.92, tint: "rgba(110,170,255,0.22)" });
    return out;
  },
});

const cursed = theme(false);
const freed = theme(true);

export const templeFreed = (world: KingdomWorld) => world.pointSeen(WARDEN_ZONE, FREED_POINT);
const art = (world: KingdomWorld): ZoneArt => (templeFreed(world) ? freed : cursed);

export const wardenArt: ZoneArt = {
  floor: (c, P, z, world, def, now, W, H) => art(world).floor(c, P, z, world, def, now, W, H),
  pieces: (world, def) => art(world).pieces(world, def),
  lights: (world, def) => art(world).lights(world, def),
  dark: (world, def) => art(world).dark(world, def),
  ground: cursed.ground,
};
