/**
 * Режиссёр вступления: морская часть (первые два кадра) здесь, сцены на берегу - в stage.ts.
 * Ничего не знает об игровой симуляции.
 */
import { crewItems } from "./crew";
import { KY, clamp01, glow, mix, smooth } from "./iso";
import { bakeIsland, type IslandArt } from "./island";
import { BERTH, ISLE, drawLand } from "./land";
import { createStage, type Arrival } from "./stage";
import type { BeatId } from "../script";
import { drawGlints, drawSea, seaArt, type View } from "./sea";
import { drawShip, drawShipShadow, drawWake, type ShipPose } from "./ship";
import { cloudArt, drawCloud, drawGrade, drawGull } from "./sky";

export interface CinematicInput {
  scene: BeatId;
  /** 0..1 - прогресс реплики этого кадра. */
  progress: number;
  /** Секунды с начала кадра. */
  shot: number;
  /** Звучит ли сейчас речь в кадре. */
  speaking: boolean;
  /** Рот Варнавы по записи, 0..1; нет значения - звука нет. */
  mouth?: number;
  /** Общее время заставки, секунды. */
  time: number;
  w: number;
  h: number;
  dpr: number;
  /** Высота, занятая субтитрами снизу. */
  bottom: number;
  reduced: boolean;
}

