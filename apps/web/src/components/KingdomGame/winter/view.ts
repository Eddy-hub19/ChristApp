/** Зимний слой рендерера: всё, что сезон добавляет в кадр. Без сезона не создаёт ни кэшей, ни предметов. */
import { ISO_X, ISO_Y, TERRITORIES } from "../kingdomMap";
import type { Layer, Sprite } from "../kingdomSprites";
import type { KingdomWorld, PlayerView } from "../kingdomWorld";
import { SLED_BASES, TREE, TREE_DONE, TREE_SCALE, VALLEY, heightAt } from "./config";
import { CORNERS, Plaza, post } from "./plaza";
import * as scene from "./scene";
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

type Item = { kind: "guest" | "post" | "ladder" | "tree" | "decor" | "man" | "sled" | "prop"; i: number; x: number; y: number };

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
  private valley: Layer | null = null;
  private layers = new WeakMap<Layer, Layer>();
  private tree = new scene.TreeCache();
  private plaza = new Plaza();
  private snowfall = new Snowfall();
  readonly tracks = new Tracks();
  private items: Item[] = [];
  private env!: scene.Env;

  constructor(private host: WinterHost) {}

  begin(world: KingdomWorld, now: number) {
    const h = this.host;
    this.env = {
      c: h.c,
      z: h.zoom,
      now,
      night: world.nightK,
      glow: (x, y, r, rgb, a) => h.lights.push(() => h.glow(x, y, r, rgb, a)),
    };
    if (!world.winter.on("valley") && this.valley) {
      this.valley.cv.width = this.valley.cv.height = 0;
      this.valley = null;
    }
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

  island(L: Layer, territory: number) {
    snowLayer(L, TERRITORIES[territory].rect, territory * 101 + 7);
  }

  /** То, что лежит на земле: долина, льдины, следы. */
  ground(world: KingdomWorld, now: number) {
    const h = this.host;
    const w = world.winter;
    if (w.on("valley")) h.layer((this.valley ??= scene.valleyLayer()));
    if (w.on("tree")) this.plaza.ground(h.c, h.pt, h.zoom, h.W, h.H, (id) => !!world.sites[id]?.built);
    else this.plaza.free();
    if (!w.on("look")) return;
    drawFloes(h.c, h.pt, h.zoom, h.W, h.H, TERRITORIES.filter((_, i) => world.territoryOpen(i)).map((t) => t.rect), now);
    for (const p of world.players) {
      if (!p || !p.online || p.flying) continue;
      const sled = w.sledOf(p.slot);
      this.tracks.step(p.slot, p.x, p.y, sled >= 0 ? 2 : w.ski(p.slot) ? 1 : 0, now);
    }
    this.tracks.draw(h.c, h.pt, h.zoom, h.W, h.H, now);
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
    // жители сходятся посмотреть на огни
    if (w.showAt) for (let i = 0; i < GUESTS; i++) {
      const [x, y] = guestSpot(i, h.now() - w.showAt);
      push("guest", i, x, y);
    }
    if (w.on("tree")) {
      CORNERS.forEach(([x, y], i) => push("post", i, x, y));
      push("tree", 0, TREE.x, TREE.y, TREE.x + TREE.y, 480);
      if (w.tree.stage >= 3) push("ladder", 0, TREE.ladder[0], TREE.ladder[1], TREE.ladder[0] + TREE.ladder[1]);
    }
    w.decor.forEach((d, i) => w.on("decor") && push("decor", i, d[2], d[3]));
    w.men.forEach((m, i) => w.on("snowmen") && push("man", i, m[1], m[2]));
    if (w.on("valley")) {
      scene.PROPS.forEach((p, i) => push("prop", i, p.x, p.y, p.x + p.y, 260));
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
        const lit = w.on("festive") && t.stage >= 7 ? Math.max(0, Math.min(1, show)) : 0;
        this.tree.draw(h.c, X, Y, big, t, lit);
        if (lit > 0) scene.treeLights({ ...e, z: big }, X, Y, t, lit);
        else if (t.stage >= TREE_DONE) e.glow(X, Y - (scene.TREE_H + 6) * big, 30 * big, "255,220,110", 0.4);
        break;
      }
      case "ladder":
        scene.ladder(h.c, X, Y, z * TREE_SCALE);
        break;
      case "decor": {
        const d = w.decor[it.i];
        if (d) scene.decorItem(e, d[1], X, Y, d[0]);
        break;
      }
      case "man": {
        const m = w.men[it.i];
        if (m) scene.snowman(h.c, X, Y, z, m[3], m[4]);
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
      case "prop": {
        const p = scene.PROPS[it.i];
        if (p.kind === "tree") h.sprite(h.trees[p.v], p.x, p.y, 0.95 + noise(it.i) * 0.3);
        else if (p.kind === "lantern") scene.lantern(e, X, Y, p.v);
        else if (p.kind === "cabin") scene.cabin(e, X, Y);
        else if (p.kind === "man") scene.snowman(h.c, X, Y, z, 6, p.v);
        else scene.rail(h.c, X, Y, z);
        break;
      }
    }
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
    const k = w.climb(p.slot, now);
    if (k <= 0) return cheer;
    const low = Math.floor(k);
    const a = scene.LADDER_LIFT[low] ?? 0;
    const b = scene.LADDER_LIFT[low + 1] ?? a;
    // ступеньки: лёгкое покачивание во время перехода
    return (a + (b - a) * (k - low)) * TREE_SCALE + Math.abs(Math.sin((k - low) * Math.PI * 4)) * 4;
  }

  /** Лыжи под овечкой. */
  under(world: KingdomWorld, p: PlayerView, X: number, Y: number) {
    if (!world.winter.ski(p.slot)) return;
    const { c, z, now } = this.env;
    const dir = screenDir(p.ang);
    if (p.moving) scene.spray(c, X, Y + 9 * z, z, dir, 0.6, now);
    scene.skis(c, X, Y, z, dir, p.moving, p.phase);
  }

  /** То, что овечка несёт, и попадание снежком. */
  over(world: KingdomWorld, p: PlayerView, X: number, Y: number, r: number) {
    const w = world.winter;
    const { c, z, now } = this.env;
    const [held, variant] = w.held(p.slot);
    if (held === 1) scene.ornament(c, X + r * 0.95, Y - r * 0.35, 8 * z, variant);
    else if (held === 2) {
      c.strokeStyle = "#e8c66a";
      c.lineWidth = 4 * z;
      c.beginPath();
      c.arc(X + r * 0.95, Y - r * 0.2, 9 * z, 0, Math.PI * 2);
      c.stroke();
    } else if (held === 3) scene.gift(c, X + r, Y, 10 * z, variant);
    else if (held === 4) scene.star(c, X, Y - r * 1.9, 13 * z);
    const hit = now - w.hitAt[p.slot];
    if (hit < 900) {
      c.fillStyle = `rgba(255,255,255,${(1 - hit / 900).toFixed(2)})`;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const d = r * (0.5 + hit / 500);
        c.beginPath();
        c.arc(X + Math.cos(a) * d, Y - r * 0.3 + Math.sin(a) * d * 0.7 + hit / 40, (2 + noise(i) * 3) * z, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  /** Летящие снежки. */
  balls(world: KingdomWorld, now: number) {
    const w = world.winter;
    const c = this.host.c;
    const z = this.host.zoom;
    for (let i = w.balls.length - 1; i >= 0; i--) {
      const b = w.balls[i];
      const k = (now - b.born) / 420;
      const from = world.players[b.from];
      const to = world.players[b.to];
      if (!from || !to || k >= 1) {
        if (to && k >= 1) w.hitAt[b.to] = now;
        w.balls.splice(i, 1);
        continue;
      }
      const a = this.host.pt(from.x, from.y);
      const e = this.host.pt(to.x, to.y);
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(a.X + (e.X - a.X) * k, a.Y + (e.Y - a.Y) * k - (20 + Math.sin(k * Math.PI) * 45) * z, 5.5 * z, 0, Math.PI * 2);
      c.fill();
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
    // во время зажжения ели снег идёт всегда
    const show = w.showAt > 0;
    if ((w.on("snowfall") && q.flakes > 0) || show) {
      const area = Math.min(1.4, (h.W * h.H) / 1_000_000);
      this.snowfall.draw(c, h.W, h.H, Math.round(Math.max(60, q.flakes) * area), now, dt, h.camSx, h.camSy);
    }
  }

  /** Высота рельефа в точке (экранные единицы): по ней поднимаются овечки, сани и камера. */
  static height(world: KingdomWorld, x: number, y: number) {
    return x < VALLEY.rect.x1 && world.winter.on("valley") ? heightAt(x, y) : 0;
  }
}

/** Направление хода на экране. */
export function screenDir(ang: number) {
  return Math.atan2((Math.cos(ang) + Math.sin(ang)) * ISO_Y, (Math.cos(ang) - Math.sin(ang)) * ISO_X);
}
