import { drawCreatureCached } from "../FlockMiniGame/flockSprites";
import { SKINS } from "../FlockMiniGame/flockSkins";
import { ISO_X, ISO_Y, PLAYER_RADIUS, SITES, WORLD, nodeMax, toIso, type ResCode } from "./kingdomMap";
import { groundSprite, houseSprite, resIcon, rockSprite, storageSprite, stumpSprite, treeSprite, type Sprite } from "./kingdomSprites";
import type { KingdomWorld, PlayerView } from "./kingdomWorld";

/** Скільки екранних одиниць займає овечка (до зуму камери): трохи більша за логічний радіус, щоб читалась. */
const SHEEP_R = PLAYER_RADIUS * 1.35;
const WOLF_R = 26;
const WOLF_SKIN = Math.max(0, SKINS.findIndex((s) => s.kind === "wolf"));
const MAX_BAG_PER_LAYER = 3;

interface Assets {
  seed: number;
  ground: ReturnType<typeof groundSprite>;
  trees: Sprite[];
  stump: Sprite;
  rocks: Sprite[];
  house: Sprite;
  storage: Sprite;
  icons: Record<string, Sprite>;
}

export interface RenderOpts {
  /** Подсказка-цель: показывать стрелку к следующей цели. */
  hint: boolean;
  dark: boolean;
}

/** Рендер «Королівства»: ізометричний 2.5D canvas, камера плавно слідує за власною овечкою. */
export class KingdomRenderer {
  private ctx: CanvasRenderingContext2D;
  private assets: Assets | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private zoom = 1;
  private cam = { sx: 0, sy: 0, init: false };
  private lastDraw = 0;
  private bg: CanvasGradient | null = null;
  /** Подписи поверх всего (чипы стоимости): рисуются после сортировки по глубине, чтобы овечки их не перекрывали. */
  private overlays: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(w: number, h: number, dpr: number) {
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    // ~11 екранних одиниць на овечку: чим вужчий екран, тим менший зум, але не менше 0.7
    this.zoom = Math.max(0.7, Math.min(1.35, Math.min(w, h) / 520));
    const g = this.ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#bfe6f7");
    g.addColorStop(1, "#8ecfdc");
    this.bg = g;
  }

  private prepare(seed: number): Assets {
    if (this.assets && this.assets.seed === seed) return this.assets;
    this.assets = {
      seed,
      ground: groundSprite(seed),
      trees: [0, 1, 2].map(treeSprite),
      stump: stumpSprite(),
      rocks: [0, 1].map(rockSprite),
      house: houseSprite(),
      storage: storageSprite(),
      icons: { w: resIcon("w"), s: resIcon("s"), f: resIcon("f"), i: resIcon("i") },
    };
    return this.assets;
  }

  /** Мировые координаты -> пиксели экрана (css). */
  private scr(x: number, y: number) {
    const { sx, sy } = toIso(x, y);
    return { X: (sx - this.cam.sx) * this.zoom + this.W / 2, Y: (sy - this.cam.sy) * this.zoom + this.H / 2 };
  }

  private sprite(s: Sprite, x: number, y: number, scale = 1, alpha = 1) {
    const c = this.ctx;
    const { X, Y } = this.scr(x, y);
    if (X < -160 || Y < -200 || X > this.W + 160 || Y > this.H + 160) return;
    const k = s.k * this.zoom * scale;
    if (alpha < 1) c.globalAlpha = alpha;
    c.drawImage(s.cv, X - s.ax * k, Y - s.ay * k, s.cv.width * k, s.cv.height * k);
    if (alpha < 1) c.globalAlpha = 1;
  }

