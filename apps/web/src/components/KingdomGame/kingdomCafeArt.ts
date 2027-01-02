/**
 * Кафе в Варрене (глава 13): блюда, пузырь заказа с терпением, столы, стойка и станции кухни. Всё рисуется кодом в экранных координатах:
 * (x, y) - точка опоры на полу, `z` - масштаб камеры. Порядок блюд - порядок их открытия в контракте.
 */
import { TAU } from "./tutorial/intro/cinematic/iso";
import { flame } from "./kingdomPirateArt";

export const DISHES = ["carrotSalad", "berryJuice", "herbTea", "applePie", "mushroomSoup", "bread", "vegStew", "carrotPie", "berryPancakes", "carrotJuice"] as const;
export type DishId = (typeof DISHES)[number];
export type StationKind = "board" | "pot" | "kettle" | "oven" | "juicer" | "pan";

function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function shape(c: CanvasRenderingContext2D, color: string, pts: [number, number][]) {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

/** Блюдо с центром в (x, y), `s` - полуширина. */
export function drawDish(c: CanvasRenderingContext2D, id: DishId, x: number, y: number, s: number) {
  const o = (px: number, py: number, rx: number, ry: number, color: string) => oval(c, x + px * s, y + py * s, rx * s, ry * s, color);
  const p = (color: string, pts: [number, number][]) => shape(c, color, pts.map(([px, py]) => [x + px * s, y + py * s]));
  const bowl = (soup: string) => {
    p("#b5673c", [[-0.9, -0.1], [0.9, -0.1], [0.55, 0.65], [-0.55, 0.65]]);
    o(0, -0.1, 0.9, 0.34, "#d98a55");
    o(0, -0.1, 0.72, 0.24, soup);
  };
  const glass = (drink: string) => {
    p("rgba(225,240,255,0.75)", [[-0.52, -0.8], [0.52, -0.8], [0.4, 0.75], [-0.4, 0.75]]);
    p(drink, [[-0.46, -0.45], [0.46, -0.45], [0.36, 0.66], [-0.36, 0.66]]);
    p("#d8485c", [[0.08, -1.1], [0.22, -1.1], [0.02, 0], [-0.1, -0.05]]);
  };
  const plate = () => {
    o(0, 0.32, 1, 0.42, "#d9d3c4");
    o(0, 0.26, 0.82, 0.32, "#f7f3e8");
  };
  const pie = (crust: string, top: string) => {
    plate();
    o(0, 0.12, 0.74, 0.36, "#b9772f");
    o(0, 0, 0.72, 0.34, crust);
    o(0, -0.02, 0.5, 0.22, top);
  };
  switch (id) {
    case "carrotSalad":
      bowl("#7cb85a");
      for (const [px, py] of [[-0.35, -0.2], [0.1, -0.28], [0.4, -0.1], [-0.05, -0.05]]) p("#f08a2a", [[px - 0.18, py], [px + 0.18, py - 0.08], [px + 0.05, py + 0.12]]);
      break;
    case "berryJuice":
      glass("#a3304f");
      for (const px of [-0.14, 0.14]) o(px, -0.42, 0.13, 0.13, "#5b2a86");
      break;
    case "herbTea":
      o(0.62, 0.12, 0.3, 0.3, "#e8e0d0");
      o(0.62, 0.12, 0.16, 0.16, "#3a2a1a");
      p("#f7f3e8", [[-0.62, -0.3], [0.6, -0.3], [0.44, 0.62], [-0.46, 0.62]]);
      o(-0.01, -0.3, 0.61, 0.2, "#a9c46a");
      o(-0.08, -0.32, 0.2, 0.08, "#3f8f4f");
      break;
    case "applePie":
      pie("#e0a347", "#c8452f");
      for (const px of [-0.25, 0.05, 0.32]) p("#f0c06a", [[px - 0.06, -0.24], [px + 0.06, -0.24], [px + 0.02, 0.2], [px - 0.1, 0.2]]);
      break;
    case "mushroomSoup":
      bowl("#d8c39a");
      for (const px of [-0.3, 0.25]) {
        o(px, -0.2, 0.24, 0.14, "#8a5a3a");
        o(px, -0.1, 0.07, 0.09, "#f0e6d0");
      }
      break;
    case "bread":
      plate();
      o(0, 0, 0.72, 0.42, "#c8862f");
      o(0, -0.1, 0.62, 0.28, "#e0a54c");
      for (const px of [-0.3, 0, 0.3]) p("#f5d28a", [[px - 0.04, -0.32], [px + 0.08, -0.3], [px - 0.04, 0.02], [px - 0.14, 0]]);
      break;
    case "vegStew":
      bowl("#a85a30");
      for (const [px, color] of [[-0.4, "#f08a2a"], [-0.1, "#7cb85a"], [0.2, "#e8d070"], [0.45, "#c8452f"]] as const) o(px, -0.14, 0.14, 0.11, color);
      break;
    case "carrotPie":
      pie("#d99a42", "#f08a2a");
      p("#3f8f4f", [[-0.05, -0.08], [0.15, -0.4], [0.2, -0.05]]);
      break;
    case "berryPancakes":
      plate();
      for (let i = 0; i < 3; i++) {
        o(0, 0.18 - i * 0.22, 0.66, 0.24, "#c8862f");
        o(0, 0.13 - i * 0.22, 0.64, 0.22, "#f0c06a");
      }
      for (const px of [-0.2, 0.05, 0.25]) o(px, -0.42, 0.14, 0.14, "#8a2a6a");
      break;
    case "carrotJuice":
      glass("#f08a2a");
      p("#3f8f4f", [[-0.4, -0.75], [-0.62, -1.15], [-0.22, -0.9]]);
      break;
  }
}

/** Пузырь заказа над гостем; `patience` 1..0 - кольцо зеленеет, желтеет, краснеет и на исходе вздрагивает. */
export function drawOrderBubble(c: CanvasRenderingContext2D, x: number, y: number, z: number, dish: DishId, patience: number, now: number) {
  const k = Math.max(0, Math.min(1, patience));
  const shake = k < 0.2 ? Math.sin(now / 45) * 1.6 * z : 0;
  const r = 15 * z;
  const bx = x + shake;
  oval(c, bx, y, r, r, "#fdf6e6");
  shape(c, "#fdf6e6", [[bx - 5 * z, y + r - 3 * z], [bx + 5 * z, y + r - 3 * z], [bx, y + r + 7 * z]]);
  c.lineWidth = 3 * z;
  c.strokeStyle = k > 0.55 ? "#4fae4a" : k > 0.25 ? "#e8b23a" : "#d8485c";
  c.beginPath();
  c.arc(bx, y, r + 1.5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  c.stroke();
  drawDish(c, dish, bx, y, 10 * z);
}

/** Круглый стол с двумя пеньками; `dirty` - крошки и пустая тарелка, `dish` - поданное блюдо. */
export function drawCafeTable(c: CanvasRenderingContext2D, x: number, y: number, z: number, { dish, dirty = false }: { dish?: DishId; dirty?: boolean } = {}) {
  oval(c, x, y + 2 * z, 34 * z, 12 * z, "rgba(0,0,0,0.28)");
  for (const side of [-1, 1]) {
    c.fillStyle = "#6b4526";
    c.fillRect(x + side * 36 * z - 8 * z, y - 12 * z, 16 * z, 12 * z);
    oval(c, x + side * 36 * z, y - 12 * z, 8 * z, 3.6 * z, "#c9975a");
  }
  c.fillStyle = "#6b4526";
  c.fillRect(x - 4 * z, y - 22 * z, 8 * z, 22 * z);
  oval(c, x, y - 22 * z, 28 * z, 11 * z, "#8a5a32");
  oval(c, x, y - 25 * z, 28 * z, 11 * z, "#c9975a");
  oval(c, x, y - 25 * z, 17 * z, 6.6 * z, "#e8dcc0");
  if (dish) drawDish(c, dish, x, y - 31 * z, 11 * z);
  else if (dirty) {
    oval(c, x - 5 * z, y - 26 * z, 10 * z, 4 * z, "#f7f3e8");
    for (const [px, py] of [[8, -24], [13, -28], [3, -21], [-14, -23]]) oval(c, x + px * z, y + py * z, 2 * z, 1.2 * z, "#8a5a32");
  } else {
    // пустой стол украшает морковка в стаканчике
    c.fillStyle = "#3f8f4f";
    c.fillRect(x - 1 * z, y - 42 * z, 2 * z, 9 * z);
    c.fillStyle = "#f08a2a";
    c.fillRect(x - 3 * z, y - 34 * z, 6 * z, 8 * z);
  }
}

/** Станция кухни; при `busy` идёт работа: нож стучит, котёл кипит, печь горит, соковыжималка крутится. */
export function drawStation(c: CanvasRenderingContext2D, x: number, y: number, z: number, kind: StationKind, busy: boolean, now: number) {
  const t = now / 1000;
  const rect = (px: number, py: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x + px * z, y + py * z, w * z, h * z);
  };
  const o = (px: number, py: number, rx: number, ry: number, color: string) => oval(c, x + px * z, y + py * z, rx * z, ry * z, color);
  const steam = (py: number) => {
    if (!busy) return;
    for (let i = 0; i < 4; i++) {
      const life = (t * 0.7 + i / 4) % 1;
      o(Math.sin(life * 6 + i) * 5, py - life * 28, 3 + life * 5, 3 + life * 5, `rgba(240,240,245,${0.55 * (1 - life)})`);
    }
  };
  o(0, 1, 28, 10, "rgba(0,0,0,0.28)");
  if (kind === "oven") {
    rect(-24, -34, 48, 34, "#a8563c");
    o(0, -34, 24, 16, "#a8563c");
    o(0, -14, 14, 14, "#2a1710");
    rect(-14, -14, 28, 12, "#2a1710");
    if (busy) flame(c, x, y - 5 * z, 8 * z, t, 2);
    rect(8, -58, 9, 12, "#7a3f2c");
    steam(-60);
    return;
  }
  rect(-24, -22, 48, 22, "#8a5a32");
  rect(-27, -27, 54, 7, "#c9975a");
  if (kind === "board") {
    rect(-18, -31, 30, 5, "#e8cf9a");
    shape(c, "#f08a2a", [[x - 14 * z, y - 34 * z], [x + 6 * z, y - 31 * z], [x - 14 * z, y - 29 * z]]);
    const chop = busy ? Math.abs(Math.sin(t * 11)) * 11 : 10;
    rect(4, -36 - chop, 16, 5, "#d6dbe0");
    rect(20, -36 - chop, 8, 4, "#5a3b28");
    if (busy) for (let i = 0; i < 3; i++) o(-2 - i * 6, -33 - ((t * 3 + i / 3) % 1) * 8, 2, 2, "#f08a2a");
  } else if (kind === "pot" || kind === "pan" || kind === "kettle") {
    rect(-14, -30, 28, 4, "#3a3a40");
    if (busy) flame(c, x, y - 27 * z, 5 * z, t, 1.5);
    if (kind === "pot") {
      rect(-14, -46, 28, 16, "#5a6470");
      o(0, -46, 14, 5, "#3c444e");
      if (busy) for (let i = 0; i < 3; i++) o((i - 1) * 7, -46 - Math.abs(Math.sin(t * 7 + i)) * 3, 2.6, 2.2, "#d98a55");
    } else if (kind === "pan") {
      rect(12, -36, 20, 4, "#2c2c30");
      o(0, -34, 16, 6, "#2c2c30");
      const toss = busy ? Math.max(0, Math.sin(t * 5)) * 16 : 0;
      o(0, -35 - toss, 9, 3.4, "#f0c06a");
    } else {
      o(0, -40, 13, 11, "#c8603c");
      rect(10, -46, 12, 4, "#c8603c");
      o(0, -52, 4, 3, "#3a2a1a");
    }
    steam(kind === "kettle" ? -54 : -48);
  } else {
    rect(-10, -40, 20, 13, "#d8485c");
    shape(c, "rgba(220,238,255,0.8)", [[x - 12 * z, y - 58 * z], [x + 12 * z, y - 58 * z], [x + 7 * z, y - 40 * z], [x - 7 * z, y - 40 * z]]);
    const a = busy ? t * 9 : 0;
    for (let i = 0; i < 3; i++) o(Math.cos(a + (i * TAU) / 3) * 5, -49 + Math.sin(a + (i * TAU) / 3) * 3, 3.4, 3.4, "#f08a2a");
    rect(9, -36, 10, 3, "#aab0b8");
    rect(16, -34, 8, 8, "rgba(240,138,42,0.9)");
  }
}
