/**
 * Предметы острова главы 11: обломки «Горизонта», следы копыт, лестница на холм маяка, пост ночной вахты и плот.
 * Как и достопримечательности, неподвижное рисуется один раз в отдельный холст, поверх - только живое.
 * Координаты рисунка - экранные при масштабе 1; `g(dx, dy, h)` переводит смещение в мире в эти координаты.
 */
import { rng, ISO_X, ISO_Y } from "./kingdomMap";
import { ell, flame, type Piece } from "./kingdomFort";
import { line, mk, path, stamp } from "./kingdomIsleLandmarks";

type Ctx = CanvasRenderingContext2D;
type P2 = readonly [number, number];
const g = (dx: number, dy: number, h = 0): [number, number] => [(dx - dy) * ISO_X, (dx + dy) * ISO_Y - h];

/** Брус между двумя точками: тёмный контур, тело и блик. */
function beam(c: Ctx, a: P2, b: P2, w: number, body = "#8a5a32", dark = "#4a2f18", light = "#b27c46") {
  line(c, [a, b], dark, w + 2.4);
  line(c, [a, b], body, w);
  line(c, [[a[0], a[1] - w * 0.22], [b[0], b[1] - w * 0.22]], light, Math.max(1, w * 0.24));
}

/** Верёвка с провисом. */
function rope(c: Ctx, a: P2, b: P2, sag = 10, width = 1.8) {
  c.strokeStyle = "#c9a66b";
  c.lineWidth = width;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(a[0], a[1]);
  c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
  c.stroke();
}

// ---------------------------------------------------------------- обломки «Горизонта»

const WRECK_ART = { w: 560, h: 380, ax: 270, ay: 250 };

/** Половина корпуса на боку: тёмное нутро со шпангоутами, борт из досок с проломом, полоса и планширь. */
function hull(c: Ctx, x: number, y: number, len: number, high: number, flip: 1 | -1, seed: number) {
  const rnd = rng(seed);
  const X = (u: number) => x + u * len * flip;
  // изломанный край там, где корпус раскололся
  const teeth: P2[] = Array.from({ length: 7 }, (_, i) => [X(0.5 + (i % 2 ? 0.02 : -0.07) - rnd() * 0.04), y - high * (1 - i / 6) + (i ? rnd() * 6 : 0)]);
  ell(c, x, y + 16, len * 0.62, high * 0.3, "rgba(0,0,0,0.3)");
  // дальний борт и тёмное нутро
  path(c, [[X(-0.5), y - high * 1.05], [X(-0.2), y - high * 1.42], [X(0.44), y - high * 1.3], teeth[0], [X(-0.34), y - high * 0.8]], "#2a1a0e");
  for (let i = 0; i < 6; i++) {
    const u = -0.3 + i * 0.14;
    line(c, [[X(u), y - high * 0.55], [X(u - 0.05), y - high * (1.12 + (i % 3) * 0.14)]], "#6d4a2a", 5);
  }
  line(c, [[X(-0.5), y - high * 1.05], [X(-0.2), y - high * 1.42], [X(0.4), y - high * 1.3]], "#7a5130", 6);
  // ближний борт: нос уходит вверх
  const side: P2[] = [[X(-0.6), y - high * 1.18], [X(-0.3), y - high * 0.88], teeth[0], ...teeth.slice(1), [X(0.44), y + 8], [X(-0.3), y + 14], [X(-0.5), y - high * 0.3]];
  path(c, side, "#7a4e29");
  c.save();
  c.beginPath();
  side.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.clip();
  for (let i = 0; i < 9; i++) {
    const py = y + 8 - i * (high / 7.4);
    line(c, [[X(-0.66), py - high * 0.34], [X(-0.2), py], [X(0.6), py - 2]], i % 2 ? "#8c5d33" : "#6a4223", high / 9);
    line(c, [[X(-0.66), py - high * 0.34 - high / 18], [X(-0.2), py - high / 18], [X(0.6), py - high / 18 - 2]], "rgba(30,16,6,0.55)", 1.2);
    for (let k = 0; k < 3; k++) ell(c, X(-0.34 + rnd() * 0.7), py - 1, 1.4, 1.4, "rgba(25,14,6,0.7)");
  }
  line(c, [[X(-0.64), y - high * 1.02], [X(-0.24), y - high * 0.6], [X(0.6), y - high * 0.62]], "#2f6f8f", 8);
  line(c, [[X(-0.64), y - high * 1.02 - 6], [X(-0.24), y - high * 0.6 - 6], [X(0.6), y - high * 0.62 - 6]], "#e8c35a", 2.4);
  c.restore();
  // пролом в борту с торчащими досками
  const hx = X(0.08), hy = y - high * 0.28;
  path(c, [[hx - 22, hy - 4], [hx - 8, hy - 18], [hx + 4, hy - 10], [hx + 20, hy - 17], [hx + 16, hy + 4], [hx + 24, hy + 12], [hx - 4, hy + 10], [hx - 16, hy + 16]], "#1c1008");
  beam(c, [hx - 24, hy + 6], [hx - 2, hy - 6], 3.5);
  beam(c, [hx + 6, hy + 14], [hx + 30, hy + 2], 3.5);
  // планширь с обломанными стойками
  line(c, [[X(-0.6), y - high * 1.18], [X(-0.3), y - high * 0.88], [X(0.14), y - high * 0.94]], "#a9743f", 6);
  for (let i = 0; i < 6; i++) {
    const u = -0.5 + i * 0.13;
    const base = y - high * (u < -0.3 ? 1.05 - (u + 0.5) : 0.9);
    beam(c, [X(u), base], [X(u + (rnd() - 0.5) * 0.04), base - 7 - rnd() * 13], 3);
  }
}

