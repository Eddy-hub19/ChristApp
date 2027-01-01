"use client";

/**
 * Карта экспедиции (глава 10+): тот же мир, что и на карте кампании. Бухта корабелов и остров кораблекрушения рисуются теми же
 * спрайтами (islandSprite, landSprite), берега на выбор - из игровых деревьев и скал. Рисуется один раз на изменение состояния.
 */
import { useEffect, useRef } from "react";
import { rng } from "../kingdomMap";
import { bushSprite, islandSprite, rockSprite, treeSprite, type Sprite } from "../kingdomSprites";
import { buildShipSprites, freeShipSprites } from "../kingdomShip";
import type { KingdomWorld } from "../kingdomWorld";
import { shipsOfWorld } from "./campaignData";
import { coastOf, landSprite } from "./campaignLandSprite";
import { LANDS } from "./campaignLands";

const W = 300;
const H = 170;
/** Положение берегов на карте и корабля у причала. */
const SHORES: readonly (readonly [number, number])[] = [
  [112, 42],
  [176, 112],
  [246, 46],
];
const HOME: readonly [number, number] = [52, 132];

interface Props {
  world: KingdomWorld;
  /** Найденные берега (битовая маска) - или все, если упоминания собраны. */
  known: readonly boolean[];
  /** Выбранный берег или null. */
  target: number | null;
  route: boolean;
  /** Название берега по номеру. */
  nameOf: (i: number) => string;
  /** Остров, к которому корабль уже пришёл (после крушения): показываем настоящий, с этой подписью. */
  wreckName: string | null;
  label: string;
}

function put(c: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k: number) {
  c.drawImage(s.cv, x - s.ax * k, y - s.ay * k, s.cv.width * s.k * k, s.cv.height * s.k * k);
}

/** Неизученный берег: неровный силуэт под туманом; найденный - песок, зелень и растительность из игры. */
function shore(c: CanvasRenderingContext2D, i: number, x: number, y: number, open: boolean) {
  const rnd = rng(97 + i * 1013);
  const w = 200 + rnd() * 120;
  const h = 150 + rnd() * 90;
  const iso = (gx: number, gy: number) => [x + (gx - gy) * 0.8 * 0.16, y + (gx + gy) * 0.4 * 0.16] as const;
  const blob = (pad: number, fill: string, dy = 0) => {
    const q = coastOf({ x0: -w / 2, y0: -h / 2, x1: w / 2, y1: h / 2 }, pad).map(([gx, gy]) => iso(gx, gy));
    c.beginPath();
    q.forEach(([px, py], k) => {
      const [nx, ny] = q[(k + 1) % q.length];
      if (!k) c.moveTo((q[q.length - 1][0] + px) / 2, (q[q.length - 1][1] + py) / 2 + dy);
      c.quadraticCurveTo(px, py + dy, (px + nx) / 2, (py + ny) / 2 + dy);
    });
    c.fillStyle = fill;
    c.fill();
  };
  blob(90, "rgba(240,252,255,0.6)", 4);
  blob(55, open ? "#6e5338" : "#41555c", 4);
  blob(55, open ? "#e2c98b" : "#5d7178");
  blob(20, open ? "#6fa857" : "#50666d");
  if (!open) return;
  const things = Array.from({ length: 9 }, () => ({ gx: (rnd() - 0.5) * w, gy: (rnd() - 0.5) * h, k: rnd() }));
  for (const t of things.sort((a, b) => a.gx + a.gy - b.gx - b.gy)) {
    const [px, py] = iso(t.gx, t.gy);
    put(c, t.k < 0.6 ? treeSprite((i + (t.k < 0.3 ? 1 : 0)) % 3) : t.k < 0.8 ? rockSprite(i % 2) : bushSprite(i % 3), px, py, 0.2);
  }
}

/** Что ждёт у берега (подэтап 5.3): мачта затонувшего корабля и щупальце, флаг енотов, острые скалы в пене. */
function emblem(c: CanvasRenderingContext2D, i: number, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.lineCap = "round";
  const line = (pts: readonly number[], color: string, width: number) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]);
    c.stroke();
  };
  const fill = (pts: readonly number[], color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]);
    c.fill();
  };
  if (i === 0) {
    line([-4, 6, 3, -20], "#4a3424", 3);
    line([-8, -10, 9, -14], "#4a3424", 2);
    c.strokeStyle = "#d9607a";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(16, 8);
    c.bezierCurveTo(24, -8, 8, -12, 14, -20);
    c.stroke();
    line([-16, 7, 22, 9], "rgba(240,252,255,0.9)", 2);
  } else if (i === 1) {
    fill([-18, 2, 18, 2, 12, 10, -12, 10], "#5a3b28");
    line([0, 2, 0, -22], "#33241a", 2);
    fill([0, -22, 18, -18, 0, -10], "#22262b");
    // мордочка енота на флаге
    fill([4, -18, 12, -17, 8, -13], "#d8dde0");
    fill([5, -17.5, 7.5, -17, 6, -15.5], "#22262b");
    fill([9, -17, 11.5, -16.6, 10, -15], "#22262b");
  } else {
    fill([-20, 9, -11, -14, -3, 9], "#4d585c");
    fill([-6, 9, 4, -22, 13, 9], "#3f4a4e");
    fill([9, 9, 16, -9, 23, 9], "#68777b");
    line([-24, 10, -14, 7, -4, 11, 8, 7, 18, 11, 26, 8], "rgba(240,252,255,0.95)", 2.4);
  }
  c.restore();
}

