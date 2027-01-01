/** Зимний слой рендерера: всё, что сезон добавляет в кадр. Без сезона не создаёт ни кэшей, ни предметов. */
import { ISO_X, ISO_Y, SITES, SOLID_RADIUS, TERRITORIES, inWater, insideRects } from "../kingdomMap";
import type { Layer, Sprite, IslandWinter } from "../kingdomSprites";
import type { KingdomWorld, PlayerView } from "../kingdomWorld";
import { PLAZA_R, ROUTE_COLORS, SLED_BASES, SNOWMAN_PARTS, TREE, TREE_DONE, TREE_LADDER, TREE_SCALE, VALLEY, heightAt } from "./config";
import * as resort from "./resort";
import { FestiveView } from "./festiveView";
import { CORNERS, Plaza, post } from "./plaza";
import * as scene from "./scene";
import { winterFence } from "./fence";
import { drawCamp, drawFireTint } from "../kingdomCamp";
import { hedge } from "./hedge";
import { treeCard } from "./state";
import { Snowfall, Tracks, drawFloes, garlandPoints, noise, snowLayer, snowSprite } from "./snow";

export interface WinterHost {
  c: CanvasRenderingContext2D;
  zoom: number;
  W: number;
  H: number;
  camSx: number;
  camSy: number;
  now(): number;
  pt(x: number, y: number): { X: number; Y: number };
  layer(L: Layer): void;
  sprite(s: Sprite, x: number, y: number, scale: number): void;
  glow(x: number, y: number, r: number, rgb: string, a: number): void;
  lights: (() => void)[];
  trees: Sprite[];
}

export interface WinterQuality {
  flakes: number;
}

type Item = { kind: "guest" | "post" | "ladder" | "tree" | "decor" | "man" | "sled" | "prop" | "ghost" | "stall" | "sleigh"; i: number; x: number; y: number };

/** Сколько падает срубленная ель, мс. */
const FALL_MS = 1100;

/** Сколько длится волна зажжения, мс. */
export const LIGHT_UP_MS = 9000;

/** Вся сценка зажжения, мс. */
export const SHOW_MS = 19_000;
const GUESTS = 9;
function guestSpot(i: number, age: number): [number, number] {
  const a = 0.15 + (i / (GUESTS - 1)) * 1.45;
  const k = Math.min(1, age / 6000);
  const r = 340 - 170 * k + (i % 3) * 24;
  return [TREE.x + Math.cos(a) * r, TREE.y + Math.sin(a) * r];
}

export class WinterView {
  private sprites = new WeakMap<Sprite, Sprite>();
  private icy = new WeakSet<Sprite>();
  private garlands = new WeakMap<Sprite, [number, number][]>();
  private valley = new scene.ValleyTiles();
  /** Как движется каждая овечка: для наклона на поворотах и брызг при резком торможении. */
  private motion: ({ x: number; y: number; ang: number; at: number; speed: number; lean: number; burst: number } | undefined)[] = [];
  private bursts: { x: number; y: number; born: number }[] = [];
  private festive = new FestiveView();
  private layers = new WeakMap<Layer, Layer>();
  private tree = new scene.TreeCache();
  private hedgeLights: ([number, number][] | undefined)[] = [];
  private plaza = new Plaza();
  private snowfall = new Snowfall();
  readonly tracks = new Tracks();
  private items: Item[] = [];
  private env!: scene.Env;

  constructor(private host: WinterHost) {}

  private world: KingdomWorld | null = null;

  begin(world: KingdomWorld, now: number) {
    this.world = world;
    const h = this.host;
    this.env = {
      c: h.c,
      z: h.zoom,
      now,
      night: world.nightK,
      glow: (x, y, r, rgb, a) => h.lights.push(() => h.glow(x, y, r, rgb, a)),
    };
    if (!world.winter.on("valley")) this.valley.clear();
  }

  /** Освободить крупные холсты, когда рендерер больше не нужен. */
  dispose() {
    this.valley.clear();
    this.plaza.free();
  }

  /** Заснеженная копия спрайта (кэш на время жизни исходного). */
  snowy(s: Sprite): Sprite {
    let out = this.sprites.get(s);
    if (!out) this.sprites.set(s, (out = snowSprite(s, this.icy.has(s))));
    return out;
  }

  /** Постройки: с сосульками. */
  buildings(list: Sprite[]) {
    for (const s of list) this.icy.add(s);
  }