/** Рваный парус: полотнище с зубчатым нижним краем, дырами и швами. */
function sail(c: Ctx, pts: readonly P2[], holes: readonly P2[], seed: number) {
  const rnd = rng(seed);
  path(c, pts, "#e6dcc0");
  c.save();
  c.beginPath();
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.clip();
  const [ax, ay] = pts[0];
  for (let i = 1; i < 7; i++) line(c, [[ax - 80 + i * 30, ay - 10], [ax - 108 + i * 30, ay + 120]], "rgba(140,120,80,0.35)", 1.2);
  for (let i = 0; i < 5; i++) ell(c, ax + rnd() * 90 - 20, ay + rnd() * 70, 10 + rnd() * 14, 6 + rnd() * 8, "rgba(120,100,70,0.16)");
  c.restore();
  for (const [hx, hy] of holes) path(c, [[hx - 7, hy], [hx - 1, hy - 8], [hx + 3, hy - 2], [hx + 9, hy - 4], [hx + 4, hy + 7], [hx - 3, hy + 3]], "rgba(58,38,22,0.85)");
}

function paintWreck(c: Ctx) {
  // мокрый песок под всем этим
  ell(c, -10, 16, 240, 72, "rgba(90,66,36,0.22)");
  // палубный настил, выброшенный отдельным куском
  const deck = (x: number, y: number) => {
    path(c, [[x - 46, y], [x, y - 22], [x + 48, y - 2], [x + 30, y + 4], [x + 36, y + 9], [x, y + 22]], "#8a6238");
    for (let i = -3; i <= 3; i++) line(c, [[x - 30 + i * 9, y - 6 - i * 4.4], [x + 16 + i * 9, y + 13 - i * 4.4]], "rgba(45,27,12,0.6)", 1.4);
    line(c, [[x - 46, y], [x, y + 22]], "#4a2f18", 4);
  };
  hull(c, 62, -26, 170, 58, -1, 71);
  hull(c, -108, 22, 196, 74, 1, 29);
  deck(20, 56);
  deck(150, 4);
  // грот-мачта переломлена: комель стоит, верх лежит наискось с реей и парусом
  beam(c, [-64, -40], [-72, -148], 12);
  path(c, [[-78, -148], [-74, -166], [-71, -152], [-66, -170], [-65, -146]], "#b27c46");
  beam(c, [-66, -116], [150, -34], 11);
  for (const k of [0.25, 0.55, 0.85]) ell(c, -66 + 216 * k, -116 + 82 * k, 4, 7.5, "#3f2b17");
  sail(c, [[-10, -106], [92, -74], [80, -38], [66, -48], [54, -12], [40, -34], [22, -2], [14, -46], [-4, -30]], [[30, -68], [62, -52]], 5);
  beam(c, [-18, -110], [102, -68], 6);
  // на песке лежит сорванный флаг «Горизонта»
  path(c, [[126, 34], [168, 24], [180, 46], [160, 44], [166, 56], [132, 58]], "#2b5f9e");
  ell(c, 150, 42, 9, 6, "#f4efe0");
  rope(c, [-72, -146], [-170, -30], 22);
  rope(c, [-72, -146], [34, -10], 34);
  rope(c, [150, -34], [120, 40], 16);
  rope(c, [-180, 6], [-90, 62], 14);
  // штурвал, бочки и доски
  const wheel = (x: number, y: number) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      beam(c, [x, y], [x + Math.cos(a) * 26, y + Math.sin(a) * 22], 2.6);
    }
    c.strokeStyle = "#8a5a32";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(x, y, 18, 15, 0, 0, Math.PI * 2);
    c.stroke();
    ell(c, x, y, 5, 4.4, "#d8b04a");
  };
  wheel(-196, 36);
  for (const [x, y] of [[188, -6], [-40, 68]] as const) {
    ell(c, x, y + 4, 16, 6, "rgba(0,0,0,0.25)");
    ell(c, x, y - 10, 13, 16, "#8a5a30");
    for (const dy of [-18, -4]) line(c, [[x - 12, y + dy], [x + 12, y + dy]], "#3b2a1a", 3);
    ell(c, x, y - 24, 9, 4, "#a8773f");
  }
  for (const [x, y, a] of [[-160, 70, -0.25], [96, 62, 0.3], [214, 30, -0.5], [-214, -6, 0.55], [66, 84, -0.1], [-96, 86, 0.2]] as const) beam(c, [x - Math.cos(a) * 20, y - Math.sin(a) * 20], [x + Math.cos(a) * 20, y + Math.sin(a) * 20], 4.5);
}

