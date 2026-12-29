/**
 * Остров будущего королевства: карта высот, освещённая и запечённая в одну картинку, с лесом, рекой и домом.
 * Координаты - от центра острова. Запекание идёт генератором по кусочкам, чтобы не ронять кадры.
 */
import { floraSprite, type Flora, type FloraKind } from "./flora";
import { KY, KZ, SUN, clamp01, fbm, hash, makeCanvas, mix, noise, random, smooth, type RGB } from "./iso";
import { drawPier, houseStamp, HOUSE, PIER } from "./structures";

const CELL = 5;
const GX0 = -1400, GX1 = 1400, GY0 = -1000, GY1 = 1000;
const NX = (GX1 - GX0) / CELL + 1, NY = (GY1 - GY0) / CELL + 1;
/** Прямоугольник картинки в спроецированных координатах. */
const BX0 = -1400, BX1 = 1400, BY0 = -860, BY1 = 700;

const BLOBS = [[60, -80, 920, 540], [-600, 30, 470, 330], [700, 50, 470, 350], [240, -400, 560, 320], [800, 360, 260, 170], [-890, 200, 250, 170]];
const BAYS = [[-450, 510, 280], [340, 570, 205], [1120, -190, 220], [-760, -360, 200]];
/** Холмы: центр, радиусы, высота и острота вершины (меньше - острее). */
const HILLS = [[430, -390, 270, 200, 390, 0.62], [200, -430, 170, 130, 275, 0.6], [640, -330, 170, 130, 240, 0.65], [-640, -130, 240, 160, 185, 0.9], [760, -20, 220, 150, 190, 0.9], [-250, -330, 200, 135, 135, 0.9], [-40, -30, 170, 115, 70, 1], [480, 190, 170, 110, 75, 1]];
export const RIVER: readonly (readonly [number, number])[] = [[270, -310], [180, -225], [138, -145], [138, -80], [190, 15], [150, 125], [220, 245], [305, 335], [335, 470]];
export const FALL = { x: 138, y0: -128, y1: -92 };
/** Поляны: [x, y, радиус] - здесь лес расступается и видна форма холмов. */
const MEADOWS = [[-650, -140, 120], [-40, -40, 130], [480, 170, 130], [780, -40, 95], [-820, 160, 110], [400, -170, 90]];

function riverDistance(x: number, y: number) {
  let best = 1e9, along = 0;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    const d = Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t);
    if (d < best) {
      best = d;
      along = (i + t) / (RIVER.length - 1);
    }
  }
  // заводь под водопадом
  return { d: best, width: 14 + along * 20 + 24 * Math.exp(-(((y - FALL.y1 - 26) / 38) ** 2)) };
}

/** Высота в точке: суша > 0, дно < 0. */
function heightAt(x: number, y: number) {
  const wx = x + (fbm(x / 170, y / 170) - 0.5) * 190;
  const wy = y + (fbm(x / 170 + 40, y / 170 + 9) - 0.5) * 190;
  let f = -1e9;
  for (const [cx, cy, rx, ry] of BLOBS) f = Math.max(f, (1 - Math.hypot((wx - cx) / rx, (wy - cy) / ry)) * Math.min(rx, ry));
  for (const [cx, cy, r] of BAYS) f = Math.min(f, Math.hypot(wx - cx, wy - cy) - r);
  if (f < 0) return f * 0.45;
  const inland = smooth(30, 190, f);
  let h = Math.min(f * 0.24, 13) + inland * (fbm(x / 130, y / 130) * 52 - 8);
  // соседние холмы не складываются целиком, чтобы вершины оставались отдельными
  let peak = 0, rest = 0;
  for (const [cx, cy, rx, ry, top, sharp] of HILLS) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d >= 3.6) continue;
    const up = top * Math.exp(-(d ** sharp) * 1.8);
    rest += Math.min(up, peak) * 0.3;
    peak = Math.max(peak, up);
  }
  const crags = Math.abs(noise(x / 46, y / 38) - 0.5) * 2;
  h += (peak + rest) * inland * (0.84 + 0.3 * fbm(x / 62 + 5, y / 62)) + smooth(130, 300, peak) * (crags * 46 - 14) * inland;
  // уступ с водопадом
  h += 125 * smooth(FALL.y1, FALL.y0, y) * Math.exp(-(((x - FALL.x) / 250) ** 2)) * inland;
  // ровные площадки: дом и начало причала
  const flat = 1 - smooth(110, 210, Math.hypot(x - HOUSE.x, (y - HOUSE.y) * 1.2));
  h = mix(h, 24, flat);
  return Math.max(0.5, h);
}

