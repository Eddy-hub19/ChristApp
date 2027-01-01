import type { FrameStats } from "./flockFps";
import { deathDim, drawDeath, drawDeathDim } from "./flockDeathAnim";
import { drawColiseumBack } from "./flockColiseumRender";
import { drawColiseumMinimap } from "./flockColiseum";
import { drawArrowInFlight, drawArrowOnGround, drawSplitFx } from "./flockArrow";
import { drawCloudBorder, drawFalls, drawSkyMinimap, drawSkyWorld, drawVoidRing, drawVoidVignette, drawWings } from "./flockSkyRender";
import type { FlockModel, RCell } from "./flockModel";
import { FX_FROZEN, FX_GHOST, FX_PAUSED, FX_SHIELD, FX_SPEED, FX_SPRINT } from "./flockProtocol";
import { circle, drawCreature } from "./flockCreature";
import { AUTUMN_MAP_ID, BETHLEHEM_MAP_ID, mapTheme } from "./flockMaps";
import { drawGroundFood, groundOf, type Ground } from "./flockGround";
import { drawBurns, drawLava, drawLavaGlow, drawLavaMinimap, drawLavaWarning, lavaDistance } from "./flockLava";
import { drawFence, fenceMiniColor, fenceStyleOf } from "./flockFence";
import { isBossSkin, MONSTER_SKIN } from "./flockSkins";
import { drawPipeEffects, drawWindOverlay } from "./flockWeather";
import { SNOW_FX_MS, drawCottageSmoke, drawSnowBalls, drawSnowField, drawSnowFx, drawSnowMinimap, drawSnowShots, drawSnowfall } from "./flockSnow";
import { drawTreasureDecor, drawTreasureMinimap, drawTreasureWorld, drawSharkFin, drawWaterGlow, drawWaterWarning, twDistanceToWater, twInWater } from "./flockTreasure";
import { drawValleyGround, drawValleyLive, drawValleyMinimap, drawValleySky, releaseValley, valleyFoodSprite, drawValleyBush, drawValleyObjects } from "./flockValley";
import { drawIceMinimap, paintIceCracks, paintIceRink } from "./flockIce";
import { CANDY_MAP_ID, JELLY_KINDS, drawCandyMinimap, drawRiverMinimap, paintChocolateTile, paintGiantCandy, paintCandyZone, paintCookie } from "./flockCandy";
import { BONUS_WORLD_SIZE, BOSS_MARK_COLOR, THORN_SPRITE_FILL, bonusFullSprite, drawCreatureCached, drawDigits, nameSprite, pastureTile, sunlightPattern, prefersReducedMotion, phraseBubbleSprite, STAR_WORLD_R, lollipopSprite, starShadowSprite, starSprite, starTailSprite, thornSprite, type ThornKind } from "./flockSprites";

export { drawCreature };
import { viewScale } from "./flockModel";
import { drawDarkness, drawNightTop } from "./flockNight";
import { drawBethlehemGround, drawBethlehemMinimap, drawBethlehemTop } from "./flockBethlehem";
import { drawMazeDissolve, drawMazeFinishArrow, drawMazeMinimap, drawMazeShield, drawMazeWorld } from "./flockMazeArt";
import { drawFallWarning, drawCastleMinimap, drawCastleScreenArrows, drawCastleWorld, drawTeamMarkers, drawTeamNames, drawTeamRings } from "./flockCastleRender";
import { PHRASE_FADE_MS, phraseById, type PhraseLang } from "./flockPhrases";

export interface Theme {
  dark: boolean;
  bg: string;
  bgOut: string;
  grid: string;
  tuft: string;
  nameFill: string;
  nameStroke: string;
}

export const THEMES: Record<"light" | "dark", Theme> = {
  light: { dark: false, bg: "#c9e8a8", bgOut: "#8fb877", grid: "rgba(86,140,62,0.22)", tuft: "rgba(70,125,50,0.35)", nameFill: "#ffffff", nameStroke: "rgba(40,70,30,0.75)" },
  dark: { dark: true, bg: "#223d2c", bgOut: "#14261b", grid: "rgba(150,210,150,0.10)", tuft: "rgba(140,200,140,0.18)", nameFill: "#f4fff0", nameStroke: "rgba(0,0,0,0.7)" },
};

const TAU = Math.PI * 2;
/** Масштаб камери, нижче якого малюємо спрощено (далекі об'єкти): без погойдування їжі й повороту кущів. */
const FAR_SCALE = 0.4;
/** Мінімальний розмір їжі на екрані (CSS px): на дальній камері вона лишається помітною. */
const FOOD_MIN_PX = 7;
/** З якої висоти (світові одиниці) падає зірка «Зорепаду». */
const STAR_FALL_H = 1000;
const VISIBLE: RCell[] = [];
/** pid -> id самой большой видимой части игрока: артефакт рисуем только на ней (дешевле и без «каши» на мелких кусках). */
const LARGEST = new Map<number, number>();
const byMass = (a: RCell, b: RCell) => a.mass - b.mass;
/** Клітини легші за цю масу ховаються під кущем (кущ малюється поверх них). */
const HIDE_UNDER_THORN_MASS = 90;
const BONUS_STYLE: Record<string, { color: string; icon: string }> = {
  speed: { color: "#ffd24a", icon: "⚡" },
  magnet: { color: "#ff6b6b", icon: "🧲" },
  shield: { color: "#5cb8ff", icon: "🛡" },
  ghost: { color: "#c3a6ff", icon: "👻" },
  double: { color: "#7be08a", icon: "✖2" },
  freeze: { color: "#9fe8ff", icon: "❄" },
  golden: { color: "#ffc93c", icon: "🌟" },
  scissors: { color: "#ff5c8a", icon: "✂️" },
  eagle: { color: "#ffb02e", icon: "👁" },
  pipe: { color: "#e0a14a", icon: "🎶" },
  lantern: { color: "#ffd75e", icon: "🔦" },
  jar: { color: "#8dffb0", icon: "✨" },
  boost: { color: "#ff9f43", icon: "🚀" },
  wings: { color: "#9fd2ff", icon: "🪽" },
  heart: { color: "#ff4d6d", icon: "❤️" },
  gift: { color: "#b36bff", icon: "🎁" },
  candy: { color: "#ff5c7a", icon: "🍭" },
};
export const BONUS_ICON: Record<string, string> = Object.fromEntries(Object.entries(BONUS_STYLE).map(([k, v]) => [k, v.icon]));
export const BONUS_COLOR: Record<string, string> = Object.fromEntries(Object.entries(BONUS_STYLE).map(([k, v]) => [k, v.color]));

/** Тривалість анімації хвилі «Ножиць» (мс) і кількість клаптиків шерсті. */
const SCISSORS_WAVE_MS = 900;
const SCISSORS_TUFTS = 10;
const SCISSORS_PX = 128;
let scissorsRingCv: HTMLCanvasElement | null = null;
/** Кільце хвилі (м'яке світіння по краю): малюється один раз, масштабується під радіус. */
function scissorsRingSprite() {
  return (scissorsRingCv ??= sprite("scissors-ring", 256, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,92,138,0)");
    g.addColorStop(0.8, "rgba(255,92,138,0.28)");
    g.addColorStop(0.95, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,92,138,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  }));
}
/** Ножиці (два кадри: розкриті / стулені): два леза навколо шарніра й два кільця-ручки. */
function scissorsSprite(open: boolean) {
  return sprite(`scissors-${open ? "o" : "c"}`, SCISSORS_PX, (c, s) => {
    c.translate(s / 2, s / 2);
    c.scale(s / 40, s / 40);
    c.lineJoin = "round";
    c.lineCap = "round";
    const spread = open ? 0.42 : 0.06;
    for (const side of [-1, 1]) {
      c.save();
      c.rotate(side * spread);
      // лезо
      c.fillStyle = "#dfe6ee";
      c.strokeStyle = "#2d2438";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-side * 0.5, 2);
      c.lineTo(side * 3.2, -17);
      c.lineTo(side * 0.6, -17);
      c.closePath();
      c.fill();
      c.stroke();
      // ручка
      c.fillStyle = "#ff5c8a";
      c.beginPath();
      c.arc(-side * 4.5, 12, 4.6, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(-side * 4.5, 12, 1.9, 0, TAU);
      c.fill();
      c.restore();
    }
    c.fillStyle = "#ffd24a";
    c.strokeStyle = "#2d2438";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 0, 1.9, 0, TAU);
    c.fill();
    c.stroke();
  });
}

// ---------- кеш спрайтів (їжа, іконки бонусів) ----------
const spriteCache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, size: number, draw: (c: CanvasRenderingContext2D, s: number) => void) {
  let cv = spriteCache.get(key);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const c = cv.getContext("2d");
    if (c) draw(c, size);
    spriteCache.set(key, cv);
  }
  return cv;
}

