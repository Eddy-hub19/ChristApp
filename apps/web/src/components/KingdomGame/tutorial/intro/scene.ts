import { drawCreatureCached } from "../../../FlockMiniGame/flockSprites";
import { houseSprite } from "../../kingdomBuildings";
import { bushSprite, rockSprite, treeSprite, type Sprite } from "../../kingdomSprites";
import { drawMentor } from "../draw";
import { BEATS, type BeatId } from "./script";

/** Сцена вступления: всё рисуется от номера кадра сценария и времени внутри него, без состояния. */
export interface SceneArt {
  trees: Sprite[];
  bush: Sprite;
  rock: Sprite;
  house: Sprite;
}

export const loadArt = (): SceneArt => ({ trees: [treeSprite(0), treeSprite(1), treeSprite(2)], bush: bushSprite(0), rock: rockSprite(0), house: houseSprite() });

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const at = (id: BeatId) => BEATS.findIndex((b) => b.id === id);

/** Где стоят овечки после высадки (ведущая - игрок). */
const HOMES = [
  { x: -40, y: 45 },
  { x: -125, y: 20 },
  { x: -85, y: 90 },
];
const ELDER = { x: 70, y: 30 };
const DOOR = { x: 165, y: -55 };
const TREE = { x: -175, y: -35 };
const PLOT = { x: 20, y: -80 };

export interface SceneInput {
  beat: number;
  /** Миллисекунды с начала кадра сценария. */
  t: number;
  /** Общее время, мс: волны и покачивание не сбиваются при смене кадра. */
  now: number;
  w: number;
  h: number;
  dpr: number;
  skin: number;
  art: SceneArt;
  name: string;
}

function sprite(c: CanvasRenderingContext2D, s: Sprite, x: number, y: number, scale = 1) {
  c.drawImage(s.cv, x - s.ax * scale, y - s.ay * scale, s.cv.width * s.k * scale, s.cv.height * s.k * scale);
}

function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function sea(c: CanvasRenderingContext2D, w: number, h: number, now: number) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#bfe6f7");
  g.addColorStop(1, "#5fb4cf");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(255,255,255,0.45)";
  c.lineWidth = 2;
  c.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const x = ((i * 197.3 + now * 0.012) % (w + 80)) - 40;
    const y = (i * 89.7) % h;
    const s = 9 + Math.sin(now / 700 + i) * 4;
    c.beginPath();
    c.moveTo(x - s, y);
    c.quadraticCurveTo(x, y - 5, x + s, y);
    c.stroke();
  }
}

function island(c: CanvasRenderingContext2D, now: number) {
  oval(c, 0, 30, 345 + Math.sin(now / 600) * 6, 190 + Math.sin(now / 600) * 4, "rgba(255,255,255,0.45)");
  oval(c, 0, 28, 325, 178, "#c9a66b");
  oval(c, 0, 14, 318, 170, "#f0dca6");
  oval(c, 0, 4, 280, 145, "#8cc765");
  oval(c, -40, -20, 180, 80, "#98d070");
}

/** Где плот: плывёт слева снизу к берегу. */
function raftAt(beat: number, t: number) {
  const k = beat > at("sail") ? 1 : ease(t / BEATS[at("sail")].ms);
  return { x: mix(-640, -250, k), y: mix(330, 165, k) };
}

function raft(c: CanvasRenderingContext2D, x: number, y: number, now: number) {
  oval(c, x, y + 20, 105, 30, "rgba(255,255,255,0.4)");
  c.strokeStyle = "#5d3d20";
  c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? "#9c6b3c" : "#b07c48";
    c.beginPath();
    c.roundRect(x - 92 + i * 4, y - 14 + i * 9, 176, 12, 6);
    c.fill();
    c.stroke();
  }
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x - 58, y);
  c.lineTo(x - 58, y - 105);
  c.stroke();
  c.fillStyle = "#fbf3dc";
  c.beginPath();
  c.moveTo(x - 55, y - 102);
  c.quadraticCurveTo(x + 8 + Math.sin(now / 450) * 8, y - 80, x - 55, y - 36);
  c.fill();
}

