/**
 * Окружение и музыка вступления: свой AudioContext с тремя каналами (музыка, окружение, эффекты).
 * Голос идёт отдельно, через narration.ts. dispose() закрывает контекст - вместе с ним молкнет всё.
 */
import { soundOn, soundSettings } from "../../kingdomSound";
import type { BeatId } from "./script";

const LOOPS = {
  music: ["intro/music", "music"],
  waves: ["effects/boat", "ambient"],
  wind: ["ambient/wind", "ambient"],
  birds: ["ambient/birds1", "ambient"],
  leaves: ["ambient/leaves1", "ambient"],
  creak: ["intro/creak", "ambient"],
} as const;
type Loop = keyof typeof LOOPS;
type Bus = "music" | "ambient" | "sfx";
const CUES = ["effects/step", "effects/saw1", "effects/hammer"] as const;

type Mix = Partial<Record<Loop, number>>;
const SEA: Mix = { music: 0.3, waves: 0.55, wind: 0.3, creak: 0.3 };
const SHORE: Mix = { music: 0.24, waves: 0.14, wind: 0.1, birds: 0.4, leaves: 0.12 };
export const SCENE_MIX: Record<BeatId, Mix> = {
  sail: SEA,
  land: { music: 0.34, waves: 0.45, wind: 0.22, creak: 0.2, birds: 0.22 },
  elder: SHORE, move: SHORE, gather: SHORE, bag: SHORE, build: SHORE, sword: SHORE, buttons: SHORE,
  go: { ...SHORE, music: 0.34 },
};
/** Звуки действий кадра: [файл, первый раз с, шаг с, сколько раз, громкость]. */
const SCENE_CUES: Partial<Record<BeatId, readonly (readonly [(typeof CUES)[number], number, number, number, number])[]>> = {
  elder: [["effects/step", 1, 0.45, 9, 0.35]],
  move: [["effects/step", 0.8, 0.42, 12, 0.35]],
  build: [["effects/saw1", 1.2, 0, 1, 0.35], ["effects/hammer", 2.2, 0.7, 5, 0.4]],
};
/** Насколько тише музыка и окружение, пока звучит голос. */
const DUCK = 0.45;

export function createSoundscape() {
  const Context = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  const silent = { scene: (_: BeatId) => void _, duck: (_: boolean) => void _, dispose: () => {} };
  if (!Context || !soundOn()) return silent;
  const c = new Context();
  const settings = soundSettings();
  const bus = (level: number) => {
    const gain = c.createGain();
    gain.gain.value = level;
    gain.connect(c.destination);
    return gain;
  };
  const buses: Record<Bus, GainNode> = {
    music: bus(settings.master * Math.min(1, settings.ambient / 0.6)),
    ambient: bus(settings.master * settings.ambient),
    sfx: bus(settings.master * settings.effects),
  };
  const abort = new AbortController();
  const buffers = new Map<string, AudioBuffer>();
  const gains = new Map<Loop, GainNode>();
  const timers: ReturnType<typeof setTimeout>[] = [];
  let beat: BeatId = "sail";
  let ducked = false;
  let dead = false;

  const apply = (tau: number) => {
    for (const [loop, gain] of gains) gain.gain.setTargetAtTime((SCENE_MIX[beat][loop] ?? 0) * (ducked ? DUCK : 1), c.currentTime, tau);
  };
  const load = async (file: string) => {
    const response = await fetch(`/kingdom/audio/${file}.mp3`, { signal: abort.signal });
    if (!response.ok) throw new Error(file);
    const buffer = await c.decodeAudioData(await response.arrayBuffer());
    buffers.set(file, buffer);
    return buffer;
  };
  const source = (buffer: AudioBuffer, to: AudioNode, loop: boolean) => {
    const node = c.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.connect(to);
    node.start();
  };
  // грузим в фоне: заставка не ждёт, каждый слой вступает по готовности
  for (const [name, [file, channel]] of Object.entries(LOOPS) as [Loop, readonly [string, Bus]][]) {
    load(file)
      .then((buffer) => {
        if (dead) return;
        const gain = c.createGain();
        gain.gain.value = 0;
        gain.connect(buses[channel]);
        gains.set(name, gain);
        source(buffer, gain, true);
        apply(0.9);
      })
      .catch(() => {}); // без этого слоя вступление идёт дальше
  }
  for (const file of CUES) load(file).catch(() => {});

  const resume = () => {
    if (!dead && !document.hidden && c.state !== "running") void c.resume().catch(() => {});
  };
  const visibility = () => {
    if (document.hidden) void c.suspend().catch(() => {});
    else resume();
  };
  // мобильные браузеры включают звук только после касания
  const gestures = ["click", "keydown", "touchend"] as const;
  for (const type of gestures) window.addEventListener(type, resume, true);
  document.addEventListener("visibilitychange", visibility);
  resume();

  return {
    scene(id: BeatId) {
      beat = id;
      apply(0.9);
      timers.splice(0).forEach(clearTimeout);
      for (const [file, first, step, times, level] of SCENE_CUES[id] ?? []) {
        for (let i = 0; i < times; i++) {
          timers.push(setTimeout(() => {
            const buffer = buffers.get(file);
            if (!buffer || c.state !== "running") return;
            const gain = c.createGain();
            gain.gain.value = level;
            gain.connect(buses.sfx);
            source(buffer, gain, false);
          }, (first + i * step) * 1000));
        }
      }
    },
    duck(on: boolean) {
      if (on === ducked) return;
      ducked = on;
      apply(on ? 0.15 : 0.6);
    },
    dispose() {
      if (dead) return;
      dead = true;
      abort.abort();
      timers.splice(0).forEach(clearTimeout);
      for (const type of gestures) window.removeEventListener(type, resume, true);
      document.removeEventListener("visibilitychange", visibility);
      gains.clear();
      buffers.clear();
      void c.close().catch(() => {});
    },
  };
}
