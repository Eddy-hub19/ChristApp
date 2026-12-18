import { poly, seeded, shade, type Ctx, type Geo, type Pt } from "./kingdomBuild";

/**
 * Общие приёмы для хозяйственных зданий (лесопилка, ферма, пекарня, рынок и др.): рисование в плоскости стены,
 * изометрические ящики, цилиндры, брёвна, тюки, навесы. Всё рисуется один раз в offscreen-canvas.
 */

/** Выполнить fn в координатах грани: x - пиксели вдоль стены от её начала, y - высота над землёй (вверх). */
export function onFace(g: Ctx, geo: Geo, side: "L" | "R", fn: () => void) {
  g.save();
  if (side === "R") g.transform(1, -geo.b / geo.a, 0, -1, geo.cx, geo.by + geo.b);
  else g.transform(1, geo.b / geo.a, 0, -1, geo.cx - geo.a, geo.by);
  fn();
  g.restore();
}

/** Точка грани в экранных px: s - px вдоль стены, z - высота. */
export const facePt = (geo: Geo, side: "L" | "R", s: number, z: number): Pt =>
  side === "R" ? [geo.cx + s, geo.by + geo.b - (s * geo.b) / geo.a - z] : [geo.cx - geo.a + s, geo.by + (s * geo.b) / geo.a - z];

export interface BoxCols {
  l: string;
  r: string;
  top: string;
}

/**
 * Изометрический ящик на земле. (x,y) - передний нижний угол; w - ширина вдоль правой грани (вправо-вверх), d - глубина влево-вверх.
 * Лёгкая текстура досок на гранях.
 */
export function isoBox(g: Ctx, x: number, y: number, w: number, d: number, h: number, c: BoxCols, lines = 0, edge = "rgba(40,22,8,0.45)") {
  const P: Pt = [x, y];
  const Pr: Pt = [x + w, y - w / 2];
  const Pl: Pt = [x - d, y - d / 2];
  const Pb: Pt = [x + w - d, y - w / 2 - d / 2];
  const up = (p: Pt, z: number): Pt => [p[0], p[1] - z];
  g.fillStyle = c.l;
  poly(g, [P, Pl, up(Pl, h), up(P, h)]);
  g.fill();
  g.fillStyle = c.r;
  poly(g, [P, Pr, up(Pr, h), up(P, h)]);
  g.fill();
  g.fillStyle = c.top;
  poly(g, [up(P, h), up(Pr, h), up(Pb, h), up(Pl, h)]);
  g.fill();
  if (lines > 0) {
    g.lineWidth = 0.8;
    g.strokeStyle = "rgba(40,22,8,0.28)";
    for (let i = 1; i <= lines; i++) {
      const z = (h * i) / (lines + 1);
      g.beginPath();
      g.moveTo(...up(P, z));
      g.lineTo(...up(Pl, z));
      g.moveTo(...up(P, z));
      g.lineTo(...up(Pr, z));
      g.stroke();
    }
  }
  g.strokeStyle = edge;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(...up(Pl, h));
  g.lineTo(...up(P, h));
  g.lineTo(...up(Pr, h));
  g.moveTo(...P);
  g.lineTo(...up(P, h));
  g.stroke();
  g.strokeStyle = "rgba(255,245,215,0.3)";
  g.beginPath();
  g.moveTo(...up(Pl, h - 0.8));
  g.lineTo(...up(P, h - 0.8));
  g.lineTo(...up(Pr, h - 0.8));
  g.stroke();
}

export const woodBox = (wood: string): BoxCols => ({ l: shade(wood, 6), r: shade(wood, -26), top: shade(wood, 30) });

