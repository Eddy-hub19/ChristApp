import { poly, seeded, type Ctx, type Face, type Pt } from "./kingdomBuild";

/** Общие приёмы для гражданских зданий (ратуша, плавильня, аптека). */

const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
export { lerp };

export interface HipOpts {
  light: string;
  dark: string;
  /** Число рядов черепицы и ширина плитки (px). */
  rows: number;
  tile: number;
  seed: number;
  /** Цвет шва между рядами. */
  joint?: string;
}

/** Треугольный скат пирамидальной крыши: градиент от конька к карнизу, ряды черепицы с зубцами и вариациями цвета. */
export function hipFace(g: Ctx, e0: Pt, e1: Pt, apex: Pt, o: HipOpts) {
  const grd = g.createLinearGradient(...apex, ...lerp(e0, e1, 0.5));
  grd.addColorStop(0, o.light);
  grd.addColorStop(1, o.dark);
  g.fillStyle = grd;
  poly(g, [e0, e1, apex]);
  g.fill();
  const r = seeded(o.seed);
  g.save();
  poly(g, [e0, e1, apex]);
  g.clip();
  const P = (t: number, s: number): Pt => lerp(lerp(e0, e1, s), apex, t);
  const len = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  for (let i = 0; i < o.rows; i++) {
    const t0 = i / o.rows;
    const t1 = (i + 1) / o.rows;
    const cnt = Math.max(2, Math.round((len * (1 - t0)) / o.tile));
    const off = i % 2 ? 0.5 : 0;
    for (let k = -1; k <= cnt; k++) {
      const s0 = (k + off) / cnt;
      const s1 = (k + 1 + off) / cnt;
      // плитка слегка светлее или темнее соседей
      const v = r();
      g.fillStyle = v > 0.5 ? `rgba(255,228,190,${(v - 0.5) * 0.22})` : `rgba(35,14,6,${(0.5 - v) * 0.26})`;
      poly(g, [P(t0, s0), P(t0, s1), P(t1, s1), P(t1, s0)]);
      g.fill();
      // зубец нижней кромки плитки
      const a0 = P(t0, s0);
      const a1 = P(t0, s1);
      g.strokeStyle = o.joint ?? "rgba(40,16,10,0.34)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(...a0);
      g.quadraticCurveTo((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + 2.6, ...a1);
      g.stroke();
    }
    // светлая кромка над рядом
    g.strokeStyle = "rgba(255,235,205,0.10)";
    g.beginPath();
    g.moveTo(P(t1, 0)[0], P(t1, 0)[1] - 1);
    g.lineTo(P(t1, 1)[0], P(t1, 1)[1] - 1);
    g.stroke();
  }
  g.restore();
}

/** Мелкое зерно (пятна штукатурки, камня) на грани. */
export function grain(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number, seed: number, n: number, dark = "rgba(70,45,20,0.10)", light = "rgba(255,255,240,0.12)") {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const [x, y] = f(u0 + (u1 - u0) * r(), z0 + (z1 - z0) * r());
    g.fillStyle = r() > 0.5 ? dark : light;
    g.fillRect(x, y, 1 + r() * 2.2, 1);
  }
}

/** Брус на грани: тёмная полоса со светлой кромкой сверху. */
export function beam(g: Ctx, f: Face, u0: number, z0: number, u1: number, z1: number, w: number, col: string, edge = "rgba(255,225,170,0.22)") {
  g.lineCap = "butt";
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(...f(u0, z0));
  g.lineTo(...f(u1, z1));
  g.stroke();
  g.strokeStyle = edge;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(f(u0, z0)[0] - 0.3, f(u0, z0)[1] - w / 2 + 0.3);
  g.lineTo(f(u1, z1)[0] - 0.3, f(u1, z1)[1] - w / 2 + 0.3);
  g.stroke();
}

/** Круглый подстриженный куст с бликом и цветами. */
export function bush(g: Ctx, x: number, y: number, s = 1, flower?: string) {
  g.fillStyle = "rgba(25,40,20,0.30)";
  g.beginPath();
  g.ellipse(x + 2 * s, y + 1, 10 * s, 3.6 * s, 0, 0, Math.PI * 2);
  g.fill();
  for (const [dx, dy, r, c] of [[-4, -4, 5.4, "#3f8a3a"], [4, -4.5, 5.6, "#3a8035"], [0, -8, 6, "#4fa045"]] as [number, number, number, string][]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(220,255,190,0.28)";
  g.beginPath();
  g.ellipse(x - 2 * s, y - 10 * s, 2.6 * s, 1.6 * s, -0.4, 0, Math.PI * 2);
  g.fill();
  if (flower) {
    g.fillStyle = flower;
    for (const [dx, dy] of [[-4, -6], [3, -9], [5, -3], [-1, -11]]) {
      g.beginPath();
      g.arc(x + dx * s, y + dy * s, 1.25 * s, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Блоки на параллелограмме-грани (ступень): верхняя плоскость, лицо и торец. */
export function slab(g: Ctx, f: Face, u0: number, u1: number, z: number, d: number, top: string, front: string, side: string) {
  const dx = -d;
  const dy = d / 2;
  const A = f(u0, z);
  const B = f(u1, z);
  const A0 = f(u0, 0);
  const B0 = f(u1, 0);
  g.fillStyle = front;
  poly(g, [[A[0] + dx, A[1] + dy], [B[0] + dx, B[1] + dy], [B0[0] + dx, B0[1] + dy], [A0[0] + dx, A0[1] + dy]]);
  g.fill();
  g.fillStyle = side;
  poly(g, [B, [B[0] + dx, B[1] + dy], [B0[0] + dx, B0[1] + dy], B0]);
  g.fill();
  g.fillStyle = top;
  poly(g, [A, B, [B[0] + dx, B[1] + dy], [A[0] + dx, A[1] + dy]]);
  g.fill();
  g.strokeStyle = "rgba(30,32,40,0.35)";
  g.lineWidth = 0.9;
  poly(g, [A, B, [B[0] + dx, B[1] + dy], [A[0] + dx, A[1] + dy]]);
  g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.35)";
  g.beginPath();
  g.moveTo(A[0] + dx, A[1] + dy);
  g.lineTo(B[0] + dx, B[1] + dy);
  g.stroke();
}
