import { spatialMix } from "./kingdomAmbience";
import { SITES, TOWNHALL_SITE } from "./kingdomMap";
import { playSynth } from "./kingdomSound";
import { TH } from "./kingdomSprites";
import type { KingdomWorld } from "./kingdomWorld";

export const BELL_COOLDOWN = 15_000;

export function drawHallBell(c: CanvasRenderingContext2D, X: number, Y: number, z: number, age: number) {
  const swing = age >= 0 && age < 3100 ? Math.sin(age / 145) * Math.exp(-age / 940) * 0.53 : 0;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(X + side * TH.ta * z / 2, Y + (-TH.h - TH.roofH + TH.towerBase + TH.tb / 2 - 58 - TH.b * 0.55) * z);
    c.transform(z, side * -0.32 * z, 0, z, 0, 0);
    c.rotate(swing * side);
    c.fillStyle = "#6d4826";
    c.fillRect(-0.65, -1.6, 1.3, 3.8);
    c.fillStyle = side < 0 ? "#cb9657" : "#ac7743";
    c.beginPath();
    c.moveTo(-4.8, 6.5);
    c.quadraticCurveTo(-2.8, 4.9, -2.75, 2.6);
    c.quadraticCurveTo(-2.5, 0.65, 0, 0.65);
    c.quadraticCurveTo(2.5, 0.65, 2.75, 2.6);
    c.quadraticCurveTo(2.8, 4.9, 4.8, 6.5);
    c.closePath();
    c.fill();
    c.fillStyle = "#714828";
    c.beginPath();
    c.ellipse(0, 6.7, 4.9, 0.85, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#e3b978";
    c.fillRect(-4.6, 5.6, 9.2, 0.55);
    c.fillRect(-0.55, 6.6, 1.1, 1.75);
    c.restore();
  }
}

export function playBellAt(world: KingdomWorld) {
  const me = world.me;
  if (!me || world.myZone >= 0) return;
  const { gain, pan } = spatialMix(me, SITES[TOWNHALL_SITE], 5600);
  playSynth((c, out) => {
    const partials = [
      [112, 0.33, 4.5], [224, 0.23, 4.3], [269, 0.105, 2.9],
      [357, 0.085, 2.6], [448, 0.16, 3.5], [602, 0.035, 1.2],
      [909, 0.017, 0.7], [1260, 0.012, 0.37],
    ];
    for (const offset of [0, 0.91]) {
      for (const [hz, level, decay] of partials) {
        const start = c.currentTime + offset;
        const osc = c.createOscillator(), env = c.createGain();
        osc.frequency.value = hz;
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(level * (offset ? 0.64 : 1), start + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        osc.connect(env).connect(out);
        osc.onended = () => { osc.disconnect(); env.disconnect(); };
        osc.start(start);
        osc.stop(start + decay);
      }
    }
  }, gain * 0.7, pan, 5.5, true);
}
