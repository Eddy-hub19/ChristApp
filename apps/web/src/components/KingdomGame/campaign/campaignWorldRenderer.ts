/**
 * Живая карта кампании: Canvas-рендер настоящего мира игры. Острова, мосты, причалы, здания (с уровнями), деревья, сюжетные сооружения
 * (крепость, горы, королевство курочек, древний остров), жители и противники рисуются теми же функциями и спрайтами, что в игре; мир
 * для рисования - настоящий KingdomWorld, собранный из сохранения королевства. Серверной симуляции и сокетов нет: только кэшированные
 * слои и лёгкие клиентские анимации (вода, водопады, облака, туман, дым, флаги, окна, жители).
 *
 * Один canvas, рисуется только видимое, уровни детализации по масштабу, ограниченные кэши, всё освобождается в dispose().
 * Общие игровые кэши (спрайты зданий и деревьев) не трогаем.
 */
import { drawCreatureCached } from "../../FlockMiniGame/flockSprites";
import { WOOL_SKINS, residentColor } from "../kingdomPeople";
import { buildingFx, hasLeveled, leveledSprite } from "../kingdomBuildings";
import { drawBoatBack, drawBoatFront } from "../kingdomBoat";
import { drawIsle } from "../kingdomIsle";
import { drawSmelterLive, smelterSprite } from "../kingdomSmelter";
import { buildShipSprites, freeShipSprites, type ShipSprites } from "../kingdomShip";
import { drawMineFloor, tintGlow, zoneLights, zonePieces } from "../kingdomMine";
import { structPieces, pieceActive, type Piece, type PieceEnv } from "../kingdomFort";
import { mountainPieces } from "../kingdomMountain";
import { henPieces } from "../kingdomHens";
import { ancientPieces } from "../kingdomAncient";
import { THRESHOLD_FROM, collectThreshold } from "./campaignThreshold";
import {
  ANCIENT,
  BOAT_BERTHS,
  DOCK_SITE,
  FOX_PIER,
  HEN,
  INTERIORS,
  ISO_X,
  ISO_Y,
  LAIRS,
  MOUNTAIN,
  NAV,
  PIER,
  PLAYER_RADIUS,
  RESIDENT_POS,
  RIVER,
  SITES,
  TERRITORIES,
  openLandings,
  type BuildingType,
} from "../kingdomMap";
import {
  armorySprite,
  apothecarySprite,
  bakerySprite,
  barracksSprite,
  berryBushSprite,
  bridgeSprite,
  bushSprite,
  castleSprite,
  dockSprite,
  drawTownhallLive,
  farmSprite,
  fruitTreeSprite,
  gardenSprite,
  islandSprite,
  lairSprite,
  landingSprite,
  marketSprite,
  oreSprite,
  pierSprite,
  rockSprite,
  sawmillSprite,
  stumpSprite,
  towerSprite,
  townhallSprite,
  treeSprite,
  wellSprite,
  type Layer,
  type Sprite,
} from "../kingdomSprites";
import type { BoatView, KingdomWorld } from "../kingdomWorld";
import { drawBossMini } from "./campaignBosses";
import { visibleRect, type Camera } from "./campaignCamera";
import { CHAPTER_PLACES, SCENE_INTERIOR, WORLD_BOUNDS, iso, worldBounds, type Pt, type SceneId } from "./campaignConfig";
import { createMapWorld, siteLevels, type CampaignSnapshot, type LiveGoals } from "./campaignData";
import { FogField } from "./campaignFog";
import { LAND_RES, landSprite } from "./campaignLandSprite";
import { LANDS, NEW_FROM, visibleLands, type Land } from "./campaignLands";
import { bossState, liveBossDone, liveGoalDone, segmentGold, siteState, territoryOpen } from "./campaignProgress";
import { visibleArcs, type Arc } from "./campaignArcs";
import { arcRouteSegments, type RoutePart } from "./campaignRoute";
import { buildProps, type SceneProp } from "./campaignScene";
import { TREE, TREE_SCALE, winterBit, type WinterFeature } from "../winter/config";
import { Plaza } from "../winter/plaza";
import * as winterScene from "../winter/scene";
import { fir } from "../winter/resort";
import { snowLayer, snowSprite } from "../winter/snow";

export interface MapState {
  /** Сид карты королевства (настоящий серверный, если известен; иначе стабильный из кода комнаты). */
  seed: number;
  /** Показываемая текущая глава. */
  cur: number;
  /** Большие главы, доступные игроку (блоки, которые открыл сервер). */
  arcs?: readonly Arc[];
  snapshot?: CampaignSnapshot | null;
  live?: LiveGoals;
  solo: boolean;
  reduced: boolean;
  /** Маска зимнего сезона (0 - обычный вид) и этап ели. */
  winter?: number;
  winterTree?: number;
  /** Уровень эффектов по настройке графики игры: 0 экономный, 1 обычный, 2 высокий. */
  fx: 0 | 1 | 2;
}

interface Item {
  y: number;
  draw: () => void;
}
interface FxPoint {
  type: BuildingType;
  level: number;
  x: number;
  y: number;
  id: number;
  fade: number;
}

const SHEEP_R = PLAYER_RADIUS * 1.35;
const TWO_PI = Math.PI * 2;
/** Скорость раскрытия тумана и золота дороги, 1/сек. */
const REVEAL_SPEED = 0.7;
const GOLD_SPEED = 0.55;
/** С какого масштаба острова рисуются полными спрайтами (ниже - лёгкие силуэты). */
const LOD_ISLAND = 0.1;
const ISLAND_PIXEL_BUDGET = 6_000_000;
/** Растры островов-зон: сколько пикселей держим одновременно. */
const LAND_PIXEL_BUDGET = 5_000_000;
/** Где в открытом море (между бухтой и первым островом за горизонтом) стоит корабль. */
export const OPEN_SEA: readonly [number, number] = [-1330, 2900];
/** Раскрытие новых земель, мс: страница открывается, проступает остров, прокладывается маршрут. */
const OPENING = { wipeAt: 1600, wipeMs: 1600, landAt: 2900, landMs: 900, routeAt: 3700, routeMs: 1100, end: 4900 } as const;
const PIECE_PIXEL_BUDGET = 1_600_000;
/** Жёсткий потолок растров кусочков (~24 МиБ) и срок, в течение которого недавно показанный кусочек не вытесняется. */
const PIECE_HARD_PIXELS = 6_000_000;
const PIECE_KEEP_MS = 1500;
const GAME_CLOCK_OFFSET = 3_600_000;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/** Водопады - декоративные: белые потоки по скальным граням островов. */
const WATERFALLS: readonly { territory: number; edge: "e" | "s"; at: number }[] = [
  { territory: 1, edge: "e", at: 0.72 },
  { territory: 3, edge: "e", at: 0.34 },
  { territory: 5, edge: "e", at: 0.4 },
  { territory: 8, edge: "e", at: 0.55 },
  { territory: 10, edge: "s", at: 0.3 },
];

