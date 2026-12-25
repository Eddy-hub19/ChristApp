type Point = readonly [number, number];
type Style = "wrap" | "weaver" | "acrobat";
type Mark = readonly (readonly Point[])[];

export interface Costume {
  style: Style;
  cloth: string;
  shadow: string;
  hood: string;
  boots: string;
  trim: string;
  lining: string;
  mark: Mark;
  /** Аксессуары поверх костюма (головной убор и пр.) в том же локальном пространстве. */
  extra?: (c: CanvasRenderingContext2D) => void;
  /** Мягкое свечение вокруг (один радиальный градиент, без фильтров). */
  aura?: string;
}

const EMBER: Mark = [[[-0.2, 0.18], [-0.26, -0.06], [-0.03, -0.33], [0.02, -0.11], [0.18, -0.15], [0.24, 0.08], [0.09, 0.27]]];
const LEAF: Mark = [[[-0.27, 0.23], [0.24, -0.26], [0.18, 0.08], [-0.08, 0.23], [-0.22, 0.13], [-0.09, -0.11], [0.24, -0.26]]];
const SPARK: Mark = [[[-0.16, -0.27], [0.17, -0.21], [-0.05, -0.02], [0.16, 0.04], [-0.17, 0.27], [-0.04, 0.07], [-0.24, 0.02], [-0.16, -0.27]]];
const FROST: Mark = [[[0, -0.28], [0, 0.28]], [[-0.24, -0.14], [0.24, 0.14]], [[-0.24, 0.14], [0.24, -0.14]], [[-0.12, 0], [0, -0.14], [0.12, 0], [0, 0.14], [-0.12, 0]]];
const RIDGE: Mark = [[[-0.27, 0.19], [-0.12, -0.1], [-0.02, 0.02], [0.11, -0.26], [0.28, 0.19], [-0.27, 0.19]]];
const TIDE: Mark = [[[-0.28, -0.06], [-0.15, -0.18], [0.04, -0.09], [0.19, -0.13], [0.28, -0.24]], [[-0.28, 0.16], [-0.15, 0.04], [0.04, 0.13], [0.19, 0.09], [0.28, -0.02]]];
const DIAMOND: Mark = [[[0, -0.3], [0.2, -0.04], [0, 0.3], [-0.2, -0.04], [0, -0.3]], [[-0.2, -0.04], [0.2, -0.04]], [[0, -0.3], [0, 0.3]]];
const WINGS: Mark = [[[-0.25, -0.19], [0.14, -0.08], [0.26, 0], [0.14, 0.08], [-0.25, 0.19]], [[-0.22, 0], [0.26, 0]]];

// IDs 100–102 are already stored in kingdoms.
export const VIP_COSTUMES: ReadonlyMap<number, Costume> = new Map([
  [101, { style: "wrap", cloth: "#bb2928", shadow: "#541a29", hood: "#9c222d", boots: "#67202a", trim: "#ffb95e", lining: "#f04731", mark: EMBER }],
  [103, { style: "wrap", cloth: "#28774f", shadow: "#15392e", hood: "#2d8750", boots: "#25482d", trim: "#d7df8b", lining: "#67a85b", mark: LEAF }],
  [104, { style: "wrap", cloth: "#2752a9", shadow: "#182c59", hood: "#315bb7", boots: "#203a72", trim: "#fed370", lining: "#6597ed", mark: SPARK }],
  [105, { style: "wrap", cloth: "#e2edf0", shadow: "#8997aa", hood: "#eaf3f3", boots: "#75849e", trim: "#265a72", lining: "#becedb", mark: FROST }],
  [106, { style: "wrap", cloth: "#272831", shadow: "#13131e", hood: "#35303d", boots: "#30232a", trim: "#f4a467", lining: "#61505b", mark: RIDGE }],
  [107, { style: "wrap", cloth: "#187e86", shadow: "#194658", hood: "#208d92", boots: "#205c72", trim: "#c2f5e9", lining: "#54c3b4", mark: TIDE }],
  [100, { style: "weaver", cloth: "#263e87", shadow: "#14234d", hood: "#9c233c", boots: "#aa2542", trim: "#f1dfb6", lining: "#bc3149", mark: [] }],
  [108, { style: "weaver", cloth: "#252931", shadow: "#11141c", hood: "#323941", boots: "#262933", trim: "#fff4df", lining: "#454e56", mark: [] }],
  [109, { style: "wrap", cloth: "#9fd8f5", shadow: "#3f78ad", hood: "#c6ecff", boots: "#2f5f98", trim: "#ffffff", lining: "#5bb2ee", mark: DIAMOND }],
  [102, { style: "acrobat", cloth: "#65417d", shadow: "#31233f", hood: "#403051", boots: "#492e60", trim: "#ffcc73", lining: "#c083ae", mark: WINGS }],
]);