  draw(world: KingdomWorld, now: number, opts: RenderOpts) {
    const c = this.ctx;
    const A = this.prepare(world.map.seed);
    const dt = Math.min(0.1, Math.max(0.001, (now - (this.lastDraw || now)) / 1000));
    this.lastDraw = now;
    // камера: плавно за своєю овечкою
    const me = world.me;
    if (me) {
      const t = toIso(me.x, me.y);
      if (!this.cam.init) {
        this.cam.sx = t.sx;
        this.cam.sy = t.sy;
        this.cam.init = true;
      }
      const k = 1 - Math.pow(0.0008, dt);
      this.cam.sx += (t.sx - this.cam.sx) * k;
      this.cam.sy += (t.sy - this.cam.sy) * k;
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = this.bg ?? "#bfe6f7";
    c.fillRect(0, 0, this.W, this.H);
    this.clouds(now);

    // земля
    {
      const g = A.ground;
      const k = g.k * this.zoom;
      const { X, Y } = { X: (0 - this.cam.sx) * this.zoom + this.W / 2, Y: (0 - this.cam.sy) * this.zoom + this.H / 2 };
      c.drawImage(g.cv, X - g.ox * k, Y - g.oy * k, g.cv.width * k, g.cv.height * k);
    }

    // предметы по глубине (x + y): дальше - раньше
    type Item = { d: number; f: () => void };
    const items: Item[] = [];
    const nodes = world.map.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const { X, Y } = this.scr(n.x, n.y);
      if (X < -120 || Y < -160 || X > this.W + 120 || Y > this.H + 120) continue;
      items.push({
        d: n.x + n.y,
        f: () => {
          const alive = world.res[i] > 0;
          const sh = world.shake.get(i);
          const wob = sh ? Math.sin((sh - now) * 0.07) * 2.2 : 0;
          if (n.kind === "tree") {
            if (alive) {
              const full = world.res[i] / nodeMax("tree");
              this.sprite(A.trees[i % 3], n.x + wob, n.y, 0.78 + 0.22 * full);
            } else this.sprite(A.stump, n.x, n.y, 0.9);
          } else if (alive) this.sprite(A.rocks[i % 2], n.x + wob, n.y, 0.5 + (0.5 * world.res[i]) / nodeMax("rock"));
          else this.rubble(n.x, n.y);
        },
      });
    }
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      const st = world.sites[id];
      items.push({ d: def.x + def.y + 1, f: () => this.site(world, A, id, now, st.built) });
    }
    for (const p of world.players) {
      if (!p || !p.online) continue;
      items.push({ d: p.x + p.y + 2, f: () => this.sheep(A, p, p.slot === world.you, now) });
    }
    for (const w of world.wolves.values()) {
      items.push({ d: w.x + w.y + 2, f: () => this.wolf(w, now) });
    }
    if (world.sites[0].built) {
      const vx = SITES[0].x + 70 + Math.cos(Date.now() / 3500) * 60;
      const vy = SITES[0].y + 60 + Math.sin(Date.now() / 2300) * 40;
      items.push({ d: vx + vy + 2, f: () => this.villager(vx, vy, now) });
    }
    this.overlays.length = 0;
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();
    for (const o of this.overlays) o();

