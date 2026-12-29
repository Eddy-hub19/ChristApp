/**
 * Сцены на берегу: прибытие и уроки Варнавы на том же острове. Персонажи не телепортируются: каждый кадр
 * задаёт им, куда идти, а камере - куда смотреть, поэтому «Далее» в любой момент даёт плавный переход.
 */
import { playSfx } from "../../../kingdomSound";
import type { BeatId } from "../script";
import { deckSpot, drawSheep, crewItems } from "./crew";
import type { CinematicInput } from "./director";
import { drawElder } from "./elder";
import { floraSprite } from "./flora";
import { bakeIsland, type IslandArt } from "./island";
import { KY, KZ, TAU, clamp01, glow, makeCanvas, mix, random, smooth } from "./iso";
import { BERTH, ISLE, drawLand, type Item } from "./land";
import { burst, drawBackpack, drawBuild, drawDummy, drawInventory, drawStorehouse, drawStuff, drawSword, type Stuff } from "./props";
import { drawGlints, drawSea, type View, type seaArt } from "./sea";
import { drawShip, drawShipShadow, drawWake, frameOf, DECK_Z, type ShipPose } from "./ship";
import { drawCloud, drawGrade, drawGull, type cloudArt } from "./sky";
import { DOOR, PIER, drawDoor } from "./structures";

export interface Arrival {
  x: number;
  y: number;
  zoom: number;
  anchor: number;
  shipX: number;
  shipY: number;
  heading: number;
}

type P = readonly [number, number];

/** Места сценок на острове (координаты от его центра). */
const ELDER_HOME: P = [-292, 180];
const TREE: P = [-192, 196];
const ROCK: P = [-148, 250];
const STORE: P = [-452, 170];
const PLOT: P = [-56, 158];
const DUMMY: P = [-262, 236];
/** Где стоит каждая из трёх овечек, когда все слушают. */
const LISTEN: readonly P[] = [[-350, 198], [-390, 180], [-392, 220]];
/** Прогулка в уроке ходьбы. */
const WALK: readonly P[] = [[-350, 198], [-316, 234], [-262, 242], [-228, 214], [-266, 198]];

/** Площадки, которые в детальном участке расчищены под сценки. */
const CLEAR = [[PLOT[0], PLOT[1], 82], [TREE[0], TREE[1] - 20, 62], [ROCK[0], ROCK[1], 50], [STORE[0], STORE[1], 75], [-260, 205, 130]] as const;

const ORDER: readonly BeatId[] = ["sail", "land", "elder", "move", "gather", "bag", "build", "sword", "buttons", "go"];

interface Walker {
  x: number;
  y: number;
  z: number;
  ang: number;
  step: number;
  stride: number;
  /** null - ещё на палубе; 0..1 - в прыжке на причал. */
  jump: number | null;
  ashore: boolean;
  from: P;
}

interface Box {
  x: number;
  y: number;
  /** Сколько мира помещается по ширине и высоте. */
  w: number;
  h: number;
}

/** Мягкий кустик травы с цветами: качается от ветра поверх запечённой земли. */
function tuft(seed: number) {
  const res = 4;
  const { cv, g } = makeCanvas(22 * res, 18 * res);
  g.scale(res, res);
  const r = random(seed);
  g.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const x = 6 + r() * 10;
    g.strokeStyle = ["#3f8a3c", "#63a844", "#9ccc52"][i % 3];
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x, 17);
    g.quadraticCurveTo(x, 11, x + (r() - 0.5) * 11, 4 + r() * 8);
    g.stroke();
  }
  if (seed % 3) {
    for (let i = 0; i < 3; i++) {
      const x = 5 + r() * 12, y = 4 + r() * 6;
      g.fillStyle = ["#ffffff", "#ffd45c", "#f58fb0"][seed % 3];
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(x + Math.cos((k / 5) * TAU) * 1.5, y + Math.sin((k / 5) * TAU) * 1.2, 1.25, 0, TAU);
        g.fill();
      }
      g.fillStyle = "#f0a81e";
      g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
    }
  }
  return cv;
}