const TAU = Math.PI * 2;
const OUTLINE = "#201c29";

function oval(c: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, ang = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, ang, 0, TAU);
  c.fill();
}

function trace(c: CanvasRenderingContext2D, points: readonly Point[]) {
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
}

function fill(c: CanvasRenderingContext2D, color: string, points: readonly Point[]) {
  c.fillStyle = color;
  c.beginPath();
  trace(c, points);
  c.closePath();
  c.fill();
}

function stitch(c: CanvasRenderingContext2D, color: string, width: number, ...lines: Mark) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (const line of lines) trace(c, line);
  c.stroke();
}

function drawBoots(c: CanvasRenderingContext2D, suit: Costume, phase: number, wobble: number) {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = end * 0.48 + side * end * Math.sin(phase) * 0.1 * wobble;
      c.save();
      c.translate(x, side * 0.66);
      c.rotate(side * end * 0.24);
      oval(c, OUTLINE, 0.01, side * 0.062, 0.255, 0.203);
      oval(c, suit.boots, 0, 0, 0.24, 0.18);
      oval(c, suit.shadow, 0.1, side * 0.048, 0.14, 0.095);
      stitch(c, suit.trim, 0.052, [[-0.12, side * 0.106], [-0.05, side * 0.153], [0.035, side * 0.14]]);
      c.restore();
    }
  }
}

function drawWeave(c: CanvasRenderingContext2D, x: number, y: number, stretch: number, color: string) {
  const spokes = [0, 1, 2, 3, 4, 5, 6].map((i) => i * TAU / 7 + 0.12);
  const point = (angle: number, r: number): Point => [x + Math.cos(angle) * r * stretch, y + Math.sin(angle) * r];
  c.strokeStyle = color;
  c.lineWidth = 0.04;
  c.beginPath();
  for (const angle of spokes) {
    c.moveTo(x, y);
    c.lineTo(...point(angle, 0.72));
  }
  for (const r of [0.2, 0.36, 0.56]) {
    c.moveTo(...point(spokes[0], r));
    for (let i = 0; i < spokes.length; i++) {
      const a = spokes[i], b = i < spokes.length - 1 ? spokes[i + 1] : spokes[0] + TAU;
      const mid = point((a + b) / 2, r * 0.64);
      c.quadraticCurveTo(...mid, ...point(b, r));
    }
  }
  c.stroke();
}

function drawWeaverMark(c: CanvasRenderingContext2D, suit: Costume) {
  for (const side of [-1, 1]) {
    stitch(c, suit.trim, 0.047,
      [[-0.14, 0], [-0.05, side * 0.12], [0.08, side * 0.2]],
      [[-0.16, 0], [-0.02, side * 0.23], [0.12, side * 0.29]],
      [[-0.23, 0], [-0.21, side * 0.23], [-0.13, side * 0.33]],
      [[-0.29, 0], [-0.35, side * 0.19], [-0.33, side * 0.27]]);
  }
  fill(c, suit.trim, [[-0.31, 0], [-0.23, -0.105], [-0.1, -0.06], [-0.04, 0], [-0.1, 0.06], [-0.23, 0.105]]);
  oval(c, suit.trim, -0.035, 0, 0.065, 0.062);
}

