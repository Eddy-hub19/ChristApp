/**
 * Скрытый замер производительности: включается только адресом ?fps=1. Без параметра `fpsMeter()` вернёт null,
 * и игровой цикл не считает и не выделяет ничего. Параметр ?dpr=1|2|3 вручную задаёт разрешение холста (для сравнения).
 */
const WINDOW_MS = 5000;
const RING = 1024;

/** Потолок внутреннего разрешения холста по умолчанию (iPhone отдаёт devicePixelRatio 3: рисуем с 2, пикселей в 2,25 раза меньше). */
export const MAX_DPR = 2;

/** Счётчики кадра: drawScene заполняет их, только если ему передали объект (иначе пропускает). */
export interface FrameStats {
  cells: number;
  foods: number;
  shots: number;
  players: number;
}

export function dprFromUrl(search: string): number | null {
  const v = new URLSearchParams(search).get("dpr");
  return v === "1" || v === "2" || v === "3" ? Number(v) : null;
}

class FpsMeter {
  readonly stats: FrameStats = { cells: 0, foods: 0, shots: 0, players: 0 };
  private readonly ts = new Float64Array(RING);
  private readonly dt = new Float32Array(RING);
  private readonly sorted = new Float32Array(RING);
  private head = 0;
  private count = 0;
  private pktMs = 0;
  private pktN = 0;
  private lastPaint = 0;
  private el: HTMLDivElement | null = null;
  canvasW = 0;
  canvasH = 0;
  dpr = 1;
  /** Множитель авто-разрешения (1 = полное) и режим «низкое качество»: показываются в оверлее. */
  adaptiveScale = 1;
  lowFx = false;

  /** Один раз за кадр: `now` - метка requestAnimationFrame, `dtMs` - время с прошлого кадра. */
  frame(now: number, dtMs: number) {
    this.ts[this.head] = now;
    this.dt[this.head] = dtMs;
    this.head = (this.head + 1) % RING;
    if (this.count < RING) this.count++;
    if (now - this.lastPaint >= 1000) {
      this.lastPaint = now;
      this.paint(now);
    }
  }

  /** Время обработки одного сетевого пакета состояния (мс). */
  packet(ms: number) {
    this.pktMs += ms;
    this.pktN++;
  }

  private paint(now: number) {
    let n = 0;
    let sum = 0;
    for (let k = 0; k < this.count; k++) {
      const i = (this.head - 1 - k + RING) % RING;
      if (now - this.ts[i] > WINDOW_MS) break;
      this.sorted[n++] = this.dt[i];
      sum += this.dt[i];
    }
    if (!n) return;
    const view = this.sorted.subarray(0, n);
    view.sort();
    const p95 = view[Math.min(n - 1, Math.floor(n * 0.95))];
    const fps = 1000 / (sum / n);
    const s = this.stats;
    const pk = this.pktN ? this.pktMs / this.pktN : 0;
    this.pktMs = 0;
    this.pktN = 0;
    if (!this.el) this.el = this.mount();
    this.el.textContent =
      `FPS ${fps.toFixed(0)}  p95 ${p95.toFixed(1)} мс\n` +
      `DPR ${window.devicePixelRatio} → ${this.dpr.toFixed(2)} (авто ×${this.adaptiveScale})${this.lowFx ? " LOW-FX" : ""}  ${this.canvasW}×${this.canvasH}\n` +
      `клетки ${s.cells}  еда ${s.foods}  игроков ${s.players}  снежков ${s.shots}\n` +
      `пакет ${pk.toFixed(2)} мс`;
  }

  private mount() {
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText =
      "position:fixed;left:6px;bottom:6px;z-index:2147483000;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.72);color:#9f9;font:10px/1.3 ui-monospace,monospace;white-space:pre;pointer-events:none;user-select:none";
    document.body.appendChild(el);
    return el;
  }

  dispose() {
    this.el?.remove();
    this.el = null;
  }
}

let active: FpsMeter | null = null;

/** Замер (создаётся при первом обращении, если в адресе есть fps=1). Без параметра всегда null. */
export function fpsMeter(): FpsMeter | null {
  if (active) return active;
  if (typeof window === "undefined") return null;
  if (new URLSearchParams(window.location.search).get("fps") !== "1") return null;
  active = new FpsMeter();
  return active;
}

export function disposeFpsMeter() {
  active?.dispose();
  active = null;
}