interface Lamb {
  x: number;
  y: number;
  /** Высота прыжка над землёй. */
  up: number;
  ang: number;
  walking: boolean;
}

function lamb(beat: number, t: number, i: number, raftPos: { x: number; y: number }, now: number): Lamb {
  const home = HOMES[i];
  const deck = { x: raftPos.x + 40 - i * 44, y: raftPos.y - 8 + (i % 2) * 16 };
  if (beat === at("sail")) return { ...deck, up: Math.abs(Math.sin(now / 260 + i)) * 3, ang: -0.45, walking: false };
  if (beat === at("land")) {
    const k = clamp01((t - 300 - i * 450) / 1600);
    return { x: mix(deck.x, home.x, ease(k)), y: mix(deck.y, home.y, ease(k)), up: Math.sin(k * Math.PI) * 60, ang: k < 1 ? -0.45 : Math.PI / 2, walking: k > 0 && k < 1 };
  }
  const idle: Lamb = { ...home, up: 0, ang: i ? 0.3 : 0.1, walking: false };
  if (i) return idle;
  if (beat === at("move")) {
    const a = (t / 2600) * TAU;
    return { x: home.x + Math.sin(a) * 90, y: home.y + (1 - Math.cos(a)) * 30, up: 0, ang: Math.atan2(Math.sin(a) * 30, Math.cos(a) * 90), walking: true };
  }
  if (beat === at("gather")) {
    const k = ease(t / 1500);
    const hit = t > 1500 ? Math.max(0, Math.sin((t - 1500) / 140)) * 8 : 0;
    return { x: mix(home.x, TREE.x + 52, k) - hit, y: mix(home.y, TREE.y + 14, k), up: 0, ang: Math.PI, walking: k < 1 };
  }
  if (beat === at("build")) {
    const k = ease(t / 1500);
    return { x: mix(home.x, PLOT.x - 70, k), y: mix(home.y, PLOT.y + 45, k), up: beat === at("build") && t > 3800 ? Math.abs(Math.sin(t / 200)) * 22 : 0, ang: -0.4, walking: k < 1 };
  }
  if (beat >= at("go")) return { ...idle, up: Math.abs(Math.sin(now / 240)) * 14 };
  return idle;
}