function drawCoat(c: CanvasRenderingContext2D, suit: Costume) {
  oval(c, OUTLINE, -0.12, 0.045, 0.99, 0.758);
  oval(c, suit.cloth, -0.12, 0, 0.96, 0.748);
  c.save();
  c.beginPath();
  c.ellipse(-0.12, 0, 0.96, 0.748, 0, 0, TAU);
  c.clip();
  if (suit.style === "weaver") {
    fill(c, suit.lining, [[-1.1, -0.04], [-0.73, -0.42], [0.35, -0.36], [0.7, 0], [0.35, 0.36], [-0.73, 0.42]]);
    drawWeave(c, -0.54, -0.24, 1.35, suit.shadow);
    stitch(c, suit.trim, 0.035, [[-0.93, -0.37], [-0.55, -0.48], [0.32, -0.43]], [[-0.93, 0.37], [-0.55, 0.48], [0.32, 0.43]]);
  } else {
    fill(c, suit.shadow, [[-0.88, 0.79], [-0.64, 0.45], [0.48, -0.42], [0.75, -0.27], [0.9, 0.53], [0.42, 0.82]]);
    fill(c, suit.lining, [[-0.8, -0.56], [-0.48, -0.7], [0.49, 0.38], [0.43, 0.49], [-0.18, 0.02]]);
    stitch(c, suit.trim, 0.044, [[-0.6, -0.68], [-0.26, -0.33], [0.23, -0.09], [0.55, 0.36]], [[0.33, -0.66], [0.05, -0.44]], [[0.4, 0.61], [0.1, 0.66]]);
  }
  fill(c, suit.shadow, [[-0.79, -0.81], [-0.57, -0.81], [-0.51, 0.79], [-0.74, 0.82]]);
  stitch(c, suit.trim, 0.044, [[-0.78, -0.7], [-0.73, 0.65]], [[-0.6, -0.72], [-0.56, 0.67]]);
  fill(c, suit.trim, [[-0.79, -0.12], [-0.58, -0.14], [-0.53, 0], [-0.59, 0.14], [-0.78, 0.12], [-0.83, 0]]);
  oval(c, suit.shadow, -0.68, 0, 0.075, 0.057);
  if (suit.style === "weaver") {
    oval(c, suit.shadow, -0.18, 0, 0.245, 0.358);
    drawWeaverMark(c, suit);
  } else {
    oval(c, suit.shadow, -0.15, 0, 0.296, 0.355);
    c.translate(-0.15, 0);
    stitch(c, suit.trim, 0.06, ...suit.mark);
  }
  c.restore();
}

function drawHood(c: CanvasRenderingContext2D, suit: Costume) {
  for (const side of [-1, 1]) {
    oval(c, OUTLINE, 0.47, side * 0.46, 0.24, 0.128, side * -0.77);
    oval(c, suit.hood, 0.47, side * 0.46, 0.205, 0.102, side * -0.77);
    oval(c, suit.lining, 0.42, side * 0.51, 0.091, 0.047, side * -0.77);
  }
  oval(c, OUTLINE, 0.67, 0.015, 0.486, 0.448);
  oval(c, suit.hood, 0.67, 0, 0.46, 0.424);
  if (suit.style === "weaver") {
    c.save();
    c.beginPath();
    c.ellipse(0.67, 0, 0.46, 0.424, 0, 0, TAU);
    c.clip();
    drawWeave(c, 1.06, 0, 0.9, suit.shadow);
    c.restore();
  }
  fill(c, suit.shadow, [[0.66, -0.37], [0.94, -0.28], [1.02, 0], [0.94, 0.28], [0.66, 0.37], [0.72, 0]]);
  for (const side of [-1, 1]) {
    if (suit.style === "wrap") {
      oval(c, "#d2ae8d", 0.836, side * 0.145, 0.114, 0.117, -side * 0.27);
      oval(c, OUTLINE, 0.871, side * 0.14, 0.053, 0.062);
      oval(c, "#fff4df", 0.889, side * 0.12, 0.017, 0.02);
    } else {
      c.save();
      c.translate(0.83, side * 0.155);
      c.rotate(-side * 0.26);
      c.fillStyle = suit.trim;
      c.beginPath();
      c.roundRect(-0.106, -0.085, 0.212, 0.17, 0.043);
      c.fill();
      stitch(c, "#fff8e7", 0.028, [[-0.057, -0.031], [0.048, -0.031]]);
      c.restore();
    }
  }
  stitch(c, suit.trim, 0.044, [[0.52, -0.31], [0.6, -0.18], [0.61, 0.18], [0.52, 0.31]]);
  oval(c, suit.shadow, 0.985, 0, 0.13, 0.17);
  stitch(c, suit.lining, 0.028, [[1.024, -0.087], [1.057, 0], [1.024, 0.087]]);
}

