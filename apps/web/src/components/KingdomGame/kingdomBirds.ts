/** Перелётные птицы и орёл: где летят, решает сервер, здесь только движение по той же формуле и отрисовка. */
export interface BirdView {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  /** Когда сбита. */
  hitAt: number;
}

/** Перья на земле; `pickedAt` - подобраны, `mine` - мной. */
export interface FeatherView {
  id: number;
  x: number;
  y: number;
  born: number;
  pickedAt: number;
  mine: boolean;
}

export const FEATHER_LIFE_MS = 40_000;
export const FEATHER_PICK_MS = 800;

export const BIRD_LIFE_MS = 17_000;
export const BIRD_FALL_MS = 900;
/** Высота полёта: чуть выше стрелы, чтобы попадание выглядело честным. */
const HEIGHT = 30;

/** Петляние поперёк курса - формула сервера (`birdAt`). */
export const birdPos = (b: Pick<BirdView, "id" | "x" | "y" | "vx" | "vy" | "born" | "hitAt">, now: number) => {
  const t = ((b.hitAt || now) - b.born) / 1000;
  const speed = Math.hypot(b.vx, b.vy) || 1;
  const side = Math.sin(t * (0.9 + (b.id % 5) * 0.25) + b.id) * (24 + ((b.id * 37) % 48)) - Math.sin(b.id) * (24 + ((b.id * 37) % 48));
  return { x: b.x + b.vx * t - (b.vy / speed) * side, y: b.y + b.vy * t + (b.vx / speed) * side };
};

/** Три окраса: сизая, рыжая и жёлтая. [тёмный, основной, светлое крыло] */
const COLORS = [
  ["#4d6785", "#7fa3c4", "#5f7f9f"],
  ["#8e3b2c", "#d2694a", "#a94e37"],
  ["#9a7a17", "#e8c53c", "#bd9a22"],
] as const;

