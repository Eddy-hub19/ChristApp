import { ShipCamera } from "./kingdomShipCamera";
import { HELPER_SITE, drawHelper, helperPos } from "./kingdomHelper";
import { birdPos, drawBird, drawEagle, drawFeathers, drawLoot, eaglePos } from "./kingdomBirds";
import { ACT, MUSIC, SWING, SWING_SIT, dancePose, drawCarpet, drawInstrument, drawSwing, drawWear, swingOffset } from "./kingdomFun";
import { QUALITY, type GraphicsQuality } from "./kingdomGraphics";
import { BODY_SCALE, drawKingdomSheep } from "./kingdomSkins";
import { drawCreatureCached } from "../FlockMiniGame/flockSprites";
import { drawMark, drawMentor, stepMentor, drawPointer, type Guide } from "./tutorial/draw";
import type { LessonShot } from "./tutorial/camera";
import { drawPath } from "./tutorial/path";
import { EMOTE, EMOTE_LOVE, drawEmote, npcEmote } from "./kingdomEmotes";
import { drawPlaces } from "./kingdomPlaces";
import { drawBanks, drawFishing, drawPierLantern, drawRiver, drawRiverBanks, drawWater, drawWaterBackdrop } from "./kingdomWater";
import { drawWings, wingPose } from "./kingdomWings";
import { drawTool } from "./kingdomTools";
import { drawArrow, drawBoatBack, drawBoatFront, drawBow, drawShield, lowerFlank } from "./kingdomBoat";
import { cartLamps, drawCart } from "./kingdomCart";
import { drawChestCarried, drawChestOnGround } from "./kingdomChest";
import { drawNeckBell } from "./kingdomNeckBell";
import { ParrotPet, type PetAnchor } from "./kingdomParrot";
import { chestHop, chestLid } from "./kingdomStashLogic";
import { KingdomWeatherFx } from "./kingdomWeather";
import { drawHallBell } from "./kingdomBell";
import { BENCH, benchSprite } from "./kingdomBench";
import { drawTorch } from "./kingdomTorch";
import { drawCamp, drawCampBadges, drawCampGhost, drawFireTint, type CampDraw } from "./kingdomCamp";
import { drawBear, drawCone, drawFoeShot, drawGuardian, drawKing } from "./kingdomBeast";
import { cageFront, type Piece, cageOccupied as cageOccupiedAny, pieceActive, structPieces, type PieceEnv } from "./kingdomFort";
import { drawFox, drawGarden, drawHerbs, drawIsle, drawMush } from "./kingdomIsle";
import { WOOL_SKINS, residentColor } from "./kingdomPeople";
import { bayPierDecor, shipGhostLayer, BAY_PIER_LAMPS } from "./kingdomBay";
import { anchorStep, beginShipBuild, buildShipSprites, drawMoorLines, drawRipple, drawSailBundles, drawSailsLive, drawShipAnchor, drawShipFlag, drawShipGangway, drawShipIdleWater, drawShipWake, freeShipSprites, headIndex, headPos, HEADINGS, shipDeckLift, RAIL_SLICES, railSlice, shipPlace, shipScreenOffset, deckU, DECK_SPOTS, LANTERNS, MAST_TOP, WL, WAKE_LIFE, WAKE_STEP, type ShipPlace, type ShipSprites, type WakePt } from "./kingdomShip";
import { drawShipBlueprint, drawShipHaul, drawShipSite } from "./kingdomShipSite";
import { drawMaze } from "./kingdomMaze";
import { drawRace } from "./kingdomTrials";
import { drawCafe } from "./kingdomCafeScene";
import { drawTied, drawTowRope, PirateScene } from "./kingdomRaiders";
import { DINGHY_BUILD, dinghyPart, drawDavits, drawDinghyBuild, drawRopeLadder } from "./kingdomDinghy";
import { shipyardSprite, shipstoreSprite, bigpierSprite, bayLights, drawBayLive, drawShipwrightProp } from "./kingdomBayBuildings";
import { drawSmelterLive, smelterLights, smelterSprite } from "./kingdomSmelter";
import { mountainPieces } from "./kingdomMountain";
import { HenCrowd, henPieces } from "./kingdomHens";
import { ancientFlies, ancientFog, ancientPieces, ancientVisible, drawAncientGuard } from "./kingdomAncient";
import { HEN_COUNT } from "./kingdomHenLayout";
import { HOUSE_WINDOW, buildingFx, forgeSprite, hasLeveled, houseSprite, leveledSprite, storageSprite } from "./kingdomBuildings";
import { drawDiamondGuardian, drawEnergyCrystal, drawKeyFound, secretPieces } from "./kingdomSecret";
import { ZONE_ART } from "./kingdomZoneArt";
import { CUB_KIND, drawBearCub } from "./kingdomBearCub";
import { MineDark, drawCaveMob, drawMineFloor, tintGlow, zoneLights, zonePieces } from "./kingdomMine";
import { SKINS } from "../FlockMiniGame/flockSkins";
import { BAY, BIGPIER_SITE, DINGHY, SHIP, SHIP_STAGES, type ShipCode, SHIPWRIGHT_JOB, ANCIENT, HEN, MOUNTAIN, TEMPLE_ENTRANCE, TEMPLE_ZONE, TEMPLE_BOSS_BIT, TEMPLE_CROWN_POINT, TEMPLE_WARD_FIRST, BOSS_ARENA, BOAT_DOCK, CAMP, RECIPES, FOREST, FORT, FORT_BIT, FOX_HP, DOCK_SITE, FOX_PIER, PIER, BOW, FOX_ISLE, FOX_TOWN, RES_BOAT, RES_FOX, RES_HOME, RES_WAIT, captivePos, waitPos, ALPHA_VIEW, BOSS, INTERIORS, ISLE, MINE_ENTRANCE, CAMPAIGN_DONE, CHAPTERS, ISO_X, ISO_Y, LAIRS, PLAYER_RADIUS, interiorAt, RES_TAKEN, RES_WOUNDED, RESIDENT_POS, POP, SITES, TERRITORIES, LANDINGS, RIVER, openLandings, WORLD, maxLevelOf, nodeMax, outdoorK, warmthOf, reachOf, STORE_BUILT, TRAVELER, type BuildingType, type ResCode, STOCK_CAP, TRIAL, deckToWorld, worldToDeck, PRODUCT_ICON } from "./kingdomMap";
import { drawWoolArmor } from "./kingdomArmor";
import { MS } from "./campaign/block2";
import { isleGoal } from "./kingdomIsleGoal";
import { drawStormMarks } from "./kingdomStorm";
import { STACK_LAYER_H, STACK_PER_LAYER, stackHeight, stepStack, type StackAnim } from "./kingdomStack";
import {
  bakerySprite,
  barracksSprite, wellSprite, dockSprite, gardenSprite, armorySprite, apothecarySprite, townhallSprite, drawTownhallLive, townhallLights, helperHouseSprite,
  lairSprite,
  bridgeSprite,
  pierSprite,
  bushSprite,
  berryBushSprite,
  bushStubSprite,
  fruitTreeSprite,
  marketSprite,
  castleSprite,
  farmSprite,
  islandSprite,
  landingSprite,
  oreSprite,
  resIcon,
  rockSprite,
  sawmillSprite,
  stumpSprite,
  towerSprite,
  treeSprite,
  type Layer,
  type Sprite,
} from "./kingdomSprites";
import { airLift, MAX_HP, type CaveMobView, type GuardView, type KingdomWorld, type PlayerView, type WolfView } from "./kingdomWorld";

interface DrawItem {
  d: number;
  k: number;
  i: number;
  o: PlayerView | WolfView | null;
  vx: number;
  vy: number;
  va: number;
}

/** Скільки екранних одиниць займає овечка (до зуму камери): трохи більша за логічний радіус, щоб читалась. */
const SHEEP_R = PLAYER_RADIUS * 1.35;
const WOLF_R = 26;
const WOLF_SKIN = Math.max(0, SKINS.findIndex((s) => s.kind === "wolf"));
/** Появление дерева или камня на новом месте. */
const SPROUT_MS = 700;
/** Цвет ауры по виду волка (обычный - без ауры). */
const KIND_COLOR: Record<string, string | undefined> = { fast: "#4fd0ff", kidnapper: "#e0a030", armored: "#9aa6b4", cursed: "#b06cff", alpha: "#ff5a4a", shield: "#7fa6d8" };
const FOX_SKIN = Math.max(0, SKINS.findIndex((s) => s.kind === "dog"));
/** Налёт лисиц (только картинка): где они выходят на берег базового острова. */
const FOX_DOCK = { x: 1630, y: 900 };
import { VALLEY, heightAt } from "./winter/config";
import { WinterView, type WinterHost } from "./winter/view";

interface Assets {
  seed: number;
  islands: (Layer | null)[];
  bridges: (Layer | null)[];
  piers: [Layer, Layer, Layer];
  /** Декор большого причала и (только по запросу стенда) силуэт будущего корабля: создаются лениво. */
  bayPier: Layer | null;
  ghost: Layer | null;
  homePier: boolean;
  /** Остров нарисован с проёмами под причалы разлива. */
  islandRiver: boolean[];
  landings: (Layer | null)[];
  trees: Sprite[];
  stump: Sprite;
  rocks: Sprite[];
  bushes: Sprite[];
  bushStub: Sprite;
  ores: Sprite[];
  buildings: Record<BuildingType, Sprite>;
  lair: Sprite;
  icons: Record<string, Sprite>;
  /** Плодовые деревья по виду (3 варианта крон с плодами) и ягодные кусты: с плодами и голые. */
  apples: Sprite[];
  pears: Sprite[];
  berries: Sprite[];
  berryBare: Sprite;
}

/** Здания, где копится продукция (дым и огонь «работают», пока склад не полон). */
const PRODUCERS = new Set<BuildingType>(["sawmill", "farm", "bakery", "forge"]);
/** У этих зданий ночной свет рисуют отдельные функции (окно дома, оружейная, аптека, плавильня, ратуша). */
const OWN_NIGHT = new Set<BuildingType>(["house", "armory", "apothecary", "smelter", "townhall", "shipyard", "shipstore", "bigpier"]);

/** Бюджет растров кусочков: мягкий (вытесняем давно не виденные) и жёсткий потолок (~24 МиБ). */
const PIECE_SOFT_PIXELS = 2_000_000;
const PIECE_HARD_PIXELS = 6_000_000;
const PIECE_KEEP_MS = 1500;

/** Текстуры мягкого света по цвету (общие для всех зданий). */
const GLOW_TEX = new Map<string, HTMLCanvasElement>();

export interface RenderOpts {
  flashes?: boolean;
  quality?: GraphicsQuality;
  /** Подсказка-цель: показывать стрелку к следующей цели. */
  hint: boolean;
  dark: boolean;
  /** Местная настройка: false - без снегопада и тяжёлых эффектов. */
  snow?: boolean;
  /** Названия зданий (локализованные) для таблички. */
  names?: Partial<Record<BuildingType, string>>;
  /** Подпись «можно взаимодействовать» на табличке готового здания. */
  useHint?: string;
}

/** Рендер «Королівства»: ізометричний 2.5D canvas, камера плавно слідує за власною овечкою. */
/** Состояние корабля на момент кадра. */
interface ShipFrame {
  cx: number;
  cy: number;
  h: number;
  docked: boolean;
  sK: number;
  aK: number;
  gK: number;
  v: number;
  w: number;
  moored: boolean;
  ropeK: number;
  ropeSlack: number;
}
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** С этой подглавы корабль строят (стройплощадка видна). */
const SHIP_SITE_CHAPTER = 35;
/** Высота палубы над водой на экране: отсюда спускают шлюпку. */
const DINGHY_HIGH = 44;

export class KingdomRenderer {
  private ctx: CanvasRenderingContext2D;
  private assets: Assets | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private zoom = 1;
  /** Обычный масштаб экрана; `zoom` - он же с учётом отдаления у штурвала. */
  private baseZoom = 1;
  private readonly shipCam = new ShipCamera();
  private cam = { sx: 0, sy: 0, init: false };
  /** Свободная камера наблюдателя (координаты экранной плоскости). Задана - камера ни за кем не следует. */
  freeCam: { sx: number; sy: number; zoom: number } | null = null;

  /** Текущий масштаб «экранная плоскость → css-пиксели». */
  get scale(): number {
    return this.zoom;
  }

  /** Кадр режима обучения (null - обычная камера). Задаётся перед `draw`. */
  lesson: LessonShot | null = null;
  private lessonLast: LessonShot | null = null;
  private lessonK = 0;
  private lastDraw = 0;
  private quality: GraphicsQuality = QUALITY.high;
  private islandSeen = new Float64Array(TERRITORIES.length);
  private pieceCache = new Map<Piece, { canvas: HTMLCanvasElement; last: number; tick: number }>();
  private piecePixels = 0;
  private drawnObjects = 0;
  private inspectedObjects = 0;
  private particles = 0;
  private obj: { x: number; y: number } | null = null;
  private objAt = -1e9;
  private bg: CanvasGradient | null = null;
  /** Подписи поверх всего (чипы стоимости): рисуются после сортировки по глубине, чтобы овечки их не перекрывали. */
  private overlays: (() => void)[] = [];
  /** Кандидат на единственную табличку кадра: ближайшее к игроку здание (позиция по реальной крыше спрайта). */
  private plate: { id: number; d: number; X: number; top: number; built: boolean } | null = null;
  /** Первая непрозрачная строка спрайта (в пикселях канвы): реальная верхушка крыши, а не прикидка по типу. */
  private topRows = new WeakMap<Sprite, number>();
  private names: Partial<Record<BuildingType, string>> = {};
  private useHint = "";

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(w: number, h: number, dpr: number) {
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    // ~11 екранних одиниць на овечку: чим вужчий екран, тим менший зум, але не менше 0.7
    this.baseZoom = Math.max(0.7, Math.min(1.35, Math.min(w, h) / 520));
    this.zoom = this.baseZoom * this.shipCam.zoom(w, h);
    const g = this.ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#bfe6f7");
    g.addColorStop(1, "#8ecfdc");
    this.bg = g;
  }

  dispose() {
    for (const entry of this.pieceCache.values()) entry.canvas.width = entry.canvas.height = 0;
    this.pieceCache.clear();
    this.piecePixels = 0;
    if (this.assets) for (const layer of this.assets.islands) if (layer) layer.cv.width = layer.cv.height = 0;
    this.assets = null;
    this.mineDark.dispose();
    this.winter.dispose();
    this.pool.length = 0;
    this.overlays.length = this.lights.length = 0;
    this.pieceEnvObj = null;
    this.canvas.width = this.canvas.height = 0;
  }

  performanceStats() {
    const images = new Set<HTMLCanvasElement>();
    const visit = (item: unknown) => {
      if (!item || typeof item !== "object") return;
      if (item instanceof HTMLCanvasElement) images.add(item);
      else for (const value of Object.values(item)) visit(value);
    };
    visit(this.assets);
    let pixels = this.piecePixels + this.mineDark.pixels;
    for (const image of images) pixels += image.width * image.height;
    return { dpr: this.dpr, visible: this.drawnObjects, processed: this.inspectedObjects, particles: this.particles, cacheBytes: pixels * 4 };
  }

  private prepare(seed: number): Assets {
    if (this.assets && this.assets.seed === seed) return this.assets;
    this.assets = {
      seed,
      islands: TERRITORIES.map(() => null),
      bridges: TERRITORIES.map((t) => (t.bridge ? bridgeSprite(t.id) : null)),
      piers: [pierSprite(PIER), pierSprite(FOX_PIER), pierSprite(BAY.pier, [])],
      homePier: false,
      bayPier: null,
      ghost: null,
      islandRiver: TERRITORIES.map(() => false),
      landings: LANDINGS.map(() => null),
      trees: [0, 1, 2].map(treeSprite),
      stump: stumpSprite(),
      rocks: [0, 1].map(rockSprite),
      bushes: [0, 1, 2].map(bushSprite),
      bushStub: bushStubSprite(),
      ores: [0, 1].map(oreSprite),
      buildings: {
        house: houseSprite(),
        storage: storageSprite(),
        sawmill: sawmillSprite(),
        farm: farmSprite(),
        bakery: bakerySprite(),
        forge: forgeSprite(),
        tower: towerSprite(),
        castle: castleSprite(),
        market: marketSprite(),
        barracks: barracksSprite(),
        well: wellSprite(),
        dock: dockSprite(),
        garden: gardenSprite(),
        armory: armorySprite(),
        apothecary: apothecarySprite(),
        townhall: townhallSprite(),
        smelter: smelterSprite(),
        shipyard: shipyardSprite(),
        shipstore: shipstoreSprite(),
        helperhouse: helperHouseSprite(),
        bigpier: bigpierSprite(),
      },
      lair: lairSprite(),
      icons: Object.fromEntries(["w", "s", "f", "i", "a", "p", "b", "h", "r", "c", "q", "k", "o", "g", "u", "e", "v", "t", "d", "l", "H", "Y", "D", "K", "G", "B", "P", "F", "R", "S", "W", "n", "j", "m", "x", "z", "M"].map((c) => [c, resIcon(c)])),
      apples: [0, 1, 2].map((v) => fruitTreeSprite("apple", v, true)),
      pears: [0, 1, 2].map((v) => fruitTreeSprite("pear", v, true)),
      berries: [0, 1, 2].map((v) => berryBushSprite(v, true)),
      berryBare: berryBushSprite(0, false),
    };
    return this.assets;
  }

  /** Результат последнего `scr` (без создания объекта в каждом вызове: их тысячи за кадр). */
  X = 0;
  Y = 0;

  /** Мировые координаты -> пиксели экрана (css). Пишет в this.X/this.Y и возвращает this: `const { X, Y } = this.scr(..)` читать сразу. */
  private scr(x: number, y: number) {
    this.X = ((x - y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
    this.Y = ((x + y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
    // рельеф Снежной долины: всё, что стоит на склоне, поднимается вместе с ним
    if (this.relief && x < VALLEY.rect.x1) this.Y -= heightAt(x, y) * this.zoom;
    return this;
  }

  /** Отдельный объект - когда нужны две точки одновременно (редкие случаи). */
  private scrPt(x: number, y: number) {
    this.scr(x, y);
    return { X: this.X, Y: this.Y };
  }

  private wintry(L: Layer) {
    return this.snowOn ? this.winter.structure(L) : L;
  }

  private sprite(s: Sprite, x: number, y: number, scale = 1, alpha = 1) {
    const c = this.ctx;
    const { X, Y } = this.scr(x, y);
    if (X < -160 || Y < -200 || X > this.W + 160 || Y > this.H + 160) return;
    // снег только под открытым небом
    if (this.snowOn && this.outdoors) s = this.winter.snowy(s);
    const k = s.k * this.zoom * scale;
    if (alpha < 1) c.globalAlpha = alpha;
    // ax/ay - в экранных единицах спрайта, а k переводит пиксели канвы (SS раз больше): якорь = ax * zoom * scale
    c.drawImage(s.cv, X - s.ax * this.zoom * scale, Y - s.ay * this.zoom * scale, s.cv.width * k, s.cv.height * k);
    if (alpha < 1) c.globalAlpha = 1;
  }

  private relief = false;
  private snowOn = false;
  private festiveOn = false;
  /** Кадр под открытым небом: вычисляется один раз, а не для каждого спрайта. */
  private outdoors = true;
  private showWas = false;
  /** Зимний слой сезона (см. winter/view.ts). */
  private readonly winter = new WinterView(this.winterHost());

  private winterHost(): WinterHost {
    // значения читаются в момент обращения: камера и холст меняются каждый кадр
    const get = <T>(f: () => T) => ({ get: f, enumerable: true });
    return Object.defineProperties({} as WinterHost, {
      c: get(() => this.ctx),
      zoom: get(() => this.zoom),
      W: get(() => this.W),
      H: get(() => this.H),
      camSx: get(() => this.cam.sx),
      camSy: get(() => this.cam.sy),
      lights: get(() => this.lights),
      trees: get(() => this.assets!.trees),
      now: { value: () => this.lastDraw },
      pt: { value: (x: number, y: number) => this.scrPt(x, y) },
      layer: { value: (L: Layer) => this.layer(L, 1) },
      sprite: { value: (s: Sprite, x: number, y: number, scale: number) => this.sprite(s, x, y, scale) },
      glow: { value: (x: number, y: number, radius: number, rgb: string, a: number) => this.glow(x, y, radius, rgb, a) },
    });
  }

  /** Где нарисованы овечки в этом кадре и их попугаи. */
  private petAt: (PetAnchor | null)[] = [null, null];
  /** Анимация стопки над каждой овечкой. */
  private stacks = new Map<number, StackAnim & { at: number }>();
  private rugZoom = 1;
  /** Обзор правым стиком геймпада: сдвиг камеры в пикселях мира; отпустили - камера плавно возвращается. */
  readonly padLook = { x: 0, y: 0 };
  private pets = [new ParrotPet(), new ParrotPet()];

  /** Попугаи поверх готового кадра. */
  parrots(world: KingdomWorld, now: number) {
    const c = this.ctx;
    for (let slot = 0; slot < 2; slot++) {
      const a = this.petAt[slot];
      const p = world.players[slot];
      this.petAt[slot] = null;
      if (!a || !p?.parrot || p.hp <= 0) continue;
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.pets[slot].draw(c, a, now, slot);
      c.restore();
    }
  }

  /** Нажатие по своему попугаю (css-пиксели канвы). Попугай напарника не нажимается. */
  parrotHit(world: KingdomWorld, x: number, y: number) {
    const pet = this.pets[world.you];
    if (!world.me?.parrot || !pet || pet.R <= 0) return false;
    // только сам попугай (тело над точкой опоры), с небольшим запасом под палец
    return Math.hypot(x - pet.X, y - (pet.Y - pet.R * 0.9)) <= Math.max(14, pet.R * 1.25);
  }

  parrotTalk(world: KingdomWorld, until: number, slot = world.you) {
    const pet = this.pets[slot];
    if (pet) pet.talkUntil = until;
  }

  /** Наставник и метка цели обучения: поверх готового кадра. */
  tutorial(world: KingdomWorld, guide: Guide | null, now: number) {
    const me = world.me;
    if (!guide || !me) return;
    const walking = stepMentor(guide, me, now);
    const c = this.ctx;
    c.save();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const shot = this.lessonLast;
    if (shot?.dim) this.dimAround(shot);
    if (guide.mark) {
      const m = this.scrPt(guide.mark.x, guide.mark.y);
      if (guide.lesson) drawPath(c, this.scrPt(me.x, me.y), m, this.zoom, now);
      drawMark(c, m.X, m.Y, this.zoom, now);
      if (shot) drawPointer(c, m.X, m.Y, this.W, this.H, shot, now);
    }
    const p = this.scrPt(guide.at!.x, guide.at!.y);
    drawMentor(c, p.X, p.Y, this.zoom, this.dpr, now, walking, guide.mentor, guide.name);
    c.restore();
  }

  /** Разговор с наставником: всё вокруг приглушено, участники сцены остаются светлыми. */
  private dimAround(shot: LessonShot) {
    const c = this.ctx;
    const pts = shot.keep.map((p) => this.scrPt(p.x, p.y));
    const X = (this.W - shot.right) / 2;
    const Y = (this.H - shot.bottom + shot.top) / 2;
    const clear = Math.max(...pts.map((p) => Math.hypot(p.X - X, p.Y - Y)), 0) + 70 * this.zoom;
    const g = c.createRadialGradient(X, Y, clear, X, Y, clear + Math.max(this.W, this.H) * 0.4);
    g.addColorStop(0, "rgba(8,16,24,0)");
    g.addColorStop(1, `rgba(8,16,24,${0.55 * this.lessonK})`);
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
  }

  /** Сигнал колокольчика: пульсирующее золотое кольцо и стрелка у края экрана (поверх готового кадра). */
  signal(world: KingdomWorld, now: number) {
    const c = this.ctx;
    this.winterGuide(world, now);
    for (let slot = 0; slot < 2; slot++) {
      if (world.bells[slot].until <= now) continue;
      const p = world.players[slot];
      if (!p?.online) continue;
      const mine = slot === world.you;
      const at = world.signalPoint(slot);
      if (!at) continue;
      const { X, Y } = this.scrPt(at.x, at.y);
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const k = (now % 1200) / 1200;
      c.strokeStyle = `rgba(255,205,80,${0.95 - k * 0.8})`;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(X, Y + 10 * this.zoom, (24 + 30 * k) * this.zoom, (12 + 15 * k) * this.zoom, 0, 0, Math.PI * 2);
      c.stroke();
      const pad = 34;
      if (!mine && (X < pad || Y < pad || X > this.W - pad || Y > this.H - pad)) {
        const ang = Math.atan2(Y - this.H / 2, X - this.W / 2);
        const s = Math.min((this.W / 2 - pad) / Math.abs(Math.cos(ang) || 1e-6), (this.H / 2 - pad) / Math.abs(Math.sin(ang) || 1e-6));
        c.translate(this.W / 2 + Math.cos(ang) * s, this.H / 2 + Math.sin(ang) * s);
        c.rotate(ang);
        c.fillStyle = "#ffcd50";
        c.strokeStyle = "#4a3208";
        c.lineWidth = 2;
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(14, 0);
        c.lineTo(-6, -10);
        c.lineTo(-1, 0);
        c.lineTo(-6, 10);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.restore();
    }
  }

  /** Навигация зимнего меню: метка на месте и стрелка у края экрана. */
  private winterGuide(world: KingdomWorld, now: number) {
    const nav = world.winter.nav;
    const me = world.me;
    if (!nav || !me || world.myZone >= 0) return;
    if (!world.winter.flags || now - nav.born > 60_000 || Math.hypot(me.x - nav.x, me.y - nav.y) < 190) {
      world.winter.nav = null;
      return;
    }
    const c = this.ctx;
    const m = this.scrPt(nav.x, nav.y);
    c.save();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawMark(c, m.X, m.Y, this.zoom, now);
    drawPointer(c, m.X, m.Y, this.W, this.H, { top: 0, bottom: 0, right: 0 }, now);
    c.restore();
  }

  draw(world: KingdomWorld, now: number, opts: RenderOpts) {
    // своя овечка под водой - вместо мира разрез у борта (джойстик и кнопки работают как обычно)
    const clock = performance.now();
    // плен: вместо мира - ночной лагерь пиратов
    if (world.ex.cp) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      world.camp.draw(this.ctx, this.W, this.H, clock, world.you, (slot) => world.players[slot]?.skin ?? 0, this.dpr);
      return;
    }
    if (world.inMaze && world.warren) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      drawMaze(this.ctx, this.W, this.H, world.warren, world.players.filter(Boolean), world.you, clock, this.dpr);
      return;
    }
    if (world.inRace && world.trials) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      drawRace(this.ctx, this.W, this.H, world.trials, world.players.filter(Boolean), world.you, clock, this.dpr, world.rabbitRace);
      return;
    }
    const cafeMask = world.cafeMask();
    if (cafeMask & (1 << world.you)) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      drawCafe(this.ctx, this.W, this.H, { state: world.cafe, players: world.players.filter(Boolean), you: world.you, inside: cafeMask, solo: world.mode === "solo", now: clock, kitchen: world.kitchen }, this.dpr);
      return;
    }
    if (world.sea.inWater(world.you, clock)) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      world.sea.draw(this.ctx, this.W, this.H, clock, world.you, (slot) => world.players[slot]?.skin ?? 0, this.dpr);
      return;
    }
    this.drawScene(world, now, opts);
    if (world.debug) this.drawDebug(world);
  }

