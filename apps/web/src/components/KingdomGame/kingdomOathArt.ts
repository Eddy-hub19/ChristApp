/**
 * Вид механик главы 15: вода и затопленные проходы, живые корни, заслонки и растущая вода, зеркала с символами,
 * огненные решётки и факелы, арена Стража (плиты, половины, круги корней), механизмы, а поверх сцены - воздух овечек.
 */
import { ell, flame, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { inBox, OATH, type OathState } from "./kingdomOath";
import { mk, type PFn } from "./kingdomThemeKit";
import { drawWardenGuardian } from "./kingdomWardenBoss";
import type { KingdomWorld } from "./kingdomWorld";

type C = CanvasRenderingContext2D;
const ZONE = 7;
const free = (w: KingdomWorld) => w.pointSeen(ZONE, 29);
const S = (w: KingdomWorld): OathState | null => w.oath;
const STONE = { l: "#3f4f46", r: "#2a362f", t: "#5a6e62", line: "rgba(0,0,0,0.35)" };

const decal = (x: number, y: number, margin: number, draw: Piece["draw"], low = 300) => mk(x, y, margin, draw, -low);
const rect = (c: C, P: PFn, x0: number, y0: number, x1: number, y1: number, fill: string) => poly(c, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], fill);

function ripples(c: C, P: PFn, z: number, now: number, x0: number, y0: number, x1: number, y1: number) {
  c.strokeStyle = "rgba(190,240,255,0.35)";
  c.lineWidth = 1.5 * z;
  for (let i = 0; i < 7; i++) {
    const k = (now / 2600 + i * 0.143) % 1;
    const q = P(x0 + ((i * 0.618) % 1) * (x1 - x0), y0 + ((i * 0.381 + 0.1) % 1) * (y1 - y0));
    c.beginPath();
    c.ellipse(q.X, q.Y, k * 20 * z, k * 8 * z, 0, 0, Math.PI * 2);
    c.stroke();
  }
}

function beam(c: C, P: PFn, z: number, x: number, y: number, dir: number, lift: number, lit: boolean, now: number) {
  const a = (dir * Math.PI) / 4 - Math.PI / 2;
  const p = P(x, y);
  const q = P(x + Math.cos(a) * 60, y + Math.sin(a) * 60);
  c.save();
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = lit ? "rgba(255,236,150,0.85)" : `rgba(190,220,255,${0.45 + 0.2 * Math.sin(now / 300)})`;
  c.lineWidth = (lit ? 7 : 3.5) * z;
  c.beginPath();
  c.moveTo(p.X, p.Y - lift * z);
  c.lineTo(q.X, q.Y - lift * z);
  c.stroke();
  c.restore();
}

const opened = (w: KingdomWorld, x: number, y: number) =>
  INTERIOR_X.some((x0, i) => w.zoneOpen(ZONE, i) && x >= x0 && x <= x0 + 400 && y >= 2940 && y <= 3320);
/** Левые края участков 0..9 (ширина 400). */
const INTERIOR_X = [15000, 15340, 15680, 16020, 16360, 16700, 17040, 17380, 17720, 18060] as const;

let pieces: Piece[] | null = null;