/** Спрайт їжі малюється в системі координат 40×40 (як раніше) і масштабується під FOOD_PX: чітко й на великому екрані. */
const FOOD_DESIGN = 40;
const FOOD_PX = 64;
const foodCache = new Map<string, HTMLCanvasElement>();
function foodSprite(kind: number, dark: boolean, ground: Ground = "meadow") {
  // шерсть (kind 3) однакова на всіх картах; на не-лугових картах трава/квітка/колосок - свої спрайти, без залежності від теми
  const gk = kind === 3 || kind === 4 ? "meadow" : kind === 5 ? "treasure" : ground;
  // ключ включает карту и вид: раньше числовые индексы разных карт пересекались (листья «просачивались» на мороз)
  const i = `${gk}-${kind}-${dark && gk === "meadow" ? "d" : "l"}`;
  const cached = foodCache.get(i);
  if (cached) return cached;
  const made = sprite(`food3-${i}`, FOOD_PX, (c, s) => {
    c.translate(s / 2, s / 2);
    c.scale(s / FOOD_DESIGN, s / FOOD_DESIGN);
    c.lineCap = "round";
    if (gk !== "meadow") {
      drawGroundFood(c, kind, gk);
    } else if (kind === 0) {
      // пучок трави
      c.strokeStyle = dark ? "#7fd18a" : "#3f9a4a";
      c.lineWidth = 4;
      for (const a of [-0.55, -0.2, 0.15, 0.5]) {
        c.beginPath();
        c.moveTo(a * 6, 13);
        c.quadraticCurveTo(a * 14, 0, a * 24, -13);
        c.stroke();
      }
    } else if (kind === 1) {
      // квітка
      const petals = dark ? "#ffb3d1" : "#ff8fb8";
      c.fillStyle = petals;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(Math.cos((i / 5) * TAU) * 8, Math.sin((i / 5) * TAU) * 8, 6.5, 6.5, 0, 0, TAU);
        c.fill();
      }
      c.fillStyle = "#ffd94a";
      c.beginPath();
      c.arc(0, 0, 5.5, 0, TAU);
      c.fill();
    } else if (kind === 4) {
      // «Веселка» (карта «Небо»): райдужна дуга на двох білих хмаринках
      c.lineWidth = 3.2;
      ["#ff5a5a", "#ffb03a", "#ffe45a", "#5ccf6a", "#4aa8ff", "#9a6bff"].forEach((col, i) => {
        c.strokeStyle = col;
        c.beginPath();
        c.arc(0, 8, 17 - i * 2.7, Math.PI, 0);
        c.stroke();
      });
      c.fillStyle = "#ffffff";
      c.strokeStyle = "#c9dcf0";
      c.lineWidth = 1.2;
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.arc(sx * 15, 10, 5.2, 0, TAU);
        c.arc(sx * 11, 7, 4.6, 0, TAU);
        c.fill();
        c.stroke();
      }
    } else if (kind === 3) {
      // жмут шерсті (клаптик після «Ножиць»): пухнасті хмаринки
      c.fillStyle = dark ? "#f4f1ea" : "#ffffff";
      c.strokeStyle = dark ? "#b9b2a4" : "#c9c3b4";
      c.lineWidth = 2;
      for (const [dx, dy, r] of [[-6, 2, 8], [6, 2, 8], [0, -5, 8.5], [0, 7, 7]]) {
        c.beginPath();
        c.arc(dx, dy, r, 0, TAU);
        c.fill();
        c.stroke();
      }
      c.beginPath();
      c.arc(-6, 2, 7, 0, TAU);
      c.arc(6, 2, 7, 0, TAU);
      c.arc(0, -5, 7.5, 0, TAU);
      c.arc(0, 7, 6, 0, TAU);
      c.fill();
    } else {
      // ромашка: белые лепестки и жёлтая серединка (на лугу еда - трава и цветы)
      c.fillStyle = dark ? "#f4f1ea" : "#ffffff";
      c.strokeStyle = dark ? "#b9b2a4" : "#cfc9b8";
      c.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate((i / 8) * TAU);
        c.beginPath();
        c.ellipse(0, -10, 3.6, 8, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
      }
      c.fillStyle = "#f3b92a";
      c.beginPath();
      c.arc(0, 0, 5, 0, TAU);
      c.fill();
    }
  });
  foodCache.set(i, made);
  return made;
}