    this.effects(world, A, now);
    if (opts.hint) this.hint(world, now);
  }

  private clouds(now: number) {
    const c = this.ctx;
    c.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 4; i++) {
      const x = ((now / 90 + i * 330) % (this.W + 300)) - 150;
      const y = 40 + i * 70 + Math.sin(now / 2000 + i) * 6;
      c.beginPath();
      c.ellipse(x, y, 70, 14, 0, 0, Math.PI * 2);
      c.ellipse(x + 30, y - 8, 40, 12, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  private rubble(x: number, y: number) {
    const c = this.ctx;
    const { X, Y } = this.scr(x, y);
    c.fillStyle = "rgba(120,125,135,0.6)";
    for (const [dx, dy, r] of [[-6, 0, 4], [4, 2, 3], [0, -3, 3]]) {
      c.beginPath();
      c.ellipse(X + dx * this.zoom, Y + dy * this.zoom, r * this.zoom, r * 0.6 * this.zoom, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  private site(world: KingdomWorld, A: Assets, id: number, now: number, built: boolean) {
    const def = SITES[id];
    const st = world.sites[id];
    const spr = def.type === "house" ? A.house : A.storage;
    const open = def.chapter <= world.chapter;
    if (built) {
      const age = now - st.builtAt;
      const pop = st.builtAt && age < 600 ? 1 + 0.18 * Math.sin((age / 600) * Math.PI) : 1;
      this.sprite(spr, def.x, def.y, pop);
      return;
    }
    const c = this.ctx;
    const { X, Y } = this.scr(def.x, def.y);
    const a = (def.type === "house" ? 64 : 80) * this.zoom;
    const b = a / 2;
    const costs = Object.entries(def.cost) as [ResCode, number][];
    const total = costs.reduce((n, [, v]) => n + v, 0);
    const have = costs.reduce((n, [k, v]) => n + Math.min(v, st.have[k] ?? 0), 0);
    const p = total ? have / total : 0;
    // контур-«площадка» (пульсирует, когда можно строить)
    const pulse = open ? 0.55 + 0.25 * Math.sin(now / 280) : 0.25;
    c.save();
    c.beginPath();
    c.moveTo(X - a, Y);
    c.lineTo(X, Y + b);
    c.lineTo(X + a, Y);
    c.lineTo(X, Y - b);
    c.closePath();
    c.fillStyle = open ? `rgba(255,255,255,${0.16 + 0.12 * p})` : "rgba(80,80,80,0.1)";
    c.fill();
    c.setLineDash([8 * this.zoom, 6 * this.zoom]);
    c.lineDashOffset = -now / 60;
    c.lineWidth = 2.5 * this.zoom;
    c.strokeStyle = `rgba(255,255,255,${pulse + 0.2})`;
    c.stroke();
    c.restore();
    if (!open) {
      this.lock(X, Y - 10 * this.zoom);
      return;
    }
    // «чертёж»: призрак здания проявляется по мере доставки
    if (p > 0) this.sprite(spr, def.x, def.y, 1, 0.18 + 0.5 * p);
    // чипы стоимости
    this.overlays.push(() => {
      let cx = X - ((costs.length * 54 - 6) / 2) * this.zoom;
      const cy = Y - (def.type === "house" ? 112 : 92) * this.zoom;
      for (const [code, need] of costs) {
        this.chip(cx, cy, code, Math.min(need, st.have[code] ?? 0), need, A);
        cx += 54 * this.zoom;
      }
    });
  }

  private chip(x: number, y: number, code: string, have: number, need: number, A: Assets) {
    const c = this.ctx;
    const z = this.zoom;
    const w = 48 * z;
    const h = 20 * z;
    const done = have >= need;
    c.fillStyle = done ? "rgba(120,200,110,0.95)" : "rgba(255,255,255,0.92)";
    c.beginPath();
    c.roundRect(x, y, w, h, h / 2);
    c.fill();
    const ic = A.icons[code];
    if (ic) c.drawImage(ic.cv, x + 3 * z, y + 2 * z, 18 * z, 16 * z);
    c.fillStyle = done ? "#1d4a1d" : "#33402f";
    c.font = `700 ${Math.round(12 * z)}px system-ui, -apple-system, sans-serif`;
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.fillText(`${have}/${need}`, x + 23 * z, y + h / 2 + 0.5);
  }

  private lock(x: number, y: number) {
    const c = this.ctx;
    const z = this.zoom;
    c.fillStyle = "rgba(60,60,70,0.7)";
    c.beginPath();
    c.roundRect(x - 9 * z, y - 4 * z, 18 * z, 14 * z, 3 * z);
    c.fill();
    c.strokeStyle = "rgba(60,60,70,0.7)";
    c.lineWidth = 2.5 * z;
    c.beginPath();
    c.arc(x, y - 4 * z, 6 * z, Math.PI, 0);
    c.stroke();
  }

  private screenAngle(ang: number) {
    return Math.atan2(Math.sin(ang) * ISO_Y + Math.cos(ang) * ISO_Y, Math.cos(ang) * ISO_X - Math.sin(ang) * ISO_X);
  }

  private shadowAt(X: number, Y: number, r: number) {
    const c = this.ctx;
    c.fillStyle = "rgba(20,50,20,0.22)";
    c.beginPath();
    c.ellipse(X, Y + r * 0.55, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    c.fill();
  }

  private sheep(A: Assets, p: PlayerView, mine: boolean, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(p.x, p.y);
    if (X < -80 || Y < -120 || X > this.W + 80 || Y > this.H + 80) return;
    const r = SHEEP_R * z;
    this.shadowAt(X, Y, r);
    const ang = this.screenAngle(p.ang);
    c.save();
    if (p.stunned) c.globalAlpha = 0.6 + 0.4 * Math.sin(now / 60);
    // 2.5D: овечка чуть приплюснута по вертикали
    c.translate(X, Y);
    c.scale(1, 0.86);
    drawCreatureCached(c, p.skin, 0, 0, r, ang, p.phase, p.moving ? 1 : 0.25, 1, this.dpr, now / 1000);
    c.restore();
    this.bag(A, p, X, Y, r, now);
    // имя
    const label = mine ? p.name : p.name;
    c.font = `700 ${Math.round(11 * z)}px system-ui, -apple-system, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const tw = c.measureText(label).width + 12 * z;
    const ty = Y - r - (p.carry.length ? Math.ceil(p.carry.length / MAX_BAG_PER_LAYER) * 6.5 * z : 0) - 12 * z;
    c.fillStyle = mine ? "rgba(255,255,255,0.92)" : "rgba(255,236,179,0.92)";
    c.beginPath();
    c.roundRect(X - tw / 2, ty - 8 * z, tw, 16 * z, 8 * z);
    c.fill();
    c.fillStyle = "#2c3b2a";
    c.fillText(label, X, ty + 0.5);
  }

  /** Ресурсы визуально лежат стопкой на спине: слои по 3 колоды/камня, чуть покачиваются при ходьбе. */
  private bag(A: Assets, p: PlayerView, X: number, Y: number, r: number, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const n = p.carry.length;
    for (let i = 0; i < n; i++) {
      const layer = Math.floor(i / MAX_BAG_PER_LAYER);
      const col = (i % MAX_BAG_PER_LAYER) - 1;
      const sway = Math.sin(now / 160 + layer * 0.9) * (p.moving ? 1.6 : 0.4) * Math.min(1, layer / 2) * z;
      const ic = A.icons[p.carry[i]] ?? A.icons.w;
      const w = 20 * z * 0.95;
      const h = 16 * z * 0.95;
      const x = X + col * 10 * z + sway - w / 2;
      const y = Y - r * 0.55 - layer * 6.5 * z - h / 2;
      c.drawImage(ic.cv, x, y, w, h);
    }
  }

  private wolf(w: { x: number; y: number; hp: number; ang: number; hurtUntil: number }, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(w.x, w.y);
    if (X < -80 || Y < -80 || X > this.W + 80 || Y > this.H + 80) return;
    const r = WOLF_R * z;
    this.shadowAt(X, Y, r);
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.86);
    if (now < w.hurtUntil) c.globalAlpha = 0.55;
    drawCreatureCached(c, WOLF_SKIN, 0, 0, r, this.screenAngle(w.ang), now / 110, 1, 1, this.dpr, now / 1000);
    c.restore();
    // полоска здоровья
    const bw = 34 * z;
    const by = Y - r - 8 * z;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.roundRect(X - bw / 2, by, bw, 5 * z, 3 * z);
    c.fill();
    c.fillStyle = "#e5534b";
    c.beginPath();
    c.roundRect(X - bw / 2, by, (bw * Math.max(0, w.hp)) / 4, 5 * z, 3 * z);
    c.fill();
  }

  private villager(x: number, y: number, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(x, y);
    const r = SHEEP_R * 0.7 * z;
    this.shadowAt(X, Y, r);
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.86);
    const a = Math.atan2(Math.cos(Date.now() / 2300) * 40, -Math.sin(Date.now() / 3500) * 60);
    drawCreatureCached(c, 1, 0, 0, r, this.screenAngle(a), now / 220, 1, 1, this.dpr, now / 1000);
    c.restore();
  }

  private effects(world: KingdomWorld, A: Assets, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    for (const f of world.fx) {
      const t = (now - f.born) / f.life;
      if (t < 0 || t > 1) continue;
      if (f.kind === "chip") {
        const x = f.x + f.vx * t * 0.6;
        const y = f.y + f.vy * t * 0.6;
        const { X, Y } = this.scr(x, y);
        const lift = (Math.sin(t * Math.PI) * 26 - t * t * 10) * z;
        c.globalAlpha = 1 - t;
        c.fillStyle = f.code === "s" ? "#b8bec8" : "#a9764a";
        c.fillRect(X - 2 * z, Y - lift - 2 * z, 4 * z, 4 * z);
        c.globalAlpha = 1;
      } else if (f.kind === "fly" && f.x2 !== undefined && f.y2 !== undefined) {
        const e = t * t * (3 - 2 * t);
        const x = f.x + (f.x2 - f.x) * e;
        const y = f.y + (f.y2 - f.y) * e;
        const { X, Y } = this.scr(x, y);
        const ic = A.icons[f.code ?? "w"];
        const arc = Math.sin(t * Math.PI) * 34 * z;
        c.globalAlpha = Math.min(1, (1 - t) * 2.2);
        c.drawImage(ic.cv, X - 9 * z, Y - arc - 24 * z - 8 * z, 18 * z, 14 * z);
        c.globalAlpha = 1;
      } else if (f.kind === "ring") {
        const { X, Y } = this.scr(f.x, f.y);
        c.strokeStyle = `rgba(255,236,140,${1 - t})`;
        c.lineWidth = 4 * z * (1 - t) + 1;
        c.beginPath();
        c.ellipse(X, Y, (30 + 150 * t) * z, (15 + 75 * t) * z, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (f.kind === "star") {
        const x = f.x + f.vx * t * 0.5;
        const y = f.y + f.vy * t * 0.5;
        const { X, Y } = this.scr(x, y);
        c.globalAlpha = 1 - t;
        c.fillStyle = "#ffe27a";
        this.star(X, Y - 18 * z * (1 - t) - 6 * z, 5 * z * (1 - t * 0.4));
        c.globalAlpha = 1;
      }
    }
  }

  private star(x: number, y: number, r: number) {
    const c = this.ctx;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }

  /** Следующая цель: у кого рюкзак с нужным - к площадке, иначе к ближайшему дереву/камню. */
  objective(world: KingdomWorld): { x: number; y: number } | null {
    const me = world.me;
    if (!me) return null;
    const need = (code: string) => {
      for (let id = 0; id < SITES.length; id++) {
        const def = SITES[id];
        const st = world.sites[id];
        if (st.built || def.chapter > world.chapter) continue;
        const want = def.cost[code as ResCode] ?? 0;
        if ((st.have[code as ResCode] ?? 0) < want) return def;
      }
      return null;
    };
    for (let i = me.carry.length - 1; i >= 0; i--) {
      const def = need(me.carry[i]);
      if (def) return { x: def.x, y: def.y };
    }
    if (me.carry.length >= world.cap) {
      const open = SITES.find((s, id) => !world.sites[id].built && s.chapter <= world.chapter);
      return open ? { x: open.x, y: open.y } : null;
    }
    // чего не хватает: дерево или камень
    let wantStone = false;
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      if (world.sites[id].built || def.chapter > world.chapter) continue;
      if ((world.sites[id].have.s ?? 0) < (def.cost.s ?? 0)) wantStone = true;
    }
    const kind = wantStone ? "rock" : "tree";
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    world.map.nodes.forEach((n, i) => {
      if (world.res[i] <= 0 || n.kind !== kind) return;
      const d = Math.hypot(n.x - me.x, n.y - me.y);
      if (d < bd) {
        bd = d;
        best = { x: n.x, y: n.y };
      }
    });
    return best;
  }

  private hint(world: KingdomWorld, now: number) {
    const o = this.objective(world);
    const me = world.me;
    if (!o || !me) return;
    const near = Math.hypot(o.x - me.x, o.y - me.y) < 90;
    if (near) return;
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(o.x, o.y);
    const margin = 46;
    const onScreen = X > margin && X < this.W - margin && Y > margin && Y < this.H - margin;
    c.fillStyle = "rgba(255,255,255,0.96)";
    c.strokeStyle = "rgba(60,90,40,0.55)";
    c.lineWidth = 2;
    if (onScreen) {
      const bob = Math.sin(now / 220) * 4 * z;
      const y = Y - 150 * z + bob;
      c.beginPath();
      c.moveTo(X - 9 * z, y - 12 * z);
      c.lineTo(X + 9 * z, y - 12 * z);
      c.lineTo(X, y);
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      const cx = this.W / 2;
      const cy = this.H / 2;
      const a = Math.atan2(Y - cy, X - cx);
      const ex = Math.max(margin, Math.min(this.W - margin, cx + Math.cos(a) * 9999));
      const ey = Math.max(margin + 50, Math.min(this.H - margin - 90, cy + Math.sin(a) * 9999));
      c.save();
      c.translate(ex, ey);
      c.rotate(a);
      c.beginPath();
      c.moveTo(12 * z, 0);
      c.lineTo(-8 * z, -10 * z);
      c.lineTo(-3 * z, 0);
      c.lineTo(-8 * z, 10 * z);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
  }
}

export { WORLD };
