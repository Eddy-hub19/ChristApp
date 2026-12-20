/**
 * Живая карта кампании: Canvas-рендер настоящего мира игры (острова, мосты, деревья, здания) его же процедурными спрайтами.
 * Никакой серверной симуляции и сокетов: только статичные кэшированные слои и лёгкие клиентские анимации
 * (вода, облака, туман, дым, флаги, окна, жители). Один canvas, рисуются только видимые части, всё освобождается в dispose().
 */
import { drawCreatureCached } from "../../FlockMiniGame/flockSprites";
import { WOOL_SKINS, residentColor } from "../kingdomPeople";
import { buildingFx, forgeSprite, houseSprite, storageSprite } from "../kingdomBuildings";
import { ISO_X, ISO_Y, PLAYER_RADIUS, SITES, TERRITORIES, type BuildingType, type SiteDef } from "../kingdomMap";
import {
  bakerySprite,
  barracksSprite,
  berryBushSprite,
  bridgeSprite,
  bushSprite,
  castleSprite,
  farmSprite,
  fruitTreeSprite,
  islandSprite,
  marketSprite,
  oreSprite,
  rockSprite,
  sawmillSprite,
  stumpSprite,
  towerSprite,
  treeSprite,
  type Layer,
  type Sprite,
} from "../kingdomSprites";
import { iso, MAP_SEGMENTS, MAP_TERRITORIES, mapSites, roadPoly, WORLD_BOUNDS, type Pt } from "./campaignConfig";
import { segmentGold, siteBuilt, siteGhost, territoryOpen } from "./campaignProgress";
import { buildProps, type SceneProp } from "./campaignScene";
import { visibleRect, type Camera } from "./campaignCamera";

export interface WorldState {
  /** Стабильный сид вида мира (из кода комнаты). */
  seed: number;
  /** Показываемая текущая глава. */
  cur: number;
  /** Живое состояние целей текущей главы по площадкам (только внутри игры). */
  goalDone?: (siteId: number) => boolean;
  reduced: boolean;
}

interface Item {
  y: number;
  draw: () => void;
}

interface Fx {
  type: BuildingType;
  x: number;
  y: number;
  id: number;
  fade: number;
}