// ---------- «Прискорення»: слід; «Дощ»: калюжі, краплі, затемнення (усе з кешованих спрайтів, без blur) ----------
/** М'яка світла пляма для сліду «Прискорення»: малюється один раз, потім лише масштабується. */
let trailCv: HTMLCanvasElement | null = null;
function trailSprite() {
  return (trailCv ??= sprite("sprint-trail", 64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,226,140,0.85)");
    g.addColorStop(0.55, "rgba(255,170,60,0.4)");
    g.addColorStop(1, "rgba(255,150,40,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  }));
}
const TRAIL_STEPS = [
  { back: 0.75, size: 0.95, alpha: 0.5 },
  { back: 1.35, size: 0.75, alpha: 0.32 },
  { back: 1.95, size: 0.55, alpha: 0.18 },
];
function drawSprintTrail(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ang: number) {
  const img = trailSprite();
  const bx = -Math.cos(ang);
  const by = -Math.sin(ang);
  const prev = ctx.globalAlpha;
  for (const t of TRAIL_STEPS) {
    const sz = r * 2 * t.size;
    ctx.globalAlpha = prev * t.alpha;
    ctx.drawImage(img, x + bx * r * t.back - sz / 2, y + by * r * t.back - sz / 2, sz, sz);
  }
  ctx.globalAlpha = prev;
}

let puddleCv: HTMLCanvasElement | null = null;
/** Калюжа: водяна заливка з світлим краєм і відблиском. */
function puddleSprite() {
  return (puddleCv ??= sprite("rain-puddle", 160, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(130,170,205,0.62)");
    g.addColorStop(0.8, "rgba(88,128,172,0.55)");
    g.addColorStop(1, "rgba(150,190,225,0.0)");
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(s / 2, s / 2, s / 2 - 2, s / 2 - 2, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(205,228,248,0.55)";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(s / 2, s / 2, s / 2 - 5, s / 2 - 5, 0, 0, TAU);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.beginPath();
    c.ellipse(s * 0.38, s * 0.36, s * 0.16, s * 0.07, -0.5, 0, TAU);
    c.fill();
  }));
}
/** «Звужуване коло»: поза колом - червонувата пелена (одна заливка evenodd), по краю - яскрава межа. */
function drawCircleZone(ctx: CanvasRenderingContext2D, m: FlockModel, world: number, scale: number, time: number) {
  const c = m.circle;
  if (!c) return;
  const r = m.circleRadius();
  ctx.fillStyle = "rgba(200,40,30,0.24)";
  ctx.beginPath();
  ctx.rect(-50, -50, world + 100, world + 100);
  ctx.arc(c.x, c.y, Math.max(1, r), 0, TAU, true);
  ctx.fill("evenodd");
  const shrinking = m.circleStatus()?.phase === "shrink";
  ctx.strokeStyle = shrinking ? `rgba(255,${90 + Math.round(Math.sin(time * 6) * 30)},60,0.95)` : "rgba(255,120,80,0.8)";
  ctx.lineWidth = Math.max(5, 7 / scale);
  circle(ctx, c.x, c.y, Math.max(1, r));
  ctx.stroke();
}

/** Зона карамелі: кешований спрайт на кожну зону (індекс дає свою форму краю), один drawImage на видиму зону. */
function candyZoneSprite(sticky: boolean, index: number) {
  return sprite(`candy-zone-${sticky ? "s" : "p"}-${index}`, 256, (c, s) => paintCandyZone(c, s, sticky, index + (sticky ? 100 : 0)));
}
function drawCandyZones(ctx: CanvasRenderingContext2D, candy: NonNullable<FlockModel["cfg"]["candy"]>, x0: number, x1: number, y0: number, y1: number) {
  const draw = (zones: [number, number, number][], sticky: boolean) => {
    for (let i = 0; i < zones.length; i++) {
      const [x, y, r] = zones[i];
      if (x + r < x0 || x - r > x1 || y + r < y0 || y - r > y1) continue;
      ctx.drawImage(candyZoneSprite(sticky, i), x - r, y - r, r * 2, r * 2);
    }
  };
  draw(candy.p, false);
  draw(candy.s, true);
}

/** «Зимовий мороз»: каток під ногами; мережа тріщин проступає з рівнем власних клітин (0..1) і трохи тремтить, коли лід ось-ось піддасться. */
function drawIceRink(ctx: CanvasRenderingContext2D, m: FlockModel, x0: number, x1: number, y0: number, y1: number, time: number) {
  const ice = m.cfg.ice;
  if (!ice) return;
  const R = ice.r + 24;
  if (ice.x + R < x0 || ice.x - R > x1 || ice.y + R < y0 || ice.y - R > y1) return;
  const size = R * 2;
  ctx.drawImage(sprite("ice-rink", 512, (c, s) => paintIceRink(c, s)), ice.x - R, ice.y - R, size, size);
  const lvl = m.iceLevel;
  if (lvl > 0.02) {
    const shake = lvl > 0.75 ? Math.sin(time * 38) * (lvl - 0.75) * 10 : 0;
    ctx.globalAlpha = Math.min(1, lvl * 1.1);
    ctx.drawImage(sprite("ice-cracks", 512, (c, s) => paintIceCracks(c, s)), ice.x - R + shake, ice.y - R, size, size);
    ctx.globalAlpha = 1;
  }
}

const CANDY_LINGER_MS = 900;
const RIVER_EXTRA = 420;
const CANDY_FALL_H = 1.9;

/**
 * «Цукерковий дощ»: на землі підсвічене коло удару (пульсує швидше, чим ближче удар) і тонке коло ударної хвилі;
 * цукерка спочатку велика й прозора «у небі», до удару стискається до розміру на землі; після удару - хвиля й цукерка, що тане.
 */
function drawCandyRain(ctx: CanvasRenderingContext2D, m: FlockModel, time: number, x0: number, x1: number, y0: number, y1: number) {
  const rain = m.cfg.candy?.rain;
  if (!rain || m.candies.size === 0) return;
  const R = rain.r;
  for (const [id, k] of m.candies) {
    const t = m.localNow - k.t0;
    if (t > k.fall + CANDY_LINGER_MS) {
      m.candies.delete(id);
      continue;
    }
    const reach = rain.br + R;
    if (k.x < x0 - reach || k.x > x1 + reach || k.y < y0 - reach || k.y > y1 + reach) continue;
    const p = Math.min(1, Math.max(0, t / k.fall));
    if (t < k.fall) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (5 + 10 * p));
      // зона удару: рожеве сяйво й пунктирне коло; коло ударної хвилі - тонке
      ctx.globalAlpha = 0.28 + 0.3 * p + 0.12 * pulse;
      ctx.fillStyle = "#ff6fa0";
      ctx.beginPath();
      ctx.arc(k.x, k.y, R * 1.15, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.55 + 0.4 * pulse;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.setLineDash([22, 16]);
      ctx.lineDashOffset = -time * 40;
      ctx.beginPath();
      ctx.arc(k.x, k.y, R * 1.15, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.2 + 0.15 * p;
      ctx.strokeStyle = "#ff3d7f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(k.x, k.y, rain.br, 0, TAU);
      ctx.stroke();
      // цукерка: з «неба» (більша, прозоріша) до землі
      const ease = p * p;
      const sc = 1 + CANDY_FALL_H * (1 - ease);
      const sz = R * 3.2 * sc;
      ctx.globalAlpha = Math.min(1, p * 3);
      ctx.drawImage(sprite(`candy-giant-${id % 4}`, 256, (c, s) => paintGiantCandy(c, s, id % 4)), k.x - sz / 2, k.y - sz / 2 - (1 - ease) * R * 3, sz, sz);
    } else {
      const q = (t - k.fall) / CANDY_LINGER_MS;
      // хвиля удару
      const wr = rain.br * (1 - (1 - Math.min(1, q * 1.6)) ** 2);
      ctx.globalAlpha = Math.max(0, 0.8 * (1 - q));
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 14 * (1 - q) + 2;
      ctx.beginPath();
      ctx.arc(k.x, k.y, wr, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, 0.35 * (1 - q));
      ctx.fillStyle = "#ff6fa0";
      ctx.beginPath();
      ctx.arc(k.x, k.y, wr, 0, TAU);
      ctx.fill();
      // цукерка лежить і тане
      const sz = R * 3.2 * (1 + 0.12 * (1 - q));
      ctx.globalAlpha = Math.max(0, 1 - q * q);
      ctx.drawImage(sprite(`candy-giant-${id % 4}`, 256, (c, s) => paintGiantCandy(c, s, id % 4)), k.x - sz / 2, k.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  }
}

/** Шоколадна ріка: тайл хвиль, що пливе за течією, береги з глазур'ю; печеньки злегка погойдуються (лише вигляд, течії на них нема). */
function drawChocolateRiver(ctx: CanvasRenderingContext2D, rv: NonNullable<NonNullable<FlockModel["cfg"]["candy"]>["river"]>, x0: number, x1: number, y0: number, y1: number, world: number, time: number) {
  if (y1 < rv.y0 - 20 || y0 > rv.y1 + 20) return;
  // русло продовжується за край світу (загорожі нема): шоколад тече далі, туди ріка й виносить клітини
  const lo = Math.max(-RIVER_EXTRA, x0);
  const hi = Math.min(world + RIVER_EXTRA, x1);
  const h = rv.y1 - rv.y0;
  const tile = sprite("choco-tile", 256, (c) => paintChocolateTile(c));
  const pat = ctx.createPattern(tile, "repeat");
  ctx.fillStyle = "#5a3220";
  ctx.fillRect(lo, rv.y0, hi - lo, h);
  if (pat) {
    const off = (time * 38 * rv.d) % 256;
    ctx.save();
    ctx.translate(off, 0);
    ctx.fillStyle = pat;
    ctx.fillRect(lo - off, rv.y0, hi - lo, h);
    ctx.restore();
  }
  // береги: світла глазур зовні, темна смуга всередині
  for (const [y, dir] of [[rv.y0, -1], [rv.y1, 1]] as const) {
    ctx.fillStyle = "rgba(255,236,214,0.9)";
    ctx.fillRect(lo, y - (dir < 0 ? 7 : 0), hi - lo, 7);
    ctx.fillStyle = "rgba(34,14,6,0.45)";
    ctx.fillRect(lo, y - (dir < 0 ? 0 : 12), hi - lo, 12);
  }
  for (let i = 0; i < rv.c.length; i++) {
    const [x, y, r] = rv.c[i];
    if (x + r * 1.4 < x0 || x - r * 1.4 > x1) continue;
    const s = r * 2.5;
    const bob = Math.sin(time * 1.4 + i * 1.9) * 3;
    ctx.drawImage(sprite(`cookie-${i % 5}`, 256, (c, sz) => paintCookie(c, sz, i % 5)), x - s / 2, y - s / 2 + bob, s, s);
  }
}

function drawPuddles(ctx: CanvasRenderingContext2D, m: FlockModel, x0: number, x1: number, y0: number, y1: number) {
  const rain = m.rain;
  if (!rain) return;
  const strength = m.rainStrength();
  if (strength <= 0) return;
  const img = puddleSprite();
  // пока подсыхают - кромка сжимается и калюжа бледнеет
  const k = 0.6 + 0.4 * strength;
  ctx.globalAlpha = 0.35 + 0.65 * strength;
  for (const q of rain.puddles) {
    const r = q.r * k;
    if (q.x + r < x0 || q.x - r > x1 || q.y + r < y0 || q.y - r > y1) continue;
    ctx.drawImage(img, q.x - r, q.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

const RAIN_DROPS = 70;
let dropCv: HTMLCanvasElement | null = null;
function dropSprite() {
  return (dropCv ??= sprite("rain-drop", 32, (c, s) => {
    const g = c.createLinearGradient(s / 2, 0, s / 2, s);
    g.addColorStop(0, "rgba(190,215,240,0)");
    g.addColorStop(1, "rgba(200,225,250,0.85)");
    c.strokeStyle = g;
    c.lineWidth = 2;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(s * 0.35, 1);
    c.lineTo(s * 0.65, s - 1);
    c.stroke();
  }));
}
/** Затемнение всей карты и капли (экранные координаты). Капли - один спрайт, позиции считаются из времени, без аллокаций. */
function drawRainOverlay(ctx: CanvasRenderingContext2D, m: FlockModel, W: number, H: number, time: number, reduce: boolean) {
  const raining = m.isRaining();
  const strength = m.rainStrength();
  if (strength <= 0) return;
  // при начале дождя плавно темнеет, после его конца - плавно светлеет (вместе с подсыханием)
  ctx.fillStyle = `rgba(14,24,44,${(0.2 * strength).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
  if (!raining || reduce) return;
  const img = dropSprite();
  const len = Math.max(14, H * 0.035);
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < RAIN_DROPS; i++) {
    const seed = (i * 0.61803398875) % 1;
    const seed2 = (i * 0.38196601125 + 0.17) % 1;
    const speed = 0.55 + seed2 * 0.35;
    const y = (((time * speed + seed2) % 1) * (H + len)) - len;
    const x = seed * W + (y / H) * 40;
    ctx.drawImage(img, x, y, len * 0.45, len);
  }
  ctx.globalAlpha = 1;
}

/** Радиус снежка на экране игры (мировые единицы): чуть меньше самой мелкой клетки. */
const SNOW_BALL_R = 17;

/** Скільки CSS px має шрифт хмаринки фрази на екрані (розмір не залежить від масштабу камери). */
const BUBBLE_FONT_PX = 14;
/** Найбільша ширина хмаринки зі своїм текстом (CSS px). */
const BUBBLE_MAX_CSS_PX = 220;
/** Овечка, менша за стільки CSS px на екрані, фразу не показує (надто далеко). */
const BUBBLE_MIN_SHEEP_PX = 8;

export interface DrawOpts {
  /** Счётчики кадра для оверлея ?fps=1; без поля drawScene ничего не считает. */
  stats?: FrameStats;
  width: number;
  height: number;
  dpr: number;
  time: number;
  theme: Theme;
  /** Власний останній напрямок (для обличчя своєї клітини). */
  selfAngle: number;
  showNames: boolean;
  botLabel: string;
  /** Мова інтерфейсу: за нею вибираємо текст фрази. Без поля фрази не малюються. */
  phraseLang?: PhraseLang;
  /** «Ховати чужі фрази»: свою показуємо все одно. */
  hideOthersPhrases?: boolean;
  /** Авто-режим «низкое качество»: отключает чисто декоративные эффекты (снегопад, дождь, ветер); на игру не влияет. */
  lowFx?: boolean;
  /** Подпись показа смерти («Тебя съел …»); без поля - без подписи. */
  deathLabel?: string | null;
}

/** Зірки «Зорепаду»: на землі спершу тінь-мітка, потім зірка падає зверху (кешовані спрайти, без обчислень форми). */
function drawStars(ctx: CanvasRenderingContext2D, m: FlockModel, time: number, x0: number, x1: number, y0: number, y1: number) {
  for (const s of m.stars.values()) {
    const R = STAR_WORLD_R;
    if (s.x < x0 - R * 2 || s.x > x1 + R * 2 || s.y < y0 - STAR_FALL_H - R * 2 || s.y > y1 + R * 2) continue;
    const k = (m.localNow - s.t0) / s.fall;
    if (k < 1) {
      const p = Math.max(0, k);
      const sh = R * (0.55 + 0.75 * p);
      ctx.globalAlpha = 0.35 + 0.65 * p;
      ctx.drawImage(starShadowSprite(), s.x - sh * 1.15, s.y - sh * 1.15, sh * 2.3, sh * 2.3);
      const rise = STAR_FALL_H * (1 - p) * (1 - p);
      ctx.globalAlpha = Math.min(1, p * 4);
      // хвіст: короткий, вкорочується біля землі
      const tail = R * (1 + 2.4 * (1 - p));
      if (s.k === 1) {
        ctx.drawImage(lollipopSprite(), s.x - R * 1.6, s.y - rise - R * 1.6, R * 3.2, R * 3.2);
      } else {
        ctx.drawImage(starTailSprite(), s.x - R * 0.55, s.y - rise - R * 0.4 - tail, R * 1.1, tail);
        ctx.drawImage(starSprite(s.id), s.x - R * 1.6, s.y - rise - R * 1.6, R * 3.2, R * 3.2);
      }
      ctx.globalAlpha = 1;
    } else {
      const sz = R * 3.2 * (1 + Math.sin(time * 5 + s.id) * 0.06);
      ctx.drawImage(s.k === 1 ? lollipopSprite() : starSprite(s.id), s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
  }
}

export function drawScene(ctx: CanvasRenderingContext2D, m: FlockModel, o: DrawOpts) {
  const { width: W, height: H, dpr } = o;
  if (o.stats) {
    o.stats.foods = 0;
    o.stats.players = m.players.size;
    o.stats.shots = m.snowShots.size + m.snowBalls.size;
  }
  const theme = mapTheme(o.theme, m.cfg.map);
  const scale = viewScale(W, H, m.camR);
  const world = m.cfg.world;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.bgOut;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-m.camX, -m.camY);
  const halfW = W / 2 / scale;
  const halfH = H / 2 / scale;
  const x0 = m.camX - halfW;
  const x1 = m.camX + halfW;
  const y0 = m.camY - halfH;
  const y1 = m.camY + halfH;

  // «Небо»: фон і хмари-платформи замість пасовища
  const sky = m.sky;
  // «Арена»: піщане коло, стіна, трибуни й ворота замість пасовища й загорожі
  const col = m.coliseum;
  if (col) drawColiseumBack(ctx, col, { x0, y0, x1, y1 }, scale * dpr, o.time);
  if (sky) drawSkyWorld(ctx, m, sky, x0, x1, y0, y1, scale * dpr, o.time);
  // пасовище: колір + сітка-трава + пучки одним готовим патерном (тайл у кеші), а не лініями щокадру
  // «Небесні тераси»: замість пасовища - небо й острови (малює drawCastleWorld)
  const terraces = m.cfg.castle?.kind === "terraces" || m.cfg.castle?.kind === "swamp";
  // «Лабіринт»: печера замість пасовища, загорожі й межі світу (малює drawMazeWorld)
  const maze = m.maze;
  // набір гравців ще без сітки (seed з'являється з відліком): темна печера замість зеленого пасовища
  const raceWait = m.race !== null && maze === null;
  if (raceWait) {
    ctx.fillStyle = "#0c0f1e";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  // «Рождественская история»: вся статика (земля, озеро, дома, замок) из кешированных тайлов
  const valley = m.cfg.valley;
  if (valley) drawValleyGround(ctx, valley, world, { x0, y0, x1, y1 }, scale * dpr, Boolean(o.lowFx));
  else releaseValley();
  if (!sky && !col && !terraces && !maze && !raceWait && !valley) {
    ctx.fillStyle = pastureTile(ctx, theme, scale * dpr, groundOf(m.cfg.map)) ?? theme.bg;
    ctx.fillRect(0, 0, world, world);
  }
  // «Літній луг»: статичні сонячні блики поверх землі (кешований тайл, без анімації)
  if (!sky && !col && !terraces && !maze && !raceWait && groundOf(m.cfg.map) === "meadow") {
    const sun = sunlightPattern(ctx, scale * dpr);
    if (sun) {
      ctx.globalAlpha = theme.dark ? 0.55 : 1;
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, world, world);
      ctx.globalAlpha = 1;
    }
  }
  // межа світу (на «Небі» - хмарний бордюр)
  if (!sky && !col) ctx.strokeStyle = theme.dark ? "rgba(200,255,200,0.35)" : "rgba(60,100,40,0.55)";
  ctx.lineWidth = 6 / scale;
  if (!sky && !col && !m.cfg.treasure && !terraces && !maze && !raceWait && !valley) ctx.strokeRect(0, 0, world, world);
  // лава: річка з кешованих тайлів (одна фаза мерехтіння), береги й мости
  if (m.cfg.lava) drawLava(ctx, m.cfg.lava, x0, x1, y0, y1, o.time, scale * dpr, world);
  // «Замки»: ріка з мостами, декор, зони баз і замки
  const castleMode = Boolean(m.cfg.castle);
  if (castleMode) drawCastleWorld(ctx, m, x0, x1, y0, y1, scale * dpr, o.time);
  if (maze) drawMazeWorld(ctx, maze, x0, x1, y0, y1, scale * dpr, o.time);
  // загорожа за межею поля (кешований тайл, лише видима частина)
  if (sky) drawCloudBorder(ctx, world, x0, x1, y0, y1, scale * dpr);
  else if (!col && !m.cfg.treasure && !terraces && !maze && !raceWait && !valley) drawFence(ctx, fenceStyleOf(m.cfg.map), world, x0, x1, y0, y1, scale * dpr, m.cfg.candy?.river);
  // «Цукеркова країна»: карамельні калюжі й липка карамель лежать на землі під їжею й клітинами
  // «Острів скарбів»: вода, береги, річка, мости й декор на піску (загорожі нема: межу задає вода)
  if (m.cfg.treasure) {
    drawTreasureWorld(ctx, m.cfg.treasure, world, x0, x1, y0, y1, o.time, scale * dpr);
    drawTreasureDecor(ctx, m.cfg.treasure, x0, x1, y0, y1);
  }
  drawIceRink(ctx, m, x0, x1, y0, y1, o.time);
  if (m.cfg.candy?.river) drawChocolateRiver(ctx, m.cfg.candy.river, x0, x1, y0, y1, world, o.time);
  if (m.cfg.candy) drawCandyZones(ctx, m.cfg.candy, x0, x1, y0, y1);
  // «Снежная деревня»: глубокий снег и общие тропы лежат на земле под едой и клетками
  if (m.snow) drawSnowField(ctx, m.snow, x0, x1, y0, y1, scale);
  // «Снежный Вифлеем»: улочки и пещера с яслями лежат на земле под огоньками и клетками
  if (m.cfg.map === BETHLEHEM_MAP_ID) drawBethlehemGround(ctx, world, x0, x1, y0, y1);
  if (valley) drawValleyLive(ctx, valley, { x0, y0, x1, y1 }, m.cells.values(), (mass) => m.radiusOf(mass), o.time, m.localNow, Boolean(o.lowFx), prefersReducedMotion());
  // калюжі «Дощу» лежать на землі під їжею й клітинами
  drawPuddles(ctx, m, x0, x1, y0, y1);
  drawCircleZone(ctx, m, world, scale, o.time);

  // їжа: розмір із сервера (піврозмір x2); на віддаленій камері - не менше FOOD_MIN_PX на екрані й без погойдування
  const far = scale < FAR_SCALE;
  const fsz = Math.max(2 * (m.cfg.foodRadius ?? 8.5), FOOD_MIN_PX / scale);
  const pad = fsz * 1.8;
  const ground = groundOf(m.cfg.map);
  // на світлому небі їжа завжди «денна» (кольори не залежать від теми застосунку)
  const fd = theme.dark && !sky;
  const sprites = [foodSprite(0, fd, ground), foodSprite(1, fd, ground), foodSprite(2, fd, ground), foodSprite(3, fd, ground), foodSprite(4, fd, ground), foodSprite(5, fd, ground)];
  for (const f of m.foods.values()) {
    if (f.x < x0 - pad || f.x > x1 + pad || f.y < y0 - pad || f.y > y1 + pad) continue;
    const s = far ? fsz : fsz * (1 + Math.sin(o.time * 2 + f.id) * 0.06);
    // шерсть трохи більша за траву: це зрізана маса, її видно
    const sz = f.kind === 3 ? s * 1.5 : f.kind === 4 ? s * 1.7 : f.kind === 5 ? s * 2.2 : s;
    // «Рождественская история»: праздничные угощения (6 видов), чуть крупнее - чтобы читались на снегу и льду
    const festive = valley && f.kind < 3;
    const size = festive ? sz * 1.9 : sz;
    ctx.drawImage(festive ? valleyFoodSprite(f.kind + 3 * (f.id & 1)) : (sprites[f.kind] ?? sprites[0]), f.x - size / 2, f.y - size / 2, size, size);
    if (o.stats) o.stats.foods++;
  }
  // «Снежная деревня»: снежки на земле (подбираются касанием)
  if (m.snow) drawSnowBalls(ctx, m.snowBalls.values(), o.time, x0, x1, y0, y1, SNOW_BALL_R);
  // кинута маса
  ctx.fillStyle = theme.dark ? "#d8f09a" : "#8ab83a";
  for (const b of m.blobs.values()) {
    circle(ctx, b.x, b.y, 7);
    ctx.fill();
  }

  // бонуси: помітні, зі світінням - один готовий спрайт (свічення + диск + іконка), пульсація - масштабом
  for (const b of m.bonuses) {
    if (b.x < x0 - 80 || b.x > x1 + 80 || b.y < y0 - 80 || b.y > y1 + 80) continue;
    const pulse = 1 + Math.sin(o.time * 4 + b.id) * 0.12;
    const sz = BONUS_WORLD_SIZE * pulse;
    ctx.drawImage(bonusFullSprite(b.kind, BONUS_COLOR[b.kind] ?? "#fff", BONUS_ICON[b.kind] ?? "?", theme.dark), b.x - sz / 2, b.y - sz / 2, sz, sz);
  }

  // «Арена»: стріли на землі (зникають за ttl), у польоті (пряма за life мс) і спалахи влучань
  if (m.coliseum) {
    const nowMs = performance.now();
    const ppu = scale * dpr;
    for (const a of m.arrowItems.values()) {
      if (a.expiresAt <= nowMs) continue;
      if (a.x < x0 - 60 || a.x > x1 + 60 || a.y < y0 - 60 || a.y > y1 + 60) continue;
      const left = a.expiresAt - nowMs;
      // перед зникненням стріла блимає
      if (left < 4000 && Math.floor(nowMs / 200) % 2 === 0) continue;
      drawArrowOnGround(ctx, a.x, a.y, ((a.id * 2.399) % TAU) - Math.PI, ppu, Math.sin(o.time * 3 + a.id) * 1.5);
    }
    for (const s of m.shots.values()) {
      const el = nowMs - s.at;
      if (el >= s.life) {
        m.shots.delete(s.id);
        continue;
      }
      const t = el / 1000;
      const x = s.x0 + s.vx * t;
      const y = s.y0 + s.vy * t;
      if (x < x0 - 160 || x > x1 + 160 || y < y0 - 160 || y > y1 + 160) continue;
      drawArrowInFlight(ctx, x, y, Math.atan2(s.vy, s.vx), ppu);
    }
    for (let i = m.hitFx.length - 1; i >= 0; i--) {
      const h = m.hitFx[i];
      const k = (nowMs - h.at) / 380;
      if (k >= 1) {
        m.hitFx.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = "#fff3b0";
      ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 14 + 46 * k, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "#ff9a3c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU + 0.4;
        ctx.moveTo(h.x + Math.cos(a) * (10 + 30 * k), h.y + Math.sin(a) * (10 + 30 * k));
        ctx.lineTo(h.x + Math.cos(a) * (22 + 60 * k), h.y + Math.sin(a) * (22 + 60 * k));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // розкол вовка: вспышка 0,3 с
    for (let i = m.splitFx.length - 1; i >= 0; i--) {
      const f = m.splitFx[i];
      const k = (nowMs - f.at) / 300;
      if (k >= 1) {
        m.splitFx.splice(i, 1);
        continue;
      }
      drawSplitFx(ctx, f.x, f.y, f.r, k);
    }
  }

  // хвилі «Ножиць»: кільце, що розходиться, ножиці, що клацають, і клаптики шерсті, що розлітаються
  for (let i = m.scissorsWaves.length - 1; i >= 0; i--) {
    const w = m.scissorsWaves[i];
    const k = (m.localNow - w.t0) / SCISSORS_WAVE_MS;
    if (k >= 1) {
      m.scissorsWaves.splice(i, 1);
      continue;
    }
    if (k < 0 || w.x < x0 - w.r || w.x > x1 + w.r || w.y < y0 - w.r || w.y > y1 + w.r) continue;
    const ease = 1 - (1 - k) * (1 - k);
    const rr = w.r * ease;
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.drawImage(scissorsRingSprite(), w.x - rr, w.y - rr, rr * 2, rr * 2);
    // клацання: 3 рази відкрито-закрито за перші ~70% анімації
    const open = k < 0.7 && Math.floor(k * 6) % 2 === 0;
    const ss = Math.min(w.r * 0.7, 150) * (0.8 + 0.4 * Math.min(1, k * 4));
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    ctx.drawImage(scissorsSprite(open), w.x - ss / 2, w.y - ss / 2, ss, ss);
    // клаптики: фіксовані кути, летять до краю хвилі й гаснуть
    const tuft = foodSprite(3, theme.dark);
    const ts = Math.max(18, w.r * 0.12);
    ctx.globalAlpha = 1 - k;
    for (let j = 0; j < SCISSORS_TUFTS; j++) {
      const a = (j / SCISSORS_TUFTS) * TAU + j * 0.7;
      const d = w.r * (0.25 + 0.75 * ease) * (0.7 + 0.3 * ((j * 37) % 10) / 10);
      ctx.drawImage(tuft, w.x + Math.cos(a) * d - ts / 2, w.y + Math.sin(a) * d - ts / 2 - k * 20, ts, ts);
    }
    ctx.globalAlpha = 1;
  }

  // «Ніч»: зірки малюються пізніше - поверх темного шару (видно всім незалежно від світла)
  const night = Boolean(m.cfg.night);
  if (!night) drawStars(ctx, m, o.time, x0, x1, y0, y1);
  drawCandyRain(ctx, m, o.time, x0, x1, y0, y1);

  // клітини: малі - під кущами (масиви перевикористовуємо - без виділення памʼяті щокадру)
  VISIBLE.length = 0;
  for (const c of m.cells.values()) {
    const r = m.radiusOf(c.mass);
    if (c.x < x0 - r || c.x > x1 + r || c.y < y0 - r || c.y > y1 + r) continue;
    VISIBLE.push(c);
  }
  VISIBLE.sort(byMass);
  if (o.stats) o.stats.cells = VISIBLE.length;
  LARGEST.clear();
  for (let i = 0; i < VISIBLE.length; i++) LARGEST.set(VISIBLE[i].pid, VISIBLE[i].id); // по возрастанию массы: последняя - самая большая
  // клетка под кустом: легкая, либо целиком влезшая в более широкий куст
  const hidden = (c: RCell) => {
    if (c.mass < HIDE_UNDER_THORN_MASS) return true;
    const r = m.radiusOf(c.mass);
    for (const t of m.thorns) if (r < m.radiusOf(t.mass) && Math.hypot(c.x - t.x, c.y - t.y) < m.radiusOf(t.mass) - r * 0.5) return true;
    return false;
  };
  // вид берем у сервера (welcome.thornStyle); старый сервер без поля - по номеру карты
  const style = m.cfg.thornStyle;
  const thornKind: ThornKind = style === "cottage" ? "cottage" : style === "palm" ? "palm" : style === "night" ? "night" : style === "charred" ? "charred" : style === "fir" ? "fir" : style === "autumn" || (!style && m.cfg.map === AUTUMN_MAP_ID) ? "autumn" : "green";
  // «Сопілка пастуха»: хвилі, ноти й лінії до притягнутих лежать на землі під клітинами
  drawPipeEffects(ctx, m, VISIBLE, o.time, scale, prefersReducedMotion());
  const drawnUnder: boolean[] = [];
  if (castleMode) drawTeamRings(ctx, m, VISIBLE, scale);
  const myTeam = m.myTeam();
  // «Рождественская история»: декор позади овечек (стоящий перед ними - после)
  if (valley) drawValleyObjects(ctx, valley, { x0, y0, x1, y1 }, VISIBLE, (mass) => m.radiusOf(mass), o.time, false, Boolean(o.lowFx), prefersReducedMotion());
  for (let i = 0; i < VISIBLE.length; i++) {
    // у «Замках» свої й союзники малюються поверх кущів (від ворогів ховає сервер)
    drawnUnder[i] = hidden(VISIBLE[i]) && !(castleMode && m.teams.get(VISIBLE[i].pid) === myTeam);
    if (drawnUnder[i]) drawCell(ctx, m, VISIBLE[i], o, scale);
  }
  const jelly = style === "jelly";
  for (const t of m.thorns) {
    const tr = m.radiusOf(t.mass);
    if (t.x < x0 - tr || t.x > x1 + tr || t.y < y0 - tr || t.y > y1 + tr) continue;
    // «Рождественская история»: укрытия - ели из атласа карты
    if (m.cfg.valley) {
      drawValleyBush(ctx, t.x, t.y, tr, t.id, prefersReducedMotion() ? 0 : o.time);
      continue;
    }
    const sz = (tr / THORN_SPRITE_FILL) * 1.0;
    // мармеладні зарості: колір за id куща (детерміновано), решта карт - один вид на карту
    const kindOf: ThornKind = jelly ? JELLY_KINDS[t.id % JELLY_KINDS.length] : thornKind;
    if (far) {
      ctx.drawImage(thornSprite(kindOf), t.x - sz, t.y - sz, sz * 2, sz * 2);
      continue;
    }
    ctx.save();
    ctx.translate(t.x, t.y);
    // домики стоят неподвижно, кусты покачиваются
    if (kindOf !== "cottage") ctx.rotate(Math.sin(o.time * 0.8 + t.x) * 0.04);
    ctx.drawImage(thornSprite(kindOf), -sz, -sz, sz * 2, sz * 2);
    ctx.restore();
  }
  for (let i = 0; i < VISIBLE.length; i++) if (!drawnUnder[i]) drawCell(ctx, m, VISIBLE[i], o, scale);
  if (valley) drawValleyObjects(ctx, valley, { x0, y0, x1, y1 }, VISIBLE, (mass) => m.radiusOf(mass), o.time, true, Boolean(o.lowFx), prefersReducedMotion());
  // «Снежная деревня»: дымок из труб, снежки в полёте и брызги попаданий поверх клеток
  if (m.cfg.castle?.fight) {
    drawSnowShots(ctx, m.snowShots.values(), m.localNow, SNOW_BALL_R);
    drawSnowFx(ctx, m.snowFx, m.localNow, SNOW_BALL_R);
    while (m.snowFx.length && m.localNow - m.snowFx[0].at > SNOW_FX_MS) m.snowFx.shift();
  }
  if (m.snow) {
    drawCottageSmoke(ctx, m.thorns, (mass) => m.radiusOf(mass), o.time, x0, x1, y0, y1);
    drawSnowShots(ctx, m.snowShots.values(), m.localNow, SNOW_BALL_R);
    drawSnowFx(ctx, m.snowFx, m.localNow, SNOW_BALL_R);
    while (m.snowFx.length && m.localNow - m.snowFx[0].at > SNOW_FX_MS) m.snowFx.shift();
  }
  if (castleMode) {
    drawTeamMarkers(ctx, m, VISIBLE, scale, o.time);
    drawFallWarning(ctx, m, scale, o.time);
  }
  // «Лабіринт»: мигаючий контур захисту після відродження; з'їдені клітини розчиняються
  if (maze) {
    const nowMs = m.localNow;
    for (const c of VISIBLE) {
      const until = maze.protectedUntil.get(c.pid);
      if (until !== undefined && until > nowMs) drawMazeShield(ctx, c.x, c.y, m.radiusOf(c.mass), o.time, scale);
    }
    for (const [pid, t0] of maze.dissolving) {
      const age = nowMs - t0;
      if (age > maze.extras.dissolveMs) {
        maze.dissolving.delete(pid);
        continue;
      }
      const meta = m.lastOwn && pid === m.cfg.pid ? m.lastOwn : null;
      if (meta) drawMazeDissolve(ctx, meta.x, meta.y, meta.r, age, maze.extras.dissolveMs);
    }
  }

  // клітини, що тануть (з'їдені)
  for (const d of m.dying) {
    const meta = m.players.get(d.pid);
    const r = m.radiusOf(d.mass) * Math.max(0, d.life);
    if (r > 0.5) drawCreatureCached(ctx, meta?.skin ?? 0, d.x, d.y, r, 0, 0, 0, scale, dpr);
  }

  // імена поверх усього: готові спрайти (з обводкою й значком бота), цифри маси - з атласу
  if (o.showNames && castleMode) drawTeamNames(ctx, m, VISIBLE, scale, dpr);
  if (o.showNames && !castleMode) {
    for (let i = 0; i < VISIBLE.length; i++) {
      const c = VISIBLE[i];
      const r = m.radiusOf(c.mass);
      const friend = m.friends.has(c.pid);
      if (friend) drawFriendRing(ctx, c.x, c.y, r, scale, o.time);
      const meta = m.players.get(c.pid);
      if (r * scale < 16 || !meta) continue;
      const size = Math.max(11 / scale, Math.min(r * 0.42, 26));
      const boss = isBossSkin(meta.skin);
      const spr = nameSprite(boss ? `👑 ${meta.name}` : friend ? `♥ ${meta.name}` : meta.name, meta.bot && meta.skin !== MONSTER_SKIN, size * scale * dpr, theme, boss);
      const f = size / spr.px;
      const ty = c.y - r * 0.05;
      ctx.drawImage(spr.cv, c.x - spr.centerX * f, ty - (spr.cv.height * f) / 2, spr.cv.width * f, spr.cv.height * f);
      if (!castleMode && r * scale > 38 && c.pid === m.cfg.pid) drawDigits(ctx, c.mass, c.x, ty + size * 0.95, size * 0.62, scale, dpr, theme);
    }
  }
  if (o.phraseLang && m.phrases.size) drawPhrases(ctx, m, o, theme, scale);
  // лава: спалахи «згоріла» й попередження біля своїх клітин
  if (m.cfg.lava) {
    drawBurns(ctx, m.lavaBurns, m.localNow, x0, x1, y0, y1);
    for (let i = 0; i < VISIBLE.length; i++) {
      const c = VISIBLE[i];
      if (c.pid !== m.cfg.pid) continue;
      const r = m.radiusOf(c.mass);
      if (lavaDistance(m.cfg.lava, c.x, c.y) < r * 2) drawLavaWarning(ctx, c.x, c.y, r, o.time, scale);
    }
  }
  // «Острів скарбів»: плавник акули біля кожної клітини у воді й червоне кільце біля води у своїх клітин
  if (m.cfg.treasure && m.cfg.treasure.shark > 0) {
    const tr = m.cfg.treasure;
    for (let i = 0; i < VISIBLE.length; i++) {
      const c = VISIBLE[i];
      const r = m.radiusOf(c.mass);
      if (twInWater(tr, c.x, c.y)) drawSharkFin(ctx, c.x, c.y, r, c.id, o.time);
      else if (c.pid === m.cfg.pid && twDistanceToWater(tr, c.x, c.y) < r * 2) drawWaterWarning(ctx, c.x, c.y, r, o.time, scale);
    }
  }
  // показ смерті: овечка гине в мировых координатах поверх сцены
  if (m.death) drawDeath(ctx, m, m.death, m.localNow, scale, dpr, o.deathLabel ?? null, foodSprite(3, false));
  // «Небо»: падіння клітин і кільце-попередження біля просвіту
  if (m.sky) {
    drawFalls(ctx, m.falls, m.localNow, x0, x1, y0, y1);
    if (m.selfVoidMs > 120) {
      const own = m.ownCells();
      for (const c of own) drawVoidRing(ctx, c.x, c.y, m.radiusOf(c.mass), Math.min(1, m.selfVoidMs / m.sky.graceMs), o.time, scale);
    }
  }
  ctx.restore();
  if (m.sky) drawVoidVignette(ctx, W, H, Math.min(1, m.selfVoidMs / m.sky.graceMs));
  if (night) {
    // темний шар зі світлом гравця; зірки, ореол «Вожака» й світлячки - поверх нього (у світових координатах)
    const reduce = prefersReducedMotion();
    drawDarkness(ctx, m, W, H, scale, reduce);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(scale, scale);
    ctx.translate(-m.camX, -m.camY);
    drawStars(ctx, m, o.time, x0, x1, y0, y1);
    if (m.cfg.map === BETHLEHEM_MAP_ID) drawBethlehemTop(ctx, m, x0, x1, y0, y1, o.time, reduce);
    drawNightTop(ctx, m, VISIBLE, scale, o.time, reduce, (pid) => isBossSkin(m.players.get(pid)?.skin ?? -1), (c) => drawCell(ctx, m, c, o, scale));
    ctx.restore();
  }
  if (m.friendPings.size && !maze) drawFriendArrows(ctx, m, W, H, scale, o.time);
  if (castleMode) drawCastleScreenArrows(ctx, m, W, H, scale, o.time);
  if (maze) drawMazeFinishArrow(ctx, maze, W, H, scale, m.camX, m.camY, o.time);
  if (valley) drawValleySky(ctx, W, H, o.time, Boolean(o.lowFx), prefersReducedMotion());
  if (!o.lowFx) {
    drawRainOverlay(ctx, m, W, H, o.time, prefersReducedMotion());
    drawWindOverlay(ctx, m, W, H, o.time, prefersReducedMotion());
    // «Снежная деревня»: падающий снег (только картинка)
    if (m.snow && !prefersReducedMotion()) drawSnowfall(ctx, W, H, o.time);
  }
  // червоне світіння біля краю екрана, коли гравець наближається до лави
  if (m.cfg.lava) {
    let near = Infinity;
    for (const c of m.cells.values()) if (c.pid === m.cfg.pid) near = Math.min(near, lavaDistance(m.cfg.lava, c.x, c.y) - m.radiusOf(c.mass));
    drawLavaGlow(ctx, W, H, m.cfg.lava, m.camY, near, o.time);
  }
  // «Острів скарбів»: червоне сяйво по краях екрана, коли своя клітина біля води
  if (m.cfg.treasure && m.cfg.treasure.shark > 0) {
    let near = Infinity;
    for (const c of m.cells.values()) if (c.pid === m.cfg.pid) near = Math.min(near, twDistanceToWater(m.cfg.treasure, c.x, c.y) - m.radiusOf(c.mass));
    drawWaterGlow(ctx, W, H, near < 450 ? 1 - Math.max(0, near) / 450 : 0, o.time);
  }
  // плавное затемнение перед карточкой итогов
  if (m.death) drawDeathDim(ctx, W, H, deathDim(m.death, m.localNow));
}

/** Хмаринки фраз над найбільшою клітиною гравця, поверх імен: готовий спрайт, розмір на екрані ~сталий, останні секунди тануть. */
function drawPhrases(ctx: CanvasRenderingContext2D, m: FlockModel, o: DrawOpts, theme: Theme, scale: number) {
  const lang = o.phraseLang as PhraseLang;
  for (const [pid, ph] of m.phrases) {
    const left = ph.end - m.localNow;
    if (left <= 0) {
      m.phrases.delete(pid);
      continue;
    }
    if (o.hideOthersPhrases && pid !== m.cfg.pid) continue;
    const cell = m.cells.get(LARGEST.get(pid) ?? -1);
    if (!cell) continue;
    const r = m.radiusOf(cell.mass);
    if (r * scale < BUBBLE_MIN_SHEEP_PX) continue;
    const def = ph.text === undefined ? phraseById(ph.id) : undefined;
    if (ph.text === undefined && !def) continue;
    // великі овечки зблизька - трохи більша хмаринка; здалеку розмір на екрані не падає нижче базового
    const k = 1 + Math.min(0.4, (r * scale) / 500);
    // хмаринка не ширша ~220 px: ширина тексту в «em» = 220/шрифт мінус поля
    const maxEm = BUBBLE_MAX_CSS_PX / (BUBBLE_FONT_PX * k) - 1.4;
    const spr = phraseBubbleSprite(ph.text === undefined ? ph.id : 0, lang, ph.text ?? def!.text[lang], BUBBLE_FONT_PX * k * o.dpr, theme, maxEm);
    // спрайт намальовано під шрифт ≈ BUBBLE_FONT_PX·k CSS px (з округленням до "відра"): світових одиниць на px спрайта
    const wScale = (BUBBLE_FONT_PX * k) / (scale * spr.px);
    ctx.globalAlpha = left < PHRASE_FADE_MS ? Math.max(0, left / PHRASE_FADE_MS) : 1;
    ctx.drawImage(spr.cv, cell.x - spr.tipX * wScale, cell.y - r * 0.92 - spr.tipY * wScale, spr.cv.width * wScale, spr.cv.height * wScale);
  }
  ctx.globalAlpha = 1;
}

function drawCell(ctx: CanvasRenderingContext2D, m: FlockModel, c: RCell, o: DrawOpts, scale: number) {
  const meta = m.players.get(c.pid);
  const r = m.radiusOf(c.mass);
  const own = c.pid === m.cfg.pid;
  // напрямок мордочки: власна - за вводом, інші - за зсувом до цілі
  let ang = own ? o.selfAngle : Math.atan2(c.vy, c.vx);
  if (!own && c.speed < 8) ang = ((c.id * 2.399) % (Math.PI * 2)) - Math.PI;
  const wobble = Math.min(1, c.speed / 140 + (own ? 0.15 : 0.1));
  const ghost = (c.fx & FX_GHOST) !== 0;
  const paused = (c.fx & FX_PAUSED) !== 0;
  if (ghost) ctx.globalAlpha = 0.45;
  if (paused) ctx.globalAlpha = 0.42;
  // «Прискорення» (кнопка) і бонус «Прискорення»: однаковий світлий слід за клітиною (своя - за передбаченням, чужі - за бітом від сервера); без сліду при «зменшити рух»
  if (((own && m.sprintActive) || (c.fx & (FX_SPRINT | FX_SPEED)) !== 0) && !prefersReducedMotion()) drawSprintTrail(ctx, c.x, c.y, r, ang);
  // «Небо»: тінь і змах крилець під клітиною, що летить
  if (m.sky && (own ? m.hasEffect("wings") : m.sky.wings.has(c.pid))) {
    const left = own ? (m.effects.find((e) => e.kind === "wings")?.remainingMs ?? 99999) : 99999;
    drawWings(ctx, c.x, c.y, r, ang, o.time, scale, o.dpr, left < 2000);
  }
  const artifact = meta?.artifact && LARGEST.get(c.pid) === c.id ? meta.artifact : 0;
  drawCreatureCached(ctx, meta?.skin ?? 0, c.x, c.y, r, ang, c.phase, wobble, scale, o.dpr, o.time, artifact);
  if ((c.fx & FX_FROZEN) !== 0) {
    // лід: холодна заливка, світла кромка й зовнішнє «сяйво» - видно здалеку
    ctx.fillStyle = "rgba(150,222,255,0.58)";
    circle(ctx, c.x, c.y, r);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = r * 0.07;
    ctx.stroke();
    ctx.strokeStyle = "rgba(120,205,255,0.55)";
    ctx.lineWidth = Math.max(2 / scale, r * 0.09);
    circle(ctx, c.x, c.y, r * 1.14);
    ctx.stroke();
    // власна заморожена клітина: секунди до кінця заморозки просто на овечці
    if (own) {
      const left = m.effects.find((e) => e.kind === "freeze")?.remainingMs ?? 0;
      if (left > 0) drawDigits(ctx, Math.ceil(left / 1000), c.x, c.y, Math.max(r * 0.7, 18 / scale), scale, o.dpr, o.theme);
    }
  }
  if ((c.fx & FX_SHIELD) !== 0) {
    const pulse = 1 + Math.sin(o.time * 6) * 0.03;
    ctx.strokeStyle = "rgba(92,184,255,0.9)";
    ctx.lineWidth = Math.max(2 / scale, r * 0.07);
    circle(ctx, c.x, c.y, r * 1.12 * pulse);
    ctx.stroke();
    ctx.fillStyle = "rgba(92,184,255,0.14)";
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (paused) drawPauseBadge(ctx, m, c, r, o, scale);
}

/** Іконка паузи й таймер над овечкою, що чекає на повернення гравця. */
function drawPauseBadge(ctx: CanvasRenderingContext2D, m: FlockModel, c: RCell, r: number, o: DrawOpts, scale: number) {
  const left = m.pauseLeftMs(c.pid);
  const size = Math.max(r * 0.55, 13 / scale);
  const cy = c.y - r - size * 0.9;
  ctx.fillStyle = o.theme.dark ? "rgba(20,32,26,0.85)" : "rgba(255,255,255,0.9)";
  circle(ctx, c.x, cy, size);
  ctx.fill();
  ctx.fillStyle = o.theme.dark ? "#f4fff0" : "#2a4a2a";
  const bw = size * 0.22;
  const bh = size * 0.8;
  ctx.fillRect(c.x - bw * 1.45, cy - bh / 2, bw, bh);
  ctx.fillRect(c.x + bw * 0.45, cy - bh / 2, bw, bh);
  if (left > 0) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${size * 0.95}px system-ui, sans-serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = o.theme.nameStroke;
    ctx.fillStyle = o.theme.nameFill;
    const txt = `${Math.ceil(left / 1000)}`;
    ctx.strokeText(txt, c.x, cy - size * 1.5);
    ctx.fillText(txt, c.x, cy - size * 1.5);
  }
}

const FRIEND_COLOR = "#3fd17a";

/** Тонкое зелёное кольцо вокруг овечки друга (видно и поверх кустов/скинов, не меняет размер клетки). */
function drawFriendRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, scale: number, time: number) {
  const pulse = prefersReducedMotion() ? 0 : Math.sin(time * 3) * 0.02;
  ctx.save();
  ctx.lineWidth = Math.max(2 / scale, r * 0.07);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(x, y, r * (1.1 + pulse) + ctx.lineWidth, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = FRIEND_COLOR;
  ctx.beginPath();
  ctx.arc(x, y, r * (1.1 + pulse), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Стрелка к другу, который написал «Я тут»: у края экрана в сторону друга, с именем. Позицию берём живую (клетка в зоне
 * видимости) или с мини-карты. Когда друг уже на экране - стрелка не нужна (над ним и так облачко и кольцо); в «Ночи» позиций нет.
 * Последние секунды тает; по истечении записи убираются.
 */
function drawFriendArrows(ctx: CanvasRenderingContext2D, m: FlockModel, W: number, H: number, scale: number, time: number) {
  const pad = 44;
  for (const [pid, ping] of m.friendPings) {
    const left = ping.end - m.localNow;
    if (left <= 0) {
      m.friendPings.delete(pid);
      continue;
    }
    const pos = m.friendPosition(pid);
    if (!pos) continue;
    const sx = W / 2 + (pos.x - m.camX) * scale;
    const sy = H / 2 + (pos.y - m.camY) * scale;
    if (sx > pad && sx < W - pad && sy > pad && sy < H - pad) continue;
    const ang = Math.atan2(pos.y - m.camY, pos.x - m.camX);
    // точка на краю экрана по лучу из центра (а не просто зажатые координаты: стрелка смотрит точно на друга)
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const t = Math.min(dx === 0 ? Infinity : (W / 2 - pad) / Math.abs(dx), dy === 0 ? Infinity : (H / 2 - pad) / Math.abs(dy));
    const ex = W / 2 + dx * t;
    const ey = H / 2 + dy * t;
    const bob = prefersReducedMotion() ? 0 : Math.sin(time * 6) * 3;
    ctx.save();
    ctx.globalAlpha = Math.min(1, left / 2000);
    ctx.translate(ex, ey);
    ctx.save();
    ctx.rotate(ang);
    ctx.translate(bob, 0);
    ctx.fillStyle = FRIEND_COLOR;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
    // подпись внутрь экрана от стрелки: «♥ имя»
    ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.fillStyle = "#fff";
    const label = `♥ ${ping.name}`;
    const lw = ctx.measureText(label).width;
    const lx = Math.max(-ex + 6, Math.min(W - ex - lw - 6, -lw / 2 - dx * (lw / 2 + 22)));
    const ly = -dy * 26;
    ctx.strokeText(label, lx, ly);
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }
}

/** Мінікарта: світ у квадраті `size` px; гравці - точки за масою, ти - з обідком. */
export function drawMinimap(ctx: CanvasRenderingContext2D, m: FlockModel, size: number, dpr: number, baseTheme: Theme) {
  const theme = mapTheme(baseTheme, m.cfg.map);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  // «Цукеркова країна»: світла рожево-кремова мініатюра на обидві теми застосунку
  ctx.fillStyle = m.cfg.map === CANDY_MAP_ID ? "rgba(255,230,238,0.86)" : theme.dark ? "rgba(18,34,24,0.72)" : "rgba(235,248,225,0.78)";
  ctx.fillRect(0, 0, size, size);
  // «Лабіринт»: лише свої відвідані клітини, фініш і своя позиція; інших учасників не показуємо взагалі
  if (m.maze) {
    drawMazeMinimap(ctx, m.maze, size, m.camX, m.camY);
    return;
  }
  if (m.cfg.lava) drawLavaMinimap(ctx, m.cfg.lava, m.cfg.world, size);
  if (m.sky) drawSkyMinimap(ctx, m, m.sky, size);
  if (m.coliseum) drawColiseumMinimap(ctx, m.coliseum, m.cfg.world, size);
  const k = size / 256;
  if (m.cfg.ice) drawIceMinimap(ctx, m.cfg.ice, size, m.cfg.world);
  if (m.cfg.valley) drawValleyMinimap(ctx, m.cfg.valley, size, m.cfg.world);
  if (m.cfg.treasure) drawTreasureMinimap(ctx, m.cfg.treasure, size, m.cfg.world);
  if (m.cfg.map === BETHLEHEM_MAP_ID) drawBethlehemMinimap(ctx, size, m.cfg.world);
  if (m.snow) drawSnowMinimap(ctx, m.thorns, (mass) => m.radiusOf(mass), size, m.cfg.world);
  if (m.cfg.candy?.river) drawRiverMinimap(ctx, m.cfg.candy.river, size, m.cfg.world);
  if (m.cfg.candy || m.cfg.map === CANDY_MAP_ID) drawCandyMinimap(ctx, m.cfg.candy, m.thorns, (mass) => m.radiusOf(mass), size, m.cfg.world);
  let boss: (typeof m.board.map)[number] | null = null;
  let friendDots: (typeof m.board.map)[number][] | null = null;
  if (m.cfg.castle) drawCastleMinimap(ctx, m, size);
  for (const p of m.cfg.castle || m.cfg.night ? [] : m.board.map) {
    const own = p.pid === m.cfg.pid;
    if (own) continue; // свою точку малюємо нижче з живих координат, а не з 1-секундного знімка
    if (m.friends.has(p.pid)) {
      (friendDots ??= []).push(p); // друзей рисуем поверх остальных своим цветом
      continue;
    }
    const meta = m.players.get(p.pid);
    if (meta && isBossSkin(meta.skin)) {
      boss = p; // Вожака рисуем последним и крупнее, чтобы он не терялся среди ботов
      continue;
    }
    const r = Math.max(1.6, Math.min(6, p.size / 14));
    ctx.fillStyle = meta?.bot ? "rgba(120,130,125,0.8)" : "rgba(235,120,120,0.9)";
    circle(ctx, p.x * k, p.y * k, r);
    ctx.fill();
  }
  if (friendDots) {
    for (const p of friendDots) {
      const fx = p.x * k;
      const fy = p.y * k;
      const pinged = m.friendPings.has(p.pid);
      if (pinged) {
        // «Я тут»: расходящееся кольцо вокруг точки друга
        const ph = (m.localNow / 900) % 1;
        ctx.strokeStyle = `rgba(63,209,122,${(1 - ph) * 0.9})`;
        ctx.lineWidth = 1.4;
        circle(ctx, fx, fy, 4 + ph * 7);
        ctx.stroke();
      }
      ctx.fillStyle = FRIEND_COLOR;
      circle(ctx, fx, fy, Math.max(3, Math.min(6.5, p.size / 14 + 1)));
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  if (boss) {
    ctx.fillStyle = BOSS_MARK_COLOR;
    circle(ctx, boss.x * k, boss.y * k, Math.max(3.4, Math.min(7.5, boss.size / 14 + 1.6)));
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  const w = m.cfg.world;
  // «Звужуване коло»: межа кола на мінікарті
  if (m.circle) {
    ctx.strokeStyle = "rgba(255,110,70,0.95)";
    ctx.lineWidth = 1.6;
    circle(ctx, (m.circle.x / w) * size, (m.circle.y / w) * size, Math.max(1, (m.circleRadius() / w) * size));
    ctx.stroke();
  }
  // загорожа: тонка рамка по периметру
  if (!m.coliseum) {
    ctx.strokeStyle = fenceMiniColor(fenceStyleOf(m.cfg.map));
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }
  ctx.fillStyle = "#ffd24a";
  circle(ctx, (m.camX / w) * size, (m.camY / w) * size, 3.4);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // рамка видимої області
  const s = size / w;
  ctx.strokeStyle = theme.dark ? "rgba(255,255,255,0.5)" : "rgba(40,70,30,0.6)";
  ctx.lineWidth = 1;
  const sa = Math.sqrt(m.aspect);
  const vw = m.camR * sa;
  const vh = m.camR / sa;
  ctx.strokeRect((m.camX - vw) * s, (m.camY - vh) * s, vw * 2 * s, vh * 2 * s);
}
