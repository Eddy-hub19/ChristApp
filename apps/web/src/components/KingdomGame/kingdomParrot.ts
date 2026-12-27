/** Морской попугай (питомец из магазина): рисование на Canvas и поведение рядом с овечкой. */
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = "#2a1a1c";
const RED = "#e03a2f", RED_D = "#a8231f", RED_L = "#ff6a48";
const BLUE = "#2467d6", BLUE_D = "#173f93", BLUE_L = "#54a4ff";
const YEL = "#ffc62e", YEL_D = "#d9901a";

function oval(c: C, fill: string, x: number, y: number, rx: number, ry: number, a = 0, line = true) {
  c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU);
  c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); }
}
function shape(c: C, fill: string, d: string, line = true) {
  const p = new Path2D(d); c.fillStyle = fill; c.fill(p);
  if (line) { c.strokeStyle = INK; c.lineWidth = 1.3; c.lineJoin = "round"; c.stroke(p); }
}
function grad(c: C, a: string, b: string, y0: number, y1: number): string {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g as unknown as string;
}

/** Длинные перья хвоста. */
function tail(c: C) {
  shape(c, BLUE_D, "M -8 8 Q -22 30 -30 58 Q -17 40 0 16 Z");
  shape(c, BLUE, "M -10 6 Q -28 26 -41 48 Q -22 36 -2 14 Z");
  shape(c, grad(c, RED, RED_D, 8, 50), "M -8 6 Q -20 30 -22 50 Q -9 34 1 14 Z");
}

/** Сложенное крыло: красное плечо, жёлтая полоса, синие маховые. */
function foldedWing(c: C) {
  shape(c, grad(c, BLUE_L, BLUE_D, 0, 30), "M -9 -2 Q -24 14 -26 34 Q -16 30 -12 24 Q -11 30 -7 31 Q -4 22 2 17 Q 10 4 4 -4 Z");
  shape(c, grad(c, YEL, YEL_D, -2, 18), "M -10 -4 Q -18 6 -18 17 Q -12 12 -9 16 Q -6 11 -2 14 Q 8 6 5 -5 Z");
  shape(c, RED, "M -9 -6 Q -13 0 -13 6 Q -8 3 -5 7 Q -2 2 1 5 Q 9 -1 6 -8 Q -2 -12 -9 -6 Z");
}

/** Раскрытое крыло; up: -1 (вниз) .. 1 (вверх). far - дальнее, темнее. */
function openWing(c: C, up: number, far: boolean) {
  c.save();
  c.translate(far ? 4 : -3, -4);
  c.rotate(far ? 0.25 : 0);
  c.scale(far ? 0.86 : 1, up * (far ? 0.9 : 1) || 0.08);
  shape(c, far ? BLUE_D : BLUE, "M 6 0 Q 2 -26 -18 -46 Q -20 -37 -26 -38 Q -23 -29 -30 -27 Q -24 -21 -29 -15 Q -20 -13 -21 -6 Q -12 2 -4 4 Z");
  shape(c, far ? YEL_D : YEL, "M 6 0 Q 3 -18 -9 -29 Q -11 -22 -17 -22 Q -14 -15 -19 -12 Q -11 -8 -12 -3 Q -6 3 -1 3 Z");
  shape(c, far ? RED_D : RED, "M 7 0 Q 6 -10 -1 -16 Q -3 -10 -8 -10 Q -6 -5 -9 -2 Q -3 3 2 3 Z");
  c.restore();
}

/** Голова с белой щекой, клювом и глазом. tilt - наклон. */
function head(c: C, tilt: number, talk: number) {
  c.save();
  c.translate(8, -17); c.rotate(tilt);
  // хохолок
  shape(c, YEL, "M -4 -12 Q -12 -24 -22 -22 Q -14 -18 -13 -12 Q -20 -13 -24 -8 Q -14 -8 -8 -5 Z");
  oval(c, grad(c, RED_L, RED, -14, 14), 0, 0, 14.5, 13.5);
  oval(c, "#fff6e6", 6, 0, 8.2, 7.6, -0.2, false);
  c.strokeStyle = "rgba(160,60,50,0.45)"; c.lineWidth = 0.8;
  for (const y of [1.5, 4]) { c.beginPath(); c.moveTo(1, y); c.quadraticCurveTo(5, y + 1.6, 10, y); c.stroke(); }
  // подклювье
  c.save(); c.translate(11, 4); c.rotate(talk * 0.42);
  shape(c, "#3a3038", "M -1 -1 Q 4 8 10 4 Q 9 0 6 -1 Z");
  c.restore();
  // верхний крючок
  shape(c, grad(c, "#fff0cf", "#e0b36a", -8, 9), "M 9 -7 Q 22 -9 22 4 Q 22 10 18 11 Q 19 4 13 3 Q 9 1 9 -7 Z");
  shape(c, "#3a3038", "M 20 6 Q 22 8 18 11 Q 18 8 17 5 Z", false);
  oval(c, "#ffffff", 4.5, -3.5, 4.3, 4.3, 0, false);
  oval(c, INK, 5.3, -3.3, 2.9, 2.9, 0, false);
  oval(c, "#fff", 6.3, -4.4, 1, 1, 0, false);
  // маленькая капитанская треуголка на затылке и золотая серьга
  shape(c, "#232c52", "M -16 -9 Q -6 -26 4 -19 Q 14 -18 13 -10 Q 0 -15 -16 -9 Z");
  c.strokeStyle = YEL; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, -10); c.quadraticCurveTo(0, -15.5, 12, -11); c.stroke();
  oval(c, YEL, -1, -18, 2.2, 2.2);
  c.strokeStyle = YEL; c.lineWidth = 1.6; c.beginPath(); c.arc(-4, 9, 3.2, 0, TAU); c.stroke();
  c.restore();
}