export class CampaignWorldRenderer {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private state: MapState | null = null;
  private world: KingdomWorld | null = null;
  private levels: number[] = [];
  private props: SceneProp[] = [];
  private scene: SceneId | null = null;
  private islands = new Map<number, { layer: Layer; river: boolean; pier: boolean; seen: number }>();
  private bridges = new Map<number, Layer>();
  private landings = new Map<number, Layer>();
  private piers = new Map<number, Layer>();
  private statics = new Map<string, Sprite>();
  private rev = new Map<number, number>();
  private revTo = new Map<number, number>();
  private gold = new Map<string, number>();
  private goldTo = new Map<string, number>();
  private fog = new FogField();
  private waterTile: HTMLCanvasElement | null = null;
  private waterPattern: CanvasPattern | null = null;
  private cloud: HTMLCanvasElement | null = null;
  private glowTex = new Map<string, HTMLCanvasElement>();
  private pieceCache = new Map<Piece, { canvas: HTMLCanvasElement; last: number; tick: number }>();
  private piecePixels = 0;
  private lastNow = 0;
  private lands = new Map<number, { layer: Layer; locked: boolean; res: number; seen: number }>();
  private ship: ShipSprites | null = null;
  /** Начало анимации раскрытия новых земель (часы кадра) и сколько она идёт; 0 - не идёт. */
  private openedAt = 0;
  private opening = Infinity;
  private items: Item[] = [];
  private fx: FxPoint[] = [];
  private ns = 1;
  private env: PieceEnv | null = null;
  private sig = "";
  /** Зимние заснеженные копии спрайтов, долина, площадь и ель - только пока идёт сезон. */
  private snowed = new WeakMap<Sprite, Sprite>();
  private valley: Layer | null = null;
  private plaza = new Plaza();
  private tree = new winterScene.TreeCache();

  private wintry(f: WinterFeature = "look") {
    return ((this.state?.winter ?? 0) & winterBit(f)) !== 0;
  }

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  /** Меняется ли ещё что-то само (раскрытие тумана, золото дороги): тогда нужны кадры, даже если камера стоит. */
  get animating() {
    if (this.openedAt) return true;
    for (const [k, v] of this.revTo) if (Math.abs((this.rev.get(k) ?? 0) - v) > 0.002) return true;
    for (const [k, v] of this.goldTo) if (Math.abs((this.gold.get(k) ?? 0) - v) > 0.002) return true;
    return false;
  }

  get inScene(): SceneId | null {
    return this.scene;
  }