export function oathPieces(): Piece[] {
  if (pieces) return pieces;
  const out: Piece[] = [];

  // вода, проходы под аркой, воздушный карман
  for (const [x0, y0, x1, y1] of OATH.water)
    out.push(
      decal((x0 + x1) / 2, (y0 + y1) / 2, 360, ({ c, P, z, now, world }) => {
        rect(c, P, x0, y0, x1, y1, free(world) ? "rgba(90,200,220,0.4)" : "rgba(30,100,130,0.65)");
        ripples(c, P, z, now, x0, y0, x1, y1);
      }, 900),
    );
  for (const [x0, y0, x1, y1] of OATH.arches) {
    out.push(decal((x0 + x1) / 2, (y0 + y1) / 2, 300, ({ c, P }) => rect(c, P, x0, y0, x1, y1, "rgba(6,30,44,0.55)"), 800));
    for (const y of [y0 + 10, y1 - 10])
      out.push(mk((x0 + x1) / 2, y, 120, ({ c, P, z }) => prism(c, P, z, x0, y - 10, x1, y + 10, 0, 62, STONE, 3)));
  }
  for (const [x, y, r] of OATH.pockets)
    out.push(
      mk(x, y, r + 60, ({ c, P, z, now }) => {
        const p = P(x, y);
        c.strokeStyle = "rgba(220,250,255,0.8)";
        c.lineWidth = 2 * z;
        c.beginPath();
        c.ellipse(p.X, p.Y - 18 * z, 26 * z, (24 + Math.sin(now / 500) * 2) * z, 0, Math.PI, 0);
        c.ellipse(p.X, p.Y - 18 * z, 26 * z, 8 * z, 0, 0, Math.PI);
        c.stroke();
        c.fillStyle = "rgba(200,245,255,0.18)";
        c.fill();
      }),
    );
  // сундучок с дыхательной маской
  const [mx, my] = OATH.mask;
  out.push(
    mk(mx, my, 90, ({ c, P, z, world }) => {
      if (free(world)) return;
      prism(c, P, z, mx - 16, my - 12, mx + 16, my + 12, 0, 18, { l: "#8a5a34", r: "#6b4526", t: "#a8743f", line: "#000" }, 1);
      const diver = S(world)?.divers.find((d) => d.slot === world.you);
      if (diver?.mask) return;
      const p = P(mx, my);
      ell(c, p.X, p.Y - 28 * z, 10 * z, 7 * z, "#9fdcf0");
      ell(c, p.X, p.Y - 28 * z, 6 * z, 4 * z, "#2a5a6a");
    }),
  );

  // корни: растут от струи воды и остаются выросшими
  OATH.roots.forEach(([x, y], i) => {
    out.push(
      mk(x, y, 220, ({ c, P, z, now, world }) => {
        const s = S(world);
        const done = free(world) || world.pointSeen(ZONE, 6 + i);
        const flowing = !done && s?.channel === i;
        const k = done ? 1 : flowing ? (world.oathFrame?.growth ?? 0) / 100 : 0;
        const p = P(x, y);
        ell(c, p.X, p.Y, 22 * z, 9 * z, flowing ? "#1f6a80" : "#2a3428");
        if (flowing) {
          const from = P(x - 90, y);
          c.strokeStyle = "rgba(120,220,250,0.85)";
          c.lineWidth = 5 * z;
          c.setLineDash([10 * z, 6 * z]);
          c.lineDashOffset = -now / 40;
          c.beginPath();
          c.moveTo(from.X, from.Y);
          c.lineTo(p.X, p.Y);
          c.stroke();
          c.setLineDash([]);
        }
        c.lineCap = "round";
        c.strokeStyle = done ? "#6a8a4a" : "#4a3a26";
        const h = 18 + k * 56;
        for (let j = -1; j <= 1; j++) {
          c.lineWidth = 6 * z;
          c.beginPath();
          c.moveTo(p.X + j * 10 * z, p.Y);
          c.bezierCurveTo(p.X + j * 22 * z, p.Y - h * 0.3 * z, p.X - j * 16 * z, p.Y - h * 0.7 * z, p.X + j * 8 * z, p.Y - h * z);
          c.stroke();
          if (done) ell(c, p.X + j * 8 * z, p.Y - h * z, 5 * z, 4 * z, "#9be06a");
        }
        // плита, которую корень поднимает
        prism(c, P, z, x + 20, y - 14, x + 46, y + 14, k * 34, 8, STONE);
      }),
    );
  });

  // растущая вода и безопасные платформы у заслонок
  const [fx0, fy0, fx1, fy1] = OATH.floodBox;
  out.push(
    decal((fx0 + fx1) / 2, (fy0 + fy1) / 2, 380, ({ c, P, z, now, world }) => {
      const level = free(world) ? 0 : (world.oathFrame?.level ?? 0);
      if (level <= 0) return;
      rect(c, P, fx0, fy0 + 60, fx1, fy1, `rgba(40,130,170,${0.2 + (level / 100) * 0.55})`);
      ripples(c, P, z, now, fx0, fy0 + 60, fx1, fy1);
    }, 700),
  );
  for (const id of OATH.sluiceOrder) {
    const [x, y] = OATH.sluices[id];
    out.push(
      decal(x, y, 120, ({ c, P, z }) => {
        const p = P(x, y);
        ell(c, p.X, p.Y + 3 * z, OATH.platform * z, OATH.platform * 0.42 * z, "#33413a");
        ell(c, p.X, p.Y - 3 * z, OATH.platform * z, OATH.platform * 0.42 * z, "#6f8276");
      }, 200),
    );
    out.push(
      // стойка за платформой, чтобы не закрывать овечку на ней
      mk(x - 24, y - 24, 90, ({ c, P, z, world }) => {
        const done = free(world) || world.pointSeen(ZONE, id);
        const p = P(x - 24, y - 24);
        post(c, P, z, x - 24, y - 24, 0, 36, 4, WOOD);
        c.strokeStyle = done ? "#74dbc6" : "#f8ba62";
        c.lineWidth = 4 * z;
        c.beginPath();
        c.arc(p.X, p.Y - 42 * z, 10 * z, 0, Math.PI * 2);
        c.moveTo(p.X - 10 * z, p.Y - 42 * z);
        c.lineTo(p.X + 10 * z, p.Y - 42 * z);
        c.stroke();
      }),
    );
  }

  // зеркала и символы, в которые они должны смотреть
  for (const id of [15, 16, 17]) {
    const [x, y] = OATH.mirrors[id];
    const goal = OATH.mirrorGoal[id];
    const a = (goal * Math.PI) / 4 - Math.PI / 2;
    const gx = x + Math.cos(a) * 66;
    const gy = y + Math.sin(a) * 66;
    out.push(
      decal(gx, gy, 60, ({ c, P, z, world }) => {
        const p = P(gx, gy);
        const lit = free(world) || world.pointSeen(ZONE, id);
        ell(c, p.X, p.Y, 14 * z, 6 * z, lit ? "#ffe27a" : "#25302a");
        c.strokeStyle = lit ? "#8a6a1a" : "#8fb0a0";
        c.lineWidth = 2 * z;
        c.beginPath();
        c.ellipse(p.X, p.Y, (id - 12) * 2 * z, (id - 12) * z, 0, 0, Math.PI * 2);
        c.stroke();
      }, 100),
    );
    out.push(
      mk(x, y, 160, ({ c, P, z, now, world }) => {
        const done = free(world) || world.pointSeen(ZONE, id);
        const dir = done ? goal : (S(world)?.mirrors[id - 15] ?? OATH.mirrorStart[id]);
        post(c, P, z, x, y, 0, 28, 5, STONE);
        const p = P(x, y);
        ell(c, p.X, p.Y - 42 * z, 11 * z, 13 * z, "#b99a4a");
        ell(c, p.X, p.Y - 42 * z, 8 * z, 10 * z, "#dff4ff");
        beam(c, P, z, x, y, dir, 42, done, now);
      }, 10),
    );
  }

  // огненные решётки и факелы
  for (const id of [18, 19, 20]) {
    const [x, y, r] = OATH.vents[id];
    out.push(
      decal(x, y, r + 90, ({ c, P, z, now, world }) => {
        const p = P(x, y);
        const f = world.oathFrame;
        const off = free(world) || world.pointSeen(ZONE, 19);
        const warn = !off && f?.warn === id;
        ell(c, p.X, p.Y, r * z, r * 0.45 * z, warn ? "#6a2a14" : "#20180f");
        c.strokeStyle = warn ? `rgba(255,140,60,${0.6 + 0.4 * Math.sin(now / 70)})` : "#5a5048";
        c.lineWidth = 2 * z;
        for (let i = -2; i <= 2; i++) {
          c.beginPath();
          c.moveTo(p.X + i * 10 * z - 6 * z, p.Y - 7 * z);
          c.lineTo(p.X + i * 10 * z + 6 * z, p.Y + 7 * z);
          c.stroke();
        }
      }, 120),
    );
    out.push(
      mk(x, y, 140, ({ c, P, z, now, world }) => {
        if (free(world) || world.pointSeen(ZONE, 19) || world.oathFrame?.hot !== id) return;
        const p = P(x, y);
        for (let i = -1; i <= 1; i++) flame(c, p.X + i * 14 * z, p.Y - 4 * z, z, now + i * 300, id + i, 3.2);
      }, 5),
    );
    const [tx, ty] = OATH.torches[id];
    out.push(
      mk(tx, ty, 100, ({ c, P, z, now, world }) => {
        post(c, P, z, tx, ty, 0, 50, 4, STONE);
        const p = P(tx, ty);
        ell(c, p.X, p.Y - 54 * z, 9 * z, 5 * z, "#2a2f2c");
        if (free(world) || world.pointSeen(ZONE, id)) flame(c, p.X, p.Y - 56 * z, z, now, id, 1.8);
      }),
    );
  }

  // арена: залитая половина, плиты, круги корней, механизмы и Страж
  const [ax0, ay0, ax1, ay1] = OATH.arena;
  out.push(
    decal((ax0 + ax1) / 2, (ay0 + ay1) / 2, 420, ({ c, P, z, now, world }) => {
      const side = free(world) ? -1 : (world.oathFrame?.floodSide ?? -1);
      if (side >= 0) {
        const x0 = side === 0 ? ax0 : OATH.floodSplit;
        const x1 = side === 0 ? OATH.floodSplit : ax1;
        // две секунды предупреждения, потом вода
        const wet = now - world.oathFloodAt >= OATH.floodWarnMs;
        rect(c, P, x0, ay0, x1, ay1, wet ? "rgba(40,120,180,0.65)" : `rgba(90,170,255,${0.18 + 0.16 * Math.sin(now / 110)})`);
        if (wet) ripples(c, P, z, now, x0, ay0, x1, ay1);
      }
      for (const [i, state] of free(world) ? [] : (world.oathFrame?.tiles ?? [])) {
        const [x, y] = OATH.tiles[i];
        const p = P(x, y);
        ell(c, p.X, p.Y, OATH.tileR * z, OATH.tileR * 0.45 * z, state === 2 ? "#05080a" : `rgba(255,150,70,${0.25 + 0.2 * Math.sin(now / 80)})`);
        if (state === 2) continue;
        c.strokeStyle = "#140c08";
        c.lineWidth = 2 * z;
        c.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26 + i;
          c.moveTo(p.X, p.Y);
          c.lineTo(p.X + Math.cos(a) * OATH.tileR * 0.8 * z, p.Y + Math.sin(a) * OATH.tileR * 0.36 * z);
        }
        c.stroke();
      }
    }, 600),
  );
  out.push(
    decal((ax0 + ax1) / 2, (ay0 + ay1) / 2, 420, ({ c, P, z, now, world }) => {
      for (const m of world.oathRoots ?? []) {
        const left = m.at - now;
        if (left < -350) continue;
        const p = P(m.x, m.y);
        // время кадра может отставать от времени события - радиус не должен уйти в минус
        const k = Math.max(0, 1 - Math.max(0, left) / OATH.rootWarnMs);
        c.strokeStyle = "rgba(255,90,60,0.9)";
        c.lineWidth = 3 * z;
        c.beginPath();
        c.ellipse(p.X, p.Y, OATH.rootR * z, OATH.rootR * 0.45 * z, 0, 0, Math.PI * 2);
        c.stroke();
        ell(c, p.X, p.Y, OATH.rootR * k * z, OATH.rootR * 0.45 * k * z, "rgba(255,90,60,0.3)");
        if (left > 0) continue;
        c.strokeStyle = "#5a4020";
        c.lineCap = "round";
        c.lineWidth = 8 * z;
        for (let j = -1; j <= 1; j++) {
          c.beginPath();
          c.moveTo(p.X + j * 18 * z, p.Y);
          c.quadraticCurveTo(p.X + j * 30 * z, p.Y - 30 * z, p.X + j * 8 * z, p.Y - 62 * z);
          c.stroke();
        }
      }
    }, 300),
  );
  OATH.mechanisms.forEach(([x, y], i) => {
    out.push(
      mk(x, y, 180, ({ c, P, z, now, world }) => {
        const s = S(world);
        const freed = free(world) || world.pointSeen(ZONE, 28);
        const align = !freed && world.pointSeen(ZONE, 27);
        const open = (world.oathFrame?.openMs ?? 0) > 0;
        prism(c, P, z, x - 16, y - 14, x + 16, y + 14, 0, 30, STONE, 2);
        const p = P(x, y);
        const dir = freed ? OATH.light[i] : (s?.light[i] ?? 0);
        ell(c, p.X, p.Y - 40 * z, 9 * z, 9 * z, freed ? "#ffe27a" : open ? "#9bffe0" : "#6a7a70");
        if (align || freed) beam(c, P, z, x, y, dir, 40, freed || dir === OATH.light[i], now);
      }, 12),
    );
  });
  const [bx, by] = OATH.boss;
  out.push(
    mk(bx, by, 260, ({ c, P, z, now, world }) => {
      const p = P(bx, by);
      const s = S(world);
      const freed = free(world);
      const kneel = world.pointSeen(ZONE, 27);
      const fighting = world.pointSeen(ZONE, 26) && !kneel;
      const cast = (world.oathRoots ?? []).reduce((k, m) => (m.at > now ? Math.max(k, 1 - (m.at - now) / OATH.rootWarnMs) : k), 0);
      drawWardenGuardian(c, p.X, p.Y, z * 0.9, now, {
        free: freed,
        weak: !freed && (kneel || (world.oathFrame?.openMs ?? 0) > 0),
        phase: freed || !fighting ? 0 : (((s?.phase ?? 0) + 1) as 1 | 2 | 3),
        cast: fighting ? cast : 0,
      });
      if (!fighting || !s || s.hpMax <= 0) return;
      // здоровье Стража: три части по фазам
      const W = 96 * z;
      const y = p.Y - 196 * z;
      c.fillStyle = "rgba(0,0,0,0.6)";
      c.fillRect(p.X - W / 2 - 2 * z, y - 2 * z, W + 4 * z, 11 * z);
      c.fillStyle = (world.oathFrame?.openMs ?? 0) > 0 ? "#ffd76a" : "#8a8f98";
      c.fillRect(p.X - W / 2, y, (W * s.hp) / s.hpMax, 7 * z);
      c.fillStyle = "rgba(0,0,0,0.8)";
      for (const k of [1, 2]) c.fillRect(p.X - W / 2 + (W * k) / 3 - z, y, 2 * z, 7 * z);
    }, 4),
  );
  return (pieces = out.map((pc) => ({ ...pc, draw: (e) => opened(e.world, pc.x, pc.y) && pc.draw(e) })));
}