export interface IslandArt {
  map: HTMLCanvasElement;
  foam: HTMLCanvasElement[];
  /** Деревья на переднем плане - рисуются каждый кадр и качаются. */
  live: { x: number; y: number; h: number; sprite: Flora; phase: number }[];
  heightAt: (x: number, y: number) => number;
  /** Где на картинку ставить слои. */
  rect: { x: number; y: number; w: number; h: number };
  /** Высоты и тени - чтобы детальный участок не считать заново. */
  grid: Float32Array;
  shadow: Float32Array;
}

/** Детальный участок того же острова для крупных планов: прямоугольник в спроецированных координатах. */
export interface Patch {
  base: IslandArt;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Площадки под сценки: [x, y, радиус] - здесь ничего крупного не растёт. */
  clear: readonly (readonly [number, number, number])[];
}

interface Plant {
  x: number;
  y: number;
  h: number;
  img: Flora;
  shadow: number;
}

export function* bakeIsland(res: number, patch?: Patch): Generator<void, IslandArt> {
  const { x0: bx0, x1: bx1, y0: by0, y1: by1 } = patch ?? { x0: BX0, x1: BX1, y0: BY0, y1: BY1 };
  // ---------- высоты ----------
  const grid = patch?.base.grid ?? new Float32Array(NX * NY);
  for (let j = 0; !patch && j < NY; j++) {
    for (let i = 0; i < NX; i++) grid[j * NX + i] = heightAt(GX0 + i * CELL, GY0 + j * CELL);
    if (j % 4 === 3) yield;
  }
  const sample = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(NX - 1.001, (x - GX0) / CELL));
    const fy = Math.max(0, Math.min(NY - 1.001, (y - GY0) / CELL));
    const i = fx | 0, j = fy | 0, a = j * NX + i;
    return mix(mix(grid[a], grid[a + 1], fx - i), mix(grid[a + NX], grid[a + NX + 1], fx - i), fy - j);
  };

  // ---------- тени от холмов ----------
  const shadow = patch?.base.shadow ?? new Float32Array(NX * NY);
  const flat = Math.hypot(SUN[0], SUN[1]);
  for (let j = 0; !patch && j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const x = GX0 + i * CELL, y = GY0 + j * CELL;
      const h = Math.max(0, grid[j * NX + i]);
      let s = 0;
      for (let d = 14; d < 340 && s < 1; d += 14) {
        const over = sample(x + (SUN[0] / flat) * d, y + (SUN[1] / flat) * d) - h - d * (SUN[2] / flat) * 0.62;
        if (over > 0) s = Math.max(s, clamp01(over / 16));
      }
      shadow[j * NX + i] = s;
    }
    if (j % 4 === 3) yield;
  }

  // ---------- земля и вода по столбцам, от ближних к дальним ----------
  const W = Math.ceil((bx1 - bx0) * res), H = Math.ceil((by1 - by0) * res);
  // тени читаем плавно: вблизи ступеньки сетки были бы видны
  const shade = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(NX - 1.001, (x - GX0) / CELL)), fy = Math.max(0, Math.min(NY - 1.001, (y - GY0) / CELL));
    const i = fx | 0, j = fy | 0, a = j * NX + i;
    return mix(mix(shadow[a], shadow[a + 1], fx - i), mix(shadow[a + NX], shadow[a + NX + 1], fx - i), fy - j);
  };
  // для участка идём только по тем глубинам, что в него попадают
  const near = patch ? Math.min(GY1, (by1 + 420 * KZ) / KY) : GY1;
  const far = patch ? Math.max(GY0, by0 / KY) : GY0;
  const { cv: map, g } = makeCanvas(W, H);
  const image = g.createImageData(W, H);
  const data = image.data;
  const depth = new Float32Array(W * H).fill(-1e9);
  const step = 0.85 / (KY * res);
  for (let px = 0; px < W; px++) {
    const x = bx0 + px / res;
    let top = H;
    for (let y = near; y > far && top > 0; y -= step) {
      const h = sample(x, y);
      const py = Math.max(0, Math.floor((y * KY - Math.max(0, h) * KZ - by0) * res));
      if (py >= top) continue;
      if (h < -86) {
        top = py;
        continue;
      }
      let color: RGB;
      let alpha = 255;
      let cliff = false;
      if (h < 0) {
        // мелководье: от светлого песка под водой к глубокой бирюзе
        const d = -h;
        const k = smooth(0, 34, d);
        const caustic = smooth(0.52, 0.78, fbm(x / 34, y / 22)) * 22;
        color = [mix(164, 44, k) + caustic, mix(232, 170, k) + caustic, mix(206, 188, k) + caustic * 0.6];
        alpha = 245 * (1 - smooth(8, 82, d));
      } else {
        const dx = (sample(x + 7, y) - sample(x - 7, y)) / 14, dy = (sample(x, y + 7) - sample(x, y - 7)) / 14;
        const len = Math.hypot(dx, dy, 1);
        const light = Math.max(0, (-dx * SUN[0] - dy * SUN[1] + SUN[2]) / len);
        const slope = Math.hypot(dx, dy);
        const sh = patch ? shade(x, y) : (shadow[Math.round((y - GY0) / CELL) * NX + Math.round((x - GX0) / CELL)] ?? 0);
        const meadow = fbm(x / 90 + 3, y / 90 + 8);
        const mottle = fbm(x / 34, y / 34);
        const rocky = slope > 1.02 + mottle * 0.5 || h > 235 + mottle * 80;
        const river = riverDistance(x, y);
        if (river.d < river.width) {
          const edge = river.d / river.width;
          color = [mix(52, 150, edge), mix(160, 226, edge), mix(196, 222, edge)];
          cliff = slope > 0.8;
          if (cliff) color = [180, 228, 238];
        } else if (rocky) {
          color = h > 330 + mottle * 50 ? [236, 232, 224] : h > 270 ? [190, 176, 160] : [170, 144, 118];
          cliff = true;
        } else if (h < 11.5 + mottle * 5 || river.d < river.width + 7 + mottle * 8) {
          color = h < 3 ? [208, 180, 128] : [244, 218, 154];
        } else {
          const t = smooth(0.34, 0.66, meadow);
          color = [mix(74, 156, t), mix(146, 202, t), mix(66, 78, t)];
          if (mottle > 0.63) color = [color[0] + 20, color[1] + 14, color[2]];
          if (h > 190) color = [mix(color[0], 128, 0.4), mix(color[1], 150, 0.4), mix(color[2], 104, 0.4)];
        }
        const lit = 0.4 + 0.88 * light * (1 - sh * 0.78);
        color = [color[0] * lit + 16 * light, color[1] * lit + 6 * light, color[2] * lit + 22 * (1 - light * (1 - sh))];
      }
      for (let r = py; r < top; r++) {
        const p = (r * W + px) * 4;
        let k = 1 + (hash(px, r) - 0.5) * 0.07;
        // слоистые склоны
        if (cliff && h >= 0) {
          const z = (y * KY - (r / res + by0)) / KZ;
          const band = noise(x / 46, z / 8.5);
          k *= (band < 0.36 ? 0.84 : band > 0.66 ? 1.1 : 1) * (noise(x / 7, z / 30) < 0.3 ? 0.9 : 1);
        }
        data[p] = color[0] * k;
        data[p + 1] = color[1] * k;
        data[p + 2] = color[2] * k;
        data[p + 3] = alpha;
        if (h >= 0) depth[r * W + px] = y;
      }
      top = py;
    }
    if (px % 6 === 5) yield;
  }

  // ---------- лес, луга, камни ----------
  const cache = new Map<string, Flora>();
  const flora = (kind: FloraKind, variant: number, scale: number, r = res) => {
    const key = `${kind}:${variant}:${scale}:${r}`;
    let f = cache.get(key);
    if (!f) cache.set(key, (f = floraSprite(kind, variant, r, scale)));
    return f;
  };
  const rnd = random(2026);
  const plants: (Plant & { kind: FloraKind; variant: number; scale: number })[] = [];
  const add = (kind: FloraKind, x: number, y: number, variant: number, scale: number, shade: number) =>
    plants.push({ x, y, h: Math.max(0, sample(x, y)), img: flora(kind, variant, scale), shadow: shade, kind, variant, scale });
  const step2 = 27;
  for (let gy = GY0 + 100; gy < GY1 - 100; gy += step2) {
    for (let gx = GX0 + 100; gx < GX1 - 100; gx += step2) {
      const x = gx + (rnd() - 0.5) * step2, y = gy + (rnd() - 0.5) * step2;
      const h = sample(x, y);
      const roll = rnd(), pick = Math.floor(rnd() * 6), size = rnd();
      if (h < 2) continue;
      const river = riverDistance(x, y);
      if (river.d < river.width + 12) continue;
      // поляна перед домом и тропинка к причалу
      const house = Math.abs(x - HOUSE.x) < 165 && y > HOUSE.y - 75 && y < HOUSE.y + 185;
      const path = Math.abs(x - mix(PIER.x, HOUSE.x, clamp01((PIER.y - y) / (PIER.y - HOUSE.y)))) < 48 && y > HOUSE.y && y < PIER.y + 30;
      if (house || path) continue;
      if (Math.abs(x - FALL.x) < 100 && y > FALL.y0 - 30 && y < FALL.y1 + 135) continue;
      if (MEADOWS.some(([mx, my, mr]) => Math.hypot(x - mx, (y - my) * 1.3) < mr * (0.75 + size * 0.45))) {
        if (roll < 0.3) add("flowers", x, y, pick % 5, 0.9 + size * 0.5, 0);
        else if (roll < 0.55) add("grass", x, y, pick % 3, 1, 0);
        else if (roll < 0.57) add("bush", x, y, pick % 2, 0.8, 0.6);
        continue;
      }
      if (h < 14) {
        if (roll < 0.035) add("palm", x, y, 0, 0.75 + size * 0.3, 1);
        else if (roll < 0.08) add("rock", x, y, pick % 2, 0.5 + size * 0.7, 0.6);
        else if (roll < 0.13) add("grass", x, y, pick % 3, 1, 0);
        continue;
      }
      if (h > 262 || Math.abs(sample(x + 8, y) - sample(x - 8, y)) > 20) {
        if (roll < 0.14 && h < 215) add("rock", x, y, pick % 2, 0.6 + size * 0.8, 0.6);
        continue;
      }
      const wood = fbm(x / 210 + 12, y / 210 + 4);
      // выше по склонам лес редеет - видны сами холмы
      if (wood > 0.515 && roll < (h > 120 ? 0.55 : 0.84)) {
        const scale = [0.66, 0.82, 1][Math.floor(size * 3)];
        if (h > 105 + pick * 14 || (wood > 0.66 && pick < 3)) add("pine", x, y, pick % 2, scale, 1);
        else add(pick === 5 && roll < 0.2 ? "gold" : "oak", x, y, pick % 3, scale, 1);
      } else if (roll < 0.05) add("blossom", x, y, 0, 0.72, 1);
      else if (roll < 0.09) add("oak", x, y, pick % 3, 0.6, 1);
      else if (roll < 0.19) add("bush", x, y, pick % 2, 0.8 + size * 0.5, 0.6);
      else if (roll < 0.34) add("flowers", x, y, pick % 5, 0.9 + size * 0.4, 0);
      else if (roll < 0.5) add("grass", x, y, pick % 3, 1, 0);
      else if (roll < 0.53) add("rock", x, y, pick % 2, 0.5 + size * 0.5, 0.5);
    }
    yield;
  }
  // сад у дома
  for (const [dx, dy, kind, v] of [[-188, 12, "blossom", 0], [184, -4, "blossom", 0], [-140, -112, "oak", 1], [-20, -138, "oak", 0], [70, -132, "oak", 1], [150, -108, "pine", 0]] as const) add(kind, HOUSE.x + dx, HOUSE.y + dy, v, 0.9, 1);
  for (const [dx, dy, v] of [[-112, 48, 2], [104, 52, 1], [-74, 76, 0], [126, 16, 3], [-136, 30, 4], [82, 90, 2]]) add("flowers", HOUSE.x + dx, HOUSE.y + dy, v, 1.2, 0);
  if (patch) {
    // вблизи земля не должна быть гладкой: травинки и мелкие цветы
    const extra = random(77);
    for (let gy = by0 / KY; gy < by1 / KY + 40; gy += 11) {
      for (let gx = bx0; gx < bx1; gx += 11) {
        const x = gx + (extra() - 0.5) * 11, y = gy + (extra() - 0.5) * 11;
        const h = sample(x, y), roll = extra(), pick = Math.floor(extra() * 5);
        const river = riverDistance(x, y);
        if (h < 14 || h > 200 || river.d < river.width + 12) continue;
        if (roll < 0.2) add("grass", x, y, pick % 3, 0.36 + extra() * 0.3, 0);
        else if (roll < 0.215) add("flowers", x, y, pick, 0.36 + extra() * 0.22, 0);
      }
    }
    // на площадках для сценок остаётся только низкая трава и цветы
    for (let i = plants.length - 1; i >= 0; i--) {
      const p = plants[i];
      if (p.kind !== "flowers" && p.kind !== "grass" && patch.clear.some(([x, y, r]) => Math.hypot(p.x - x, (p.y - y) * 1.3) < r)) plants.splice(i, 1);
    }
  }
  plants.sort((a, b) => a.y - b.y);
  yield;

  // деревья у самой воды оставляем живыми: перед ними ничего нет
  const live: IslandArt["live"] = [];
  const isLive = new Set<Plant>();
  for (let i = plants.length - 1; i >= 0 && live.length < 60; i--) {
    const p = plants[i];
    if (p.y < 60 || (patch && (p.x < bx0 || p.x > bx1 || p.y * KY > by1)) || (p.kind !== "oak" && p.kind !== "palm" && p.kind !== "blossom" && p.kind !== "pine")) continue;
    if (plants.some((q) => q !== p && q.y > p.y && q.y - p.y < 80 && Math.abs(q.x - p.x) < 44 && !isLive.has(q))) continue;
    isLive.add(p);
    live.push({ x: p.x, y: p.y, h: p.h, sprite: flora(p.kind, p.variant, p.scale, res * 1.6), phase: hash(i, 3) * 6 });
  }
  live.reverse();

  // ---------- посадка: по глубине, чтобы холмы закрывали то, что за ними ----------
  const house = houseStamp(res, Math.max(0, sample(HOUSE.x, HOUSE.y)));
  const pixels = new Map<HTMLCanvasElement, Uint8ClampedArray>();
  const read = (cv: HTMLCanvasElement) => {
    let d = pixels.get(cv);
    if (!d) pixels.set(cv, (d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data));
    return d;
  };
  const stamp = (cv: HTMLCanvasElement, left: number, top: number, y: number) => {
    const src = read(cv);
    const x0 = Math.round((left - bx0) * res), y0 = Math.round((top - by0) * res);
    for (let j = 0; j < cv.height; j++) {
      const ty = y0 + j;
      if (ty < 0 || ty >= H) continue;
      for (let i = 0; i < cv.width; i++) {
        const s = (j * cv.width + i) * 4;
        const a = src[s + 3];
        const tx = x0 + i;
        if (!a || tx < 0 || tx >= W) continue;
        const q = ty * W + tx;
        if (depth[q] > y + 6) continue;
        const p = q * 4;
        const k = a / 255, under = (data[p + 3] / 255) * (1 - k), out = k + under;
        for (let c = 0; c < 3; c++) data[p + c] = (src[s + c] * k + data[p + c] * under) / out;
        data[p + 3] = out * 255;
        if (a > 140) depth[q] = y;
      }
    }
  };
  const ground = (p: Plant) => {
    const rx = p.img.w * 0.34 * res, ry = p.img.w * 0.14 * res;
    const cx = (p.x + p.img.w * 0.16 - bx0) * res, cy = (p.y * KY - p.h * KZ - by0) * res;
    for (let j = Math.floor(cy - ry); j <= cy + ry; j++) {
      for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
        const d = ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2;
        const q = j * W + i;
        if (d >= 1 || i < 0 || i >= W || j < 0 || j >= H || Math.abs(depth[q] - p.y) > 45) continue;
        const k = 1 - 0.34 * p.shadow * (1 - d);
        data[q * 4] *= k;
        data[q * 4 + 1] *= k;
        data[q * 4 + 2] *= k * 1.07;
      }
    }
  };
  yield;
  for (let i = 0; i < plants.length; i++) {
    if (plants[i].shadow) ground(plants[i]);
    if (i % 60 === 59) yield;
  }
  let houseDone = false;
  for (let i = 0; i < plants.length; i++) {
    const p = plants[i];
    if (!houseDone && p.y > HOUSE.y) {
      stamp(house.cv, house.left, house.top, HOUSE.y + 100);
      houseDone = true;
    }
    if (!isLive.has(p)) stamp(p.img.cv, p.x - p.img.ax, p.y * KY - p.h * KZ - p.img.ay, p.y);
    if (i % 16 === 15) yield;
  }
  yield;
  g.putImageData(image, 0, 0);
  yield;

  // причал и тропинка поверх
  g.save();
  g.setTransform(res, 0, 0, res, -bx0 * res, -by0 * res);
  drawPier(g, sample, !!patch);
  g.restore();
  yield;

  // ---------- пена у берега: два слоя, которые дышат по очереди ----------
  const foam: HTMLCanvasElement[] = [];
  for (const n of [0, 1]) {
    const s = res * 0.7;
    const layer = makeCanvas((bx1 - bx0) * s, (by1 - by0) * s);
    layer.g.setTransform(s, 0, 0, s, -bx0 * s, -by0 * s);
    const level = n ? -13 : -1.5;
    const r = random(40 + n);
    for (let j = 0; j < NY - 1; j++) {
      for (let i = 0; i < NX - 1; i++) {
        const a = grid[j * NX + i] - level;
        for (const [di, dj] of [[1, 0], [0, 1]]) {
          const b = grid[(j + dj) * NX + i + di] - level;
          if (a > 0 === b > 0) continue;
          const t = a / (a - b);
          const x = GX0 + (i + di * t) * CELL, y = GY0 + (j + dj * t) * CELL;
          if (n && noise(x / 34, y / 34) < 0.47) continue;
          if (x < bx0 || x >= bx1 || y * KY < by0 || y * KY >= by1) continue;
          if (depth[Math.floor((y * KY - by0) * res) * W + Math.floor((x - bx0) * res)] > y + 14) continue;
          layer.g.fillStyle = `rgba(250,255,255,${n ? 0.5 : 0.85})`;
          layer.g.beginPath();
          layer.g.ellipse(x, y * KY, ((n ? 4 : 3) + r() * 4) * (patch ? 1.2 : 1), ((n ? 1.6 : 2.2) + r() * 1.8) * (patch ? 0.6 : 1), 0, 0, Math.PI * 2);
          layer.g.fill();
        }
      }
      if (j % 16 === 15) yield;
    }
    foam.push(layer.cv);
  }

  // участок растворяется по краям, чтобы не было видно шва с дальней картой
  if (patch) {
    for (const cv of [map, ...foam]) {
      const m = cv.getContext("2d")!;
      const soft = cv.width * 0.06;
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.globalCompositeOperation = "destination-out";
      for (const [x0, y0, x1, y1] of [[0, 0, soft, 0], [cv.width, 0, cv.width - soft, 0], [0, 0, 0, soft], [0, cv.height, 0, cv.height - soft]]) {
        const fade = m.createLinearGradient(x0, y0, x1, y1);
        fade.addColorStop(0, "#000");
        fade.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = fade;
        m.fillRect(0, 0, cv.width, cv.height);
      }
      m.globalCompositeOperation = "source-over";
      yield;
    }
  }

  return { map, foam, live, grid, shadow, heightAt: sample, rect: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } };
}