export function createStage(skins: readonly number[], sea: ReturnType<typeof seaArt>, clouds: ReturnType<typeof cloudArt>[]) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const res = small ? 1.9 : 2.6;
  let baking: Generator<void, IslandArt> | undefined;
  let patch: IslandArt | undefined;
  let patchShown = 0;

  const tree = floraSprite("oak", 1, res * 2, 1.15);
  const rock = floraSprite("rock", 0, res * 2, 1.35);
  const tufts = [1, 2, 3, 4, 5, 6].map(tuft);
  const lawn = (() => {
    const r = random(31);
    return Array.from({ length: 80 }, (_, i) => ({ x: -470 + r() * 440, y: 120 + r() * 140, k: i % tufts.length, s: 0.5 + r() * 0.35, p: r() * 6 }));
  })();

  const sheep: Walker[] = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 20, ang: 1.5, step: 0, stride: 0, jump: null, ashore: false, from: [0, 0] }));
  const elder = { x: DOOR.x, y: DOOR.y, ang: 1.6, step: 0, stride: 0, out: false, door: 0, staff: -Math.PI / 2 };
  const bag = { logs: 0, stones: 0, stored: { log: 0, stone: 0 } };
  /** Летящие предметы: из мира в рюкзак и из рюкзака на склад. */
  const flying: { kind: Stuff; from: P; to: () => P; t: number; done: () => void }[] = [];
  let house = 0;
  let pose: ShipPose | undefined;
  /** Камера: центр в спроецированных координатах острова (без ISLE). */
  let cam: { x: number; y: number; zoom: number } | undefined;
  let start: { x: number; y: number; zoom: number; anchor: number } | undefined;
  let anchor = 0;
  let clock = 0;
  let beat: BeatId = "elder";
  let entered = 0;
  let cycle = 0;
  let sent = 0;
  let trail = 0;
  let wobble = 0;
  let dummy = 0;
  let sfx = 0;
  let flightAt: number | undefined;

  /** Высота земли или настила под ногами. */
  const floor = (art: IslandArt | undefined, x: number, y: number) => {
    const h = Math.max(0, art?.heightAt(x, y) ?? 20);
    return y > PIER.y - 14 ? mix(h, Math.max(20, h), smooth(PIER.y - 14, PIER.y + 10, y)) : h;
  };
  const on = (art: IslandArt | undefined, x: number, y: number, up = 0): P => [x, y * KY - (floor(art, x, y) + up) * KZ];

  /** Шагает к цели; с причала на землю и обратно - только через его начало. */
  function walk(w: { x: number; y: number; ang: number; step: number; stride: number }, to: P, speed: number, dt: number, face: P | null) {
    let goal = to;
    if (w.y > PIER.y + 8 && to[1] <= PIER.y + 8) goal = [PIER.x, PIER.y];
    const dx = goal[0] - w.x, dy = goal[1] - w.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      const move = Math.min(d, (speed + Math.max(0, d - 160) * 0.9) * dt);
      w.x += (dx / d) * move;
      w.y += (dy / d) * move;
      w.step += move * 0.22;
      w.stride = Math.min(1, w.stride + dt * 7);
      w.ang = turn(w.ang, Math.atan2(dy * KY, dx), dt * 9);
    } else {
      w.stride = Math.max(0, w.stride - dt * 6);
      if (face) w.ang = turn(w.ang, Math.atan2((face[1] - w.y) * KY, face[0] - w.x), dt * 5);
    }
    return Math.hypot(to[0] - w.x, to[1] - w.y);
  }
  const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

  /** Чуть развернуть взгляд к зрителю, чтобы было видно мордочки. */
  const toViewer = (w: P, at: P): P => [at[0], Math.max(at[1], w[1] + Math.abs(at[0] - w[0]) * 0.75)];

  /** Детальный участок печётся по кусочкам - заранее, пока овечки ещё плывут. */
  function prepare(island: IslandArt | undefined, budget: number) {
    if (!island || patch) return;
    baking ??= bakeIsland(res, { base: island, x0: -720, x1: 140, y0: -270, y1: 400, clear: CLEAR });
    const until = performance.now() + budget;
    while (!patch && performance.now() < until) {
      const step = baking.next();
      if (step.done) patch = step.value;
    }
  }

  function draw(c: CanvasRenderingContext2D, o: CinematicInput, island: IslandArt | undefined, from: Arrival) {
    const { w, h, dpr, time, reduced } = o;
    const calm = reduced ? 0 : 1;
    const dt = Math.min(0.05, clock ? Math.max(0, time - clock) : 0.016);
    clock = time;
    const id = o.scene;
    const n = ORDER.indexOf(id);
    const p = reduced ? 1 : o.progress;
    const t = o.shot;

    prepare(island, n > 2 ? 12 : 16);
    if (patch) patchShown = reduced ? 1 : Math.min(1, patchShown + dt * 1.2);

    if (id !== beat) {
      beat = id;
      entered = time;
      cycle = 0;
      sent = 0;
      trail = 0;
      // пропустили урок - его итог всё равно на месте
      if (n > ORDER.indexOf("gather") && bag.logs + bag.stored.log < 4) bag.logs = 5 - bag.stored.log;
      if (n > ORDER.indexOf("gather") && bag.stones + bag.stored.stone < 3) bag.stones = 3 - bag.stored.stone;
    }
    const since = time - entered;

    // ---------- судно ----------
    pose ??= { x: from.shipX, y: from.shipY, heading: from.heading, roll: 0, pitch: 0, heave: 0 };
    const ease = reduced ? 1 : Math.min(1, dt * (n > 2 ? 3 : 1.6));
    pose.x = mix(pose.x, BERTH.x, ease);
    pose.y = mix(pose.y, BERTH.y, ease);
    pose.heading = turn(pose.heading, BERTH.heading, ease);
    pose.roll = Math.sin(time * 1.05) * 0.035 * calm;
    pose.pitch = Math.sin(time * 0.8 + 1.3) * 0.018 * calm;
    pose.heave = Math.sin(time * 1.3) * 2.6 * calm;
    const moored = Math.hypot(pose.x - BERTH.x, pose.y - BERTH.y);

    // ---------- овечки сходят по очереди ----------
    const deck = frameOf(pose);
    sheep.forEach((s, i) => {
      if (s.ashore) return;
      const late = n > ORDER.indexOf("elder");
      if (s.jump === null && moored < 70 && (late || t > 2.3 + i * 0.75 || reduced)) {
        const spot = deckSpot(i);
        const [x, y] = deck.at(spot.u, spot.v, DECK_Z);
        s.from = [x - ISLE.x, y - ISLE.y * KY];
        s.jump = 0;
        s.x = PIER.endX + 8 + i * 4;
        s.y = PIER.endY - 16 - i * 6;
        s.ang = -0.9;
        playSfx("tap");
      }
      if (s.jump !== null) {
        s.jump = reduced ? 1 : s.jump + dt / 0.75;
        if (s.jump >= 1) s.ashore = true;
      }
    });

    // ---------- кто куда идёт ----------
    const goals: P[] = [...LISTEN];
    let elderGoal: P = ELDER_HOME;
    let look: P = [elder.x, elder.y];
    let elderLook: P = [LISTEN[0][0], LISTEN[0][1]];
    let elderSpeed = 80;
    let speed = 100;
    /** Угол посоха: прямо вверх или в сторону того, о чём речь. */
    let pointAt: P | null = null;

    if (id === "move") {
      const k = smooth(0.22, 0.95, p) * (WALK.length - 1);
      trail = Math.max(trail, Math.min(WALK.length - 1, Math.floor(k) + (p > 0.22 ? 1 : 0)));
      goals[0] = WALK[reduced ? 0 : trail];
      speed = 82;
      look = goals[0];
      elderLook = [sheep[0].x, sheep[0].y];
      if (p < 0.3) pointAt = WALK[2];
    } else if (id === "gather") {
      const stone = p > 0.56;
      const goal: P = stone ? ROCK : TREE;
      goals[0] = stone ? [goal[0] - 38, goal[1]] : [goal[0] - 50, goal[1] + 14];
      goals[1] = [goal[0] - 88, goal[1] + (stone ? 10 : 38)];
      goals[2] = [goal[0] - 114, goal[1] + (stone ? -12 : 10)];
      elderGoal = [goal[0] - 70, goal[1] - (stone ? 30 : 24)];
      pointAt = goal;
      elderLook = goal;
      look = goal;
      speed = 130;
    } else if (id === "bag") {
      const carry = p > 0.3;
      goals[0] = carry ? [STORE[0] + 46, STORE[1] + 28] : [-242, 214];
      goals[1] = carry ? [STORE[0] + 82, STORE[1] + 46] : [-284, 236];
      goals[2] = carry ? [STORE[0] + 30, STORE[1] + 56] : [-306, 206];
      elderGoal = carry ? [STORE[0] + 96, STORE[1] + 6] : [-266, 172];
      speed = 160;
      elderSpeed = 140;
      elderLook = carry && p > 0.55 ? STORE : [sheep[0].x, sheep[0].y];
      look = carry ? STORE : [elder.x, elder.y];
      if (carry) pointAt = STORE;
    } else if (id === "build") {
      goals[0] = [PLOT[0] - 56, PLOT[1] + 30];
      goals[1] = [PLOT[0] - 36, PLOT[1] + 62];
      goals[2] = [PLOT[0] + 8, PLOT[1] + 68];
      elderGoal = [PLOT[0] - 80, PLOT[1] - 6];
      pointAt = PLOT;
      elderLook = PLOT;
      look = PLOT;
      speed = 180;
      elderSpeed = 170;
    } else if (id === "sword") {
      goals[0] = [DUMMY[0] - 36, DUMMY[1] - 2];
      goals[1] = [-386, 228];
      goals[2] = [-404, 196];
      elderGoal = [-346, 184];
      elderLook = DUMMY;
      look = DUMMY;
      speed = 140;
      elderSpeed = 130;
    }
    if (id === "elder" && !elder.out && (t > 4.6 || reduced)) elder.out = true;
    if (n > ORDER.indexOf("elder")) elder.out = true;
    elder.door = reduced ? 0 : clamp01(elder.door + (id === "elder" && t > 4.2 && t < 7.5 ? dt * 2.4 : -dt * 1.6));
    if (reduced && elder.out && Math.hypot(elder.x - elderGoal[0], elder.y - elderGoal[1]) > 1) [elder.x, elder.y] = elderGoal;

    if (elder.out) walk(elder, elderGoal, elderSpeed, dt, toViewer([elder.x, elder.y], elderLook));
    const dist = sheep.map((s, i) => {
      if (!s.ashore) return 999;
      if (reduced) [s.x, s.y] = goals[i];
      const d = walk(s, goals[i], speed - i * 6, dt, toViewer([s.x, s.y], i === 0 && id === "move" ? [s.x, s.y + 60] : look));
      s.z = floor(island, s.x, s.y);
      return d;
    });
    const me = sheep[0];
    const arrived = dist[0] < 9;

    // ---------- действия уроков ----------
    let lunge = 0;
    let shake = 0;
    let chips: { at: P; age: number; stone: boolean; seed: number } | undefined;
    if (id === "gather" && arrived && p < 0.98 && !reduced) {
      const stone = p > 0.56;
      cycle += dt * 1.35;
      const q = cycle % 1;
      lunge = Math.sin(clamp01(q / 0.34) * Math.PI) * 14;
      const age = (q - 0.17) / 0.75;
      shake = q > 0.17 && q < 0.5 ? Math.sin((q - 0.17) * 70) * 3 * (1 - (q - 0.17) / 0.33) : 0;
      chips = { at: stone ? on(island, ROCK[0] - 10, ROCK[1], 16) : on(island, TREE[0] - 8, TREE[1], 26), age, stone, seed: Math.floor(cycle) + 3 };
      const hits = Math.floor(cycle + 0.83);
      if (hits > sfx) {
        sfx = hits;
        playSfx("chop");
        const kind: Stuff = stone ? "stone" : "log";
        const have = stone ? bag.stones + bag.stored.stone : bag.logs + bag.stored.log;
        if (have + flying.filter((f) => f.kind === kind).length < (stone ? 3 : 5)) {
          flying.push({
            kind, t: 0,
            from: stone ? on(island, ROCK[0], ROCK[1], 18) : on(island, TREE[0], TREE[1], 62),
            to: () => on(island, me.x - 14, me.y, 30),
            done: () => (stone ? bag.stones++ : bag.logs++),
          });
        }
      }
    } else if (id !== "gather") {
      sfx = 0;
      cycle = id === "sword" ? cycle : 0;
    }
    if (id === "bag" && p > 0.3 && arrived) {
      sent -= dt;
      const kind: Stuff | null = bag.logs > 0 ? "log" : bag.stones > 0 ? "stone" : null;
      if (kind && sent <= 0) {
        sent = 0.24;
        if (kind === "log") bag.logs--;
        else bag.stones--;
        flying.push({ kind, t: 0, from: on(island, me.x, me.y, 30), to: () => on(island, STORE[0], STORE[1], 26), done: () => bag.stored[kind]++ });
        playSfx("tap");
      }
    }
    if (reduced && n >= ORDER.indexOf("bag")) Object.assign(bag, { logs: 0, stones: 0, stored: { log: 5, stone: 3 } });
    for (let i = flying.length - 1; i >= 0; i--) {
      flying[i].t += dt / 0.6;
      if (flying[i].t >= 1) flying.splice(i, 1)[0].done();
    }
    if (n > ORDER.indexOf("build")) house = Math.min(1, house + dt * 0.8);
    else if (id === "build") house = Math.max(house, reduced ? 1 : smooth(0.14, 0.92, p) * (dist[0] < 60 || p > 0.6 ? 1 : 0));

    let swing = 0;
    const armed = id === "sword" && (p > 0.16 || since > 1.6);
    if (armed && arrived) {
      cycle += dt * 0.85;
      const q = cycle % 1;
      swing = q < 0.55 ? smooth(0.08, 0.32, q) : 1 - smooth(0.55, 1, q);
      lunge = Math.sin(clamp01((q - 0.05) / 0.4) * Math.PI) * 12;
      if (q > 0.24 && q < 0.5) {
        wobble = Math.sin((q - 0.24) * 40) * 0.3 * (1 - (q - 0.24) / 0.26);
        chips = { at: on(island, DUMMY[0] - 6, DUMMY[1], 26), age: (q - 0.24) / 0.6, stone: false, seed: Math.floor(cycle) + 11 };
        if (sfx < Math.floor(cycle) + 1) {
          sfx = Math.floor(cycle) + 1;
          playSfx("sword");
        }
      } else wobble *= 0.9;
    } else wobble *= 0.9;

    // ---------- камера ----------
    const free = Math.max(h * 0.45, h - o.bottom);
    const tall = w / h < 0.8;
    const group = (): P => [(sheep[0].x + sheep[1].x + sheep[2].x) / 3, (sheep[0].y + sheep[1].y + sheep[2].y) / 3];
    const around = (x: number, y: number, bw: number, up = 34): Box => {
      const [sx, sy] = on(island, x, y, up);
      return { x: sx, y: sy, w: bw, h: bw * 0.62 };
    };
    const spotsAshore = sheep.every((s) => s.ashore);
    let shot: Box;
    if (id === "elder") {
      const g = spotsAshore ? group() : ([PIER.endX + 10, PIER.endY - 20] as P);
      shot = elder.out ? around((g[0] + elder.x) / 2 + 4, (g[1] + elder.y) / 2, 290) : around(g[0] + 20, g[1], spotsAshore && t > 3.6 ? 390 : 440, 26);
    } else if (id === "move") shot = around(mix(me.x, -270, 0.35), mix(me.y, 205, 0.35), 320);
    else if (id === "gather") shot = around(p > 0.56 ? ROCK[0] - 44 : TREE[0] - 34, p > 0.56 ? ROCK[1] - 16 : TREE[1] + 2, 290, 40);
    else if (id === "bag") shot = p > 0.3 ? around(mix(me.x, STORE[0] + 40, 0.5), mix(me.y, STORE[1] + 20, 0.5), 290) : around(me.x - 34, me.y - 10, 270, 46);
    else if (id === "build") shot = around(PLOT[0] - 26, PLOT[1] + 18, 290, 40);
    else if (id === "sword") shot = around((me.x + DUMMY[0] + elder.x) / 3, DUMMY[1] - 20, 270, 36);
    else if (id === "buttons") shot = around(-310, 185, 470, 56);
    else {
      // прощание: камера медленно поднимается над деревней и открывает остров
      const out = reduced ? 1 : smooth(3, 11, since);
      const near = around(-322, 188, 320, 44), far = around(-170, 20, 1180, 40);
      shot = { x: mix(near.x, far.x, out), y: mix(near.y, far.y, out), w: near.w * Math.pow(far.w / near.w, out), h: near.h * Math.pow(far.h / near.h, out) };
    }
    const zoomTo = Math.min(w / (shot.w * (tall ? 0.8 : 1.1)), free / (shot.h * (tall ? 1.05 : 1.15)));
    const anchorTo = free * 0.56;
    if (!cam || !start) {
      start = { x: from.x - ISLE.x, y: from.y - ISLE.y * KY, zoom: from.zoom || zoomTo, anchor: from.anchor || anchorTo };
      cam = { ...start };
      anchor = start.anchor;
    }
    const flight = reduced ? 1 : clamp01((time - (flightAt ??= time)) / 3.6);
    if (flight < 1) {
      const k = flight * flight * flight * (flight * (flight * 6 - 15) + 10);
      const zoom = Math.exp(mix(Math.log(start.zoom), Math.log(zoomTo), k));
      const slide = Math.abs(zoomTo - start.zoom) > 0.01 ? (1 / zoom - 1 / start.zoom) / (1 / zoomTo - 1 / start.zoom) : k;
      cam = { x: mix(start.x, shot.x, slide), y: mix(start.y, shot.y, slide), zoom };
      anchor = mix(start.anchor, anchorTo, k);
    } else {
      const f = reduced ? 1 : 1 - Math.exp(-dt * 2.3);
      cam.x = mix(cam.x, shot.x, f);
      cam.y = mix(cam.y, shot.y, f);
      cam.zoom = Math.exp(mix(Math.log(cam.zoom), Math.log(zoomTo), f));
      anchor = mix(anchor, anchorTo, f);
    }
    const zoom = cam.zoom;
    const cx = cam.x + ISLE.x, cy = cam.y + ISLE.y * KY;
    const view: View = { x0: cx - w / 2 / zoom, y0: cy - anchor / zoom, x1: cx + w / 2 / zoom, y1: cy + (h - anchor) / zoom, zoom };

    // ---------- мир ----------
    c.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cx * zoom), dpr * (anchor - cy * zoom));
    drawSea(c, sea, view, time);
    const items: Item[] = [];
    const add = (y: number, fn: () => void) => items.push({ y, draw: fn });
    const scale = dpr * zoom;
    if (island) {
      // то, что стоит на площадках
      add(STORE[1], () => at(c, on(island, ...STORE), () => drawStorehouse(c, bag.stored.log, bag.stored.stone)));
      add(PLOT[1] + 20, () => at(c, on(island, ...PLOT), () => drawBuild(c, house, time)));
      add(TREE[1], () => {
        const [x, y] = on(island, ...TREE);
        c.save();
        c.translate(x + (p <= 0.56 && id === "gather" ? shake : 0), y);
        c.transform(1, 0, (Math.sin(time * 1.3) * 0.028 + (id === "gather" && p <= 0.56 ? shake * 0.012 : 0)) * calm, 1, 0, 0);
        c.drawImage(tree.cv, -tree.ax, -tree.ay, tree.w, tree.h);
        c.restore();
      });
      add(ROCK[1], () => {
        const [x, y] = on(island, ...ROCK);
        c.drawImage(rock.cv, x - rock.ax + (p > 0.56 && id === "gather" ? shake : 0), y - rock.ay, rock.w, rock.h);
      });
      // чучело Варнава выставляет только на урок с мечом и потом убирает
      dummy = reduced ? Number(id === "sword") : clamp01(dummy + (id === "sword" ? dt * 2.2 : -dt * 2.6));
      if (dummy > 0) {
        add(DUMMY[1], () => {
          const [x, y] = on(island, ...DUMMY);
          c.save();
          c.globalAlpha = Math.min(1, dummy * 2);
          drawDummy(c, x, y - (1 - dummy) ** 2 * 70, wobble);
          c.restore();
          if (dummy < 1 && id === "sword") glow(c, x, y, 16 + dummy * 24, "255,240,200", 0.8 * (1 - dummy));
        });
      }
      for (const g of lawn) {
        add(g.y, () => {
          const [x, y] = on(island, g.x, g.y);
          if (floor(island, g.x, g.y) < 13) return;
          c.save();
          c.translate(x, y);
          c.transform(1, 0, Math.sin(time * 1.9 + g.p + g.x * 0.03) * 0.16 * calm, 1, 0, 0);
          c.drawImage(tufts[g.k], -11 * g.s, -17 * g.s, 22 * g.s, 18 * g.s);
          c.restore();
        });
      }

      // ---------- овечки ----------
      sheep.forEach((s, i) => {
        if (s.jump === null) return;
        const r = i ? 17 : 19;
        const flightK = s.ashore ? 1 : s.jump;
        add(s.ashore ? s.y + 1 : PIER.endY + 60, () => {
          let [x, y] = on(island, s.x, s.y);
          if (flightK < 1) {
            const k = smooth(0, 1, flightK);
            x = mix(s.from[0], x, k);
            y = mix(s.from[1], y, k) - Math.sin(flightK * Math.PI) * 52;
          }
          const wx = Math.cos(s.ang), wy = Math.sin(s.ang);
          x += wx * (i ? 0 : lunge);
          y += wy * (i ? 0 : lunge) * KY;
          const joy = (id === "elder" && o.speaking) || id === "go" ? Math.max(0, Math.sin(time * 6 + i * 2)) * 9 * calm : 0;
          const learned = id === "build" && house > 0.98 ? Math.abs(Math.sin(time * 5 + i)) * 14 * calm : 0;
          const carried = bag.logs + bag.stones;
          const pack = i === 0 && n >= ORDER.indexOf("gather") && n <= ORDER.indexOf("bag");
          if (pack && wy > -0.1) drawBackpack(c, x - (wx >= 0 ? 1 : -1) * r * 0.86, y - r * 1.15, r * 0.9, carried / 8);
          drawSheep(c, skins[i], x, y, r, s.ang, {
            time: time + i * 2.1,
            hop: joy + learned,
            breath: Math.sin(time * 2.2 + i * 2) * 1.1 * calm,
            step: s.step,
            stride: s.stride,
            wow: id === "elder" && elder.out && t < 7 ? clamp01((t - 5 - i * 0.15) / 1.4) : 0,
            index: i,
            dpr: scale,
          });
          if (pack && wy <= -0.1) drawBackpack(c, x, y - r * 0.95, r * 1.05, carried / 8);
          if (i === 0 && id === "sword" && (p > 0.14 || since > 1.4)) {
            const dir = DUMMY[0] >= s.x ? 1 : -1;
            const a = mix(-1.9, 0.55, swing);
            const angle = dir > 0 ? a : Math.PI - a;
            const hx = x + dir * r * 0.82, hy = y - r * 0.85;
            if (swing > 0.06 && swing < 0.98) {
              c.strokeStyle = `rgba(255,255,255,${0.8 * Math.sin(swing * Math.PI)})`;
              c.lineWidth = 7;
              c.lineCap = "round";
              c.beginPath();
              if (dir > 0) c.arc(hx, hy, r * 1.7, -1.9, angle);
              else c.arc(hx, hy, r * 1.7, angle, Math.PI + 1.9);
              c.stroke();
            }
            const grow = smooth(1.4, 2.1, since);
            drawSword(c, hx, hy, angle, r * 2.1 * (reduced ? 1 : Math.max(0.25, grow)));
            if (grow < 1) glow(c, hx, hy - r, r * 2, "255,236,160", 0.85 * Math.sin(clamp01(grow) * Math.PI));
          }
        });
      });

      // ---------- Варнава ----------
      if (elder.out) {
        add(elder.y + 1, () => {
          const [x, y] = on(island, elder.x, elder.y);
          const talking = o.mouth ?? (o.speaking ? 0.35 + 0.65 * Math.abs(Math.sin(time * 9) * Math.sin(time * 2.3)) : 0);
          const greet = id === "elder" && t > 5.6 ? Math.sin(clamp01((t - 5.6) / 2.6) * Math.PI) : 0;
          const bye = id === "go" ? smooth(0.3, 1, since) : 0;
          let staff = -Math.PI / 2 + Math.sin(time * 1.6) * 0.06 + (o.speaking ? Math.sin(time * 2.7) * 0.16 : 0);
          if (bye) staff = -Math.PI / 2 + Math.sin(time * 5) * 0.42 * bye;
          else if (greet) staff = -Math.PI / 2 + Math.sin(time * 6) * 0.3 * greet;
          else if (pointAt && elder.stride < 0.3) {
            const to = on(island, ...pointAt);
            const aim = Math.atan2(to[1] - 12 - (y - 20), to[0] - x);
            // посох наклоняется к цели, но не ложится на землю
            staff = -Math.PI / 2 + clamp01((Math.abs(aim + Math.PI / 2) - 0.2) / 2) * (Math.cos(aim) >= 0 ? 1.05 : -1.05) + Math.sin(time * 3.2) * 0.1;
          }
          elder.staff = turn(elder.staff, staff, dt * 8);
          drawElder(c, x, y, 23, elder.ang, {
            time,
            breath: Math.sin(time * 1.7) * 1.1 * calm,
            step: elder.step,
            stride: elder.stride,
            talk: talking,
            staff: elder.staff,
            raise: Math.max(greet, bye),
            dpr: scale,
          });
        });
      }
    }

    c.save();
    if (island) {
      drawLand(c, island, view, time, calm, {
        patch,
        alpha: patchShown,
        ground: () => {
          drawDoor(c, Math.max(0, island.heightAt(-300, 70)), elder.door);
          if (id === "move" && p > 0.18) marker(c, on(island, ...WALK[reduced ? 4 : Math.max(1, trail)]), time);
        },
        items,
      });
    }
    c.restore();
    drawGlints(c, view, time);
    drawShipShadow(c, pose, time);
    if (moored > 4) drawWake(c, pose, time, Math.min(1, moored / 200));
    drawShip(c, pose, time, calm, crewItems(c, skins, time, calm, { look: 1, toward: -0.6, wow: 0 }, scale, sheep.map((s) => s.jump !== null)));
    // прыгающие летят поверх судна
    c.save();
    c.translate(ISLE.x, ISLE.y * KY);
    if (sheep.some((s) => !s.ashore && s.jump !== null)) items.filter((i) => i.y === PIER.endY + 60).forEach((i) => i.draw());

    if (chips) burst(c, chips.at[0], chips.at[1], chips.age, chips.seed, chips.stone);
    for (const f of flying) {
      const to = f.to(), k = smooth(0, 1, f.t);
      drawStuff(c, f.kind, mix(f.from[0], to[0], k), mix(f.from[1], to[1], k) - Math.sin(f.t * Math.PI) * 44, 10);
    }
    if (id === "bag" && island) {
      const [x, y] = on(island, me.x, me.y, 58);
      const full = p > 0.3 && arrived && !bag.logs && !bag.stones && !flying.length;
      // табличка одного размера на экране при любом приближении
      if (!full) drawInventory(c, x, y - 4, bag.logs, bag.stones, smooth(0, 0.4, since) * Math.min(1.4, (tall ? 1.4 : 1.8) / zoom), "Georgia, serif");
    }
    // бабочки над лугом
    if (island && calm) {
      for (let i = 0; i < 4; i++) {
        const bx = -360 + i * 78 + Math.sin(time * (0.5 + i * 0.13) + i * 2) * 46;
        const by = 190 + Math.cos(time * (0.7 + i * 0.09) + i) * 34;
        const [x, y] = on(island, bx, by, 26 + Math.sin(time * 2.4 + i) * 9);
        const flap = Math.abs(Math.sin(time * 13 + i * 2));
        c.fillStyle = ["#ffd45c", "#ffffff", "#f58fb0", "#9fd4ff"][i];
        for (const side of [-1, 1]) {
          c.beginPath();
          c.ellipse(x + side * 2.6 * flap, y, 2.8 * flap + 0.4, 2.2, side * 0.5, 0, TAU);
          c.fill();
        }
      }
    }
    c.restore();

    // ---------- небо поверх ----------
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < 2; i++) {
      const loop = (time * (0.032 + i * 0.008) + i * 0.47) % 1;
      const dir = i ? -1 : 1;
      drawGull(c, w * (dir > 0 ? -0.1 + loop * 1.2 : 1.1 - loop * 1.2), h * (0.07 + i * 0.07) + Math.sin(time + i) * 12, Math.max(0.6, Math.min(1.2, w / 1000)), Math.sin(time * 7 + i * 2), dir);
    }
    const sky = 1 - flight;
    if (sky > 0) {
      for (let i = 0; i < 4; i++) {
        drawCloud(c, clouds[i % 3], [-0.02, 1.0, 0.82, 0.12][i] * w + (i % 2 ? 1 : -1) * flight * w * 0.4, [0.1, 0.16, -0.01, -0.04][i] * h, Math.max(260, w * 0.34), 0.62 * sky);
      }
    }
    drawGrade(c, w, h);
  }

  return { draw, prepare };
}

/** Рисует модель, построенную вокруг начала координат, в точке острова. */
function at(c: CanvasRenderingContext2D, [x, y]: P, fn: () => void) {
  c.save();
  c.translate(x, y);
  fn();
  c.restore();
}

/** Куда идти: кольцо и стрелка на тропинке. */
function marker(c: CanvasRenderingContext2D, [x, y]: P, time: number) {
  const k = (time * 0.8) % 1;
  c.strokeStyle = `rgba(255,222,120,${1 - k})`;
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(x, y, 10 + k * 18, (10 + k * 18) * KY, 0, 0, TAU);
  c.stroke();
  glow(c, x, y, 24, "255,226,130", 0.6);
  const up = 46 + Math.sin(time * 4) * 5;
  c.fillStyle = "#ffd54a";
  c.strokeStyle = "#6a3c14";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y - up + 14);
  c.lineTo(x - 10, y - up);
  c.lineTo(x - 4, y - up);
  c.lineTo(x - 4, y - up - 12);
  c.lineTo(x + 4, y - up - 12);
  c.lineTo(x + 4, y - up);
  c.lineTo(x + 10, y - up);
  c.closePath();
  c.stroke();
  c.fill();
}