export function horizonWreck(x: number, y: number): Piece {
  return mk(x, y, 340, ({ c, P, z, now }) => {
    const p = P(x, y);
    stamp(c, "wreck", WRECK_ART, p.X, p.Y, z, paintWreck);
    // прибой бьётся о корпус, клок паруса полощется на ветру
    for (const [dx, dy, rx] of [[-130, 42, 90], [60, -12, 74], [-40, 60, 56]] as const) {
      c.strokeStyle = `rgba(240,252,255,${0.3 + Math.sin(now / 480 + dx) * 0.22})`;
      c.lineWidth = 3 * z;
      c.beginPath();
      c.ellipse(p.X + dx * z, p.Y + dy * z, rx * z, 10 * z, 0, 0.15, Math.PI - 0.15);
      c.stroke();
    }
    const w = Math.sin(now / 300) * 7;
    path(c, [[p.X - 72 * z, p.Y - 146 * z], [p.X - (38 - w) * z, p.Y - (142 - w * 0.4) * z], [p.X - (50 - w) * z, p.Y - 130 * z], [p.X - (40 - w * 1.3) * z, p.Y - (116 + w * 0.3) * z], [p.X - 72 * z, p.Y - 124 * z]], "#e6dcc0");
  }, -130);
}

// ---------------------------------------------------------------- следы копыт

/** Отпечаток раздвоенного копыта: две вдавленные капли носками по ходу, лежащие на земле (сплюснуты перспективой). */
function hoof(c: Ctx, x: number, y: number, ang: number, s: number, fill: string) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.62);
  c.rotate(Math.atan2(Math.sin(ang) / 0.62, Math.cos(ang)));
  for (const side of [-1, 1]) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(7 * s, side * 1.6 * s);
    c.quadraticCurveTo(3 * s, side * 7 * s, -4 * s, side * 4.6 * s);
    c.quadraticCurveTo(-6 * s, side * 2 * s, -2 * s, side * 1.2 * s);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * Цепочка следов на песке по ломаной `route` (мир): левые и правые через раз. До осмотра следы у точки поблёскивают,
 * после - вся дорожка читается ярче и ведёт к лагерю.
 */