const SHEEP_R = PLAYER_RADIUS * 1.35;
const TWO_PI = Math.PI * 2;
/** Скорость анимации туманности/раскрытия, 1/сек. */
const REVEAL_SPEED = 0.75;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class CampaignWorldRenderer {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private state: WorldState | null = null;
  private props: SceneProp[] = [];
  private sites: SiteDef[] = [];
  private islands = new Map<number, Layer>();
  private bridges = new Map<number, Layer>();
  private sprites = new Map<string, Sprite>();
  private rev = new Map<number, number>();
  private revTo = new Map<number, number>();
  private gold = new Map<string, number>();
  private goldTo = new Map<string, number>();
  private waterTile: HTMLCanvasElement | null = null;
  private waterPattern: CanvasPattern | null = null;
  private cloud: HTMLCanvasElement | null = null;
  private glowTex = new Map<string, HTMLCanvasElement>();
  private lastNow = 0;
  private items: Item[] = [];
  private fx: Fx[] = [];
  private ns = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  /** Меняется ли ещё что-то само (раскрытие тумана, золото дороги): тогда нужны кадры, даже если камера стоит. */
  get animating() {
    for (const [k, v] of this.revTo) if (Math.abs((this.rev.get(k) ?? 0) - v) > 0.002) return true;
    for (const [k, v] of this.goldTo) if (Math.abs((this.gold.get(k) ?? 0) - v) > 0.002) return true;
    return false;
  }

  resize(w: number, h: number, dpr: number) {
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  setState(s: WorldState) {
    const first = !this.state;
    const prev = this.state;
    this.state = s;
    if (!prev || prev.seed !== s.seed || prev.cur !== s.cur) this.props = buildProps(s.seed, s.cur);
    if (!this.sites.length) this.sites = mapSites();
    for (const id of MAP_TERRITORIES) {
      this.revTo.set(id, territoryOpen(id, s.cur) ? 1 : 0);
      if (first || s.reduced) this.rev.set(id, this.revTo.get(id)!);
    }
    for (const seg of MAP_SEGMENTS) {
      this.goldTo.set(seg.id, segmentGold(seg, s.cur) ? 1 : 0);
      if (first || s.reduced) this.gold.set(seg.id, this.goldTo.get(seg.id)!);
    }
  }

  /** Спрайты островов и зданий берутся из общего кэша игры: их не трогаем, освобождаем только свои текстуры. */
  dispose() {
    for (const c of this.glowTex.values()) c.width = c.height = 0;
    for (const c of [this.waterTile, this.cloud]) if (c) c.width = c.height = 0;
    this.islands.clear();
    this.bridges.clear();
    this.sprites.clear();
    this.glowTex.clear();
    this.waterTile = this.cloud = this.waterPattern = null;
    this.items.length = this.fx.length = 0;
    this.props = [];
    this.canvas.width = this.canvas.height = 0;
  }

  /* ------------------------------------------------------------ ресурсы ---- */

  private sprite(key: string, make: () => Sprite): Sprite {
    let s = this.sprites.get(key);
    if (!s) this.sprites.set(key, (s = make()));
    return s;
  }

  private buildingSprite(type: BuildingType): Sprite | null {
    switch (type) {
      case "house":
        return this.sprite("house", () => houseSprite(1));
      case "storage":
        return this.sprite("storage", () => storageSprite(1));
      case "forge":
        return this.sprite("forge", () => forgeSprite(1));
      case "sawmill":
        return this.sprite("sawmill", sawmillSprite);
      case "farm":
        return this.sprite("farm", farmSprite);
      case "bakery":
        return this.sprite("bakery", bakerySprite);
      case "tower":
        return this.sprite("tower", towerSprite);
      case "castle":
        return this.sprite("castle", castleSprite);
      case "market":
        return this.sprite("market", marketSprite);
      case "barracks":
        return this.sprite("barracks", barracksSprite);
      default:
        return null;
    }
  }

  private propSprite(p: SceneProp): { s: Sprite; scale: number } | null {
    const i = p.variant;
    switch (p.kind) {
      case "tree":
        return { s: this.sprite(`tree${i % 3}`, () => treeSprite(i % 3)), scale: 0.95 };
      case "stump":
        return { s: this.sprite("stump", stumpSprite), scale: 0.9 };
      case "rock":
        return { s: this.sprite(`rock${i % 2}`, () => rockSprite(i % 2)), scale: 0.95 };
      case "bush":
        return { s: this.sprite(`bush${i % 3}`, () => bushSprite(i % 3)), scale: 0.9 };
      case "ore":
        return { s: this.sprite(`ore${i % 2}`, () => oreSprite(i % 2)), scale: 0.95 };
      case "apple":
        return { s: this.sprite(`apple${i % 3}`, () => fruitTreeSprite("apple", i % 3, true)), scale: 0.9 };
      case "pear":
        return { s: this.sprite(`pear${i % 3}`, () => fruitTreeSprite("pear", i % 3, true)), scale: 0.9 };
      case "berry":
        return { s: this.sprite(`berry${i % 3}`, () => berryBushSprite(i % 3, true)), scale: 0.85 };
      default:
        return null;
    }
  }

  private island(id: number): Layer {
    let l = this.islands.get(id);
    if (!l) this.islands.set(id, (l = islandSprite(id, this.state?.seed ?? 1)));
    return l;
  }

  private bridge(id: number): Layer | null {
    if (!TERRITORIES[id].bridge) return null;
    let l = this.bridges.get(id);
    if (!l) this.bridges.set(id, (l = bridgeSprite(id)));
    return l;
  }

  private waterPat(): CanvasPattern | null {
    if (this.waterPattern) return this.waterPattern;
    const cv = (this.waterTile = document.createElement("canvas"));
    cv.width = cv.height = 256;
    const g = cv.getContext("2d")!;
    let a = 12345;
    const rnd = () => {
      a = (a * 1664525 + 1013904223) >>> 0;
      return a / 4294967296;
    };
    g.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const w = 18 + rnd() * 30;
      g.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.16})`;
      g.lineWidth = 1.6 + rnd() * 1.4;
      for (const ox of [-256, 0, 256]) {
        for (const oy of [-256, 0, 256]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(x + ox + w / 2, y + oy - 5, x + ox + w, y + oy);
          g.stroke();
        }
      }
    }
    this.waterPattern = this.ctx.createPattern(cv, "repeat");
    return this.waterPattern;
  }

  private cloudTex(): HTMLCanvasElement {
    if (this.cloud) return this.cloud;
    const cv = (this.cloud = document.createElement("canvas"));
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.45)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return cv;
  }

  private glow(x: number, y: number, r: number, rgb: string, a: number) {
    let t = this.glowTex.get(rgb);
    if (!t) {
      t = document.createElement("canvas");
      t.width = t.height = 64;
      const g = t.getContext("2d")!;
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, `rgba(${rgb},1)`);
      grd.addColorStop(0.4, `rgba(${rgb},0.35)`);
      grd.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      this.glowTex.set(rgb, t);
    }
    const c = this.ctx;
    c.globalAlpha = Math.max(0, Math.min(1, a));
    c.drawImage(t, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  }

  /* ----------------------------------------------------------- рисование ---- */

  draw(cam: Camera, now: number) {
    const st = this.state;
    if (!st || this.W === 0) return;
    const c = this.ctx;
    const dt = Math.min(0.1, Math.max(0, (now - (this.lastNow || now)) / 1000));
    this.lastNow = now;
    // раскрытие тумана и золото дороги плавно подходят к цели
    for (const [id, to] of this.revTo) {
      const v = this.rev.get(id) ?? 0;
      this.rev.set(id, v < to ? Math.min(to, v + dt * REVEAL_SPEED) : Math.max(to, v - dt * REVEAL_SPEED));
    }
    for (const [id, to] of this.goldTo) {
      const v = this.gold.get(id) ?? 0;
      this.gold.set(id, v < to ? Math.min(to, v + dt * 0.9) : Math.max(to, v - dt * 0.9));
    }
    const t = st.reduced ? 12 : now / 1000;
    const z = cam.z;
    this.ns = Math.min(2.6, Math.pow(z, -0.55));
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.globalAlpha = 1;
    const vr = visibleRect(cam, { w: this.W, h: this.H }, 260);

    this.drawWater(cam, t);
    const P = (p: Pt): Pt => ({ x: p.x * z + cam.x, y: p.y * z + cam.y });
    const vis = (l: Layer) => {
      const x0 = l.sx0;
      const y0 = l.sy0;
      const x1 = x0 + l.cv.width * l.k;
      const y1 = y0 + l.cv.height * l.k;
      return x1 > vr.x0 && x0 < vr.x1 && y1 > vr.y0 && y0 < vr.y1;
    };
    const layer = (l: Layer) => c.drawImage(l.cv, l.sx0 * z + cam.x, l.sy0 * z + cam.y, l.cv.width * l.k * z, l.cv.height * l.k * z);

    // острова и мосты
    for (const id of MAP_TERRITORIES) {
      const br = this.bridge(id);
      if (br && vis(br)) layer(br);
      const isl = this.island(id);
      if (vis(isl)) {
        this.shore(id, cam, t);
        layer(isl);
      }
    }

    this.drawRoads(cam);

    // предметы мира, отсортированные по глубине
    const items = this.items;
    items.length = 0;
    this.fx.length = 0;
    const open = (terr: number) => this.rev.get(terr) ?? 0;
    for (const p of this.props) {
      const k = open(p.territory);
      if (k <= 0.03) continue;
      const X = p.x * z + cam.x;
      const Y = p.y * z + cam.y;
      if (X < -140 || X > this.W + 140 || Y < -60 || Y > this.H + 260) continue;
      const ps = this.propSprite(p);
      if (!ps) continue;
      items.push({ y: p.y, draw: () => this.spr(ps.s, X, Y, z * ps.scale, clamp01(k * 1.6)) });
    }
    for (const s of this.sites) {
      const k = open(s.territory);
      if (k <= 0.03) continue;
      const built = siteBuilt(s, st.cur, st.goalDone);
      const ghost = !built && siteGhost(s, st.cur, st.goalDone);
      if (!built && !ghost) continue;
      const sp = this.buildingSprite(s.type);
      if (!sp) continue;
      const q = iso(s.x, s.y);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X < -260 || X > this.W + 260 || Y < -80 || Y > this.H + 360) continue;
      const a = clamp01(k * 1.6) * (built ? 1 : 0.28 + 0.07 * Math.sin(t * 2.2));
      items.push({ y: q.y, draw: () => this.spr(sp, X, Y, z, a) });
      if (built) this.fx.push({ type: s.type, x: X, y: Y, id: s.id, fade: k });
    }
    this.residents(st, cam, t, items);
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    this.drawFx(t, z);

    this.drawFog(cam, t);
    this.drawClouds(cam, t);
  }

  private spr(s: Sprite, X: number, Y: number, z: number, alpha = 1) {
    const c = this.ctx;
    if (alpha < 1) c.globalAlpha = alpha;
    c.drawImage(s.cv, X - s.ax * z, Y - s.ay * z, s.cv.width * s.k * z, s.cv.height * s.k * z);
    if (alpha < 1) c.globalAlpha = 1;
  }

  private drawWater(cam: Camera, t: number) {
    const c = this.ctx;
    const g = c.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, "#74c9db");
    g.addColorStop(1, "#3c9bbf");
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
    const pat = this.waterPat();
    if (!pat) return;
    const sc = Math.min(1.6, Math.max(0.55, cam.z * 1.1));
    for (const [speed, dir, a] of [
      [14, 1, 0.9],
      [9, -1, 0.55],
    ] as const) {
      const ox = cam.x * 0.35 + t * speed * dir;
      const oy = cam.y * 0.35 + t * speed * 0.4;
      pat.setTransform(new DOMMatrix().translate(ox, oy).scale(sc * (dir > 0 ? 1 : 1.35)));
      c.globalAlpha = a;
      c.fillStyle = pat;
      c.fillRect(0, 0, this.W, this.H);
    }
    c.globalAlpha = 1;
  }

  /** Пена у берега: светлый контур острова с лёгким дыханием. */
  private shore(id: number, cam: Camera, t: number) {
    const c = this.ctx;
    const R = TERRITORIES[id].rect;
    const z = cam.z;
    const corners = [iso(R.x0, R.y0), iso(R.x1, R.y0), iso(R.x1, R.y1), iso(R.x0, R.y1)];
    c.beginPath();
    corners.forEach((p, i) => (i ? c.lineTo(p.x * z + cam.x, p.y * z + cam.y + 46 * z) : c.moveTo(p.x * z + cam.x, p.y * z + cam.y + 46 * z)));
    c.closePath();
    c.lineJoin = "round";
    c.strokeStyle = "rgba(210,245,250,0.22)";
    c.lineWidth = Math.max(6, 70 * z);
    c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.38 + 0.14 * Math.sin(t * 1.3 + id)})`;
    c.lineWidth = Math.max(2, 22 * z);
    c.stroke();
  }

  private strokePoly(pts: readonly Pt[], cam: Camera, frac: number) {
    const c = this.ctx;
    const z = cam.z;
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    let left = total * frac;
    c.beginPath();
    c.moveTo(pts[0].x * z + cam.x, pts[0].y * z + cam.y);
    for (let i = 1; i < pts.length && left > 0; i++) {
      const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (d <= left) {
        c.lineTo(pts[i].x * z + cam.x, pts[i].y * z + cam.y);
        left -= d;
      } else {
        const k = left / d;
        c.lineTo((pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k) * z + cam.x, (pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k) * z + cam.y);
        left = 0;
      }
    }
    c.stroke();
  }

  private drawRoads(cam: Camera) {
    const c = this.ctx;
    const z = cam.z;
    const w = this.ns * z;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const layer of ["edge", "bed", "glow", "gold"] as const) {
      for (const seg of MAP_SEGMENTS) {
        const pts = roadPoly(seg);
        const g = this.gold.get(seg.id) ?? 0;
        if ((layer === "glow" || layer === "gold") && g <= 0.001) continue;
        c.setLineDash(seg.toFrontier ? [26 * w, 20 * w] : []);
        if (layer === "edge") {
          c.strokeStyle = "rgba(70,48,24,0.5)";
          c.lineWidth = 36 * w;
          this.strokePoly(pts, cam, 1);
        } else if (layer === "bed") {
          c.strokeStyle = "#c8b896";
          c.lineWidth = 27 * w;
          this.strokePoly(pts, cam, 1);
        } else if (layer === "glow") {
          c.strokeStyle = "rgba(255,214,90,0.3)";
          c.lineWidth = 46 * w;
          this.strokePoly(pts, cam, g);
        } else {
          c.strokeStyle = "#f1bf3f";
          c.lineWidth = 24 * w;
          this.strokePoly(pts, cam, g);
          c.strokeStyle = "rgba(255,240,168,0.85)";
          c.lineWidth = 8 * w;
          this.strokePoly(pts, cam, g);
        }
      }
    }
    c.setLineDash([]);
  }

  /** Жители: бродят по кругу у домов и лесопилки (только вид, без привязки к игровым жителям). */
  private residents(st: WorldState, cam: Camera, t: number, items: Item[]) {
    const z = cam.z;
    if (z < 0.5) return;
    let n = 0;
    for (const s of this.sites) {
      if (!siteBuilt(s, st.cur, st.goalDone)) continue;
      const k = this.rev.get(s.territory) ?? 0;
      if (k < 0.9) continue;
      const count = s.type === "house" ? 2 : s.type === "sawmill" || s.type === "storage" ? 1 : 0;
      for (let i = 0; i < count; i++) {
        const idx = n++;
        const rx = 84 + 22 * i;
        const ry = 56 + 14 * i;
        const w = (0.34 + 0.07 * (idx % 3)) * (i ? -1 : 1);
        const a = t * w + idx * 2.1;
        const gx = s.x + Math.cos(a) * rx;
        const gy = s.y + 60 + Math.sin(a) * ry;
        // направление движения (мировой угол) -> экранный угол
        const mx = -Math.sin(a) * rx * w;
        const my = Math.cos(a) * ry * w;
        const ang = Math.atan2(my * ISO_Y + mx * ISO_Y, mx * ISO_X - my * ISO_X);
        const p = iso(gx, gy);
        const X = p.x * z + cam.x;
        const Y = p.y * z + cam.y;
        if (X < -60 || X > this.W + 60 || Y < -60 || Y > this.H + 60) continue;
        const skin = WOOL_SKINS[residentColor(s.id * 3 + i)];
        items.push({
          y: p.y,
          draw: () => {
            const c = this.ctx;
            const r = SHEEP_R * 0.7 * z;
            c.fillStyle = "rgba(20,40,20,0.22)";
            c.beginPath();
            c.ellipse(X, Y + r * 0.15, r * 0.85, r * 0.38, 0, 0, TWO_PI);
            c.fill();
            c.save();
            c.translate(X, Y);
            c.scale(1, 0.86);
            drawCreatureCached(c, skin, 0, 0, r, ang, t * 4.6 + idx, 1, 1, this.dpr, t);
            c.restore();
          },
        });
      }
    }
  }

  /** Дым, огонь, окна, флаги: поверх зданий, по точкам эффектов самих спрайтов. */
  private drawFx(t: number, z: number) {
    const c = this.ctx;
    for (const f of this.fx) {
      const fx = buildingFx(f.type, 1);
      if (!fx.windows && !fx.fire && !fx.smoke && !fx.flags && !fx.lamps) continue;
      const a = clamp01(f.fade * 1.6);
      for (const w of fx.windows ?? []) this.glow(f.x + w.dx * z, f.y + w.dy * z, 26 * z, "255,214,120", (0.3 + 0.08 * Math.sin(t * 1.7 + f.id)) * a);
      for (const l of fx.lamps ?? []) this.glow(f.x + l.dx * z, f.y + l.dy * z, 30 * z, "255,214,120", 0.32 * a);
      for (const fi of fx.fire ?? []) this.glow(f.x + fi.dx * z, f.y + fi.dy * z, fi.r * 1.4 * z, "255,140,50", (0.45 + 0.12 * Math.sin(t * 9 + f.id) * Math.sin(t * 5.3)) * a);
      for (const s of fx.smoke ?? []) {
        for (let i = 0; i < 3; i++) {
          const ph = (t / 3.2 + i / 3 + f.id * 0.37) % 1;
          const al = Math.min(1, ph * 6) * (1 - ph) * 0.55 * a;
          c.fillStyle = `rgba(240,240,240,${al})`;
          c.beginPath();
          c.arc(f.x + s.dx * z + (ph * 12 + Math.sin(t * 1.4 + i + f.id) * 2.5) * z, f.y + s.dy * z - ph * 38 * z, (2.6 + ph * 6.5) * z, 0, TWO_PI);
          c.fill();
        }
      }
      for (const fl of fx.flags ?? []) {
        const len = (fl.len ?? 18) * z;
        const hgt = len * 0.5;
        const x0 = f.x + fl.dx * z;
        const y0 = f.y + fl.dy * z;
        const ph = t * 3.8 + f.id;
        c.beginPath();
        c.moveTo(x0, y0);
        for (let i = 1; i <= 4; i++) c.lineTo(x0 + (len * i) / 4, y0 + Math.sin(ph + i * 0.95) * 0.1 * len * (i / 4) + (i / 4) * 0.06 * len);
        for (let i = 4; i >= 1; i--) c.lineTo(x0 + (len * i) / 4, y0 + hgt * (1 - 0.18 * (i / 4)) + Math.sin(ph + i * 0.95) * 0.1 * len * (i / 4) + (i / 4) * 0.06 * len);
        c.lineTo(x0, y0 + hgt);
        c.closePath();
        c.fillStyle = fl.color;
        c.globalAlpha = a;
        c.fill();
        c.globalAlpha = 1;
      }
    }
  }

  /** Туман войны: тёмная дымка и плывущие облака над ещё не открытыми островами; при открытии расходятся. */
  private drawFog(cam: Camera, t: number) {
    const c = this.ctx;
    const z = cam.z;
    const tex = this.cloudTex();
    for (const id of MAP_TERRITORIES) {
      const k = this.rev.get(id) ?? 0;
      if (k >= 0.999) continue;
      const fog = 1 - k;
      const R = TERRITORIES[id].rect;
      const pad = 70;
      const corners = [iso(R.x0 - pad, R.y0 - pad), iso(R.x1 + pad, R.y0 - pad), iso(R.x1 + pad, R.y1 + pad), iso(R.x0 - pad, R.y1 + pad)];
      const sx = corners.map((p) => p.x * z + cam.x);
      const sy = corners.map((p) => p.y * z + cam.y);
      if (Math.max(...sx) < -40 || Math.min(...sx) > this.W + 40 || Math.max(...sy) < -40 || Math.min(...sy) > this.H + 40) continue;
      c.beginPath();
      corners.forEach((_, i) => (i ? c.lineTo(sx[i], sy[i] + 20 * z) : c.moveTo(sx[i], sy[i] + 20 * z)));
      c.closePath();
      c.fillStyle = `rgba(14,28,54,${0.55 * fog})`;
      c.fill();
      // облака
      const mid = iso((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2);
      const spreadX = ((R.x1 - R.x0) + (R.y1 - R.y0)) * ISO_X * 0.5;
      const spreadY = ((R.x1 - R.x0) + (R.y1 - R.y0)) * ISO_Y * 0.5;
      let seed = id * 7919 + 17;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const n = 15;
      for (let i = 0; i < n; i++) {
        const ax = (rnd() * 2 - 1) * spreadX * 0.95;
        const ay = (rnd() * 2 - 1) * spreadY * 0.95;
        const rad = 130 + rnd() * 150;
        const ph = rnd() * TWO_PI;
        // при раскрытии облака расходятся от центра и тают
        const out = 1 + k * 1.6;
        const X = (mid.x + ax * out + Math.sin(t * 0.07 + ph) * 55) * z + cam.x;
        const Y = (mid.y + ay * out + Math.cos(t * 0.06 + ph) * 22) * z + cam.y;
        const r = rad * z;
        if (X + r < 0 || X - r > this.W || Y + r < 0 || Y - r > this.H) continue;
        c.globalAlpha = Math.min(0.85, 0.9 * fog) * (0.7 + 0.3 * Math.sin(t * 0.4 + ph));
        c.drawImage(tex, X - r, Y - r * 0.62, r * 2, r * 1.24);
      }
      c.globalAlpha = 1;
    }
  }

  /** Лёгкие облака, плывущие над всем миром. */
  private drawClouds(cam: Camera, t: number) {
    const c = this.ctx;
    const z = cam.z;
    const tex = this.cloudTex();
    const b = WORLD_BOUNDS;
    const w = b.x1 - b.x0;
    c.globalAlpha = 0.2;
    for (let i = 0; i < 8; i++) {
      const rad = 260 + (i % 4) * 90;
      const x = b.x0 + ((i * 0.137 + 0.05 + t * (0.0036 + (i % 3) * 0.0009)) % 1.0) * w;
      const y = b.y0 + ((i * 0.31 + 0.1) % 1) * (b.y1 - b.y0);
      const X = x * z + cam.x;
      const Y = y * z + cam.y;
      const r = rad * z;
      if (X + r < 0 || X - r > this.W || Y + r < 0 || Y - r > this.H) continue;
      c.drawImage(tex, X - r, Y - r * 0.55, r * 2, r * 1.1);
    }
    c.globalAlpha = 1;
  }
}

export { SITES };