/** `X, Y` - точка на земле под птицей, `dir` - куда летит по экрану (-1 влево, 1 вправо). */
export function drawBird(c: CanvasRenderingContext2D, b: BirdView, X: number, Y: number, dir: number, z: number, now: number) {
  const k = b.hitAt ? Math.min(1, (now - b.hitAt) / BIRD_FALL_MS) : 0;
  const h = (HEIGHT * (1 - k * k) + (b.hitAt ? 0 : Math.sin(now / 420 + b.id) * 4)) * z;
  c.save();
  c.fillStyle = "rgba(20,40,20,0.22)";
  c.beginPath();
  c.ellipse(X, Y, 11 * z, 4.5 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(X, Y - h);
  if (k) {
    c.globalAlpha = 1 - k * k;
    // перья разлетаются
    c.fillStyle = "#f4efe2";
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + b.id;
      c.beginPath();
      c.ellipse(Math.cos(a) * 30 * k * z, Math.sin(a) * 20 * k * z + 14 * k * z, 4 * z, 1.6 * z, a + k * 4, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.scale(dir * z, z);
  if (k) c.rotate(k * 5);
  const [dark, body, light] = COLORS[b.id % COLORS.length];
  const flap = b.hitAt ? -0.6 : Math.sin(now / 90 + b.id * 2);
  const wing = (dy: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-4, -1);
    c.quadraticCurveTo(-7, dy * 0.8, -2, dy);
    c.quadraticCurveTo(5, dy * 0.5, 5, -1);
    c.closePath();
    c.fill();
  };
  wing(-flap * 12 - 3, dark);
  // хвост, тело, голова
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(-8, 0);
  c.lineTo(-17, -4);
  c.lineTo(-16, 3);
  c.closePath();
  c.fill();
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(9, -3, 4.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#e8edf2";
  c.beginPath();
  c.ellipse(1, 2.2, 6, 2.8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#f2a93b";
  c.beginPath();
  c.moveTo(12.5, -4);
  c.lineTo(18, -2.4);
  c.lineTo(12.5, -1.2);
  c.closePath();
  c.fill();
  c.fillStyle = "#1b2430";
  c.beginPath();
  c.arc(10.4, -4, 1.1, 0, Math.PI * 2);
  c.fill();
  wing(-flap * 14 - 1, light);
  c.restore();
}

/** Кучка перьев: появляется, когда птица долетела до земли; подобранная даёт всплывающее «+2 🏹». */
export function drawFeathers(c: CanvasRenderingContext2D, f: FeatherView, X: number, Y: number, z: number, now: number) {
  if (now - f.born < BIRD_FALL_MS) return;
  if (f.pickedAt) {
    if (!f.mine) return;
    const k = Math.min(1, (now - f.pickedAt) / FEATHER_PICK_MS);
    c.save();
    c.globalAlpha = 1 - k * k;
    c.font = `800 ${Math.max(13, 15 * z)}px system-ui, sans-serif`;
    c.textAlign = "right";
    c.lineWidth = 3;
    c.strokeStyle = "rgba(20,30,20,0.7)";
    c.fillStyle = "#ffe08a";
    const ty = Y - (36 + 28 * k) * z;
    c.strokeText("+2", X, ty);
    c.fillText("+2", X, ty);
    drawArrowIcon(c, X + 12 * z, ty - 5 * z, z);
    c.restore();
    return;
  }
  c.save();
  c.translate(X, Y);
  c.scale(z, z);
  const pulse = 1 + Math.sin(now / 280 + f.id) * 0.1;
  c.strokeStyle = "rgba(255,224,138,0.8)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(0, 0, 15 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
  c.stroke();
  for (const [dx, dy, a, color] of [[-5, -2, -0.5, "#7fa3c4"], [5, 0, 0.7, "#f4efe2"], [0, -5, -1.3, "#5f7f9f"]] as const) {
    c.save();
    c.translate(dx, dy);
    c.rotate(a);
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 0, 8, 2.8, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(40,50,60,0.7)";
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-9, 0);
    c.lineTo(7, 0);
    c.stroke();
    c.restore();
  }
  c.restore();
}

export const EAGLE_IN = 0;
export const EAGLE_DIVE = 1;
export const EAGLE_CARRY = 2;
export const EAGLE_LEAVE = 3;
export const EAGLE_DOWN = 4;

export interface EagleView {
  id: number;
  st: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  /** Несёт ли малыша. */
  lamb: boolean;
}

export const eaglePos = (e: EagleView, now: number) => {
  const t = (now - e.born) / 1000;
  return { x: e.x + e.vx * t, y: e.y + e.vy * t };
};

/** `X, Y` - точка на земле под орлом. В пике он опускается к самой цели, по земле идёт красное кольцо. */
export function drawEagle(c: CanvasRenderingContext2D, e: EagleView, X: number, Y: number, dir: number, z: number, now: number) {
  const age = now - e.born;
  const h =
    (e.st === EAGLE_DIVE ? 78 - 46 * Math.min(1, age / 1800)
    : e.st === EAGLE_CARRY ? 32 + 40 * Math.min(1, age / 1500)
    : e.st === EAGLE_DOWN ? 72 * (1 - Math.min(1, age / 900) ** 2)
    : 78) * z;
  c.save();
  // тень на земле: при пикировании растёт и темнеет - видно, куда ударит
  const near = e.st === EAGLE_DIVE ? Math.min(1, age / 2400) : 0;
  c.fillStyle = `rgba(20,30,20,${0.3 + 0.2 * near})`;
  c.beginPath();
  c.ellipse(X, Y, (30 + 18 * near) * z, (11 + 7 * near) * z, 0, 0, Math.PI * 2);
  c.fill();
  if (e.st === EAGLE_DIVE) {
    const beat = 1 + Math.sin(now / 130) * 0.12;
    c.strokeStyle = "#e5484d";
    c.lineWidth = 3;
    c.setLineDash([9 * z, 6 * z]);
    c.lineDashOffset = -now / 40;
    c.beginPath();
    c.ellipse(X, Y, 46 * z * beat, 23 * z * beat, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
  c.translate(X, Y - h);
  if (e.st === EAGLE_DOWN) c.globalAlpha = Math.max(0, 1 - age / 1000);
  c.scale(dir * z, z);
  if (e.st === EAGLE_DOWN) c.rotate(age / 160);
  if (e.lamb && e.st === EAGLE_CARRY) {
    // малыш в когтях
    c.fillStyle = "#f6f3ea";
    for (const [x, y, r] of [[-7, 24, 8], [2, 26, 10], [10, 23, 7]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#2f2a27";
    c.beginPath();
    c.ellipse(15, 27, 5.5, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(16.5, 25.5, 1.4, 0, Math.PI * 2);
    c.fill();
  }
  const flap = e.st === EAGLE_DIVE ? Math.sin(now / 90) : Math.sin(now / 160);
  const wing = (lift: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-10, -2);
    c.quadraticCurveTo(-22, lift * 0.7, -20, lift);
    for (let i = 0; i < 4; i++) {
      c.lineTo(-13 + i * 8, lift + 9 + i * 1.5);
      c.lineTo(-10 + i * 8, lift + 2 + i * 2);
    }
    c.quadraticCurveTo(20, lift * 0.4, 12, -3);
    c.closePath();
    c.fill();
  };
  wing(-flap * 22 - 12, "#3c2616");
  c.fillStyle = "#3c2616";
  c.beginPath();
  c.moveTo(-16, -2);
  c.lineTo(-34, -8);
  c.lineTo(-33, 8);
  c.closePath();
  c.fill();
  c.fillStyle = "#6b4426";
  c.beginPath();
  c.ellipse(0, 0, 21, 11, 0, 0, Math.PI * 2);
  c.fill();
  // белая голова, крюк клюва и злой глаз
  c.fillStyle = "#f4f1e8";
  c.beginPath();
  c.arc(19, -7, 9, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#e8a62d";
  c.beginPath();
  c.moveTo(26, -10);
  c.quadraticCurveTo(38, -9, 34, 0);
  c.quadraticCurveTo(32, -4, 26, -4);
  c.closePath();
  c.fill();
  c.fillStyle = "#1c130c";
  c.beginPath();
  c.arc(22, -9, 1.9, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#1c130c";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(18, -13);
  c.lineTo(26, -11);
  c.stroke();
  // когти
  c.strokeStyle = "#e8a62d";
  c.lineWidth = 2.2;
  for (const x of [-4, 6]) {
    c.beginPath();
    c.moveTo(x, 9);
    c.lineTo(x + 2, 17);
    c.lineTo(x + 6, 19);
    c.stroke();
  }
  wing(-flap * 26 - 6, "#4e3019");
  c.restore();
}

/** Находка на земле: мягкое кольцо и значок вещи; без значка - клочок волчьей шерсти. */
export function drawLoot(c: CanvasRenderingContext2D, id: number, icon: CanvasImageSource | null, X: number, Y: number, z: number, now: number) {
  c.save();
  c.translate(X, Y);
  c.scale(z, z);
  const pulse = 1 + Math.sin(now / 280 + id) * 0.1;
  c.strokeStyle = "rgba(235,230,220,0.85)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(0, 0, 14 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
  c.stroke();
  if (icon) c.drawImage(icon, -10, -12, 20, 16);
  else for (const [dx, dy, r, color] of [[-5, -2, 4.5, "#8b857c"], [4, -1, 5, "#a7a096"], [0, -6, 4, "#bdb7ac"]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(dx, dy, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** Маленькая стрела для значка «+2» (рисунок вместо эмодзи). */
function drawArrowIcon(c: CanvasRenderingContext2D, x: number, y: number, z: number) {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  c.rotate(-Math.PI / 4);
  c.strokeStyle = "#8a5a2b";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-8, 0);
  c.lineTo(6, 0);
  c.stroke();
  c.fillStyle = "#cfd6de";
  c.beginPath();
  c.moveTo(10, 0);
  c.lineTo(4, -3.5);
  c.lineTo(4, 3.5);
  c.fill();
  c.fillStyle = "#f4efe2";
  c.beginPath();
  c.moveTo(-5, 0);
  c.lineTo(-10, -3.5);
  c.lineTo(-10, 3.5);
  c.fill();
  c.restore();
}
