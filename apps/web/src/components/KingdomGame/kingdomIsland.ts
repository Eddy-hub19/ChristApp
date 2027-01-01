/**
 * Плен у енотов (подэтап 5.6): ночной лагерь на пиратском острове. Геометрия - зеркало `PRISON` сервера, состояние приходит строкой
 * `mr` раз в 100 мс. Рисуется вместо мира в той же изометрии, поэтому джойстик совпадает с тем, как двигает сервер.
 */
import { drawPirateShip, drawRaccoon, flame } from "./kingdomPirateArt";
import { drawSheep } from "./tutorial/intro/cinematic/crew";
import { glow, mix, TAU } from "./tutorial/intro/cinematic/iso";

type Box = readonly [number, number, number, number];
type Point = readonly [number, number];

export const CAMP = {
  w: 1400,
  h: 900,
  cage: { box: [60, 690, 240, 850] as Box, door: [262, 770] as Point },
  crates: [
    [180, 110, 250, 190], [400, 100, 470, 160], [380, 430, 470, 490], [540, 420, 600, 520], [330, 690, 400, 740], [620, 690, 700, 750], [960, 240, 1020, 320], [1000, 560, 1090, 620],
  ] as readonly Box[],
  bushes: [[360, 590, 36], [520, 290, 36], [640, 820, 40], [820, 480, 34], [960, 820, 40], [1110, 120, 40]] as readonly (readonly [number, number, number])[],
  wall: { x0: 880, x1: 910, gate: [400, 500] as Point },
  levers: [[840, 250], [840, 690]] as readonly Point[],
  wedge: [500, 840] as Point,
  gear: [320, 150] as Point,
  ropes: [[1240, 300], [1240, 600]] as readonly Point[],
  winch: [1290, 450] as Point,
  ship: [1340, 450] as Point,
  guard: { range: 230, half: 0.6 },
  sleeperRange: 170,
  reach: 55,
  shipReach: 100,
} as const;

const ACTS = ["key", "free", "gear", "rope0", "rope1", "winch"] as const;
export type CampAction = (typeof ACTS)[number] | "lever" | "wedge" | "pebble" | "sail";

export interface CampGuard {
  x: number;
  y: number;
  ang: number;
  /** 0 обход, 1 спит, 2 проснулся, 3 идёт на шум. */
  mode: number;
  see: number;
}

export interface Captive {
  slot: number;
  x: number;
  y: number;
  caged: boolean;
  wedge: boolean;
  act: (typeof ACTS)[number] | null;
  pct: number;
}

export interface CampRow {
  gear: boolean;
  gate: boolean;
  anchor: boolean;
  ropes: number;
  /** Застопоренный рычаг или -1. */
  wedged: number;
  held: number;
  guards: CampGuard[];
  captives: Captive[];
}

export function parseCamp(e: readonly unknown[]): CampRow {
  const n = (i: number) => Number(e[i]) || 0;
  const flags = n(1);
  const count = n(5);
  const guards = Array.from({ length: count }, (_, k) => {
    const i = 6 + k * 5;
    return { x: n(i), y: n(i + 1), ang: n(i + 2) / 100, mode: n(i + 3), see: n(i + 4) };
  });
  const captives: Captive[] = [];
  for (let i = 6 + count * 5; i + 5 < e.length; i += 6) captives.push({ slot: n(i), x: n(i + 1), y: n(i + 2), caged: (n(i + 3) & 1) !== 0, wedge: (n(i + 3) & 2) !== 0, act: ACTS[n(i + 4) - 1] ?? null, pct: n(i + 5) });
  return { gear: (flags & 1) !== 0, gate: (flags & 2) !== 0, anchor: (flags & 4) !== 0, ropes: n(2), wedged: n(3) - 1, held: n(4), guards, captives };
}

const near = (p: { x: number; y: number }, q: Point, r: number = CAMP.reach) => Math.hypot(p.x - q[0], p.y - q[1]) <= r;