/** Мягкое пятно на земле (тень, опилки, утоптанная земля). */
export function patch(g: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

/** Цилиндр (силос, бочка-башня): боковая стенка с градиентом, верхний эллипс. */
export function cylinder(g: Ctx, x: number, y: number, r: number, h: number, light: string, dark: string, top: string) {
  const grd = g.createLinearGradient(x - r, 0, x + r, 0);
  grd.addColorStop(0, light);
  grd.addColorStop(0.55, shade(light, -14));
  grd.addColorStop(1, dark);
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(x, y, r, r / 2, 0, 0, Math.PI);
  g.lineTo(x - r, y - h);
  g.lineTo(x + r, y - h);
  g.closePath();
  g.fill();
  g.fillStyle = top;
  g.beginPath();
  g.ellipse(x, y - h, r, r / 2, 0, 0, Math.PI * 2);
  g.fill();
}

/** Лежащее бревно вдоль правой грани (вправо-вверх): тело и светлый срез на правом конце. */
export function logAlong(g: Ctx, x: number, y: number, len: number, r: number, bark = "#8a5c34", cut = "#e0be86") {
  const x2 = x + len;
  const y2 = y - len / 2;
  g.lineCap = "round";
  g.strokeStyle = shade(bark, -30);
  g.lineWidth = r * 2;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x2, y2);
  g.stroke();
  g.strokeStyle = bark;
  g.lineWidth = r * 1.7;
  g.beginPath();
  g.moveTo(x, y - r * 0.12);
  g.lineTo(x2, y2 - r * 0.12);
  g.stroke();
  g.strokeStyle = shade(bark, 36);
  g.lineWidth = r * 0.5;
  g.beginPath();
  g.moveTo(x + 1, y - r * 0.7);
  g.lineTo(x2 - 1, y2 - r * 0.7);
  g.stroke();
  g.lineCap = "butt";
  g.fillStyle = cut;
  g.beginPath();
  g.ellipse(x2, y2, r * 0.55, r * 0.98, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = shade(cut, -60);
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(x2, y2, r * 0.55, r * 0.98, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(x2, y2, r * 0.25, r * 0.5, 0, 0, Math.PI * 2);
  g.stroke();
}

/** Штабель брёвен пирамидой: rows слоёв, нижний слой из n брёвен; (x,y) - передний левый низ. */
export function logPile(g: Ctx, x: number, y: number, n: number, len: number, r = 4.4, bark = "#8a5c34") {
  const rnd = seeded(77);
  for (let k = 0; k < n; k++) {
    const cnt = n - k;
    for (let j = cnt - 1; j >= 0; j--) {
      const off = (j + k * 0.5) * r * 1.9;
      logAlong(g, x - off * 0.9, y - off * 0.45 - k * r * 1.55, len, r, shade(bark, Math.round((rnd() - 0.5) * 22)));
    }
  }
}

/** Доски штабелем: ящик с чередованием светлых досок. */
export function plankStack(g: Ctx, x: number, y: number, w: number, d: number, h: number, wood = "#d9b680") {
  isoBox(g, x, y, w, d, h, woodBox(wood), Math.max(2, Math.round(h / 3.2)));
}

/** Тюк сена с перевязью. */
export function bale(g: Ctx, x: number, y: number, w = 15, d = 9, h = 9) {
  isoBox(g, x, y, w, d, h, { l: "#f0cf6a", r: "#cfa23e", top: "#f8de86" }, 0, "rgba(120,80,20,0.5)");
  g.strokeStyle = "rgba(120,80,20,0.55)";
  g.lineWidth = 0.9;
  for (const t of [0.3, 0.7]) {
    g.beginPath();
    g.moveTo(x + w * t, y - (w * t) / 2);
    g.lineTo(x + w * t, y - (w * t) / 2 - h);
    g.lineTo(x + w * t - d, y - (w * t) / 2 - h - d / 2);
    g.stroke();
  }
  g.strokeStyle = "rgba(255,240,170,0.5)";
  g.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    const t = 0.15 + i * 0.22;
    g.beginPath();
    g.moveTo(x - d * t * 0.5 - 1, y - h - d * t * 0.25 + 0.5);
    g.lineTo(x - d * t * 0.5 + 2, y - h - d * t * 0.25 - 1.5);
    g.stroke();
  }
}

/** Стог сена конусом. */
export function haystack(g: Ctx, x: number, y: number, r: number, h: number) {
  patch(g, x + 2, y + 1, r * 1.15, r * 0.5, "rgba(25,35,20,0.26)");
  const grd = g.createLinearGradient(x - r, 0, x + r, 0);
  grd.addColorStop(0, "#f5d877");
  grd.addColorStop(1, "#c99a3c");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - r, y - 1);
  g.quadraticCurveTo(x - r * 0.9, y - h * 0.55, x, y - h);
  g.quadraticCurveTo(x + r * 0.9, y - h * 0.55, x + r, y - 1);
  g.quadraticCurveTo(x, y + r * 0.45, x - r, y - 1);
  g.fill();
  g.strokeStyle = "rgba(130,90,25,0.45)";
  g.lineWidth = 0.9;
  const rnd = seeded(5);
  for (let i = 0; i < 6; i++) {
    const t = 0.2 + rnd() * 0.7;
    const lx = x - r * 0.7 * (1 - t * 0.8) + rnd() * r * 1.0 * (1 - t * 0.8);
    g.beginPath();
    g.moveTo(lx, y - h * t * 0.9);
    g.lineTo(lx + 2.2, y - h * t * 0.9 + 3);
    g.stroke();
  }
}