  /** Мосты и причалы: заснеженная копия слоя (оригинал остаётся для лета). */
  structure(L: Layer): Layer {
    let out = this.layers.get(L);
    if (!out) this.layers.set(L, (out = { ...L, cv: snowSprite({ cv: L.cv, ax: 0, ay: 0, k: 1 }).cv }));
    return out;
  }

  island(territory: number, festive: boolean): IslandWinter {
    const lights = (this.hedgeLights[territory] = [] as [number, number][]);
    return {
      ground: (L) => void snowLayer(L, TERRITORIES[territory].rect, territory * 101 + 7),
      fence: festive ? (g, runs) => hedge(g, runs, lights) : winterFence,
    };
  }

  /** Ночной свет гирлянд на праздничной ограде: по одному пятну на пролёт, только в кадре. */
  private hedgeGlow(world: KingdomWorld, now: number) {
    const e = this.env;
    if (e.night <= 0.1 || !world.winter.on("festive")) return;
    const h = this.host;
    const z = h.zoom;
    for (let t = 0; t < this.hedgeLights.length; t++) {
      const list = this.hedgeLights[t];
      if (!list || !world.territoryOpen(t)) continue;
      for (let i = 0; i < list.length; i++) {
        const X = (list[i][0] - h.camSx) * z + h.W / 2;
        const Y = (list[i][1] - h.camSy) * z + h.H / 2;
        if (X < -60 || Y < -60 || X > h.W + 60 || Y > h.H + 60) continue;
        e.glow(X, Y, 34 * z, "255,188,92", (0.34 + 0.08 * Math.sin(now / 520 + i * 1.9)) * e.night);
      }
    }
  }

  /** То, что лежит на земле: долина, льдины, следы. */
  ground(world: KingdomWorld, now: number) {
    const h = this.host;
    const w = world.winter;
    if (w.on("valley")) {
      const half = h.W / 2 / h.zoom;
      const tall = h.H / 2 / h.zoom;
      this.valley.draw({ x0: h.camSx - half, x1: h.camSx + half, y0: h.camSy - tall, y1: h.camSy + tall }, (L) => h.layer(L));
    }
    if (w.on("tree")) this.plaza.ground(h.c, h.pt, h.zoom, h.W, h.H, (id) => !!world.sites[id]?.built);
    else this.plaza.free();
    if (!w.on("look")) return;
    drawFloes(h.c, h.pt, h.zoom, h.W, h.H, TERRITORIES.filter((_, i) => world.territoryOpen(i)).map((t) => t.rect), now);
    for (const p of world.players) {
      if (!p || !p.online || p.flying) continue;
      const sled = w.sledOf(p.slot);
      if (!w.festive.rides(p.slot)) this.tracks.step(p.slot, p.x, p.y, sled >= 0 ? 2 : w.ski(p.slot) ? 1 : 0, now);
      this.move(world, p, now);
    }
    // полозья пассажирских саней (третий «ездок» после двух овечек)
    const sleigh = w.on("sleigh") ? w.festive.sleigh : null;
    if (sleigh) this.tracks.step(2, sleigh.x, sleigh.y, 2, now);
    this.tracks.draw(h.c, h.pt, h.zoom, h.W, h.H, now);
    this.nextGate(world, now);
  }

  private move(world: KingdomWorld, p: PlayerView, now: number) {
    const m = (this.motion[p.slot] ??= { x: p.x, y: p.y, ang: p.ang, at: now, speed: 0, lean: 0, burst: 0 });
    const dt = (now - m.at) / 1000;
    if (dt <= 0) return;
    const speed = Math.min(400, Math.hypot(p.x - m.x, p.y - m.y) / dt);
    const turn = Math.atan2(Math.sin(p.ang - m.ang), Math.cos(p.ang - m.ang)) / dt;
    const ski = world.winter.ski(p.slot) && p.moving;
    // наклон внутрь поворота, по экранной горизонтали
    const goal = ski ? Math.cos(screenDir(p.ang + (Math.sign(turn) * Math.PI) / 2)) * Math.min(0.3, Math.abs(turn) * 0.09) * Math.min(1, speed / 180) : 0;
    m.lean += (goal - m.lean) * Math.min(1, dt * 7);
    const braked = p.slot === world.you && now - world.winter.brakeAt < 120;
    if (ski && speed > 110 && (braked || Math.abs(turn) > 3.4) && now - m.burst > 110) {
      m.burst = now;
      this.bursts.push({ x: p.x, y: p.y, born: now });
    }
    m.speed += (speed - m.speed) * Math.min(1, dt * 10);
    m.x = p.x;
    m.y = p.y;
    m.ang = p.ang;
    m.at = now;
  }