/** Поверх сцены: нырнувшие овечки под водой с пузырями и полоса воздуха. */
export function drawOathOver(c: C, world: KingdomWorld, now: number, scr: (x: number, y: number) => { X: number; Y: number }, z: number) {
  const s = world.oath;
  if (!s || world.myZone !== ZONE) return;
  for (const d of s.divers) {
    const p = world.players[d.slot];
    if (!p?.online) continue;
    const q = scr(p.x, p.y);
    if (s.armor[d.slot]) {
      // огнестойкий нагрудник: медные пластины на груди
      poly(c, [{ X: q.X - 13 * z, Y: q.Y + 15 * z }, { X: q.X + 13 * z, Y: q.Y + 15 * z }, { X: q.X + 9 * z, Y: q.Y + 28 * z }, { X: q.X, Y: q.Y + 31 * z }, { X: q.X - 9 * z, Y: q.Y + 28 * z }], "#b8643a");
      poly(c, [{ X: q.X - 13 * z, Y: q.Y + 15 * z }, { X: q.X + 13 * z, Y: q.Y + 15 * z }, { X: q.X + 12 * z, Y: q.Y + 19 * z }, { X: q.X - 12 * z, Y: q.Y + 19 * z }], "#e0a060");
    }
    const wet = OATH.water.some((r) => inBox(p.x, p.y, r));
    if (d.under) {
      ell(c, q.X, q.Y + 4 * z, 30 * z, 26 * z, "rgba(30,110,150,0.42)");
      for (let i = 0; i < 4; i++) {
        const k = (now / 900 + i * 0.25) % 1;
        c.strokeStyle = `rgba(220,250,255,${1 - k})`;
        c.lineWidth = 1.4 * z;
        c.beginPath();
        c.arc(q.X + Math.sin(i * 2 + now / 300) * 10 * z, q.Y - (16 + k * 40) * z, (2 + k * 3) * z, 0, Math.PI * 2);
        c.stroke();
      }
    } else if (wet) ell(c, q.X, q.Y + 14 * z, 26 * z, 9 * z, "rgba(40,130,170,0.6)");
    if (d.gift) {
      // морской дар: воздух не расходуется
      if (!d.under) continue;
      c.font = `600 ${11 * z}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.fillStyle = "#9feaff";
      c.fillText(`∞ ${world.giftLabel}`, q.X, q.Y - 60 * z);
      continue;
    }
    if (!d.under && d.air >= 100) continue;
    const W = 46 * z;
    const y = q.Y - 66 * z;
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fillRect(q.X - W / 2 - z, y - z, W + 2 * z, 8 * z);
    c.fillStyle = d.air < 30 ? "#ff6a4a" : "#7fd8ff";
    c.fillRect(q.X - W / 2, y, (W * d.air) / 100, 6 * z);
  }
}