/** Колышки забора вдоль линии (sx,sy)->(ex,ey): столбики, две перекладины. */
export function fence(g: Ctx, sx: number, sy: number, ex: number, ey: number, n: number, h = 11, wood = "#b98a54", pickets = false) {
  const rail = (z: number) => {
    g.strokeStyle = shade(wood, -22);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(sx, sy - z);
    g.lineTo(ex, ey - z);
    g.stroke();
    g.strokeStyle = shade(wood, 22);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(sx, sy - z - 0.9);
    g.lineTo(ex, ey - z - 0.9);
    g.stroke();
  };
  if (!pickets) {
    rail(h * 0.42);
    rail(h * 0.8);
  } else rail(h * 0.35);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = sx + (ex - sx) * t;
    const y = sy + (ey - sy) * t;
    g.fillStyle = shade(wood, -8);
    g.fillRect(x - 1.5, y - h, 3, h);
    g.fillStyle = shade(wood, 30);
    g.fillRect(x - 1.5, y - h, 1, h);
    if (pickets) {
      g.fillStyle = shade(wood, 36);
      poly(g, [[x - 1.5, y - h], [x, y - h - 2.4], [x + 1.5, y - h]]);
      g.fill();
    }
  }
}

/** Ящик-грядка/клумба с цветами: ромб на земле с землёй и цветами. */
export function flowerBed(g: Ctx, x: number, y: number, w: number, cols: string[], seed = 3) {
  const rnd = seeded(seed);
  patch(g, x, y, w, w * 0.5, "rgba(92,60,34,0.95)");
  patch(g, x, y - 0.6, w * 0.86, w * 0.4, "#6d4528");
  for (let i = 0; i < Math.round(w * 0.9); i++) {
    const ang = rnd() * Math.PI * 2;
    const rr = Math.sqrt(rnd()) * 0.8;
    const fx = x + Math.cos(ang) * w * rr;
    const fy = y + Math.sin(ang) * w * 0.4 * rr;
    g.fillStyle = "#4e9a3e";
    g.beginPath();
    g.arc(fx, fy - 1, 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.arc(fx, fy - 2.4, 1.5, 0, Math.PI * 2);
    g.fill();
  }
}

/** Полосатый навес-скос: четырёхугольник p0..p3 (p0-p1 - передний край), полосы вдоль направления от переднего края к заднему. */
export function stripedCanopy(g: Ctx, p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: number, c1: string, c2: string, scallop = true) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const a0 = lerp(p0, p1, t0);
    const a1 = lerp(p0, p1, t1);
    const b0 = lerp(p3, p2, t0);
    const b1 = lerp(p3, p2, t1);
    g.fillStyle = i % 2 ? c2 : c1;
    poly(g, [a0, a1, b1, b0]);
    g.fill();
    if (scallop) {
      g.beginPath();
      g.moveTo(...a0);
      g.quadraticCurveTo((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + 3.6, ...a1);
      g.closePath();
      g.fill();
    }
  }
  // тень вниз по скату и блик у заднего края
  const grd = g.createLinearGradient(...p0, ...p3);
  grd.addColorStop(0, "rgba(40,20,10,0.22)");
  grd.addColorStop(0.5, "rgba(40,20,10,0)");
  grd.addColorStop(1, "rgba(255,255,255,0.14)");
  g.fillStyle = grd;
  poly(g, [p0, p1, p2, p3]);
  g.fill();
}

