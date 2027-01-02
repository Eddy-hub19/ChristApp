/**
 * Вид механик топей (глава 14): ядовитые пятна, шлюзы и каналы, настоящие и ложные огни, трясина и канаты, пиявки,
 * травы и котёл, зеркала с лучами, очиститель, а поверх сцены - туман у входа и состояние овечек.
 */
import { BOG, type BogState } from "./kingdomBog";
import { ell, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { INTERIORS } from "./kingdomMap";
import { drawHerb } from "./kingdomSwampVillage";
import { mk, type PFn } from "./kingdomThemeKit";
import type { KingdomWorld } from "./kingdomWorld";

type C = CanvasRenderingContext2D;
const ZONE = 6;
const clean = (w: KingdomWorld) => w.pointSeen(ZONE, 29);

/** Пятно на полу: рисуется раньше овечек. */
const decal = (x: number, y: number, r: number, draw: Piece["draw"]) => mk(x, y, r + 40, draw, -r - 60);

function blot(c: C, P: PFn, x: number, y: number, r: number, fill: string) {
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const k = r * (0.86 + 0.18 * Math.sin(i * 2.7 + x));
    pts.push(P(x + Math.cos(a) * k, y + Math.sin(a) * k));
  }
  poly(c, pts, fill);
}

function wriggle(c: C, x: number, y: number, z: number, now: number, i: number) {
  const a = now / 380 + i * 2.1;
  c.strokeStyle = "#3a1420";
  c.lineCap = "round";
  c.lineWidth = 3.4 * z;
  c.beginPath();
  c.moveTo(x - 7 * z, y);
  c.quadraticCurveTo(x, y + Math.sin(a) * 5 * z, x + 7 * z, y + Math.cos(a) * 2 * z);
  c.stroke();
}

function ring(c: C, x: number, y: number, z: number, k: number, color: string) {
  c.lineWidth = 4 * z;
  c.strokeStyle = "rgba(0,0,0,0.5)";
  c.beginPath();
  c.arc(x, y, 12 * z, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = color;
  c.beginPath();
  c.arc(x, y, 12 * z, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, k)) * Math.PI * 2);
  c.stroke();
}

let pieces: Piece[] | null = null;

const opened = (w: KingdomWorld, x: number, y: number) =>
  INTERIORS[ZONE].sections.some((s) => w.zoneOpen(ZONE, s.id) && s.walk.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1));