export interface ParrotPose {
  fly?: boolean;
  /** Взмах крыла: -1 (вниз) .. 1 (вверх). */
  up?: number;
  /** Наклон головы. */
  tilt?: number;
  /** Открытый клюв 0..1. */
  talk?: number;
  left?: boolean;
}

/** Морской попугай лицом вправо (left - влево); (x,y) - точка опоры лап. */
export function drawParrot(c: C, x: number, y: number, s: number, o: ParrotPose = {}) {
  c.save();
  c.translate(x, y);
  c.scale(o.left ? -s : s, s);
  c.translate(0, -24);
  if (o.fly) {
    c.rotate(0.35);
    openWing(c, o.up ?? 1, true);
  }
  tail(c);
  if (!o.fly)
    for (const dx of [-3, 7]) {
      c.strokeStyle = "#5d5560";
      c.lineWidth = 3;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(dx, 16);
      c.lineTo(dx, 23);
      c.stroke();
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(dx - 4, 24.5);
      c.lineTo(dx, 22);
      c.lineTo(dx + 5, 24.5);
      c.stroke();
    }
  oval(c, grad(c, RED_L, RED_D, -14, 22), 0, 3, 13, 18, 0.45);
  oval(c, "rgba(255,190,90,0.55)", 5, 8, 6, 10, 0.45, false);
  shape(c, "#2f7d6d", "M -1 -7 Q 10 -2 19 -8 L 12 5 Z");
  if (o.fly) openWing(c, o.up ?? 1, false);
  else foldedWing(c);
  head(c, o.tilt ?? 0, o.talk ?? 0);
  c.restore();
}

/** Где овечка нарисована в этом кадре (экранные px). */
export interface PetAnchor {
  X: number;
  Y: number;
  r: number;
  moving: boolean;
  /** Куда овечка идёт на экране: -1 влево ... +1 вправо (по горизонтали); 0 - стоит или идёт строго вертикально. */
  dir?: number;
  /** Мачта большого корабля, если овечка стоит на палубе. */
  mast?: { X: number; Y: number };
}

/** Поведение: летает рядом, садится на спину; на палубе в покое - на мачту. Смещения - в радиусах овечки. */
export class ParrotPet {
  private dx = -1.4;
  private dy = -1.6;
  private idle = 0;
  private left = false;
  private last = 0;
  /** До какого времени клюв «говорит». */
  talkUntil = 0;
  /** Экранная точка для нажатия. */
  X = -999;
  Y = -999;
  /** Размер для нажатия: радиус попугая на экране. */
  R = 0;

  draw(c: C, a: PetAnchor, now: number, seed: number) {
    const dt = Math.min(0.1, Math.max(0, (now - (this.last || now)) / 1000));
    this.last = now;
    this.idle = a.moving ? 0 : this.idle + dt;
    const talking = now < this.talkUntil;
    const cycle = (now / 1000 + seed * 5) % 18;
    let tx: number;
    let ty: number;
    let perch = false;
    if (a.mast && this.idle > 2) {
      tx = (a.mast.X - a.X) / a.r;
      ty = (a.mast.Y - a.Y) / a.r;
      perch = true;
    } else if (this.idle > 2 && cycle < 12 && !talking) {
      tx = -0.3;
      ty = -0.55;
      perch = true;
    } else if (a.moving) {
      // летит позади овечки и смотрит по ходу её движения. Направление берётся от самой овечки, а не от цели попугая:
      // раньше «влево» задавало цель справа, цель справа задавала «вправо», и птица зеркально переворачивалась каждый кадр.
      const dir = a.dir ?? 0;
      if (Math.abs(dir) > 0.25) this.left = dir < 0;
      tx = this.left ? 1.5 : -1.5;
      ty = -1.5 + Math.sin(now / 260) * 0.15;
    } else {
      const t = now / 1100 + seed * 3;
      tx = Math.cos(t) * 1.6;
      ty = -1.6 + Math.sin(t * 2) * 0.3;
    }
    const k = 1 - Math.pow(perch ? 0.01 : 0.04, dt);
    const vx = tx - this.dx;
    this.dx += vx * k;
    this.dy += (ty - this.dy) * k;
    const landed = perch && Math.hypot(tx - this.dx, ty - this.dy) < 0.12;
    // в покое и при посадке птица поворачивается в сторону, куда сдвигается; при ходьбе направление уже задано овечкой
    if (!a.moving && !landed && Math.abs(vx) > 0.05) this.left = vx < 0;
    this.X = a.X + this.dx * a.r;
    this.Y = a.Y + this.dy * a.r;
    this.R = a.r * 0.36;
    drawParrot(c, this.X, this.Y, a.r / 72, {
      fly: !landed,
      up: Math.sin(now / 85 + seed),
      tilt: landed ? Math.sin(now / 900 + seed) * 0.22 : 0,
      talk: talking ? Math.abs(Math.sin(now / 75)) : 0,
      left: this.left,
    });
  }
}