/** Кирпичный купол печи с арочным зевом; unlit-угли запечены, живой огонь рисует renderer. */
export function stoneOven(g: Ctx, x: number, y: number, r: number) {
  patch(g, x + 2, y + 2, r * 1.2, r * 0.5, "rgba(25,35,20,0.3)");
  const grd = g.createRadialGradient(x - r * 0.4, y - r * 0.9, 2, x, y - r * 0.4, r * 1.3);
  grd.addColorStop(0, "#d98a62");
  grd.addColorStop(1, "#8c4a32");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - r, y);
  g.quadraticCurveTo(x - r, y - r * 1.5, x, y - r * 1.5);
  g.quadraticCurveTo(x + r, y - r * 1.5, x + r, y);
  g.quadraticCurveTo(x, y + r * 0.45, x - r, y);
  g.fill();
  g.strokeStyle = "rgba(60,25,15,0.4)";
  g.lineWidth = 0.9;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.ellipse(x, y - 1, r * (1 - i * 0.02), r * 0.45 + i * 3.2, 0, Math.PI * 1.02, Math.PI * 1.98);
    g.stroke();
  }
  // арка
  g.fillStyle = "#3a1f14";
  g.beginPath();
  g.moveTo(x - r * 0.42, y + 1);
  g.lineTo(x - r * 0.42, y - r * 0.45);
  g.quadraticCurveTo(x, y - r * 1.05, x + r * 0.42, y - r * 0.45);
  g.lineTo(x + r * 0.42, y + 1);
  g.closePath();
  g.fill();
  g.fillStyle = "#e0702a";
  g.beginPath();
  g.ellipse(x, y - r * 0.18, r * 0.3, r * 0.16, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffc15a";
  g.beginPath();
  g.ellipse(x, y - r * 0.2, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
  g.fill();
}

/** Тонкий шест с наконечником: флаг рисует renderer. */
export function flagPole(g: Ctx, x: number, y: number, h: number) {
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - h);
  g.stroke();
  g.strokeStyle = "rgba(255,235,200,0.35)";
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(x - 0.5, y - 1);
  g.lineTo(x - 0.5, y - h + 1);
  g.stroke();
  g.fillStyle = "#e8c15a";
  g.beginPath();
  g.arc(x, y - h - 0.6, 1.6, 0, Math.PI * 2);
  g.fill();
}

/** Колесо (мельничное/телеги) в текущей системе координат: обод, спицы. */
export function wheel(g: Ctx, x: number, y: number, r: number, spokes: number, rim: string, hub: string, paddles = 0, rot = 0.2) {
  g.lineCap = "round";
  g.strokeStyle = shade(rim, -26);
  g.lineWidth = Math.max(1.6, r * 0.2);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = rim;
  g.lineWidth = Math.max(1, r * 0.13);
  g.stroke();
  g.strokeStyle = shade(rim, -10);
  g.lineWidth = Math.max(0.9, r * 0.09);
  for (let i = 0; i < spokes; i++) {
    const a = rot + (i / spokes) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.stroke();
  }
  g.lineCap = "butt";
  for (let i = 0; i < paddles; i++) {
    const a = rot + ((i + 0.5) / paddles) * Math.PI * 2;
    g.save();
    g.translate(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.rotate(a);
    g.fillStyle = shade(rim, -34);
    g.fillRect(-1.5, -r * 0.2, 4.2, r * 0.4);
    g.restore();
  }
  g.fillStyle = hub;
  g.beginPath();
  g.arc(x, y, Math.max(1.6, r * 0.2), 0, Math.PI * 2);
  g.fill();
}