/** Действия своей овечки в лагере (те же условия, что у сервера). */
export function campActions(r: CampRow | null, slot: number): CampAction[] {
  const me = r?.captives.find((c) => c.slot === slot);
  if (!r || !me) return [];
  if (me.caged) return ["key"];
  const out: CampAction[] = [];
  if (near(me, CAMP.cage.door) && r.captives.some((c) => c.caged)) out.push("free");
  if (!r.gear && near(me, CAMP.gear)) out.push("gear");
  CAMP.ropes.forEach((p, i) => {
    if (!(r.ropes & (1 << i)) && near(me, p)) out.push(i ? "rope1" : "rope0");
  });
  if (!r.anchor && near(me, CAMP.winch)) out.push("winch");
  if (!r.gate && CAMP.levers.some((p) => near(me, p))) out.push("lever");
  if (!r.gate && r.wedged < 0 && near(me, CAMP.wedge) && !r.captives.some((c) => c.wedge)) out.push("wedge");
  if (r.gear && r.anchor && r.ropes === 3 && near(me, CAMP.ship, CAMP.shipReach)) out.push("sail");
  out.push("pebble");
  return out;
}

const blocked = (x: number, y: number, gate: boolean) =>
  CAMP.crates.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3]) || (x > CAMP.wall.x0 && x < CAMP.wall.x1 && !(gate && y > CAMP.wall.gate[0] && y < CAMP.wall.gate[1]));

type Iso = (x: number, y: number, h?: number) => [number, number];

/** Лагерь комнаты: последняя строка сервера, камни и сглаженные положения. */
export class CampScene {
  row: CampRow | null = null;
  private stones: { x: number; y: number; at: number }[] = [];
  private soft = new Map<string, [number, number]>();
  private drawnAt = 0;

  set(row: CampRow) {
    this.row = row;
  }

  clear() {
    this.row = null;
    this.soft.clear();
    this.stones = [];
  }

  stone(x: number, y: number, now: number) {
    this.stones.push({ x, y, at: now });
  }

  private ease(key: string, x: number, y: number, k: number): [number, number] {
    const p = this.soft.get(key);
    if (!p || Math.hypot(p[0] - x, p[1] - y) > 120) {
      this.soft.set(key, [x, y]);
      return [x, y];
    }
    p[0] = mix(p[0], x, k);
    p[1] = mix(p[1], y, k);
    return [p[0], p[1]];
  }