/** Кусочки механик: создаются один раз, состояние читают при рисовании. */
export function bogPieces(): Piece[] {
  if (pieces) return pieces;
  const out: Piece[] = [];
  const S = (w: KingdomWorld): BogState | null => w.bog;

  for (const [x, y, r] of BOG.poison)
    out.push(
      decal(x, y, r, ({ c, P, z, now, world }) => {
        if (clean(world)) return;
        blot(c, P, x, y, r, "rgba(128,190,40,0.55)");
        blot(c, P, x, y, r * 0.6, "rgba(190,230,60,0.5)");
        for (let i = 0; i < 4; i++) {
          const k = (now / 1300 + i * 0.27) % 1;
          const q = P(x + Math.sin(i * 2.4) * r * 0.5, y + Math.cos(i * 1.7) * r * 0.5);
          ell(c, q.X, q.Y - k * 16 * z, (2 + k * 3) * z, (2 + k * 3) * z, `rgba(214,255,90,${0.7 * (1 - k)})`);
        }
      }),
    );
  for (const [x, y, r] of BOG.leech)
    out.push(
      decal(x, y, r, ({ c, P, z, now, world }) => {
        if (clean(world)) return;
        blot(c, P, x, y, r, "rgba(20,30,34,0.75)");
        for (let i = 0; i < 5; i++) {
          const a = i * 1.4 + now / (2400 + i * 300);
          const q = P(x + Math.cos(a) * r * (0.3 + (i % 3) * 0.2), y + Math.sin(a) * r * (0.3 + (i % 3) * 0.2));
          wriggle(c, q.X, q.Y, z, now, i);
        }
      }),
    );
  for (const [x, y, r] of BOG.mire)
    out.push(
      decal(x, y, r, ({ c, P, z, now, world }) => {
        const safe = clean(world) || S(world)?.ropes === 7;
        if (clean(world)) return;
        blot(c, P, x, y, r, safe ? "rgba(110,90,56,0.8)" : "#33261a");
        if (safe) return;
        blot(c, P, x, y, r * 0.7, "#453322");
        const q = P(x, y);
        c.strokeStyle = "rgba(170,140,90,0.5)";
        c.lineWidth = 1.5 * z;
        for (let i = 0; i < 2; i++) {
          const k = (now / 2200 + i / 2) % 1;
          c.beginPath();
          c.ellipse(q.X, q.Y, k * r * 0.9 * z, k * r * 0.42 * z, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }),
    );
  // сухие деревья-опоры у пятен трясины
  for (const [x, y, r] of BOG.mire)
    out.push(
      mk(x + r + 12, y - 10, 90, ({ c, P, z }) => {
        const p = P(x + r + 12, y - 10);
        c.strokeStyle = "#5a4632";
        c.lineCap = "round";
        c.lineWidth = 6 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y);
        c.lineTo(p.X - 2 * z, p.Y - 46 * z);
        c.moveTo(p.X - 1 * z, p.Y - 30 * z);
        c.lineTo(p.X - 18 * z, p.Y - 44 * z);
        c.stroke();
      }),
    );
  // канаты между столбами
  BOG.ropeOrder.forEach((id, n) => {
    const [x, y] = BOG.posts[id];
    const next = BOG.posts[BOG.ropeOrder[(n + 1) % 3]];
    out.push(
      mk(x, y, 220, ({ c, P, z, world }) => {
        post(c, P, z, x, y, 0, 34, 4, WOOD);
        if (!world.pointSeen(ZONE, id)) return;
        const a = P(x, y);
        const b = P(next[0], next[1]);
        c.strokeStyle = "#c9a86a";
        c.lineWidth = 2.6 * z;
        c.beginPath();
        c.moveTo(a.X, a.Y - 32 * z);
        c.quadraticCurveTo((a.X + b.X) / 2, (a.Y + b.Y) / 2 - 14 * z, b.X, b.Y - 32 * z);
        c.stroke();
      }, 10),
    );
  });
  // шлюзы: рычаг у каждого, цвет отметины - открыт ли свой канал
  BOG.sluices.forEach(([x, y], i) => {
    out.push(
      mk(x, y, 90, ({ c, P, z, world, now }) => {
        const s = S(world);
        const pulled = !!s && ((s.sluices >> i) & 1) === 1;
        const open = clean(world) || world.pointSeen(ZONE, 8) || (!!s && ((s.channels >> i) & 1) === 1);
        const p = P(x, y);
        prism(c, P, z, x - 22, y - 8, x + 22, y + 8, 0, open ? 8 : 30, { l: "#6a5a44", r: "#4a3e2e", t: "#86745a", line: "#111" }, 2);
        for (const dx of [-24, 24]) post(c, P, z, x + dx, y, 0, 40, 3, WOOD);
        c.strokeStyle = pulled ? "#74dbc6" : "#f8ba62";
        c.lineWidth = 4 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y - 36 * z);
        c.lineTo(p.X + (pulled ? 13 : -13) * z, p.Y - 56 * z);
        c.stroke();
        ell(c, p.X + (pulled ? 13 : -13) * z, p.Y - 56 * z, 3.4 * z, 3.4 * z, "#e8c050");
        if (!open) return;
        for (let k = 0; k < 4; k++) {
          const t = (now / 500 + k / 4) % 1;
          ell(c, p.X + (k - 1.5) * 9 * z, p.Y + (4 + t * 14) * z, 4 * z, 2 * z, `rgba(150,220,240,${0.8 * (1 - t)})`);
        }
      }, 6),
    );
  });
  // блуждающие огни: только горящие сейчас; настоящий отражается в воде
  for (let n = 0; n < 3; n++)
    out.push(
      mk(16260, 1870, 700, ({ c, P, z, now, world }) => {
        const w = S(world)?.wisps[n];
        if (!w || clean(world)) return;
        const [x, y, real] = w;
        const p = P(x, y);
        const bob = Math.sin(now / 420 + n * 2) * 6 * z;
        const orb = (cy: number, alpha: number, r: number) => {
          const g = c.createRadialGradient(p.X, cy, 1, p.X, cy, r);
          g.addColorStop(0, `rgba(190,240,255,${alpha})`);
          g.addColorStop(1, "rgba(190,240,255,0)");
          c.fillStyle = g;
          c.beginPath();
          c.arc(p.X, cy, r, 0, Math.PI * 2);
          c.fill();
        };
        if (real) {
          ell(c, p.X, p.Y + 6 * z, 22 * z, 9 * z, "rgba(30,60,70,0.85)");
          orb(p.Y + 6 * z - bob * 0.3, 0.7, 12 * z);
        } else ell(c, p.X, p.Y + 4 * z, 12 * z, 4 * z, "rgba(0,0,0,0.25)");
        orb(p.Y - 34 * z + bob, 0.85, 24 * z);
        ell(c, p.X, p.Y - 34 * z + bob, 4 * z, 4 * z, "#fff");
      }, 60),
    );
  // травы: сорванные - только стебли
  BOG.herbs.forEach(([x, y], i) => {
    out.push(
      mk(x, y, 60, ({ c, P, z, now, world }) => {
        const s = S(world);
        const p = P(x, y);
        drawHerb(c, p.X, p.Y, z, now, i, !clean(world) && !!s && ((((s.herbs >> i) & 1) === 1) || s.pot.includes(i)));
      }),
    );
  });
  // в котле: положенные травы и круг помешивания
  const [kx, ky] = BOG.cauldron;
  out.push(
    mk(kx, ky, 90, ({ c, P, z, now, world }) => {
      const s = S(world);
      if (!s || clean(world)) return;
      const p = P(kx, ky);
      s.pot.forEach((h, i) => ell(c, p.X + (i - 1) * 9 * z, p.Y - 25 * z + Math.sin(now / 300 + i) * z, 4 * z, 3 * z, ["#e5483d", "#4aa3f0", "#f0d24a"][h] ?? "#fff"));
      const stir = world.bogFrame?.pot ?? 0;
      if (stir > 0) ring(c, p.X, p.Y - 66 * z, z, stir / 100, "#9be06a");
    }, 8),
  );
  // зеркала на стелах и лучи
  BOG.steles.forEach(([x, y], i) => {
    out.push(
      mk(x, y, 320, ({ c, P, z, now, world }) => {
        const dir = clean(world) || world.pointSeen(ZONE, 24 + i) ? BOG.mirrorGoal[i] : (S(world)?.mirrors[i] ?? [6, 4][i]);
        const a = (dir * Math.PI) / 4 - Math.PI / 2;
        const p = P(x, y);
        const top = p.Y - 66 * z;
        ell(c, p.X, top, 11 * z, 11 * z, "#b99a4a");
        ell(c, p.X, top, 8 * z, 8 * z, "#dff4ff");
        const tip = P(x + Math.cos(a) * 60, y + Math.sin(a) * 60);
        const lit = clean(world) || world.pointSeen(ZONE, 24 + i);
        c.save();
        c.globalCompositeOperation = "lighter";
        c.strokeStyle = lit ? "rgba(255,236,150,0.85)" : `rgba(190,220,255,${0.45 + 0.2 * Math.sin(now / 300)})`;
        c.lineWidth = (lit ? 7 : 3.5) * z;
        c.beginPath();
        c.moveTo(p.X, top);
        c.lineTo(tip.X, tip.Y - 60 * z);
        c.stroke();
        c.restore();
      }, 12),
    );
  });
  // очиститель: кристалл поднимается и крутится по мере ремонта
  const [mx, my] = BOG.mechanism;
  out.push(
    mk(mx, my, 140, ({ c, P, z, now, world }) => {
      const done = clean(world) ? 100 : (world.bogFrame?.repair ?? S(world)?.repair ?? 0);
      const k = done / 100;
      prism(c, P, z, mx - 30, my - 22, mx + 30, my + 22, 0, 18, { l: "#55665c", r: "#3a4840", t: "#6f8276", line: "#131a16" }, 2);
      for (const dx of [-22, 22]) post(c, P, z, mx + dx, my - dx, 18, 30 + k * 20, 3, WOOD);
      const p = P(mx, my);
      const cy = p.Y - (34 + k * 34) * z;
      const wide = (6 + 8 * Math.abs(Math.cos(now / (900 - k * 600)))) * z;
      poly(c, [{ X: p.X, Y: cy - 16 * z }, { X: p.X + wide, Y: cy }, { X: p.X, Y: cy + 16 * z }, { X: p.X - wide, Y: cy }], k >= 1 ? "#aef4ff" : `rgb(${Math.round(70 + 90 * k)},${Math.round(90 + 130 * k)},${Math.round(90 + 150 * k)})`);
      if (k > 0 && k < 1) ring(c, p.X, cy - 30 * z, z, k, "#aef4ff");
    }, 10),
  );
  // пока участок не открыт, его предметов не видно
  return (pieces = out.map((pc) => ({ ...pc, draw: (e) => opened(e.world, pc.x, pc.y) && pc.draw(e) })));
}