/** Draw the complete suit in the same sheep-sized local space as the ordinary skins. */
export function drawVipSheep(c: CanvasRenderingContext2D, suit: Costume, r: number, ang: number, phase: number, wobble: number) {
  c.save();
  const breath = Math.sin(phase * 2) * 0.035 * wobble;
  c.rotate(Math.sin(phase) * 0.07 * wobble);
  c.scale(r * (1 + breath), r * (1 - breath));
  c.rotate(ang);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (suit.aura) {
    const g = c.createRadialGradient(0, 0, 0.5, 0, 0, 1.6);
    g.addColorStop(0, `rgba(${suit.aura},0.55)`);
    g.addColorStop(1, `rgba(${suit.aura},0)`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1.6, 0, TAU);
    c.fill();
  }
  oval(c, OUTLINE, -1.005, 0, 0.194, 0.128, -0.23);
  oval(c, suit.cloth, -1.015, -0.01, 0.164, 0.093, -0.23);
  drawBoots(c, suit, phase, wobble);
  drawCoat(c, suit);
  drawHood(c, suit);
  suit.extra?.(c);
  c.restore();
}

/* ---------- коллекция «Легенды океана» (ID 110-115, зеркало сервера) ---------- */

const ANCHOR: Mark = [[[0.2, 0], [-0.22, 0]], [[-0.06, -0.24], [-0.19, -0.14], [-0.22, 0], [-0.19, 0.14], [-0.06, 0.24]], [[0.1, -0.12], [0.1, 0.12]]];
const SKULL: Mark = [[[-0.2, -0.22], [0.2, 0.22]], [[-0.2, 0.22], [0.2, -0.22]], [[-0.06, -0.08], [0.1, -0.06], [0.1, 0.06], [-0.06, 0.08], [-0.06, -0.08]]];
const STAR: Mark = [[[0, -0.27], [0.07, -0.07], [0.27, 0], [0.07, 0.07], [0, 0.27], [-0.07, 0.07], [-0.27, 0], [-0.07, -0.07], [0, -0.27]]];
const COMPASS: Mark = [[[0.28, 0], [0, 0.09], [-0.28, 0], [0, -0.09], [0.28, 0]], [[0, -0.26], [0, 0.26]]];

/** Головной убор сдвинут к затылку, чтобы не закрывать морду. */
function onHead(c: CanvasRenderingContext2D, draw: () => void) {
  c.save();
  c.translate(-0.02, 0);
  c.scale(0.82, 0.86);
  draw();
  c.restore();
}

/** Треуголка/двууголка на затылке: морда остаётся открытой. */
function tricorn(c: CanvasRenderingContext2D, color: string, trim: string) {
  const pts: Point[] = [[0.86, 0], [0.5, -0.52], [0.2, -0.3], [0.2, 0.3], [0.5, 0.52]];
  fill(c, OUTLINE, pts.map(([x, y]) => [0.53 + (x - 0.53) * 1.09, y * 1.09] as Point));
  fill(c, color, pts);
  stitch(c, trim, 0.05, [...pts, pts[0]]);
  oval(c, color, 0.45, 0, 0.2, 0.21);
  stitch(c, trim, 0.04, [[0.34, -0.17], [0.55, 0], [0.34, 0.17]]);
}

function epaulettes(c: CanvasRenderingContext2D, color: string) {
  for (const side of [-1, 1]) {
    oval(c, OUTLINE, 0.04, side * 0.66, 0.23, 0.15);
    oval(c, color, 0.04, side * 0.66, 0.19, 0.115);
    for (const x of [-0.08, 0.02, 0.12]) stitch(c, color, 0.035, [[x, side * 0.72], [x - 0.02, side * 0.88]]);
  }
}