  resize(w: number, h: number, dpr: number) {
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    const width = Math.max(1, Math.round(w * dpr));
    const height = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  /** Доступные большие главы (для дорог). */
  private arcs: readonly Arc[] = visibleArcs();

  setState(s: MapState) {
    const first = !this.state;
    this.state = s;
    const sig = JSON.stringify([s.seed, s.cur, s.snapshot ?? null, s.live?.map((g) => g.done) ?? null, s.solo, s.winter ?? 0]);
    if (sig !== this.sig) {
      this.sig = sig;
      this.world = createMapWorld({ cur: s.cur, seed: s.seed, snapshot: s.snapshot, live: s.live, solo: s.solo });
      this.world.winter.flags = s.winter ?? 0;
      this.levels = siteLevels({ cur: s.cur, snapshot: s.snapshot, live: s.live });
      this.props = buildProps(this.world, s.cur);
      for (const v of this.islands.values()) v.layer.cv.width = v.layer.cv.height = 0;
      this.islands.clear();
      this.dropLands();
      this.env = null;
      for (const v of this.pieceCache.values()) v.canvas.width = v.canvas.height = 0;
      this.pieceCache.clear();
      this.piecePixels = 0;
      if (this.valley) this.valley.cv.width = this.valley.cv.height = 0;
      this.valley = null;
      this.plaza.free();
    }
    for (const t of TERRITORIES) {
      this.revTo.set(t.id, territoryOpen(t.id, s.cur) ? 1 : 0);
      if (first || s.reduced) this.rev.set(t.id, this.revTo.get(t.id)!);
    }
    this.arcs = s.arcs ?? visibleArcs();
    for (const seg of arcRouteSegments(this.arcs)) {
      this.goldTo.set(seg.id, segmentGold(seg, s.cur) ? 1 : 0);
      if (first || s.reduced) this.gold.set(seg.id, this.goldTo.get(seg.id)!);
    }
  }

  /** Раскрыть новые земли: пока идёт анимация, они проступают постепенно. */
  startReveal(clock: number) {
    this.openedAt = clock;
  }

  stopReveal() {
    this.openedAt = 0;
  }

  setScene(scene: SceneId | null) {
    this.scene = scene;
  }

  private dropLands() {
    for (const v of this.lands.values()) v.layer.cv.width = v.layer.cv.height = 0;
    this.lands.clear();
  }

  dispose() {
    this.dropLands();
    if (this.valley) this.valley.cv.width = this.valley.cv.height = 0;
    this.valley = null;
    this.plaza.free();
    if (this.ship) freeShipSprites(this.ship);
    this.ship = null;
    for (const v of this.islands.values()) v.layer.cv.width = v.layer.cv.height = 0;
    for (const l of this.bridges.values()) l.cv.width = l.cv.height = 0;
    for (const l of this.landings.values()) l.cv.width = l.cv.height = 0;
    for (const l of this.piers.values()) l.cv.width = l.cv.height = 0;
    for (const v of this.pieceCache.values()) v.canvas.width = v.canvas.height = 0;
    for (const c of this.glowTex.values()) c.width = c.height = 0;
    for (const c of [this.waterTile, this.cloud]) if (c) c.width = c.height = 0;
    this.islands.clear();
    this.bridges.clear();
    this.landings.clear();
    this.piers.clear();
    this.pieceCache.clear();
    this.piecePixels = 0;
    this.glowTex.clear();
    this.statics.clear();
    this.fog.dispose();
    this.waterTile = this.cloud = this.waterPattern = null;
    this.items.length = this.fx.length = 0;
    this.props = [];
    this.world = null;
    this.env = null;
    this.canvas.width = this.canvas.height = 0;
  }

  /** Сколько пикселей занимают собственные кэши карты (для отладки и сравнения производительности). */
  get cachePixels() {
    let px = this.piecePixels;
    for (const v of this.islands.values()) px += v.layer.cv.width * v.layer.cv.height;
    for (const l of this.bridges.values()) px += l.cv.width * l.cv.height;
    for (const v of this.lands.values()) px += v.layer.cv.width * v.layer.cv.height;
    return px;
  }

  /* ------------------------------------------------------------ ресурсы ---- */

  private stat(key: string, make: () => Sprite): Sprite {
    let s = this.statics.get(key);
    if (!s) this.statics.set(key, (s = make()));
    return s;
  }

  private buildingSprite(type: BuildingType, level: number): Sprite | null {
    if (hasLeveled(type)) return leveledSprite(type, level);
    switch (type) {
      case "sawmill":
        return this.stat("sawmill", sawmillSprite);
      case "farm":
        return this.stat("farm", farmSprite);
      case "bakery":
        return this.stat("bakery", bakerySprite);
      case "tower":
        return this.stat("tower", towerSprite);
      case "castle":
        return this.stat("castle", castleSprite);
      case "market":
        return this.stat("market", marketSprite);
      case "barracks":
        return this.stat("barracks", barracksSprite);
      case "well":
        return this.stat("well", wellSprite);
      case "dock":
        return this.stat("dock", dockSprite);
      case "garden":
        return this.stat("garden", gardenSprite);
      case "armory":
        return this.stat("armory", armorySprite);
      case "apothecary":
        return this.stat("apothecary", apothecarySprite);
      case "townhall":
        return this.stat("townhall", townhallSprite);
      case "smelter":
        return this.stat("smelter", smelterSprite);
      default:
        return null;
    }
  }

  private propSprite(p: SceneProp): { s: Sprite; scale: number } | null {
    const i = p.variant;
    switch (p.kind) {
      case "tree":
        return { s: this.stat(`tree${i % 3}`, () => treeSprite(i % 3)), scale: 0.95 };
      case "stump":
        return { s: this.stat("stump", stumpSprite), scale: 0.9 };
      case "rock":
        return { s: this.stat(`rock${i % 2}`, () => rockSprite(i % 2)), scale: 0.95 };
      case "bush":
        return { s: this.stat(`bush${i % 3}`, () => bushSprite(i % 3)), scale: 0.9 };
      case "ore":
        return { s: this.stat(`ore${i % 2}`, () => oreSprite(i % 2)), scale: 0.95 };
      case "apple":
        return { s: this.stat(`apple${i % 3}`, () => fruitTreeSprite("apple", i % 3, true)), scale: 0.9 };
      case "pear":
        return { s: this.stat(`pear${i % 3}`, () => fruitTreeSprite("pear", i % 3, true)), scale: 0.9 };
      case "berry":
        return { s: this.stat(`berry${i % 3}`, () => berryBushSprite(i % 3, true)), scale: 0.85 };
      default:
        return null;
    }
  }

  private dockBuilt() {
    return (this.levels[DOCK_SITE] ?? 0) > 0;
  }

  private island(id: number, now: number): Layer {
    const river = (this.state?.cur ?? 1) >= RIVER.chapter;
    const pier = id === PIER.territory && this.dockBuilt();
    let e = this.islands.get(id);
    if (e && (e.river !== river || e.pier !== pier)) {
      e.layer.cv.width = e.layer.cv.height = 0;
      this.islands.delete(id);
      e = undefined;
    }
    if (!e) {
      e = { layer: islandSprite(id, this.state?.seed ?? 1, pier, river), river, pier, seen: now };
      if (this.wintry()) snowLayer(e.layer, TERRITORIES[id].rect, id * 101 + 7);
      this.islands.set(id, e);
    }
    e.seen = now;
    return e.layer;
  }

  private evictIslands(now: number) {
    let px = 0;
    for (const v of this.islands.values()) px += v.layer.cv.width * v.layer.cv.height;
    while (px > ISLAND_PIXEL_BUDGET) {
      let oldest = -1;
      let t = Infinity;
      for (const [id, v] of this.islands) {
        if (v.seen !== now && v.seen < t) {
          t = v.seen;
          oldest = id;
        }
      }
      if (oldest < 0) break;
      const v = this.islands.get(oldest)!;
      px -= v.layer.cv.width * v.layer.cv.height;
      v.layer.cv.width = v.layer.cv.height = 0;
      this.islands.delete(oldest);
    }
  }

  /** Острова за горизонтом: только те, чьи главы открыл сервер. Ещё не достигнутые - тёмный силуэт под облаками. */
  private drawLands(cam: Camera, now: number, t: number, vr: { x0: number; y0: number; x1: number; y1: number }, vis: (l: Layer) => boolean, layer: (l: Layer, a?: number) => void) {
    const st = this.state!;
    const end = Math.max(0, ...this.arcs.map((a) => a.to));
    const res = cam.z * this.dpr < 0.3 ? LAND_RES.far : LAND_RES.near;
    for (const land of visibleLands(end)) {
      const b = land.box;
      if (b.x1 < vr.x0 || b.x0 > vr.x1 || b.y1 < vr.y0 || b.y0 > vr.y1) continue;
      const e = this.land(land, st.cur < land.first, res, now);
      const shown = clamp01((this.opening - OPENING.landAt) / OPENING.landMs);
      if (vis(e) && shown > 0) layer(e, ease(shown));
      if (st.cur < land.first) this.cloudsOver(cam, t, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, land.zone);
    }
    this.evictLands(now);
    this.drawShips(cam, end);
  }

  private land(land: Land, locked: boolean, res: number, now: number): Layer {
    let e = this.lands.get(land.zone);
    if (e && (e.locked !== locked || e.res !== res)) {
      e.layer.cv.width = e.layer.cv.height = 0;
      e = undefined;
    }
    if (!e) this.lands.set(land.zone, (e = { layer: landSprite(land, this.world!, locked, res, this.wintry()), locked, res, seen: now }));
    e.seen = now;
    return e.layer;
  }

  private evictLands(now: number) {
    let px = 0;
    for (const v of this.lands.values()) px += v.layer.cv.width * v.layer.cv.height;
    for (const [id, v] of [...this.lands].sort((a, b) => a[1].seen - b[1].seen)) {
      if (px <= LAND_PIXEL_BUDGET) break;
      if (v.seen === now) continue;
      px -= v.layer.cv.width * v.layer.cv.height;
      v.layer.cv.width = v.layer.cv.height = 0;
      this.lands.delete(id);
    }
  }

  private cloudsOver(cam: Camera, t: number, x: number, y: number, seed: number) {
    const c = this.ctx;
    const z = cam.z;
    const tex = this.cloudTex();
    c.globalAlpha = 0.6;
    for (let i = 0; i < 4; i++) {
      const ph = i * 1.7 + seed;
      const r = (260 + (i % 3) * 60) * z;
      const X = (x + Math.cos(ph) * 420 + Math.sin(t * 0.07 + ph) * 50) * z + cam.x;
      const Y = (y + Math.sin(ph * 1.3) * 170) * z + cam.y;
      c.drawImage(tex, X - r, Y - r * 0.6, r * 2, r * 1.2);
    }
    c.globalAlpha = 1;
  }

  /** Корабли по состоянию королевства: наш - в родных водах или у норы, трофейный - рядом с бухтой. */
  private drawShips(cam: Camera, end: number) {
    const ships = this.state!.snapshot?.ships;
    if (end < NEW_FROM || !ships) return;
    const [home, trophy] = ships;
    // 5 - зона Варрена (`INTERIORS.warren`)
    const warren = home === 2 ? LANDS.find((l) => l.def.id === 5) : undefined;
    if (home === 1) this.shipAt(cam, iso(OPEN_SEA[0], OPEN_SEA[1]), false);
    // у норы: под берегом земли, в море
    else if (warren) this.shipAt(cam, { x: (warren.box.x0 + warren.box.x1) / 2 + 300, y: warren.box.y1 + 120 }, false);
    if (trophy) this.shipAt(cam, iso(OPEN_SEA[0] + 620, OPEN_SEA[1] - 260), true);
  }

  private shipAt(cam: Camera, q: { x: number; y: number }, captured: boolean) {
    const z = cam.z * (captured ? 0.86 : 1);
    const X = q.x * cam.z + cam.x;
    const Y = q.y * cam.z + cam.y;
    if (X < -600 * z || X > this.W + 600 * z || Y < -600 * z || Y > this.H + 300 * z) return;
    this.ship ??= buildShipSprites(9, true, 2, false);
    const c = this.ctx;
    // захваченный - тот же тёмный корпус, что и в море
    if (captured) c.filter = "brightness(0.55) saturate(0.8)";
    this.spr(this.ship.base, X, Y, z);
    this.spr(this.ship.rig, X, Y, z);
    if (captured) c.filter = "none";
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

  draw(cam: Camera, clock: number) {
    // игровые функции рисования ждут «взрослые» часы страницы (часть анимаций считает время минус смещение): добавляем запас
    const now = clock + GAME_CLOCK_OFFSET;
    const st = this.state;
    const world = this.world;
    if (!st || !world || this.W === 0) return;
    const c = this.ctx;
    const dt = Math.min(0.1, Math.max(0, (now - (this.lastNow || now)) / 1000));
    this.lastNow = now;
    for (const [id, to] of this.revTo) {
      const v = this.rev.get(id) ?? 0;
      this.rev.set(id, v < to ? Math.min(to, v + dt * REVEAL_SPEED) : Math.max(to, v - dt * REVEAL_SPEED));
    }
    for (const [id, to] of this.goldTo) {
      const v = this.gold.get(id) ?? 0;
      this.gold.set(id, v < to ? Math.min(to, v + dt * GOLD_SPEED) : Math.max(to, v - dt * GOLD_SPEED));
    }
    const t = st.reduced ? 12 : now / 1000;
    const z = cam.z;
    this.opening = this.openedAt ? clock - this.openedAt : Infinity;
    if (this.opening >= OPENING.end) this.openedAt = 0;
    // дорога чуть расширяется при отдалении (в экранных пикселях), но не исчезает
    this.ns = Math.min(2.4, Math.pow(z, -0.5));
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.globalAlpha = 1;

    if (this.scene) {
      this.drawScene(cam, now);
      return;
    }
    const vr = visibleRect(cam, { w: this.W, h: this.H }, 240);
    const P = (gx: number, gy: number) => ({ X: (gx - gy) * ISO_X * z + cam.x, Y: (gx + gy) * ISO_Y * z + cam.y });

    this.drawWater(cam, t);
    this.drawRiver(cam, t);

    const vis = (l: Layer) => {
      const x1 = l.sx0 + l.cv.width * l.k;
      const y1 = l.sy0 + l.cv.height * l.k;
      return x1 > vr.x0 && l.sx0 < vr.x1 && y1 > vr.y0 && l.sy0 < vr.y1;
    };
    const layer = (l: Layer, a = 1) => {
      if (a < 1) c.globalAlpha = a;
      c.drawImage(l.cv, l.sx0 * z + cam.x, l.sy0 * z + cam.y, l.cv.width * l.k * z, l.cv.height * l.k * z);
      if (a < 1) c.globalAlpha = 1;
    };

    // острова, мосты
    for (const tt of TERRITORIES) {
      const k = this.rev.get(tt.id) ?? 0;
      const R = tt.rect;
      const west = iso(R.x0, R.y1).x;
      const east = iso(R.x1, R.y0).x;
      const top = iso(R.x0, R.y0).y;
      const bottom = iso(R.x1, R.y1).y;
      if (!(east + 90 > vr.x0 && west - 90 < vr.x1 && bottom + 90 > vr.y0 && top - 90 < vr.y1)) continue;
      const br = this.bridge(tt.id);
      if (br && k > 0.02) layer(br, ease(clamp01(k * 1.4)));
      this.shore(tt.id, cam, t);
      // силуэт: закрытая или далёкая территория - без деталей (и без спойлеров)
      this.silhouette(tt.id, cam);
      if (k > 0.02 && z >= LOD_ISLAND) {
        const l = this.island(tt.id, now);
        if (vis(l)) layer(l, ease(clamp01(k * 1.3)));
      }
    }
    this.evictIslands(now);
    this.drawLands(cam, now, t, vr, vis, layer);
    if (this.wintry() && this.wintry("valley")) layer((this.valley ??= winterScene.valleyLayer()));
    if (this.wintry("tree")) this.plaza.ground(c, (x, y) => P(x, y), z, this.W, this.H, (id) => (this.levels[id] ?? 0) > 0);
    this.drawPiers(cam, vis, layer);
    this.drawWaterfalls(cam, t);
    this.drawRoads(cam, t);

    const open = (terr: number) => this.rev.get(terr) ?? 0;
    const items = this.items;
    items.length = 0;
    this.fx.length = 0;
    this.collectProps(items, cam, open);
    this.collectWinter(items, cam, st);
    this.collectBuildings(items, cam, open, st, t, now);
    this.collectPieces(items, cam, open, st, now);
    if (st.cur >= THRESHOLD_FROM && this.arcs.some((a) => a.to > THRESHOLD_FROM) && z >= 0.07) collectThreshold(items, c, cam, t, this.W, this.H);
    this.collectLairs(items, cam, open, st);
    this.collectBosses(items, cam, open, st, now);
    this.collectResidents(items, cam, now);
    this.collectBoat(items, cam, st, now);
    // лисий остров: поселение лисиц рисует игра (только вид)
    if (open(7) > 0.5 && z >= 0.18) drawIsle(c, (x: number, y: number) => P(x, y), z, this.W, this.H, world, now);
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (st.fx > 0) this.drawFx(t, z, st);

    this.drawFog(cam, t, st);
    if (st.fx > 0) this.drawClouds(cam, t);
    this.drawPage(cam, t);
  }

  /** Нераскрытая «левая страница»: море поверх новых земель, край которого уходит влево, как перелистываемый лист. */
  private drawPage(cam: Camera, t: number) {
    if (this.opening >= OPENING.wipeAt + OPENING.wipeMs) return;
    const c = this.ctx;
    const k = ease(clamp01((this.opening - OPENING.wipeAt) / OPENING.wipeMs));
    const far = worldBounds(Math.max(0, ...this.arcs.map((a) => a.to))).x0 - 600;
    const edge = (WORLD_BOUNDS.x0 + (far - WORLD_BOUNDS.x0) * k) * cam.z + cam.x;
    if (edge <= 0) return;
    c.save();
    c.beginPath();
    c.rect(0, 0, edge, this.H);
    c.clip();
    this.drawWater(cam, t);
    c.restore();
    if (k <= 0) return;
    const w = Math.max(24, 260 * cam.z);
    const fold = c.createLinearGradient(edge - w, 0, edge + w * 0.35, 0);
    fold.addColorStop(0, "rgba(255,255,255,0)");
    fold.addColorStop(0.7, "rgba(255,255,255,0.35)");
    fold.addColorStop(0.76, "rgba(12,44,66,0.3)");
    fold.addColorStop(1, "rgba(12,44,66,0)");
    c.globalAlpha = Math.sin(Math.PI * Math.min(0.92, k + 0.08));
    c.fillStyle = fold;
    c.fillRect(edge - w, 0, w * 1.35, this.H);
    c.globalAlpha = 1;
  }

  private spr(s: Sprite, X: number, Y: number, z: number, alpha = 1) {
    const c = this.ctx;
    if (alpha < 1) c.globalAlpha = alpha;
    if (this.wintry()) {
      let snow = this.snowed.get(s);
      if (!snow) this.snowed.set(s, (snow = snowSprite(s)));
      s = snow;
    }
    c.drawImage(s.cv, X - s.ax * z, Y - s.ay * z, s.cv.width * s.k * z, s.cv.height * s.k * z);
    if (alpha < 1) c.globalAlpha = 1;
  }

  private drawWater(cam: Camera, t: number) {
    const c = this.ctx;
    const g = c.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, this.wintry() ? "#8fbbd6" : "#74c9db");
    g.addColorStop(1, this.wintry() ? "#46759d" : "#3c9bbf");
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
    const pat = this.waterPat();
    if (!pat) return;
    const sc = Math.min(1.6, Math.max(0.5, cam.z * 1.1));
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

  /** Русло реки игры (NAV): светлее воды вокруг, течение идёт вниз по склону. */
  private drawRiver(cam: Camera, t: number) {
    if (cam.z < 0.08) return;
    const c = this.ctx;
    const z = cam.z;
    const R = NAV[0];
    const pts = [iso(R.x0, R.y0), iso(R.x1, R.y0), iso(R.x1, R.y1), iso(R.x0, R.y1)].map((p) => ({ x: p.x * z + cam.x, y: p.y * z + cam.y }));
    if (Math.max(...pts.map((p) => p.x)) < 0 || Math.min(...pts.map((p) => p.x)) > this.W || Math.max(...pts.map((p) => p.y)) < 0 || Math.min(...pts.map((p) => p.y)) > this.H) return;
    c.save();
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.clip();
    c.fillStyle = "rgba(190,240,250,0.16)";
    c.fillRect(0, 0, this.W, this.H);
    const pat = this.waterPat();
    if (pat) {
      pat.setTransform(new DOMMatrix().translate(cam.x * 0.2 - t * 26, cam.y * 0.2 + t * 38).scale(Math.min(1.6, Math.max(0.5, z * 1.2))));
      c.globalAlpha = 0.7;
      c.fillStyle = pat;
      c.fillRect(0, 0, this.W, this.H);
    }
    c.restore();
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
    c.lineWidth = Math.max(5, 70 * z);
    c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.38 + 0.14 * Math.sin(t * 1.3 + id)})`;
    c.lineWidth = Math.max(1.5, 22 * z);
    c.stroke();
  }

  /** Лёгкий силуэт острова. Под туманом и вдали заменяет полный спрайт. */
  private silhouette(id: number, cam: Camera) {
    const c = this.ctx;
    const z = cam.z;
    const R = TERRITORIES[id].rect;
    const tl = iso(R.x0, R.y0);
    const rr = iso(R.x1, R.y0);
    const bb = iso(R.x1, R.y1);
    const ll = iso(R.x0, R.y1);
    const X = (p: Pt) => p.x * z + cam.x;
    const Y = (p: Pt, d = 0) => p.y * z + cam.y + d * z;
    c.fillStyle = this.wintry() ? "#7f97b0" : "#6e5338";
    c.beginPath();
    c.moveTo(X(ll), Y(ll));
    c.lineTo(X(bb), Y(bb));
    c.lineTo(X(rr), Y(rr));
    c.lineTo(X(rr), Y(rr, 46));
    c.lineTo(X(bb), Y(bb, 46));
    c.lineTo(X(ll), Y(ll, 46));
    c.closePath();
    c.fill();
    c.fillStyle = this.wintry() ? ((this.rev.get(id) ?? 0) > 0.02 ? "#eef6fd" : "#b7c9db") : (this.rev.get(id) ?? 0) > 0.02 ? "#7fc063" : "#5f8a62";
    c.beginPath();
    c.moveTo(X(tl), Y(tl));
    c.lineTo(X(rr), Y(rr));
    c.lineTo(X(bb), Y(bb));
    c.lineTo(X(ll), Y(ll));
    c.closePath();
    c.fill();
  }

  private pierLayer(kind: "home" | "fox"): Layer {
    const key = kind === "home" ? 0 : 1;
    let l = this.piers.get(key);
    if (!l) this.piers.set(key, (l = pierSprite(kind === "home" ? PIER : FOX_PIER)));
    return l;
  }

  private drawPiers(cam: Camera, vis: (l: Layer) => boolean, layer: (l: Layer, a?: number) => void) {
    const st = this.state!;
    if (cam.z < LOD_ISLAND) return;
    if (this.dockBuilt() && (this.rev.get(PIER.territory) ?? 0) > 0.5) {
      const l = this.pierLayer("home");
      if (vis(l)) layer(l);
    }
    if ((this.rev.get(FOX_PIER.territory) ?? 0) > 0.5) {
      const l = this.pierLayer("fox");
      if (vis(l)) layer(l, ease(clamp01(this.rev.get(FOX_PIER.territory) ?? 0)));
    }
    for (const lg of openLandings(st.cur)) {
      if ((this.rev.get(lg.territory) ?? 0) < 0.5) continue;
      let l = this.landings.get(lg.id);
      if (!l) this.landings.set(lg.id, (l = landingSprite(lg.id)));
      if (vis(l)) layer(l);
    }
  }

  /** Водопады: белые потоки по скальным граням островов (декор), пена у основания. */
  private drawWaterfalls(cam: Camera, t: number) {
    const z = cam.z;
    if (z < 0.16) return;
    const c = this.ctx;
    for (const wf of WATERFALLS) {
      if ((this.rev.get(wf.territory) ?? 0) < 0.6) continue;
      const R = TERRITORIES[wf.territory].rect;
      const a = wf.edge === "e" ? iso(R.x1, R.y0 + (R.y1 - R.y0) * wf.at) : iso(R.x0 + (R.x1 - R.x0) * wf.at, R.y1);
      const X = a.x * z + cam.x;
      const Y = a.y * z + cam.y;
      if (X < -60 || X > this.W + 60 || Y < -60 || Y > this.H + 100) continue;
      const H = 46 * z;
      const w = 15 * z;
      c.save();
      c.fillStyle = "rgba(220,246,255,0.55)";
      c.fillRect(X - w / 2, Y, w, H);
      c.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const off = (t * (0.9 + i * 0.13) + i * 0.27) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.85 - off * 0.5})`;
        c.lineWidth = Math.max(1, 2.2 * z);
        const x = X - w / 2 + (w * (i + 0.5)) / 4;
        c.beginPath();
        c.moveTo(x, Y + H * off);
        c.lineTo(x, Y + Math.min(H, H * off + 12 * z));
        c.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.7 + i / 3) % 1;
        c.fillStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`;
        c.beginPath();
        c.ellipse(X + (i - 1) * 5 * z, Y + H + 2 * z, (7 + ph * 12) * z, (3 + ph * 4) * z, 0, 0, TWO_PI);
        c.fill();
      }
      c.restore();
    }
  }

  /** Ломаная отрезка от доли `from` до доли `to` (по длине), только части нужного вида. */
  private strokeRange(parts: readonly RoutePart[], cam: Camera, from: number, to: number, only: "land" | "sea") {
    if (to <= from) return;
    const c = this.ctx;
    const z = cam.z;
    let total = 0;
    for (const p of parts) total += p.len;
    const a = total * from;
    const b = total * to;
    let acc = 0;
    for (const part of parts) {
      const p0 = acc;
      const p1 = acc + part.len;
      acc = p1;
      if (p1 <= a || p0 >= b || part.kind !== only) continue;
      const s = Math.max(a, p0) - p0;
      const e = Math.min(b, p1) - p0;
      const pts = part.pts;
      let run = 0;
      let started = false;
      c.beginPath();
      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        const r0 = run;
        const r1 = run + d;
        run = r1;
        if (r1 <= s || r0 >= e) continue;
        const k0 = d ? Math.max(0, (s - r0) / d) : 0;
        const k1 = d ? Math.min(1, (e - r0) / d) : 1;
        const x0 = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k0;
        const y0 = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k0;
        if (!started) {
          c.moveTo(x0 * z + cam.x, y0 * z + cam.y);
          started = true;
        }
        c.lineTo((pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k1) * z + cam.x, (pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k1) * z + cam.y);
      }
      if (started) c.stroke();
    }
  }

  /**
   * Дорога главного маршрута: тонкая, по суше между зданиями; по воде - пунктир маршрута лодки. Пройденное золотое, дальше серое
   * (суша - серая дорога, море - серый пунктир). Туман поверх скрывает закрытые территории.
   */
  private drawRoads(cam: Camera, t: number) {
    const c = this.ctx;
    const z = cam.z;
    const w = this.ns * z;
    const segs = arcRouteSegments(this.arcs);
    c.lineCap = "round";
    c.lineJoin = "round";
    const onScreen = (seg: (typeof segs)[number]) => {
      for (const part of seg.parts) {
        for (const p of part.pts) {
          const X = p.x * z + cam.x;
          const Y = p.y * z + cam.y;
          if (X > -60 && X < this.W + 60 && Y > -60 && Y < this.H + 60) return true;
        }
      }
      return seg.len * z > Math.min(this.W, this.H) * 0.5;
    };
    const live = segs.filter(onScreen);
    // суша: тонкая линия без обводки и свечения (серая - впереди, золотая - пройденное)
    c.setLineDash([]);
    for (const seg of live) {
      const g = this.gold.get(seg.id) ?? 0;
      c.strokeStyle = "rgba(196,190,176,0.95)";
      c.lineWidth = 3.4 * w;
      this.strokeRange(seg.parts, cam, g, 1, "land");
      if (g > 0.001) {
        c.strokeStyle = "#f0bd3a";
        c.lineWidth = 2.8 * w;
        this.strokeRange(seg.parts, cam, 0, g, "land");
      }
    }
    // морской маршрут: пунктир по воде
    for (const seg of live) {
      const beyond = seg.to >= NEW_FROM;
      const upto = beyond ? clamp01((this.opening - OPENING.routeAt) / OPENING.routeMs) : 1;
      const g = Math.min(upto, this.gold.get(seg.id) ?? 0);
      const min = beyond ? 1 : 0;
      c.setLineDash([Math.max(7 * min, 8 * w), Math.max(6 * min, 8 * w)]); // на обзоре дальний маршрут не теряется
      c.lineDashOffset = -t * 10 * w;
      c.strokeStyle = "rgba(235,240,248,0.65)";
      c.lineWidth = Math.max(1.8 * min, 2.2 * w);
      this.strokeRange(seg.parts, cam, g, upto, "sea");
      if (g > 0.001) {
        c.strokeStyle = "#ffd75e";
        c.lineWidth = Math.max(2 * min, 2.4 * w);
        this.strokeRange(seg.parts, cam, 0, g, "sea");
      }
    }
    c.setLineDash([]);
    c.lineDashOffset = 0;
  }

  /* ----------------------------------------------------------- предметы ---- */

  private collectProps(items: Item[], cam: Camera, open: (t: number) => number) {
    const z = cam.z;
    if (z < 0.07) return;
    // на дальнем плане рисуем не все деревья: острова выглядят живыми, а кадр лёгким
    const stride = z < 0.12 ? 4 : z < 0.2 ? 2 : 1;
    let n = 0;
    for (const p of this.props) {
      n++;
      if (stride > 1 && n % stride) continue;
      if (z < 0.22 && (p.kind === "bush" || p.kind === "stump" || p.kind === "berry")) continue;
      const k = open(p.territory);
      if (k <= 0.03) continue;
      const X = p.x * z + cam.x;
      const Y = p.y * z + cam.y;
      if (X < -140 || X > this.W + 140 || Y < -60 || Y > this.H + 260) continue;
      const ps = this.propSprite(p);
      if (!ps) continue;
      items.push({ y: p.y, draw: () => this.spr(ps.s, X, Y, z * ps.scale, clamp01(k * 1.6)) });
    }
  }

  private collectBuildings(items: Item[], cam: Camera, open: (t: number) => number, st: MapState, t: number, now: number) {
    const z = cam.z;
    const world = this.world!;
    for (const s of SITES) {
      const k = open(s.territory);
      if (k <= 0.03) continue;
      const level = this.levels[s.id] ?? 0;
      const state = siteState(s.id, level, st.cur);
      if (state === "none") continue;
      if (state === "ghost" && z < 0.2) continue;
      const sp = this.buildingSprite(s.type, Math.max(1, level));
      if (!sp) continue;
      const q = iso(s.x, s.y);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X < -280 || X > this.W + 280 || Y < -80 || Y > this.H + 380) continue;
      const built = state === "built";
      const a = clamp01(k * 1.6) * (built ? 1 : 0.28 + 0.07 * Math.sin(t * 2.2));
      items.push({
        y: q.y,
        draw: () => {
          this.spr(sp, X, Y, z, a);
          if (built && k > 0.9 && z >= 0.3) {
            if (s.type === "smelter") drawSmelterLive(this.ctx, X, Y, z, now, false, 0, 0);
            else if (s.type === "townhall") drawTownhallLive(this.ctx, X, Y, z, now, world.hour(now));
          }
        },
      });
      if (built && st.fx > 0 && hasLeveled(s.type)) this.fx.push({ type: s.type, level: Math.max(1, level), x: X, y: Y, id: s.id, fade: k });
    }
  }

  private pieceEnv(cam: Camera, now: number): PieceEnv {
    const z = cam.z;
    const e = (this.env ??= { c: this.ctx, P: (x: number, y: number) => ({ X: x, Y: y }), z: 1, world: this.world!, now: 0, night: 0, gate: 0, W: 0, H: 0, lights: [] });
    e.c = this.ctx;
    e.P = (x: number, y: number) => ({ X: (x - y) * ISO_X * z + cam.x, Y: (x + y) * ISO_Y * z + cam.y });
    e.z = z;
    e.world = this.world!;
    e.now = now;
    e.night = 0;
    e.gate = this.world!.gateOpen ? 1 : 0;
    e.W = this.W;
    e.H = this.H;
    e.lights = [];
    return e;
  }

  private addPieces(items: Item[], cam: Camera, pcs: readonly Piece[], active: (p: Piece) => number, now: number) {
    const z = cam.z;
    const far = z < 0.25;
    for (const pc of pcs) {
      if (far && pc.margin < 70) continue;
      const k = active(pc);
      if (k <= 0.03) continue;
      const X = (pc.x - pc.y) * ISO_X * z + cam.x;
      const Y = (pc.x + pc.y) * ISO_Y * z + cam.y;
      const m = pc.margin * z;
      if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
      items.push({
        y: (pc.x + pc.y) * ISO_Y,
        draw: () => {
          if (k < 1) this.ctx.globalAlpha = clamp01(k * 1.6);
          this.drawPiece(pc, this.pieceEnv(cam, now));
          if (k < 1) this.ctx.globalAlpha = 1;
        },
      });
    }
  }

  private collectPieces(items: Item[], cam: Camera, open: (t: number) => number, st: MapState, now: number) {
    if (cam.z < 0.07) return;
    const cur = st.cur;
    this.addPieces(items, cam, structPieces(), (pc) => (pieceActive(pc, cur, () => true) ? open(pc.terr) : 0), now);
    if (cur >= MOUNTAIN.chapter) this.addPieces(items, cam, mountainPieces(), () => open(MOUNTAIN.territory), now);
    if (cur >= HEN.chapter) this.addPieces(items, cam, henPieces(), () => open(HEN.territory), now);
    if (cur >= ANCIENT.chapter) this.addPieces(items, cam, ancientPieces(), () => open(ANCIENT.territory), now);
  }

  /** Кусочек сооружения: статичные кэшируем в небольшом растре (как в игре), остальные рисуем напрямую. */
  private drawPiece(piece: Piece, env: PieceEnv) {
    const bounds = piece.raster;
    if (!bounds || env.z > 1.05) {
      piece.draw(env);
      return;
    }
    const [left, top, right, bottom] = bounds;
    const z = env.z;
    const o = env.P(piece.x, piece.y);
    const scale = 2;
    const period = piece.rasterPeriod;
    const tick = period ? env.now - ((env.now + piece.x * 0.31) % period) : 0;
    let entry = this.pieceCache.get(piece);
    if (!entry) {
      const pw = Math.ceil((right - left) * scale);
      const ph = Math.ceil((bottom - top) * scale);
      // вытесняем только давно не показанные кусочки: бюджет, не вмещающий видимые, раньше выбивал кусочки текущего кадра
      // и каждый кадр заново создавал тысячи canvas
      while (this.pieceCache.size && this.piecePixels + pw * ph > PIECE_PIXEL_BUDGET) {
        let oldest: Piece | undefined;
        let time = env.now - PIECE_KEEP_MS;
        for (const [key, v] of this.pieceCache) {
          if (v.last < time) {
            oldest = key;
            time = v.last;
          }
        }
        if (!oldest) break;
        const old = this.pieceCache.get(oldest)!.canvas;
        this.piecePixels -= old.width * old.height;
        old.width = old.height = 0;
        this.pieceCache.delete(oldest);
      }
      if (this.piecePixels + pw * ph > PIECE_HARD_PIXELS) {
        piece.draw(env);
        return;
      }
      const cv = document.createElement("canvas");
      cv.width = pw;
      cv.height = ph;
      entry = { canvas: cv, last: env.now, tick: -Infinity };
      this.pieceCache.set(piece, entry);
      this.piecePixels += pw * ph;
    }
    if (Math.abs(entry.tick - tick) >= 1) {
      const g = entry.canvas.getContext("2d");
      if (!g) {
        piece.draw(env);
        return;
      }
      g.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
      g.clearRect(left, top, right - left, bottom - top);
      const P = (x: number, y: number) => ({ X: (x - piece.x - (y - piece.y)) * ISO_X, Y: (x - piece.x + (y - piece.y)) * ISO_Y });
      piece.draw({ ...env, c: g, P, z: 1, now: tick, lights: [] });
      if (this.wintry()) {
        g.globalCompositeOperation = "source-atop";
        g.fillStyle = "rgba(236,245,253,0.45)";
        g.fillRect(left, top, right - left, bottom - top);
        g.globalCompositeOperation = "source-over";
      }
      entry.tick = tick;
    }
    entry.last = env.now;
    this.ctx.drawImage(entry.canvas, o.X + left * z, o.Y + top * z, (right - left) * z, (bottom - top) * z);
  }

  /** Ель на площади и лес с домиком в долине. */
  private collectWinter(items: Item[], cam: Camera, st: MapState) {
    const z = cam.z;
    const add = (x: number, y: number, draw: (X: number, Y: number) => void) => {
      const q = iso(x, y);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X > -200 && X < this.W + 200 && Y > -100 && Y < this.H + 400) items.push({ y: q.y, draw: () => draw(X, Y) });
    };
    const stage = st.winterTree ?? 0;
    if (this.wintry("tree") && stage >= 4)
      add(TREE.x, TREE.y, (X, Y) => this.tree.draw(this.ctx, X, Y, z * TREE_SCALE, { stage, have: {}, orn: [], litAt: 0 }, 0));
    if (!this.wintry() || !this.wintry("valley") || z < LOD_ISLAND) return;
    for (const p of winterScene.PROPS) {
      if (p.kind === "fir") add(p.x, p.y, (X, Y) => fir(this.ctx, X, Y, z, { x: p.x, y: p.y, v: p.v, size: p.size ?? 1 }));
      else if (p.kind === "cabin") add(p.x, p.y, (X, Y) => winterScene.cabin({ c: this.ctx, z, now: 4000, night: 0, glow: () => {} }, X, Y));
    }
  }

  private collectLairs(items: Item[], cam: Camera, open: (t: number) => number, st: MapState) {
    const z = cam.z;
    if (z < 0.2) return;
    for (const l of LAIRS) {
      if (st.cur < l.chapter) continue;
      const k = open(l.territory);
      if (k <= 0.03) continue;
      const q = iso(l.x, l.y);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X < -160 || X > this.W + 160 || Y < -120 || Y > this.H + 200) continue;
      const sp = this.stat("lair", lairSprite);
      items.push({ y: q.y, draw: () => this.spr(sp, X, Y, z, clamp01(k * 1.6)) });
    }
  }

  private collectBosses(items: Item[], cam: Camera, open: (t: number) => number, st: MapState, now: number) {
    const z = cam.z;
    if (z < 0.3) return;
    for (const pl of CHAPTER_PLACES) {
      const b = pl.boss;
      if (!b || b.scene) continue;
      const state = bossState(pl.chapter, st.cur, b.kind, liveBossDone(pl.chapter, st.live));
      if (state === "hidden") continue;
      const terr = TERRITORIES.find((tt) => b.at[0] >= tt.rect.x0 && b.at[0] <= tt.rect.x1 && b.at[1] >= tt.rect.y0 && b.at[1] <= tt.rect.y1);
      if (terr && open(terr.id) < 0.9) continue;
      const q = iso(b.at[0], b.at[1]);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X < -160 || X > this.W + 160 || Y < -200 || Y > this.H + 200) continue;
      items.push({ y: q.y + 1, draw: () => drawBossMini(this.ctx, { kind: b.kind, X, Y, z, now, dpr: this.dpr, defeated: state === "defeated", badge: false }) });
    }
  }

  /** Жители: только настоящие из сохранения, положение считает та же формула, что в игре. */
  private collectResidents(items: Item[], cam: Camera, now: number) {
    const z = cam.z;
    const world = this.world!;
    if (z < 0.4 || !world.residents.length) return;
    const t = now / 1000;
    for (const r of world.shownResidents()) {
      if (!world.residentAt(r, now)) continue;
      const a = RESIDENT_POS.a;
      const o = RESIDENT_POS.o;
      const q = iso(RESIDENT_POS.x, RESIDENT_POS.y);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      if (X < -60 || X > this.W + 60 || Y < -60 || Y > this.H + 60) continue;
      const ang = Math.atan2((Math.sin(a) + Math.cos(a)) * ISO_Y, (Math.cos(a) - Math.sin(a)) * ISO_X);
      const skin = WOOL_SKINS[residentColor(r.id)];
      const kid = r.kid;
      const id = r.id;
      items.push({
        y: q.y,
        draw: () => {
          const c = this.ctx;
          const rad = SHEEP_R * (kid ? 0.5 : 0.7) * z;
          c.globalAlpha = clamp01(o);
          c.fillStyle = "rgba(20,40,20,0.22)";
          c.beginPath();
          c.ellipse(X, Y + rad * 0.15, rad * 0.85, rad * 0.38, 0, 0, TWO_PI);
          c.fill();
          c.save();
          c.translate(X, Y);
          c.scale(1, 0.86);
          drawCreatureCached(c, skin, 0, 0, rad, ang, t * 4.6 + id, 1, 1, this.dpr, t);
          c.restore();
          c.globalAlpha = 1;
        },
      });
    }
  }

  /** Лодка построена целью главы 18: до неё её нет, после - стоит у причала дома. */
  private collectBoat(items: Item[], cam: Camera, st: MapState, now: number) {
    const z = cam.z;
    const built = st.cur > 18 || (st.cur === 18 && liveGoalDone(18, "boat", st.live));
    if (!built || z < 0.25 || (this.rev.get(0) ?? 0) < 0.9) return;
    const b = BOAT_BERTHS[0];
    const q = iso(b.x, b.y);
    const X = q.x * z + cam.x;
    const Y = q.y * z + cam.y;
    if (X < -140 || X > this.W + 140 || Y < -140 || Y > this.H + 140) return;
    const view = { id: 1, built: true, x: b.x, y: b.y, ang: b.ang, sang: b.ang, track: "idle", back: false, oar: 0, speed: 0, px: b.x, py: b.y, wakeAt: -1e9 } as unknown as BoatView;
    const P = (x: number, y: number) => ({ X: (x - y) * ISO_X * z + cam.x, Y: (x + y) * ISO_Y * z + cam.y });
    items.push({
      y: q.y,
      draw: () => {
        drawBoatBack(this.ctx, P, z, view, now, 12);
        drawBoatFront(this.ctx, P, z, view, now, 12);
      },
    });
  }

  /** Дым, огонь, окна, флаги: поверх зданий, по точкам эффектов самих спрайтов. */
  private drawFx(t: number, z: number, st: MapState) {
    if (z < 0.25) return;
    const c = this.ctx;
    for (const f of this.fx) {
      const fx = buildingFx(f.type, f.level);
      if (!fx.windows && !fx.fire && !fx.smoke && !fx.flags && !fx.lamps) continue;
      const a = clamp01(f.fade * 1.6);
      for (const w of fx.windows ?? []) this.glow(f.x + w.dx * z, f.y + w.dy * z, 26 * z, "255,214,120", (0.3 + 0.08 * Math.sin(t * 1.7 + f.id)) * a);
      for (const l of fx.lamps ?? []) this.glow(f.x + l.dx * z, f.y + l.dy * z, 30 * z, "255,214,120", 0.32 * a);
      for (const fi of fx.fire ?? []) this.glow(f.x + fi.dx * z, f.y + fi.dy * z, fi.r * 1.4 * z, "255,140,50", (0.45 + 0.12 * Math.sin(t * 9 + f.id) * Math.sin(t * 5.3)) * a);
      for (const s of fx.smoke ?? []) {
        for (let i = 0; i < (st.fx > 1 ? 3 : 2); i++) {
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

  /** Туман: одна мягкая маска на весь мир (границы естественные) + дрейфующие облака над закрытыми островами. */
  private drawFog(cam: Camera, t: number, st: MapState) {
    const c = this.ctx;
    const z = cam.z;
    this.fog.update(this.rev);
    this.fog.draw(c, cam);
    const tex = this.cloudTex();
    for (const tt of TERRITORIES) {
      const k = this.rev.get(tt.id) ?? 0;
      if (k >= 0.999) continue;
      const fog = 1 - k;
      const mid = FogField.center(tt.id);
      const X0 = mid.x * z + cam.x;
      const Y0 = mid.y * z + cam.y;
      if (X0 < -700 * z || X0 > this.W + 700 * z || Y0 < -400 * z || Y0 > this.H + 400 * z) continue;
      const n = st.fx > 0 ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const ph = i * 1.7 + tt.id;
        const out = 1 + k * 1.6;
        const X = X0 + (Math.cos(ph) * 340 * out + Math.sin(t * 0.07 + ph) * 60) * z;
        const Y = Y0 + (Math.sin(ph * 1.3) * 150 * out + Math.cos(t * 0.06 + ph) * 24) * z;
        const r = (190 + (i % 3) * 50) * z;
        c.globalAlpha = Math.min(0.8, 0.85 * fog) * (0.65 + 0.35 * Math.sin(t * 0.4 + ph));
        c.drawImage(tex, X - r, Y - r * 0.6, r * 2, r * 1.2);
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
    for (let i = 0; i < 10; i++) {
      const rad = 260 + (i % 4) * 90;
      const x = b.x0 + ((i * 0.137 + 0.05 + t * (0.0024 + (i % 3) * 0.0006)) % 1.0) * w;
      const y = b.y0 + ((i * 0.31 + 0.1) % 1) * (b.y1 - b.y0);
      const X = x * z + cam.x;
      const Y = y * z + cam.y;
      const r = rad * z;
      if (X + r < 0 || X - r > this.W || Y + r < 0 || Y - r > this.H) continue;
      c.drawImage(tex, X - r, Y - r * 0.55, r * 2, r * 1.1);
    }
    c.globalAlpha = 1;
  }

  /* ----------------------------------------------------- подземные сцены ---- */

  /** Подземная изометрическая сцена (шахта, храм): пол и стены зоны, её предметы и противник сцены; без полной темноты, чтобы читалась. */
  private drawScene(cam: Camera, now: number) {
    const c = this.ctx;
    const z = cam.z;
    const st = this.state!;
    const scene = this.scene!;
    const world = this.world!;
    const def = INTERIORS[SCENE_INTERIOR[scene]];
    c.fillStyle = "#12141b";
    c.fillRect(0, 0, this.W, this.H);
    const P = (x: number, y: number) => ({ X: (x - y) * ISO_X * z + cam.x, Y: (x + y) * ISO_Y * z + cam.y });
    drawMineFloor(c, P, z, world, def, now);
    const items: Item[] = [];
    const env = this.pieceEnv(cam, now);
    for (const pc of zonePieces(world, def)) {
      const X = (pc.x - pc.y) * ISO_X * z + cam.x;
      const Y = (pc.x + pc.y) * ISO_Y * z + cam.y;
      const m = pc.margin * z;
      if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
      items.push({ y: (pc.x + pc.y) * ISO_Y, draw: () => pc.draw(env) });
    }
    for (const pl of CHAPTER_PLACES) {
      if (!pl.boss || pl.boss.scene !== scene) continue;
      const state = bossState(pl.chapter, st.cur, pl.boss.kind, liveBossDone(pl.chapter, st.live));
      if (state === "hidden") continue;
      const q = iso(pl.boss.at[0], pl.boss.at[1]);
      const X = q.x * z + cam.x;
      const Y = q.y * z + cam.y;
      const kind = pl.boss.kind;
      items.push({ y: q.y + 1, draw: () => drawBossMini(c, { kind, X, Y, z, now, dpr: this.dpr, defeated: state === "defeated" }) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    for (const l of zoneLights(world, def)) {
      const q = P(l.x, l.y);
      if (q.X < -300 || q.X > this.W + 300 || q.Y < -300 || q.Y > this.H + 300) continue;
      if (l.tint) tintGlow(c, q.X, q.Y, l.r, z, l.tint);
    }
    c.fillStyle = "rgba(10,14,28,0.28)";
    c.fillRect(0, 0, this.W, this.H);
  }
}