export function hoofTrail(c: Ctx, P: (x: number, y: number) => { X: number; Y: number }, z: number, route: readonly P2[], read: boolean, now: number) {
  let n = 0;
  for (let i = 1; i < route.length; i++) {
    const [ax, ay] = route[i - 1];
    const [bx, by] = route[i];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.floor(len / 30);
    const a = P(ax, ay), b = P(bx, by);
    const ang = Math.atan2(b.Y - a.Y, b.X - a.X);
    for (let k = 0; k < steps; k++, n++) {
      const t = k / steps;
      const side = n % 2 ? 9 : -9;
      const x = ax + (bx - ax) * t - ((by - ay) / len) * side;
      const y = ay + (by - ay) * t + ((bx - ax) / len) * side;
      const q = P(x, y);
      hoof(c, q.X, q.Y, ang, z, read ? "rgba(84,54,24,0.82)" : "rgba(96,66,34,0.68)");
      const glint = !read && Math.sin(now / 260 - n * 0.55) > 0.93;
      if (glint) ell(c, q.X, q.Y - 5 * z, 2.2 * z, 2.2 * z, "rgba(255,240,190,0.9)");
    }
  }
}

// ---------------------------------------------------------------- лестница на холм маяка

const STAIR_ART = { w: 420, h: 300, ax: 60, ay: 200 };
const STEPS = 13;

/** Холм с каменными ступенями и верёвочными перилами: от точки осмотра вверх к подножию маяка. */
function paintStairs(c: Ctx) {
  // ступень i: ближний край на своей высоте, марш уходит вправо и вверх
  const at = (i: number): P2 => [i * 19, 24 - i * 9.4 - Math.sin((i / STEPS) * Math.PI) * 6];
  const [tx, ty] = at(STEPS);
  ell(c, 160, 40, 200, 38, "rgba(0,0,0,0.25)");
  // склон холма
  path(c, [[-24, 44], [30, 2], [110, -36], [tx - 30, ty - 16], [tx + 52, ty - 8], [tx + 92, 4], [340, 46], [200, 66], [60, 62]], "#5f8a45");
  path(c, [[tx + 52, ty - 8], [tx + 92, 4], [340, 46], [200, 66], [220, 20]], "#4a7038");
  const rnd = rng(311);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 320, y = 56 - rnd() * 40 - Math.min(90, Math.max(0, x - 40) * 0.3);
    if (i % 3) line(c, [[x, y], [x + rnd() * 6 - 3, y - 6]], i % 2 ? "#7fae55" : "#3f6530", 2);
    else ell(c, x, y, 7 + rnd() * 7, 4 + rnd() * 4, rnd() < 0.5 ? "#8b877b" : "#6d6a62");
  }
  for (let i = STEPS - 1; i >= 0; i--) {
    const [x, y] = at(i);
    const [nx, ny] = at(i + 1);
    const d: P2 = [13, 17];
    // торец (подступенок) и плита
    path(c, [[x - d[0], y + d[1]], [x + d[0], y - d[1]], [x + d[0], y - d[1] + 9], [x - d[0], y + d[1] + 9]], "#7c7468");
    path(c, [[x - d[0], y + d[1]], [x + d[0], y - d[1]], [nx + d[0], ny - d[1] + 9], [nx - d[0], ny + d[1] + 9]], i % 2 ? "#c9c1b0" : "#bdb4a2");
    line(c, [[x - d[0], y + d[1]], [x + d[0], y - d[1]]], "#e8e2d2", 2);
    line(c, [[x - 4, y + 5], [x + 3, y - 2]], "rgba(60,52,40,0.35)", 1);
  }
  // перила по обе стороны
  for (const [ox, oy] of [[13, -17], [-13, 17]] as const) {
    let prev: P2 | null = null;
    for (let i = 0; i <= STEPS; i += 3) {
      const [x, y] = at(i);
      const foot: P2 = [x + ox, y + oy + 6];
      const head: P2 = [x + ox, y + oy - 20];
      beam(c, foot, head, 4);
      ell(c, head[0], head[1] - 2, 3.4, 3, "#d8b04a");
      if (prev) rope(c, prev, head, 7, 2);
      prev = head;
    }
  }
}