function caption(c: CanvasRenderingContext2D, text: string, x: number, y: number) {
  c.font = "700 9px system-ui, sans-serif";
  c.textAlign = "center";
  c.lineWidth = 3;
  c.strokeStyle = "rgba(10,34,52,0.85)";
  c.strokeText(text, x, y);
  c.fillStyle = "#fdf6e3";
  c.fillText(text, x, y);
}

export default function KingdomSeaChart({ world, known, target, route, nameOf, wreckName, label }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const names = SHORES.map((_, i) => nameOf(i));
  // до спуска на воду сервер кораблей не присылает: рисуем корабль у бухты, как задумано на карте
  const [home, trophy] = world.ship.launch === 2 ? shipsOfWorld(world) : [world.shipLost ? 0 : 1, 0];
  // маршруты выбирают с подглавы 39; у комнат, прошедших её раньше, их нет
  const routes = world.chapter === 39 || world.ex.rt !== undefined;
  const key = JSON.stringify([known, target, route, routes, wreckName, names, world.seed, home, trophy]);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1) * 1.5;
    cv.width = W * dpr;
    cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sea = c.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, "#5bb3cd");
    sea.addColorStop(1, "#2f7fa3");
    c.fillStyle = sea;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(255,255,255,0.22)";
    c.lineWidth = 1;
    const rnd = rng(7);
    for (let i = 0; i < 40; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 6, y - 4, x + 12, y);
      c.stroke();
    }
    // бухта корабелов - тот же остров, что на карте мира
    const bay = islandSprite(13, world.seed);
    const bw = 118;
    const k = bw / (bay.cv.width * bay.k);
    c.drawImage(bay.cv, -8, H - bay.cv.height * bay.k * k + 6, bw, bay.cv.height * bay.k * k);
    bay.cv.width = bay.cv.height = 0;

    const wreck = LANDS[0];
    const to = wreckName ? ([206, 92] as const) : target !== null ? SHORES[target] : null;
    if (to && (route || wreckName)) {
      c.setLineDash([5, 4]);
      c.strokeStyle = "#ffd75e";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(HOME[0] + 14, HOME[1] - 4);
      c.quadraticCurveTo((HOME[0] + to[0]) / 2 + 14, Math.max(HOME[1], to[1]) + 8, to[0] - 22, to[1] + 10);
      c.stroke();
      c.setLineDash([]);
    }
    if (wreckName) {
      const l = landSprite(wreck, world, false, 0.2);
      const w = 190;
      const h = (l.cv.height / l.cv.width) * w;
      c.drawImage(l.cv, 206 - w / 2, 92 - h / 2, w, h);
      l.cv.width = l.cv.height = 0;
      caption(c, wreckName, 206, 92 + h / 2 + 10);
    } else {
      SHORES.forEach(([x, y], i) => {
        shore(c, i, x, y, known[i]);
        if (target === i) {
          c.setLineDash([3, 3]);
          c.strokeStyle = "#ffd75e";
          c.lineWidth = 1.6;
          c.beginPath();
          c.ellipse(x, y, 46, 27, 0, 0, Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
        }
        if (routes && known[i]) emblem(c, i, x - 30, y + 16);
        caption(c, known[i] ? names[i] : "?", x, y + 34);
      });
    }
    // разбитого корабля нет нигде; купленный сначала стоит в дальнем море; трофей - рядом с нашим
    if (home || trophy) {
      const ship = buildShipSprites(9, true, 2, false);
      const draw = (x: number, y: number, k: number) => {
        put(c, ship.base, x, y, k);
        put(c, ship.rig, x, y, k);
      };
      if (home === 1) draw(HOME[0] + 34, HOME[1] - 12, 0.13);
      else if (home === 2) draw(270, 140, 0.13);
      if (trophy) {
        c.filter = "brightness(0.55) saturate(0.8)";
        draw(HOME[0] + 76, HOME[1] + 10, 0.11);
        c.filter = "none";
      }
      freeShipSprites(ship);
    }
    // перерисовка только при смене состояния (ключ собирает всё, что видно)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ display: "block", width: "100%", aspectRatio: `${W} / ${H}` }} />;
}
