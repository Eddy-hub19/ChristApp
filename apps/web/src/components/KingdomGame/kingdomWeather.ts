import type { GraphicsQuality } from "./kingdomGraphics";
import { inWater, ISO_X, ISO_Y } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

export type WeatherRow = [kind: number, from: number, start: number, end: number];

const FLASH_PREF = "kingdom.weather.flashes";
export function readWeatherFlashes() {
  try { return localStorage.getItem(FLASH_PREF) !== "0"; } catch { return true; }
}
export function storeWeatherFlashes(enabled: boolean) {
  try { localStorage.setItem(FLASH_PREF, enabled ? "1" : "0"); } catch { /* Session preference still applies. */ }
}

const COVER = [0, 0.083, 0.133, 0.22];
const RAIN = [0, 0, 0.64, 1];
const FADE_MS = 6500;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};
const mix = (values: number[], row: WeatherRow, t: number) =>
  values[row[1]] + (values[row[0]] - values[row[1]]) * ease((t - row[2]) / FADE_MS);

export function rainStrength(row: WeatherRow, clock: number) {
  return mix(RAIN, row, clock);
}

export function skyCover(row: WeatherRow, clock: number) {
  return mix(COVER, row, clock);
}

export function lightningStrength(age: number) {
  return ease(age / 110) * (1 - ease((age - 110) / 600));
}

const MAX_DROPS = 330;
const MAX_SPLASHES = 30;

export class KingdomWeatherFx {
  private readonly drops = Float32Array.from({ length: MAX_DROPS * 3 }, () => Math.random());
  private readonly splashes = Float32Array.from({ length: MAX_SPLASHES * 3 }, () => Math.random());

  tint(c: CanvasRenderingContext2D, w: KingdomWorld, now: number, width: number, height: number, flashes: boolean) {
    const clock = w.clockMs(now);
    const shade = skyCover(w.weather, clock);
    if (shade > 0.002) {
      c.fillStyle = `rgba(34,53,89,${shade})`;
      c.fillRect(0, 0, width, height);
    }
    // зимой дождя и молний нет
    const winter = w.winter.on("look");
    const flash = flashes && !winter ? lightningStrength(clock - w.lightningAt) : 0;
    if (flash > 0.002) {
      c.fillStyle = `rgba(153,176,225,${flash * 0.115})`;
      c.fillRect(0, 0, width, height);
    }
    return winter ? 0 : rainStrength(w.weather, clock);
  }

  rain(c: CanvasRenderingContext2D, w: KingdomWorld, now: number, width: number, height: number, quality: GraphicsQuality,
    rain: number, sx: number, sy: number, zoom: number) {
    if (rain < 0.01) return 0;
    const high = quality.decorFps >= 60, eco = quality.decorFps < 30;
    const factor = Math.min(1, Math.sqrt(width * height / 950_000));
    const count = Math.max(12, Math.round((eco ? 62 : high ? MAX_DROPS : 160) * factor * rain));
    const stiffness = 0.25 + 0.12 * rain;
    const hh = height + 40;
    const ww = width + 40 + hh * stiffness;
    const t = now / 1000;
    c.lineWidth = eco ? 1 : 0.9;
    c.strokeStyle = `rgba(189,216,242,${0.24 + rain * 0.18})`;
    c.beginPath();
    for (let i = 0; i < count * 3; i += 3) {
      const speed = 475 + this.drops[i + 2] * 410;
      const fall = (this.drops[i + 1] * hh + t * speed) % hh;
      const y = fall - 24;
      const x = this.drops[i] * ww - fall * stiffness;
      const len = 12 + this.drops[i + 2] * 13;
      if (x < -20 || x > width + 20) continue;
      c.moveTo(x, y);
      c.lineTo(x + len * stiffness, y - len);
    }
    c.stroke();
    if (eco) return count;
    const splashCount = Math.round((high ? MAX_SPLASHES : 11) * factor * rain);
    c.lineWidth = 0.85;
    for (let i = 0; i < splashCount * 3; i += 3) {
      const phase = t * 1.63 + this.splashes[i + 2] * 12;
      const age = phase % 1;
      const cycle = Math.floor(phase);
      if (age > 0.54) continue;
      const X = ((this.splashes[i] + cycle * 0.6180339) % 1) * width;
      const Y = ((this.splashes[i + 1] + cycle * 0.381966) % 1) * height;
      const isoX = ((X - width / 2) / zoom + sx) / ISO_X;
      const isoY = ((Y - height / 2) / zoom + sy) / ISO_Y;
      const x = (isoY + isoX) / 2, y = (isoY - isoX) / 2;
      const land = w.weatherGroundAt(x, y);
      const water = !land && inWater(w.chapter, x, y);
      if (!water && !land) continue;
      const life = age / 0.54;
      c.strokeStyle = `rgba(202,227,245,${(1 - life) * 0.44})`;
      c.beginPath();
      if (water) {
        const r = (1.5 + (high ? 15 : 8) * life) * zoom;
        c.ellipse(X, Y, r, r * 0.48, 0, 0, Math.PI * 2);
      } else {
        const dx = 2 + life * 6, dy = 1 + (1 - life) * 4;
        c.moveTo(X - dx, Y - dy);
        c.lineTo(X, Y);
        c.lineTo(X + dx, Y - dy);
      }
      c.stroke();
    }
    return count + splashCount;
  }
}
