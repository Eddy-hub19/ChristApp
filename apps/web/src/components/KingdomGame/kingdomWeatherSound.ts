import { forestNear, spatialMix } from "./kingdomAmbience";
import { DRIPS } from "./kingdomMine";
import { ENTRANCE_PUDDLES } from "./kingdomMountain";
import { loadClip, synthBus, trackAmbientSource } from "./kingdomSound";
import { rainStrength, skyCover } from "./kingdomWeather";
import type { KingdomWorld } from "./kingdomWorld";

/** Петли погоды: файл и длина периода, с. Записи и лицензии - в public/kingdom/audio/CREDITS.txt. */
const LOOPS = {
  light: ["rain-light", 20],
  heavy: ["rain-heavy", 18],
  leaves: ["rain-leaves", 18],
  roof: ["rain-roof", 12],
  wind: ["wind-gusts", 20],
} as const;
type Layer = keyof typeof LOOPS;
/** Запас перед петлёй в файле: поглощает задержку MP3-кодера, поэтому шва не слышно ни в одном браузере. */
const LOOP_START = 0.15;

const THUNDER_DELAY = [690, 950, 1260];
const THUNDERS = 4;
const SPLASHES = 4;
const SPLASH_GAP_MS = 340;
const SILENT = 0.005;
/** Неслышимый слой держим столько и освобождаем. */
const RELEASE_MS = 3000;
const RETRY_MS = 8000;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};

/** Громкость слоёв по силе дождя, облачности, близости деревьев и тому, под крышей ли слушатель. */
export function weatherMix(rain: number, cover: number, treeDistance: number, indoors: boolean): Record<Layer, number> {
  const wet = clamp(rain / 0.5);
  const downpour = ease((rain - 0.55) / 0.45);
  return {
    light: 0.75 * wet * (1 - 0.6 * downpour),
    heavy: 0.7 * downpour,
    leaves: indoors ? 0 : 0.6 * wet * clamp(1 - treeDistance / 330),
    roof: indoors ? 0.55 * wet : 0,
    wind: 0.55 * clamp(cover / 0.22) ** 2,
  };
}

/** Нарисованные лужи: у входа в шахту и под капелью внутри неё. */
export function inPuddle(x: number, y: number) {
  return [...ENTRANCE_PUDDLES, ...DRIPS].some(([px, py, rx]) => Math.hypot(x - px, y - py) <= rx + 8);
}

/** Случайный номер, не совпадающий с прошлым. */
const another = (count: number, last: number) => (last < 0 ? Math.floor(Math.random() * count) : (last + 1 + Math.floor(Math.random() * (count - 1))) % count);

type Bed = { source?: AudioBufferSourceNode; gain?: GainNode; loading?: boolean; retryAt: number; quietAt?: number };
/** Всё «уличное» идёт через общий фильтр: в помещении оно плавно глохнет. */
type Outside = { c: BaseAudioContext; gain: GainNode; muffle: BiquadFilterNode };

export class WeatherSound {
  private beds = new Map<Layer, Bed>();
  private shots = new Set<AudioBufferSourceNode>();
  private outside?: Outside;
  private heard = -Infinity;
  private world?: KingdomWorld;
  private thunderLast = -1;
  private splashLast = -1;
  private splashAt: number[] = [];
  private warmed = false;