  draw(c: CanvasRenderingContext2D, w: number, h: number, now: number, slot: number, skins: (slot: number) => number, dpr: number) {
    const r = this.row;
    c.fillStyle = "#0b1a2c";
    c.fillRect(0, 0, w, h);
    if (!r) return;
    const time = now / 1000;
    const k = Math.min(1, (now - this.drawnAt) / 90);
    this.drawnAt = now;
    this.stones = this.stones.filter((s) => now - s.at < 900);

    const z = Math.max(0.6, Math.min(1.15, Math.min(w, h) / 520));
    const me = r.captives.find((p) => p.slot === slot);
    const [cx, cy] = me ? this.ease("cam", me.x, me.y, k * 0.5) : [CAMP.w / 2, CAMP.h / 2];
    const iso: Iso = (x, y, high = 0) => [w / 2 + (x - y - (cx - cy)) * 0.8 * z, h / 2 + ((x + y - (cx + cy)) * 0.4 - high) * z];
    const path = (pts: readonly (readonly [number, number])[]) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    const quad = (x0: number, y0: number, x1: number, y1: number, fill: string, high = 0) => {
      path([iso(x0, y0, high), iso(x1, y0, high), iso(x1, y1, high), iso(x0, y1, high)]);
      c.fillStyle = fill;
      c.fill();
    };

    // остров, песок и бухта
    quad(-60, -60, CAMP.w + 10, CAMP.h + 60, "#b59a66");
    quad(0, 0, CAMP.wall.x0, CAMP.h, "#3f5a3a");
    quad(CAMP.wall.x0, 0, 1370, CAMP.h, "#8d7a52");
    quad(1370, -120, 1900, CAMP.h + 120, "#12344e");
    for (let i = 0; i < 60; i++) {
      const [x, y] = iso((i * 197) % CAMP.w, (i * 131) % CAMP.h);
      c.fillStyle = "rgba(20,30,18,0.25)";
      c.beginPath();
      c.ellipse(x, y, 10 * z, 4 * z, 0, 0, TAU);
      c.fill();
    }
    const [sx, sy] = iso(1470, 450);
    drawPirateShip(c, sx, sy, 0.52 * z, time);
    // трап
    quad(1330, 425, 1420, 475, "#8a6038", 6);

    // конусы зрения лежат на земле
    for (const g of r.guards) {
      if (g.mode === 1) continue;
      const pts: [number, number][] = [];
      const round = g.mode === 2;
      const range = round ? CAMP.sleeperRange : CAMP.guard.range;
      const from = round ? 0 : g.ang - CAMP.guard.half;
      const span = round ? TAU : CAMP.guard.half * 2;
      const rays = round ? 40 : 18;
      if (!round) pts.push(iso(g.x, g.y));
      for (let i = 0; i <= rays; i++) {
        const a = from + (span * i) / rays;
        let d = 16;
        while (d < range && !blocked(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, r.gate)) d += 16;
        d = Math.min(d, range);
        pts.push(iso(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d));
      }
      path(pts);
      c.fillStyle = g.see > 0 ? `rgba(255,90,60,${0.2 + g.see / 260})` : g.mode === 3 ? "rgba(255,170,60,0.22)" : "rgba(255,226,120,0.18)";
      c.fill();
    }
    for (const s of this.stones) {
      const q = (now - s.at) / 900;
      const [x, y] = iso(s.x, s.y);
      c.strokeStyle = `rgba(235,240,255,${1 - q})`;
      c.lineWidth = 2 * z;
      c.beginPath();
      c.ellipse(x, y, (10 + q * 90) * z, (5 + q * 45) * z, 0, 0, TAU);
      c.stroke();
    }

    // всё, что стоит, - по глубине
    const items: { d: number; draw: () => void }[] = [];
    const add = (x: number, y: number, draw: () => void) => items.push({ d: x + y, draw });
    const box = (b: Box, high: number, top: string, left: string, right: string) => {
      const [x0, y0, x1, y1] = b;
      path([iso(x0, y1), iso(x1, y1), iso(x1, y1, high), iso(x0, y1, high)]);
      c.fillStyle = left;
      c.fill();
      path([iso(x1, y0), iso(x1, y1), iso(x1, y1, high), iso(x1, y0, high)]);
      c.fillStyle = right;
      c.fill();
      quad(x0, y0, x1, y1, top, high);
      c.strokeStyle = "rgba(20,12,6,0.6)";
      c.lineWidth = 1.5 * z;
      path([iso(x0, y0, high), iso(x1, y0, high), iso(x1, y1, high), iso(x0, y1, high)]);
      c.stroke();
    };
    for (const b of CAMP.crates) add((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, () => box(b, 44, "#9a7348", "#6e4f30", "#593f27"));
    const W = CAMP.wall;
    for (let y = 0; y < CAMP.h; y += 30) {
      if (r.gate && y >= W.gate[0] && y < W.gate[1]) continue;
      const gate = y >= W.gate[0] && y < W.gate[1];
      add(W.x0 + 15, y + 15, () => {
        box([W.x0 + 4, y + 3, W.x1 - 4, y + 27], gate ? 58 : 72, gate ? "#c08a4a" : "#7c5b38", gate ? "#8a5e30" : "#56402a", gate ? "#72491f" : "#44321f");
      });
    }
    for (const [x, y, rad] of CAMP.bushes)
      add(x + rad * 0.5, y + rad * 0.5, () => {
        for (let i = 0; i < 7; i++) {
          const [px, py] = iso(x + Math.cos(i * 0.9) * rad * 0.6, y + Math.sin(i * 0.9) * rad * 0.6, 12 + (i % 3) * 7);
          c.fillStyle = i % 2 ? "rgba(46,92,50,0.88)" : "rgba(66,116,62,0.88)";
          c.beginPath();
          c.arc(px, py, rad * 0.5 * z, 0, TAU);
          c.fill();
        }
      });
    const [cx0, cy0, cx1, cy1] = CAMP.cage.box;
    const bars = (pts: readonly Point[]) => {
      c.strokeStyle = "#6f7c84";
      c.lineWidth = 3.5 * z;
      for (let s = 0; s + 1 < pts.length; s++) {
        const [ax, ay] = pts[s];
        const [bx, by] = pts[s + 1];
        for (let i = 0; i <= 7; i++) {
          const x = mix(ax, bx, i / 7);
          const y = mix(ay, by, i / 7);
          c.beginPath();
          c.moveTo(...iso(x, y));
          c.lineTo(...iso(x, y, 66));
          c.stroke();
        }
        c.beginPath();
        c.moveTo(...iso(ax, ay, 66));
        c.lineTo(...iso(bx, by, 66));
        c.stroke();
      }
    };
    // дальние прутья - позади овечек, ближние - перед ними
    add(cx0, cy0, () => bars([[cx0, cy1], [cx0, cy0], [cx1, cy0]]));
    add(cx1, cy1 - 40, () => bars([[cx0, cy1], [cx1, cy1], [cx1, cy0]]));

    CAMP.levers.forEach(([x, y], i) =>
      add(x, y, () => {
        const pulled = r.gate || r.wedged === i || (r.held & (1 << i)) !== 0;
        box([x - 12, y - 12, x + 12, y + 12], 14, "#5d666c", "#434b50", "#353c41");
        c.strokeStyle = "#c9a05a";
        c.lineWidth = 5 * z;
        c.beginPath();
        c.moveTo(...iso(x, y, 14));
        const end = iso(x + (pulled ? 16 : -16), y, pulled ? 28 : 52);
        c.lineTo(...end);
        c.stroke();
        c.fillStyle = pulled ? "#7fd36b" : "#d8485c";
        c.beginPath();
        c.arc(...end, 6 * z, 0, TAU);
        c.fill();
        if (r.wedged === i) this.wedge(c, ...iso(x + 6, y + 14, 14), z);
      }),
    );
    if (r.wedged < 0 && !r.captives.some((p) => p.wedge)) add(CAMP.wedge[0], CAMP.wedge[1], () => this.wedge(c, ...iso(CAMP.wedge[0], CAMP.wedge[1], 4), z * 1.3));
    add(CAMP.gear[0], CAMP.gear[1], () => {
      const [x, y] = CAMP.gear;
      if (r.gear) return;
      box([x - 24, y - 18, x + 24, y + 18], 22, "#8a5a8e", "#5d3b62", "#4a2f50");
      glow(c, ...iso(x, y, 34), 30 * z, "255,215,94", 0.4 + 0.2 * Math.sin(time * 4));
    });
    CAMP.ropes.forEach(([x, y], i) =>
      add(x, y, () => {
        box([x - 7, y - 7, x + 7, y + 7], 34, "#7c5b38", "#56402a", "#44321f");
        if (r.ropes & (1 << i)) return;
        c.strokeStyle = "#cfa968";
        c.lineWidth = 3 * z;
        c.beginPath();
        c.moveTo(...iso(x, y, 30));
        c.quadraticCurveTo(...iso(x + 80, y, 0), ...iso(1400, mix(y, 450, 0.4), 36));
        c.stroke();
      }),
    );
    add(CAMP.winch[0], CAMP.winch[1], () => {
      const [x, y] = CAMP.winch;
      box([x - 16, y - 16, x + 16, y + 16], 20, "#5d666c", "#434b50", "#353c41");
      const [px, py] = iso(x, y, 34);
      const spin = r.captives.some((p) => p.act === "winch") ? time * 5 : r.anchor ? 0.6 : 0;
      c.strokeStyle = r.anchor ? "#7fd36b" : "#c9a05a";
      c.lineWidth = 4 * z;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + Math.cos(spin + (i * Math.PI) / 2) * 17 * z, py + Math.sin(spin + (i * Math.PI) / 2) * 11 * z);
        c.stroke();
      }
    });

