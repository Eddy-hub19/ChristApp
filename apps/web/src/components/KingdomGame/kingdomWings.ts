/** VIP-крылья: белые ангельские крылья на Canvas (без внешних ресурсов). */

export const WING_MS = 450;

const ease = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

export interface WingPose {
  /** 0 сложены на спине ... 1 раскрыты. */
  open: number;
  /** Высота над землёй 0..1 (плавный взлёт/посадка). */
  lift: number;
  /** Идёт полёт или переход (нужны взмахи). */
  active: boolean;
}

/** Поза по времени: взлёт/посадка плавные (WING_MS), в промежутке - полёт. */
export function wingPose(flying: boolean, flyAt: number, landAt: number, now: number): WingPose {
  if (flying) {
    const k = ease((now - flyAt) / WING_MS);
    return { open: k, lift: k, active: true };
  }
  const t = (now - landAt) / WING_MS;
  if (t >= 1) return { open: 0, lift: 0, active: false };
  const k = 1 - ease(t);
  return { open: k, lift: k, active: k > 0 };
}

/** Контур одного крыла в локальных координатах (вдоль спины a, в сторону l) в долях радиуса овечки. */
const WING: [number, number][] = [
  [-0.05, 0.3],
  [0.05, 0.95],
  [-0.02, 1.55],
  [0.12, 2.1],
  [0.62, 1.95],
  [0.86, 1.62],
  [1.02, 1.22],
  [1.04, 0.8],
  [0.78, 0.42],
];

/** Рисует оба крыла; `layer` решает вызывающий (за телом, если спина от зрителя, иначе поверх). */
export function drawWings(c: CanvasRenderingContext2D, X: number, Y: number, r: number, ang: number, open: number, now: number, flap: boolean, lift = 0) {
  const bx = -Math.cos(ang);
  const by = -Math.sin(ang);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const beat = flap ? 0.5 + 0.5 * Math.sin(now / 95) : 0.5;
  const fold = 0.44 + 0.56 * open;
  // при взмахе крыло чуть сжимается и поднимается
  const span = fold * (flap ? 1 - 0.32 * beat * open : 1);
  const up = (flap ? 0.34 * (1 - beat) : 0.12) * open * r;
  const back = 1 - (1 - open) * 0.38;
  c.save();
  c.lineJoin = "round";
  for (const s of [-1, 1]) {
    const pt = (a: number, l: number): [number, number] => [
      X + bx * (a * back * r - 0.12 * r) + nx * s * l * span * r,
      Y + by * (a * back * r - 0.12 * r) + ny * s * l * span * r - up * Math.min(1, l / 2) - lift * 0,
    ];
    const pts = WING.map(([a, l]) => pt(a, l));
    const [x0, y0] = pts[0];
    const g = c.createLinearGradient(x0, y0, pts[3][0], pts[3][1]);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dfe9fb");
    c.fillStyle = g;
    c.strokeStyle = "rgba(120,146,190,0.75)";
    c.lineWidth = Math.max(1, r * 0.07);
    c.beginPath();
    c.moveTo(x0, y0);
    // передняя кромка гладко, задняя - перьями-скруглениями
    c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    c.quadraticCurveTo(pts[2][0] + (pts[3][0] - pts[2][0]) * 0.6, pts[2][1] + (pts[3][1] - pts[2][1]) * 0.6, pts[3][0], pts[3][1]);
    for (let i = 4; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [qx, qy] = pts[i];
      c.quadraticCurveTo((px + qx) / 2 + bx * r * 0.14, (py + qy) / 2 + by * r * 0.14, qx, qy);
    }
    c.closePath();
    c.fill();
    c.stroke();
    // линии перьев
    c.strokeStyle = "rgba(150,172,210,0.55)";
    c.lineWidth = Math.max(0.8, r * 0.04);
    c.beginPath();
    for (let i = 4; i < pts.length; i++) {
      c.moveTo(x0 + (pts[2][0] - x0) * 0.25, y0 + (pts[2][1] - y0) * 0.25);
      c.lineTo(pts[i][0], pts[i][1]);
    }
    c.stroke();
  }
  c.restore();
}