const HEADING = -0.4;
const SPEED = 30;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export function createCinematic(skins: readonly number[]) {
  const sea = seaArt();
  const clouds = [cloudArt(1), cloudArt(2), cloudArt(3)];
  const res = Math.min(window.innerWidth, window.innerHeight) < 600 ? 0.62 : 0.95;
  const baking = bakeIsland(res);
  let island: IslandArt | undefined;
  /** Откуда начался второй кадр. */
  let from: { x: number; y: number; time: number } | undefined;
  let ship = { x: 0, y: 0 };
  const stage = createStage(skins, sea, clouds);
  /** Откуда камера начнёт прибытие: последний кадр плавания. */
  const last: Arrival = { x: 0, y: 0, zoom: 1, anchor: 0, shipX: 0, shipY: 0, heading: HEADING };

  const bake = (budget: number) => {
    const until = performance.now() + budget;
    while (!island && performance.now() < until) {
      const step = baking.next();
      if (step.done) island = step.value;
    }
  };

  function draw(c: CanvasRenderingContext2D, o: CinematicInput) {
    const { w, h, dpr, time } = o;
    const calm = o.reduced ? 0 : 1;
    if (o.scene !== "sail" && o.scene !== "land") {
      bake(30);
      stage.draw(c, o, island, last);
      return;
    }
    const land = o.scene === "land";
    bake(land ? 40 : 7);
    stage.prepare(island, land ? 7 : 5);

    // ---------- судно ----------
    let heading = HEADING;
    let speed = 1;
    const k = land ? o.progress : 0;
    if (!land) {
      from = undefined;
      const run = Math.min(time, 16) * SPEED;
      ship = { x: Math.cos(HEADING) * run, y: Math.sin(HEADING) * run };
    } else {
      from ??= { ...ship, time };
      // путь по кривой: сначала тем же курсом, в конце - вдоль причала
      const t = smooth(0.03, 0.99, k);
      const p1 = { x: from.x + Math.cos(HEADING) * 620, y: from.y + Math.sin(HEADING) * 620 };
      const p2 = { x: BERTH.x - Math.cos(BERTH.heading) * 620, y: BERTH.y - Math.sin(BERTH.heading) * 620 };
      const bez = (a: number, b: number, c_: number, d: number) => a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c_ * t * t * (1 - t) + d * t ** 3;
      const slope = (a: number, b: number, c_: number, d: number) => (b - a) * (1 - t) ** 2 + 2 * (c_ - b) * t * (1 - t) + (d - c_) * t * t;
      ship = { x: bez(from.x, p1.x, p2.x, BERTH.x), y: bez(from.y, p1.y, p2.y, BERTH.y) };
      heading = Math.atan2(slope(from.y, p1.y, p2.y, BERTH.y), slope(from.x, p1.x, p2.x, BERTH.x));
      speed = 1 - smooth(0.82, 1, k) * 0.85;
    }
    const pose: ShipPose = {
      ...ship,
      heading,
      roll: Math.sin(time * 1.05) * 0.045 * calm,
      pitch: Math.sin(time * 0.8 + 1.3) * 0.026 * calm,
      heave: Math.sin(time * 1.3) * 3.4 * calm,
    };

    // ---------- камера ----------
    const free = Math.max(h * 0.55, h - o.bottom);
    const tall = w / h < 0.8;
    const close = Math.min(w / (tall ? 335 : 440), free / 320);
    const push = o.reduced ? 1 : 0.95 + 0.11 * smooth(0, 14, time);
    const zoomNear = close * push;
    const shipCam = { x: ship.x + 14 + Math.sin(time * 0.23) * 9 * calm, y: ship.y * KY - 80 };
    const reveal = land ? (o.reduced ? 1 : ease(clamp01((k - 0.16) / 0.74))) : 0;
    const zoomFar = Math.min(w / (tall ? 1180 : 2500), free / (tall ? 1150 : 1400));
    const zoom = Math.exp(mix(Math.log(zoomNear), Math.log(zoomFar), reveal));
    // сдвиг пропорционален тому, насколько уже отъехали: на экране движение получается ровным
    const slide = reveal ? (1 / zoom - 1 / zoomNear) / (1 / zoomFar - 1 / zoomNear) : 0;
    // в конце камера чуть поднимается и открывает вершину
    const lift = land ? smooth(0.72, 1, k) : 0;
    const farCam = { x: ISLE.x + (tall ? -310 : -40), y: ISLE.y * KY - 40 - lift * 46 };
    const cam = { x: mix(shipCam.x, farCam.x, slide), y: mix(shipCam.y, farCam.y, slide) };
    // судно не должно уезжать за край, пока камера летит к острову
    const reach = Math.max(0, w / 2 / zoom - 165);
    if (!o.reduced) cam.x = Math.max(ship.x - reach, Math.min(ship.x + reach, cam.x));
    const anchorY = free * (tall ? mix(0.53, 0.6, slide) : 0.53);
    Object.assign(last, { x: cam.x, y: cam.y, zoom, anchor: anchorY, shipX: ship.x, shipY: ship.y, heading });

    const view: View = { x0: cam.x - w / 2 / zoom, y0: cam.y - anchorY / zoom, x1: cam.x + w / 2 / zoom, y1: cam.y + (h - anchorY) / zoom, zoom };

    c.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cam.x * zoom), dpr * (anchorY - cam.y * zoom));
    drawSea(c, sea, view, time);

    // тени облаков на воде
    const spanX = view.x1 - view.x0, spanY = view.y1 - view.y0;
    for (let i = 0; i < 3; i++) {
      const x = view.x0 + (((i * 0.41 + time * 0.011 * calm) % 1.4) - 0.2) * spanX;
      glow(c, x, view.y0 + (0.18 + i * 0.29) * spanY, spanY * 0.24, "4,36,72", 0.17);
    }

    if (land && island) drawLand(c, island, view, time, calm);
    drawGlints(c, view, time);

    drawShipShadow(c, pose, time);
    drawWake(c, pose, time, speed);
    const toward = Math.atan2((ISLE.y - ship.y) * KY - 40, ISLE.x - ship.x);
    const mood = { look: land ? smooth(0.04, 0.24, k) : 0, toward: Math.max(-0.7, toward), wow: land ? clamp01((k - 0.07) / 0.34) : 0 };
    drawShip(c, pose, time, calm, crewItems(c, skins, time, calm, mood, dpr * zoom));

    // ---------- чайки, облака, дымка ----------
    const gulls = land ? 4 : 3;
    for (let i = 0; i < gulls; i++) {
      const loop = (time * (0.035 + i * 0.006) + i * 0.37) % 1;
      const dir = i % 2 ? -1 : 1;
      const x = w * (dir > 0 ? -0.1 + loop * 1.2 : 1.1 - loop * 1.2);
      const y = h * (0.09 + i * 0.075) + Math.sin(time * 0.9 + i * 2) * 14;
      const flap = Math.sin(time * 7 + i * 2) * (Math.sin(time * 0.7 + i) > 0.2 ? 1 : 0.15);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGull(c, x, y, Math.max(0.6, Math.min(1.25, w / 900)) * (1 - i * 0.12), flap, dir);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // края облаков по углам кадра
    for (let i = 0; i < 4; i++) {
      const drift = Math.sin(time * 0.07 + i * 2) * 20 * calm + time * (i % 2 ? -3 : 3) * calm;
      const x = [-0.02, 1.0, 0.82, 0.12][i] * w + drift;
      const y = [0.1, 0.16, -0.01, -0.04][i] * h - reveal * h * 0.05;
      drawCloud(c, clouds[i % 3], x, y, Math.max(260, w * [0.42, 0.36, 0.3, 0.34][i]), 0.62);
    }
    // дымка дали: пока камера отъезжает, остров выступает из неё
    const mist = land ? 0.75 * (1 - smooth(0.2, 0.62, k)) : 0.65;
    const haze = c.createLinearGradient(0, 0, 0, h * (land ? 0.75 : 0.4));
    haze.addColorStop(0, `rgba(214,238,246,${land ? 0.35 + mist * 0.6 : 0.62})`);
    haze.addColorStop(0.45, `rgba(214,238,246,${land ? mist * 0.6 : 0.2})`);
    haze.addColorStop(1, "rgba(214,238,246,0)");
    c.fillStyle = haze;
    c.fillRect(0, 0, w, h * 0.75);
    // облака расходятся, открывая остров
    if (land) {
      const part = smooth(0.2, 0.62, k);
      const fade = smooth(0.14, 0.26, k) * (1 - smooth(0.4, 0.66, k));
      for (const [i, x, y, s] of [[0, 0.4, 0.06, 0.55], [1, 0.82, 0.03, 0.6], [2, 0.66, 0.16, 0.42], [0, 0.98, 0.24, 0.4]]) {
        drawCloud(c, clouds[i], (x + (x < 0.66 ? -1 : 1) * part * 0.5) * w, (y - part * 0.08) * h, Math.max(260, w * s), fade * 0.8);
      }
    }
    drawGrade(c, w, h);
    // проявляемся из темноты
    if (!land && time < 2) {
      c.fillStyle = `rgba(5,14,26,${1 - smooth(0.1, 2, time)})`;
      c.fillRect(0, 0, w, h);
    }
  }

  return { draw };
}