  /** Наклон овечки на лыжах, радианы. */
  lean(world: KingdomWorld, p: PlayerView): number {
    return world.winter.ski(p.slot) ? (this.motion[p.slot]?.lean ?? 0) : 0;
  }

  /** Куда ехать дальше: кольцо на следующих воротах своего заезда. */
  private nextGate(world: KingdomWorld, now: number) {
    const run = world.me ? world.winter.run(world.you, now) : null;
    if (!run || !world.winter.on("valley")) return;
    const h = this.host;
    const c = h.c;
    const z = h.zoom;
    const { X, Y } = h.pt(run.gate[0], run.gate[1]);
    const pulse = (now % 900) / 900;
    c.strokeStyle = ROUTE_COLORS[run.route];
    c.lineWidth = 4 * z;
    for (const k of [1, 1 + pulse * 0.6]) {
      c.globalAlpha = k === 1 ? 0.9 : 1 - pulse;
      c.beginPath();
      c.ellipse(X, Y, 44 * k * z, 22 * k * z, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** Камера торжественного зажжения: медленно отъезжает от ели. */
  camera(world: KingdomWorld, now: number) {
    const w = world.winter;
    if (!w.showAt) return null;
    const age = now - w.showAt;
    if (age > SHOW_MS || !w.on("tree")) {
      w.showAt = 0;
      return null;
    }
    const k = Math.min(1, age / (LIGHT_UP_MS + 2000));
    const ease = k * k * (3 - 2 * k);
    return { sx: (TREE.x - TREE.y) * ISO_X, sy: (TREE.x + TREE.y) * ISO_Y - (110 - 30 * ease) * TREE_SCALE, zoom: 1.5 - 0.7 * ease };
  }

  /** Радостные прыжки у ели во время зажжения. */
  private cheer(world: KingdomWorld, p: PlayerView, now: number) {
    const w = world.winter;
    if (!w.showAt || now - w.showAt < LIGHT_UP_MS) return 0;
    return Math.abs(Math.sin(now / 190 + p.slot * 1.7)) * 16;
  }

  /** Добавить предметы в общий список сортировки по глубине. */
  collect(world: KingdomWorld, add: (depth: number, index: number) => void) {
    const w = world.winter;
    const h = this.host;
    this.items.length = 0;
    const push = (kind: Item["kind"], i: number, x: number, y: number, depth = x + y, margin = 200) => {
      const p = h.pt(x, y);
      if (p.X < -margin || p.Y < -margin || p.X > h.W + margin || p.Y > h.H + margin * 2.6) return;
      add(depth, this.items.push({ kind, i, x, y }) - 1);
    };
    this.festive.collect(world, (kind, i, x, y, depth) => push(kind, i, x, y, depth));
    // жители сходятся посмотреть на огни
    if (w.showAt) for (let i = 0; i < GUESTS; i++) {
      const [x, y] = guestSpot(i, h.now() - w.showAt);
      push("guest", i, x, y);
    }
    if (w.on("tree")) {
      CORNERS.forEach(([x, y], i) => push("post", i, x, y));
      push("tree", 0, TREE.x, TREE.y, TREE.x + TREE.y, 480);
      if (w.tree.stage >= TREE_LADDER - 1) push("ladder", 0, TREE.ladder[0], TREE.ladder[1], TREE.ladder[0] + TREE.ladder[1]);
    }
    w.decor.forEach((d, i) => w.on("decor") && push("decor", i, d[2], d[3]));
    w.men.forEach((m, i) => w.on("snowmen") && push("man", i, m[1], m[2]));
    const me = world.me;
    if (w.placing && me && w.on("snowmen")) push("ghost", 0, me.x + Math.cos(me.ang) * 70, me.y + Math.sin(me.ang) * 70);
    if (w.on("valley")) {
      // лес долины - сотни предметов: далёкие отсекаются по заранее посчитанной точке, без расчёта рельефа каждый кадр
      const spots = propSpots();
      const halfW = (h.W / 2 + 260) / h.zoom;
      const halfH = h.H / 2 / h.zoom;
      const top = h.camSy - halfH - 260 / h.zoom;
      const bottom = h.camSy + halfH + 676 / h.zoom;
      for (let i = 0; i < scene.PROPS.length; i++) {
        if (Math.abs(spots[i * 2] - h.camSx) > halfW || spots[i * 2 + 1] < top || spots[i * 2 + 1] > bottom) continue;
        const p = scene.PROPS[i];
        add(p.x + p.y, this.items.push({ kind: "prop", i, x: p.x, y: p.y }) - 1);
      }
      if (w.on("rides")) {
        SLED_BASES.forEach(([x, y], i) => {
          const rider = w.sleds[i]?.[0] ?? -1;
          const p = rider >= 0 ? world.players[rider] : null;
          const sx = p ? p.x : x;
          const sy = p ? p.y : y;
          push("sled", i, sx, sy, sx + sy + 1);
        });
      }
    }
  }

  draw(world: KingdomWorld, index: number) {
    const it = this.items[index];
    const h = this.host;
    const w = world.winter;
    const e = this.env;
    const z = h.zoom;
    const { X, Y } = h.pt(it.x, it.y);
    switch (it.kind) {
      case "guest":
        scene.guest(h.c, X, Y, z, it.i, e.now, w.showAt ? e.now - w.showAt > LIGHT_UP_MS : false);
        break;
      case "post":
        post(e, X, Y, it.i);
        break;
      case "tree": {
        const t = w.tree;
        const big = z * TREE_SCALE;
        const show = w.showAt ? (e.now - w.showAt) / LIGHT_UP_MS : 1;
        this.tree.draw(h.c, X, Y, big, t, e.now);
        const lit = w.on("festive") && this.tree.shown >= TREE_LADDER ? Math.max(0, Math.min(1, show)) : 0;
        if (lit > 0) scene.treeLights({ ...e, z: big }, X, Y, this.tree.shown, lit);
        else if (t.stage >= TREE_DONE) e.glow(X, Y - (scene.TREE_H + 6) * big, 30 * big, "255,220,110", 0.4);
        break;
      }
      case "ladder": {
        const k = Math.min(1, this.tree.shown - (TREE_LADDER - 1));
        if (k > 0) scene.ladder(h.c, X, Y, z * TREE_SCALE, k);
        break;
      }
      case "decor": {
        const d = w.decor[it.i];
        if (d) scene.decorItem(e, d[1], X, Y, d[0]);
        break;
      }
      case "man": {
        const m = w.men[it.i];
        if (!m) break;
        // начатый, но ещё без первого кома: горка снега
        if (m[3] < 1) scene.puff(h.c, X, Y - 4 * z, z, 0.15, 14 * z);
        scene.snowman(h.c, X, Y, z, m[3], m[4]);
        this.festive.extras(e, X, Y, m[5] ?? 0);
        const age = e.now - (w.grownAt.get(m[0]) ?? -1e9);
        if (age < 600) scene.puff(h.c, X, Y - (16 + Math.min(m[3], 3) * 14) * z, z, age / 600, 24 * z);
        break;
      }
      case "ghost": {
        const c = h.c;
        const ok = spotLooksFree(world, it.x, it.y);
        c.save();
        c.globalAlpha = 0.45;
        scene.snowman(c, X, Y, z, SNOWMAN_PARTS, 1);
        c.restore();
        c.strokeStyle = ok ? "#5fd08f" : "#e5484d";
        c.lineWidth = 3 * z;
        c.beginPath();
        c.ellipse(X, Y + 2 * z, 30 * z, 14 * z, 0, 0, Math.PI * 2);
        c.stroke();
        break;
      }
      case "sled": {
        const rider = w.sleds[it.i]?.[0] ?? -1;
        const p = rider >= 0 ? world.players[rider] : null;
        const dir = p ? screenDir(p.ang) : 0.5;
        if (p && w.sleds[it.i][1] === 3 && p.moving) scene.spray(h.c, X, Y, z, dir, 1, e.now);
        scene.sled(h.c, X, Y, z, dir, it.i);
        break;
      }
      case "stall":
      case "sleigh":
        this.festive.draw(e, world, it.kind, it.i, X, Y, h.pt, world.marketOpen(performance.now()));
        break;
      case "prop": {
        this.prop(scene.PROPS[it.i], X, Y, it.i);
        break;
      }
    }
  }

  private prop(p: scene.Prop, X: number, Y: number, i: number) {
    const h = this.host;
    const e = this.env;
    const z = h.zoom;
    const c = h.c;
    switch (p.kind) {
      case "fir":
        this.fir(p, X, Y);
        break;
      case "lantern":
        scene.lantern(e, X, Y, p.v);
        break;
      case "cabin":
        scene.cabin(e, X, Y);
        break;
      case "lodge":
        scene.cabin({ ...e, z: z * 1.35 }, X, Y);
        break;
      case "man":
        scene.snowman(c, X, Y, z, 6, p.v);
        break;
      case "rail":
        scene.rail(c, X, Y, z);
        break;
      case "bench":
        resort.bench(c, X, Y, z, p.v);
        break;
      case "rack":
        resort.rack(c, X, Y, z);
        break;
      case "arch":
        resort.arch(c, X, Y, z, p.v);
        break;
      case "sign":
        resort.sign(c, X, Y, z, p.v);
        break;
      case "festoon":
        scene.decorItem(e, p.v % 3 === 1 ? 4 : 0, X, Y, p.v);
        break;
      case "fire": {
        // тот же живой огонь, что у походного костра королевства: дрова, пламя, искры и дым
        const big = p.v === 2;
        drawCamp(c, X, Y, z * (big ? 1.6 : 1.05), { id: i, lit: true, fuelK: 1, pot: false, cooking: 0, recipe: -1, progress: 0, ready: "", doneAge: -1, outAge: 0, night: e.night, now: e.now });
        const flicker = 0.9 + 0.07 * Math.sin(e.now / 83 + i) + 0.05 * Math.sin(e.now / 47);
        e.glow(X, Y - 20 * z, (big ? 200 : 120) * z * flicker, "255,150,60", (0.16 + 0.42 * e.night) * flicker);
        break;
      }
    }
  }

  /** Ель долины: целая, дрожащая от удара, падающая или пень. Закрывшая овечку - плавно прозрачнеет. */
  private fir(p: scene.Prop, X: number, Y: number) {
    const w = this.world!.winter;
    const e = this.env;
    const z = this.host.zoom;
    const c = this.host.c;
    const i = p.fir ?? -1;
    const size = p.size ?? 1;
    const tree = { x: p.x, y: p.y, v: p.v, size };
    const fell = w.firFell.get(i);
    const age = fell === undefined ? Infinity : e.now - fell;
    if (w.firs.get(i) === 0) {
      resort.firStump(c, X, Y, z, size);
      if (age < FALL_MS) {
        const k = age / FALL_MS;
        // ускоряясь, валится в сторону и тает в снежной пыли
        c.save();
        c.translate(X, Y - 10 * z);
        c.rotate((i % 2 ? 1 : -1) * k * k * 1.5);
        c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
        resort.fir(c, 0, 10 * z, z, tree);
        c.restore();
        if (k > 0.65) scene.puff(c, X + (i % 2 ? 1 : -1) * 90 * size * z, Y, z, (k - 0.65) / 0.35, 40 * z);
      }
      return;
    }
    const alpha = this.fade(i, X, Y, size, p.x + p.y);
    if (alpha < 1) c.globalAlpha = alpha;
    const hit = e.now - (w.firHit.get(i) ?? -1e9);
    if (hit < 260) {
      c.save();
      c.translate(X, Y);
      c.rotate(Math.sin((hit / 260) * Math.PI * 3) * 0.05 * (1 - hit / 260));
      resort.fir(c, 0, 0, z, tree);
      c.restore();
      scene.puff(c, X, Y - 90 * size * z, z, hit / 260, 30 * z);
    } else resort.fir(c, X, Y, z, tree);
    c.globalAlpha = 1;
  }

  private fades = new Map<number, number>();

  private fade(i: number, X: number, Y: number, size: number, depth: number) {
    let covers = false;
    const z = this.host.zoom;
    for (const p of this.world!.players) {
      if (!p?.online || p.x + p.y >= depth) continue;
      const q = this.host.pt(p.x, p.y);
      if (Math.abs(q.X - X) < 48 * size * z && q.Y < Y && q.Y > Y - 190 * size * z) covers = true;
    }
    const was = this.fades.get(i) ?? 1;
    const next = was + ((covers ? 0.4 : 1) - was) * 0.14;
    if (next > 0.99) this.fades.delete(i);
    else this.fades.set(i, next);
    return next > 0.99 ? 1 : next;
  }

  /** Гирлянда по кромке крыши готового здания. */
  garland(spr: Sprite, x: number, y: number, seed: number) {
    let points = this.garlands.get(spr);
    if (!points) this.garlands.set(spr, (points = garlandPoints(spr)));
    if (points.length < 2) return;
    const h = this.host;
    const c = h.c;
    const z = h.zoom;
    const e = this.env;
    const { X, Y } = h.pt(x, y);
    if (X < -160 || Y < -220 || X > h.W + 160 || Y > h.H + 220) return;
    c.strokeStyle = "#2a7049";
    c.lineWidth = 3 * z;
    c.beginPath();
    points.forEach(([dx, dy], i) => {
      if (!i) return c.moveTo(X + dx * z, Y + dy * z);
      const [px, py] = points![i - 1];
      c.quadraticCurveTo(X + ((px + dx) / 2) * z, Y + (Math.max(py, dy) + 7) * z, X + dx * z, Y + dy * z);
    });
    c.stroke();
    points.forEach(([dx, dy], i) => {
      const color = ["255,214,90", "255,110,100", "120,190,255"][(i + seed) % 3];
      const bx = X + dx * z;
      const by = Y + (dy + 2) * z;
      c.fillStyle = `rgb(${color})`;
      c.beginPath();
      c.arc(bx, by, 2.4 * z, 0, Math.PI * 2);
      c.fill();
      if (e.night > 0.1) e.glow(bx, by, (8 + 2 * Math.sin(e.now / 340 + i + seed)) * z, color, 0.55 * e.night);
    });
  }

  /** Подъём овечки на лестнице или санях, экранные единицы. */
  lift(world: KingdomWorld, p: PlayerView, now: number): number {
    const w = world.winter;
    const cheer = this.cheer(world, p, now);
    if (w.sledOf(p.slot) >= 0) return 13;
    if (w.festive.rides(p.slot)) return 20;
    const k = w.climb(p.slot, now);
    if (k <= 0) {
      // получила снежком - смешно подпрыгивает; лепит - приседает и выпрямляется
      const hit = now - w.hitAt[p.slot];
      if (hit < 700) return cheer + Math.abs(Math.sin((hit / 700) * Math.PI * 3)) * 14 * (1 - hit / 700);
      if (w.building(p.slot) || now - w.madeAt[p.slot] < 600) return cheer - Math.abs(Math.sin(now / 150)) * 4;
      return cheer;
    }
    const low = Math.floor(k);
    const a = scene.LADDER_LIFT[low] ?? 0;
    const b = scene.LADDER_LIFT[low + 1] ?? a;
    // ступеньки: лёгкое покачивание во время перехода
    return (a + (b - a) * (k - low)) * TREE_SCALE + Math.abs(Math.sin((k - low) * Math.PI * 4)) * 4;
  }

  /** Сдвиг вбок вслед за наклоном лестницы, экранные единицы. */
  ladderShift(world: KingdomWorld, p: PlayerView, now: number): number {
    const k = world.winter.climb(p.slot, now);
    if (k <= 0) return 0;
    const low = Math.floor(k);
    const a = scene.LADDER_LIFT[low] ?? 0;
    const b = scene.LADDER_LIFT[low + 1] ?? a;
    return scene.ladderLean(a + (b - a) * (k - low)) * TREE_SCALE;
  }

  /** Лыжи под овечкой. */
  under(world: KingdomWorld, p: PlayerView, X: number, Y: number) {
    if (!world.winter.ski(p.slot)) return;
    const { c, z, now } = this.env;
    const dir = screenDir(p.ang);
    if (p.moving) scene.spray(c, X, Y + 9 * z, z, dir, 0.6, now);
    scene.skis(c, X, Y, z, dir, p.moving, p.phase, world.winter.festive.paintedSkis(p.slot));
  }

  /** То, что овечка несёт, и попадание снежком. */
  over(world: KingdomWorld, p: PlayerView, X: number, Y: number, r: number) {
    const w = world.winter;
    const { c, z, now, night } = this.env;
    // отсвет костра долины на овечке с той стороны, где огонь
    if (w.on("valley") && p.x < VALLEY.rect.x1) for (const f of resort.FIRES) {
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d > 220) continue;
      const at = this.host.pt(f.x, f.y);
      drawFireTint(c, X, Y, r, at.X - X, at.Y - Y, (1 - d / 220) * (0.45 + 0.55 * night) * (0.9 + 0.1 * Math.sin(now / 80)));
    }
    const [held, variant] = w.held(p.slot);
    this.festive.over(this.env, world, p, X, Y, r);
    if (held === 1) scene.ornament(c, X + r * 0.95, Y - r * 0.35, 8 * z, variant);
    if (w.holding(p.slot)) scene.snowball(c, X + r * 0.95, Y - r * 0.1, 7 * z);
    const made = now - w.madeAt[p.slot];
    if (made < 600) {
      scene.snowball(c, X + r * 0.8, Y + r * 0.45, (2 + (made / 600) * 6) * z);
      scene.puff(c, X + r * 0.8, Y + r * 0.45, z, made / 600, 14 * z);
    }
    if (w.building(p.slot)) {
      // катает ком перед собой
      const dir = screenDir(p.ang);
      const roll = Math.sin(now / 140) * 7;
      const bx = X + Math.cos(dir) * (r + roll * z);
      const by = Y + r * 0.6 + Math.sin(dir) * r * 0.4;
      scene.snowball(c, bx, by, 9 * z);
      scene.puff(c, bx, by, z, (now % 450) / 450, 16 * z);
    }
    const hit = now - w.hitAt[p.slot];
    if (hit < 900) {
      // искры над головой
      for (let i = 0; i < 3; i++) {
        const a = now / 150 + (i * Math.PI * 2) / 3;
        scene.star(c, X + Math.cos(a) * r * 0.8, Y - r * 1.6 + Math.sin(a) * r * 0.25, 4 * z);
      }
    }
  }

  /** Ресурсы летят дугой от овечки к тому месту ели, где сейчас работают. */
  private flights(world: KingdomWorld, now: number) {
    const w = world.winter;
    if (!w.flights.length) return;
    const h = this.host;
    const z = h.zoom;
    const end = h.pt(TREE.x, TREE.y);
    const ty = end.Y - scene.workHeight(w.tree.stage) * TREE_SCALE * z;
    for (let i = w.flights.length - 1; i >= 0; i--) {
      const f = w.flights[i];
      const k = (now - f.born) / 700;
      if (k >= 1.35) w.flights.splice(i, 1);
      else if (k >= 1) scene.puff(h.c, end.X, ty, z, (k - 1) / 0.35, 12 * z);
      else if (k > 0) {
        const from = h.pt(f.x, f.y);
        const x = from.X + (end.X - from.X) * k;
        const y = from.Y - 30 * z + (ty - from.Y + 30 * z) * k - Math.sin(k * Math.PI) * 70 * z;
        scene.resource(h.c, x, y, 8 * z, f.code, k * 5);
      }
    }
  }

  /** Табличка над стройкой: какая часть строится и сколько на неё сдано. */
  private sign(world: KingdomWorld) {
    const w = world.winter;
    const me = world.me;
    const t = w.tree;
    if (!w.sign || !me || w.showAt || !w.on("tree") || t.stage >= TREE_DONE || world.myZone >= 0 || Math.hypot(me.x - TREE.x, me.y - TREE.y) > 520) return;
    const h = this.host;
    const c = h.c;
    const base = h.pt(TREE.x, TREE.y);
    const title = w.sign.title(t.stage);
    const needs = treeCard(t).needs.map(([code, have, need]) => ({ code, text: `${w.sign!.res(code)} ${have}/${need}`, done: have >= need, width: 0 }));
    c.save();
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.font = "600 12px system-ui, sans-serif";
    for (const n of needs) n.width = c.measureText(n.text).width + 24;
    const row = needs.reduce((sum, n) => sum + n.width, 0);
    c.font = "700 13px system-ui, sans-serif";
    const wide = Math.max(row, c.measureText(title).width) + 20;
    const x = Math.max(6 + wide / 2, Math.min(h.W - 6 - wide / 2, base.X));
    const y = Math.max(64, base.Y - (Math.max(110, scene.workHeight(t.stage)) + 66) * TREE_SCALE * h.zoom);
    c.fillStyle = "rgba(22,40,64,0.84)";
    c.beginPath();
    c.roundRect(x - wide / 2, y - 24, wide, 48, 10);
    c.fill();
    c.fillStyle = "#ffffff";
    c.textAlign = "center";
    c.fillText(title, x, y - 11);
    c.textAlign = "left";
    c.font = "600 12px system-ui, sans-serif";
    let at = x - row / 2;
    for (const n of needs) {
      scene.resource(c, at + 8, y + 10, 6, n.code, 0);
      c.fillStyle = n.done ? "#8fe3a8" : "#ffe9b0";
      c.fillText(n.text, at + 18, y + 10);
      at += n.width;
    }
    c.restore();
  }

  /** Летящие снежки и брызги в местах попадания. */
  balls(world: KingdomWorld, now: number) {
    this.flights(world, now);
    const w = world.winter;
    const c = this.host.c;
    const z = this.host.zoom;
    // здесь, а не в ground(): список огней кадра очищается уже после слоя земли
    this.hedgeGlow(world, now);
    for (let i = w.balls.length - 1; i >= 0; i--) {
      const b = w.balls[i];
      const k = (now - b.born) / b.ms;
      if (k >= 1) {
        if (b.to >= 0) w.hitAt[b.to] = now;
        w.splashes.push({ x: b.x1, y: b.y1, born: now });
        w.balls.splice(i, 1);
        continue;
      }
      const a = this.host.pt(b.x0, b.y0);
      const e = this.host.pt(b.x1, b.y1);
      const x = a.X + (e.X - a.X) * k;
      const ground = a.Y + (e.Y - a.Y) * k;
      const y = ground - (22 + Math.sin(k * Math.PI) * 55) * z;
      c.fillStyle = "rgba(40,70,110,0.25)";
      c.beginPath();
      c.ellipse(x, ground, 6 * z, 2.6 * z, 0, 0, Math.PI * 2);
      c.fill();
      scene.snowball(c, x, y, 6 * z);
    }
    for (let i = w.splashes.length - 1; i >= 0; i--) {
      const s = w.splashes[i];
      const k = (now - s.born) / 500;
      if (k >= 1) {
        w.splashes.splice(i, 1);
        continue;
      }
      const p = this.host.pt(s.x, s.y);
      scene.puff(c, p.X, p.Y - 20 * z, z, k, 34 * z);
    }
    this.festive.gifts(this.env, world, this.host.pt);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const s = this.bursts[i];
      const k = (now - s.born) / 420;
      if (k >= 1) {
        this.bursts.splice(i, 1);
        continue;
      }
      const p = this.host.pt(s.x, s.y);
      scene.puff(c, p.X, p.Y + 6 * z, z, k, 30 * z);
    }
  }

  /** Зимний свет и снегопад поверх кадра. */
  sky(world: KingdomWorld, now: number, dt: number, q: WinterQuality) {
    const h = this.host;
    const w = world.winter;
    const c = h.c;
    if (w.on("look")) {
      c.fillStyle = `rgba(150,190,255,${(0.06 + world.nightK * 0.05).toFixed(3)})`;
      c.fillRect(0, 0, h.W, h.H);
    }
    this.festive.sky(c, world, now, h.pt, h.zoom, h.W, h.H);
    // во время зажжения ели снег идёт всегда
    const show = w.showAt > 0;
    if (q.flakes > 0 && (w.on("snowfall") || show)) {
      const area = Math.min(1.4, (h.W * h.H) / 1_000_000);
      this.snowfall.draw(c, h.W, h.H, Math.round(Math.max(60, q.flakes) * area), now, dt, h.camSx, h.camSy);
    } else this.snowfall.clear();
    this.sign(world);
  }

  /** Высота рельефа в точке (экранные единицы): по ней поднимаются овечки, сани и камера. */
  static height(world: KingdomWorld, x: number, y: number) {
    return x < VALLEY.rect.x1 && world.winter.on("valley") ? heightAt(x, y) : 0;
  }
}

let spotCache: Float32Array | null = null;
/** Точки предметов долины в изометрии (с учётом высоты): предметы неподвижны, считаются один раз. */
function propSpots() {
  if (spotCache) return spotCache;
  spotCache = new Float32Array(scene.PROPS.length * 2);
  scene.PROPS.forEach((p, i) => {
    spotCache![i * 2] = (p.x - p.y) * ISO_X;
    spotCache![i * 2 + 1] = (p.x + p.y) * ISO_Y - heightAt(p.x, p.y);
  });
  return spotCache;
}

/** Направление хода на экране. */
export function screenDir(ang: number) {
  return Math.atan2((Math.cos(ang) + Math.sin(ang)) * ISO_Y, (Math.cos(ang) - Math.sin(ang)) * ISO_X);
}

/** Грубая местная проверка для подсветки контура: решает всё равно сервер. */
function spotLooksFree(world: KingdomWorld, x: number, y: number) {
  if (x < VALLEY.rect.x1 && world.winter.on("valley")) return true;
  if (!TERRITORIES.some((t) => world.territoryOpen(t.id) && insideRects(x, y, [t.rect])) || inWater(world.chapter, x, y)) return false;
  if (world.winter.on("tree") && Math.hypot(x - TREE.x, y - TREE.y) < PLAZA_R) return false;
  if (SITES.some((s) => Math.hypot(x - s.x, y - s.y) < (SOLID_RADIUS[s.type] ?? 64) + 16)) return false;
  return !world.map.nodes.some((n) => !n.cleared && Math.hypot(x - n.x, y - n.y) < 40);
}
