/**
 * Снег: один раз кладётся на кэшируемые спрайты и слои земли по их силуэту (объём сохраняется, в кадре это бесплатно),
 * плюс снегопад, следы и льдины. Ничего из этого не ходит по сети.
 */
import { ISO_X, ISO_Y, type Rect } from "../kingdomMap";
import type { Layer, Sprite } from "../kingdomSprites";

const TAU = Math.PI * 2;
/** Повторяемый «случай» по целому числу: снег не мерцает между перерисовками. */
export const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

/** Полоса `depth` пикселей вдоль верхнего края силуэта, залитая цветом. */
function topEdge(src: HTMLCanvasElement, depth: number, color: string) {
  const cv = canvas(src.width, src.height);
  const g = cv.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.drawImage(src, 0, depth);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

/** Заснеженная копия спрайта: шапка по верхним кромкам, лёгкий налёт сверху и сосульки под карнизами. */
export function snowSprite(s: Sprite, icicles = false): Sprite {
  const src = s.cv;
  const cv = canvas(src.width, src.height);
  const g = cv.getContext("2d")!;
  g.drawImage(src, 0, 0);
  const unit = Math.max(2, Math.round(3.2 / s.k));
  // холодный налёт: сверху гуще, у земли почти нет
  g.globalCompositeOperation = "source-atop";
  const tint = g.createLinearGradient(0, 0, 0, src.height);
  tint.addColorStop(0, "rgba(238,247,255,0.55)");
  tint.addColorStop(0.55, "rgba(225,240,255,0.22)");
  tint.addColorStop(1, "rgba(200,222,248,0.06)");
  g.fillStyle = tint;
  g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
  // тень под шапкой, затем сама шапка
  g.drawImage(topEdge(src, unit * 2, "#b9d3ee"), 0, 0);
  g.drawImage(topEdge(src, unit, "#ffffff"), 0, 0);
  g.drawImage(topEdge(src, unit, "#ffffff"), 0, -Math.ceil(unit / 3));
  if (icicles) {
    const data = src.getContext("2d")!.getImageData(0, 0, src.width, src.height).data;
    const solid = (x: number, y: number) => data[(y * src.width + x) * 4 + 3] > 200;
    g.fillStyle = "rgba(214,240,255,0.95)";
    for (let x = unit * 3, i = 0; x < src.width - unit * 3; x += unit * 3, i++) {
      // нижняя кромка карниза: под непрозрачным пикселем в верхней половине пусто
      for (let y = Math.floor(src.height * 0.2); y < src.height * 0.62; y++) {
        if (!solid(x, y) || solid(x, y + 1)) continue;
        const len = unit * (1.4 + noise(i) * 2.2);
        g.beginPath();
        g.moveTo(x - unit * 0.6, y);
        g.lineTo(x + unit * 0.6, y);
        g.lineTo(x, y + len);
        g.fill();
        break;
      }
    }
  }
  return { ...s, cv };
}

/** Точки гирлянды вдоль верхнего контура здания (в экранных единицах относительно опорной точки спрайта). */
export function garlandPoints(s: Sprite): [number, number][] {
  const { width: w, height: h } = s.cv;
  const data = s.cv.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out: [number, number][] = [];
  for (let i = 1; i < 10; i++) {
    const x = Math.floor((w * i) / 10);
    for (let y = 0; y < h; y++) {
      if (data[(y * w + x) * 4 + 3] <= 200) continue;
      // чуть ниже кромки крыши, чтобы огоньки лежали на здании, а не в воздухе
      out.push([x * s.k - s.ax, (y + Math.min(h * 0.16, 22 / s.k)) * s.k - s.ay]);
      break;
    }
  }
  return out;
}

/** Снег на земле острова: только по верхней грани (обрывы остаются каменными), с сугробами, тенями и блёстками. */
export function snowLayer(L: Layer, rect: Rect, seed: number): Layer {
  const g = L.cv.getContext("2d")!;
  const px = (x: number, y: number): [number, number] => [((x - y) * ISO_X - L.sx0) / L.k, ((x + y) * ISO_Y - L.sy0) / L.k];
  const corners = [px(rect.x0, rect.y0), px(rect.x1, rect.y0), px(rect.x1, rect.y1), px(rect.x0, rect.y1)];
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath();
  corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.clip();
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(236,245,253,0.86)";
  g.fill();
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const spot = (i: number, k: number): [number, number] => px(rect.x0 + noise(seed + i * 3 + k) * w, rect.y0 + noise(seed + i * 7 + k * 5) * h);
  const count = Math.round((w * h) / 9000);
  for (let i = 0; i < count; i++) {
    const [x, y] = spot(i, 1);
    const r = (14 + noise(i + 5) * 34) / L.k;
    g.fillStyle = "rgba(168,196,232,0.32)";
    g.beginPath();
    g.ellipse(x, y + r * 0.14, r, r * 0.36, 0, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.beginPath();
    g.ellipse(x, y - r * 0.04, r * 0.84, r * 0.3, 0, 0, TAU);
    g.fill();
  }
  // кое-где из-под снега торчит трава
  g.strokeStyle = "rgba(104,138,96,0.55)";
  g.lineWidth = 1.4 / L.k;
  for (let i = 0; i < count; i++) {
    const [x, y] = spot(i, 11);
    const k = 1 / L.k;
    g.beginPath();
    g.moveTo(x - 3 * k, y);
    g.lineTo(x - 5 * k, y - 6 * k);
    g.moveTo(x, y);
    g.lineTo(x, y - 8 * k);
    g.moveTo(x + 3 * k, y);
    g.lineTo(x + 6 * k, y - 5 * k);
    g.stroke();
  }
  g.fillStyle = "#ffffff";
  for (let i = 0; i < count * 4; i++) {
    const [x, y] = spot(i, 23);
    g.fillRect(x, y, 1.6 / L.k, 1.6 / L.k);
  }
  // пухлый край над водой
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.lineWidth = 16 / L.k;
  g.lineJoin = "round";
  g.beginPath();
  corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
  g.restore();
  return L;
}

/** Снегопад: постоянный набор снежинок в координатах экрана, объекты переиспользуются. */
export class Snowfall {
  private flakes: { x: number; y: number; r: number; v: number; p: number }[] = [];

  /** Выключен в настройках: снежинки не держим. */
  clear() {
    this.flakes.length = 0;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number, count: number, now: number, dt: number, camX: number, camY: number) {
    const f = this.flakes;
    while (f.length < count) {
      const i = f.length;
      f.push({ x: noise(i) * 4000, y: noise(i + 99) * 4000, r: 0.9 + noise(i + 7) * 2.2, v: 26 + noise(i + 13) * 44, p: noise(i + 21) * TAU });
    }
    f.length = count;
    c.fillStyle = "rgba(255,255,255,0.86)";
    c.beginPath();
    for (const q of f) {
      q.y += q.v * dt;
      q.x += Math.sin(now / 900 + q.p) * 14 * dt;
      // камера смещает слой снега - ощущение глубины
      const x = (((q.x - camX * q.r * 0.14) % W) + W) % W;
      const y = (((q.y - camY * q.r * 0.14) % H) + H) % H;
      c.moveTo(x + q.r, y);
      c.arc(x, y, q.r, 0, TAU);
    }
    c.fill();
  }
}

interface Track {
  x: number;
  y: number;
  ang: number;
  born: number;
  kind: 0 | 1 | 2; // копытца, лыжи, полозья
}
const TRACK_LIFE = 14_000;
/** Лыжня держится дольше и потому тянется длинным следом. */
const SKI_LIFE = 34_000;
const TRACKS = 1600;
/** Ступени таяния следа. */
const FADES = 8;

/** Следы на снегу: кольцевой буфер, следы разных игроков не выделяют память на каждом шаге. */
export class Tracks {
  private ring: Track[] = [];
  private next = 0;
  private paths: Path2D[] = [];
  private last: ({ x: number; y: number; side: number } | undefined)[] = [];

  step(slot: number, x: number, y: number, kind: 0 | 1 | 2, now: number) {
    const last = (this.last[slot] ??= { x, y, side: 1 });
    const d = Math.hypot(x - last.x, y - last.y);
    if (d < (kind === 1 ? 16 : kind ? 12 : 22)) return;
    if (d < 120) {
      let q = this.ring[this.next];
      if (!q) this.ring[this.next] = q = { x: 0, y: 0, ang: 0, born: 0, kind: 0 };
      last.side = -last.side;
      q.ang = Math.atan2(y - last.y, x - last.x);
      const off = kind ? 0 : last.side * 5;
      q.x = x - Math.sin(q.ang) * off;
      q.y = y + Math.cos(q.ang) * off;
      q.born = now;
      q.kind = kind;
      this.next = (this.next + 1) % TRACKS;
    }
    last.x = x;
    last.y = y;
  }

  draw(c: CanvasRenderingContext2D, pt: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, now: number) {
    c.lineCap = "round";
    // следы одного вида и одной степени таяния рисуются одним путём: вместо сотен stroke() за кадр - десяток-другой
    const paths = this.paths;
    for (const q of this.ring) {
      const age = now - q.born;
      const life = q.kind === 1 ? SKI_LIFE : TRACK_LIFE;
      if (age > life) continue;
      const a = pt(q.x, q.y);
      if (a.X < -20 || a.Y < -20 || a.X > W + 20 || a.Y > H + 20) continue;
      const path = (paths[q.kind * FADES + Math.min(FADES - 1, Math.floor((age / life) * FADES))] ??= new Path2D());
      if (!q.kind) {
        path.moveTo(a.X, a.Y);
        path.lineTo(a.X + 0.1, a.Y);
        continue;
      }
      const len = q.kind === 1 ? 19 : 14;
      const b = pt(q.x - Math.cos(q.ang) * len, q.y - Math.sin(q.ang) * len);
      const gap = q.kind === 1 ? 6 : 11;
      const s = pt(q.x - Math.sin(q.ang) * gap, q.y + Math.cos(q.ang) * gap);
      const ox = s.X - a.X;
      const oy = s.Y - a.Y;
      path.moveTo(a.X + ox, a.Y + oy);
      path.lineTo(b.X + ox, b.Y + oy);
      path.moveTo(a.X - ox, a.Y - oy);
      path.lineTo(b.X - ox, b.Y - oy);
    }
    paths.forEach((path, i) => {
      const kind = Math.floor(i / FADES);
      const alpha = 0.55 * (1 - ((i % FADES) + 0.5) / FADES);
      c.strokeStyle = `rgba(122,160,204,${alpha.toFixed(2)})`;
      c.lineWidth = (kind === 0 ? 4 : kind === 1 ? 2.4 : 3) * z;
      c.stroke(path);
    });
    paths.length = 0;
  }
}

/** Льдины у берегов: лежат на воде у самой кромки, лодкам не мешают. */
export function drawFloes(c: CanvasRenderingContext2D, pt: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, rects: readonly Rect[], now: number) {
  c.fillStyle = "rgba(232,246,255,0.85)";
  rects.forEach((r, k) => {
    for (let i = 0; i < 18; i++) {
      const t = noise(k * 31 + i);
      const out = 26 + noise(k * 17 + i * 3) * 40;
      const side = i % 2;
      const x = side ? r.x0 + t * (r.x1 - r.x0) : r.x1 + out;
      const y = side ? r.y1 + out : r.y0 + t * (r.y1 - r.y0);
      const p = pt(x, y);
      if (p.X < -40 || p.Y < -40 || p.X > W + 40 || p.Y > H + 40) continue;
      const s = (6 + noise(i * 13 + k) * 12) * z;
      const bob = Math.sin(now / 1300 + i + k) * 1.5 * z;
      c.beginPath();
      c.ellipse(p.X, p.Y + 30 * z + bob, s, s * 0.45, 0, 0, TAU);
      c.fill();
    }
  });
}