/** Поверх сцены: полосы тумана у входа, пиявки и сапоги на овечках, трясина, зелья и прогресс. */
export function drawBogOver(c: C, world: KingdomWorld, now: number, scr: (x: number, y: number) => { X: number; Y: number }, z: number) {
  const s = world.bog;
  if (!s || clean(world)) return;
  const f = world.bogFrame;
  for (const [x, y, r] of f?.fog ?? []) {
    const q = scr(x, y);
    for (let i = 0; i < 4; i++) {
      const dx = Math.sin(now / 900 + i * 1.9) * r * 0.35 * z;
      const dy = Math.cos(now / 1100 + i * 1.3) * r * 0.15 * z;
      const rr = r * (0.75 + (i % 2) * 0.2) * z;
      const g = c.createRadialGradient(q.X + dx, q.Y + dy - 20 * z, 2, q.X + dx, q.Y + dy - 20 * z, rr);
      g.addColorStop(0, "rgba(205,220,208,0.55)");
      g.addColorStop(1, "rgba(205,220,208,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(q.X + dx, q.Y + dy - 20 * z, rr, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (const v of s.sheep) {
    const p = world.players[v.slot];
    if (!p?.online || world.myZone !== ZONE) continue;
    const q = scr(p.x, p.y);
    const [sink, what, pluck] = f?.sheep.get(v.slot) ?? [v.stuck ? 0 : -1, 0, 0];
    if (v.boots) for (const side of [-1, 1]) ell(c, q.X + side * 9 * z, q.Y + 20 * z, 5.5 * z, 3.4 * z, "#7a4a24");
    if (sink >= 0) {
      const k = sink / 100;
      // жижа поднимается по ногам и брюшку, мордочка остаётся видна
      ell(c, q.X, q.Y + (20 - k * 7) * z, (22 + k * 5) * z, (6 + k * 6) * z, "#33261a");
      ell(c, q.X, q.Y + (18 - k * 10) * z, (15 + k * 4) * z, (3 + k * 2) * z, "#4a3824");
      ring(c, q.X, q.Y - 70 * z, z, k, "#e5483d");
    }
    for (let i = 0; i < v.leeches; i++) wriggle(c, q.X + [-12, 11, 0][i % 3] * z, q.Y + [2, 9, -12][i % 3] * z, z, now, i);
    if (what === 1) ring(c, q.X, q.Y - 70 * z, z, pluck / 100, "#f8ba62");
    if (v.immuneUntil > now) {
      c.strokeStyle = `rgba(150,240,120,${0.45 + 0.25 * Math.sin(now / 240)})`;
      c.lineWidth = 2 * z;
      c.beginPath();
      c.ellipse(q.X, q.Y, 24 * z, 10 * z, 0, 0, Math.PI * 2);
      c.stroke();
    }
    if (v.regenUntil > now)
      for (let i = 0; i < 3; i++) {
        const k = (now / 1100 + i / 3) % 1;
        const x = q.X + (i - 1) * 13 * z;
        const y = q.Y - (10 + k * 42) * z;
        c.fillStyle = `rgba(150,240,120,${1 - k})`;
        c.fillRect(x - 4 * z, y - 1.2 * z, 8 * z, 2.4 * z);
        c.fillRect(x - 1.2 * z, y - 4 * z, 2.4 * z, 8 * z);
      }
  }
}
