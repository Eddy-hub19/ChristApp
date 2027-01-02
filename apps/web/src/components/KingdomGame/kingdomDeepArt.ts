/**
 * Вид механик главы 16: сухой причал, воздушные купола, течения, колокола, жемчуг, колёса стел, огни глубин, Левиафан
 * с телеграфами и раковины песни, а поверх сцены - воздух, пузыри, жемчужина в лапах и коралловые доспехи овечек.
 */
import { ell, poly, post, prism, WOOD, type Piece } from "./kingdomFort";
import { DEEP, type DeepState } from "./kingdomDeep";
import { drawLeviathan } from "./kingdomLeviathan";
import { mk, type PFn } from "./kingdomThemeKit";
import type { KingdomWorld } from "./kingdomWorld";

type C = CanvasRenderingContext2D;
const ZONE = 8;
const STONE = { l: "#5a767a", r: "#3e565a", t: "#7a989a", line: "rgba(0,0,0,0.3)" };
const PEARL = ["#f6f2ea", "#ff9ec4", "#2a2a36"] as const;
const LEFT = [15000, 15340, 15680, 16020, 16360, 16700, 17040, 17380, 17720, 18060] as const;
const opened = (w: KingdomWorld, x: number, y: number) => LEFT.some((x0, i) => w.zoneOpen(ZONE, i) && x >= x0 && x <= x0 + 400 && y >= 4100 && y <= 4560);

const decal = (x: number, y: number, margin: number, draw: Piece["draw"], low = 300) => mk(x, y, margin, draw, -low);

const ring = (c: C, P: PFn, z: number, x: number, y: number, r: number, stroke: string, width: number) => {
  const p = P(x, y);
  c.strokeStyle = stroke;
  c.lineWidth = width * z;
  c.beginPath();
  c.ellipse(p.X, p.Y, Math.max(0, r) * z, Math.max(0, r) * 0.45 * z, 0, 0, Math.PI * 2);
  c.stroke();
};

function pearl(c: C, X: number, Y: number, r: number, color: string) {
  ell(c, X, Y, r, r, color);
  ell(c, X - r * 0.35, Y - r * 0.35, r * 0.28, r * 0.28, "rgba(255,255,255,0.85)");
}

function shell(c: C, X: number, Y: number, z: number, color: string, open: number) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(X - 18 * z, Y);
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    c.quadraticCurveTo(X + Math.cos(a - 0.25) * 25 * z, Y + Math.sin(a - 0.25) * (22 + open * 8) * z, X + Math.cos(a) * 18 * z, Y + Math.sin(a) * (18 + open * 6) * z);
  }
  c.fill();
  c.strokeStyle = "rgba(0,0,0,0.25)";
  c.lineWidth = 1.5 * z;
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    c.beginPath();
    c.moveTo(X, Y);
    c.lineTo(X + Math.cos(a) * 17 * z, Y + Math.sin(a) * 17 * z);
    c.stroke();
  }
}

let pieces: Piece[] | null = null;