function captainExtra(c: CanvasRenderingContext2D) {
  epaulettes(c, "#f4c95d");
  onHead(c, () => captainHat(c));
}

function captainHat(c: CanvasRenderingContext2D) {
  oval(c, OUTLINE, 0.5, 0, 0.36, 0.39);
  oval(c, "#f4f1e8", 0.5, 0, 0.32, 0.35);
  oval(c, "#16294f", 0.62, 0, 0.14, 0.3);
  stitch(c, "#f4c95d", 0.045, [[0.7, -0.24], [0.76, 0], [0.7, 0.24]]);
  oval(c, "#f4c95d", 0.56, 0, 0.075, 0.075);
}

function corsairExtra(c: CanvasRenderingContext2D) {
  onHead(c, () => bandana(c));
  // повязка на глаз и серьга
  stitch(c, "#15121a", 0.045, [[0.7, -0.36], [0.89, -0.14]]);
  oval(c, "#15121a", 0.89, -0.14, 0.095, 0.09);
  c.strokeStyle = "#f4c95d";
  c.lineWidth = 0.045;
  c.beginPath();
  c.arc(0.44, 0.54, 0.1, 0, TAU);
  c.stroke();
}

function bandana(c: CanvasRenderingContext2D) {
  oval(c, OUTLINE, 0.5, 0, 0.37, 0.41);
  oval(c, "#c43a33", 0.5, 0, 0.33, 0.37);
  fill(c, "#c43a33", [[0.24, 0.12], [-0.18, 0.42], [0.04, 0.16], [-0.14, 0.14], [0.26, -0.02]]);
  for (const [x, y] of [[0.44, -0.16], [0.6, 0.12], [0.38, 0.14]] as const) oval(c, "#fff4df", x, y, 0.035, 0.035);
}

function admiralExtra(c: CanvasRenderingContext2D) {
  fill(c, "#2752a9", [[-0.46, -0.72], [-0.28, -0.74], [0.24, 0.72], [0.06, 0.76]]);
  for (const [x, y] of [[0.02, 0.24], [0.1, 0.4], [-0.06, 0.4]] as const) oval(c, "#f4c95d", x, y, 0.06, 0.06);
  epaulettes(c, "#f4c95d");
  onHead(c, () => bicorne(c));
}

function bicorne(c: CanvasRenderingContext2D) {
  oval(c, OUTLINE, 0.48, 0, 0.27, 0.62);
  oval(c, "#1b2a4a", 0.48, 0, 0.23, 0.58);
  stitch(c, "#f4c95d", 0.055, [[0.6, -0.46], [0.7, 0], [0.6, 0.46]]);
  // плюмаж
  for (const [x, y, rr] of [[0.3, 0, 0.14], [0.16, -0.08, 0.11], [0.14, 0.1, 0.1], [0.02, 0, 0.09]] as const) oval(c, "#ffffff", x, y, rr, rr * 0.8);
  oval(c, "#c43a33", 0.52, 0, 0.08, 0.08);
}

function ghostExtra(c: CanvasRenderingContext2D) {
  // рваные края плаща
  for (const side of [-1, 1]) fill(c, "rgba(160,240,225,0.65)", [[-0.66, side * 0.6], [-1.26, side * 0.66], [-0.9, side * 0.42], [-1.18, side * 0.26], [-0.72, side * 0.26]]);
  onHead(c, () => tricorn(c, "#1f4a55", "#9ff5e0"));
  for (const side of [-1, 1]) {
    oval(c, "rgba(150,255,230,0.45)", 0.885, side * 0.14, 0.11, 0.11);
    oval(c, "#d9fff5", 0.885, side * 0.14, 0.05, 0.05);
  }
}

