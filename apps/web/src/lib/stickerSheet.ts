/**
 * Нарезка листа со стикерами: пользователь загружает одну картинку, из неё автоматически вырезаются отдельные стикеры.
 * Алгоритм (без зависимостей, на RGBA-массивах):
 *  1. что фон: если у картинки есть прозрачность - берём альфу; иначе цвет фона = медиана по рамке, фон заливается от краёв;
 *  2. маска переднего плана уменьшается до сетки (~320 клеток), слегка раздувается (склеивает контур и надписи) и делится на компоненты;
 *  3. для каждого компонента считается точная рамка в исходных пикселях; мелкий мусор и перекрывающиеся рамки отбрасываются/склеиваются.
 */
export interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MAX_STICKERS_PER_SHEET = 40;
const GRID = 320;
const ALPHA_FG = 24;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 255;
}

/** Есть ли заметная прозрачность (тогда фон - это альфа). */
export function hasTransparency(img: Rgba): boolean {
  const { data, width, height } = img;
  let n = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 200) n++;
  return n / (width * height) > 0.02;
}

function borderColor(img: Rgba): [number, number, number] {
  const { data, width, height } = img;
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  const push = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    r.push(data[i]);
    g.push(data[i + 1]);
    b.push(data[i + 2]);
  };
  for (let x = 0; x < width; x++) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    push(0, y);
    push(width - 1, y);
  }
  return [median(r), median(g), median(b)];
}

/** Маска фона заливкой от краёв по близости к цвету фона (1 = фон). */
function floodBackground(img: Rgba, threshold: number): Uint8Array {
  const { data, width, height } = img;
  const [br, bg, bb] = borderColor(img);
  const bgMask = new Uint8Array(width * height);
  const near = (p: number) => {
    const i = p * 4;
    const dr = data[i] - br;
    const dg = data[i + 1] - bg;
    const db = data[i + 2] - bb;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= threshold;
  };
  const stack: number[] = [];
  const seed = (p: number) => {
    if (!bgMask[p] && near(p)) {
      bgMask[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (stack.length) {
    const p = stack.pop() as number;
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) seed(p - 1);
    if (x < width - 1) seed(p + 1);
    if (y > 0) seed(p - width);
    if (y < height - 1) seed(p + width);
  }
  return bgMask;
}

const COLOR_THRESHOLD = 38;

/** Маска переднего плана (1 = стикер). */
export function foregroundMask(img: Rgba): Uint8Array {
  const { data, width, height } = img;
  const mask = new Uint8Array(width * height);
  if (hasTransparency(img)) {
    for (let p = 0; p < mask.length; p++) mask[p] = data[p * 4 + 3] > ALPHA_FG ? 1 : 0;
    return mask;
  }
  const bg = floodBackground(img, COLOR_THRESHOLD);
  for (let p = 0; p < mask.length; p++) mask[p] = bg[p] ? 0 : 1;
  return mask;
}

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** Рамки отдельных стикеров в пикселях исходной картинки, в порядке чтения (по строкам). */
export function findStickerBoxes(img: Rgba): Box[] {
  const { width, height } = img;
  const mask = foregroundMask(img);
  const s = Math.max(1, Math.ceil(Math.max(width, height) / GRID));
  const gw = Math.ceil(width / s);
  const gh = Math.ceil(height / s);
  const grid = new Uint8Array(gw * gh);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const gy = Math.floor(y / s) * gw;
    for (let x = 0; x < width; x++) if (mask[row + x]) grid[gy + Math.floor(x / s)] = 1;
  }
  // раздувание: склеивает контур, подпись и мелкие детали одного стикера
  const R = 2;
  const dil = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (!grid[y * gw + x]) continue;
      for (let dy = -R; dy <= R; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= gh) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < gw) dil[yy * gw + xx] = 1;
        }
      }
    }
  }
  // компоненты по раздутой сетке
  const label = new Int32Array(gw * gh);
  let count = 0;
  const stack: number[] = [];
  for (let start = 0; start < dil.length; start++) {
    if (!dil[start] || label[start]) continue;
    count++;
    label[start] = count;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop() as number;
      const x = p % gw;
      const y = (p - x) / gw;
      const tryPush = (q: number) => {
        if (dil[q] && !label[q]) {
          label[q] = count;
          stack.push(q);
        }
      };
      if (x > 0) tryPush(p - 1);
      if (x < gw - 1) tryPush(p + 1);
      if (y > 0) tryPush(p - gw);
      if (y < gh - 1) tryPush(p + gw);
    }
  }
  if (count === 0) return [];
  // точные рамки по пикселям переднего плана
  const minX = new Array<number>(count + 1).fill(Infinity);
  const minY = new Array<number>(count + 1).fill(Infinity);
  const maxX = new Array<number>(count + 1).fill(-1);
  const maxY = new Array<number>(count + 1).fill(-1);
  const pixels = new Array<number>(count + 1).fill(0);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const gy = Math.floor(y / s) * gw;
    for (let x = 0; x < width; x++) {
      if (!mask[row + x]) continue;
      const l = label[gy + Math.floor(x / s)];
      if (!l) continue;
      pixels[l]++;
      if (x < minX[l]) minX[l] = x;
      if (x > maxX[l]) maxX[l] = x;
      if (y < minY[l]) minY[l] = y;
      if (y > maxY[l]) maxY[l] = y;
    }
  }
  const total = width * height;
  let boxes: Box[] = [];
  for (let l = 1; l <= count; l++) {
    if (maxX[l] < 0) continue;
    const box = { x: minX[l], y: minY[l], w: maxX[l] - minX[l] + 1, h: maxY[l] - minY[l] + 1 };
    // мусор: слишком мелкие пятнышки
    if (box.w * box.h < total * 0.002 || Math.min(box.w, box.h) < Math.max(12, Math.min(width, height) * 0.025)) continue;
    boxes.push(box);
  }
  // склеить перекрывающиеся рамки
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        if (intersects(boxes[i], boxes[j])) {
          boxes[i] = union(boxes[i], boxes[j]);
          boxes.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  // порядок чтения: строки по центру по Y, внутри строки слева направо
  boxes.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows: Box[][] = [];
  for (const box of boxes) {
    const row = rows.find((r) => {
      const first = r[0];
      const cy = box.y + box.h / 2;
      return cy >= first.y && cy <= first.y + first.h;
    });
    if (row) row.push(box);
    else rows.push([box]);
  }
  boxes = rows.flatMap((r) => r.sort((a, b) => a.x - b.x));
  return boxes.slice(0, MAX_STICKERS_PER_SHEET);
}