export function deepPieces(): Piece[] {
  if (pieces) return pieces;
  const out: Piece[] = [];
  const dock: Piece[] = [];
  const st = (w: KingdomWorld): DeepState | null => w.deep;
  const freed = (w: KingdomWorld) => w.pointSeen(ZONE, 28);

  // сухой причал: настил поверх подводного пола и стойка со снаряжением
  dock.push(
    decal(15210, 4330, 360, ({ c, P, z }) => {
      for (let i = 0; i < 10; i++) {
        const x0 = 15004 + i * 41;
        poly(c, [P(x0, 4204), P(x0 + 38, 4204), P(x0 + 38, 4456), P(x0, 4456)], i % 2 ? "#8a6a44" : "#7a5c3a");
      }
      c.strokeStyle = "rgba(220,250,255,0.5)";
      c.lineWidth = 3 * z;
      const a = P(15416, 4250);
      const b = P(15416, 4460);
      c.beginPath();
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y);
      c.stroke();
    }, 1100),
  );
  const [ax, ay] = DEEP.armor;
  dock.push(
    mk(ax - 34, ay - 34, 120, ({ c, P, z, world }) => {
      const x = ax - 34;
      const y = ay - 34;
      post(c, P, z, x, y, 0, 44, 3, WOOD);
      const p = P(x, y);
      poly(c, [{ X: p.X - 14 * z, Y: p.Y - 42 * z }, { X: p.X + 14 * z, Y: p.Y - 42 * z }, { X: p.X + 9 * z, Y: p.Y - 22 * z }, { X: p.X, Y: p.Y - 17 * z }, { X: p.X - 9 * z, Y: p.Y - 22 * z }], "#ff7a6a");
      if (!world.deep?.divers.find((d) => d.slot === world.you)?.mask) {
        ell(c, p.X, p.Y - 52 * z, 10 * z, 7 * z, "#9fdcf0");
        ell(c, p.X, p.Y - 52 * z, 6 * z, 4 * z, "#2a5a6a");
      }
    }),
  );

  // воздушные купола
  DEEP.pockets.forEach(([x, y, r], n) => {
    out.push(
      decal(x, y, r + 40, ({ c, P, z }) => {
        const p = P(x, y);
        ell(c, p.X, p.Y, r * z, r * 0.45 * z, "rgba(170,235,255,0.16)");
        ring(c, P, z, x, y, r, "rgba(220,250,255,0.55)", 2);
      }, 150),
    );
    out.push(
      mk(x, y + r, r + 90, ({ c, P, z, now }) => {
        const p = P(x, y);
        c.strokeStyle = `rgba(220,250,255,${0.35 + 0.1 * Math.sin(now / 600 + n)})`;
        c.lineWidth = 2 * z;
        c.beginPath();
        c.ellipse(p.X, p.Y, r * z, r * 1.05 * z, 0, Math.PI, 0);
        c.stroke();
        c.beginPath();
        c.arc(p.X - r * 0.42 * z, p.Y - r * 0.6 * z, r * 0.2 * z, Math.PI * 0.95, Math.PI * 1.55);
        c.stroke();
      }),
    );
  });

  // течения: струи пузырей, пока дуют
  DEEP.currents.forEach(({ box: [x0, y0, x1, y1] }, i) => {
    out.push(
      decal((x0 + x1) / 2, (y0 + y1) / 2, 320, ({ c, P, z, now, world }) => {
        const on = world.deepFrame?.current[i];
        const done = world.pointSeen(ZONE, i ? 25 : 5);
        if (done) return;
        c.strokeStyle = on ? "rgba(210,248,255,0.65)" : "rgba(210,248,255,0.14)";
        c.lineWidth = (on ? 3 : 1.5) * z;
        for (let k = 0; k < 9; k++) {
          const y = y0 + 14 + (k / 9) * (y1 - y0 - 20);
          const t = (now / (on ? 520 : 2600) + k * 0.37) % 1;
          const x = x1 - t * (x1 - x0);
          const a = P(x, y);
          const b = P(Math.min(x1, x + 34), y);
          c.beginPath();
          c.moveTo(a.X, a.Y - 8 * z);
          c.lineTo(b.X, b.Y - 8 * z);
          c.stroke();
        }
      }, 400),
    );
  });

  // колокола
  for (const id of [6, 7, 8]) {
    const [x, y] = DEEP.bells.spots[id];
    out.push(
      mk(x - 22, y - 22, 120, ({ c, P, z, now, world }) => {
        const s = st(world);
        const done = world.pointSeen(ZONE, id);
        const rung = done || (!!s && DEEP.bells.order.slice(0, s.bells).includes(id as 6 | 7 | 8));
        post(c, P, z, x - 22, y - 22, 0, 66, 3, WOOD);
        const p = P(x - 22, y - 22);
        const sw = rung && !done ? Math.sin(now / 130) * 4 * z : 0;
        ell(c, p.X + sw, p.Y - 54 * z, 13 * z, 16 * z, rung ? "#7adbc6" : "#c89a30");
        ell(c, p.X + sw, p.Y - 40 * z, 16 * z, 5 * z, rung ? "#4aa88f" : "#8e6a1c");
      }),
    );
  }

  // жемчуг: раковины-хранилища и постаменты
  DEEP.pearls.spots.forEach(([x, y], i) => {
    out.push(
      mk(x - 16, y - 16, 90, ({ c, P, z, world }) => {
        const p = P(x - 16, y - 16);
        shell(c, p.X, p.Y, z, "#c8a8c0", 0.4);
        const s = st(world);
        const gone = s?.carried.some((k) => k[1] === i) || Object.entries(DEEP.pearls.goal).some(([id, g]) => g === i && world.pointSeen(ZONE, Number(id)));
        if (!gone) pearl(c, p.X, p.Y - 10 * z, 8 * z, PEARL[i]);
      }),
    );
  });
  for (const id of [15, 16, 17]) {
    const [x, y] = DEEP.pearls.pedestals[id];
    out.push(
      mk(x - 20, y - 20, 100, ({ c, P, z, now, world }) => {
        prism(c, P, z, x - 34, y - 32, x - 6, y - 8, 0, 24, STONE, 1);
        const p = P(x - 20, y - 20);
        if (world.pointSeen(ZONE, id)) {
          pearl(c, p.X, p.Y - 33 * z, 9 * z, PEARL[DEEP.pearls.goal[id]]);
          c.strokeStyle = `rgba(255,245,200,${0.4 + 0.3 * Math.sin(now / 300)})`;
          c.lineWidth = 2 * z;
          c.beginPath();
          c.arc(p.X, p.Y - 33 * z, 14 * z, 0, Math.PI * 2);
          c.stroke();
        } else ell(c, p.X, p.Y - 27 * z, 9 * z, 4 * z, "#26363a");
      }),
    );
  }

  // колёса стел: насечка показывает, на сколько щелчков повёрнуто
  for (const id of [18, 19]) {
    const [x, y] = DEEP.wheels.spots[id];
    out.push(
      mk(x - 24, y - 24, 130, ({ c, P, z, world }) => {
        const done = world.pointSeen(ZONE, id);
        prism(c, P, z, x - 38, y - 30, x - 10, y - 18, 0, 70, STONE, 3);
        const p = P(x - 24, y - 24);
        const v = done ? (id === 18 ? 2 : 3) : (st(world)?.wheels[id - 18] ?? 0);
        const Y = p.Y - 46 * z;
        ell(c, p.X, Y, 17 * z, 17 * z, done ? "#74dbc6" : "#b99a4a");
        ell(c, p.X, Y, 11 * z, 11 * z, "#26363a");
        const a = (v * Math.PI) / 2 - Math.PI / 2;
        c.strokeStyle = "#ffe9a0";
        c.lineWidth = 3.5 * z;
        c.beginPath();
        c.moveTo(p.X, Y);
        c.lineTo(p.X + Math.cos(a) * 15 * z, Y + Math.sin(a) * 15 * z);
        c.stroke();
      }),
    );
  }

  // огни глубин
  for (const id of [21, 22, 23]) {
    const [x, y] = DEEP.lights.spots[id];
    out.push(
      mk(x - 18, y - 18, 110, ({ c, P, z, now, world }) => {
        const s = st(world);
        const lit = world.pointSeen(ZONE, id) || (!!s && DEEP.lights.order.slice(0, s.lights).includes(id as 21 | 22 | 23));
        post(c, P, z, x - 18, y - 18, 0, 46, 4, STONE);
        const p = P(x - 18, y - 18);
        ell(c, p.X, p.Y - 50 * z, 10 * z, 5 * z, "#2a3a3c");
        if (!lit) return;
        const g = c.createRadialGradient(p.X, p.Y - 64 * z, 1, p.X, p.Y - 64 * z, 30 * z);
        g.addColorStop(0, "#9ac8ff");
        g.addColorStop(0.45, "rgba(80,140,255,0.6)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.X, p.Y - 64 * z, 30 * z * (1 + Math.sin(now / 150 + id) * 0.07), 0, Math.PI * 2);
        c.fill();
      }),
    );
  }

  // арена: телеграфы, водоворот, Левиафан и раковины песни
  const [bx, by] = DEEP.boss.at;
  out.push(
    decal(bx - 40, by + 20, 480, ({ c, P, z, now, world }) => {
      for (const m of world.deepMarks ?? []) {
        const cfg = DEEP.boss[m.kind];
        const left = m.at - now;
        if (left < -260) continue;
        const k = Math.max(0, Math.min(1, 1 - left / cfg.warnMs));
        const p = P(m.x, m.y);
        const shock = m.kind === "shock";
        const color = shock ? "150,235,255" : "255,110,70";
        ell(c, p.X, p.Y, cfg.r * k * z, cfg.r * 0.45 * k * z, `rgba(${color},0.28)`);
        ring(c, P, z, m.x, m.y, cfg.r, `rgba(${color},0.95)`, 3);
        if (left > 0) continue;
        if (shock) {
          c.strokeStyle = "#e8fbff";
          c.lineWidth = 3 * z;
          for (let j = -1; j <= 1; j++) {
            c.beginPath();
            c.moveTo(p.X + j * 22 * z, p.Y - 190 * z);
            for (let i = 1; i <= 6; i++) c.lineTo(p.X + j * 22 * z * (1 - i / 6) + Math.sin(i * 4 + j) * 12 * z, p.Y - (190 - i * 31) * z);
            c.stroke();
          }
        } else {
          ell(c, p.X, p.Y - 26 * z, 16 * z, 30 * z, "#2a5a66");
          ell(c, p.X, p.Y - 48 * z, 11 * z, 10 * z, "#0a1418");
        }
      }
      const w = world.deepFrame?.whirl;
      if (!w?.state) return;
      const p = P(w.x, w.y);
      const R = DEEP.boss.whirl.r;
      if (w.state === 1) return ring(c, P, z, w.x, w.y, R, `rgba(180,230,255,${0.5 + 0.4 * Math.sin(now / 90)})`, 3);
      c.strokeStyle = "rgba(220,250,255,0.8)";
      c.lineWidth = 2.5 * z;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        for (let k = 0; k <= 14; k++) {
          const a = i * (Math.PI / 2) + k * 0.34 - now / 220;
          const r = R * (1 - k / 15) * z;
          c[k ? "lineTo" : "moveTo"](p.X + Math.cos(a) * r, p.Y + Math.sin(a) * r * 0.45);
        }
        c.stroke();
      }
      ell(c, p.X, p.Y, 18 * z, 8 * z, "rgba(3,20,34,0.85)");
    }, 600),
  );
  out.push(
    mk(bx, by, 320, ({ c, P, z, now, world }) => {
      if (!world.pointSeen(ZONE, 26)) return;
      const p = P(bx, by);
      const s = st(world);
      const calm = world.pointSeen(ZONE, 27);
      const fighting = !calm;
      const weak = calm ? !freed(world) : (world.deepFrame?.openMs ?? 0) > 0;
      const cast = (world.deepMarks ?? []).reduce((k, m) => (m.at > now ? Math.max(k, 1 - Math.min(1, (m.at - now) / DEEP.boss[m.kind].warnMs)) : k), 0);
      drawLeviathan(c, p.X, p.Y, z, now, { phase: fighting ? (s?.phase ?? 0) + 1 : 0, weak, free: freed(world), chained: true, cast });
      if (!fighting || !s || s.hpMax <= 0) return;
      const W = 108 * z;
      const y = p.Y - 190 * z;
      c.fillStyle = "rgba(0,0,0,0.6)";
      c.fillRect(p.X - W / 2 - 2 * z, y - 2 * z, W + 4 * z, 11 * z);
      c.fillStyle = weak ? "#ffd76a" : "#6aa8b8";
      c.fillRect(p.X - W / 2, y, (W * s.hp) / s.hpMax, 7 * z);
      c.fillStyle = "rgba(0,0,0,0.8)";
      for (const k of [1, 2]) c.fillRect(p.X - W / 2 + (W * k) / 3 - z, y, 2 * z, 7 * z);
    }, 4),
  );
  DEEP.song.spots.forEach(([x, y], i) => {
    out.push(
      mk(x - 14, y - 14, 110, ({ c, P, z, now, world }) => {
        const p = P(x - 14, y - 14);
        const sung = world.deepSung?.[i] ?? -1e9;
        const k = Math.max(0, 1 - (now - sung) / 900);
        prism(c, P, z, x - 30, y - 26, x + 2, y - 2, 0, 10, STONE);
        shell(c, p.X, p.Y - 10 * z, z * 1.15, freed(world) ? "#ffd8a0" : ["#e8b0c8", "#b8c8f0", "#b0e0c0"][i], k);
        if (k <= 0) return;
        c.strokeStyle = `rgba(255,245,200,${k})`;
        c.lineWidth = 2 * z;
        for (let j = 1; j <= 3; j++) {
          c.beginPath();
          c.arc(p.X, p.Y - 24 * z, (1 - k + j * 0.25) * 34 * z, Math.PI * 1.15, Math.PI * 1.85);
          c.stroke();
        }
      }),
    );
  });
  return (pieces = [...dock, ...out.map((pc) => ({ ...pc, draw: ((e) => opened(e.world, pc.x, pc.y) && pc.draw(e)) as Piece["draw"] }))]);
}

