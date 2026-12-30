/**
 * Интерьерные зоны (глава 27: шахта; глава 30: храм берёт тот же каркас): пол, стены из каменных блоков, крепь, рельсы, кристаллы,
 * заброшенные инструменты, завалы закрытых участков, пещерные противники и затемнение с фонарём. Всё детерминировано (без случайных чисел
 * в кадре) и рисуется «кусочками» с глубиной вместе с овечками и зверями.
 */
import { INTERIORS, ISLE, TEMPLE_TRAPS, TEMPLE_BRIDGES, TEMPLE_PITS, ALTAR, BOSS_ARENA, TEMPLE_GUARDIAN, TEMPLE_WARD_FIRST, TEMPLE_BOSS_BIT, trapState, GOLD_SPOTS, ISO_X, ISO_Y, interiorWalk, insideRects, rng, type InteriorDef, type Rect } from "./kingdomMap";
import { ell, flame, post, prism, poly, WOOD, type Piece, type Cols } from "./kingdomFort";
import { mineProps } from "./kingdomMountain";
import { ZONE_ART } from "./kingdomZoneArt";
import { drawStoryMob } from "./kingdomCritters";
import { drawSanctumFloor, sanctumLights, sanctumPieces } from "./kingdomSecret";
import type { CaveMobView, KingdomWorld } from "./kingdomWorld";

type XY = readonly [number, number];

const ROCK: Cols = { l: "#3b3834", r: "#2a2826", t: "#4d4943", line: "rgba(0,0,0,0.3)" };
const ROCK_L: Cols = { l: "#4a463f", r: "#37342f", t: "#5e5951", line: "rgba(0,0,0,0.3)" };
const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 27, terr: -1, margin, draw });

/** Источник света для затемнения: мировая точка, радиус (мир), сила 0..1, цвет свечения (пусто - только прорезает тьму). */
export interface MineLight {
  x: number;
  y: number;
  r: number;
  k: number;
  tint?: string;
}

// ---------------------------------------------------------------------------------------------- геометрия

function openRects(world: KingdomWorld, def: InteriorDef): Rect[] {
  const all = interiorWalk(world.chapter, world.zones);
  return all.filter((r) => def.sections.some((s) => [...s.walk, ...(s.gates ?? []).map((g) => g.rect)].some((w) => w.x0 === r.x0 && w.y0 === r.y0 && w.x1 === r.x1 && w.y1 === r.y1)));
}