export function drawScene(c: CanvasRenderingContext2D, o: SceneInput) {
  const { beat, t, now, w, h, dpr, art } = o;
  c.save();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  sea(c, w, h, now);

  const fit = Math.min(w / 720, h / 640);
  const raftPos = raftAt(beat, t);
  const me = lamb(beat, t, 0, raftPos, now);
  // камера: в начале следит за плотом, после высадки наезжает на поляну
  const landed = beat < at("land") ? 0 : beat > at("land") ? 1 : ease(t / BEATS[at("land")].ms);
  const zoom = fit * mix(0.85, w < 600 ? 1.08 : 1.15, landed);
  const camX = beat === at("sail") ? mix(raftPos.x, -150, ease(t / BEATS[beat].ms)) : mix(-150, -10, landed);
  const camY = beat === at("sail") ? 60 : mix(60, 0, landed);
  // низ экрана занят подписью
  c.translate(w / 2 - camX * zoom, h * 0.4 - camY * zoom);
  c.scale(zoom, zoom);

  island(c, now);

  const items: { y: number; draw: () => void }[] = [];
  const add = (y: number, draw: () => void) => items.push({ y, draw });
  const shake = beat === at("gather") && t > 1500 ? Math.sin(t / 40) * 2.5 * Math.max(0, Math.sin((t - 1500) / 140)) : 0;
  add(TREE.y, () => sprite(c, art.trees[0], TREE.x + shake, TREE.y));
  add(-105, () => sprite(c, art.trees[1], -90, -105));
  add(-95, () => sprite(c, art.trees[2], 240, -10));
  add(75, () => sprite(c, art.trees[1], 225, 75));
  add(120, () => sprite(c, art.bush, -190, 95));
  add(100, () => sprite(c, art.rock, 130, 100));
  add(DOOR.y - 5, () => sprite(c, art.house, DOOR.x, DOOR.y - 5, 0.8));

  if (beat >= at("build")) {
    const k = beat > at("build") ? 1 : clamp01((t - 1500) / 2300);
    add(PLOT.y, () => {
      oval(c, PLOT.x, PLOT.y, 55, 26, "rgba(120,90,50,0.45)");
      if (k <= 0) return;
      c.save();
      c.beginPath();
      c.rect(PLOT.x - 100, PLOT.y + 30 - 170 * k, 200, 170 * k);
      c.clip();
      sprite(c, art.house, PLOT.x, PLOT.y, 0.75);
      c.restore();
      if (k < 1) for (let i = 0; i < 7; i++) oval(c, PLOT.x + Math.sin(i * 2.4 + now / 180) * 60, PLOT.y + 30 - 170 * k + (i % 3) * 8, 9, 7, "rgba(255,246,220,0.8)");
    });
  }

  if (beat === at("sail") || beat === at("land")) add(beat === at("sail") ? me.y - 20 : raftPos.y, () => raft(c, raftPos.x, raftPos.y, now));

  [o.skin, 2, 5].forEach((skin, i) => {
    const p = i ? lamb(beat, t, i, raftPos, now) : me;
    const r = i ? 17 : 21;
    add(p.y + 1, () => {
      oval(c, p.x, p.y + 4, r, r * 0.45, "rgba(0,0,0,0.2)");
      drawCreatureCached(c, skin, p.x, p.y - 14 - p.up, r, p.ang, p.walking ? now / 110 : 0, p.walking ? 1 : 0, 1, dpr * zoom, now / 1000);
    });
  });

  if (beat >= at("elder")) {
    // дед сразу выходит из дома навстречу
    const k = beat > at("elder") ? 1 : ease(t / 1800);
    const x = mix(DOOR.x, ELDER.x, k);
    const y = mix(DOOR.y, ELDER.y, k);
    add(y, () => drawMentor(c, x, y, 1.25, dpr * zoom, now, k < 1, "elder", o.name));
  }

  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());

  if (beat === at("gather")) {
    for (let i = 0; i < 4; i++) {
      const k = (t - 1700 - i * 900) / 900;
      if (k <= 0 || k >= 1) continue;
      c.globalAlpha = 1 - k * k;
      c.font = "800 24px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillStyle = "#fff3c4";
      c.strokeStyle = "#5d3d20";
      c.lineWidth = 4;
      c.strokeText("+1 🪵", TREE.x + 45, TREE.y - 50 - k * 60);
      c.fillText("+1 🪵", TREE.x + 45, TREE.y - 50 - k * 60);
      c.globalAlpha = 1;
    }
  }
  if (beat === at("bag")) {
    c.font = `${44 + Math.sin(now / 180) * 4}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = "#000";
    c.fillText("🎒", me.x, me.y - 65);
  }
  if (beat === at("sword")) {
    const k = (t % 1100) / 1100;
    c.strokeStyle = "#8a96a3";
    c.lineCap = "round";
    c.lineWidth = 6;
    const a = mix(-2.2, 0.9, ease(k * 1.8));
    c.beginPath();
    c.moveTo(me.x + 14, me.y - 16);
    c.lineTo(me.x + 14 + Math.cos(a) * 42, me.y - 16 + Math.sin(a) * 42);
    c.stroke();
    if (k < 0.6) {
      c.strokeStyle = `rgba(255,255,255,${1 - k / 0.6})`;
      c.lineWidth = 8;
      c.beginPath();
      c.arc(me.x + 14, me.y - 16, 38, -2.2, a);
      c.stroke();
    }
  }
  c.restore();
}