/** Поверх сцены: вода над овечками, пузыри, воздух («без расхода» с даром), жемчужина в лапах и коралловые доспехи. */
export function drawDeepOver(c: C, world: KingdomWorld, now: number, scr: (x: number, y: number) => { X: number; Y: number }, z: number) {
  const s = world.deep;
  if (!s || world.myZone !== ZONE) return;
  for (const d of s.divers) {
    const p = world.players[d.slot];
    if (!p?.online) continue;
    const q = scr(p.x, p.y);
    const wet = p.x >= DEEP.waterX;
    const dry = !wet || DEEP.pockets.some(([x, y, r]) => Math.hypot(p.x - x, p.y - y) <= r);
    if (s.coral[d.slot]) {
      poly(c, [{ X: q.X - 13 * z, Y: q.Y + 15 * z }, { X: q.X + 13 * z, Y: q.Y + 15 * z }, { X: q.X + 9 * z, Y: q.Y + 28 * z }, { X: q.X, Y: q.Y + 31 * z }, { X: q.X - 9 * z, Y: q.Y + 28 * z }], "#ff7a6a");
      for (const dx of [-8, 0, 8]) ell(c, q.X + dx * z, q.Y + 18 * z, 2.4 * z, 2.4 * z, "#ffd0c0");
    }
    const held = s.carried.find((k) => k[0] === d.slot);
    if (held) pearl(c, q.X + 18 * z, q.Y + 4 * z, 7 * z, PEARL[held[1]] ?? "#fff");
    if (wet && !dry) {
      ell(c, q.X, q.Y + 4 * z, 28 * z, 24 * z, "rgba(40,130,180,0.22)");
      for (let i = 0; i < 3; i++) {
        const k = (now / 1100 + i * 0.33 + d.slot * 0.17) % 1;
        c.strokeStyle = `rgba(220,250,255,${1 - k})`;
        c.lineWidth = 1.4 * z;
        c.beginPath();
        c.arc(q.X + Math.sin(i * 2 + now / 300) * 9 * z, q.Y - (14 + k * 38) * z, (2 + k * 3) * z, 0, Math.PI * 2);
        c.stroke();
      }
    }
    if (!wet || (!d.gift && d.air >= 100)) continue;
    const y = q.Y - 66 * z;
    if (d.gift) {
      // морской дар: воздух не расходуется
      c.font = `600 ${11 * z}px system-ui, sans-serif`;
      c.textAlign = "center";
      const label = `∞ ${world.giftLabel}`;
      const W = c.measureText(label).width + 10 * z;
      c.fillStyle = "rgba(0,40,60,0.7)";
      c.fillRect(q.X - W / 2, y - 8 * z, W, 15 * z);
      c.fillStyle = "#9feaff";
      c.fillText(label, q.X, y + 3 * z);
      continue;
    }
    const W = 46 * z;
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fillRect(q.X - W / 2 - z, y - z, W + 2 * z, 8 * z);
    c.fillStyle = d.air < 30 ? "#ff6a4a" : "#7fd8ff";
    c.fillRect(q.X - W / 2, y, (W * d.air) / 100, 6 * z);
  }
}
