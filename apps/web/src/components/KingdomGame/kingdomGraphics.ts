export const QUALITY = {
  high: { fps: 60, dpr: 2, decorFps: 60, rippleStride: 1 },
  balanced: { fps: 45, dpr: 1.5, decorFps: 30, rippleStride: 1 },
  saver: { fps: 30, dpr: 1, decorFps: 20, rippleStride: 2 },
} as const;

export type Quality = keyof typeof QUALITY;
export type GraphicsMode = "auto" | Quality;
export type GraphicsQuality = (typeof QUALITY)[Quality];
const levels: readonly Quality[] = ["saver", "balanced", "high"];
const storageKey = "kingdom.graphics";

export function readGraphics(): GraphicsMode {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "high" || saved === "balanced" || saved === "saver") return saved;
  } catch { /* Storage may be unavailable. */ }
  return "auto";
}

export function storeGraphics(mode: GraphicsMode) {
  try { localStorage.setItem(storageKey, mode); } catch { /* Use session settings. */ }
}

export function diagnosticsEnabled() {
  try { return localStorage.getItem("kingdom.diagnostics") === "1"; } catch { return false; }
}

export class GraphicsClock {
  quality: Quality;
  private nextFrame = 0;
  private lastFrame = 0;
  private start = 0;
  private samples: number[] = [];
  private drops = 0;
  private healthy = 0;
  private slow = 0;
  private changedAt = 0;

  constructor(public readonly mode: GraphicsMode) {
    this.quality = mode === "auto" ? "balanced" : mode;
  }

  reset() {
    this.nextFrame = 0;
    this.lastFrame = 0;
    this.start = 0;
    this.samples.length = 0;
    this.drops = 0;
    this.healthy = 0;
    this.slow = 0;
  }

  due(now: number) {
    const period = 1000 / QUALITY[this.quality].fps;
    if (this.nextFrame > 0 && now + 0.75 < this.nextFrame) return false;
    if (this.lastFrame && now - this.lastFrame > period * 1.75) this.drops++;
    this.lastFrame = now;
    if (!this.start) this.start = now;
    this.nextFrame = Math.max(this.nextFrame + period, now + period * 0.25);
    return true;
  }

  record(now: number, elapsed: number) {
    this.samples.push(elapsed);
    if (now - this.start < 3000) return null;

    const total = now - this.start;
    const frames = this.samples.length;
    const sorted = this.samples.sort((a, b) => a - b);
    const mean = sorted.reduce((sum, time) => sum + time, 0) / frames;
    const p95 = sorted[Math.ceil(frames * 0.95) - 1];
    const result = { fps: frames * 1000 / total, mean, p95, missed: this.drops, seconds: total / 1000 };
    if (this.mode === "auto") {
      const budget = 1000 / QUALITY[this.quality].fps;
      const missRate = this.drops / frames;
      const overloaded = mean > budget * 0.62 || p95 > budget * 0.90 || missRate > 0.12;
      const spare = mean < budget * 0.3 && p95 < budget * 0.48 && missRate < 0.035;
      this.slow = overloaded ? this.slow + 1 : 0;
      this.healthy = spare ? this.healthy + 1 : 0;
      const level = levels.indexOf(this.quality);
      // Быстрее реагируем на устойчивую перегрузку, чем повышаем качество.
      const downgrade = this.slow >= 2 && level > 0 && now - this.changedAt >= 6000;
      const upgrade = this.healthy >= 5 && level < levels.length - 1 && now - this.changedAt >= 18000;
      if (downgrade || upgrade) {
        this.quality = levels[level + (downgrade ? -1 : 1)];
        this.changedAt = now;
        this.reset();
      }
    }
    this.start = now;
    this.samples.length = 0;
    this.drops = 0;
    return result;
  }
}

/** Payload sizes are application bytes; transport headers and framing are excluded. */
export class KingdomTraffic {
  private encoder = new TextEncoder();
  private rx = 0;
  private tx = 0;
  private rxBytes = 0;
  private txBytes = 0;

  incoming = (event: string, ...args: unknown[]) => {
    this.rx++;
    this.rxBytes += this.encoder.encode(JSON.stringify([event, ...args])).length;
  };

  outgoing = (event: string, ...args: unknown[]) => {
    this.tx++;
    this.txBytes += this.encoder.encode(JSON.stringify([event, ...args])).length;
  };

  take(seconds: number) {
    const rates = { rx: this.rx / seconds, tx: this.tx / seconds, rxBytes: this.rxBytes / seconds, txBytes: this.txBytes / seconds };
    this.rx = this.tx = this.rxBytes = this.txBytes = 0;
    return rates;
  }
}

/** Подписи на кнопках по краям экрана (по умолчанию есть). */
export function readHudLabels(): boolean {
  try { return localStorage.getItem("kingdom.hudLabels") !== "0"; } catch { return true; }
}

export function storeHudLabels(on: boolean) {
  try { localStorage.setItem("kingdom.hudLabels", on ? "1" : "0"); } catch { /* Use session settings. */ }
}

/** Интерфейс в игре скрыт целиком (по умолчанию показан). */
export function readHudHidden(): boolean {
  try { return localStorage.getItem("kingdom.hudHidden") === "1"; } catch { return false; }
}

export function storeHudHidden(on: boolean) {
  try { localStorage.setItem("kingdom.hudHidden", on ? "1" : "0"); } catch { /* Use session settings. */ }
}