export function lighthouseStairs(x: number, y: number): Piece {
  // под ногами: по ступеням ходят, поэтому по глубине они уходят под всех, кто стоит рядом
  return mk(x, y, 360, ({ c, P, z }) => {
    const p = P(x, y);
    stamp(c, "stairs", STAIR_ART, p.X + 10 * z, p.Y - 6 * z, z, paintStairs);
  }, -200);
}

// ---------------------------------------------------------------- пост ночной вахты

const POST_ART = { w: 260, h: 320, ax: 130, ay: 270 };

/** Вышка на сваях: настил с ограждением, лестница, навес, колокол, ящик и мешки у подножия. */
function paintPost(c: Ctx) {
  ell(c, 0, 6, 86, 34, "rgba(0,0,0,0.26)");
  const leg = 40, deck = 112, roof = 188;
  const corners: P2[] = [[-leg, -leg], [leg, -leg], [leg, leg], [-leg, leg]];
  const foot = (i: number) => g(corners[i][0] * 1.15, corners[i][1] * 1.15);
  const top = (i: number) => g(corners[i][0], corners[i][1], deck);
  for (const i of [0, 1, 3]) beam(c, foot(i), top(i), 8);
  beam(c, foot(3), top(2), 4);
  beam(c, foot(1), top(2), 4);
  beam(c, foot(2), top(2), 9);
  beam(c, foot(3), top(2), 4);
  // настил
  path(c, [top(0), top(1), top(2), top(3)], "#a8773f");
  for (let k = 1; k < 6; k++) line(c, [g(-leg + (k * leg) / 3, -leg, deck), g(-leg + (k * leg) / 3, leg, deck)], "rgba(60,36,16,0.55)", 1.4);
  path(c, [top(3), top(2), g(leg, leg, deck - 11), g(-leg, leg, deck - 11)], "#6b4526");
  path(c, [top(2), top(1), g(leg, -leg, deck - 11), g(leg, leg, deck - 11)], "#57371e");
  // стойки навеса и ограждение
  for (const i of [0, 1, 2, 3]) beam(c, top(i), g(corners[i][0], corners[i][1], roof), 5);
  for (const [a, b] of [[3, 2], [2, 1], [0, 3], [0, 1]] as const)
    for (const h of [20, 34]) line(c, [g(corners[a][0], corners[a][1], deck + h), g(corners[b][0], corners[b][1], deck + h)], "#8a5a34", 3.5);
  // колокол под крышей
  const bell = g(0, 26, roof - 26);
  line(c, [g(0, 26, roof), bell], "#4a2f18", 2);
  path(c, [[bell[0] - 9, bell[1] + 14], [bell[0] - 6, bell[1] + 2], [bell[0], bell[1] - 2], [bell[0] + 6, bell[1] + 2], [bell[0] + 9, bell[1] + 14]], "#d8b04a");
  ell(c, bell[0], bell[1] + 16, 3, 3, "#8a6a20");
  // крыша из пальмовых листьев
  const peak = g(0, 0, roof + 46);
  const eave = [g(-58, -58, roof - 4), g(58, -58, roof - 4), g(58, 58, roof - 4), g(-58, 58, roof - 4)];
  path(c, [eave[0], peak, eave[3]], "#6f8f3a");
  path(c, [eave[3], peak, eave[2]], "#83a646");
  path(c, [eave[2], peak, eave[1]], "#5c7a30");
  for (const [a, b] of [[3, 2], [2, 1], [0, 3]] as const)
    for (let k = 0; k <= 7; k++) {
      const x = eave[a][0] + ((eave[b][0] - eave[a][0]) * k) / 7;
      const y = eave[a][1] + ((eave[b][1] - eave[a][1]) * k) / 7;
      line(c, [peak, [x, y + 6]], "rgba(48,70,24,0.55)", 1.6);
      path(c, [[x - 6, y - 1], [x, y + 11], [x + 6, y - 1]], "#739440");
    }
  // приставная лестница
  const lo = g(-6, leg + 34), hi = g(-6, leg, deck + 4);
  for (const s of [-11, 11]) beam(c, [lo[0] + s, lo[1]], [hi[0] + s, hi[1]], 4);
  for (let k = 1; k < 8; k++) {
    const x = lo[0] + ((hi[0] - lo[0]) * k) / 8, y = lo[1] + ((hi[1] - lo[1]) * k) / 8;
    beam(c, [x - 11, y], [x + 11, y], 2.6);
  }
  // ящик и мешки
  const box = g(52, 10);
  path(c, [[box[0] - 14, box[1] - 14], [box[0], box[1] - 21], [box[0] + 14, box[1] - 14], [box[0], box[1] - 7]], "#b27c46");
  path(c, [[box[0] - 14, box[1] - 14], [box[0], box[1] - 7], [box[0], box[1] + 7], [box[0] - 14, box[1]]], "#8a5a32");
  path(c, [[box[0], box[1] - 7], [box[0] + 14, box[1] - 14], [box[0] + 14, box[1]], [box[0], box[1] + 7]], "#6b4526");
  for (const [dx, dy] of [[-68, 2], [-52, 10]] as const) {
    ell(c, dx, dy - 6, 11, 9, "#b7a174");
    ell(c, dx - 2, dy - 9, 5, 3, "#d6c496");
  }
}

