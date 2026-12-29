/** Овечки на палубе: те же, что в игре (скин игрока сохраняется), плюс ножки, объём, моргание и эмоции. */
import { drawCreatureCached } from "../../../../FlockMiniGame/flockSprites";
import { skinOf } from "../../../../FlockMiniGame/flockSkins";
import { TAU, clamp01, glow, smooth } from "./iso";
import { DECK_Z, type DeckItem, type Frame } from "./ship";

export interface Mood {
  /** 0 - смотрят на зрителя и по сторонам, 1 - развернулись к острову. */
  look: number;
  /** Экранный угол на остров. */
  toward: number;
  /** 0..1 - удивление («!», открытый рот, подпрыгивание). */
  wow: number;
}

const CREW = [
  { u: 72, v: 6, r: 27, ang: 1.25, beat: 0 },
  { u: 20, v: 25, r: 23, ang: 1.75, beat: 2.1 },
  { u: -36, v: 24, r: 22, ang: 1.45, beat: 4.3 },
];

/** Где на палубе стоит овечка `i` (в координатах модели судна) - отсюда она спрыгивает на причал. */
export const deckSpot = (i: number) => CREW[i];

export function crewItems(c: CanvasRenderingContext2D, skins: readonly number[], time: number, calm: number, mood: Mood, dpr: number, gone?: readonly boolean[]) {
  return (f: Frame): DeckItem[] =>
    CREW.map((m, i) => ({ m, i })).filter(({ i }) => !gone?.[i]).map(({ m, i }) => ({
      u: m.u,
      v: m.v,
      draw: () => {
        const skin = skins[i];
        const look = clamp01(mood.look * 1.6 - i * 0.3);
        // пока плывут - вертят головой, потом все смотрят в одну сторону
        const idle = m.ang + Math.sin(time * 0.55 + m.beat) * 0.34 * calm;
        const ang = idle + (mood.toward - idle) * smooth(0, 1, look);
        const hop = Math.sin(clamp01(mood.wow * 1.5 - i * 0.22) * Math.PI) * 14 * calm;
        const breath = Math.sin(time * 2.2 + m.beat) * 1.3 * calm;
        const [x, ground] = f.at(m.u, m.v, DECK_Z);
        drawSheep(c, skin, x, ground, m.r, ang, { hop, breath, time: time + m.beat, wow: mood.wow, dpr, index: i });
      },
    }));
}

export interface SheepPose {
  hop?: number;
  breath?: number;
  time: number;
  /** 0..1 - удивление: открытый рот и «!». */
  wow?: number;
  /** Фаза шага, радианы; `stride` 0..1 - насколько идёт. */
  step?: number;
  stride?: number;
  /** Рот говорящего: 0 - закрыт, 1 - открыт. */
  talk?: number;
  dpr: number;
  index?: number;
}

export function drawSheep(c: CanvasRenderingContext2D, skin: number, x: number, ground: number, r: number, ang: number, pose: SheepPose) {
  const { hop = 0, breath = 0, time, wow = 0, step = 0, stride = 0, talk = 0, dpr, index = 0 } = pose;
  const look = skinOf(skin);
  c.fillStyle = "rgba(60,30,12,0.34)";
  c.beginPath();
  c.ellipse(x + 3, ground + 1, r * 0.95, r * 0.38, 0, 0, TAU);
  c.fill();
  // ножки с копытцами
  for (const [dx, dy, shift] of [[-0.42, -0.2, Math.PI], [0.42, -0.2, 0], [-0.3, 0.02, 0], [0.3, 0.02, Math.PI]]) {
    const swing = Math.sin(step + shift) * stride;
    const lx = x + dx * r + swing * r * 0.16 * Math.cos(ang), ly = ground + dy * r - hop - Math.max(0, swing) * r * 0.2;
    c.strokeStyle = look.face;
    c.lineCap = "round";
    c.lineWidth = r * 0.2;
    c.beginPath();
    c.moveTo(lx, ly - r * 0.45);
    c.lineTo(lx, ly - r * 0.04);
    c.stroke();
    c.fillStyle = "#2a1d16";
    c.beginPath();
    c.ellipse(lx, ly, r * 0.13, r * 0.09, 0, 0, TAU);
    c.fill();
  }
  const y = ground - r * 1.02 - hop - breath;
  drawCreatureCached(c, skin, x, y, r, ang, 0, 0, 1, dpr, time);
  // объём: свет сверху слева, тень снизу
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.15, x, y, r * 1.04);
  g.addColorStop(0, "rgba(255,248,224,0.26)");
  g.addColorStop(0.6, "rgba(255,248,224,0)");
  g.addColorStop(1, "rgba(70,46,90,0.24)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 1.01, 0, TAU);
  c.fill();

  const fx = Math.cos(ang), fy = Math.sin(ang);
  const sheep = look.kind !== "wolf" && look.kind !== "dog";
  // моргание: веко цвета мордочки поверх глаза
  const blink = (time * 0.31) % 1 < 0.045;
  if (blink && sheep) {
    for (const side of [-1, 1]) {
      const ex = x + fx * r * 0.32 - fy * side * r * 0.2;
      const ey = y + fy * r * 0.32 + fx * side * r * 0.2;
      c.fillStyle = look.face;
      c.beginPath();
      c.arc(ex, ey, r * 0.155, 0, TAU);
      c.fill();
      c.strokeStyle = "#f3e9dc";
      c.lineWidth = r * 0.05;
      c.beginPath();
      c.arc(ex, ey - r * 0.04, r * 0.09, 0.25, Math.PI - 0.25);
      c.stroke();
    }
  }
  if (sheep) {
    const mx = x + fx * r * 0.71, my = y + fy * r * 0.71;
    c.save();
    c.translate(mx, my);
    c.rotate(ang - Math.PI / 2);
    const open = Math.max(talk, wow > 0.15 ? Math.min(1, wow * 2) : 0);
    if (open > 0.12) {
      c.fillStyle = "#8c3f52";
      c.beginPath();
      c.ellipse(0, r * 0.02, r * 0.085, r * 0.085 * open, 0, 0, TAU);
      c.fill();
    } else {
      c.strokeStyle = look.accent;
      c.lineWidth = r * 0.045;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, -r * 0.05, r * 0.11, 0.5, Math.PI - 0.5);
      c.stroke();
    }
    c.restore();
  }
  // «!» над головой в момент открытия
  const pop = clamp01(wow * 2.4 - index * 0.35) * clamp01((1 - wow) * 3);
  if (pop > 0) {
    const bx = x + r * 0.75, by = y - r * 1.35;
    glow(c, bx, by, r, "255,226,130", 0.6 * pop);
    c.save();
    c.translate(bx, by);
    c.scale(pop, pop);
    c.rotate(0.18);
    c.fillStyle = "#ffd54a";
    c.strokeStyle = "#6a3c14";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-3.5, -15, 7, 17, 3.5);
    c.moveTo(3.8, 8);
    c.arc(0, 8, 3.8, 0, TAU);
    c.stroke();
    c.fill();
    c.restore();
  }
}
