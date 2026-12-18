/** Звуки сундука и улучшения телеги в точке мира (чужие действия слышно по расстоянию). */
import { spatialMix } from "./kingdomAmbience";
import { playGear, type GearSfx } from "./kingdomGearSound";
import { audioReady, playSynth, soundSettings, type Sfx } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

const lastAt: Partial<Record<string, number>> = {};

/** Позиционный синтезированный звук; false - это не звук Gear (играет обычный путь). */
export function playGearAt(name: Sfx, w: KingdomWorld, x: number, y: number, now = Date.now()): boolean {
  if (!/^(chest|cartUpgrade)/.test(name)) return false;
  const me = w.me;
  if (!me || !audioReady() || !soundSettings().effects || now - (lastAt[name] ?? -1e9) < 150) return true;
  const mix = spatialMix(me, { x, y }, 700);
  if (mix.gain < 0.03) return true;
  lastAt[name] = now;
  playSynth((c, out) => playGear(name as GearSfx, c, out), mix.gain, mix.pan, 1.5);
  return true;
}