export function watchPost(x: number, y: number): Piece {
  // вышка стоит чуть в глубине от точки, чтобы вахтенный был перед ней
  const bx = x - 46, by = y - 46;
  return mk(bx, by, 320, ({ c, P, z, now }) => {
    const p = P(bx, by);
    stamp(c, "watch", POST_ART, p.X, p.Y, z, paintPost);
    const [lx, ly] = g(40, 40, 160);
    const X = p.X + lx * z, Y = p.Y + ly * z;
    const glow = c.createRadialGradient(X, Y, 1, X, Y, 34 * z);
    glow.addColorStop(0, `rgba(255,200,100,${0.6 + Math.sin(now / 130) * 0.1})`);
    glow.addColorStop(1, "rgba(255,200,100,0)");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(X, Y, 34 * z, 0, Math.PI * 2);
    c.fill();
    flame(c, X, Y + 6 * z, z, now, x, 0.8);
  });
}

// ---------------------------------------------------------------- плот

const RAFT_ART = { w: 300, h: 300, ax: 150, ay: 230 };

/** Плот: семь брёвен с торцами, поперечины, верёвочные вязки, мачта с растяжками, парус и припасы. */
function paintRaft(c: Ctx, ready: boolean) {
  ell(c, 0, 12, 110, 46, "rgba(0,0,0,0.25)");
  const rnd = rng(88);
  for (let i = 0; i < 7; i++) {
    const y = -48 + i * 16;
    const x0 = -74 - rnd() * 10, x1 = 74 + rnd() * 10;
    const a = g(x0, y, 8), b = g(x1, y, 8);
    beam(c, a, b, 13, i % 2 ? "#9a6e3e" : "#86592f", "#46290f", "#c08e55");
    for (const [ex, ey] of [b, a] as const) {
      ell(c, ex, ey, 6, 6.6, "#d9ac72");
      ell(c, ex, ey, 3.4, 3.8, "#b5854e");
      ell(c, ex, ey, 1.2, 1.4, "#7d5630");
    }
  }
  for (const x of [-50, 50]) {
    beam(c, g(x, -56, 18), g(x, 56, 18), 8);
    for (let i = 0; i < 7; i++) {
      const [kx, ky] = g(x, -48 + i * 16, 18);
      line(c, [[kx - 6, ky - 4], [kx + 6, ky + 4]], "#d8b77c", 2.4);
      line(c, [[kx - 6, ky + 4], [kx + 6, ky - 4]], "#c9a66b", 2.4);
    }
  }
  const base = g(0, 0, 18), tip: P2 = [base[0], base[1] - 150];
  for (const [x, y] of [[-70, -46], [70, -46], [70, 46]] as const) rope(c, tip, g(x, y, 16), 4, 1.6);
  beam(c, base, tip, 9);
  for (let k = 0; k < 4; k++) line(c, [[base[0] - 7, base[1] - 3 - k * 4], [base[0] + 7, base[1] + 1 - k * 4]], "#d8b77c", 2.2);
  if (ready) {
    beam(c, [tip[0] - 58, tip[1] + 6], [tip[0] + 58, tip[1] + 22], 5);
    path(c, [[tip[0] - 54, tip[1] + 9], [tip[0] + 54, tip[1] + 24], [tip[0] + 46, tip[1] + 62], [tip[0] + 36, tip[1] + 106], [tip[0] - 4, tip[1] + 92], [tip[0] - 44, tip[1] + 96], [tip[0] - 46, tip[1] + 54]], "#efe4c6");
    for (const dx of [-24, 6, 30]) line(c, [[tip[0] + dx, tip[1] + 16], [tip[0] + dx - 3, tip[1] + 94]], "rgba(150,126,82,0.45)", 1.4);
    path(c, [[tip[0] - 20, tip[1] + 48], [tip[0] + 2, tip[1] + 52], [tip[0], tip[1] + 70], [tip[0] - 22, tip[1] + 66]], "#c96a4a");
    rope(c, [tip[0] - 44, tip[1] + 96], g(-56, 52, 16), 4, 1.6);
    rope(c, [tip[0] + 36, tip[1] + 106], g(64, 30, 16), 4, 1.6);
  } else {
    // парус ещё свёрнут на рее у настила
    beam(c, g(-60, 30, 26), g(52, 30, 26), 12, "#d9cda8", "#8a7a52", "#f4ebd0");
    for (const x of [-34, 0, 30]) {
      const [kx, ky] = g(x, 30, 26);
      line(c, [[kx - 3, ky - 7], [kx + 3, ky + 7]], "#8a6a3a", 2.4);
    }
  }
  path(c, [[tip[0], tip[1]], [tip[0] + 28, tip[1] + 6], [tip[0], tip[1] + 13]], "#c0392b");
  // бочонок с водой, ящик и весло
  const [bx, by] = g(-54, -26, 14);
  ell(c, bx, by - 10, 11, 14, "#8a5a30");
  for (const dy of [-16, -4]) line(c, [[bx - 10, by + dy], [bx + 10, by + dy]], "#3b2a1a", 2.6);
  ell(c, bx, by - 22, 8, 3.6, "#a8773f");
  const [qx, qy] = g(56, -28, 14);
  path(c, [[qx - 12, qy - 12], [qx, qy - 18], [qx + 12, qy - 12], [qx, qy - 6]], "#b27c46");
  path(c, [[qx - 12, qy - 12], [qx, qy - 6], [qx, qy + 6], [qx - 12, qy]], "#8a5a32");
  path(c, [[qx, qy - 6], [qx + 12, qy - 12], [qx + 12, qy], [qx, qy + 6]], "#6b4526");
  beam(c, g(20, 64, 14), g(96, 34, 14), 4.5);
  const [ox, oy] = g(100, 32, 14);
  ell(c, ox, oy, 13, 6, "#a8773f");
}

export function raft(x: number, y: number, ready: boolean): Piece {
  const bx = x - 30, by = y - 30;
  return mk(bx, by, 300, ({ c, P, z, now }) => {
    const p = P(bx, by);
    stamp(c, `raft-${ready ? 1 : 0}`, RAFT_ART, p.X, p.Y + Math.sin(now / 800) * (ready ? 1.5 : 0) * z, z, (art) => paintRaft(art, ready));
  }, -40);
}