    // факелы на частоколе
    for (const y of [120, 360, 540, 780]) add(W.x1 + 4, y, () => flame(c, ...iso(W.x0 + 15, y, 84), 6 * z, time, y));

    r.guards.forEach((g, i) => {
      const [x, y] = this.ease(`g${i}`, g.x, g.y, k);
      add(x, y, () => {
        const [px, py] = iso(x, y);
        const face = Math.cos(g.ang) - Math.sin(g.ang) >= 0 ? 1 : -1;
        if (g.mode === 1) {
          c.save();
          c.translate(px, py);
          c.rotate(-0.5);
          drawRaccoon(c, 0, 0, 17 * z, { face, holds: null, time: 0 });
          c.restore();
          c.fillStyle = "#cfe6ff";
          c.font = `700 ${Math.round(13 * z)}px system-ui, sans-serif`;
          c.textAlign = "center";
          for (let n = 0; n < 3; n++) {
            const life = (time * 0.5 + n / 3) % 1;
            c.globalAlpha = 1 - life;
            c.fillText("z", px + (12 + life * 22) * z, py - (36 + life * 30) * z);
          }
          c.globalAlpha = 1;
          return;
        }
        drawRaccoon(c, px, py - Math.abs(Math.sin(time * 5 + i)) * 2 * z, 17 * z, { face, holds: "torch", time: time + i });
        const mark = g.see > 0 ? "!" : g.mode >= 2 ? "?" : "";
        if (!mark) return;
        c.fillStyle = "rgba(20,14,12,0.85)";
        c.beginPath();
        c.arc(px, py - 56 * z, 11 * z, 0, TAU);
        c.fill();
        c.strokeStyle = "#ff6a4a";
        c.lineWidth = 3 * z;
        c.beginPath();
        c.arc(px, py - 56 * z, 11 * z, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.05, g.see / 100));
        c.stroke();
        c.fillStyle = "#ffd75e";
        c.font = `900 ${Math.round(14 * z)}px system-ui, sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(mark, px, py - 55 * z);
        c.textBaseline = "alphabetic";
      });
    });

    for (const p of r.captives) {
      const [x, y] = this.ease(`p${p.slot}`, p.x, p.y, k);
      add(x, y, () => {
        const [px, py] = iso(x, y);
        const was = this.soft.get(`p${p.slot}`)!;
        const moving = Math.hypot(was[0] - p.x, was[1] - p.y) > 2;
        const hidden = CAMP.bushes.some(([bx, by, rad]) => Math.hypot(x - bx, y - by) <= rad);
        if (hidden) c.globalAlpha = 0.6;
        drawSheep(c, skins(p.slot), px, py, 17 * z, Math.PI / 2, { time, dpr, step: time * 10, stride: moving ? 1 : 0, index: p.slot });
        c.globalAlpha = 1;
        if (p.wedge) this.wedge(c, px + 16 * z, py - 22 * z, z);
        if (p.slot === slot) {
          c.strokeStyle = "rgba(255,255,255,0.8)";
          c.lineWidth = 2 * z;
          c.beginPath();
          c.ellipse(px, py + 2 * z, 21 * z, 9 * z, 0, 0, TAU);
          c.stroke();
        }
        if (p.act) {
          const bw = 44 * z;
          c.fillStyle = "rgba(6,20,30,0.8)";
          c.fillRect(px - bw / 2 - 1, py - 52 * z, bw + 2, 7 * z);
          c.fillStyle = "#ffd75e";
          c.fillRect(px - bw / 2, py - 52 * z + 1, (bw * p.pct) / 100, 7 * z - 2);
        }
      });
    }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.draw();

    // ночь: темно по краям, тёплый свет вокруг своей овечки и у факелов
    const night = c.createRadialGradient(w / 2, h / 2, 90 * z, w / 2, h / 2, Math.max(w, h) * 0.75);
    night.addColorStop(0, "rgba(8,14,40,0.08)");
    night.addColorStop(1, "rgba(5,8,28,0.72)");
    c.fillStyle = night;
    c.fillRect(0, 0, w, h);
    for (const y of [120, 360, 540, 780]) glow(c, ...iso(W.x0 + 15, y, 70), 70 * z, "255,160,60", 0.22);

    // что уже сделано для побега
    const done = [r.gear, r.gate, (r.ropes & 1) !== 0, (r.ropes & 2) !== 0, r.anchor];
    const icons = ["🎒", "🚪", "🪢", "🪢", "⚓"];
    c.font = "16px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    done.forEach((ok, i) => {
      const x = w / 2 + (i - 2) * 34;
      c.fillStyle = ok ? "rgba(90,180,80,0.92)" : "rgba(6,20,30,0.75)";
      c.beginPath();
      c.arc(x, 104, 15, 0, TAU);
      c.fill();
      c.fillStyle = "#fff";
      c.globalAlpha = ok ? 1 : 0.6;
      c.fillText(icons[i], x, 105);
      c.globalAlpha = 1;
    });
    c.textBaseline = "alphabetic";
  }

  private wedge(c: CanvasRenderingContext2D, x: number, y: number, z: number) {
    c.fillStyle = "#d9a85a";
    c.beginPath();
    c.moveTo(x - 10 * z, y + 4 * z);
    c.lineTo(x + 10 * z, y - 2 * z);
    c.lineTo(x + 10 * z, y + 6 * z);
    c.fill();
  }
}