/** Убрать фон у вырезанного стикера (если у исходника нет прозрачности): заливка от краёв + мягкая кромка. */
export function removeBackground(img: Rgba): void {
  if (hasTransparency(img)) return;
  const { data, width, height } = img;
  const bg = floodBackground(img, COLOR_THRESHOLD);
  for (let p = 0; p < bg.length; p++) if (bg[p]) data[p * 4 + 3] = 0;
  // кромка: пиксель рядом с прозрачным и похожий на фон - полупрозрачный (убирает светлый ореол)
  const [br, bgc, bb] = borderColor(img);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (bg[p]) continue;
      if (!(bg[p - 1] || bg[p + 1] || bg[p - width] || bg[p + width])) continue;
      const i = p * 4;
      const d = Math.sqrt((data[i] - br) ** 2 + (data[i + 1] - bgc) ** 2 + (data[i + 2] - bb) ** 2);
      if (d < COLOR_THRESHOLD * 1.8) data[i + 3] = Math.round(255 * Math.min(1, (d - COLOR_THRESHOLD) / (COLOR_THRESHOLD * 0.8)));
    }
  }
}

// ---------- браузерный конвейер (canvas) ----------
const ANALYZE_MAX = 2048;
const STICKER_MAX = 512;

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* упадём на <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class StickerSheetError extends Error {
  constructor(readonly code: "no_stickers" | "bad_image") {
    super(code);
  }
}

/**
 * Лист -> массив PNG-стикеров. `onProgress(0..1)` - доля готовой нарезки (загрузка на сервер считается отдельно).
 * Работает по частям с паузами, чтобы интерфейс не замирал.
 */
export async function cutStickerSheet(file: Blob, onProgress: (p: number) => void): Promise<Blob[]> {
  onProgress(0);
  let bitmap: ImageBitmap | HTMLImageElement;
  try {
    bitmap = await loadBitmap(file);
  } catch {
    throw new StickerSheetError("bad_image");
  }
  const srcW = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const srcH = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  if (!srcW || !srcH) throw new StickerSheetError("bad_image");
  const k = Math.min(1, ANALYZE_MAX / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * k));
  const h = Math.max(1, Math.round(srcH * k));
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  if (!wctx) throw new StickerSheetError("bad_image");
  wctx.drawImage(bitmap, 0, 0, w, h);
  onProgress(0.05);
  await tick();
  const img = wctx.getImageData(0, 0, w, h);
  const boxes = findStickerBoxes({ data: img.data, width: w, height: h });
  if (boxes.length === 0) throw new StickerSheetError("no_stickers");
  onProgress(0.2);
  await tick();

  const out: Blob[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const pad = Math.round(Math.max(b.w, b.h) * 0.04);
    const x = Math.max(0, b.x - pad);
    const y = Math.max(0, b.y - pad);
    const cw = Math.min(w - x, b.w + pad * 2);
    const ch = Math.min(h - y, b.h + pad * 2);
    const scale = Math.min(1, STICKER_MAX / Math.max(cw, ch));
    const ow = Math.max(1, Math.round(cw * scale));
    const oh = Math.max(1, Math.round(ch * scale));
    const c = document.createElement("canvas");
    c.width = ow;
    c.height = oh;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) continue;
    ctx.drawImage(work, x, y, cw, ch, 0, 0, ow, oh);
    const crop = ctx.getImageData(0, 0, ow, oh);
    removeBackground({ data: crop.data, width: ow, height: oh });
    ctx.putImageData(crop, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
    if (blob) out.push(blob);
    onProgress(0.2 + 0.8 * ((i + 1) / boxes.length));
    await tick();
  }
  if (out.length === 0) throw new StickerSheetError("no_stickers");
  return out;
}
