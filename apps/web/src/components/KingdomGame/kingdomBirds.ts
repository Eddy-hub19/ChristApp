/** Перелётные птицы: где летят, решает сервер, здесь только движение по прямой и отрисовка. */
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

export const birdPos = (b: BirdView, now: number) => {
  const t = ((b.hitAt || now) - b.born) / 1000;
  return { x: b.x + b.vx * t, y: b.y + b.vy * t };
};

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
  wing(-flap * 12 - 3, "#4d6785");
  // хвост, тело, голова
  c.fillStyle = "#4d6785";
  c.beginPath();
  c.moveTo(-8, 0);
  c.lineTo(-17, -4);
  c.lineTo(-16, 3);
  c.closePath();
  c.fill();
  c.fillStyle = "#7fa3c4";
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
  wing(-flap * 14 - 1, "#5f7f9f");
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
    c.textAlign = "center";
    c.lineWidth = 3;
    c.strokeStyle = "rgba(20,30,20,0.7)";
    c.fillStyle = "#ffe08a";
    c.strokeText("+2 🏹", X, Y - (36 + 28 * k) * z);
    c.fillText("+2 🏹", X, Y - (36 + 28 * k) * z);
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