function navigatorExtra(c: CanvasRenderingContext2D) {
  // свиток карты поперёк спины и подзорная труба на боку
  oval(c, OUTLINE, -0.5, 0, 0.17, 0.66);
  oval(c, "#ecdcae", -0.5, 0, 0.13, 0.62);
  stitch(c, "#8a5a32", 0.06, [[-0.6, -0.2], [-0.4, -0.2]], [[-0.6, 0.22], [-0.4, 0.22]]);
  stitch(c, OUTLINE, 0.17, [[-0.3, 0.74], [0.24, 0.8]]);
  stitch(c, "#c99a4a", 0.11, [[-0.3, 0.74], [0.24, 0.8]]);
  oval(c, "#9fe0ff", 0.26, 0.8, 0.05, 0.06);
  onHead(c, () => wideHat(c));
}

function wideHat(c: CanvasRenderingContext2D) {
  c.translate(-0.08, 0);
  oval(c, OUTLINE, 0.48, 0, 0.46, 0.53);
  oval(c, "#a97b45", 0.48, 0, 0.42, 0.49);
  oval(c, "#7a5530", 0.48, 0, 0.24, 0.29);
  stitch(c, "#2f7d6d", 0.08, [[0.34, -0.24], [0.26, 0], [0.34, 0.24]]);
  oval(c, "#f4c95d", 0.68, 0, 0.07, 0.07);
}

function kingExtra(c: CanvasRenderingContext2D) {
  // меховая кайма мантии
  for (let i = -3; i <= 3; i++) {
    oval(c, "#f4ecdc", -0.86 + Math.abs(i) * 0.06, i * 0.2, 0.12, 0.13);
    oval(c, "#2a2230", -0.86 + Math.abs(i) * 0.06, i * 0.2, 0.028, 0.04);
  }
  epaulettes(c, "#f4c95d");
  onHead(c, () => kingHat(c));
}

function kingHat(c: CanvasRenderingContext2D) {
  tricorn(c, "#241a2e", "#f4c95d");
  const crown: Point[] = [[0.3, -0.23], [0.62, -0.26], [0.5, -0.1], [0.7, 0], [0.5, 0.1], [0.62, 0.26], [0.3, 0.23]];
  fill(c, "#ffd463", crown);
  stitch(c, OUTLINE, 0.035, [...crown, crown[0]]);
  oval(c, "#e0405a", 0.4, 0, 0.065, 0.065);
  for (const y of [-0.14, 0.14]) oval(c, "#4fd6e0", 0.4, y, 0.04, 0.04);
}

export const OCEAN_COSTUMES: ReadonlyMap<number, Costume> = new Map<number, Costume>([
  [110, { style: "wrap", cloth: "#22407a", shadow: "#122447", hood: "#2b4d8e", boots: "#1a2c52", trim: "#f4c95d", lining: "#e8e2d0", mark: ANCHOR, extra: captainExtra }],
  [111, { style: "wrap", cloth: "#6e2430", shadow: "#2c141c", hood: "#3a2a2e", boots: "#2e1d1c", trim: "#f0b55a", lining: "#a9363c", mark: SKULL, extra: corsairExtra }],
  [112, { style: "wrap", cloth: "#edf0f5", shadow: "#8b9ab8", hood: "#dfe5ef", boots: "#1f2f56", trim: "#e9b94a", lining: "#31508f", mark: STAR, extra: admiralExtra }],
  [113, { style: "wrap", cloth: "#5fb3a8", shadow: "#1f5560", hood: "#7fcdbf", boots: "#2c6a70", trim: "#c9fff0", lining: "#9be8d6", mark: SKULL, extra: ghostExtra, aura: "120,255,220" }],
  [114, { style: "wrap", cloth: "#2f7d6d", shadow: "#173f3c", hood: "#3a9180", boots: "#6b4a2a", trim: "#f2dfae", lining: "#c99a5a", mark: COMPASS, extra: navigatorExtra }],
  [115, { style: "wrap", cloth: "#4b2463", shadow: "#211031", hood: "#38204c", boots: "#241530", trim: "#ffd463", lining: "#a62f4a", mark: SKULL, extra: kingExtra }],
]);
export const OCEAN_SKIN_IDS: readonly number[] = [...OCEAN_COSTUMES.keys()];
