/**
 * Связка «игра -> звук»: события модели превращаются в звуки реестра, покадровый tick ведёт петли (рывок, ветер, дождь).
 * Вся логика «какой звук на какое событие» - здесь; сами синтезаторы - в flockSoundDefs.ts.
 */
import type { FlockModel, ModelSoundSink } from "./flockModel";
import { valleyIciness } from "./flockValley";
import { playFlockSound, setFlockMapMusic, type MapMusicId, setFlockSkyMusic, setFlockSoundListener, startFlockLoop, stopFlockLoop } from "./flockSound";

const FOOD_SOUND = ["eatGrass", "eatFlower", "eatFlower", "eatFlower", "rainbow"] as const;

const sink: ModelSoundSink = (kind, x, y, self, arg) => {
  const o = { x, y, self };
  switch (kind) {
    case "food":
      playFlockSound(FOOD_SOUND[Number(arg)] ?? "eatGrass", o);
      break;
    case "eatCell":
    case "eaten":
    case "split":
    case "throw":
    case "spawnBoost":
    case "freeze":
    case "pipe":
    case "starPick":
    case "scissors":
    case "burn":
    case "fall":
    case "phrase":
      playFlockSound(kind, o);
      break;
    case "starFall":
      playFlockSound("starFall", { ...o, delayMs: Number(arg) || 0 });
      break;
    case "bonus":
      // у «Ножиць» и «Сопілки» свои звуки (событие/эффект на клетке)
      if (arg === "wings") playFlockSound("wingsPick", o);
      else if (arg !== "scissors" && arg !== "pipe") playFlockSound("bonus", o);
      break;
    case "bonusEnd":
      playFlockSound(arg === "wings" ? "wingsEnd" : "bonusEnd", o);
      break;
  }
};

/** Подключает звуки к модели арены. */
export function attachFlockSounds(model: FlockModel) {
  model.sound = sink;
}

let windOn = false;
let rainLevel = 0;
let skyOn = false;
let lastFlap = 0;

/** Покадровое: слушатель (камера) и петли. Вызывать из цикла отрисовки. */
/** «Рождественская история»: тихий зимний ветер, шаги по снегу и шорох скольжения - по движению своей крупнейшей клетки. */
let valleyPos: { x: number; y: number; at: number } | null = null;
let valleyOn = false;

function stopValleySound() {
  valleyPos = null;
  if (!valleyOn) return;
  valleyOn = false;
  stopFlockLoop("snowSteps");
  stopFlockLoop("iceSlide");
  stopFlockLoop("wind");
}

function tickValleySound(model: FlockModel, now: number) {
  const valley = model.cfg.valley;
  if (!valley) return stopValleySound();
  let big: { x: number; y: number; mass: number } | null = null;
  for (const c of model.cells.values()) if (c.pid === model.cfg.pid && (!big || c.mass > big.mass)) big = c;
  if (!big) return stopValleySound();
  if (valleyPos && now - valleyPos.at < 150) return;
  const speed = valleyPos ? (Math.hypot(big.x - valleyPos.x, big.y - valleyPos.y) / (now - valleyPos.at)) * 1000 : 0;
  valleyPos = { x: big.x, y: big.y, at: now };
  valleyOn = true;
  startFlockLoop("wind", 0.35);
  const moving = speed > 30;
  const ice = valleyIciness(valley, big.x, big.y) > 0.5;
  if (moving && !ice) startFlockLoop("snowSteps", Math.min(1, speed / 180));
  else stopFlockLoop("snowSteps");
  if (moving && ice) startFlockLoop("iceSlide", Math.min(1, speed / 180));
  else stopFlockLoop("iceSlide");
}

export function tickFlockSound(model: FlockModel, now: number) {
  setFlockSoundListener(model.camX, model.camY, model.camR);

  tickValleySound(model, now);

  const wind = model.windStatus(now);
  const w = wind?.phase === "active";
  if (w !== windOn) {
    windOn = w;
    if (w) startFlockLoop("wind");
    else stopFlockLoop("wind");
  }

  // «Небо»: фон-хор (лише на цій карті, підпорядкований «Фоновим звукам»), вхід на карту й шелест крилець
  const sky = model.sky !== null;
  if (sky !== skyOn) {
    skyOn = sky;
    // музыка карты (melody2.mp3, ленивая загрузка; без неё - тихий синтезированный хор)
    setFlockSkyMusic(sky);
    if (sky) playFlockSound("skyEnter", { self: true });
  }
  if (sky && model.hasEffect("wings") && now - lastFlap > 420) {
    lastFlap = now;
    playFlockSound("wingsFlap", { self: true });
  }

  // музыка обычных карт (castles, «Небо» и остальные - без файла); номера карт - как в flockMaps.ts
  const mapId = model.cfg.map ?? 0;
  const mapMusic: MapMusicId | null = model.race
    ? "mazeMelody"
    : model.cfg.treasure
      ? "treasureMelody"
      : mapId === 15
        ? "xmasMelody" // «Снежки» (командная карта): рождественская музыка
        : model.sky !== null || model.cfg.castle
        ? null
        : mapId === 0
          ? "meadowMelody"
          : mapId === 1
            ? "groveMelody"
            : mapId === 2
              ? "frostMelody"
              : mapId === 8
                ? "candyMelody"
                : mapId === 13
                  ? "xmasMelody"
                  : mapId === 14
                    ? "bethlehemMelody"
                    : model.cfg.valley
                      ? "xmasMelody"
                      : null;
  setFlockMapMusic(mapMusic);

  const rain = Math.round(model.rainStrength(now) * 5) / 5;
  if (rain !== rainLevel) {
    rainLevel = rain;
    if (rain > 0) startFlockLoop("rain", rain);
    else stopFlockLoop("rain");
  }
}

/** Игра закрылась/окончилась: сбрасываем петли. */
export function resetFlockSoundLoops() {
  windOn = false;
  rainLevel = 0;
  skyOn = false;
  setFlockSkyMusic(false);
  setFlockMapMusic(null);
  stopValleySound();
  stopFlockLoop("wind");
  stopFlockLoop("rain");
}