  update(world: KingdomWorld, now: number) {
    if (this.world !== world) {
      this.dispose();
      this.world = world;
      this.heard = -Infinity;
    }
    const me = world.me;
    if (!me?.online) {
      this.dispose();
      return;
    }
    this.splash(world, now);

    const bus = synthBus("ambient");
    if (!bus) {
      this.dispose();
      return;
    }
    const { c } = bus;
    if (this.outside && this.outside.c !== c) this.dispose();
    const clock = world.clockMs(now);
    // зимой ни дождя, ни грома
    const winter = world.winter.on("look");
    const rain = winter ? 0 : rainStrength(world.weather, clock);
    const indoors = world.myZone >= 0;

    if (!this.outside) {
      const gain = c.createGain(), muffle = c.createBiquadFilter();
      muffle.type = "lowpass";
      muffle.Q.value = 0.3;
      muffle.frequency.value = indoors ? 500 : 18000;
      gain.gain.value = indoors ? 0.18 : 1;
      muffle.connect(gain).connect(bus.out);
      this.outside = { c, gain, muffle };
    }
    this.outside.muffle.frequency.setTargetAtTime(indoors ? 500 : 18000, c.currentTime, 0.35);
    this.outside.gain.gain.setTargetAtTime(indoors ? 0.18 : 1, c.currentTime, 0.45);

    const tree = indoors ? undefined : forestNear(world, me);
    const mix = weatherMix(rain > 0.008 ? rain : 0, skyCover(world.weather, clock), tree ? Math.hypot(tree.x - me.x, tree.y - me.y) : Infinity, indoors);
    for (const layer of Object.keys(LOOPS) as Layer[]) {
      this.bed(layer, mix[layer], now, c, layer === "roof" ? bus.out : this.outside.muffle);
    }

    // раскаты декодируем заранее, чтобы первый гром не опоздал за молнией
    if (rain > 0.7 && !this.warmed) {
      this.warmed = true;
      for (let i = 1; i <= THUNDERS; i++) void loadClip(`weather/thunder${i}`);
    }
    const variant = world.thunderVariant;
    const age = clock - world.lightningAt - (THUNDER_DELAY[variant] ?? THUNDER_DELAY[0]);
    if (this.heard === world.lightningAt || age < 0) return;
    this.heard = world.lightningAt;
    if (winter || age > 850) return;
    this.thunderLast = another(THUNDERS, this.thunderLast);
    this.shot(`weather/thunder${this.thunderLast + 1}`, 0.85, 0, this.outside.muffle);
  }

  private bed(layer: Layer, target: number, now: number, c: AudioContext, out: AudioNode) {
    let bed = this.beds.get(layer);
    if (!bed) {
      if (target < SILENT) return;
      this.beds.set(layer, (bed = { retryAt: 0 }));
    }
    if (bed.gain) {
      bed.gain.gain.setTargetAtTime(target, c.currentTime, 0.7);
      if (target >= SILENT) bed.quietAt = undefined;
      else if (now - (bed.quietAt ??= now) > RELEASE_MS) {
        bed.source?.stop();
        this.beds.delete(layer);
      }
      return;
    }
    if (bed.loading || now < bed.retryAt || target < SILENT) return;
    const [file, length] = LOOPS[layer];
    const current = bed;
    current.loading = true;
    void loadClip(`weather/${file}`).then((buffer) => {
      current.loading = false;
      // пока грузили, звук выключили или вышли из игры
      if (this.beds.get(layer) !== current || out.context !== c) return;
      if (!buffer) {
        current.retryAt = now + RETRY_MS;
        return;
      }
      const source = c.createBufferSource(), gain = c.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = LOOP_START;
      source.loopEnd = LOOP_START + length;
      gain.gain.value = 0;
      source.connect(gain).connect(out);
      trackAmbientSource(source);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      // случайное место петли: слои не повторяются синхронно
      source.start(0, LOOP_START + Math.random() * length);
      current.source = source;
      current.gain = gain;
    });
  }

  private shot(file: string, volume: number, pan: number, out: AudioNode) {
    const world = this.world;
    void loadClip(file).then((buffer) => {
      const c = out.context as AudioContext;
      if (!buffer || this.world !== world || c.state !== "running") return;
      const source = c.createBufferSource(), gain = c.createGain(), panner = c.createStereoPanner();
      source.buffer = buffer;
      gain.gain.value = volume;
      panner.pan.value = pan;
      source.connect(gain).connect(panner).connect(out);
      trackAmbientSource(source);
      this.shots.add(source);
      source.onended = () => {
        this.shots.delete(source);
        source.disconnect();
        gain.disconnect();
        panner.disconnect();
      };
      source.start();
    });
  }

  private splash(world: KingdomWorld, now: number) {
    const bus = synthBus("effects"), me = world.me;
    if (!bus || !me) return;
    for (const p of world.players) {
      if (!p?.online || !p.moving || p.boat || p.flying || now - (this.splashAt[p.slot] ?? -Infinity) < SPLASH_GAP_MS || !inPuddle(p.x, p.y)) continue;
      const mix = spatialMix(me, p, 270);
      if (mix.gain < 0.02) continue;
      this.splashAt[p.slot] = now;
      this.splashLast = another(SPLASHES, this.splashLast);
      this.shot(`weather/splash${this.splashLast + 1}`, 0.6 * mix.gain, mix.pan, bus.out);
    }
  }

  dispose() {
    for (const bed of this.beds.values()) bed.source?.stop();
    this.beds.clear();
    for (const source of this.shots) source.stop();
    this.shots.clear();
    this.outside?.muffle.disconnect();
    this.outside?.gain.disconnect();
    this.outside = undefined;
    this.warmed = false;
    this.splashAt = [];
  }
}