  /** Режим тестировщика: счётчик кадров и, по запросу, коллизии с интерактивными зонами (поверх кадра, без своего цикла). */
  private drawDebug(world: KingdomWorld) {
    const d = world.debug!;
    d.frames++;
    if (!d.walk) return;
    const c = this.ctx;
    c.save();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.lineWidth = 2;
    c.strokeStyle = "rgba(90, 230, 255, 0.9)";
    for (const r of d.walk) {
      c.beginPath();
      [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].forEach(([x, y], i) => {
        const p = this.scrPt(x, y);
        if (i) c.lineTo(p.X, p.Y);
        else c.moveTo(p.X, p.Y);
      });
      c.closePath();
      c.stroke();
    }
    c.strokeStyle = "rgba(255, 214, 80, 0.95)";
    const zone = (x: number, y: number, radius: number) => {
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const p = this.scrPt(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
        if (i) c.lineTo(p.X, p.Y);
        else c.moveTo(p.X, p.Y);
      }
      c.stroke();
    };
    if (world.myZone >= 0) for (const pt of INTERIORS[world.myZone].points) zone(pt.x, pt.y, pt.r);
    else for (const s of SITES) if (s.chapter <= world.chapter) zone(s.x, s.y, 60);
    c.restore();
  }

  private drawScene(world: KingdomWorld, now: number, opts: RenderOpts) {
    const c = this.ctx;
    this.quality = opts.quality ?? QUALITY.high;
    const decorNow = this.quality.decorFps === 60 ? now : Math.floor(now * this.quality.decorFps / 1000) * 1000 / this.quality.decorFps;
    this.drawnObjects = this.inspectedObjects = 0;
    this.particles = world.fx.length + world.wake.length;
    const A = this.prepare(world.map.seed);
    const dt = Math.min(0.1, Math.max(0.001, (now - (this.lastDraw || now)) / 1000));
    this.lastDraw = now;
    // камера: плавно за своєю овечкою
    const me = world.me;
    this.outdoors = world.myZone < 0;
    this.relief = this.outdoors && world.winter.on("valley");
    const snowOn = world.winter.on("look");
    const festive = snowOn && world.winter.on("festive");
    if (snowOn !== this.snowOn || festive !== this.festiveOn) {
      this.snowOn = snowOn;
      this.festiveOn = festive;
      // слои земли и мостов перерисовываются: снег кладётся прямо на них
      A.islands.forEach((L, i) => {
        if (L) L.cv.width = L.cv.height = 0;
        A.islands[i] = null;
      });
      if (snowOn) this.winter.buildings(Object.values(A.buildings));
    }
    this.winter.begin(world, now);
    const free = this.freeCam ?? this.winter.camera(world, now);
    if (!free && this.showWas) this.cam.init = false;
    this.showWas = !this.freeCam && !!free;
    if (free) {
      this.zoneWas = -1;
      this.zoom = this.baseZoom * free.zoom;
      this.cam.sx = free.sx;
      this.cam.sy = free.sy;
      this.cam.init = true;
    } else if (me) {
      // камера следует за визуальной (предсказанной и сглаженной) позицией своей овечки, не за серверными координатами
      // «показать на карте»: камера на несколько секунд смотрит на напарника
      const look = world.lookTarget(now);
      const at = look ?? me;
      let tsx = (at.x - at.y) * ISO_X;
      let tsy = (at.x + at.y) * ISO_Y - WinterView.height(world, at.x, at.y);
      const zNow = world.myZone;
      if (zNow !== this.zoneWas) {
        this.zoneWas = zNow;
        this.cam.init = false;
        this.shipCam.reset();
      }
      // у штурвала (а в шторм - всем на палубе) обзор шире и смотрит по ходу корабля
      const nv = world.navNow;
      this.shipCam.step(dt, zNow < 0 && !look && world.wideView(), nv.h, nv.v);
      this.rugZoom += ((world.riding(world.you) ? 0.84 : 1) - this.rugZoom) * Math.min(1, dt * 2);
      this.zoom = this.baseZoom * this.shipCam.zoom(this.W, this.H) * this.rugZoom;
      if (!look && this.shipCam.k > 0) ({ sx: tsx, sy: tsy } = this.shipCam.focus({ sx: tsx, sy: tsy }, nv, this.W, this.H, this.zoom));
      tsx += this.padLook.x;
      tsy += this.padLook.y;
      // обучение: плавно подъезжаем и так же плавно отдаляемся
      const goal = this.lesson;
      this.lessonK += ((goal ? 1 : 0) - this.lessonK) * (1 - Math.exp(-3 * dt));
      if (goal) {
        const prev = this.lessonLast && this.lessonK > 0.05 ? this.lessonLast : goal;
        const e = 1 - Math.exp(-4 * dt);
        const mix = (a: number, b: number) => a + (b - a) * e;
        this.lessonLast = { ...goal, x: mix(prev.x, goal.x), y: mix(prev.y, goal.y), top: mix(prev.top, goal.top), bottom: mix(prev.bottom, goal.bottom), right: mix(prev.right, goal.right) };
      } else if (this.lessonK < 0.002) {
        this.lessonK = 0;
        this.lessonLast = null;
      }
      const shot = this.lessonLast;
      if (shot && !look) {
        const t = this.lessonK;
        this.zoom *= 1 + (shot.zoom - 1) * t;
        const sx = (shot.x - shot.y) * ISO_X + shot.right / 2 / this.zoom;
        const sy = (shot.x + shot.y) * ISO_Y + (shot.bottom - shot.top) / 2 / this.zoom;
        tsx += (sx - tsx) * t;
        tsy += (sy - tsy) * t;
      }
      if (!this.cam.init) {
        this.cam.sx = tsx;
        this.cam.sy = tsy;
        this.cam.init = true;
      }
      const k = 1 - Math.pow(0.0008, dt);
      this.cam.sx += (tsx - this.cam.sx) * k;
      this.cam.sy += (tsy - this.cam.sy) * k;
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (world.myZone >= 0) {
      this.drawInterior(world, A, now, opts);
      return;
    }
    this.zoneWas = -1;
    // сплошная вода после разлива реки перекрывает весь экран: фон неба под ней не нужен (лишний полноэкранный проход)
    if (world.chapter >= RIVER.chapter) drawWaterBackdrop(c, this.pointer, this.W, this.H, world, now);
    else {
      c.fillStyle = this.bg ?? "#bfe6f7";
      c.fillRect(0, 0, this.W, this.H);
    }
    this.clouds(decorNow);
    drawRiver(c, this.pointer, this.zoom, this.W, this.H, world, now, decorNow, this.quality.rippleStride);
    if (world.chapter >= 16) drawWater(c, this.pointer, this.zoom, this.W, this.H, world, now, decorNow);

    const homePier = !!world.sites[DOCK_SITE]?.built;
    const river = world.chapter >= RIVER.chapter;
    if (A.homePier !== homePier) {
      A.homePier = homePier;
      if (A.islands[PIER.territory]) A.islands[PIER.territory]!.cv.width = A.islands[PIER.territory]!.cv.height = 0;
      A.islands[PIER.territory] = null;
    }
    let islandPixels = 0;
    for (let t = 0; t < TERRITORIES.length; t++) {
      if (!world.territoryOpen(t)) continue;
      const born = world.territoryAt.get(t);
      const alpha = born ? Math.min(1, (now - born) / 1400) : 1;
      if (A.bridges[t]) this.layer(this.wintry(A.bridges[t]!), alpha);
      const r = TERRITORIES[t].rect;
      const { X: left } = this.scr(r.x0, r.y1);
      const { X: right } = this.scr(r.x1, r.y0);
      const { Y: top } = this.scr(r.x0, r.y0);
      const { Y: south } = this.scr(r.x1, r.y1);
      const margin = 110 * this.zoom;
      if (right >= -margin && left <= this.W + margin && south >= -margin && top <= this.H + margin) {
        this.islandSeen[t] = now;
        if (A.islands[t] && A.islandRiver[t] !== river) {
          A.islands[t]!.cv.width = A.islands[t]!.cv.height = 0;
          A.islands[t] = null;
        }
        if (!A.islands[t]) {
          A.islands[t] = islandSprite(t, A.seed, homePier, river, true, snowOn ? this.winter.island(t, festive) : undefined);
          A.islandRiver[t] = river;
        }
        this.layer(A.islands[t]!, alpha);
      }
      const layer = A.islands[t];
      if (layer) islandPixels += layer.cv.width * layer.cv.height;
    }
    // Keep nearby terrain warm. Evict the least recently visible layer when the cache fills.
    while (islandPixels > 5_000_000) {
      let oldest = -1;
      for (let i = 0; i < A.islands.length; i++) {
        if (A.islands[i] && this.islandSeen[i] !== now && (oldest === -1 || this.islandSeen[i] < this.islandSeen[oldest])) oldest = i;
      }
      if (oldest < 0) break;
      const cv = A.islands[oldest]!.cv;
      islandPixels -= cv.width * cv.height;
      cv.width = cv.height = 0;
      A.islands[oldest] = null;
    }
    if (world.chapter >= 16) drawBanks(c, this.pointer, this.zoom, this.W, this.H, decorNow);
    drawRiverBanks(c, this.pointer, this.zoom, this.W, this.H, world, now, decorNow);
    for (const l of openLandings(world.chapter)) {
      if (A.islands[l.territory] && !A.islandRiver[l.territory]) continue;
      this.layer(this.wintry((A.landings[l.id] ??= landingSprite(l.id))), 1);
    }
    const foxPier = world.territoryOpen(FOX_PIER.territory);
    if (homePier) this.layer(this.wintry(A.piers[0]), 1);
    if (foxPier) this.layer(this.wintry(A.piers[1]), 1);
    if (world.sites[BIGPIER_SITE]?.built) {
      this.layer(this.wintry(A.piers[2]), 1);
      this.layer((A.bayPier ??= bayPierDecor(A.seed)), 1);
      if (this.devGhostShip) this.layer((A.ghost ??= shipGhostLayer()), 1);
    }
    if (foxPier) drawIsle(c, (x: number, y: number) => this.scrPt(x, y), this.zoom, this.W, this.H, world, now);
    drawGarden(c, (x: number, y: number) => this.scrPt(x, y), this.zoom, this.W, this.H, world, now);
    drawMush(c, (x: number, y: number) => this.scrPt(x, y), this.zoom, this.W, this.H, world, now);
    drawHerbs(c, (x: number, y: number) => this.scrPt(x, y), this.zoom, this.W, this.H, world, now);
    this.winter.ground(world, now);
    this.gates(world, now);

    // предметы по глубине (x + y): дальше - раньше. Список переиспользуется между кадрами (без замыканий и новых объектов).
    this.cn = 0;
    this.cw = world;
    this.ca = A;
    this.cnow = now;
    const nodes = world.map.nodes;
    this.inspectedObjects += nodes.length + SITES.length;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!world.nodeAlive(i)) continue;
      const X = ((n.x - n.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
      const Y = ((n.x + n.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
      if (X < -120 || Y < -160 || X > this.W + 120 || Y > this.H + 120) continue;
      this.add(n.x + n.y, 0, i, null);
    }
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      if (!world.territoryOpen(def.territory)) continue;
      // недоступный участок скрыт полностью: там обычная трава
      if (!world.sites[id].built && def.chapter > world.chapter) continue;
      const X = ((def.x - def.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
      const Y = ((def.x + def.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
      if (X < -320 || Y < -380 || X > this.W + 320 || Y > this.H + 320) continue;
      this.add(def.x + def.y + 1, 1, id, null);
    }
    for (const p of world.players) {
      if (!p || !p.online || (p.cart && world.cart) || (p.boat && world.boatById(p.boatId) && !world.pirates.boarder(p.slot, performance.now())) || world.riding(p.slot)) continue;
      this.add(p.x + p.y + 2, 2, p.slot, p);
    }
    for (let i = 0; i < world.boats.length; i++) {
      const b = world.boats[i];
      this.add(b.x + b.y + 1.5, 9, i, null);
    }
    this.prepShip(world, now);
    this.addRaiders(world);
    const building = world.chapter >= SHIP_SITE_CHAPTER && world.ship.launch === 0 && world.ship.stage < SHIP_STAGES.length;
    const dinghyBuilding = world.ship.launch === 2 && world.dinghy.open && world.dinghy.stage < DINGHY.stages.length;
    if (building || dinghyBuilding) drawShipSite(c, this.pointer, this.zoom, now);
    if (dinghyBuilding) this.add(DINGHY_BUILD.x + DINGHY_BUILD.y + DINGHY_BUILD.len, 51, 0, null);
    // построенная шлюпка висит на балках у борта, обращённого к зрителю; поднятая только что - ещё ползёт вверх
    if (world.ship.launch === 2 && world.dinghy.open && !world.shipLost && !dinghyBuilding && !world.boatById(DINGHY.id)) {
      const [lx, ly] = this.dinghySpot(world, this.nearSide(world));
      this.add(lx + ly, 52, this.nearSide(world), null);
    }
    if (building && !this.shipP) this.add(SHIP.slip.cx + SHIP.slip.y0 - 5, 50, 0, null);
    if (this.shipP) {
      const sp = this.shipP;
      const F = this.shipF;
      const o = this.scr(F.cx, F.cy);
      if (o.X > -620 * this.zoom && o.X < this.W + 620 * this.zoom && o.Y > -240 * this.zoom && o.Y < this.H + 520 * this.zoom) {
        if (F.docked) {
          this.add(sp.x + sp.y - 5, 40, 0, null);
          this.add(sp.x + sp.y + 0.85 * SHIP.len, 41, 0, null);
          if (sp.stage >= 8) for (let i = 0; i < RAIL_SLICES; i++) this.add(sp.x + sp.y + railSlice(i).depth, 43, i, null);
        } else {
          // на ходу: корпус и палуба под персонажами, каюта по своей глубине, оснастка над ними
          const cd = F.cx + F.cy;
          const [cabX, cabY] = deckToWorld(F.cx, F.cy, F.h, 0, 70);
          this.add(cd - 250, 40, 0, null);
          this.add(cabX + cabY + 14, 44, 0, null);
          this.add(cd + 330, 41, 0, null);
        }
        if (sp.afloat && world.ship.launch === 2 && F.gK > 0.03) this.add(SHIP.deck.ramp.x0 + SHIP.berth.y0 + SHIP.deck.ramp.u - SHIP.deck.ramp.hw - 1, 42, 0, null);
      }
    }
    if (world.chapter === 38 && world.hasMs(MS.helm) && !world.hasMs(MS.trial)) for (let i = 0; i < TRIAL.buoys.length; i++) this.add(TRIAL.buoys[i].x + TRIAL.buoys[i].y, 45, i, null);
    if (world.chapter === 40 && !world.hasMs(MS.voyage)) this.add(TRIAL.gate.x + TRIAL.gate.y, 46, 0, null);
    if (homePier) this.add(PIER.x + PIER.half + PIER.y1 - 13, 11, 0, null);
    if (world.helper && world.sites[HELPER_SITE]?.built) this.add(world.helper.x + world.helper.y + 1.8, 47, 0, null);
    if (foxPier) this.add(FOX_PIER.x + FOX_PIER.half + FOX_PIER.y0 + 13, 11, 1, null);
    for (let i = 0; i < world.camps.length; i++) {
      const cp = world.camps[i];
      this.add(cp.x + cp.y + 0.5, 20, i, null);
    }
    if (world.travelerHere) this.add(TRAVELER.x + TRAVELER.y + 2, 22, 0, null, TRAVELER.x, TRAVELER.y, 0);
    for (let i = 0; i < world.benches.length; i++) {
      const b = world.benches[i];
      this.add(b.x + b.y + (b.rotation === 0 || b.rotation === 3 ? -26 : 26), 27, i, null);
    }
    if (world.benchPlacement && me) this.add(me.x + me.y + 80, 27, -1, null);
    for (let i = 0; i < world.swings.length; i++) this.add(world.swings[i].x + world.swings[i].y - 30, 60, i, null);
    if (world.swingPlacement && me) this.add(me.x + me.y + 80, 60, -1, null);
    if (world.carpet) this.add(world.carpet.phase > 2 ? 1e7 : world.carpet.tx + world.carpet.ty - 20, 61, 0, null);
    if (world.campGhost) this.add(world.campGhost.x + world.campGhost.y + 0.5, 21, 0, null);
    if (world.cart) this.add(world.cart.x + world.cart.y + 2, 10, 0, null);
    for (let i = 0; i < world.chests.length; i++) {
      const ch = world.chests[i];
      if (ch.carrier >= 0) continue;
      const X = ((ch.x - ch.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
      const Y = ((ch.x + ch.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
      if (X < -60 || Y < -80 || X > this.W + 60 || Y > this.H + 60) continue;
      this.add(ch.x + ch.y + 1, 25, i, null);
    }
    for (const w of world.wolves.values()) this.add(w.x + w.y + 2, 3, w.id, w);
    const srvT = world.srvNow(now);
    const shown = world.shownResidents();
    this.warn.clear();
    for (let v = 0; v < shown.length; v++) {
      if (world.residentAt(shown[v], srvT)) {
        // волк схватывает овечку: над ней «!» все 3 секунды предупреждения, игрок успевает сорвать захват ударом
        const wu = world.windups.get(shown[v].id);
        if (wu && shown[v].st === 0 && wu.until > now) this.warn.set(shown[v].id, wu.until);
        this.add(RESIDENT_POS.x + RESIDENT_POS.y + 2, 4, v, null, RESIDENT_POS.x, RESIDENT_POS.y, RESIDENT_POS.a);
      }
    }
    for (let l = 0; l < LAIRS.length; l++) {
      if (world.chapter < LAIRS[l].chapter || !world.territoryOpen(LAIRS[l].territory)) continue;
      this.add(LAIRS[l].x + LAIRS[l].y + 1, 5, l, null);
    }
    for (let gi = 0; gi < world.guards.length; gi++) {
      const P = world.guardPos(world.guards[gi], now);
      this.add(P.x + P.y + 2, 6, gi, null, P.x, P.y, world.guards[gi].mode === 1 ? Math.atan2(world.guards[gi].ty - world.guards[gi].y, world.guards[gi].tx - world.guards[gi].x) : 0);
    }
    {
      const pcs = secretPieces();
      const open = (t: number) => world.territoryOpen(t);
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        if (!pieceActive(pc, world.chapter, open)) continue;
        const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        const m = pc.margin * this.zoom;
        if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
        this.add(pc.d, 26, i, null);
      }
    }
    if (world.chapter >= 23) {
      const pcs = structPieces();
      const open = (t: number) => world.territoryOpen(t);
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        if (!pieceActive(pc, world.chapter, open)) continue;
        const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        const m = pc.margin * this.zoom;
        if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
        this.add(pc.d, 12, i, null);
      }
      if (world.beast) this.add(world.beast.x + world.beast.y + 3, 14, 0, null);
    }
    if (world.chapter >= MOUNTAIN.chapter && world.territoryOpen(MOUNTAIN.territory)) {
      const pcs = mountainPieces();
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        const m = pc.margin * this.zoom;
        if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
        this.add(pc.d, 15, i, null);
      }
    }
    if (world.chapter >= HEN.chapter && world.territoryOpen(HEN.territory)) {
      const pcs = henPieces();
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        const m = pc.margin * this.zoom;
        if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
        this.add(pc.d, 23, i, null);
      }
      this.crowd.update(world, now);
      for (let i = 0; i < HEN_COUNT; i++) {
        const v = this.crowd.view(i);
        const X = ((v.x - v.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((v.x + v.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        if (X < -80 || Y < -120 || X > this.W + 80 || Y > this.H + 80) continue;
        this.add(v.x + v.y + 2, 18, i, null, v.x, v.y);
      }
      this.add(HEN.king.x + HEN.king.y + 2, 19, 0, null, HEN.king.x, HEN.king.y);
    }
    if (world.chapter >= ANCIENT.chapter && world.territoryOpen(ANCIENT.territory)) {
      const pcs = ancientPieces();
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * this.zoom + this.W / 2;
        const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * this.zoom + this.H / 2;
        const m = pc.margin * this.zoom;
        if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
        this.add(pc.d, 24, i, null);
      }
      // мобы под открытым небом: стражи руин (виды 2 и 3), медвежата главы 23 (вид 4)
      for (const m of world.caveMobs.values()) if (m.kind >= 2) this.add(m.x + m.y + 2, 17, m.id, m as unknown as PlayerView);
    }
    this.addLoot(world);
    // ель, снеговики, сани и прочее зимнее стоят на улице и сортируются по глубине вместе со всеми
    this.winter.collect(world, (depth, i) => this.add(depth, 70, i, null));
    this.overlays.length = 0;
    this.lights.length = 0;
    this.plate = null;
    this.names = opts.names ?? this.names;
    this.useHint = opts.useHint ?? "";
    // вставками: узлы уже идут почти по порядку, динамических предметов мало
    const pool = this.pool;
    for (let i = 1; i < this.cn; i++) {
      const it = pool[i];
      let j = i - 1;
      while (j >= 0 && pool[j].d > it.d) {
        pool[j + 1] = pool[j];
        j--;
      }
      pool[j + 1] = it;
    }
    this.gateAnim(world, now);
    this.siteDirt(world, now);
    this.slamZones(world, now);
    this.coneZones(world, now);
    this.dashLines(world, now);
    this.foxRaid(world, now);
    this.drawnObjects = this.cn;
    for (let i = 0; i < this.cn; i++) this.drawItem(pool[i]);
    for (const o of this.overlays) o();
    if (world.storm) drawStormMarks(this.ctx, (x, y) => this.scr(x, y), this.zoom, world.storm, world.navNow, now);
    this.piratePass(world);
    this.arrowsPass(world, now);
    this.birdsPass(world, now);
    if (this.plate) this.drawPlate(world, A, now, this.plate);

    this.isleFolk(world, now);
    if (world.chapter >= 24 && world.territoryOpen(FORT.territory)) cageFront(this.pieceEnv(world, now));
    this.foeShotsPass(world, now);
    drawFishing(c, (x, y) => this.scrPt(x, y), this.zoom, world, now);
    this.effects(world, A, now);
    this.winter.balls(world, now);
    const anc = ancientVisible(world);
    if (anc) ancientFog(c, this.pointer, this.zoom, this.W, this.H, decorNow, world.nightK);
    this.night(world, now);
    const sky = this.weatherFx.tint(c, world, now, this.W, this.H, opts.flashes !== false);
    for (const l of this.lights) l();
    this.winter.sky(world, now, dt, { flakes: opts.snow === false ? 0 : this.quality.decorFps === 60 ? 190 : 80 });
    this.particles += this.weatherFx.rain(c, world, decorNow, this.W, this.H, this.quality, sky, this.cam.sx, this.cam.sy, this.zoom);
    if (anc) ancientFlies(c, this.pointer, this.zoom, this.W, this.H, decorNow, world.nightK);
    drawPlaces(c, world, now, this.pointer, this.zoom, this.W, this.H);
    if (opts.hint) this.hint(world, now);
    this.cw = null;
    this.ca = null;
  }

  private readonly weatherFx = new KingdomWeatherFx();

  private zoneWas = -1;
  private zonePcs: Piece[] = [];
  private mineDark = new MineDark();

  /** Внутренняя зона (шахта): тёмный экран, пол и стены открытых участков, игроки, пещерные враги и зверь, затем тьма с прорезями света. */
  private drawInterior(world: KingdomWorld, A: Assets, now: number, opts: RenderOpts) {
    const c = this.ctx;
    const z = this.zoom;
    const def = INTERIORS[world.myZone];
    if (ZONE_ART[def.id]) ZONE_ART[def.id].floor(c, this.pointer, z, world, def, now, this.W, this.H);
    else {
      c.fillStyle = "#050506";
      c.fillRect(0, 0, this.W, this.H);
      drawMineFloor(c, this.pointer, z, world, def, now);
    }
    const pcs = zonePieces(world, def);
    this.zonePcs = pcs;
    this.cn = 0;
    this.cw = world;
    this.ca = A;
    this.cnow = now;
    for (let i = 0; i < pcs.length; i++) {
      const pc = pcs[i];
      const X = ((pc.x - pc.y) * ISO_X - this.cam.sx) * z + this.W / 2;
      const Y = ((pc.x + pc.y) * ISO_Y - this.cam.sy) * z + this.H / 2;
      const m = pc.margin * z;
      if (X < -m || Y < -m * 1.4 || X > this.W + m || Y > this.H + m) continue;
      this.add(pc.d, 16, i, null);
    }
    for (const p of world.players) {
      if (!p || !p.online || interiorAt(p.x, p.y) !== def.id) continue;
      this.add(p.x + p.y + 2, 2, p.slot, p);
    }
    for (const m of world.caveMobs.values()) if (interiorAt(m.x, m.y) === def.id) this.add(m.x + m.y + 2, 17, m.id, m as unknown as PlayerView);
    if (world.beast && world.beast.type >= 2) this.add(world.beast.x + world.beast.y + 3, 14, 0, null);
    this.addLoot(world);
    this.overlays.length = 0;
    this.lights.length = 0;
    this.plate = null;
    this.names = opts.names ?? this.names;
    this.useHint = opts.useHint ?? "";
    const pool = this.pool;
    for (let i = 1; i < this.cn; i++) {
      const it = pool[i];
      let j = i - 1;
      while (j >= 0 && pool[j].d > it.d) {
        pool[j + 1] = pool[j];
        j--;
      }
      pool[j + 1] = it;
    }
    this.slamZones(world, now);
    this.coneZones(world, now);
    this.dashLines(world, now);
    this.drawnObjects = this.cn;
    for (let i = 0; i < this.cn; i++) this.drawItem(pool[i]);
    for (const o of this.overlays) o();
    this.arrowsPass(world, now);
    this.effects(world, A, now);
    // тьма: прорези света вокруг игроков (фонарь), ламп, кристаллов и красных кругов
    const holes: { X: number; Y: number; r: number; k: number }[] = [];
    for (const p of world.players) {
      if (!p || !p.online || interiorAt(p.x, p.y) !== def.id) continue;
      const q = this.scrPt(p.x, p.y);
      holes.push({ X: q.X, Y: q.Y, r: (def.light + (p.torchVisible ? 36 : 0)) * (1 + 0.025 * Math.sin(now / 130 + p.slot * 2)), k: 1 });
    }
    const lights = zoneLights(world, def);
    for (const l of lights) {
      const q = this.scrPt(l.x, l.y);
      holes.push({ X: q.X, Y: q.Y, r: l.r, k: l.k });
    }
    for (const s of world.slams) {
      const q = this.scrPt(s.x, s.y);
      holes.push({ X: q.X, Y: q.Y, r: s.r * 1.3, k: 0.7 });
    }
    const b = world.beast;
    if (b && b.type >= 2) {
      const q = this.scrPt(b.x, b.y);
      holes.push({ X: q.X, Y: q.Y - (b.type >= 3 ? 93 * z : 0), r: b.type >= 3 ? 145 : 70, k: b.type >= 3 ? 0.84 : 0.55 });
    }
    this.mineDark.draw(c, this.W, this.H, this.dpr, z, ZONE_ART[def.id] ? ZONE_ART[def.id].dark(world, def) : def.dark, holes);
    for (const l of lights) {
      if (!l.tint) continue;
      const q = this.scrPt(l.x, l.y);
      tintGlow(c, q.X, q.Y, l.r, z, l.tint);
    }
    ZONE_ART[def.id]?.over?.(c, this.W, this.H, world, def, now, (x, y) => this.scrPt(x, y), z);
    // вход: плавное появление из чёрного
    const fade = 1 - Math.max(0, Math.min(1, (now - world.zoneFadeAt) / 900));
    if (fade > 0.01) {
      c.fillStyle = `rgba(0,0,0,${fade})`;
      c.fillRect(0, 0, this.W, this.H);
    }
    for (const l of this.lights) l();
    if (opts.hint && def.id === TEMPLE_ZONE && world.chapter === 30) this.hint(world, now);
    // остров главы 11: стрелка к нужному месту (над самим местом рисуется маркер острова)
    if (def.id === ISLE.zone) this.hint(world, now);
    this.cw = null;
    this.ca = null;
  }

  private pieceEnvObj: PieceEnv | null = null;
  private pointer = (x: number, y: number) => this.scrPt(x, y);
  private gateAt = -1e9;
  private gateWas: boolean | null = null;

  /** Общее окружение для кусочков крепости и леса (один объект на кадр, без новых аллокаций). */
  private pieceEnv(world: KingdomWorld, now: number): PieceEnv {
    const e = (this.pieceEnvObj ??= { c: this.ctx, P: this.pointer, z: 1, world, now, night: 0, gate: 0, W: 0, H: 0, lights: this.lights });
    e.c = this.ctx;
    e.z = this.zoom;
    e.world = world;
    e.now = now;
    e.night = world.nightK;
    e.gate = Math.max(0, Math.min(1, (now - this.gateAt) / 1100));
    if (!world.gateOpen) e.gate = 0;
    e.W = this.W;
    e.H = this.H;
    e.lights = this.lights;
    return e;
  }

  /** Прозрачность проявления участка: 0..1 за 700 мс после открытия главой, иначе 1. */
  private siteReveal(world: KingdomWorld, id: number, now: number) {
    const at = world.siteAt.get(id);
    if (at === undefined) return 1;
    const k = (now - at) / 700;
    if (k >= 1) {
      world.siteAt.delete(id);
      return 1;
    }
    return Math.max(0, k) * (2 - Math.max(0, k));
  }

  private dirtCache = new Map<number, HTMLCanvasElement>();
  /** Земляное пятно под участком/зданием: только у открытых (или построенных), проявляется плавно. */
  private siteDirt(world: KingdomWorld, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    for (let id = 2; id < SITES.length; id++) {
      const def = SITES[id];
      if (!world.territoryOpen(def.territory)) continue;
      if (!world.sites[id].built && def.chapter > world.chapter) continue;
      const { X, Y } = this.scr(def.x, def.y);
      const rad = def.type === "castle" ? 190 : 120;
      if (X < -rad * z || Y < -rad * z || X > this.W + rad * z || Y > this.H + rad * z) continue;
      let cv = this.dirtCache.get(rad);
      if (!cv) {
        cv = document.createElement("canvas");
        cv.width = rad * 2;
        cv.height = rad;
        const g = cv.getContext("2d")!;
        g.translate(rad, rad / 2);
        g.scale(1, 0.5);
        const gr = g.createRadialGradient(0, 0, 6, 0, 0, rad);
        gr.addColorStop(0, "rgba(231,205,150,0.95)");
        gr.addColorStop(0.7, "rgba(222,196,142,0.75)");
        gr.addColorStop(1, "rgba(222,196,142,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, rad, 0, Math.PI * 2);
        g.fill();
        this.dirtCache.set(rad, cv);
      }
      const a = this.siteReveal(world, id, now);
      if (a < 1) c.globalAlpha = a;
      c.drawImage(cv, X - rad * z, Y - (rad / 2) * z, rad * 2 * z, rad * z);
      if (a < 1) c.globalAlpha = 1;
    }
  }

  /** Запоминает момент открытия ворот для анимации створок. */
  private gateAnim(world: KingdomWorld, now: number) {
    const open = world.gateOpen;
    if (this.gateWas === null) this.gateAt = open ? -1e9 : now;
    else if (open && !this.gateWas) this.gateAt = now;
    this.gateWas = open;
  }

  private crowd = new HenCrowd();
  private pool: DrawItem[] = [];
  private cn = 0;
  private cw: KingdomWorld | null = null;
  private ca: Assets | null = null;
  private cnow = 0;
  private campSeen = new Map<number, { lit: boolean; t: number }>();
  private campDraw: CampDraw = { id: 0, lit: false, fuelK: 0, pot: false, cooking: 0, recipe: -1, progress: 0, ready: "", doneAge: -1, outAge: 0, night: 0, now: 0 };

  /** Выпавшие предметы сортируются по глубине вместе с миром: иначе лежащий за зданием рисуется на его крыше. */
  private addLoot(world: KingdomWorld) {
    for (const [id, d] of world.loot) {
      const { X, Y } = this.scr(d.x, d.y);
      if (X < -40 || X > this.W + 40 || Y < -40 || Y > this.H + 60) continue;
      this.add(d.x + d.y, 71, id, null);
    }
  }

  private add(d: number, k: number, i: number, o: PlayerView | WolfView | null, vx = 0, vy = 0, va = 0) {
    this.inspectedObjects++;
    let it = this.pool[this.cn];
    if (!it) {
      it = { d: 0, k: 0, i: 0, o: null, vx: 0, vy: 0, va: 0 };
      this.pool[this.cn] = it;
    }
    it.d = d;
    it.k = k;
    it.i = i;
    it.o = o;
    it.vx = vx;
    it.vy = vy;
    it.va = va;
    this.cn++;
  }

  private drawPiece(piece: Piece, env: PieceEnv) {
    const bounds = piece.raster;
    if (!bounds) { piece.draw(env); return; }
    const { X, Y } = this.scr(piece.x, piece.y);
    const [left, top, right, bottom] = bounds;
    const z = env.z;
    if (X + right * z < -8 || X + left * z > this.W + 8 || Y + bottom * z < -8 || Y + top * z > this.H + 8) return;
    const scale = 2;
    const period = piece.rasterPeriod;
    const tick = period ? env.now - (env.now + piece.x * 0.31) % period : 0;
    let entry = this.pieceCache.get(piece);
    if (!entry) {
      const pw = Math.ceil((right - left) * scale);
      const ph = Math.ceil((bottom - top) * scale);
      // Вытесняем только давно не показанные кусочки. Раньше бюджет в 2 Мпикс на сценах, где видимых кусочков больше,
      // выбивал кусочки текущего кадра и каждый кадр заново создавал сотни canvas (GC, память GPU, лишняя растеризация).
      while (this.pieceCache.size && this.piecePixels + pw * ph > PIECE_SOFT_PIXELS) {
        let oldest: Piece | undefined;
        let time = env.now - PIECE_KEEP_MS;
        for (const [key, value] of this.pieceCache) {
          if (value.last < time) { oldest = key; time = value.last; }
        }
        if (!oldest) break;
        const old = this.pieceCache.get(oldest)!.canvas;
        this.piecePixels -= old.width * old.height;
        old.width = old.height = 0;
        this.pieceCache.delete(oldest);
      }
      // всё ещё не влезает и жёсткий потолок достигнут: рисуем напрямую, без растра
      if (this.piecePixels + pw * ph > PIECE_HARD_PIXELS) { piece.draw(env); return; }
      const cv = document.createElement("canvas");
      cv.width = pw;
      cv.height = ph;
      entry = { canvas: cv, last: env.now, tick: -Infinity };
      this.pieceCache.set(piece, entry);
      this.piecePixels += pw * ph;
    }
    if (Math.abs(entry.tick - tick) >= 1) {
      const c = entry.canvas.getContext("2d");
      if (!c) { piece.draw(env); return; }
      c.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
      c.clearRect(left, top, right - left, bottom - top);
      const P = (x: number, y: number) => ({
        X: ((x - piece.x) - (y - piece.y)) * ISO_X,
        Y: ((x - piece.x) + (y - piece.y)) * ISO_Y,
      });
      piece.draw({ ...env, c, P, z: 1, now: tick, lights: [] });
      entry.tick = tick;
    }
    entry.last = env.now;
    const sway = piece.sway ? Math.sin(env.now / 2100 + piece.x) * 0.65 * z : 0;
    this.ctx.drawImage(entry.canvas, X + left * z + sway, Y + top * z, (right - left) * z, (bottom - top) * z);
  }

  private drawItem(it: DrawItem) {
    const world = this.cw!;
    const A = this.ca!;
    const now = this.cnow;
    switch (it.k) {
      case 0: {
        const i = it.i;
        const n = world.map.nodes[i];
        const alive = world.res[i] > 0;
        const sh = world.shake.size ? world.shake.get(i) : undefined;
        const wob = sh ? Math.sin((sh - now) * 0.07) * 2.2 : 0;
        const full = world.res[i] / nodeMax(n.kind);
        const born = world.sprouted.size ? world.sprouted.get(i) : undefined;
        let grow = 1;
        if (born !== undefined) {
          const k = (now - born) / SPROUT_MS;
          if (k >= 1) world.sprouted.delete(i);
          else grow = 0.15 + 0.85 * Math.max(0, k) * (2 - Math.max(0, k));
        }
        if (n.kind === "tree") {
          if (alive) this.sprite(A.trees[i % 3], n.x + wob, n.y, (0.78 + 0.22 * full) * grow, grow);
          else this.sprite(A.stump, n.x, n.y, 0.9);
        } else if (n.kind === "rock") {
          if (alive) this.sprite(A.rocks[i % 2], n.x + wob, n.y, (0.5 + 0.5 * full) * grow, grow);
          else this.rubble(n.x, n.y);
        } else if (n.kind === "bush") {
          if (alive) this.sprite(A.bushes[i % 3], n.x + wob, n.y, 0.7 + 0.3 * full);
          else this.sprite(A.bushStub, n.x, n.y, 0.9);
        } else if (n.kind === "apple" || n.kind === "pear") {
          // дерево не исчезает: без урожая - обычная крона, с урожаем - с плодами
          this.sprite(alive ? (n.kind === "apple" ? A.apples : A.pears)[i % 3] : A.trees[i % 3], n.x + wob, n.y, 0.86);
        } else if (n.kind === "berry") {
          this.sprite(alive ? A.berries[i % 3] : A.berryBare, n.x + wob, n.y, 0.8);
        } else if (alive) this.sprite(A.ores[i % 2], n.x + wob, n.y, (0.55 + 0.45 * full) * grow, grow);
        else this.rubble(n.x, n.y);
        break;
      }
      case 70:
        this.winter.draw(world, it.i);
        break;
      case 1:
        this.site(world, A, it.i, now, world.sites[it.i].built);
        break;
      case 2: {
        const p = it.o as PlayerView;
        if (world.sea.inWater(p.slot, performance.now()) || world.rabbitAboard(p.slot)) break; // на кроличьем корабле рисует он сам
        const raid = world.trophyHand(p.slot) ?? world.pirates.boarder(p.slot, performance.now());
        const deckL = raid ? Math.max(0, deckU(raid.u) - WL) : this.shipP?.afloat && world.ship.launch === 2 ? (p.deck ? Math.max(0, deckU(p.lu) - WL) : shipDeckLift(p.x, p.y)) : 0;
        if (p.air) {
          // в когтях - прямо под орлом (тем же расчётом позиции), в падении - там, где отпустил
          const at = !p.air.fall && world.eagle ? eaglePos(world.eagle, now) : p;
          this.sheep(A, p, p.slot === world.you, now, world, airLift(p, now), at.x, at.y);
        } else if (deckL > 0) this.sheep(A, p, p.slot === world.you, now, world, deckL + this.shipBob(now) * Math.min(1, deckL / 30), p.x, p.y, p.ang, true);
        else this.sheep(A, p, p.slot === world.you, now, world);
        if (world.pirates.isTied(p.slot, performance.now())) {
          const q = this.scr(p.x, p.y);
          drawTied(this.ctx, q.X, q.Y - deckL * this.zoom, this.zoom);
        }
        break;
      }
      case 53:
        this.raider(world, now, it.i, false);
        break;
      case 54:
        this.raider(world, now, it.i, true);
        break;
      case 55: {
        const r = world.pirates.live(performance.now());
        const deck = r?.mode === 1 ? world.pirates.pos : world.navNow;
        const f = r?.foes.find((q) => q.id === it.i);
        if (f) world.pirates.drawFoe(this.ctx, (x, y) => this.scr(x, y), this.zoom, performance.now(), it.i, deck, Math.max(0, deckU(f.u) - WL));
        break;
      }
      case 3:
        this.wolf(world, it.o as WolfView, now);
        break;
      case 9: {
        const b = world.boats[it.i];
        const p = this.scrPt(b.x, b.y);
        const z = this.zoom;
        const margin = 108 * z;
        if (p.X < -margin || p.Y < -margin || p.X > this.W + margin || p.Y > this.H + margin) break;
        const hour = world.hour(now);
        // шлюпка спускается с балок: первые секунды висит на канатах между палубой и водой
        const down = b.id === DINGHY.id ? Math.min(1, (performance.now() - world.dinghyDownAt) / DINGHY.lowerMs) : 1;
        const hang = down < 1 ? (1 - down * down * (3 - 2 * down)) * DINGHY_HIGH : 0;
        const project = (x: number, y: number) => {
          const q = this.scrPt(x, y);
          return hang ? { X: q.X, Y: q.Y - hang * z } : q;
        };
        if (hang) this.dinghyRopes(world, b.x, b.y, b.sang, hang);
        else if (b.id === DINGHY.id) this.dinghyLadder(world, b.x, b.y, now);
        drawBoatBack(this.ctx, project, z, b, now, hour, world.boatLvl);
        const ca = Math.cos(b.sang), sa = Math.sin(b.sang);
        const lift = 3 - Math.sin(now / 640 + b.id * 1.7) * 1.5;
        let seat = 0;
        for (const r of world.residents) {
          if (r.st !== RES_BOAT || r.boatId !== b.id) continue;
          const u = 25 - seat % 3 * 10, v = seat < 3 ? -7 : 7;
          this.villager(b.x + ca * u - sa * v, b.y + sa * u + ca * v, b.sang, now, r.kid, false, true, WOOL_SKINS[residentColor(r.id)], -1, false, lift);
          seat++;
        }
        for (const p of world.players) {
          if (!p?.online || !p.boat || p.boatId !== b.id || world.pirates.boarder(p.slot, performance.now())) continue;
          const u = p.boat === 2 ? -27 : 0;
          this.sheep(A, p, p.slot === world.you, now, world, lift, b.x + ca * u, b.y + sa * u, b.sang);
        }
        drawBoatFront(this.ctx, project, z, b, now, hour, world.boatLvl);
        break;
      }
      case 47: {
        const h = world.helper;
        if (!h) break;
        const at = helperPos(h, now);
        const { X, Y } = this.scr(at.x, at.y);
        if (X > -60 && X < this.W + 60 && Y > -80 && Y < this.H + 80) drawHelper(this.ctx, h, X, Y, this.zoom, now);
        break;
      }
      case 50:
        drawShipBlueprint(this.ctx, this.pointer, this.zoom);
        break;
      case 51:
        drawDinghyBuild(this.ctx, this.pointer, this.zoom, world.dinghy.stage, dinghyPart(world.dinghy.stage, world.dinghy.sd));
        break;
      case 52:
        this.hungDinghy(world, now, it.i, 1);
        break;
      case 40:
        this.drawShip(false, world, now);
        // контур будущего корабля поверх того, что уже стоит на стапеле
        if (world.chapter >= SHIP_SITE_CHAPTER && world.ship.launch === 0 && world.ship.stage < SHIP_STAGES.length) drawShipBlueprint(this.ctx, this.pointer, this.zoom);
        break;
      case 41:
        this.drawShip(true, world, now);
        break;
      case 43:
        this.drawShip(true, world, now, it.i + 1);
        break;
      case 44:
        this.drawShip(false, world, now, 0, true);
        break;
      case 45:
        this.drawBuoy(world, it.i, now);
        break;
      case 46:
        this.drawHorizonGate(now);
        break;
      case 42:
        drawShipGangway(this.ctx, (x, y) => this.scr(x, y), this.zoom, this.shipBob(now), this.shipF.gK);
        break;
      case 11: {
        const pier = it.i === 0 ? PIER : FOX_PIER;
        const tip = pier.direction === 1 ? pier.y1 : pier.y0;
        const p = this.scrPt(pier.x, tip);
        const margin = 100 * this.zoom;
        if (p.X < -margin || p.Y < -margin || p.X > this.W + margin || p.Y > this.H + margin) break;
        drawPierLantern(this.ctx, (x, y) => this.scrPt(x, y), this.zoom, pier, world.nightK);
        break;
      }
      case 10:
        this.landCart(world, A, now);
        break;
      case 27: {
        const ghost = it.i < 0;
        const placement = world.benchPlacement;
        const player = world.me;
        const b = ghost && player && placement ? {
          x: player.x + Math.cos(player.ang) * BENCH.ahead,
          y: player.y + Math.sin(player.ang) * BENCH.ahead, rotation: placement.rotation,
        } : world.benches[it.i];
        if (!b) break;
        const { X, Y } = this.scrPt(b.x, b.y);
        if (X < -105 || X > this.W + 105 || Y < -80 || Y > this.H + 100) break;
        const c = this.ctx;
        if (ghost) c.globalAlpha = 0.52;
        c.drawImage(benchSprite(b.rotation), X - 61 * this.zoom, Y - 70 * this.zoom, 122 * this.zoom, 110 * this.zoom);
        if (ghost) c.globalAlpha = 1;
        break;
      }
      case 60: {
        const ghost = it.i < 0;
        const me = world.me;
        const s = ghost && me && world.swingPlacement ? { id: 0, x: me.x + Math.cos(me.ang) * SWING.ahead, y: me.y + Math.sin(me.ang) * SWING.ahead, rotation: world.swingPlacement.rotation } : world.swings[it.i];
        if (!s) break;
        const { X, Y } = this.scrPt(s.x, s.y);
        if (X < -120 || X > this.W + 120 || Y < -40 || Y > this.H + 140) break;
        const seats = [0, 1].map((seat) => {
          const q = ghost ? undefined : world.players[seat];
          return q && q.online && q.sit === -(SWING_SIT + s.id) ? swingOffset(s.rotation, q.amp ?? 1, now - (q.swingStart ?? now)) : { dx: 0, dy: 0 };
        });
        if (ghost) this.ctx.globalAlpha = 0.5;
        drawSwing(this.ctx, X, Y, this.zoom, s.rotation, seats);
        this.ctx.globalAlpha = 1;
        break;
      }
      case 71: {
        const d = this.cw?.loot.get(it.i);
        if (!d) break;
        const { X, Y } = this.scr(d.x, d.y);
        const ic = this.assets?.icons[d.code];
        drawLoot(this.ctx, it.i, d.code === "W" || !ic ? null : ic.cv, X, Y, this.zoom, this.cnow);
        break;
      }
      case 61: {
        const rug = world.carpet;
        if (!rug) break;
        const z = this.zoom;
        const { X, Y } = this.scr(rug.x, rug.y);
        const k = Math.min(1, (now - rug.since) / 1500);
        const lift = (rug.phase === 2 ? k : rug.phase === 5 ? 1 - k : rug.phase > 1 ? 1 : 0) * 42 * z;
        drawCarpet(this.ctx, X, Y, z, this.screenAngle(rug.ang), lift, now, rug.phase > 1);
        for (const slot of [rug.owner, rug.guest]) {
          const p = world.players[slot];
          if (p?.online) this.sheep(A, p, slot === world.you, now, world, lift / z + 4, p.x, p.y, rug.ang);
        }
        break;
      }
      case 20: {
        const cp = world.camps[it.i];
        if (!cp) break;
        const p = this.scrPt(cp.x, cp.y);
        const z = this.zoom;
        const margin = 230 * z;
        if (p.X < -margin || p.Y < -margin || p.X > this.W + margin || p.Y > this.H + margin) break;
        const o = this.campDraw;
        const rc = RECIPES[cp.recipe];
        const fuel = world.campFuel(cp, now);
        let seen = this.campSeen.get(cp.id);
        if (!seen) this.campSeen.set(cp.id, (seen = { lit: cp.lit, t: now - 1e6 }));
        if (seen.lit !== cp.lit) {
          seen.lit = cp.lit;
          seen.t = now;
        }
        o.id = cp.id;
        o.lit = cp.lit && fuel > 0;
        o.fuelK = Math.min(1, fuel / CAMP.fuelMaxMs);
        o.pot = cp.pot;
        o.recipe = cp.recipe;
        o.cooking = rc ? (world.campCooking(cp, now) ? 1 : 2) : 0;
        o.progress = rc ? world.campCookMs(cp, now) / rc.ms : 0;
        o.ready = cp.ready;
        o.doneAge = now - cp.doneAt;
        o.outAge = o.lit ? 0 : now - seen.t;
        o.night = world.nightK;
        o.now = now;
        drawCamp(this.ctx, p.X, p.Y, z, o);
        drawCampBadges(this.ctx, p.X, p.Y, z, o);
        break;
      }
      case 22:
        this.traveler(world, now, it.vx, it.vy);
        break;
      case 21: {
        const g = world.campGhost;
        if (!g) break;
        const p = this.scrPt(g.x, g.y);
        drawCampGhost(this.ctx, p.X, p.Y, this.zoom, g.ok, now);
        break;
      }
      case 12: {
        const env = this.pieceEnv(world, now);
        structPieces()[it.i].draw(env);
        break;
      }
      case 26:
        secretPieces()[it.i].draw(this.pieceEnv(world, now));
        break;
      case 16:
        this.zonePcs[it.i].draw(this.pieceEnv(world, now));
        break;
      case 17: {
        const m = it.o as unknown as CaveMobView;
        const p = this.scr(m.x, m.y);
        if (m.kind === 6) drawEnergyCrystal(this.ctx, p.X, p.Y, this.zoom, m, now);
        else if (m.kind === CUB_KIND) drawBearCub(this.ctx, p.X, p.Y, this.zoom, m, now);
        else if (m.kind >= 2) drawAncientGuard(this.ctx, p.X, p.Y, this.zoom, m, now);
        else drawCaveMob(this.ctx, p.X, p.Y, this.zoom, m, now);
        break;
      }
      case 15: {
        const env = this.pieceEnv(world, now);
        mountainPieces()[it.i].draw(env);
        break;
      }
      case 25: {
        const ch = world.chests[it.i];
        if (!ch || ch.carrier >= 0) break;
        const { X, Y } = this.scr(ch.x, ch.y);
        drawChestOnGround(this.ctx, X, Y, this.zoom, chestLid(ch, world.openChest === ch.id, now), ch.hopKind === 2 ? chestHop(ch, now) : 0, ch.lv);
        break;
      }
      case 23:
        this.drawPiece(henPieces()[it.i], this.pieceEnv(world, now));
        break;
      case 24:
        this.drawPiece(ancientPieces()[it.i], this.pieceEnv(world, now));
        break;
      case 18: {
        const p = this.scr(it.vx, it.vy);
        this.crowd.drawHen(this.ctx, it.i, p.X, p.Y, this.zoom, now);
        break;
      }
      case 19: {
        const p = this.scr(it.vx, it.vy);
        this.crowd.drawKing(this.ctx, world, p.X, p.Y, this.zoom, now);
        break;
      }
      case 14: {
        const b = world.beast;
        if (!b) break;
        const p = this.scr(b.x, b.y);
        if (b.type === 0 || b.type === 2) drawBear(this.ctx, p.X, p.Y, this.zoom, b, now, b.type === 2);
        else if (b.type === 4) drawDiamondGuardian(this.ctx, p.X, p.Y, this.zoom, b, now);
        else if (b.type === 3) drawGuardian(this.ctx, p.X, p.Y, this.zoom, b, now);
        else drawKing(this.ctx, p.X, p.Y, this.zoom, b, now);
        break;
      }
      case 5:
        this.lair(world, A, it.i, now);
        break;
      case 6:
        this.guard(world, world.guards[it.i], it.vx, it.vy, it.va, now);
        break;
      default: {
        const r = world.shownResidents()[it.i];
        const rv = r;
        const thanks = rv ? (world.resThanks.get(rv.id) ?? 0) > now : false;
        const emo = thanks ? EMOTE_LOVE : rv ? npcEmote(rv, rv.kid ? POP.hpKid : POP.hpAdult, world.windups.has(rv.id), world.clockMs(now)) : -1;
        this.villager(it.vx, it.vy, it.va, now, rv?.kid ?? false, rv?.st === RES_WOUNDED, false, rv ? WOOL_SKINS[residentColor(rv.id)] : 1, emo, !!rv && rv.shornUntil > now);
        if (r && this.warn.has(r.id)) this.alarm(it.vx, it.vy, now, this.warn.get(r.id)! - now);
        if (r && r.job === SHIPWRIGHT_JOB && !r.kid) {
          const q = this.scr(it.vx, it.vy);
          drawShipwrightProp(this.ctx, q.X, q.Y, this.zoom, world.swAct.get(r.id) ?? 0, now, r.id);
        }
      }
    }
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

  /** Слой-картинка в iso-координатах (остров, мост) с общей прозрачностью. Рисуем только видимый кусок (дешевле на больших полотнах, особенно в Safari). */
  private layer(L: Layer, alpha: number) {
    const c = this.ctx;
    const k = L.k * this.zoom;
    const X = (L.sx0 - this.cam.sx) * this.zoom + this.W / 2;
    const Y = (L.sy0 - this.cam.sy) * this.zoom + this.H / 2;
    const w = L.cv.width * k;
    const h = L.cv.height * k;
    if (X > this.W || Y > this.H || X + w < 0 || Y + h < 0) return;
    // видимая часть в пикселях полотна (с запасом 2 px против щелей)
    const sx = Math.max(0, Math.floor(-X / k) - 2);
    const sy = Math.max(0, Math.floor(-Y / k) - 2);
    const ex = Math.min(L.cv.width, Math.ceil((this.W - X) / k) + 2);
    const ey = Math.min(L.cv.height, Math.ceil((this.H - Y) / k) + 2);
    if (ex <= sx || ey <= sy) return;
    if (alpha < 1) c.globalAlpha = alpha;
    c.drawImage(L.cv, sx, sy, ex - sx, ey - sy, X + sx * k, Y + sy * k, (ex - sx) * k, (ey - sy) * k);
    if (alpha < 1) c.globalAlpha = 1;
  }

  /** Закрытые мосты: у края открытого острова стоит ворота-заграждение с замком. */
  private gates(world: KingdomWorld, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    for (const t of TERRITORIES) {
      if (!t.bridge || world.territoryOpen(t.id) || !world.territoryOpen(t.bridge.from)) continue;
      const r = t.bridge.rect;
      const horiz = t.bridge.axis === "x";
      const a = horiz ? this.scrPt(r.x0 - 12, r.y0 - 10) : this.scrPt(r.x0 - 10, r.y0 - 12);
      const b = horiz ? this.scrPt(r.x0 - 12, r.y1 + 10) : this.scrPt(r.x1 + 10, r.y0 - 12);
      c.lineCap = "round";
      for (const [h, col, w] of [[0, "#8a5d33", 6], [14, "#b0824d", 5], [28, "#c99a62", 5]] as [number, string, number][]) {
        c.strokeStyle = col;
        c.lineWidth = w * z;
        c.beginPath();
        c.moveTo(a.X, a.Y - h * z);
        c.lineTo(b.X, b.Y - h * z);
        c.stroke();
      }
      c.strokeStyle = "#8a5d33";
      c.lineWidth = 7 * z;
      for (const q of [a, b]) {
        c.beginPath();
        c.moveTo(q.X, q.Y + 3 * z);
        c.lineTo(q.X, q.Y - 36 * z);
        c.stroke();
      }
      this.lock((a.X + b.X) / 2, (a.Y + b.Y) / 2 - 30 * z + Math.sin(now / 500) * 1.5);
    }
  }

  private ancientBanner(x: number, y: number, z: number, now: number) {
    const c = this.ctx;
    const lift = Math.sin(now / 210) * 3;
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    c.strokeStyle = "#c89b51";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 13);
    c.lineTo(0, -32);
    c.stroke();
    c.fillStyle = "#312552";
    c.beginPath();
    c.moveTo(1, -31);
    c.quadraticCurveTo(19, -38, 44, -30 + lift);
    c.lineTo(36, -19 + lift);
    c.lineTo(44, -9 + lift);
    c.quadraticCurveTo(19, -15, 1, -10);
    c.closePath();
    c.fill();
    c.strokeStyle = "#e9b761";
    c.lineWidth = 1.8;
    c.stroke();
    c.beginPath();
    c.moveTo(12, -24);
    c.lineTo(16, -16);
    c.lineTo(29, -16);
    c.lineTo(32, -24);
    c.lineTo(26, -21);
    c.lineTo(22, -27);
    c.lineTo(18, -21);
    c.closePath();
    c.stroke();
    c.restore();
  }

  /** Спрайт здания: у дома, кузницы и склада свой рисунок на каждом уровне (кэшируется в kingdomBuildings), у остальных один. */
  private spriteOfSite(A: Assets, type: BuildingType, level = 1): Sprite {
    return hasLeveled(type) ? leveledSprite(type, level) : A.buildings[type];
  }

  private site(world: KingdomWorld, A: Assets, id: number, now: number, built: boolean) {
    const def = SITES[id];
    const st = world.sites[id];
    const spr = this.spriteOfSite(A, def.type, built ? st.level : 1);
    const open = def.chapter <= world.chapter;
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(def.x, def.y);
    // верхушка крыши на экране: тот же перевод мир -> экран, что и у самого спрайта (камера, зум, pop-анимация)
    const topPx = this.spriteTop(spr);
    const top = Math.max(0, spr.ay - topPx * spr.k) * z;
    if (built) {
      const age = now - st.builtAt;
      const pop = st.builtAt && age < 600 ? 1 + 0.18 * Math.sin((age / 600) * Math.PI) : 1;
      this.sprite(spr, def.x, def.y, pop);
      if (world.winter.on("festive")) this.winter.garland(spr, def.x, def.y, id);
      if (def.type === "house" && world.nightK > 0.12) this.houseNight(world, id, X, Y, top, now);
      if (hasLeveled(def.type)) this.buildingEffects(def.type, st.level, id, X, Y, pop, now, world, st.stock);
      if (def.type === "armory" && world.nightK > 0.12) this.armoryNight(world, X, Y, now);
      if (def.type === "apothecary" && world.nightK > 0.12) this.apothecaryNight(world, X, Y, now);
      if (def.type === "smelter") {
        drawSmelterLive(c, X, Y, z * pop, now, world.smelting(), world.smelt.d, world.nightK);
        if (world.nightK > 0.12) this.smelterNight(world, X, Y, now);
      }
      if (def.type === "shipyard" || def.type === "shipstore" || def.type === "bigpier") {
        drawBayLive(c, def.type, X, Y, z * pop, now, world);
        if (world.nightK > 0.12) this.bayNight(world, def.type, X, Y);
        if (def.type === "bigpier" && world.nightK > 0.12) this.bayPierLamps(world.nightK);
      }
      if (def.type === "townhall") {
        drawTownhallLive(c, X, Y, z * pop, now, world.hour(now));
        drawHallBell(c, X, Y, z * pop, world.srvNow(now) - world.bellAt);
        if (world.ancientCrown) this.ancientBanner(X, Y - top + 12 * z, z, now);
        if (world.nightK > 0.12) this.townhallNight(world, X, Y, now);
      }
      // здоровье строения обороны: полоска над крышей, когда оно повреждено, и «дымок» у сломанного
      const sh = world.structOf(id);
      if (sh && (sh[0] < sh[1] || world.structHp[id] === 0)) {
        const down = world.structHp[id] === 0;
        this.overlays.push(() => {
          if (X < -100 || X > this.W + 100 || Y < -60 || Y > this.H + 260) return;
          const bw = 44 * z;
          const bx = X - bw / 2;
          const by = Y - top * pop - 16 * z;
          c.fillStyle = "rgba(0,0,0,0.4)";
          c.beginPath();
          c.roundRect(bx, by, bw, 6 * z, 3 * z);
          c.fill();
          c.fillStyle = down ? "#7a6a6a" : sh[0] / sh[1] > 0.4 ? "#5cc26a" : "#e5534b";
          c.beginPath();
          c.roundRect(bx, by, bw * (sh[0] / sh[1]), 6 * z, 3 * z);
          c.fill();
          if (down) {
            c.fillStyle = "rgba(60,60,70,0.55)";
            for (let k = 0; k < 3; k++) {
              c.beginPath();
              c.arc(X + Math.sin(now / 400 + k) * 6 * z, Y - top * pop * 0.6 - ((now / 20 + k * 30) % 60) * z, (6 + k * 2) * z, 0, Math.PI * 2);
              c.fill();
            }
          }
        });
      }
      const me = world.me;
      const d = me ? Math.hypot(me.x - def.x, me.y - def.y) : Infinity;
      // табличку получает только ближайшее здание, до которого игрок почти дотянулся
      if (d < reachOf(def) + 60 && (!this.plate || d < this.plate.d)) this.plate = { id, d, X, top: top * pop, built: true };
      // запас продукции, готовый к сбору (маленький значок над крышей; под табличкой не показываем)
      if (st.stock > 0 && !(this.plate && this.plate.id === id)) {
        this.overlays.push(() => {
          if (X < -100 || X > this.W + 100 || Y < -60 || Y > this.H + 260) return;
          this.chip(X - 24 * z, Y - top - 30 * z, PRODUCT_ICON[def.type] ?? "f", st.stock, st.stock, A, true);
        });
      }
      return;
    }
    const storeBuilt = STORE_BUILT.includes(def.type);
    const a = (def.type === "townhall" ? 120 : def.type === "castle" ? 110 : def.type === "tower" ? 44 : def.type === "house" ? 64 : 80) * z;
    const b = a / 2;
    const costs: [string, number][] = storeBuilt ? world.storeCostOf(id) : world.costOf(id);
    const total = costs.reduce((n, [, v]) => n + v, 0);
    const have = costs.reduce((n, [k, v]) => n + Math.min(v, storeBuilt ? (world.store[k] ?? 0) : (st.have[k as ResCode] ?? 0)), 0);
    const p = total ? have / total : 0;
    // закрытые участки не рисуются вовсе (см. цикл добавления); здесь площадка всегда доступна
    if (!open) return;
    const rev = this.siteReveal(world, id, now);
    // мягкая пульсация только у здания из текущего сюжетного задания
    const story = !!CHAPTERS[world.chapter - 1]?.goals.some((g) => g.kind === "build" && g.site === id);
    const pulse = story ? 0.5 + 0.14 * Math.sin(now / 520) : 0.5;
    c.save();
    c.globalAlpha = rev;
    c.beginPath();
    c.moveTo(X - a, Y);
    c.lineTo(X, Y + b);
    c.lineTo(X + a, Y);
    c.lineTo(X, Y - b);
    c.closePath();
    c.fillStyle = `rgba(255,255,255,${0.16 + 0.12 * p})`;
    c.fill();
    c.setLineDash([8 * z, 6 * z]);
    c.lineDashOffset = -now / 60;
    c.lineWidth = 2.5 * z;
    c.strokeStyle = `rgba(255,255,255,${pulse + 0.2})`;
    c.stroke();
    c.restore();
    // «чертёж»: призрак здания проявляется по мере доставки
    if (storeBuilt) this.sprite(spr, def.x, def.y, 1, (0.16 + 0.3 * p) * rev);
    else if (p > 0) this.sprite(spr, def.x, def.y, 1, (0.18 + 0.5 * p) * rev);
    // стройка: табличка только у ближайшей площадки в пределах видимости игрока
    const me = world.me;
    const d = me ? Math.hypot(me.x - def.x, me.y - def.y) : Infinity;
    if (d < 380 && (!this.plate || d < this.plate.d)) this.plate = { id, d, X, top, built: false };
  }

  /** Строка текста, обрезанная по ширине (с «…»). */
  private fit(text: string, maxW: number) {
    const c = this.ctx;
    if (c.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && c.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return t + "…";
  }

  /**
   * Одна табличка над ближайшим зданием. Низ таблички - над реальной крышей, центр - по оси здания.
   * Размер растёт с зумом, но зажат: текст читаем на телефоне и не раздувается вблизи.
   */
  private drawPlate(world: KingdomWorld, A: Assets, now: number, pl: { id: number; X: number; top: number; built: boolean }) {
    const def = SITES[pl.id];
    const st = world.sites[pl.id];
    const c = this.ctx;
    const k = Math.min(1.25, Math.max(0.9, this.zoom));
    const { Y } = this.scr(def.x, def.y);
    const X = pl.X;
    const name = this.names[def.type] ?? def.type;
    const ml = maxLevelOf(def.type);
    const fs = 13 * k;
    const storeBuilt = STORE_BUILT.includes(def.type);
    const costs: [string, number][] = pl.built ? [] : storeBuilt ? world.storeCostOf(pl.id) : world.costOf(pl.id);
    const haveOf = (code: string) => (storeBuilt ? (world.store[code] ?? 0) : (st.have[code as ResCode] ?? 0));
    const gap = 4 * k;
    const pad = 9 * k;
    c.font = `700 ${fs}px system-ui, -apple-system, sans-serif`;
    // ширина каждой плашки по тексту: «0/10» не должно вылезать за край
    const widths = costs.map(([code, need]) => this.chipWidth(`${Math.min(need, haveOf(code))}/${need}`, k));
    const chipsW = widths.reduce((n, v) => n + v, 0) + Math.max(0, costs.length - 1) * gap;
    c.font = `700 ${fs}px system-ui, -apple-system, sans-serif`;
    const hint = pl.built && this.useHint ? this.useHint : "";
    const maxW = Math.min(this.W - 16, 260 * k);
    const nameW = Math.min(maxW - pad * 2, c.measureText(name).width + (pl.built ? ml * 13 * k + 8 * k : 0));
    const w = Math.max(chipsW, nameW, hint ? Math.min(maxW - pad * 2, c.measureText(hint).width) : 0) + pad * 2;
    let h = 24 * k;
    if (costs.length) h += 6 * k + 5 * k + 4 * k + 20 * k;
    if (hint) h += 18 * k;
    const bottom = Y - pl.top - 12 * k;
    let x = X - w / 2;
    x = Math.max(6, Math.min(this.W - w - 6, x));
    const y = Math.max(6, bottom - h);
    c.save();
    c.shadowColor = "rgba(0,0,0,0.28)";
    c.shadowBlur = 8;
    c.fillStyle = "rgba(24,34,28,0.92)";
    c.beginPath();
    c.roundRect(x, y, w, h, 10 * k);
    c.fill();
    c.restore();
    // хвостик к центру крыши
    c.fillStyle = "rgba(24,34,28,0.92)";
    c.beginPath();
    c.moveTo(X - 6 * k, y + h - 0.5);
    c.lineTo(X + 6 * k, y + h - 0.5);
    c.lineTo(X, y + h + 6 * k);
    c.closePath();
    c.fill();
    // заголовок
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.fillStyle = "#fff";
    const title = this.fit(name, w - pad * 2 - (pl.built ? ml * 13 * k + 8 * k : 0));
    c.fillText(title, x + pad, y + 13 * k);
    if (pl.built) {
      c.fillStyle = "#ffd24a";
      for (let i = 0; i < ml; i++) {
        c.globalAlpha = i < st.level ? 1 : 0.28;
        this.star(x + w - pad - (ml - i) * 13 * k + 6 * k, y + 13 * k, 5.5 * k);
      }
      c.globalAlpha = 1;
    }
    let cy = y + 24 * k + 2 * k;
    if (costs.length) {
      const total = costs.reduce((n, [, v]) => n + v, 0);
      const have = costs.reduce((n, [t, v]) => n + Math.min(v, haveOf(t)), 0);
      const p = total ? have / total : 0;
      // полоска прогресса
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.beginPath();
      c.roundRect(x + pad, cy, w - pad * 2, 5 * k, 2.5 * k);
      c.fill();
      if (p > 0) {
        c.fillStyle = "#7ed96b";
        c.beginPath();
        c.roundRect(x + pad, cy, Math.max(5 * k, (w - pad * 2) * p), 5 * k, 2.5 * k);
        c.fill();
      }
      cy += 9 * k;
      let cx = X - chipsW / 2;
      cx = Math.max(x + pad, Math.min(x + w - pad - chipsW, cx));
      costs.forEach(([code, need], ci) => {
        this.chip(cx, cy, code, Math.min(need, haveOf(code)), need, A, false, k, widths[ci]);
        cx += widths[ci] + gap;
      });
      cy += 22 * k;
    }
    if (hint) {
      c.font = `600 ${12 * k}px system-ui, -apple-system, sans-serif`;
      c.fillStyle = "rgba(255,255,255,0.72)";
      c.textAlign = "center";
      c.fillText(this.fit(hint, w - pad * 2), x + w / 2, y + h - 11 * k);
      c.textAlign = "left";
    }
    void now;
  }

  private chipWidth(text: string, z: number) {
    const c = this.ctx;
    c.font = `700 ${Math.round(12 * z)}px system-ui, -apple-system, sans-serif`;
    return Math.max(48 * z, 23 * z + c.measureText(text).width + 7 * z);
  }

  private chip(x: number, y: number, code: string, have: number, need: number, A: Assets, plain = false, scale = 0, width = 0) {
    const c = this.ctx;
    const z = scale || this.zoom;
    const w = width || 48 * z;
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
    c.fillText(plain ? `+${have}` : `${have}/${need}`, x + 23 * z, y + h / 2 + 0.5);
  }

  private spriteTop(spr: Sprite): number {
    let t = this.topRows.get(spr);
    if (t !== undefined) return t;
    t = 0;
    try {
      const g = spr.cv.getContext("2d");
      if (g) {
        const w = spr.cv.width;
        const h = spr.cv.height;
        const d = g.getImageData(0, 0, w, h).data;
        search: for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 40) {
              t = y;
              break search;
            }
          }
        }
      }
    } catch {
      t = 0;
    }
    this.topRows.set(spr, t);
    return t;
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

  private landCart(world: KingdomWorld, A: Assets, now: number) {
    const cart = world.cart;
    if (!cart) return;
    const { X, Y } = this.scr(cart.x, cart.y);
    if (X < -150 || Y < -170 || X > this.W + 150 || Y > this.H + 170) return;
    const driver = world.players.find((p) => p?.online && p.cart === 1);
    const passenger = world.players.find((p) => p?.online && p.cart === 2);
    const driverBehind = driver && driver.x + driver.y < cart.x + cart.y;
    if (driverBehind) this.sheep(A, driver, driver.slot === world.you, now, world);
    const lamp = drawCart(this.ctx, (x, y) => this.scrPt(x, y), this.zoom, cart, (lift) => {
      if (passenger) this.sheep(A, passenger, passenger.slot === world.you, now, world, lift);
    });
    if (driver && !driverBehind) this.sheep(A, driver, driver.slot === world.you, now, world);
    if (world.nightK > 0.18) {
      const lamps = cartLamps.length > 1 ? [...cartLamps] : [lamp];
      this.lights.push(() => {
        const c = this.ctx;
        const z = this.zoom;
        for (const lamp of lamps) {
        const glow = c.createRadialGradient(lamp.X, lamp.Y, 0, lamp.X, lamp.Y, 20 * z);
        glow.addColorStop(0, "rgba(255,197,90,0.65)");
        glow.addColorStop(1, "rgba(255,175,61,0)");
        c.save();
        c.globalAlpha = Math.min(1, (world.nightK - 0.18) * 3);
        c.fillStyle = glow;
        c.fillRect(lamp.X - 20 * z, lamp.Y - 20 * z, 40 * z, 40 * z);
        c.fillStyle = "#ffe6a2";
        c.fillRect(lamp.X - 1.8 * z, lamp.Y - 2.5 * z, 3.6 * z, 5 * z);
        c.restore();
        }
      });
    }
  }

  private sheep(A: Assets, p: PlayerView, mine: boolean, now: number, world: KingdomWorld, lift = 0, x = p.x, y = p.y, facing = p.ang, deck = false) {
    const c = this.ctx;
    const z = this.zoom;
    const pos = this.scr(x, y);
    let X = pos.X;
    const ground = pos.Y;
    const sitCamp = p.sit > 0 ? world.camps.find((q) => q.id === p.sit) : undefined;
    const swinging = p.sit <= -SWING_SIT;
    const sitBench = p.sit < 0 && !swinging;
    const riding = world.riding(p.slot);
    const resting = !!sitCamp || sitBench || swinging || riding;
    const seated = p.boat > 0 || resting;
    const pose = p.wings && !seated ? wingPose(p.flying, p.flyAt, p.landAt, now) : null;
    const air = pose ? pose.lift * 26 * z : 0;
    // лестница у ели и сани
    const climb = this.winter.lift(world, p, now);
    let Y = ground - climb * z - lift * z - air + (sitCamp ? 3 * z : sitBench ? -15 * z : 0);
    let sway = 0;
    if (swinging) {
      const sw = world.swings.find((q) => q.id === -p.sit - SWING_SIT);
      if (sw) {
        const o = swingOffset(sw.rotation, p.amp ?? 1, now - (p.swingStart ?? now));
        sway = o.dx * z;
        Y += (o.dy - 19) * z;
      }
    }
    X += sway + this.winter.ladderShift(world, p, now) * z;
    // танец: рядом играют - в такт музыке
    let dance: ReturnType<typeof dancePose> | null = null;
    if (p.act?.k === ACT.dance && p.hp > 0) {
      const band = world.players.find((q) => q && q !== p && q.act && q.act.k !== ACT.dance && Math.hypot(q.x - p.x, q.y - p.y) < MUSIC.range);
      dance = dancePose(Math.max(0, now - (band?.act?.start ?? p.act.start)), SHEEP_R * z);
      Y += dance.dy;
    }
    if (X < -80 || Y < -120 || X > this.W + 80 || Y > this.H + 80) return;
    const r = SHEEP_R * z * (lift && !deck ? 0.78 : seated ? 0.84 : 1);
    if (p.parrot) {
      let mast: PetAnchor["mast"];
      if (deck) {
        const nv = world.navNow;
        const at = this.scrPt(...deckToWorld(nv.x, nv.y, nv.h, MAST_TOP.v, MAST_TOP.u));
        mast = { X: at.X, Y: at.Y - (MAST_TOP.z - WL) * z };
      }
      // экранное направление хода: горизонталь изометрии (x - y) против вертикали (x + y)
      const sx = (Math.cos(facing) - Math.sin(facing)) * ISO_X;
      const sy = (Math.cos(facing) + Math.sin(facing)) * ISO_Y;
      this.petAt[p.slot] = { X, Y, r: SHEEP_R * z, moving: p.moving, dir: sx / (Math.hypot(sx, sy) || 1), mast };
    }
    // в когтях и в падении тень остаётся на земле и растёт, чем ближе овечка к ней
    if (p.air) this.shadowAt(X, ground, r * (1.25 - 0.75 * Math.min(1, lift / 48)));
    if ((!lift || deck) && (!seated || sitCamp)) {
      // в воздухе тень остаётся на земле: чуть меньше и бледнее
      if (air > 0) this.shadowAt(X, ground, r * (1 - 0.22 * (air / (26 * z))));
      else this.shadowAt(X, Y, r);
    }
    const work = !seated ? world.workPose(p, now) : null;
    this.winter.under(world, p, X, Y);
    // переносной сундук на спине: рисуется поверх тела, лицо он не закрывает (см. kingdomChest)
    let chestA: (typeof world.chests)[number] | null = null;
    let chestB: (typeof world.chests)[number] | null = null;
    for (let i = 0; i < world.chests.length; i++) {
      if (world.chests[i].carrier !== p.slot) continue;
      if (chestA) chestB = world.chests[i];
      else chestA = world.chests[i];
    }
    // во время добычи овечка стоит лицом к цели; в движении смотрит по ходу
    const ang = this.screenAngle(p.cart === 1 ? world.cart?.sang ?? facing : work && !p.moving ? work.ang : facing) + (dance?.turn ?? 0);
    const dead = p.hp <= 0;
    // спина от зрителя (смотрит вниз по экрану) - крылья за телом, иначе поверх тела (лицо при этом от зрителя)
    const wingsBehind = Math.sin(ang) >= 0;
    if (pose && !dead && wingsBehind) drawWings(c, X, Y, r, ang, pose.open, now, p.flying, air);
    const toolBehind = work ? Math.sin(ang) < 0 : false;
    if (work && !dead && toolBehind) drawTool(c, work.kind, X, Y, r, ang, work.k, work.alpha);
    if (!work && !dead && !p.act && (!seated || sitCamp) && p.armed && !p.guard && !(p.weapon === 1 && p.hasBow)) this.sword(p, X, Y, r, now, p.hasShield, "behind");
    // колокольчик на шее: если овечка смотрит от зрителя, он за телом
    const bell = !!p.bellOn && !dead;
    const bellBehind = Math.sin(ang) < -0.35;
    if (bell && bellBehind) drawNeckBell(c, X, Y, r, ang, p.moving, now);
    c.save();
    if (dead) c.globalAlpha = 0.28;
    // неуязвимость после удара: мягкое мерцание, овечка всё время хорошо видна
    else if (p.invuln || p.stunned) c.globalAlpha = 0.8 + 0.2 * Math.sin(now / 70);
    // 2.5D: овечка чуть приплюснута по вертикали
    c.translate(X, Y);
    const bs = BODY_SCALE[p.body] ?? 1;
    c.scale(bs, (resting ? 0.78 : 0.86) * bs);
    if (dance) c.rotate(dance.tilt);
    const lean = this.winter.lean(world, p);
    if (lean) c.rotate(lean);
    drawKingdomSheep(c, p.skin, r * (resting ? 0.94 : 1), ang, resting ? 0 : p.phase, !seated && p.moving ? 1 : resting ? 0.1 : 0.25, this.dpr, now / 1000);
    if (p.hasArmor && !dead) drawWoolArmor(c, r * (resting ? 0.94 : 1), ang, resting ? 0 : p.phase, !seated && p.moving ? 1 : resting ? 0.1 : 0.25);
    if (!dead) drawWear(c, p.wear ?? 0, r * (resting ? 0.94 : 1), ang, resting ? 0 : p.phase, !seated && p.moving ? 1 : resting ? 0.1 : 0.25, now / 1000, p.moving || riding || !!dance || world.weather[0] !== 0);
    c.restore();
    if (!dead && p.act && p.act.k !== ACT.dance) drawInstrument(c, p.act.k, X, Y, r, Math.cos(ang) < 0 ? -1 : 1, now - p.act.start);
    if (sitCamp && sitCamp.lit && world.campFuel(sitCamp, now) > 0) {
      // огонь греет бок овечки, обращённый к костру
      const f = this.scrPt(sitCamp.x, sitCamp.y);
      drawFireTint(c, X, Y, r, f.X - X, f.Y - Y, 0.8 + 0.2 * Math.sin(now / 90 + sitCamp.id));
    }
    if (p.templeArmor && !dead && world.myZone === 1) {
      c.strokeStyle = "#b5adbc";
      c.lineWidth = 3 * z;
      c.beginPath();
      c.ellipse(X, Y + 2 * z, r * 0.72, r * 0.34, 0, 0.2, Math.PI - 0.2);
      c.stroke();
    }
    if (dead) {
      // призрак: только бледная овечка и подпись, без меча и рюкзака
      c.font = `700 ${Math.round(11 * z)}px system-ui, -apple-system, sans-serif`;
      c.textAlign = "center";
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.fillText("✝", X, Y - r - 8 * z);
      return;
    }
    if (bell && !bellBehind) drawNeckBell(c, X, Y, r, ang, p.moving, now);
    if (chestA) drawChestCarried(c, X, Y, z, ang, chestA.hopKind === 1 ? chestHop(chestA, now) : 0, r, chestA.lv, chestB ? -1 : 0);
    if (chestB) drawChestCarried(c, X, Y, z, ang, chestB.hopKind === 1 ? chestHop(chestB, now) : 0, r, chestB.lv, 1);
    if (pose && !wingsBehind) drawWings(c, X, Y, r, ang, pose.open, now, p.flying, air);
    if (work && !toolBehind) drawTool(c, work.kind, X, Y, r, ang, work.k, work.alpha);
    if (!seated || sitCamp) this.gear(p, X, Y, r, now, !!work);
    if (p.torchVisible && !work && now - p.swingAt > 260) {
      const side = Math.cos(ang + lowerFlank(ang, 1.1) * 1.1) < 0 ? -1 : 1;
      const handX = X + side * r * 0.79;
      const handY = Y + r * (0.25 + Math.sin(ang) * 0.1);
      const fx = handX + side * r * 0.24;
      const fy = handY - r * 1.19;
      const flicker = drawTorch(c, handX, handY, r, side, now + p.slot * 1529, this.quality.decorFps);
      const light = world.myZone >= 0 ? 0.29 : 0.09 + world.nightK * 0.33;
      this.lights.push(() => this.glow(fx, fy, r * 4.6, "255,162,65", light * flicker));
    }
    this.winter.over(world, p, X, Y, r);
    const stackTop = chestA ? Y : this.bag(A, p, X, Y, r, now);
    // имя
    const label = mine ? p.name : p.name;
    c.font = `700 ${Math.round(11 * z)}px system-ui, -apple-system, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const tw = c.measureText(label).width + 12 * z;
    // имя, сердечки и всё над ними поднимаются вместе со стопкой
    const ty = Math.min(Y - r - 12 * z, stackTop - 11 * z);
    c.fillStyle = mine ? "rgba(255,255,255,0.92)" : "rgba(255,236,179,0.92)";
    c.beginPath();
    c.roundRect(X - tw / 2, ty - 8 * z, tw, 16 * z, 8 * z);
    c.fill();
    c.fillStyle = "#2c3b2a";
    c.fillText(label, X, ty + 0.5);
    if (p.hp < MAX_HP) this.hearts(p.hp, X, ty - 17 * z, z);
    const em = world.emotes.get(p.slot);
    if (em && em.until > now) {
      const k = Math.min(1, (em.until - now) / 400, (now - (em.until - EMOTE.showMs)) / 150 + 0.2);
      drawEmote(c, em.id, X, ty - (p.hp < MAX_HP ? 54 : 36) * z, 36 * z * (0.8 + 0.2 * Math.min(1, k)), Math.max(0, Math.min(1, k)));
    }
    const bu = world.bubbles.get(p.slot);
    const tp = world.showTyping && p.online ? world.typing.get(p.slot) : undefined;
    if (tp && !(bu && bu.until > now) && tp.until > now) {
      // набор текста: плавное появление/исчезновение; обычный пузырь сообщения его заменяет
      const a = Math.max(0, Math.min(1, (now - tp.since) / 220, (tp.until - now) / 260));
      const by = ty - (p.hp < MAX_HP ? 30 : 14) * z - (em && em.until > now ? 38 * z : 0);
      if (tp.mode === 2 && tp.text.trim()) this.bubble(tp.text, X, by, z, a);
      else this.typingDots(X, by, z, a, now);
    }
    if (bu && bu.until > now) this.bubble(bu.text, X, ty - (p.hp < MAX_HP ? 30 : 14) * z - (em && em.until > now ? 38 * z : 0), z, Math.min(1, (bu.until - now) / 300));
  }

  /** Пузырь с тремя точками: мягкая бегущая пульсация. */
  private typingDots(X: number, Y: number, z: number, alpha: number, now: number) {
    const c = this.ctx;
    const bw = 40 * z;
    const bh = 22 * z;
    const x0 = X - bw / 2;
    const y0 = Y - bh - 6 * z;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = "rgba(255,255,255,0.94)";
    c.strokeStyle = "rgba(44,59,42,0.35)";
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(x0, y0, bw, bh, 9 * z);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(X - 5 * z, y0 + bh - 0.5);
    c.lineTo(X, y0 + bh + 6 * z);
    c.lineTo(X + 5 * z, y0 + bh - 0.5);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const k = 0.5 + 0.5 * Math.sin(now / 260 - i * 0.9);
      c.fillStyle = `rgba(44,59,42,${0.35 + 0.5 * k})`;
      c.beginPath();
      c.arc(X + (i - 1) * 9 * z, y0 + bh / 2 - k * 1.8 * z, (2.6 + 0.5 * k) * z, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** Пузырёк сообщения над овечкой: перенос по словам, до 4 строк. */
  private bubble(text: string, X: number, Y: number, z: number, alpha: number) {
    const c = this.ctx;
    const fs = Math.round(12 * z);
    c.font = `600 ${fs}px system-ui, -apple-system, sans-serif`;
    const maxW = 150 * z;
    const lines: string[] = [];
    let cur = "";
    for (const word of text.split(/\s+/)) {
      let w = word;
      while (c.measureText(w).width > maxW && w.length > 1) {
        let n = w.length - 1;
        while (n > 1 && c.measureText(w.slice(0, n)).width > maxW) n--;
        if (cur) lines.push(cur);
        cur = "";
        lines.push(w.slice(0, n));
        w = w.slice(n);
      }
      const test = cur ? `${cur} ${w}` : w;
      if (cur && c.measureText(test).width > maxW) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length > 4) {
      lines.length = 4;
      lines[3] = lines[3].replace(/.{0,1}$/, "…");
    }
    const lw = Math.max(...lines.map((l) => c.measureText(l).width));
    const pad = 7 * z;
    const lh = fs * 1.25;
    const bw = lw + pad * 2;
    const bh = lines.length * lh + pad * 1.4;
    const x0 = X - bw / 2;
    const y0 = Y - bh - 6 * z;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = "rgba(255,255,255,0.94)";
    c.strokeStyle = "rgba(44,59,42,0.35)";
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(x0, y0, bw, bh, 9 * z);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(X - 5 * z, y0 + bh - 0.5);
    c.lineTo(X, y0 + bh + 6 * z);
    c.lineTo(X + 5 * z, y0 + bh - 0.5);
    c.fill();
    c.fillStyle = "#2c3b2a";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const top = y0 + (bh - lines.length * lh) / 2;
    lines.forEach((l, i) => c.fillText(l, X, top + (i + 0.5) * lh));
    c.restore();
  }

  /** Маленькие сердечки над раненой овечкой: 5 штук, по половинкам. */
  private hearts(hp: number, X: number, Y: number, z: number) {
    const c = this.ctx;
    const s = 5.5 * z;
    const gap = 13 * z;
    const x0 = X - gap * 2;
    for (let i = 0; i < 5; i++) {
      const full = hp >= i * 2 + 2;
      const half = !full && hp === i * 2 + 1;
      const x = x0 + i * gap;
      this.heartPath(x, Y, s);
      c.fillStyle = "rgba(40,20,20,0.45)";
      c.fill();
      if (full || half) {
        c.save();
        if (half) {
          c.beginPath();
          c.rect(x - s * 1.2, Y - s * 1.2, s * 1.2, s * 2.6);
          c.clip();
        }
        this.heartPath(x, Y, s);
        c.fillStyle = "#e5384b";
        c.fill();
        c.restore();
      }
    }
  }

  private heartPath(x: number, y: number, s: number) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.9, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.9, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

  /** Ресурсы визуально лежат стопкой на спине: слои по 3 колоды/камня, чуть покачиваются при ходьбе. */
  /** Меч: в покое висит сбоку, при замахе рубит дугой по направлению удара. Клинок: дерево -> сталь (кузница) -> золото (кузница 3 ур.). */
  /** Стрелы в полёте: позиция по скорости от точки выстрела; после попадания - на месте попадания. */
  private arrowsPass(world: KingdomWorld, now: number) {
    if (world.arrows.size === 0) return;
    for (const a of world.arrows.values()) {
      let x = a.ex;
      let y = a.ey;
      if (!a.endAt) {
        const d = Math.min(BOW.range, (BOW.speed * (now - a.born)) / 1000);
        x = a.x + Math.cos(a.ang) * d;
        y = a.y + Math.sin(a.ang) * d;
      }
      const { X, Y } = this.scr(x, y);
      if (X < -40 || X > this.W + 40 || Y < -60 || Y > this.H + 40) continue;
      drawArrow(this.ctx, a, X, Y, this.screenAngle(a.ang), this.zoom, now);
    }
  }

  private birdsPass(world: KingdomWorld, now: number) {
    for (const f of world.feathers.values()) {
      const { X, Y } = this.scr(f.x, f.y);
      if (X < -40 || X > this.W + 40 || Y < -40 || Y > this.H + 60) continue;
      drawFeathers(this.ctx, f, X, Y, this.zoom, now);
    }
    for (const b of world.birds.values()) {
      const at = birdPos(b, now);
      const { X, Y } = this.scr(at.x, at.y);
      if (X < -60 || X > this.W + 60 || Y < -60 || Y > this.H + 90) continue;
      drawBird(this.ctx, b, X, Y, b.vx - b.vy >= 0 ? 1 : -1, this.zoom, now);
    }
    const e = world.eagle;
    if (!e) return;
    const at = eaglePos(e, now);
    const { X, Y } = this.scr(at.x, at.y);
    if (X > -90 && X < this.W + 90 && Y > -60 && Y < this.H + 130) drawEagle(this.ctx, e, X, Y, e.vx - e.vy >= 0 ? 1 : -1, this.zoom, now);
  }

  /** Снаряжение в руках: меч или лук (по выбору) и щит; щит поднят - перед овечкой (если взгляд «от камеры» - за ней). */
  private gear(p: PlayerView, X: number, Y: number, r: number, now: number, working = false) {
    const c = this.ctx;
    const a = this.screenAngle(p.ang);
    const block = Math.max(0, 1 - (now - p.blockAt) / 260);
    const shield = p.hasShield || p.guard;
    if (p.armed && !working) {
      if (p.weapon === 1 && p.hasBow) drawBow(c, X, Y, r, a, now - p.shotAt, now);
      else if (!p.guard) this.sword(p, X, Y, r, now, shield);
    }
    if (shield) drawShield(c, X, Y, r, a, p.guard, block, now);
  }

  /** layer: меч в покое, торчащий за спину вверх, рисуется ДО тела (тело его частично закрывает); остальные случаи - поверх. */
  private sword(p: PlayerView, X: number, Y: number, r: number, now: number, hasShield = false, layer: "behind" | "front" = "front") {
    if (!p.armed) return;
    const c = this.ctx;
    const f = this.cw?.sites[6];
    const tier = f?.built ? (f.level >= 3 ? 2 : 1) : 0;
    // награда секретной ветки: алмазный облик клинка (чисто декоративный, урон не меняется)
    const diamond = !!this.cw?.secretClaimed;
    const blade = diamond ? "#9fe3ff" : ["#d2ad74", "#e3eaf2", "#ffd75a"][tier];
    const edge = diamond ? "#2f78c4" : ["#8a6a3c", "#9aa6b4", "#d49a1c"][tier];
    const t = (now - p.swingAt) / 260;
    const swinging = t >= 0 && t < 1;
    const sa = this.screenAngle(swinging ? p.swingAng : p.ang);
    const e = swinging ? t * t * (3 - 2 * t) : 0;
    // в покое клинок висит на бедре сзади; убранный щит занимает нижний бок, поэтому меч уходит на противоположный
    const rest = swinging ? 0 : sa + (hasShield ? -1 : 1) * lowerFlank(sa, 2.35) * 2.35 + Math.sin(now / 420 + p.slot) * 0.05;
    if ((layer === "behind") !== (!swinging && Math.sin(rest) < -0.05)) return;
    const a = swinging ? sa - 1.15 + 2.3 * e : rest;
    const L = swinging ? r * 2.1 : r * 1.45;
    c.save();
    c.translate(X, Y - r * 0.15);
    c.scale(1, 0.86);
    if (swinging) {
      // след удара
      c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - t)})`;
      c.lineWidth = r * 0.75;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, 0, L * 0.85, sa - 1.15, a);
      c.stroke();
    }
    c.rotate(a);
    c.lineCap = "round";
    // рукоять и гарда
    c.strokeStyle = "#6b4526";
    c.lineWidth = r * 0.16;
    c.beginPath();
    c.moveTo(r * 0.25, 0);
    c.lineTo(r * 0.55, 0);
    c.stroke();
    c.strokeStyle = "#caa24a";
    c.lineWidth = r * 0.14;
    c.beginPath();
    c.moveTo(r * 0.58, -r * 0.28);
    c.lineTo(r * 0.58, r * 0.28);
    c.stroke();
    // клинок
    c.fillStyle = blade;
    c.strokeStyle = edge;
    c.lineWidth = Math.max(1, r * 0.05);
    c.beginPath();
    c.moveTo(r * 0.64, -r * 0.15);
    c.lineTo(r * 0.64 + L * 0.82, -r * 0.15);
    c.lineTo(r * 0.64 + L, 0);
    c.lineTo(r * 0.64 + L * 0.82, r * 0.15);
    c.lineTo(r * 0.64, r * 0.15);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath();
    c.moveTo(r * 0.7, -r * 0.03);
    c.lineTo(r * 0.64 + L * 0.8, -r * 0.03);
    c.stroke();
    if (diamond) {
      // грани и мерцание алмазного клинка
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = Math.max(1, r * 0.03);
      for (let i = 1; i < 4; i++) {
        const x = r * 0.64 + L * 0.2 * i;
        c.beginPath();
        c.moveTo(x, -r * 0.15);
        c.lineTo(x + L * 0.08, r * 0.15);
        c.stroke();
      }
      const gl = 0.5 + 0.5 * Math.sin(now / 260 + p.slot);
      c.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * gl})`;
      c.beginPath();
      c.arc(r * 0.64 + L * (0.3 + 0.5 * gl), 0, r * 0.05, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** Ноша на голове. Возвращает верх стопки (Y экрана): выше него ставится имя. */
  private bag(A: Assets, p: PlayerView, X: number, Y: number, r: number, now: number): number {
    const c = this.ctx;
    const z = this.zoom;
    const prev = this.stacks.get(p.slot);
    const st = stepStack(prev, p.carry, prev ? now - prev.at : 0);
    this.stacks.set(p.slot, { ...st, at: now });
    if (st.shown <= 0) return Y;
    const base = Y - r * 0.95;
    for (let i = 0; i < Math.ceil(st.shown); i++) {
      const layer = Math.floor(i / STACK_PER_LAYER);
      const col = (i % STACK_PER_LAYER) - 1;
      // верхние ряды качаются сильнее нижних; на месте стопка едва дышит
      const sway = Math.sin(now / (p.moving ? 140 : 420) + layer * 0.7) * (p.moving ? 1 : 0.25) * layer * z;
      const k = Math.min(1, st.shown - i);
      const ic = A.icons[st.items[i]] ?? A.icons.w;
      const w = 19 * z * (0.5 + 0.5 * k);
      const h = 15 * z * (0.5 + 0.5 * k);
      const x = X + col * 9 * z + sway - w / 2;
      const y = base - layer * STACK_LAYER_H * z - h / 2;
      c.globalAlpha = k;
      c.drawImage(ic.cv, x, y, w, h);
    }
    c.globalAlpha = 1;
    return base - stackHeight(st.shown) * z;
  }

  private wolf(world: KingdomWorld, w: WolfView, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    // короткая отдача от удара: толчок затухает за 220 мс (только картинка, позицию решает сервер)
    const kt = (now - w.kickAt) / 220;
    const kk = kt >= 0 && kt < 1 ? Math.sin(kt * Math.PI) : 0;
    const { X, Y } = this.scr(w.x + w.kx * kk, w.y + w.ky * kk);
    if (X < -120 || Y < -120 || X > this.W + 120 || Y > this.H + 120) return;
    const big = w.boss || w.kind === "alpha";
    const r = (w.boss ? WOLF_R * 1.9 : w.kind === "alpha" ? WOLF_R * 1.7 : w.kind === "armored" ? WOLF_R * 1.12 : WOLF_R) * z;
    this.shadowAt(X, Y, r);
    // аура вида: читается без текста
    const aura = KIND_COLOR[w.kind];
    if (aura) {
      c.save();
      c.translate(X, Y);
      c.scale(1, 0.55);
      const pulse = 0.55 + 0.25 * Math.sin(now / 260 + w.id);
      c.globalAlpha = pulse * (w.kind === "cursed" || w.kind === "alpha" ? 1 : 0.7);
      c.strokeStyle = aura;
      c.lineWidth = 3 * z;
      c.beginPath();
      c.arc(0, r * 0.25, r * 1.15, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.86);
    if (now < w.hurtUntil) c.globalAlpha = 0.55;
    drawCreatureCached(c, WOLF_SKIN, 0, 0, r, this.screenAngle(w.ang), now / (big ? 150 : w.kind === "fast" ? 80 : 110), 1, 1, this.dpr, now / 1000);
    c.restore();
    if (w.kind === "armored") {
      // стальной нагрудник
      c.fillStyle = "rgba(160,170,185,0.85)";
      c.strokeStyle = "#5c6675";
      c.lineWidth = Math.max(1, z);
      c.beginPath();
      c.ellipse(X, Y - r * 0.1, r * 0.62, r * 0.45, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (w.kind === "cursed") {
      c.fillStyle = "#c58bff";
      for (const dx of [-0.3, 0.3]) {
        c.beginPath();
        c.arc(X + dx * r, Y - r * 0.55, r * 0.11, 0, Math.PI * 2);
        c.fill();
      }
    } else if (w.kind === "alpha") {
      c.fillStyle = "#f2c84a";
      c.beginPath();
      const cy = Y - r * 1.1;
      c.moveTo(X - r * 0.5, cy);
      c.lineTo(X - r * 0.5, cy - r * 0.45);
      c.lineTo(X - r * 0.25, cy - r * 0.2);
      c.lineTo(X, cy - r * 0.55);
      c.lineTo(X + r * 0.25, cy - r * 0.2);
      c.lineTo(X + r * 0.5, cy - r * 0.45);
      c.lineTo(X + r * 0.5, cy);
      c.closePath();
      c.fill();
    } else if (w.kind === "shield") {
      // щит перед волком: куда смотрит щит - оттуда удары не проходят
      const sa = this.screenAngle(w.ang);
      const sx = X + Math.cos(sa) * r * 0.95;
      const sy = Y + Math.sin(sa) * r * 0.6 - r * 0.1;
      const blocked = (world.blocks.get(w.id) ?? 0) > now;
      c.save();
      c.translate(sx, sy);
      c.rotate(sa + Math.PI / 2);
      c.fillStyle = blocked ? "#fff2a8" : "#7fa6d8";
      c.strokeStyle = "#3b4f6e";
      c.lineWidth = Math.max(1.5, 2 * z);
      c.beginPath();
      c.ellipse(0, 0, r * 0.62, r * 0.9, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#e9eef6";
      c.beginPath();
      c.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    } else if (w.kind === "fast") {
      c.strokeStyle = "rgba(120,220,255,0.8)";
      c.lineWidth = 2 * z;
      const back = this.screenAngle(w.ang) + Math.PI;
      for (const o of [-6, 0, 6]) {
        c.beginPath();
        c.moveTo(X + Math.cos(back) * r * 0.9 + o * z * 0.4, Y + Math.sin(back) * r * 0.6 + o * z * 0.5);
        c.lineTo(X + Math.cos(back) * r * 1.8 + o * z * 0.4, Y + Math.sin(back) * r * 1.2 + o * z * 0.5);
        c.stroke();
      }
    }
    // унесённый житель сидит у волка на спине (тот же id по всему циклу)
    if (w.carry) this.villager(w.x + w.kx * kk, w.y + w.ky * kk - 14, w.ang, now, false, false, true);
    // полоска здоровья
    const bw = (w.boss ? 90 : big ? 70 : 34) * z;
    const by = Y - r - 8 * z;
    const max = w.boss ? BOSS.hp : Math.max(w.maxHp, w.hp, 1);
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.roundRect(X - bw / 2, by, bw, (big ? 8 : 5) * z, 3 * z);
    c.fill();
    c.fillStyle = aura ?? (w.boss ? "#c0392b" : "#e5534b");
    c.beginPath();
    c.roundRect(X - bw / 2, by, (bw * Math.max(0, Math.min(max, w.hp))) / max, (big ? 8 : 5) * z, 3 * z);
    c.fill();
  }

  private villager(x: number, y: number, a: number, now: number, kid = false, wounded = false, still = false, skin = 1, emo = -1, shorn = false, lift = 0) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y: ground } = this.scr(x, y);
    const Y = ground - lift * z;
    if (X < -80 || Y < -80 || X > this.W + 80 || Y > this.H + 80) return;
    const r = SHEEP_R * (kid ? 0.46 : 0.7) * z;
    if (!lift) this.shadowAt(X, Y, r);
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.86);
    if (wounded) c.globalAlpha = 0.6;
    drawCreatureCached(c, skin, 0, 0, r, this.screenAngle(a), still ? 0 : now / 220, 1, 1, this.dpr, now / 1000);
    if (shorn) {
      // стриженая: тело просвечивает розовым, шерсти меньше
      c.fillStyle = "rgba(255,196,186,0.6)";
      c.beginPath();
      c.ellipse(0, 0, r * 0.72, r * 0.6, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    if (wounded) this.redCross(X, Y - r * 1.35, 5 * z);
    if (emo >= 0) drawEmote(c, emo, X, Y - r * 1.6 - 14 * z, 28 * z, 0.95);
  }

  /** Остров лисиц и перевозка: нейтральные лисы (торговцы, жители), враги с сервера, пленницы, освобождённые, пассажиры лодки, возвращающиеся домой. */
  private isleFolk(world: KingdomWorld, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const pt = (x: number, y: number) => this.scrPt(x, y);
    if (world.territoryOpen(7)) {
      // нейтральные: торговцы за прилавками и жители около домов (только вид)
      FOX_TOWN.stalls.forEach(([x, y], i) => {
        const p = pt(x + 6, y + 14);
        if (p.X > -40 && p.X < this.W + 40 && p.Y > -40 && p.Y < this.H + 40) drawFox(c, p.X, p.Y, z, 1, i % 2 ? 0 : Math.PI, now);
      });
      FOX_TOWN.houses.forEach(([x, y], i) => {
        const k = now / 2600 + i * 1.7;
        const p = pt(x + Math.sin(k) * 44, y + 42 + Math.cos(k * 0.8) * 16);
        if (p.X > -40 && p.X < this.W + 40 && p.Y > -40 && p.Y < this.H + 40) drawFox(c, p.X, p.Y, z, 0, Math.cos(k) * 3, now);
      });
      for (const f of world.isleFoxes.values()) {
        const p = pt(f.x, f.y);
        if (p.X < -40 || p.X > this.W + 40 || p.Y < -40 || p.Y > this.H + 40) continue;
        // полоска здоровья: максимум - наибольшее значение, виденное у этой лисы (в одиночной игре здоровье у лис меньше)
        const prev = this.foxMax.get(f.id) ?? 0;
        const maxHp = Math.min(Math.max(prev, f.hp, 1), FOX_HP[f.kind] ?? 99);
        if (maxHp !== prev) this.foxMax.set(f.id, maxHp);
        let ang = f.ang;
        let act = now - f.hitAt < 300 ? (now - f.hitAt) / 300 : 0;
        if (f.kind >= 5) {
          const tp = f.target >= 0 ? world.players[f.target] : null;
          if (tp) ang = Math.atan2(tp.y - f.y, tp.x - f.x);
          if (f.kind >= 6) {
            // натяжение лука / рывок: по линиям предупреждения, начатым у самой лисы
            for (const d of world.dashes) {
              if (Math.abs(d.x - f.x) < 8 && Math.abs(d.y - f.y) < 8 && now < d.until + 80) act = Math.max(act, Math.max(0, Math.min(1, (now - d.from) / (d.until - d.from))));
            }
          }
        }
        drawFox(c, p.X, p.Y, z, f.kind, ang, now, act, now - f.hurtAt < 160 ? 1 : 0, f.hp / maxHp);
      }
      if (this.foxMax.size > 80) for (const id of [...this.foxMax.keys()]) if (!world.isleFoxes.has(id)) this.foxMax.delete(id);
    }
    const T = world.srvNow(now);
    for (const r of world.residents) {
      if (r.st < RES_FOX) continue;
      const wool = WOOL_SKINS[residentColor(r.id)];
      const glad = world.cheer.get(r.id);
      const emo = glad && glad > now ? [0, 8, 9][Math.floor(now / 1300 + r.id) % 3] : r.st === RES_FOX ? 3 : -1;
      if (r.st === RES_FOX) {
        if (r.cell <= 0) continue;
        const q = captivePos(r.id, r.cell, world.chapter);
        this.villager(q.x, q.y, Math.PI / 2, now, r.kid, false, true, wool, emo);
      } else if (r.st === RES_WAIT) {
        const q = waitPos(r.id);
        this.villager(q.x, q.y, Math.PI / 2, now, r.kid, false, false, wool, emo);
      } else if (r.st === RES_HOME) {
        const home = SITES[r.home];
        const k = Math.max(0, Math.min(1, 1 - (r.until - now) / FOX_ISLE.homeMs));
        const alongPier = Math.min(1, k * 4);
        const onLand = Math.max(0, (k - 0.25) / 0.75);
        const wx = PIER.x + (home.x - PIER.x) * onLand;
        const wy = 1684 + (PIER.y0 - 1684) * alongPier + (home.y - PIER.y0) * onLand;
        this.villager(wx, wy, alongPier < 1 ? -Math.PI / 2 : Math.atan2(home.y - PIER.y0, home.x - PIER.x), now, r.kid, false, false, wool, emo);
      }
    }
    void T;
    void c;
  }

  /** Предупреждение о рывке альфы: красная полоса вдоль будущего броска. */
  private dashLines(world: KingdomWorld, now: number) {
    const ds = world.dashes;
    if (ds.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    for (let i = ds.length - 1; i >= 0; i--) if (ds[i].until + 450 < now) ds.splice(i, 1);
    for (const d of ds) {
      const a = this.scr(d.x, d.y);
      const b = this.scr(d.tx, d.ty);
      const k = Math.max(0, Math.min(1, (now - d.from) / (d.until - d.from)));
      c.save();
      c.lineCap = "round";
      c.strokeStyle = `rgba(255,70,50,${0.25 + 0.35 * Math.abs(Math.sin(now / 90))})`;
      c.lineWidth = ALPHA_VIEW.dashWidth * 1.4 * z * ISO_Y * 2;
      c.beginPath();
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y);
      c.stroke();
      c.strokeStyle = "rgba(255,200,180,0.8)";
      c.lineWidth = 3 * z;
      c.beginPath();
      c.moveTo(a.X, a.Y);
      c.lineTo(a.X + (b.X - a.X) * k, a.Y + (b.Y - a.Y) * k);
      c.stroke();
      c.restore();
    }
  }

  /** Налёт лисиц: лисица бежит с берега к дому жителя, хватает овечку и уносит к берегу (только картинка; жителей забирает сервер). */
  private foxRaid(world: KingdomWorld, now: number) {
    const fs = world.foxes;
    if (fs.length === 0) return;
    for (let i = fs.length - 1; i >= 0; i--) if (now - fs[i].born > 3800) fs.splice(i, 1);
    const c = this.ctx;
    const z = this.zoom;
    for (const f of fs) {
      const t = now - f.born;
      const home = SITES[f.home] ?? SITES[0];
      let x: number;
      let y: number;
      let carry = false;
      if (t < 1500) {
        const k = t / 1500;
        x = FOX_DOCK.x + (home.x - FOX_DOCK.x) * k;
        y = FOX_DOCK.y + (home.y - FOX_DOCK.y) * k;
      } else if (t < 1900) {
        x = home.x;
        y = home.y;
        carry = true;
      } else {
        const k = (t - 1900) / 1900;
        x = home.x + (FOX_DOCK.x - home.x) * k;
        y = home.y + (FOX_DOCK.y - home.y) * k;
        carry = true;
      }
      const a = t < 1500 || t >= 1900 ? Math.atan2((t < 1500 ? home.y - FOX_DOCK.y : FOX_DOCK.y - home.y), t < 1500 ? home.x - FOX_DOCK.x : FOX_DOCK.x - home.x) : 0;
      const { X, Y } = this.scr(x, y);
      if (X < -80 || Y < -80 || X > this.W + 80 || Y > this.H + 80) continue;
      const r = SHEEP_R * 0.85 * z;
      this.shadowAt(X, Y, r);
      c.save();
      c.globalAlpha = t > 3300 ? Math.max(0, (3800 - t) / 500) : 1;
      c.translate(X, Y);
      c.scale(1, 0.86);
      drawCreatureCached(c, FOX_SKIN, 0, 0, r, this.screenAngle(a), now / 90, 1, 1, this.dpr, now / 1000);
      c.restore();
      if (carry) this.villager(x, y - 12, a, now, false, false, true);
    }
  }

  /** Красный круг на земле перед ударом босса по площади: мигает и «заполняется» к моменту удара. */
  private slamZones(world: KingdomWorld, now: number) {
    const zs = world.slams;
    if (zs.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    for (let i = zs.length - 1; i >= 0; i--) if (zs[i].until + 250 < now) zs.splice(i, 1);
    for (const s of zs) {
      const left = s.until - now;
      const { X, Y } = this.scr(s.x, s.y);
      const k = Math.SQRT2 * z;
      const rx = s.r * ISO_X * k;
      const ry = s.r * ISO_Y * k;
      const p = Math.max(0, Math.min(1, (now - s.from) / (s.until - s.from)));
      const pulse = 0.5 + 0.5 * Math.sin(now / (left > 400 ? 130 : 60));
      c.save();
      c.fillStyle = `rgba(229, 83, 75, ${0.12 + 0.12 * pulse})`;
      c.beginPath();
      c.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(229, 83, 75, ${0.2 + 0.2 * p})`;
      c.beginPath();
      c.ellipse(X, Y, rx * p, ry * p, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = left > 0 ? "rgba(255, 120, 100, 0.95)" : "rgba(255, 255, 255, 0.9)";
      c.lineWidth = 3 * z;
      c.setLineDash([10 * z, 7 * z]);
      c.beginPath();
      c.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  /** Предупреждающие сектора перед ударом лапой/клинком. */
  private coneZones(world: KingdomWorld, now: number) {
    const cs = world.cones;
    if (cs.length === 0) return;
    for (let i = cs.length - 1; i >= 0; i--) if (cs[i].until + 250 < now) cs.splice(i, 1);
    for (const cn of cs) drawCone(this.ctx, this.pointer, this.zoom, cn, now);
  }

  /** Клинки короля и стрелы лучников в полёте (поверх всего, чтобы читались). */
  private foeShotsPass(world: KingdomWorld, now: number) {
    if (world.foeShots.size === 0) return;
    for (const s of world.foeShots.values()) drawFoeShot(this.ctx, this.pointer, this.zoom, s, now);
  }

  private lights: (() => void)[] = [];

  /** Ночью в окне дома тёплый свет, а когда в доме спят - «z Z» над крышей. Рисуется после затемнения, поэтому светится. */
  /** Ночью оружейная светится: два фонаря на углах и окно, огонь чуть дрожит. */
  /**
   * Живые эффекты здания по точкам из реестра (kingdomBuildings): ночные окна и фонари, мерцание огня, лёгкий дым, флаги.
   * Только для видимых зданий, без таймеров: фаза считается от времени кадра. В экономных режимах анимации меньше или нет.
   */
  private buildingEffects(type: BuildingType, level: number, id: number, X: number, Y: number, pop: number, now: number, world: KingdomWorld, stock: number) {
    if (X < -140 || X > this.W + 140 || Y < -120 || Y > this.H + 280) return;
    const fx = buildingFx(type, level);
    if (!fx.windows && !fx.lamps && !fx.fire && !fx.smoke && !fx.flags) return;
    const c = this.ctx;
    const z = this.zoom * pop;
    const q = this.quality;
    const tier = q.decorFps >= 60 ? 2 : q.decorFps >= 30 ? 1 : 0;
    const dn = tier === 2 ? now : Math.floor((now * q.decorFps) / 1000) * (1000 / q.decorFps);
    const night = world.nightK;
    const k = night > 0.12 ? Math.min(1, (night - 0.12) / 0.5) : 0;
    // «работает»: у производственных зданий копится продукция, у плавильни идёт плавка
    const working = PRODUCERS.has(type) ? stock < STOCK_CAP : type === "smelter" ? world.smelting() : false;
    // у тех, у кого ночной свет рисуется отдельно (дом: окно 0 и сон; оружейная и пр.), не дублируем
    const ownNight = OWN_NIGHT.has(type);

    if (k > 0 && !ownNight && (fx.windows || fx.lamps)) {
      this.lights.push(() => {
        for (const w of fx.windows ?? []) {
          const wx = X + w.dx * z;
          const wy = Y + w.dy * z;
          this.glow(wx, wy, 40 * z, "255,214,120", 0.5 * k);
          this.windowGlass(wx, wy, (w.w ?? 11) / 2 * z, (w.h ?? 14) / 2 * z, w.face === "L" ? 1 : -1, `rgba(255,232,150,${0.95 * k})`);
        }
        for (const l of fx.lamps ?? []) this.lampGlow(X + l.dx * z, Y + l.dy * z, z, k, dn, id);
      });
    } else if (k > 0 && type === "house" && fx.windows && fx.windows.length > 1 || k > 0 && type === "house" && fx.lamps) {
      this.lights.push(() => {
        for (let i = 1; i < (fx.windows?.length ?? 0); i++) {
          const w = fx.windows![i];
          const wx = X + w.dx * z;
          const wy = Y + w.dy * z;
          this.glow(wx, wy, 30 * z, "255,214,120", 0.4 * k);
          this.windowGlass(wx, wy, (w.w ?? 11) / 2 * z, (w.h ?? 14) / 2 * z, w.face === "L" ? 1 : -1, `rgba(255,232,150,${0.9 * k})`);
        }
        for (const l of fx.lamps ?? []) this.lampGlow(X + l.dx * z, Y + l.dy * z, z, k, dn, id);
      });
    }
    if (fx.fire) {
      // горн/печь: днём слабое мерцание у работающего здания, ночью заметное свечение
      const base = (working ? 0.16 : 0.07) + 0.5 * k;
      this.lights.push(() => {
        for (const f of fx.fire!) {
          const fl = tier === 0 ? 1 : 0.9 + 0.1 * Math.sin(dn / 90 + id) * Math.sin(dn / 53 + id * 2);
          const fxp = X + f.dx * z;
          const fyp = Y + f.dy * z;
          const r = f.r * (1 + 0.8 * k) * z;
          this.glow(fxp, fyp, r, "255,140,50", base * fl);
        }
      });
    }
    if (fx.smoke && tier > 0) {
      const on = type === "house" || type === "apothecary" ? night > 0.1 || world.hour(now) < 9.5 : working;
      if (on) {
        const n = tier === 2 ? 3 : 2;
        for (const s of fx.smoke) {
          const sx = X + s.dx * z;
          const sy = Y + s.dy * z;
          for (let i = 0; i < n; i++) {
            const ph = (dn / 3200 + i / n + id * 0.37) % 1;
            const a = Math.min(1, ph * 6) * (1 - ph) * 0.55;
            c.fillStyle = `rgba(${night > 0.3 ? "200,205,220" : "238,238,238"},${a})`;
            c.beginPath();
            c.arc(sx + (ph * 12 + Math.sin(dn / 700 + i + id) * 2.5) * z, sy - ph * 38 * z, (2.6 + ph * 6.5) * z, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    }
    if (fx.flags) {
      for (const f of fx.flags) {
        const len = (f.len ?? 18) * z;
        const hgt = len * 0.5;
        const fxp = X + f.dx * z;
        const fyp = Y + f.dy * z;
        const t = tier === 0 ? 0 : dn / 260 + id;
        const seg = 4;
        c.beginPath();
        c.moveTo(fxp, fyp);
        for (let i = 1; i <= seg; i++) c.lineTo(fxp + (len * i) / seg, fyp + Math.sin(t + i * 0.95) * 0.1 * len * (i / seg) + (i / seg) * 0.06 * len);
        for (let i = seg; i >= 1; i--) c.lineTo(fxp + (len * i) / seg, fyp + hgt * (1 - 0.18 * (i / seg)) + Math.sin(t + i * 0.95) * 0.1 * len * (i / seg) + (i / seg) * 0.06 * len);
        c.lineTo(fxp, fyp + hgt);
        c.closePath();
        c.fillStyle = f.color;
        c.fill();
        c.strokeStyle = "rgba(0,0,0,0.28)";
        c.lineWidth = Math.max(1, 0.9 * z);
        c.stroke();
      }
    }
  }

  /** Мягкое пятно света: один раз нарисованная текстура на цвет, дальше drawImage (дешевле градиента в каждом кадре). */
  private glow(x: number, y: number, r: number, rgb: string, a: number) {
    let t = GLOW_TEX.get(rgb);
    if (!t) {
      t = document.createElement("canvas");
      t.width = t.height = 64;
      const g = t.getContext("2d")!;
      const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
      gr.addColorStop(0, `rgba(${rgb},1)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      GLOW_TEX.set(rgb, t);
    }
    const c = this.ctx;
    c.globalAlpha = a;
    c.drawImage(t, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  }

  /** Светящееся стекло окна: параллелограмм по наклону стены (dir 1 - левая, -1 - правая). */
  private windowGlass(x: number, y: number, hw: number, hh: number, dir: number, color: string) {
    const c = this.ctx;
    const sl = hw * 0.5 * dir;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - hw, y - hh - sl);
    c.lineTo(x + hw, y - hh + sl);
    c.lineTo(x + hw, y + hh + sl);
    c.lineTo(x - hw, y + hh - sl);
    c.closePath();
    c.fill();
  }

  /** Тёплое пятно фонаря у входа (лёгкое мерцание). */
  private lampGlow(x: number, y: number, z: number, k: number, dn: number, id: number) {
    const c = this.ctx;
    const fl = 0.92 + 0.08 * Math.sin(dn / 170 + id * 1.7);
    this.glow(x, y, 32 * z, "255,200,110", 0.6 * k * fl);
    c.fillStyle = `rgba(255,236,170,${0.9 * k})`;
    c.beginPath();
    c.arc(x, y, 2 * z, 0, Math.PI * 2);
    c.fill();
  }

  private armoryNight(world: KingdomWorld, X: number, Y: number, now: number) {
    const z = this.zoom;
    if (X < -140 || X > this.W + 140 || Y < -80 || Y > this.H + 260) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    this.lights.push(() => {
      const c = this.ctx;
      const flick = 0.92 + 0.08 * Math.sin(now / 130 + X);
      for (const [dx, dy, r, a] of [[-59.5, -45, 40, 0.5], [59.5, -45, 40, 0.5], [22, -23, 34, 0.55]] as const) {
        const wx = X + dx * z;
        const wy = Y + dy * z;
        const g = c.createRadialGradient(wx, wy, 1, wx, wy, r * z);
        g.addColorStop(0, `rgba(255,205,110,${a * k * flick})`);
        g.addColorStop(1, "rgba(255,205,110,0)");
        c.fillStyle = g;
        c.fillRect(wx - r * z, wy - r * z, r * 2 * z, r * 2 * z);
      }
    });
  }

  /** Ночью у ратуши тёплые окна, фонари у входа и подсвеченные часы. */
  /** Ночью топка и тигель плавильни дают тёплый свет (сильнее, пока идёт плавка). */
  private smelterNight(world: KingdomWorld, X: number, Y: number, now: number) {
    const z = this.zoom;
    if (X < -160 || X > this.W + 160 || Y < -100 || Y > this.H + 260) return;
    if (!world.smelting()) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    this.lights.push(() => {
      const c = this.ctx;
      const flick = 0.92 + 0.08 * Math.sin(now / 90 + X) + 0.04 * Math.sin(now / 47);
      for (const [dx, dy, r, a] of smelterLights()) {
        const wx = X + dx * z;
        const wy = Y + dy * z;
        const g = c.createRadialGradient(wx, wy, 1, wx, wy, r * z);
        g.addColorStop(0, `rgba(255,170,70,${a * k * flick})`);
        g.addColorStop(1, "rgba(255,150,50,0)");
        c.fillStyle = g;
        c.fillRect(wx - r * z, wy - r * z, r * 2 * z, r * 2 * z);
      }
    });
  }

  private shipP: ShipPlace | null = null;
  /** Кадр корабля: центр, курс и состояние оснастки на момент показа. */
  private shipF: ShipFrame = { cx: SHIP.berth.cx, cy: SHIP.berth.y0 + SHIP.len / 2, h: Math.PI / 2, docked: true, sK: 1, aK: 0, gK: 1, v: 0, w: 0, moored: true, ropeK: 1, ropeSlack: 0 };
  private shipCache = new Map<string, { s: ShipSprites; used: number }>();
  private shipShown = -1;
  private shipPrev = -1;
  private shipChangeAt = 0;
  /** Только для стенда: сколько персонажей поставить на палубу (проверка вместимости). */
  devDeckChars = 0;
  /** Якорь: цель (true - спущен). Подъём перед отплытием - плавный, по цепи (3.2 с). */
  shipAnchorDown = false;
  /** Только для стенда: зафиксировать положение якоря 0..1. */
  devAnchorK: number | null = null;
  private anchorK = 0;
  private anchorAt = 0;
  /** След за кормой: точки пути корабля (пена, усы, круги). */
  private wakePts: WakePt[] = [];
  /** Сколько раз пришлось строить спрайт поворота (диагностика). */
  shipBuilds = 0;
  shipBuildMs = 0;
  /** Диагностика: сборки в кадре (не из простоя) и повторные сборки уже вытесненных вариантов. */
  shipSyncBuilds = 0;
  shipRebuilds = 0;
  private shipBuiltKeys = new Set<string>();
  private inIdleBuild = false;
  private ropeK = 1;
  private ropeAt = 0;
  private idleBuild = 0;

  /** Время качки корабля, квантованное частотой декора. */
  private shipTime(now: number): number {
    return this.quality.decorFps >= 60 ? now : Math.floor((now * this.quality.decorFps) / 1000) * (1000 / this.quality.decorFps);
  }
  /** Вертикальное покачивание палубы (ед. спрайта); персонажи на палубе и трап двигаются вместе с ней. */
  private shipBob(now: number): number {
    const qn = this.shipTime(now);
    return Math.sin(qn / 880) * 1.5 + Math.sin(qn / 1430 + 1.3) * 0.8;
  }

  /** Сколько байт держат полотна спрайта. */
  private shipBytes(s: ShipSprites): number {
    const b = (x?: { cv: HTMLCanvasElement }) => (x ? x.cv.width * x.cv.height * 4 : 0);
    return b(s.base) + b(s.rig) + b(s.rail) + b(s.cab);
  }

  /** Бюджет памяти спрайтов поворота: на телефоне меньше. */
  private shipBudget(): number {
    return (this.quality.decorFps >= 60 ? 40 : 28) * 1024 * 1024;
  }

  private shipSprites(stage: number, floating: boolean, now: number, idx = 0, docked = true, part = 0): ShipSprites {
    // доля части - ступеньками по 1/24: спрайт пересобирается на каждую заметную порцию материалов, а не на каждый кадр
    const q = part > 0 ? Math.min(23, Math.max(1, Math.round(part * 24))) : 0;
    const key = `${stage}${floating ? "w" : "s"}${idx}${docked ? "d" : "r"}${q ? `+${q}` : ""}`;
    let e = this.shipCache.get(key);
    if (!e) {
      const t0 = performance.now();
      e = this.putShip(key, buildShipSprites(stage, floating, idx, docked, q / 24), now, performance.now() - t0);
    }
    e.used = now;
    return e.s;
  }

  private putShip(key: string, s: ShipSprites, now: number, ms: number) {
    const e = { s, used: now };
    this.shipBuilds++;
    this.shipBuildMs += ms;
    if (!this.inIdleBuild) this.shipSyncBuilds++;
    if (this.shipBuiltKeys.has(key)) this.shipRebuilds++;
    else this.shipBuiltKeys.add(key);
    this.shipCache.set(key, e);
    this.trimShipCache(key);
    return e;
  }

  /** Диагностика: сколько вариантов корабля в кэше и сколько они занимают. */
  shipCacheInfo(): { n: number; mib: number; budgetMiB: number } {
    let b = 0;
    for (const v of this.shipCache.values()) b += this.shipBytes(v.s);
    return { n: this.shipCache.size, mib: b / 1048576, budgetMiB: this.shipBudget() / 1048576 };
  }

  /** Кэш держит нужное: самые давние неиспользуемые варианты освобождаются, пока не уложимся в бюджет и число. */
  private trimShipCache(keep: string) {
    let total = 0;
    for (const v of this.shipCache.values()) total += this.shipBytes(v.s);
    const budget = this.shipBudget();
    while (this.shipCache.size > 3 && (total > budget || this.shipCache.size > 24)) {
      let oldest = "";
      for (const [k, v] of this.shipCache) if (k !== keep && (oldest === "" || v.used < this.shipCache.get(oldest)!.used)) oldest = k;
      if (!oldest) break;
      const v = this.shipCache.get(oldest)!;
      total -= this.shipBytes(v.s);
      freeShipSprites(v.s);
      this.shipCache.delete(oldest);
    }
  }

  /** Заранее строит соседний поворот в простое браузера двумя приёмами (геометрия, затем рисование): ни один кадр не ждёт всю сборку, при повороте вариант уже готов. Без своего цикла анимации. */
  private prebuildShip(idx: number, now: number) {
    const key = `9w${idx}r`;
    if (this.shipCache.has(key) || this.idleBuild) return;
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const later = (cb: () => void, ms: number) => (ric ? ric(cb, { timeout: 400 }) : (setTimeout(cb, ms) as unknown as number));
    this.idleBuild = later(() => {
      if (this.shipCache.has(key)) {
        this.idleBuild = 0;
        return;
      }
      const t0 = performance.now();
      const fin = beginShipBuild(9, true, idx, false);
      const ms1 = performance.now() - t0;
      this.idleBuild = later(() => {
        this.idleBuild = 0;
        if (this.shipCache.has(key)) return;
        const t1 = performance.now();
        const s = fin();
        this.inIdleBuild = true;
        this.putShip(key, s, now, ms1 + performance.now() - t1);
        this.inIdleBuild = false;
      }, 16);
    }, 30);
  }

  /** Кадр корабля: поза из хода (на воде) или стапель/спуск; точки следа; освобождение при смене вида. */
  private prepShip(world: KingdomWorld, now: number): void {
    // разбитый корабль не «вернулся домой»: пока идут главы острова, его нигде нет
    let P = world.shipLost ? null : shipPlace(world.ship, now);
    const F = this.shipF;
    const nav = world.ship.nav;
    if (P && world.ship.launch === 2) {
      const nv = world.navNow;
      F.cx = nv.x;
      F.cy = nv.y;
      F.h = nv.h;
      F.v = nv.v;
      F.w = nv.w;
      F.sK = nv.sK;
      F.aK = nv.aK;
      F.gK = nv.gK;
      F.moored = nav.moored;
      F.docked = nav.moored && !nav.docking;
      P = { ...P, x: nv.x, y: nv.y - SHIP.len / 2, speed: Math.min(1, Math.abs(nv.v) / SHIP.nav.vMax) };
    } else if (P) {
      F.cx = P.x;
      F.cy = P.y + SHIP.len / 2;
      F.h = Math.PI / 2;
      F.docked = true;
      F.sK = 1;
      F.aK = 0;
      F.gK = 1;
      F.v = 0;
      F.w = 0;
      F.moored = true;
    }
    this.shipP = P;
    if (P && P.speed > 0.04 && P.afloat) {
      const L = this.wakePts;
      if (!L.length || now - L[L.length - 1].t >= WAKE_STEP) L.push({ x: F.cx, y: F.cy, h: F.h, t: now, sp: P.speed });
    }
    while (this.wakePts.length && now - this.wakePts[0].t > WAKE_LIFE) this.wakePts.shift();
    // швартовы: выбираются у причала, отдаются при отходе (плавно, по времени кадров)
    const dt = Math.min(100, Math.max(0, now - this.ropeAt));
    this.ropeAt = now;
    // концы заброшены, когда швартовы уже тянут корабль к причалу (этап 2) и пока он стоит; при отходе (этап 3) их отдают
    const lines = world.ship.launch === 2 && world.ship.nav.docking && world.ship.nav.phase === 2;
    const want = (F.docked && F.moored) || lines ? 1 : 0;
    this.ropeK += Math.sign(want - this.ropeK) * Math.min(Math.abs(want - this.ropeK), dt / 1400);
    F.ropeK = this.ropeK;
    F.ropeSlack = F.docked ? 0 : lines ? 0.35 : 1;
  }

  private shipSnap = -1;
  /**
   * Ближайший готовый поворот корпуса без перекрёстного растворения: два непрозрачных спрайта с разным курсом при смешивании дают двоение,
   * поэтому курс переключается рывком на ближайший из 32, а гистерезис не даёт кадрам дрожать на границе.
   */
  private shipVariants(): { i0: number; i1: number; f: number } {
    const pos = headPos(this.shipF.h);
    const n = HEADINGS;
    const near = ((Math.round(pos) % n) + n) % n;
    if (this.shipSnap < 0) this.shipSnap = near;
    let d = pos - this.shipSnap;
    d -= Math.round(d / n) * n;
    if (Math.abs(d) > 0.65) this.shipSnap = near;
    return { i0: this.shipSnap, i1: this.shipSnap, f: 0 };
  }

  /** Корабль: `rig` - мачты, паруса, такелаж и ближний борт (над персонажами палубы), иначе корпус, палуба и каюта (под ними). Качка - смещение и крен целого спрайта. */
  /** Пиратский (и трофейный) корабли и еноты на палубах - в общем списке по глубине. */
  private addRaiders(world: KingdomWorld) {
    const clock = performance.now();
    world.pirates.step(clock);
    const r = world.pirates.live(clock);
    const t = world.trophy;
    if (t) {
      const p = world.trophyPos;
      p.x += (t.x - p.x) * 0.18;
      p.y += (t.y - p.y) * 0.18;
      p.h += Math.atan2(Math.sin(t.h - p.h), Math.cos(t.h - p.h)) * 0.18;
    }
    const ships = [r ? world.pirates.pos : null, t ? world.trophyPos : null];
    ships.forEach((s, i) => {
      if (!s) return;
      const o = this.scr(s.x, s.y);
      if (o.X < -620 * this.zoom || o.X > this.W + 620 * this.zoom || o.Y < -240 * this.zoom || o.Y > this.H + 520 * this.zoom) return;
      this.add(s.x + s.y - 250, 53, i, null);
      this.add(s.x + s.y + 330, 54, i, null);
    });
    if (!r) return;
    const deck = r.mode === 1 ? world.pirates.pos : world.navNow;
    for (const f of r.foes) {
      const [x, y] = deckToWorld(deck.x, deck.y, deck.h, f.v, f.u);
      this.add(x + y + 2, 55, f.id, null);
    }
  }

  /** Тёмные копии спрайтов корабля по курсу: строятся один раз на курс. */
  private raiderArt = new Map<number, { base: Sprite; rig: Sprite; cab?: Sprite }>();

  private raiderSprites(idx: number) {
    let e = this.raiderArt.get(idx);
    if (e) return e;
    const s = buildShipSprites(SHIP_STAGES.length, true, idx, false);
    const dark = (sp: Sprite): Sprite => {
      const cv = document.createElement("canvas");
      cv.width = sp.cv.width;
      cv.height = sp.cv.height;
      const g = cv.getContext("2d")!;
      g.drawImage(sp.cv, 0, 0);
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = "rgba(34,12,20,0.62)";
      g.fillRect(0, 0, cv.width, cv.height);
      return { ...sp, cv };
    };
    e = { base: dark(s.base), rig: dark(s.rig), cab: s.cab && dark(s.cab) };
    freeShipSprites(s);
    this.raiderArt.set(idx, e);
    // курсы соседние: держим только несколько последних
    if (this.raiderArt.size > 6) {
      const [old, spr] = this.raiderArt.entries().next().value!;
      for (const sp of [spr.base, spr.rig, spr.cab]) if (sp) sp.cv.width = sp.cv.height = 0;
      this.raiderArt.delete(old);
    }
    return e;
  }

  private raider(world: KingdomWorld, now: number, which: number, rig: boolean) {
    const s = which === 0 ? world.pirates.pos : world.trophy ? world.trophyPos : null;
    if (!s) return;
    const c = this.ctx;
    const z = this.zoom;
    const art = this.raiderSprites(headIndex(s.h));
    const o = this.scr(s.x, s.y - SHIP.len / 2);
    const lift = Math.sin(now / 700 + which * 2) * 2.5 * z;
    for (const sp of rig ? [art.rig] : [art.base, art.cab]) {
      if (sp) c.drawImage(sp.cv, o.X - sp.ax * sp.k * z, o.Y + lift - sp.ay * sp.k * z, sp.cv.width * sp.k * z, sp.cv.height * sp.k * z);
    }
    if (rig) {
      const [fx, fy] = shipScreenOffset(MAST_TOP.v, MAST_TOP.u, MAST_TOP.z, true, s.h - Math.PI / 2);
      // захваченный корабль - уже наш: вместо морды енота белый вымпел
      if (which === 0) PirateScene.flag(c, o.X + fx * z, o.Y + lift + fy * z, z, now);
      else {
        c.fillStyle = "#f4ead2";
        c.beginPath();
        c.moveTo(o.X + fx * z, o.Y + lift + fy * z);
        c.lineTo(o.X + (fx + 40) * z, o.Y + lift + (fy + 8 + Math.sin(now / 180) * 3) * z);
        c.lineTo(o.X + fx * z, o.Y + lift + (fy + 18) * z);
        c.fill();
      }
    }
  }

  /** Пробоины на нашей палубе, огонь и стрелы у пиратов, шкала боя. */
  private piratePass(world: KingdomWorld) {
    const clock = performance.now();
    if (world.trophy?.towed) {
      const nv = world.navNow;
      const p = world.trophyPos;
      const high = DINGHY_HIGH * this.zoom;
      const a = this.scr(...deckToWorld(nv.x, nv.y, nv.h, 0, 10));
      const b = this.scr(...deckToWorld(p.x, p.y, p.h, 0, SHIP.len - 10));
      drawTowRope(this.ctx, { X: a.X, Y: a.Y - high }, { X: b.X, Y: b.Y - high }, this.zoom);
    }
    const r = world.pirates.live(clock);
    if (!r) return;
    const z = this.zoom;
    const scr = (x: number, y: number) => this.scr(x, y);
    const leaks = { tasks: r.leaks.map((l) => ({ id: l.spot, spot: l.spot, kind: 0, pct: l.pct })) };
    drawStormMarks(this.ctx, scr, z, leaks as unknown as NonNullable<KingdomWorld["storm"]>, world.navNow, clock);
    world.pirates.drawOver(this.ctx, scr, z, clock, world.pirates.pos, r.fire, DINGHY_HIGH);
    PirateScene.status(this.ctx, this.W, r.fire, r.leaks.length);
  }

  /** Борт (+1/-1), обращённый к зрителю: шлюпка на балках и спуск хорошо видны. */
  private nearSide(world: KingdomWorld): number {
    const a = this.dinghySpot(world, 1);
    const b = this.dinghySpot(world, -1);
    return a[0] + a[1] >= b[0] + b[1] ? 1 : -1;
  }

  /** Точка воды у трапа с выбранного борта. */
  private dinghySpot(world: KingdomWorld, side: number): [number, number] {
    const nv = world.navNow;
    return deckToWorld(nv.x, nv.y, nv.h, (SHIP.beam / 2 + DINGHY.ladder.off) * side, DINGHY.ladder.u);
  }

  /** Шлюпка на канатах: на балках (`up` = 1) или по пути наверх после подъёма. */
  private hungDinghy(world: KingdomWorld, now: number, side: number, up: number) {
    const z = this.zoom;
    const [x, y] = this.dinghySpot(world, side);
    const u = world.dinghyUp;
    const k = u ? Math.min(1, (performance.now() - u.at) / 1500) : up;
    const hang = DINGHY_HIGH * k * k * (3 - 2 * k);
    const boat = world.ghostBoat(x, y, world.navNow.h);
    const project = (px: number, py: number) => {
      const q = this.scrPt(px, py);
      return { X: q.X, Y: q.Y - hang * z };
    };
    this.dinghyRopes(world, x, y, boat.sang, hang);
    drawBoatBack(this.ctx, project, z, boat, now, world.hour(now), 1);
    drawBoatFront(this.ctx, project, z, boat, now, world.hour(now), 1);
  }

  private dinghyRopes(world: KingdomWorld, x: number, y: number, ang: number, hang: number) {
    const z = this.zoom;
    const nv = world.navNow;
    const side = worldToDeck(nv.x, nv.y, nv.h, x, y)[0] < 0 ? -1 : 1;
    const ends = [-34, 34];
    const deck = ends.map((d) => {
      const [wx, wy] = deckToWorld(nv.x, nv.y, nv.h, (SHIP.beam / 2 - 6) * side, DINGHY.ladder.u + d);
      const q = this.scrPt(wx, wy);
      return [q.X, q.Y - DINGHY_HIGH * z] as [number, number];
    });
    const boat = ends.map((d) => {
      const q = this.scrPt(x + Math.cos(ang) * d, y + Math.sin(ang) * d);
      return [q.X, q.Y - (hang + 8) * z] as [number, number];
    });
    drawDavits(this.ctx, z, deck, boat);
  }

  /** Верёвочный трап: виден, когда шлюпка стоит у борта под ним. */
  private dinghyLadder(world: KingdomWorld, x: number, y: number, now: number) {
    const nv = world.navNow;
    const side = worldToDeck(nv.x, nv.y, nv.h, x, y)[0] < 0 ? -1 : 1;
    const [lx, ly] = this.dinghySpot(world, side);
    if (Math.hypot(x - lx, y - ly) > DINGHY.ladder.reach) return;
    const [wx, wy] = deckToWorld(nv.x, nv.y, nv.h, (SHIP.beam / 2 - 4) * side, DINGHY.ladder.u);
    const top = this.scrPt(wx, wy);
    const bottom = this.scrPt(lx, ly);
    drawRopeLadder(this.ctx, this.zoom, [top.X, top.Y - DINGHY_HIGH * this.zoom], [bottom.X, bottom.Y - 6 * this.zoom], now);
  }

  private drawShip(rig: boolean, world: KingdomWorld, now: number, railIdx = 0, cab = false) {
    const P = this.shipP;
    if (!P) return;
    const c = this.ctx;
    const z = this.zoom;
    const F = this.shipF;
    const { X, Y } = this.scr(P.x, P.y);
    // смена этапа: предыдущий остаётся под новым, новый проявляется
    const built = P.stage + Math.round(P.part * 24) / 24;
    if (built !== this.shipShown) {
      this.shipPrev = this.shipShown >= 0 && built > this.shipShown && P.water === 0 ? this.shipShown : -1;
      this.shipShown = built;
      this.shipChangeAt = now;
    }
    const fadeK = this.shipPrev >= 0 ? Math.min(1, (now - this.shipChangeAt) / 900) : 1;
    const qn = this.shipTime(now);
    const rock = P.afloat ? 1 : 0;
    const bob = this.shipBob(now) * rock;
    const roll = rock * Math.sin(qn / 1150) * 0.006;
    const floating = P.water >= 0.5;
    const [pvx, pvy] = shipScreenOffset(0, SHIP.len / 2, 0, floating);
    const lift = bob * z;
    const underway = P.afloat && world.ship.launch === 2 && P.water >= 1 && !F.docked;
    const a = F.h - Math.PI / 2;
    if (!rig && !cab && !railIdx && P.afloat) {
      const lod = this.quality.decorFps >= 60 ? 2 : this.quality.decorFps >= 30 ? 1 : 0;
      if (P.speed > 0.03 || this.wakePts.length) drawShipWake(c, (x, y) => this.scr(x, y), z, now, F.cx, F.cy, F.h, P.speed, this.wakePts, lod);
      else if (world.ship.launch === 2) drawShipIdleWater(c, (x, y) => this.scr(x, y), z, now, F.cx, F.cy, F.h, 1);
    }
    // якорь на дальнем борту рисуется под корпусом
    const eastNear = Math.cos(a) + Math.sin(a) > 0;
    const anchorK = this.devAnchorK ?? (world.ship.launch === 2 ? F.aK : this.shipAnchorDown ? 1 : 0);
    if (!rig && !cab && !railIdx && P.stage >= 8 && !eastNear && P.afloat) this.drawAnchor(X, Y, bob, anchorK, qn, P.water > 0.5, a, now);
    c.save();
    c.translate(X, Y + lift);
    if (roll) {
      c.translate(pvx * z, pvy * z);
      c.rotate(roll);
      c.translate(-pvx * z, -pvy * z);
    }
    // паруса и такелаж слегка колышутся: оснастка рисуется горизонтальными полосами со своим смещением (без отдельных циклов анимации); сильнее на ходу
    const flutter = rig && P.afloat && P.stage >= 7 && this.quality.decorFps >= 24;
    const windK = 0.55 + 0.45 * Math.min(1, F.v / SHIP.nav.vMax);
    const blit = (spr: Sprite, alpha: number, wave: boolean) => {
      if (alpha <= 0.01) return;
      if (alpha < 1) c.globalAlpha = alpha;
      const w = spr.cv.width * spr.k * z;
      const h = spr.cv.height * spr.k * z;
      if (wave && flutter) {
        const N = 10;
        const H = spr.cv.height;
        for (let i = 0; i < N; i++) {
          const sy = Math.floor((i * H) / N);
          const sh = Math.floor(((i + 1) * H) / N) - sy;
          const amp = (0.35 + 1.15 * (1 - i / N)) * z * (0.8 + 0.2 * Math.sin(qn / 2300)) * windK;
          const dx = Math.sin(qn / 640 + i * 0.75) * amp;
          c.drawImage(spr.cv, 0, sy, spr.cv.width, sh, -spr.ax * spr.k * z + dx, -spr.ay * spr.k * z + (sy / H) * h, w, (sh / H) * h + 0.6);
        }
      } else c.drawImage(spr.cv, -spr.ax * spr.k * z, -spr.ay * spr.k * z, w, h);
      if (alpha < 1) c.globalAlpha = 1;
    };
    const putRail = (s: ShipSprites, alpha: number) => {
      const spr = s.rail;
      if (!spr || alpha <= 0.01) return;
      const sl = railSlice(railIdx - 1);
      const sx = Math.max(0, Math.floor(spr.ax + sl.x0 / spr.k));
      const ex = Math.min(spr.cv.width, Math.ceil(spr.ax + sl.x1 / spr.k));
      if (ex <= sx) return;
      if (alpha < 1) c.globalAlpha = alpha;
      c.drawImage(spr.cv, sx, 0, ex - sx, spr.cv.height, (sx - spr.ax) * spr.k * z, -spr.ay * spr.k * z, (ex - sx) * spr.k * z + 0.6, spr.cv.height * spr.k * z);
      if (alpha < 1) c.globalAlpha = 1;
    };
    const put = (s: ShipSprites, alpha: number) => {
      if (railIdx) return putRail(s, alpha);
      if (cab) return s.cab ? blit(s.cab, alpha, false) : undefined;
      if (!rig) return blit(s.base, alpha, false);
      // оснастка: полностью поставленные паруса - готовый спрайт, иначе оснастка без парусов и живые паруса (или сложенные валики)
      const k = s.stage >= 7 ? F.sK : 1;
      if (k >= 0.995) return blit(s.rig, alpha, true);
      blit(s.rigBare(), alpha, true);
      if (alpha < 1) c.globalAlpha = alpha;
      c.save();
      c.scale(z, z);
      if (k > 0.02) drawSailsLive(c, s.groups, k, z);
      drawSailBundles(c, s.groups, 1 - smoothstep(0.06, 0.4, k));
      c.restore();
      if (alpha < 1) c.globalAlpha = 1;
    };
    if (underway) {
      const v = this.shipVariants();
      put(this.shipSprites(9, true, now, v.i0, false), v.f > 0 ? 1 : 1);
      if (v.f > 0) put(this.shipSprites(9, true, now, v.i1, false), v.f);
      if (rig && Math.abs(F.w) > 0.01 && !this.idleBuild) this.prebuildShip((v.i0 + (F.w > 0 ? 2 : -1) + HEADINGS) % HEADINGS, now);
      else if (rig && F.v > 1 && !this.idleBuild) this.prebuildShip((v.i0 + 1) % HEADINGS, now);
    } else {
      if (this.shipPrev >= 0 && fadeK < 1) put(this.shipSprites(Math.floor(this.shipPrev), false, now, 0, true, this.shipPrev % 1), 1);
      if (P.water < 1) put(this.shipSprites(P.stage, false, now, 0, true, P.part), this.shipPrev >= 0 ? fadeK : 1 - P.water);
      if (P.water > 0) put(this.shipSprites(P.stage, true, now), P.water);
    }
    c.restore();
    if (railIdx || cab) return;
    if (!rig) {
      // персонажи на палубе (стенд): в порядке глубины, поднятые на высоту палубы
      if (this.devDeckChars > 0 && P.afloat) {
        const spots = DECK_SPOTS.slice(0, this.devDeckChars).map(([v, u], i) => ({ v, u, i, d: deckToWorld(F.cx, F.cy, F.h, v, u) })).sort((p, q) => p.d[0] + p.d[1] - (q.d[0] + q.d[1]));
        for (const sp of spots) this.villager(sp.d[0], sp.d[1], sp.i % 2 ? 2.2 : 0.9, now, false, false, true, WOOL_SKINS[residentColor(sp.i * 5 + 3)], -1, false, deckU(sp.u) - WL + bob);
      }
      return;
    }
    // живые части: якорь, швартовы, флаг королевства и ночные огни
    if (P.stage >= 8) {
      if (eastNear || !P.afloat) this.drawAnchor(X, Y, bob, anchorK, qn, P.water > 0.5, a, now);
    }
    if (P.afloat && world.ship.launch === 2 && F.ropeK > 0.03) drawMoorLines(c, (x, y) => this.scr(x, y), z, now, F.cx, F.cy, F.h, bob, F.ropeK, F.ropeSlack);
    if (P.stage >= 9 && P.water > 0.5) {
      const [fx, fy] = shipScreenOffset(MAST_TOP.v, MAST_TOP.u, MAST_TOP.z, true, a);
      // ветер дует к северу-востоку экрана; на ходу флаг уносит к корме (вектор ветра минус ход корабля)
      const wa = -Math.PI / 2 + 0.3 * Math.sin(now / 17000);
      const wx = Math.cos(wa) * 0.5 - Math.cos(F.h) * (F.v / SHIP.nav.vMax) * 1.1;
      const wy = Math.sin(wa) * 0.5 - Math.sin(F.h) * (F.v / SHIP.nav.vMax) * 1.1;
      const wl = Math.hypot(wx, wy) || 1;
      const sx = ((wx - wy) * ISO_X) / wl;
      const sy = ((wx + wy) * ISO_Y) / wl;
      const sl = Math.hypot(sx, sy) || 1;
      // полотнище почти горизонтально: вертикальную составляющую держим небольшой (иначе флаг «торчит» вверх)
      const fdx = sx / sl;
      const fdy = (sy / sl) * 0.4;
      const fl2 = Math.hypot(fdx, fdy) || 1;
      drawShipFlag(c, X + fx * z, Y + (fy + bob) * z, z, now, fdx / fl2, fdy / fl2, Math.min(1, wl * 0.9));
    }
    if (P.stage >= 5 && world.nightK > 0.12) {
      const k = Math.min(1, (world.nightK - 0.12) / 0.5);
      const fl = P.water > 0.5;
      const spots: [number, number, number, number][] = [];
      for (const L of LANTERNS) if (P.stage >= 9) spots.push([L[0], L[1], L[2], 1]);
      // окна каюты: тёплое пятно
      for (const u of [36, 64, 92]) spots.push([44, u, deckU(u) + 28, 0.55]);
      const flick = 0.96 + 0.04 * Math.sin(now / 170 + 1.3) * Math.sin(now / 410);
      for (const [v, u, zz, al] of spots) {
        const [ox, oy] = shipScreenOffset(v, u, zz, fl, a);
        const lx = X + ox * z;
        const ly = Y + (oy + bob) * z;
        this.lights.push(() => this.glow(lx, ly, (al === 1 ? 34 : 24) * z, "255,190,95", 0.36 * k * al * (al === 1 ? flick : 1)));
      }
      // тёплый отсвет фонарей на воде вокруг корпуса
      if (P.afloat && P.stage >= 9) {
        const [wx0, wy0] = deckToWorld(F.cx, F.cy, F.h, 0, SHIP.len / 2);
        const q = this.scr(wx0, wy0);
        this.lights.push(() => this.waterGlow(q.X, q.Y, 170 * z, 66 * z, 0.14 * k * flick, a));
      }
    }
    // всплеск при спуске: неправильные круги и пена у носа
    if (P.splash > 0) {
      const [bx, by] = shipScreenOffset(0, SHIP.len - 10, 0, true);
      const kk = 1 - P.splash;
      const [wx, wy] = [P.x + (bx / ISO_X + by / ISO_Y) / 2, P.y + (by / ISO_Y - bx / ISO_X) / 2];
      c.save();
      c.lineCap = "round";
      for (let r = 0; r < 3; r++) {
        const rr = (kk * 0.8 + r * 0.22) % 1;
        drawRipple(c, (x, y) => this.scr(x, y), wx, wy + 8, 20 + rr * 80, 0.8 * (1 - rr) * P.splash, r * 1.9 + 0.3, z, 20);
      }
      c.restore();
    }
  }

  private drawAnchor(X: number, Y: number, bob: number, aK: number, qn: number, floating: boolean, a: number, now: number) {
    const dt = Math.min(100, Math.max(0, now - this.anchorAt));
    this.anchorAt = now;
    // серверное значение уже плавное; своё сглаживание нужно только стенду и спуску
    this.anchorK = this.devAnchorK !== null || this.shipP?.water !== 1 ? anchorStep(this.anchorK, aK, dt) : aK;
    drawShipAnchor(this.ctx, X, Y + bob * this.zoom, this.zoom, this.anchorK, qn, floating, a);
  }

  /** Буй испытания: поплавок на воде; пройденные тусклые, ближайший непройденный с пульсирующим кольцом. */
  private drawBuoy(world: KingdomWorld, i: number, now: number) {
    const b = TRIAL.buoys[i];
    const { X, Y } = this.scr(b.x, b.y);
    const x = X;
    const y = Y;
    const z = this.zoom;
    const done = world.buoyDone(i);
    let next = -1;
    for (let j = 0; j < TRIAL.buoys.length; j++) if (!world.buoyDone(j)) { next = j; break; }
    const c = this.ctx;
    const bob = Math.sin(now / 520 + i * 1.7) * 1.6 * z;
    c.save();
    c.translate(x, y);
    // кольцо на воде
    c.strokeStyle = done ? "rgba(150,230,170,0.35)" : i === next ? `rgba(255,214,120,${0.55 + 0.25 * Math.sin(now / 340)})` : "rgba(230,240,255,0.3)";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.ellipse(0, 4 * z, TRIAL.r * 1.41 * ISO_X * z, TRIAL.r * 1.41 * ISO_Y * z, 0, 0, Math.PI * 2);
    c.stroke();
    // поплавок
    c.translate(0, bob);
    c.fillStyle = done ? "#5d9b6c" : i === next ? "#e8582e" : "#c9d3dc";
    c.beginPath();
    c.ellipse(0, 0, 9 * z, 5 * z, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f4efe4";
    c.fillRect(-6 * z, -9 * z, 12 * z, 5 * z);
    c.fillStyle = done ? "#5d9b6c" : "#e8582e";
    c.fillRect(-6 * z, -14 * z, 12 * z, 5 * z);
    c.strokeStyle = "#4a3b2c";
    c.lineWidth = 1.4 * z;
    c.beginPath();
    c.moveTo(0, -14 * z);
    c.lineTo(0, -26 * z);
    c.stroke();
    c.fillStyle = done ? "#9be3ae" : "#ffd36a";
    c.beginPath();
    c.arc(0, -27 * z, 2.4 * z, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  /** Ворота горизонта: два столба с фонарями и светящаяся полоса между ними поперёк курса (с запада на восток). */
  private drawHorizonGate(now: number) {
    const g = TRIAL.gate;
    const a = this.scr(g.x, g.y - g.r);
    const ax = a.X;
    const ay = a.Y;
    const b = this.scr(g.x, g.y + g.r);
    const bx = b.X;
    const by = b.Y;
    const z = this.zoom;
    const c = this.ctx;
    const pulse = 0.65 + 0.35 * Math.sin(now / 600);
    c.save();
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      const bob = Math.sin(now / 700 + x * 0.01) * 1.2 * z;
      c.fillStyle = "#4a3b2c";
      c.fillRect(x - 3 * z, y - 46 * z + bob, 6 * z, 48 * z);
      c.fillStyle = "#f4efe4";
      c.fillRect(x - 5 * z, y - 52 * z + bob, 10 * z, 8 * z);
      c.fillStyle = `rgba(255,210,120,${0.9 * pulse})`;
      c.beginPath();
      c.arc(x, y - 56 * z + bob, 4 * z, 0, Math.PI * 2);
      c.fill();
    }
    // светящаяся полоса поперёк створа
    const grad = c.createLinearGradient(ax, ay, bx, by);
    grad.addColorStop(0, "rgba(255,214,130,0)");
    grad.addColorStop(0.5, `rgba(255,224,160,${0.5 * pulse})`);
    grad.addColorStop(1, "rgba(255,214,130,0)");
    c.strokeStyle = grad;
    c.lineWidth = 5 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(ax, ay - 8 * z);
    c.lineTo(bx, by - 8 * z);
    c.stroke();
    c.restore();
  }

  /** Тёплый отсвет на воде вокруг корабля: вытянутое пятно в плоскости воды (эллипс по изометрии), повёрнутое по курсу. */
  private waterGlow(x: number, y: number, rx: number, ry: number, a: number, rot: number) {
    if (a <= 0.01) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, `rgba(255,196,110,${a})`);
    g.addColorStop(0.55, `rgba(255,176,80,${a * 0.35})`);
    g.addColorStop(1, "rgba(255,170,70,0)");
    c.fillStyle = g;
    c.fillRect(-rx, -rx, rx * 2, rx * 2);
    c.restore();
    void rot;
  }

  /** Только для стенда: показать силуэт будущего корабля у большого причала (оценка масштаба, до P3). */
  devGhostShip = false;

  /** Ночные фонари большого причала: тёплое пятно и огонёк на каждом столбе. */
  private bayPierLamps(nightK: number) {
    const z = this.zoom;
    const k = Math.min(1, (nightK - 0.12) / 0.5);
    for (const lamp of BAY_PIER_LAMPS) {
      const { X, Y } = this.scr(lamp.x, lamp.y);
      if (X < -120 || X > this.W + 120 || Y < -120 || Y > this.H + 200) continue;
      const lx = X + (lamp.x < -130 ? 7 : -7) * z;
      const ly = Y - (lamp.h - 5) * z;
      this.lights.push(() => {
        const c = this.ctx;
        const g = c.createRadialGradient(lx, ly, 1, lx, ly, 46 * z);
        g.addColorStop(0, `rgba(255,205,120,${0.46 * k})`);
        g.addColorStop(1, "rgba(255,170,70,0)");
        c.fillStyle = g;
        c.fillRect(lx - 46 * z, ly - 46 * z, 92 * z, 92 * z);
      });
    }
  }

  /** Ночные огни строений бухты: тёплый свет окон, ворот эллинга и фонаря мачты. */
  private bayNight(world: KingdomWorld, type: "shipyard" | "shipstore" | "bigpier", X: number, Y: number) {
    const z = this.zoom;
    if (X < -200 || X > this.W + 200 || Y < -140 || Y > this.H + 260) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    this.lights.push(() => {
      const c = this.ctx;
      for (const [dx, dy, r, a] of bayLights(type)) {
        const wx = X + dx * z;
        const wy = Y + dy * z;
        const g = c.createRadialGradient(wx, wy, 1, wx, wy, r * z);
        g.addColorStop(0, `rgba(255,200,110,${a * k})`);
        g.addColorStop(1, "rgba(255,170,70,0)");
        c.fillStyle = g;
        c.fillRect(wx - r * z, wy - r * z, r * 2 * z, r * 2 * z);
      }
    });
  }

  private townhallNight(world: KingdomWorld, X: number, Y: number, now: number) {
    const z = this.zoom;
    if (X < -200 || X > this.W + 200 || Y < -140 || Y > this.H + 260) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    this.lights.push(() => {
      const c = this.ctx;
      const flick = 0.94 + 0.06 * Math.sin(now / 140 + X);
      for (const [dx, dy, r, a] of townhallLights()) {
        const wx = X + dx * z;
        const wy = Y + dy * z;
        const g = c.createRadialGradient(wx, wy, 1, wx, wy, r * z);
        g.addColorStop(0, `rgba(255,214,120,${a * k * flick})`);
        g.addColorStop(1, "rgba(255,214,120,0)");
        c.fillStyle = g;
        c.fillRect(wx - r * z, wy - r * z, r * 2 * z, r * 2 * z);
      }
    });
  }

  /** Путешественник: овечка со шляпой, посохом и сумкой у ратуши; поворачивается к ближайшему своему игроку. Только вид (никакой симуляции). */
  private traveler(world: KingdomWorld, now: number, x: number, y: number) {
    const c = this.ctx;
    const z = this.zoom;
    const me = world.me;
    const face = me && Math.hypot(me.x - x, me.y - y) < 320 ? Math.atan2(me.y - y, me.x - x) : Math.PI / 2;
    const bob = Math.abs(Math.sin(now / 700)) * 1.5;
    this.villager(x, y, face, now, false, false, true, WOOL_SKINS[5], -1, false, bob);
    const { X, Y: g0 } = this.scr(x, y);
    const Y = g0 - bob * z;
    if (X < -80 || Y < -120 || X > this.W + 80 || Y > this.H + 80) return;
    const r = SHEEP_R * 0.7 * z;
    const sa = this.screenAngle(face);
    const fx = Math.cos(sa);
    const fy = Math.sin(sa) * 0.86;
    // сумка за спиной с лямкой
    c.fillStyle = "#8a5a2c";
    c.beginPath();
    c.ellipse(X - fx * r * 0.62, Y - fy * r * 0.62 - r * 0.1, r * 0.42, r * 0.36, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#5a3a1a";
    c.lineWidth = Math.max(1, r * 0.08);
    c.stroke();
    c.fillStyle = "#c79a3a";
    c.fillRect(X - fx * r * 0.62 - r * 0.07, Y - fy * r * 0.62 - r * 0.12, r * 0.14, r * 0.12);
    // посох: тонкая палка с набалдашником сбоку
    const sx = X + r * 1.0;
    c.strokeStyle = "#6b4526";
    c.lineWidth = Math.max(1.5, r * 0.14);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(sx, Y + r * 0.5);
    c.lineTo(sx + r * 0.1, Y - r * 1.9);
    c.stroke();
    c.fillStyle = "#c79a3a";
    c.beginPath();
    c.arc(sx + r * 0.1, Y - r * 1.95, r * 0.18, 0, Math.PI * 2);
    c.fill();
    // шляпа на голове: широкие поля и тулья с лентой (вид сверху-сбоку)
    const hx = X + fx * r * 0.9;
    const hy = Y + fy * r * 0.9 - r * 0.28;
    c.fillStyle = "#6b4a2a";
    c.beginPath();
    c.ellipse(hx, hy, r * 0.62, r * 0.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#845a33";
    c.beginPath();
    c.ellipse(hx, hy - r * 0.18, r * 0.34, r * 0.28, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#c8553d";
    c.fillRect(hx - r * 0.34, hy - r * 0.2, r * 0.68, r * 0.1);
  }

  /** Ночью в лавке тёплый свет в окне с полками и в двери. */
  private apothecaryNight(world: KingdomWorld, X: number, Y: number, now: number) {
    const z = this.zoom;
    if (X < -140 || X > this.W + 140 || Y < -80 || Y > this.H + 260) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    this.lights.push(() => {
      const c = this.ctx;
      const flick = 0.93 + 0.07 * Math.sin(now / 150 + X);
      for (const [dx, dy, r, a] of [[20.9, -23.4, 40, 0.55], [-34.8, -24, 30, 0.42]] as const) {
        const wx = X + dx * z;
        const wy = Y + dy * z;
        const g = c.createRadialGradient(wx, wy, 1, wx, wy, r * z);
        g.addColorStop(0, `rgba(255,214,120,${a * k * flick})`);
        g.addColorStop(1, "rgba(255,214,120,0)");
        c.fillStyle = g;
        c.fillRect(wx - r * z, wy - r * z, r * 2 * z, r * 2 * z);
      }
    });
  }

  private houseNight(world: KingdomWorld, id: number, X: number, Y: number, top: number, now: number) {
    const z = this.zoom;
    if (X < -120 || X > this.W + 120 || Y < -60 || Y > this.H + 260) return;
    const k = Math.min(1, (world.nightK - 0.12) / 0.5);
    const hour = world.hour(now);
    let asleep = false;
    for (const r of world.residentsOf(id)) if (outdoorK(hour, r.id) < 0.05) asleep = true;
    this.lights.push(() => {
      const c = this.ctx;
      const wx = X + HOUSE_WINDOW.dx * z;
      const wy = Y + HOUSE_WINDOW.dy * z;
      const g = c.createRadialGradient(wx, wy, 1, wx, wy, 46 * z);
      g.addColorStop(0, `rgba(255,214,120,${0.55 * k})`);
      g.addColorStop(1, "rgba(255,214,120,0)");
      c.fillStyle = g;
      c.fillRect(wx - 48 * z, wy - 48 * z, 96 * z, 96 * z);
      this.windowGlass(wx, wy, 5.6 * z, 7.2 * z, 1, `rgba(255,232,150,${0.95 * k})`);
      if (asleep) {
        const t = now / 900 + id;
        c.textAlign = "center";
        c.textBaseline = "middle";
        for (let i = 0; i < 3; i++) {
          const ph = (t + i / 3) % 1;
          c.globalAlpha = Math.sin(ph * Math.PI) * 0.9 * k;
          c.fillStyle = "#dfe9ff";
          c.font = `800 ${(9 + i * 3) * z}px system-ui, sans-serif`;
          c.fillText(i === 2 ? "Z" : "z", X + (10 + ph * 22) * z, Y - top - (4 + ph * 26) * z);
        }
        c.globalAlpha = 1;
      }
    });
  }

  private warn = new Map<number, number>();
  private foxMax = new Map<number, number>();

  /** Тревожный «!» над овечкой, к которой бежит похититель. */
  private alarm(x: number, y: number, now: number, left: number) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(x, y);
    const bob = Math.sin(now / 120) * 2 * z;
    const cy = Y - 34 * z + bob;
    c.fillStyle = "#e5534b";
    c.strokeStyle = "#fff";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.arc(X, cy, 9 * z, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // оставшееся время до захвата - убывающая дуга вокруг «!»
    const frac = Math.max(0, Math.min(1, left / 3000));
    c.strokeStyle = "#ffe08a";
    c.lineWidth = 2.5 * z;
    c.beginPath();
    c.arc(X, cy, 12.5 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    c.stroke();
    c.fillStyle = "#fff";
    c.font = `900 ${13 * z}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("!", X, cy + 0.5 * z);
  }

  /** Красный крест «ранен» над жителем. */
  private redCross(X: number, Y: number, s: number) {
    const c = this.ctx;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(X, Y, s * 1.35, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#e5534b";
    c.fillRect(X - s * 0.28, Y - s, s * 0.56, s * 2);
    c.fillRect(X - s, Y - s * 0.28, s * 2, s * 0.56);
  }

  /** Логово: пещера и пленники рядом (в ожидании спасения - с кольцом-таймером). */
  private lair(world: KingdomWorld, A: Assets, l: number, now: number) {
    const L = LAIRS[l];
    this.sprite(A.lair, L.x, L.y, 1);
    const z = this.zoom;
    let k = 0;
    for (const r of world.residents) {
      if (r.st !== RES_TAKEN || r.carrier !== 0 || r.lair !== l) continue;
      const x = L.x - 50 + k * 34;
      const y = L.y + 44 + (k % 2) * 12;
      k++;
      this.villager(x, y, 0.6, now, r.kid, false, true);
      const { X, Y } = this.scr(x, y);
      const left = Math.max(0, Math.min(1, (r.until - now) / 90_000));
      const rr = 15 * z;
      const c = this.ctx;
      c.lineWidth = 3 * z;
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.beginPath();
      c.arc(X, Y - 6 * z, rr, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = left > 0.3 ? "#f2c84a" : "#e5534b";
      c.beginPath();
      c.arc(X, Y - 6 * z, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      c.stroke();
      // прутья клетки
      c.strokeStyle = "rgba(60,40,30,0.8)";
      c.lineWidth = 2 * z;
      for (const dx of [-8, 0, 8]) {
        c.beginPath();
        c.moveTo(X + dx * z, Y - 22 * z);
        c.lineTo(X + dx * z, Y + 5 * z);
        c.stroke();
      }
    }
  }

  /** Стражник: овечка со шлемом и щитом; полоска здоровья, в лечении - приглушён. */
  private guard(world: KingdomWorld, g: GuardView, x: number, y: number, a: number, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    const { X, Y } = this.scr(x, y);
    if (X < -80 || Y < -80 || X > this.W + 80 || Y > this.H + 80) return;
    const r = SHEEP_R * 0.8 * z;
    const rest = g.st === 1;
    this.shadowAt(X, Y, r);
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.86);
    if (rest) c.globalAlpha = 0.55;
    drawCreatureCached(c, 1, 0, 0, r, this.screenAngle(a), rest ? 0 : now / 200, 1, 1, this.dpr, now / 1000);
    c.restore();
    // шлем (стальная шапочка с гребнем) и щит сбоку
    c.save();
    c.globalAlpha = rest ? 0.55 : 1;
    c.fillStyle = "#aab4c2";
    c.strokeStyle = "#5c6675";
    c.lineWidth = Math.max(1, 1.2 * z);
    c.beginPath();
    c.arc(X, Y - r * 0.78, r * 0.62, Math.PI, 0);
    c.lineTo(X + r * 0.62, Y - r * 0.55);
    c.lineTo(X - r * 0.62, Y - r * 0.55);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#c0392b";
    c.fillRect(X - r * 0.08, Y - r * 1.45, r * 0.16, r * 0.62);
    c.fillStyle = "#3d6aa8";
    c.strokeStyle = "#f2c84a";
    c.beginPath();
    c.moveTo(X + r * 0.75, Y - r * 0.3);
    c.lineTo(X + r * 1.35, Y - r * 0.3);
    c.lineTo(X + r * 1.35, Y + r * 0.25);
    c.quadraticCurveTo(X + r * 1.05, Y + r * 0.7, X + r * 0.75, Y + r * 0.25);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    const max = world.guardMax;
    const bw = 30 * z;
    const by = Y - r * 1.7;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.roundRect(X - bw / 2, by, bw, 4 * z, 2 * z);
    c.fill();
    c.fillStyle = "#4aa8e5";
    c.beginPath();
    c.roundRect(X - bw / 2, by, (bw * Math.max(0, Math.min(max, g.hp))) / max, 4 * z, 2 * z);
    c.fill();
  }

  private effects(world: KingdomWorld, A: Assets, now: number) {
    const c = this.ctx;
    const z = this.zoom;
    drawKeyFound(c, this.pointer, z, world, now);
    for (const f of world.fx) {
      const t = (now - f.born) / f.life;
      if (t < 0 || t > 1) continue;
      if (f.kind === "haul") {
        drawShipHaul(c, this.pointer, z, f.x, f.y, f.vx, f.code as ShipCode, f.n ?? 0, t, f.vy === 1);
      } else if (f.kind === "chip") {
        const x = f.x + f.vx * t * 0.6;
        const y = f.y + f.vy * t * 0.6;
        const { X, Y } = this.scr(x, y);
        const lift = (Math.sin(t * Math.PI) * 26 - t * t * 10) * z;
        c.globalAlpha = 1 - t;
        const alt = (f.n ?? 0) % 2 === 1;
        c.fillStyle = f.code === "s" ? (alt ? "#9aa1ad" : "#c9ced6") : f.code === "i" ? (alt ? "#b0674a" : "#7d8794") : alt ? "#d2a36b" : "#a9764a";
        c.fillRect(X - 2 * z, Y - lift - 2 * z, (alt ? 3 : 4) * z, (alt ? 4 : 3) * z);
        c.globalAlpha = 1;
      } else if (f.kind === "dust") {
        // облачко пыли от удара: растёт и тает
        const { X, Y } = this.scr(f.x, f.y);
        c.globalAlpha = 0.32 * (1 - t);
        c.fillStyle = "#d8d2c4";
        for (const [dx, dy, rr] of [[-6, 0, 7], [5, -2, 6], [0, -6, 5]]) {
          c.beginPath();
          c.arc(X + dx * z * (0.6 + t), Y + dy * z * (0.6 + t) - 4 * z * t, rr * z * (0.7 + t * 0.9), 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      } else if (f.kind === "soil") {
        // комочки земли от мотыги: вылетают и падают
        const { X, Y } = this.scr(f.x + f.vx * t * 0.5, f.y + f.vy * t * 0.5);
        const lift = (Math.sin(t * Math.PI) * 22 - t * 6) * z;
        c.globalAlpha = 1 - t * t;
        c.fillStyle = (f.n ?? 0) % 2 ? "#6b4a2c" : "#8c6a44";
        c.fillRect(X - 2 * z, Y - lift - 2 * z, 4 * z, 3 * z);
        c.globalAlpha = 1;
      } else if (f.kind === "seed") {
        // семена падают сверху на грядку
        const { X, Y } = this.scr(f.x, f.y);
        const e = t * t;
        c.globalAlpha = Math.min(1, (1 - t) * 3);
        c.fillStyle = "#6b4426";
        c.beginPath();
        c.ellipse(X, Y - (1 - e) * 30 * z, 1.8 * z, 1.1 * z, 0.6, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      } else if (f.kind === "jet" && f.x2 !== undefined && f.y2 !== undefined) {
        // струя из лейки: дуга из капель от овечки к грядке
        const a = this.scrPt(f.x, f.y);
        const b = this.scrPt(f.x2, f.y2);
        const reach = Math.min(1, t * 2.4);
        c.fillStyle = "rgba(150,200,240,0.85)";
        for (let k = 0; k < 9; k++) {
          const u = (k / 8) * reach;
          const wob = Math.sin(now / 40 + k * 1.7) * 1.2 * z;
          const px = a.X + (b.X - a.X) * u + wob;
          const py = a.Y - 16 * z + (b.Y - a.Y + 16 * z) * u - Math.sin(u * Math.PI) * 14 * z;
          c.globalAlpha = (1 - t) * (0.5 + 0.5 * (k / 8));
          c.beginPath();
          c.arc(px, py, (1.2 + (k % 3) * 0.35) * z, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      } else if (f.kind === "drop") {
        // брызги и капли у грядки
        const { X, Y } = this.scr(f.x + f.vx * t * 0.5, f.y + f.vy * t * 0.5);
        const lift = (Math.sin(t * Math.PI) * 14) * z;
        c.globalAlpha = (1 - t) * 0.9;
        c.fillStyle = (f.n ?? 0) % 2 ? "#a9d2f2" : "#7fb6e6";
        c.beginPath();
        c.arc(X, Y - lift, (1.1 + ((f.n ?? 0) % 3) * 0.3) * z, 0, Math.PI * 2);
        c.fill();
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
      } else if (f.kind === "shot" && f.x2 !== undefined && f.y2 !== undefined) {
        const a = this.scrPt(f.x, f.y);
        const b = this.scrPt(f.x2, f.y2);
        const e = Math.min(1, t * 1.6);
        c.globalAlpha = 1 - t * 0.7;
        c.strokeStyle = "#fff3b0";
        c.lineWidth = 2.4 * z;
        c.beginPath();
        c.moveTo(a.X, a.Y - 120 * z);
        c.lineTo(a.X + (b.X - a.X) * e, a.Y - 120 * z + (b.Y - a.Y + 120 * z) * e);
        c.stroke();
        c.globalAlpha = 1;
      } else if (f.kind === "hop" && f.x2 !== undefined && f.y2 !== undefined) {
        // прыжок захваченного на спину волку
        const e = t * t * (3 - 2 * t);
        const x = f.x + (f.x2 - f.x) * e;
        const y = f.y + (f.y2 - f.y) * e - Math.sin(t * Math.PI) * 26;
        this.villager(x, y, 0, now, f.n === 1, false, true);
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
      } else if (f.kind === "leaf") {
        // зелёная частица лечения/травы: поднимается, покачивается и тает
        const { X, Y } = this.scr(f.x + f.vx * t * 0.7 + Math.sin(t * 6 + (f.n ?? 0)) * 4, f.y + f.vy * t * 0.9);
        c.globalAlpha = 1 - t;
        c.fillStyle = (f.n ?? 0) % 3 === 0 ? "#b8f0a0" : (f.n ?? 0) % 3 === 1 ? "#5fcf62" : "#3fae55";
        c.beginPath();
        c.ellipse(X, Y - (14 + 22 * t) * z, 3 * z, 1.7 * z, ((f.n ?? 0) % 4) * 0.8, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      } else if (f.kind === "healnum" && f.n !== undefined) {
        // число восстановленного здоровья (в половинках сердец, как число урона): зелёное «+N»
        const { X, Y } = this.scr(f.x, f.y);
        const rise = (40 + 26 * t) * z;
        c.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        c.font = `800 ${Math.round((15 + 5 * (1 - t)) * Math.min(1.3, Math.max(0.9, z)))}px system-ui, -apple-system, sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = 3.5;
        c.strokeStyle = "rgba(10,50,16,0.85)";
        c.strokeText(`+${f.n}`, X, Y - rise);
        c.fillStyle = "#a8f59a";
        c.fillText(`+${f.n}`, X, Y - rise);
        c.textAlign = "left";
        c.globalAlpha = 1;
      } else if (f.kind === "dmg" && f.n !== undefined) {
        // плавающее число урона: всплывает над целью и тает
        const { X, Y } = this.scr(f.x, f.y);
        const rise = (34 + 30 * t) * z;
        c.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        c.font = `800 ${Math.round((16 + 6 * (1 - t)) * Math.min(1.3, Math.max(0.9, z)))}px system-ui, -apple-system, sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = 3.5;
        c.strokeStyle = "rgba(60,10,10,0.85)";
        c.strokeText(`-${f.n}`, X, Y - rise);
        c.fillStyle = "#ffe27a";
        c.fillText(`-${f.n}`, X, Y - rise);
        c.textAlign = "left";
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

  /** Глава 27: стрелка ко входу в шахту, затем по шахте к следующей непосмотренной точке или условию участка, к медведю; цели с золотом и плавильней - обычные. */
  private mineObjective(world: KingdomWorld): { x: number; y: number } | null {
    const def = INTERIORS[0];
    const inside = world.myZone === 0;
    if (!(world.beasts & 4)) {
      if (!inside) return { x: MINE_ENTRANCE.x, y: MINE_ENTRANCE.y };
      if (!world.zoneOpen(0, 3) || !world.beast) {
        for (const s of def.sections) {
          const op = s.open;
          if (!op || world.zoneOpen(0, s.id)) continue;
          if (!world.zoneOpen(0, s.id - 1)) break;
          if (op.kind === "inspect") {
            const pt = def.points[op.point];
            return { x: pt.x, y: pt.y };
          }
          if (op.kind === "trigger") return { x: op.x, y: op.y };
        }
      }
      if (world.beast) return { x: world.beast.x, y: world.beast.y };
      return { x: 6200, y: 540 };
    }
    return inside ? { x: def.exit.x, y: def.exit.y } : null;
  }

  /** Подсказка-стрелка для глав 23-25: медвежата и медведь, охрана, ворота, клетки, главный двор, король, лодка с освобождёнными. */
  private templeObjective(world: KingdomWorld): { x: number; y: number } | null {
    const def = INTERIORS[TEMPLE_ZONE];
    if (world.myZone !== TEMPLE_ZONE) return world.templeOpen ? TEMPLE_ENTRANCE : null;
    const closed = def.sections.find((s) => !world.zoneOpen(def.id, s.id));
    const rule = closed?.open;
    if (rule?.kind === "all") {
      const next = rule.points.find((id) => !world.pointSeen(def.id, id));
      return next === undefined ? null : def.points[next];
    }
    if (rule?.kind === "trigger") return world.pointSeen(def.id, 10) ? rule : def.points[10];
    if (rule?.kind === "inspect") return def.points[rule.point];
    if (world.beasts & TEMPLE_BOSS_BIT) return world.ancientCrown ? null : def.points[TEMPLE_CROWN_POINT];
    if (world.beast?.wards) {
      const ward = def.points.find((p) => p.kind === "ward" && ((world.beast?.wards ?? 0) & (1 << (p.id - TEMPLE_WARD_FIRST))));
      if (ward) return ward;
    }
    return world.beast?.type === 3 ? world.beast : BOSS_ARENA;
  }

  private storyObjective(world: KingdomWorld): { x: number; y: number } | null {
    const ch = world.chapter;
    if (ch === 27) return this.mineObjective(world);
    if (ch === 30) return this.templeObjective(world);
    if (ch < 23 || ch > 25) return null;
    if (ch === 23) {
      if (world.beast) return { x: world.beast.x, y: world.beast.y };
      // сначала медвежата: стрелка ведёт к ближайшему, пока их нет - к пещере
      let cub: { x: number; y: number } | null = null;
      let cd = Infinity;
      for (const m of world.caveMobs.values()) {
        if (m.kind !== CUB_KIND || !world.me) continue;
        const d = Math.hypot(m.x - world.me.x, m.y - world.me.y);
        if (d < cd) {
          cd = d;
          cub = m;
        }
      }
      return cub ?? { x: FOREST.cave.x, y: FOREST.cave.y };
    }
    if (ch === 24) {
      if (!(world.fort & FORT_BIT.yard)) {
        let best: { x: number; y: number } | null = null;
        let bd = Infinity;
        const me = world.me;
        for (const f of world.isleFoxes.values()) {
          if (f.y < FORT.yard.y0 || !me) continue;
          const d = Math.hypot(f.x - me.x, f.y - me.y);
          if (d < bd) {
            bd = d;
            best = { x: f.x, y: f.y };
          }
        }
        return best ?? { x: FORT.gate.x, y: FORT.yard.y0 + 140 };
      }
      if (!(world.fort & FORT_BIT.gate)) return { x: FORT.gate.x, y: FORT.gate.y - 24 };
      if (!(world.fort & FORT_BIT.cages) && cageOccupiedAny(world, 3)) return { x: FORT.cagesOuter.x, y: FORT.cagesOuter.y + 70 };
      return { x: FORT.arena.x, y: FORT.court.y0 + 40 };
    }
    if (!(world.beasts & 2)) return world.beast ? { x: world.beast.x, y: world.beast.y } : { x: FORT.arena.x, y: FORT.arena.y };
    // король повержен: освобождённых - к лодке, лодку - домой
    if (world.residents.some((r) => r.st === RES_BOAT)) return { x: BOAT_DOCK.x, y: BOAT_DOCK.y };
    if (world.residents.some((r) => r.st === RES_WAIT)) return { x: FOX_ISLE.safe.x, y: FOX_ISLE.safe.y };
    return null;
  }

  /** Следующая цель: у кого рюкзак с нужным - к площадке; иначе к ближайшему нужному ресурсу; иначе к волку. */
  objective(world: KingdomWorld): { x: number; y: number } | null {
    const me = world.me;
    if (!me) return null;
    if (world.myZone === ISLE.zone) return isleGoal(world.chapter, world.zones[ISLE.zone]?.[1] ?? 0);
    const story = this.storyObjective(world);
    if (story) return story;
    // похищенный житель: указатель на носильщика (догнать) или на логово (спасти) - важнее обычных целей
    const caps = world.captives(this.cnow || 0);
    if (caps.length) {
      let best = caps[0];
      let bd = Infinity;
      for (const cp of caps) {
        const d = Math.hypot(cp.x - me.x, cp.y - me.y) - (cp.state === "carried" ? 200 : 0);
        if (d < bd) {
          bd = d;
          best = cp;
        }
      }
      return { x: best.x, y: best.y };
    }
    const combat = CHAPTERS[Math.min(world.chapter, CAMPAIGN_DONE) - 1]?.goals ?? [];
    const protect = combat.some((g) => g.kind === "protect" && !world.goalProgress(g).done);
    if (protect || combat.some((g) => (g.kind === "alpha" || g.kind === "siege") && !world.goalProgress(g).done)) {
      let nb: { x: number; y: number } | null = null;
      let nd = Infinity;
      for (const w of world.wolves.values()) {
        if (protect && w.kind !== "kidnapper") continue;
        const d = Math.hypot(w.x - me.x, w.y - me.y);
        if (d < nd) {
          nd = d;
          nb = { x: w.x, y: w.y };
        }
      }
      if (nb) return nb;
      if (world.chapter === 15 && combat.some((g) => g.kind === "alpha") && world.territoryOpen(6) && !world.stats.alpha) return { x: 2820, y: 1280 };
    }
    const openSites = SITES.filter((d, id) => !world.sites[id].built && d.chapter <= world.chapter && world.territoryOpen(d.territory));
    const missing = (def: (typeof SITES)[number], code: ResCode) => (world.costOf(def.id).find(([k]) => k === code)?.[1] ?? 0) - (world.sites[def.id].have[code] ?? 0);
    const need = (code: string) => {
      let best: (typeof SITES)[number] | null = null;
      let bd = Infinity;
      for (const def of openSites) {
        if (missing(def, code as ResCode) <= 0) continue;
        const d = Math.hypot(def.x - me.x, def.y - me.y);
        if (d < bd) {
          bd = d;
          best = def;
        }
      }
      return best;
    };
    for (let i = me.carry.length - 1; i >= 0; i--) {
      const def = need(me.carry[i]);
      if (def) return { x: def.x, y: def.y };
    }
    if (me.carry.length >= world.cap && openSites.length) {
      const d = openSites[0];
      return { x: d.x, y: d.y };
    }
    // какие ресурсы ещё нужны: для площадок и для целей «собери N»
    const want = new Set<string>();
    for (const def of openSites) for (const code of ["w", "s", "f", "i"] as ResCode[]) if (missing(def, code) > 0) want.add(code);
    const goals = CHAPTERS[Math.min(world.chapter, CAMPAIGN_DONE) - 1]?.goals ?? [];
    for (const g of goals) {
      if (g.kind === "gather" && !world.goalProgress(g).done) want.add(g.res);
    }
    // есть плоды и цель «сложи на склад» - к складу
    const unmet = goals.filter((g) => !world.goalProgress(g).done);
    const target = (id: number) => (world.sites[id]?.built ? { x: SITES[id].x, y: SITES[id].y } : null);
    if (unmet.some((g) => g.kind === "deposit") && /[apb]/.test(me.carry)) {
      const t = target(1);
      if (t) return t;
    }
    const kinds = new Set<string>();
    if (want.has("w")) kinds.add("tree");
    if (want.has("s")) kinds.add("rock");
    if (want.has("f")) kinds.add("bush");
    if (want.has("i")) kinds.add("ore");
    if (want.has("a")) kinds.add("apple");
    if (want.has("p")) kinds.add("pear");
    if (want.has("b")) kinds.add("berry");
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    world.map.nodes.forEach((n, i) => {
      if (!kinds.has(n.kind) || world.res[i] <= 0 || !world.nodeAlive(i)) return;
      const d = Math.hypot(n.x - me.x, n.y - me.y);
      if (d < bd) {
        bd = d;
        best = { x: n.x, y: n.y };
      }
    });
    if (best) return best;
    // цели-действия (улучшить, обменять, купить инструмент): к нужному зданию
    for (const g of unmet) {
      const id = g.kind === "level" ? g.site : g.kind === "tool" ? 6 : g.kind === "trade" ? 12 : g.kind === "deposit" || g.kind === "stock" ? 1 : g.kind === "guards" ? 13 : -1;
      const t = id >= 0 ? target(id) : null;
      if (t) return t;
    }
    // всё собрано: к ближайшему волку (цели «победи волков / босса»)
    for (const w of world.wolves.values()) {
      const d = Math.hypot(w.x - me.x, w.y - me.y);
      if (d < bd) {
        bd = d;
        best = { x: w.x, y: w.y };
      }
    }
    return best;
  }

  /** Ночь осады: мир темнеет, вокруг своей овечки остаётся светлый круг. */
  private night(world: KingdomWorld, now: number) {
    const k = world.nightK;
    const c = this.ctx;
    const warm = warmthOf(world.hour(now));
    if (warm > 0.02) {
      // рассвет и закат: тёплая дымка
      c.fillStyle = `rgba(255,150,70,${0.13 * warm})`;
      c.fillRect(0, 0, this.W, this.H);
    }
    if (k < 0.02) return;
    const me = world.me;
    const cx = me ? this.scrPt(me.x, me.y).X : this.W / 2;
    const cy = me ? this.scrPt(me.x, me.y).Y : this.H / 2;
    const R = Math.max(this.W, this.H) * 0.7;
    const g = c.createRadialGradient(cx, cy, 90 * this.zoom, cx, cy, R);
    g.addColorStop(0, `rgba(8,12,40,${0.38 * k})`);
    g.addColorStop(1, `rgba(4,6,24,${0.72 * k})`);
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
    // тревожное мерцание по краям, пока идёт волна
    if (world.siege.left > 0) {
      c.fillStyle = `rgba(160,20,30,${(0.05 + 0.04 * Math.sin(now / 300)) * k})`;
      c.fillRect(0, 0, this.W, this.H);
    }
  }

  private hint(world: KingdomWorld, now: number) {
    // цель считаем 4 раза в секунду: обход всех узлов каждый кадр не нужен
    if (now - this.objAt > 250) {
      this.objAt = now;
      this.obj = this.objective(world);
    }
    const o = this.obj;
    const me = world.me;
    if (!o || !me) return;
    if (world.myZone === ISLE.zone) {
      const q = this.scr(o.x, o.y);
      if (q.X > 46 && q.X < this.W - 46 && q.Y > 46 && q.Y < this.H - 46) return;
    }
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