function drawTempleFloor(c: CanvasRenderingContext2D, P: (x: number, y: number) => { X: number; Y: number }, z: number, world: KingdomWorld, def: InteriorDef, now: number) {
  const line = (x0: number, y0: number, x1: number, y1: number, stroke: string, width: number) => {
    const a = P(x0, y0);
    const b = P(x1, y1);
    c.strokeStyle = stroke;
    c.lineWidth = width * z;
    c.beginPath();
    c.moveTo(a.X, a.Y);
    c.lineTo(b.X, b.Y);
    c.stroke();
  };
  for (const r of openRects(world, def)) {
    for (let x = r.x0 + 36; x < r.x1; x += 36) line(x, r.y0, x, r.y1, "#26262c", 0.8);
    for (let y = r.y0 + 36; y < r.y1; y += 36) line(r.x0, y, r.x1, y, "#26262c", 0.8);
  }
  for (const [i, bridge] of TEMPLE_BRIDGES.entries()) {
    if (!world.zoneOpen(def.id, i < 2 ? 2 : 4)) continue;
    const pit = TEMPLE_PITS[i];
    poly(c, [P(pit.x0, pit.y0), P(pit.x1, pit.y0), P(pit.x1, pit.y1), P(pit.x0, pit.y1)], "#100e17");
    poly(c, [P(bridge.x0, bridge.y0), P(bridge.x1, bridge.y0), P(bridge.x1, bridge.y1), P(bridge.x0, bridge.y1)], "#5e575d");
    for (let x = bridge.x0 + 18; x < bridge.x1; x += 18) line(x, bridge.y0, x, bridge.y1, "#312b35", 1);
    for (const y of [bridge.y0 + 3, bridge.y1 - 3]) {
      line(bridge.x0, y, bridge.x1, y, "#838096", 3);
      line(bridge.x0, y, bridge.x1, y, "#b09862", 1);
    }
  }
  if (world.zoneOpen(def.id, 2)) {
    for (const trap of TEMPLE_TRAPS) {
      const phase = trapState(trap.off, world.srvNow(now));
      const q = P(trap.x, trap.y);
      ell(c, q.X, q.Y, trap.r * z, trap.r * z * 0.55, phase === 2 ? "#b43d36" : phase === 1 ? "#a46332" : "#292632");
      for (let i = -2; i <= 2; i++) {
        const x = q.X + i * 11 * z;
        if (phase !== 2) ell(c, x, q.Y, 3 * z, 2 * z, phase ? "#ffcf70" : "#696477");
        else poly(c, [{ X: x - 4 * z, Y: q.Y + 2 * z }, { X: x, Y: q.Y - 20 * z }, { X: x + 4 * z, Y: q.Y + 2 * z }], "#d2c8b9");
      }
    }
  }
  const wave = world.guardianWave;
  if (wave && now <= wave.at + 1000 * TEMPLE_GUARDIAN.wave.range / TEMPLE_GUARDIAN.wave.speed) {
    const warning = now < wave.at;
    const radius = warning ? TEMPLE_GUARDIAN.wave.range : Math.max(1, (now - wave.at) * TEMPLE_GUARDIAN.wave.speed / 1000);
    const arc = TEMPLE_GUARDIAN.wave.arc;
    const center = P(wave.x, wave.y);
    for (const direction of [wave.ang, wave.ang + Math.PI]) {
      c.beginPath();
      if (warning) c.moveTo(center.X, center.Y);
      for (let i = 0; i <= 20; i++) {
        const ang = direction + (i / 20 - 0.5) * arc;
        const edge = P(wave.x + Math.cos(ang) * radius, wave.y + Math.sin(ang) * radius);
        if (i === 0 && !warning) c.moveTo(edge.X, edge.Y);
        else c.lineTo(edge.X, edge.Y);
      }
      if (warning) {
        c.closePath();
        c.fillStyle = "rgba(225,112,49,0.25)";
        c.fill();
      }
      c.strokeStyle = warning ? "#e59954" : "#ffe1af";
      c.lineWidth = (warning ? 2 : 10) * z;
      c.stroke();
    }
  }
  for (const crack of world.guardianCracks) {
    if (crack.until <= now) continue;
    const q = P(crack.x, crack.y);
    const r = TEMPLE_GUARDIAN.crack.radius * z;
    ell(c, q.X, q.Y, r, r * 0.58, "rgba(140,42,34,0.62)");
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      const dx = Math.cos(a) * r;
      const dy = Math.sin(a) * r * 0.55;
      c.strokeStyle = "#feb35a";
      c.lineWidth = 1.6 * z;
      c.beginPath();
      c.moveTo(q.X, q.Y);
      c.lineTo(q.X + dx * 0.48 + dy * 0.32, q.Y + dy * 0.45);
      c.lineTo(q.X + dx, q.Y + dy);
      c.stroke();
    }
  }
  for (const rock of world.guardianRocks) {
    const left = rock.until - now;
    if (left > 320 || left < -80) continue;
    const q = P(rock.x, rock.y);
    const h = (Math.max(0, left) / 320) * 155 * z;
    const X = q.X;
    const Y = q.Y - h;
    poly(c, [{ X: X - 17 * z, Y: Y - 3 * z }, { X: X - 11 * z, Y: Y - 18 * z }, { X: X + 5 * z, Y: Y - 20 * z }, { X: X + 17 * z, Y: Y - 9 * z }, { X: X + 12 * z, Y: Y + 5 * z }, { X: X - 4 * z, Y: Y + 8 * z }], "#aca0a1");
  }
  if (world.zoneOpen(def.id, 5)) {
    const center = P(BOSS_ARENA.x, BOSS_ARENA.y);
    c.strokeStyle = "#ad8055";
    c.lineWidth = 2 * z;
    for (const r of [78, 110, 180]) {
      c.beginPath();
      c.ellipse(center.X, center.Y, r * z, r * 0.58 * z, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
}

/** Проходы закрытых участков (первый прямоугольник): здесь вместо стены стоит завал/затвор. */
function closedDoors(world: KingdomWorld, def: InteriorDef): Rect[] {
  const out: Rect[] = [];
  for (const s of def.sections) if (s.id > 0 && !world.zoneOpen(def.id, s.id)) out.push(s.walk[0]);
  return out;
}

/** Лужи и места, где капает с потолка: x, y, радиусы. */
export const DRIPS: readonly (readonly [number, number, number, number])[] = [
  [4330, 520, 18, 7],
  [4560, 395, 14, 6],
  [4780, 485, 20, 8],
  [4905, 580, 16, 7],
  [5180, 420, 15, 6],
  [5450, 600, 22, 9],
  [5680, 380, 16, 7],
  [6040, 660, 24, 10],
  [6330, 380, 18, 8],
];

// ---------------------------------------------------------------------------------------------- пол

/** Пол открытых участков, рельсы, лужи и россыпь камешков. Рисуется до предметов. */
export function drawMineFloor(c: CanvasRenderingContext2D, P: (x: number, y: number) => { X: number; Y: number }, z: number, world: KingdomWorld, def: InteriorDef, now: number) {
  if (def.id === 2) {
    drawSanctumFloor(c, P, z, world, def, now);
    return;
  }
  const rects = openRects(world, def);
  const quad = (r: Rect, fill: string) => poly(c, [P(r.x0, r.y0), P(r.x1, r.y0), P(r.x1, r.y1), P(r.x0, r.y1)], fill);
  for (const r of rects) quad(r, def.id === 1 ? "#464345" : "#34302b");
  if (def.id === 1) drawTempleFloor(c, P, z, world, def, now);
  for (const r of rects) {
    const m = P((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
    const w = ((r.x1 - r.x0 + (r.y1 - r.y0)) * ISO_X) / 2;
    const g = c.createRadialGradient(m.X, m.Y, 4, m.X, m.Y, Math.max(40, w) * z);
    g.addColorStop(0, "rgba(120,108,92,0.22)");
    g.addColorStop(1, "rgba(40,36,30,0)");
    c.fillStyle = g;
    c.fillRect(m.X - w * z, m.Y - w * 0.6 * z, w * 2 * z, w * 1.2 * z);
  }
  if (def.id === 0) {
    const rail = (a: XY, b: XY) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / len;
      const uy = (b[1] - a[1]) / len;
      for (let d = 0; d <= len; d += 26) {
        const px = a[0] + ux * d;
        const py = a[1] + uy * d;
        if (!insideRects(px, py, rects)) continue;
        const t0 = P(px - uy * 13, py + ux * 13);
        const t1 = P(px + uy * 13, py - ux * 13);
        c.strokeStyle = "rgba(78,52,30,0.95)";
        c.lineWidth = 3 * z;
        c.beginPath();
        c.moveTo(t0.X, t0.Y);
        c.lineTo(t1.X, t1.Y);
        c.stroke();
      }
      for (const s of [-1, 1]) {
        c.strokeStyle = "rgba(150,152,160,0.85)";
        c.lineWidth = 1.7 * z;
        c.beginPath();
        let on = false;
        for (let d = 0; d <= len; d += 10) {
          const px = a[0] + ux * d - uy * 9 * s;
          const py = a[1] + uy * d + ux * 9 * s;
          if (!insideRects(px, py, rects)) {
            on = false;
            continue;
          }
          const q = P(px, py);
          if (!on) c.moveTo(q.X, q.Y);
          else c.lineTo(q.X, q.Y);
          on = true;
        }
        c.stroke();
      }
    };
    rail([4250, 450], [5320, 450]);
    rail([4910, 450], [4910, 690]);
  }
  for (const r of rects) {
    const rnd = rng(Math.round(r.x0 * 7 + r.y0 * 13 + r.x1 * 3));
    const n = Math.min(70, Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 1600));
    for (let i = 0; i < n; i++) {
      const q = P(r.x0 + 14 + rnd() * (r.x1 - r.x0 - 28), r.y0 + 14 + rnd() * (r.y1 - r.y0 - 28));
      c.fillStyle = rnd() < 0.5 ? "rgba(20,18,16,0.55)" : "rgba(150,140,126,0.4)";
      c.beginPath();
      c.ellipse(q.X, q.Y, (1.4 + rnd() * 3.4) * z, (0.8 + rnd() * 1.6) * z, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (const [wx, wy, rx, ry] of DRIPS) {
    if (!insideRects(wx, wy, rects)) continue;
    const q = P(wx, wy);
    c.fillStyle = "rgba(30,44,60,0.7)";
    c.beginPath();
    c.ellipse(q.X, q.Y, rx * z, ry * z, 0, 0, Math.PI * 2);
    c.fill();
    const ph = (now / 2600 + wx * 0.013) % 1;
    if (ph < 0.12) {
      c.fillStyle = "rgba(190,220,240,0.9)";
      c.beginPath();
      c.arc(q.X, q.Y - (1 - ph / 0.12) * 60 * z, 1.5 * z, 0, Math.PI * 2);
      c.fill();
    } else if (ph < 0.5) {
      const k = (ph - 0.12) / 0.38;
      c.strokeStyle = `rgba(190,220,240,${0.55 * (1 - k)})`;
      c.lineWidth = 1 * z;
      c.beginPath();
      c.ellipse(q.X, q.Y, rx * k * 1.2 * z, ry * k * 1.2 * z, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
}

// ---------------------------------------------------------------------------------------------- кусочки

function rockBlock(x: number, y: number, h: number, seed: number, far: boolean): Piece {
  return mk(x, y, 90, ({ c, P, z }) => {
    const hw = 20;
    prism(c, P, z, x - hw, y - hw, x + hw, y + hw, 0, h, far ? ROCK_L : ROCK, 2);
    const p = P(x, y);
    const top = h * z;
    ell(c, p.X + (seed % 5) * 2 * z - 4 * z, p.Y - top - 2 * z, 14 * z, 6 * z, far ? "#58534b" : "#3d3a35");
    if (far) {
      c.strokeStyle = "rgba(255,240,210,0.07)";
      c.lineWidth = 1.4 * z;
      c.beginPath();
      c.moveTo(p.X - 14 * z, p.Y - top * 0.55);
      c.lineTo(p.X + 12 * z, p.Y - top * 0.7);
      c.stroke();
    }
  });
}

/** Стены вокруг открытых участков: высокие по дальним краям (север, запад), низкий каменный бортик по ближним (юг, восток), чтобы не закрывать пол. */
function wallPieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const rects = openRects(world, def);
  const doors = closedDoors(world, def).map((d) => ({ x0: d.x0 - 6, y0: d.y0 - 6, x1: d.x1 + 6, y1: d.y1 + 6 }));
  const out: Piece[] = [];
  const seen = new Set<string>();
  const put = (x: number, y: number, far: boolean, seed: number) => {
    const key = `${Math.round(x / 8)}:${Math.round(y / 8)}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (insideRects(x, y, rects) || insideRects(x, y, doors)) return;
    const rnd = rng(seed);
    out.push(rockBlock(x, y, far ? 96 + Math.round(rnd() * 34) : 20 + Math.round(rnd() * 10), seed, far));
  };
  const STEP = 30;
  for (const r of rects) {
    for (let x = r.x0 - 20; x <= r.x1 + 20; x += STEP) {
      put(x, r.y0 - 22, true, Math.round(x * 3 + r.y0));
      put(x, r.y1 + 22, false, Math.round(x * 5 + r.y1));
    }
    for (let y = r.y0 - 20; y <= r.y1 + 20; y += STEP) {
      put(r.x0 - 22, y, true, Math.round(y * 7 + r.x0));
      put(r.x1 + 22, y, false, Math.round(y * 11 + r.x1));
    }
  }
  return out;
}

/** Деревянная крепь: две стойки у стен тоннеля и поперечная балка. */
function support(x: number, ya: number, yb: number): Piece[] {
  const near = mk(x, yb, 90, ({ c, P, z }) => {
    post(c, P, z, x, yb, 0, 66, 4, WOOD);
    prism(c, P, z, x - 4, ya, x + 4, yb, 62, 8, WOOD, 0);
    const a = P(x, ya + 4);
    const b = P(x, yb - 4);
    c.strokeStyle = "#5a3a1f";
    c.lineWidth = 3.4 * z;
    c.beginPath();
    c.moveTo(a.X, a.Y - 50 * z);
    c.lineTo(a.X + 6 * z, a.Y - 62 * z);
    c.moveTo(b.X, b.Y - 50 * z);
    c.lineTo(b.X - 6 * z, b.Y - 62 * z);
    c.stroke();
  });
  const far = mk(x, ya, 40, ({ c, P, z }) => post(c, P, z, x, ya, 0, 66, 4, WOOD));
  return [far, near];
}

/** Кристалл-кластер: несколько граней, светится и чуть мерцает. */
function crystals(x: number, y: number, s: number, hue: 0 | 1, seed: number): Piece {
  return mk(x, y, 90 * s, ({ c, P, z, now }) => {
    const p = P(x, y);
    const k = 0.7 + 0.3 * Math.sin(now / 420 + seed * 1.7);
    const col = hue === 0 ? ["#7fe6ff", "#3fb8e6", "#c9f6ff"] : ["#c79bff", "#8a58e0", "#e8d4ff"];
    ell(c, p.X + 2 * z, p.Y + 2 * z, 20 * s * z, 7 * s * z, "rgba(0,0,0,0.4)");
    const shards: [number, number, number, number, number][] = [
      [-9, 0, 9, 34, 0],
      [3, 2, 11, 48, 1],
      [12, -1, 8, 26, 2],
      [-2, 4, 7, 20, 0],
    ];
    for (const [dx, dy, w, h, ci] of shards) {
      const bx = p.X + dx * s * z;
      const by = p.Y + dy * s * z;
      const tw = (w * s * z) / 2;
      const th = h * s * z;
      c.fillStyle = col[ci % 3];
      c.beginPath();
      c.moveTo(bx - tw, by);
      c.lineTo(bx - tw * 0.6, by - th * 0.8);
      c.lineTo(bx, by - th);
      c.lineTo(bx + tw * 0.6, by - th * 0.8);
      c.lineTo(bx + tw, by);
      c.closePath();
      c.fill();
      c.fillStyle = `rgba(255,255,255,${0.35 * k})`;
      c.beginPath();
      c.moveTo(bx, by - th);
      c.lineTo(bx + tw * 0.6, by - th * 0.8);
      c.lineTo(bx + tw, by);
      c.lineTo(bx + tw * 0.15, by);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 3; i++) {
      const ph = (now / 2400 + i / 3 + seed * 0.1) % 1;
      c.fillStyle = `rgba(220,250,255,${(1 - ph) * 0.8})`;
      c.beginPath();
      c.arc(p.X + Math.sin(seed + i * 2.3) * 16 * s * z, p.Y - (20 + ph * 44) * s * z, 1.3 * z, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function bones(x: number, y: number, s = 1): Piece {
  return mk(x, y, 50, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 1 * z, 16 * s * z, 5 * s * z, "rgba(0,0,0,0.3)");
    c.strokeStyle = "#cfc4aa";
    c.lineWidth = 2.6 * s * z;
    c.lineCap = "round";
    for (const [a, b, d, e] of [[-12, -2, 10, 2], [-8, 4, 12, -3], [-4, -6, 6, 5]] as const) {
      c.beginPath();
      c.moveTo(p.X + a * s * z, p.Y + b * s * z);
      c.lineTo(p.X + d * s * z, p.Y + e * s * z);
      c.stroke();
    }
    ell(c, p.X + 8 * s * z, p.Y - 3 * s * z, 5 * s * z, 4 * s * z, "#d8cfb6");
    ell(c, p.X + 9.5 * s * z, p.Y - 3.5 * s * z, 1.1 * s * z, 1.1 * s * z, "#222");
  });
}

function stalagmite(x: number, y: number, s: number): Piece {
  return mk(x, y, 70 * s, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X + 2 * z, p.Y + 2 * z, 14 * s * z, 5 * s * z, "rgba(0,0,0,0.35)");
    c.fillStyle = "#4b4740";
    c.beginPath();
    c.moveTo(p.X - 12 * s * z, p.Y);
    c.lineTo(p.X - 3 * s * z, p.Y - 46 * s * z);
    c.lineTo(p.X + 3 * s * z, p.Y - 36 * s * z);
    c.lineTo(p.X + 12 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.1)";
    c.beginPath();
    c.moveTo(p.X - 3 * s * z, p.Y - 46 * s * z);
    c.lineTo(p.X + 3 * s * z, p.Y - 36 * s * z);
    c.lineTo(p.X + 12 * s * z, p.Y);
    c.lineTo(p.X + 2 * s * z, p.Y);
    c.closePath();
    c.fill();
  });
}

/** Подвесной шахтёрский фонарь на крепи. */
function hangLamp(x: number, y: number, seed: number): Piece {
  return mk(x, y, 60, ({ c, P, z, now }) => {
    const p = P(x, y);
    c.strokeStyle = "#2f2a26";
    c.lineWidth = 1.4 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y - 66 * z);
    c.lineTo(p.X, p.Y - 50 * z);
    c.stroke();
    c.fillStyle = "#2f2a26";
    c.fillRect(p.X - 4 * z, p.Y - 50 * z, 8 * z, 2 * z);
    c.fillRect(p.X - 4 * z, p.Y - 40 * z, 8 * z, 2 * z);
    c.fillStyle = "#ffd979";
    c.fillRect(p.X - 3 * z, p.Y - 48 * z, 6 * z, 8 * z);
    flame(c, p.X, p.Y - 41 * z, z * 0.55, now, seed, 0.6);
  });
}

// ---- интерактивные точки (заброшенные инструменты, рычаги)

function pointPiece(def: InteriorDef, id: number): Piece {
  const pt = def.points[id];
  return mk(pt.x, pt.y, 110, ({ c, P, z, now, world }) => {
    const p = P(pt.x, pt.y);
    const seen = world.pointSeen(def.id, id);
    if (def.id === 1) {
      if (!world.zoneOpen(def.id, pt.section)) return;
      if ((id === 8 || id === 9) && !world.pointSeen(def.id, 7)) return;
      if ((id === 16 || id === 17) && !world.pointSeen(def.id, 15)) return;
      const stone = { l: "#514b57", r: "#34313c", t: "#817887", line: "#302a34" };
      const ward = pt.kind === "ward";
      const active = ward && !!((world.beast?.wards ?? 0) & (1 << (id - TEMPLE_WARD_FIRST)));
      if (pt.kind === "altar") return;
      const color = active ? "#76f2ed" : seen ? "#74dbc6" : ward ? "#665872" : "#f8ba62";
      if (pt.kind === "chest") {
        prism(c, P, z, pt.x - 22, pt.y - 15, pt.x + 22, pt.y + 15, 0, 19, WOOD);
        prism(c, P, z, pt.x - 22, pt.y - 15, pt.x + 22, pt.y + (seen ? -8 : 15), seen ? 29 : 19, 6, stone);
        c.fillStyle = color;
        c.fillRect(p.X - 3 * z, p.Y - 18 * z, 6 * z, 7 * z);
      } else if (pt.kind === "slab") {
        ell(c, p.X, p.Y, 13 * z, 6 * z, seen ? "#74dbc6" : "#655668");
      } else {
        const tall = pt.kind === "statue" || pt.kind === "seal" || pt.kind === "gate";
        prism(c, P, z, pt.x - 16, pt.y - 12, pt.x + 16, pt.y + 12, 0, tall ? 49 : 24, stone);
        if (tall) prism(c, P, z, pt.x - 8, pt.y - 8, pt.x + 8, pt.y + 8, 49, 19, stone);
        ell(c, p.X, p.Y - (tall ? 56 : 27) * z, (active ? 10 : 5) * z, (active ? 6 : 3) * z, color);
        if (pt.kind === "pedestal") {
          c.save();
          c.font = `bold ${16 * z}px system-ui`;
          c.textAlign = "center";
          c.fillStyle = color;
          c.fillText(["☀", "≈", "✦"][id - 3], p.X, p.Y - 35 * z);
          c.restore();
        }
      }
      return;
    }
    ell(c, p.X + 3 * z, p.Y + 3 * z, 24 * z, 8 * z, "rgba(0,0,0,0.38)");
    switch (pt.kind) {
      case "tool": {
        prism(c, P, z, pt.x - 18, pt.y - 10, pt.x + 18, pt.y + 10, 0, 16, WOOD, 1);
        c.strokeStyle = "#6b4526";
        c.lineWidth = 2.4 * z;
        c.beginPath();
        c.moveTo(p.X - 14 * z, p.Y - 28 * z);
        c.lineTo(p.X + 10 * z, p.Y - 18 * z);
        c.stroke();
        c.strokeStyle = "#8a8e98";
        c.lineWidth = 2.6 * z;
        c.beginPath();
        c.arc(p.X - 14 * z, p.Y - 21 * z, 9 * z, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
        c.fillStyle = seen ? "#ffd979" : "#6a6f76";
        c.fillRect(p.X + 12 * z, p.Y - 28 * z, 6 * z, 9 * z);
        break;
      }
      case "lever": {
        post(c, P, z, pt.x - 12, pt.y, 0, 38, 3.5, WOOD);
        post(c, P, z, pt.x + 12, pt.y, 0, 38, 3.5, WOOD);
        prism(c, P, z, pt.x - 15, pt.y - 4, pt.x + 15, pt.y + 4, 36, 5, WOOD);
        c.strokeStyle = "#444850";
        c.lineWidth = 3.6 * z;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(p.X, p.Y - 8 * z);
        c.lineTo(p.X + (seen ? 14 : -14) * z, p.Y - (seen ? 28 : 46) * z);
        c.stroke();
        c.fillStyle = seen ? "#7be08a" : "#e8b53a";
        c.beginPath();
        c.arc(p.X + (seen ? 14 : -14) * z, p.Y - (seen ? 28 : 46) * z, 4.6 * z, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "cart": {
        prism(c, P, z, pt.x - 22, pt.y - 12, pt.x + 22, pt.y + 12, 6, 20, { l: "#6b4a2c", r: "#4f351d", t: "#3a2a1a", line: "rgba(0,0,0,0.35)" }, 1);
        for (const [dx, a] of [[-10, -0.4], [2, 0.1], [12, 0.5]] as const) {
          c.strokeStyle = "#8b5a2b";
          c.lineWidth = 2.2 * z;
          c.beginPath();
          c.moveTo(p.X + dx * z, p.Y - 22 * z);
          c.lineTo(p.X + (dx + a * 14) * z, p.Y - 44 * z);
          c.stroke();
        }
        c.strokeStyle = "#9aa0aa";
        c.lineWidth = 2.4 * z;
        c.beginPath();
        c.arc(p.X + 2 * z, p.Y - 45 * z, 5 * z, Math.PI, Math.PI * 1.9);
        c.stroke();
        break;
      }
      case "drill": {
        for (const [dx, dy] of [[-14, 8], [14, 8], [0, -10]] as const) {
          c.strokeStyle = "#5c4026";
          c.lineWidth = 3 * z;
          c.beginPath();
          c.moveTo(p.X + dx * z, p.Y + dy * 0.5 * z);
          c.lineTo(p.X, p.Y - 40 * z);
          c.stroke();
        }
        c.fillStyle = "#8a6d4e";
        c.fillRect(p.X - 4 * z, p.Y - 44 * z, 8 * z, 30 * z);
        c.strokeStyle = "#555a63";
        c.lineWidth = 1.6 * z;
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.moveTo(p.X - 4 * z, p.Y - (18 + k * 6) * z);
          c.lineTo(p.X + 4 * z, p.Y - (22 + k * 6) * z);
          c.stroke();
        }
        break;
      }
      default: {
        post(c, P, z, pt.x, pt.y, 0, 22, 3, WOOD);
        c.fillStyle = "#d8c89a";
        c.beginPath();
        c.moveTo(p.X - 14 * z, p.Y - 22 * z);
        c.lineTo(p.X, p.Y - 28 * z);
        c.lineTo(p.X + 14 * z, p.Y - 22 * z);
        c.lineTo(p.X, p.Y - 16 * z);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(90,60,30,0.7)";
        c.lineWidth = 0.9 * z;
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.moveTo(p.X - 9 * z, p.Y - (23 + k * 0.8) * z + k * 0.5 * z);
          c.lineTo(p.X + 9 * z, p.Y - (22 + k * 0.8) * z + k * 0.5 * z);
          c.stroke();
        }
      }
    }
    if (!seen) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 320 + id);
      c.strokeStyle = `rgba(255,226,130,${0.35 + 0.4 * pulse})`;
      c.lineWidth = 2 * z;
      c.beginPath();
      c.ellipse(p.X, p.Y + 2 * z, (26 + 4 * pulse) * z, (10 + 1.6 * pulse) * z, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = `rgba(255,236,160,${0.7 + 0.3 * pulse})`;
      c.beginPath();
      c.arc(p.X, p.Y - 64 * z - pulse * 4 * z, 3 * z, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** Выход: лестница наверх и столб дневного света, падающий из шахты. */
function exitPiece(def: InteriorDef): Piece {
  const X = def.exit;
  return mk(X.x, X.y, 160, ({ c, P, z, now }) => {
    const p = P(X.x, X.y);
    ell(c, p.X, p.Y + 2 * z, 30 * z, 11 * z, "rgba(255,240,200,0.16)");
    const g = c.createLinearGradient(p.X, p.Y - 150 * z, p.X, p.Y);
    g.addColorStop(0, "rgba(255,246,210,0)");
    g.addColorStop(1, `rgba(255,246,210,${0.2 + 0.04 * Math.sin(now / 900)})`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(p.X - 14 * z, p.Y - 150 * z);
    c.lineTo(p.X + 14 * z, p.Y - 150 * z);
    c.lineTo(p.X + 30 * z, p.Y);
    c.lineTo(p.X - 30 * z, p.Y);
    c.closePath();
    c.fill();
    for (const s of [-1, 1]) {
      c.strokeStyle = "#6b4526";
      c.lineWidth = 3.4 * z;
      c.beginPath();
      c.moveTo(p.X + s * 8 * z, p.Y);
      c.lineTo(p.X + s * 8 * z, p.Y - 96 * z);
      c.stroke();
    }
    c.lineWidth = 2.4 * z;
    for (let k = 1; k < 8; k++) {
      c.beginPath();
      c.moveTo(p.X - 8 * z, p.Y - k * 12 * z);
      c.lineTo(p.X + 8 * z, p.Y - k * 12 * z);
      c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const ph = (now / 5200 + i / 6) % 1;
      c.fillStyle = `rgba(255,250,225,${0.5 * Math.sin(ph * Math.PI)})`;
      c.beginPath();
      c.arc(p.X + Math.sin(i * 2.1 + now / 2000) * 12 * z, p.Y - ph * 120 * z, 1.2 * z, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** Завал закрытого участка: деревянный затвор (рычаг) или обрушенная крепь и камни; при открытии поднимается/оседает с пылью. */
function gatePiece(def: InteriorDef, sec: number): Piece {
  const s = def.sections[sec];
  const R = s.walk[0];
  const gx = (R.x0 + R.x1) / 2;
  const gy = (R.y0 + R.y1) / 2;
  const isLever = def.id === 1 || s.open?.kind === "inspect";
  return mk(gx, gy, 130, ({ c, P, z, now, world }) => {
    const openAt = world.sectionAt.get(`${def.id}:${sec}`);
    const t = openAt ? Math.min(1, (now - openAt) / 1500) : 0;
    const open = world.zoneOpen(def.id, sec);
    if (open && (!openAt || t >= 1)) return;
    const p = P(gx, gy);
    ell(c, p.X + 3 * z, p.Y + 3 * z, 46 * z, 14 * z, "rgba(0,0,0,0.35)");
    if (isLever) {
      const lift = t * 92;
      const x = R.x0 + 14;
      prism(c, P, z, x - 5, R.y0, x + 5, R.y1, lift, 86, { l: "#7a5130", r: "#5a3a1f", t: "#9a6a3c", line: "rgba(30,18,8,0.45)" }, 4);
      c.strokeStyle = "rgba(60,64,72,0.9)";
      c.lineWidth = 3.2 * z;
      const a = P(x + 5, R.y1);
      const b = P(x + 5, R.y0);
      for (const h of [20, 46, 72]) {
        c.beginPath();
        c.moveTo(a.X, a.Y - (h + lift) * z);
        c.lineTo(b.X, b.Y - (h + lift) * z);
        c.stroke();
      }
    } else {
      const sink = t * 40;
      for (const [dy, h] of [[-26, 54], [0, 66], [24, 48]] as const) {
        post(c, P, z, R.x0 + 20 + (dy > 0 ? 4 : 0), gy + dy, -sink, h, 5, WOOD);
      }
      prism(c, P, z, R.x0 + 8, R.y0 + 6, R.x0 + 34, R.y1 - 6, 40 - sink, 8, WOOD);
      for (const [dx, dy, r] of [[-14, -22, 20], [6, 0, 24], [-8, 22, 19], [16, 12, 15], [0, -8, 18]] as const) {
        const q = P(R.x0 + 24 + dx, gy + dy);
        c.fillStyle = "#58534b";
        c.beginPath();
        c.ellipse(q.X, q.Y - (r * 0.5 - sink * 0.4) * z, r * z, r * 0.75 * z, 0, Math.PI, 0);
        c.lineTo(q.X + r * z, q.Y);
        c.lineTo(q.X - r * z, q.Y);
        c.closePath();
        c.fill();
      }
    }
    if (openAt && t < 1) {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = `rgba(190,176,150,${(1 - t) * 0.5})`;
        c.beginPath();
        c.ellipse(p.X + (i - 3.5) * 9 * z, p.Y - (14 + t * 40 + (i % 3) * 8) * z, (8 + t * 10) * z, (5 + t * 6) * z, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** Жила в шахте: обычная жила горного острова; пока медведь жив - заколочена досками. */
function mineVein(i: number): Piece {
  const base = mineProps.vein(i);
  const s = GOLD_SPOTS[i];
  return mk(
    s.x,
    s.y,
    100,
    (e) => {
      base.draw(e);
      if (e.world.mineOpen) return;
      const { c, P, z } = e;
      const p = P(s.x, s.y);
      c.lineCap = "round";
      for (const [a, col] of [[-1, "#8a5d33"], [1, "#a47a47"]] as const) {
        c.strokeStyle = col;
        c.lineWidth = 5 * z;
        c.beginPath();
        c.moveTo(p.X + a * 26 * z, p.Y - 26 * z);
        c.lineTo(p.X - a * 26 * z, p.Y - 2 * z);
        c.stroke();
      }
      c.fillStyle = "#3a3d44";
      for (const [dx, dy] of [[-18, -22], [18, -22], [-18, -6], [18, -6]] as const) {
        c.beginPath();
        c.arc(p.X + dx * z, p.Y + dy * z, 1.4 * z, 0, Math.PI * 2);
        c.fill();
      }
    },
    0.4,
  );
}

const cache = new Map<string, Piece[]>();

/** Все кусочки зоны для текущего состояния участков (кэш по маске открытых участков). Отсортированы по глубине. */
export function zonePieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const mask = world.zones[def.id]?.[0] ?? 1;
  const key = `${def.id}:${mask}:${def.id === 1 ? ((world.zones[1]?.[1] ?? 0) & ((1 << 7) | (1 << 10) | (1 << 15))) : 0}:${def.id === 1 && world.chapter >= 31 ? 1 : 0}`;
  if (def.id === 2) return sanctumPieces(world, def);
  if (ZONE_ART[def.id]) return ZONE_ART[def.id].pieces(world, def);
  const hit = cache.get(key);
  if (hit) return hit;
  const out: Piece[] = [];
  if (def.id === 0) out.push(...mineDecor(def));
  else {
    out.push(exitPiece(def), ...def.points.map((pt) => pointPiece(def, pt.id)));
    for (const sec of def.sections) {
      if (!world.zoneOpen(def.id, sec.id)) continue;
      // затвор ведёт в следующий участок; за последним его нет (у храма участков 6, у архива 2)
      if (sec.id + 1 < def.sections.length) out.push(gatePiece(def, sec.id + 1));
      for (const lamp of templeLamps(def, sec.id)) {
        const { x, y } = lamp;
        out.push(hangLamp(x, y, x));
        if (sec.id >= 3) out.push(mk(x + 32, y, 100, ({ c, P, z }) => {
          const stone = { l: "#595360", r: "#302d39", t: "#817785", line: "#292630" };
          const cx = x + 32;
          prism(c, P, z, cx - 14, y - 14, cx + 14, y + 14, 0, 10, stone);
          prism(c, P, z, cx - 9, y - 9, cx + 9, y + 9, 10, 72, stone);
          prism(c, P, z, cx - 13, y - 13, cx + 13, y + 13, 82, 7, stone);
        }));
      }
    }
    if (world.zoneOpen(def.id, 5)) {
      const { x, y } = ALTAR;
      out.push(mk(x, y, 90, ({ c, P, z, world }) => {
        const stone = { l: "#5c4c52", r: "#35313a", t: "#938077", line: "#29252b" };
        prism(c, P, z, x - 32, y - 24, x + 32, y + 24, 0, 30, stone);
        if (!(world.beasts & TEMPLE_BOSS_BIT)) prism(c, P, z, x - 26, y - 20, x + 26, y + 20, 30, 13, stone);
        else if (!world.ancientCrown) {
          const q = P(x, y);
          poly(c, [{ X: q.X - 16 * z, Y: q.Y - 56 * z }, { X: q.X - 7 * z, Y: q.Y - 51 * z }, { X: q.X, Y: q.Y - 62 * z }, { X: q.X + 7 * z, Y: q.Y - 51 * z }, { X: q.X + 16 * z, Y: q.Y - 56 * z }, { X: q.X + 11 * z, Y: q.Y - 40 * z }, { X: q.X - 11 * z, Y: q.Y - 40 * z }], "#edbb58");
        }
      }));
    }
  }
  if (def.id === 1 && world.chapter >= 31) out.push(archiveDoor());
  out.push(...wallPieces(world, def));
  out.sort((a, b) => a.d - b.d);
  cache.set(key, out);
  return out;
}

/** Тайная дверь в архив (с главы 31): светящаяся арка с рунами в южной стене первого зала храма, вход в зону 3. */
function archiveDoor(): Piece {
  const E = INTERIORS[3].entrance;
  const frame = { l: "#4d4755", r: "#312e3a", t: "#7c7284", line: "#292630" };
  return mk(E.x, E.y, 170, ({ c, P, z, now, world }) => {
    const p = P(E.x, E.y);
    const pulse = 0.55 + 0.25 * Math.sin(now / 520);
    ell(c, p.X, p.Y + 3 * z, 46 * z, 15 * z, "rgba(255,196,96,0.20)");
    // столб света вверх: заметно издали
    const g = c.createLinearGradient(p.X, p.Y - 170 * z, p.X, p.Y);
    g.addColorStop(0, "rgba(255,214,130,0)");
    g.addColorStop(1, `rgba(255,214,130,${0.3 * pulse})`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(p.X - 16 * z, p.Y - 170 * z);
    c.lineTo(p.X + 16 * z, p.Y - 170 * z);
    c.lineTo(p.X + 38 * z, p.Y);
    c.lineTo(p.X - 38 * z, p.Y);
    c.closePath();
    c.fill();
    // арка: два столба и перемычка
    prism(c, P, z, E.x - 34, E.y - 8, E.x - 22, E.y + 8, 0, 74, frame);
    prism(c, P, z, E.x + 22, E.y - 8, E.x + 34, E.y + 8, 0, 74, frame);
    prism(c, P, z, E.x - 36, E.y - 9, E.x + 36, E.y + 9, 74, 12, frame);
    // створка с рунами
    c.fillStyle = `rgba(255,190,90,${0.22 + 0.2 * pulse})`;
    c.fillRect(p.X - 20 * z, p.Y - 70 * z, 40 * z, 70 * z);
    c.strokeStyle = world.pointSeen(3, 5) ? "#74dbc6" : "#ffd27a";
    c.lineWidth = 1.6 * z;
    for (let i = 0; i < 3; i++) {
      const y = p.Y - (18 + i * 18) * z;
      c.beginPath();
      c.moveTo(p.X - 11 * z, y);
      c.lineTo(p.X - 3 * z, y - 6 * z);
      c.lineTo(p.X + 5 * z, y);
      c.lineTo(p.X + 11 * z, y - 7 * z);
      c.stroke();
    }
  });
}

const CRYSTALS: readonly (readonly [number, number, number, 0 | 1])[] = [
  [4690, 396, 0.7, 0], [5110, 512, 0.8, 1],
  [5380, 270, 1.2, 0], [5500, 300, 1.4, 1], [5700, 260, 1.2, 0], [5360, 690, 1.3, 1], [5500, 660, 1.0, 0], [5700, 690, 1.3, 1], [5790, 520, 1.0, 0], [5620, 480, 0.9, 1],
  [5900, 310, 1.6, 0], [6140, 300, 1.4, 1], [6380, 320, 1.6, 0], [6390, 740, 1.5, 1], [5920, 750, 1.4, 0],
];
const LAMPS: readonly (readonly [number, number])[] = [[4420, 354], [4780, 394], [5080, 394], [5330, 414]];

function mineDecor(def: InteriorDef): Piece[] {
  const out: Piece[] = [];
  out.push(exitPiece(def));
  for (const pt of def.points) out.push(pointPiece(def, pt.id));
  for (const s of def.sections) if (s.id > 0) out.push(gatePiece(def, s.id));
  for (const x of [4420, 4560]) out.push(...support(x, 348, 552));
  for (const x of [4780, 4960, 5080]) out.push(...support(x, 388, 512));
  for (const x of [5200, 5330]) out.push(...support(x, 408, 492));
  LAMPS.forEach(([x, y], i) => out.push(hangLamp(x, y, i + 1)));
  CRYSTALS.forEach(([x, y, s, h], i) => out.push(crystals(x, y, s, h, i + 1)));
  out.push(mineProps.cart(4800, 470, {}), mineProps.cart(5180, 436, { tilt: true }), mineProps.cart(4930, 520, { load: true }));
  out.push(mineProps.crate(4300, 370), mineProps.crate(4322, 384, 9), mineProps.barrel(4600, 380), mineProps.barrel(4620, 536), mineProps.crate(4370, 540, 10));
  out.push(bones(6060, 480), bones(6290, 620, 1.2), bones(5990, 380, 0.9), bones(6330, 460, 1.1));
  for (const [x, y, s] of [[5960, 660, 1.2], [6130, 740, 1.3], [6300, 330, 1.1], [6050, 330, 1], [6370, 560, 0.9], [5410, 560, 0.9], [5560, 390, 1], [5740, 590, 1]] as const) out.push(stalagmite(x, y, s));
  for (const [x, y, s] of [[6120, 600, 1], [6220, 450, 1.1], [5980, 560, 0.9]] as const) out.push(mineProps.boulder(x, y, s, x + y));
  GOLD_SPOTS.forEach((sp, i) => {
    if (sp.area === "mine") out.push(mineVein(i));
  });
  return out;
}

function templeLamps(def: InteriorDef, section: number) {
  const r = def.sections[section].walk[section === 0 ? 0 : 1];
  return [{ x: r.x0 + 35, y: r.y0 + 20 }, { x: r.x1 - 38, y: r.y1 - 22 }];
}

/** Источники света зоны (кроме игроков): кристаллы открытых участков, лампы, выход. */
export function zoneLights(world: KingdomWorld, def: InteriorDef): MineLight[] {
  if (def.id === 2) return sanctumLights(world, def);
  if (ZONE_ART[def.id]) return ZONE_ART[def.id].lights(world, def);
  const out: MineLight[] = [{ x: def.exit.x + 4, y: def.exit.y, r: 170, k: 0.9, tint: "rgba(255,240,190,0.22)" }];
  if (def.id === 1 && world.chapter >= 31) out.push({ x: INTERIORS[3].entrance.x, y: INTERIORS[3].entrance.y, r: 200, k: 0.85, tint: "rgba(255,190,90,0.26)" });
  if (def.id === 1) {
    for (const sec of def.sections) {
      if (!world.zoneOpen(def.id, sec.id)) continue;
      for (const lamp of templeLamps(def, sec.id)) out.push({ ...lamp, r: 170, k: 0.87, tint: "rgba(255,174,78,0.21)" });
    }
    return out;
  }
  for (const [x, y, s, hue] of CRYSTALS) {
    const sec = x < 5300 ? 1 : x < 5800 ? 2 : 3;
    if (!world.zoneOpen(0, sec)) continue;
    out.push({ x, y, r: 70 + s * 50, k: 0.85, tint: hue ? "rgba(190,130,255,0.17)" : "rgba(110,220,255,0.17)" });
  }
  for (const [x, y] of LAMPS) out.push({ x, y, r: 150, k: 0.9, tint: "rgba(255,190,90,0.2)" });
  if (world.mineOpen) for (const sp of GOLD_SPOTS) if (sp.area === "mine") out.push({ x: sp.x, y: sp.y, r: 70, k: 0.5, tint: "rgba(255,210,90,0.12)" });
  return out;
}

// ---------------------------------------------------------------------------------------------- противники

/** Пещерная крыса и летучая мышь. Рисуются в экранных координатах (X, Y - точка на земле). */
export function drawCaveMob(c: CanvasRenderingContext2D, X: number, Y: number, z: number, m: CaveMobView, now: number) {
  if (m.kind === 0 && m.x >= ISLE.x) {
    drawStoryMob(c, X, Y, z, m, now);
    return;
  }
  const face = Math.cos(m.ang) - Math.sin(m.ang) >= 0 ? 1 : -1;
  const hurt = now - m.hitAt < 140;
  c.save();
  c.translate(X, Y);
  if (m.kind === 0) {
    const u = 14 * z;
    const run = Math.sin(m.walk * 0.35) * 0.5;
    const bite = Math.max(0, 1 - (now - m.biteAt) / 220);
    ell(c, 0, 2 * z, u * 1.1, u * 0.35, "rgba(0,0,0,0.35)");
    c.scale(face, 1);
    c.translate(bite * 5 * z, 0);
    const fur = hurt ? "#f0c8c0" : "#6e6258";
    const furD = hurt ? "#d8a8a0" : "#4d443c";
    c.strokeStyle = "#c79a8e";
    c.lineWidth = 1.6 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-u * 0.9, -u * 0.5);
    c.quadraticCurveTo(-u * 1.6, -u * 0.2 + run * u * 0.3, -u * 1.9, -u * 0.8);
    c.stroke();
    for (const [dx, ph] of [[-0.5, 0], [0.4, Math.PI]] as const) {
      const sw = Math.sin(m.walk * 0.35 + ph) * 0.25 * u;
      c.strokeStyle = furD;
      c.lineWidth = 2.2 * z;
      c.beginPath();
      c.moveTo(dx * u, -u * 0.35);
      c.lineTo(dx * u + sw, 0);
      c.stroke();
    }
    ell(c, 0, -u * 0.55, u * 0.95, u * 0.5, fur);
    ell(c, u * 0.85, -u * 0.5, u * 0.5, u * 0.34, fur);
    ell(c, u * 1.28, -u * 0.46, u * 0.12, u * 0.1, "#e8a0a0");
    ell(c, u * 0.55, -u * 0.82, u * 0.2, u * 0.2, furD);
    ell(c, u * 0.95, -u * 0.62, u * 0.07, u * 0.07, "#ff4030");
    if (bite > 0.2) {
      c.fillStyle = "#f6efe2";
      c.fillRect(u * 1.15, -u * 0.36, 2.2 * z, 3 * z);
    }
  } else {
    const swoop = m.mode === 1;
    const u = 11 * z;
    const hover = swoop ? 6 : 26 + Math.sin(now / 240 + m.id) * 4;
    ell(c, 0, 2 * z, u * 1.2, u * 0.4, "rgba(0,0,0,0.3)");
    c.translate(0, -hover * z);
    const flap = swoop ? 0.2 : Math.sin(now / 55 + m.id * 2);
    const body = hurt ? "#e0b4c0" : "#2f2a36";
    c.fillStyle = hurt ? "#c89aa8" : "#443d4e";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * u * 0.3, -u * 0.2);
      c.quadraticCurveTo(s * u * 1.6, -u * (1.4 + flap * 0.8), s * u * 2.5, -u * (0.3 - flap * 0.6));
      c.lineTo(s * u * 1.9, u * 0.2);
      c.lineTo(s * u * 1.3, -u * 0.1);
      c.lineTo(s * u * 0.9, u * 0.35);
      c.lineTo(s * u * 0.3, u * 0.2);
      c.closePath();
      c.fill();
    }
    ell(c, 0, 0, u * 0.55, u * 0.7, body);
    ell(c, 0, -u * 0.75, u * 0.42, u * 0.38, body);
    for (const s of [-1, 1]) {
      c.fillStyle = body;
      c.beginPath();
      c.moveTo(s * u * 0.15, -u * 1.0);
      c.lineTo(s * u * 0.5, -u * 1.5);
      c.lineTo(s * u * 0.45, -u * 0.9);
      c.closePath();
      c.fill();
    }
    ell(c, -u * 0.15, -u * 0.8, u * 0.07, u * 0.07, "#ff4030");
    ell(c, u * 0.15, -u * 0.8, u * 0.07, u * 0.07, "#ff4030");
    if (now - m.biteAt < 200) {
      c.fillStyle = "#f6efe2";
      c.fillRect(-u * 0.12, -u * 0.5, 2 * z, 3 * z);
      c.fillRect(u * 0.1, -u * 0.5, 2 * z, 3 * z);
    }
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------- затемнение

/** Тьма шахты: тёмная маска на весь экран с мягкими прорезями вокруг игроков и источников света (эллипсы в iso). */
export class MineDark {
  private cv: HTMLCanvasElement | null = null;

  get pixels() { return this.cv ? this.cv.width * this.cv.height : 0; }

  dispose() {
    if (this.cv) this.cv.width = this.cv.height = 0;
    this.cv = null;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number, dpr: number, z: number, dark: number, holes: { X: number; Y: number; r: number; k: number }[]) {
    if (typeof document === "undefined") return;
    const cv = (this.cv ??= document.createElement("canvas"));
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const d = cv.getContext("2d");
    if (!d) return;
    d.setTransform(dpr, 0, 0, dpr, 0, 0);
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, W, H);
    d.fillStyle = `rgba(2,2,6,${dark})`;
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = "destination-out";
    for (const h of holes) {
      const rx = h.r * ISO_X * Math.SQRT2 * z;
      const ry = h.r * ISO_Y * Math.SQRT2 * z;
      if (h.X < -rx || h.X > W + rx || h.Y < -ry || h.Y > H + ry) continue;
      d.save();
      d.translate(h.X, h.Y);
      d.scale(1, ry / rx);
      const g = d.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      g.addColorStop(0, `rgba(0,0,0,${h.k})`);
      g.addColorStop(0.55, `rgba(0,0,0,${h.k * 0.72})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = g;
      d.fillRect(-rx, -rx, rx * 2, rx * 2);
      d.restore();
    }
    d.globalCompositeOperation = "source-over";
    c.drawImage(cv, 0, 0, W, H);
  }
}

/** Цветное свечение поверх тьмы (кристаллы, лампы): складывается со светом. */
export function tintGlow(c: CanvasRenderingContext2D, X: number, Y: number, r: number, z: number, tint: string) {
  const rx = r * ISO_X * Math.SQRT2 * z;
  const ry = r * ISO_Y * Math.SQRT2 * z;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.translate(X, Y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, tint);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}
