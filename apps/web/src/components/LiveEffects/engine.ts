import type { ActiveEffect, LiveEffectId } from "@/lib/liveEffects";
import { EFFECTS, type Particle } from "./effects";

/**
 * Один холст и один цикл на все эффекты. Следит за бюджетом частиц, плотностью пикселей и частотой кадров,
 * при нехватке производительности снижает качество (обратно не поднимает, чтобы не «дышало»),
 * стоит, пока приложение свёрнуто или корневой фон отключён (игры, зал кинотеатра).
 */
const QUALITY = [1, 0.65, 0.4];

interface Layer {
  cfg: ActiveEffect;
  list: Particle[];
  t: number;
}

export interface Engine {
  set: (effects: ActiveEffect[]) => void;
  destroy: () => void;
}

export function createEngine(canvas: HTMLCanvasElement): Engine {
  const ctx = canvas.getContext("2d");
  const html = document.documentElement;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.hardwareConcurrency || 4) <= 4 || (nav.deviceMemory || 8) <= 4;
  const layers = new Map<LiveEffectId, Layer>();
  const budget = coarse ? 260 : 520;
  let level = weak ? 1 : 0;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let cost = 0;
  let slow = 0;
  let frames = 0;

  function resize() {
    const nextW = canvas.clientWidth;
    const nextH = canvas.clientHeight;
    const nextDpr = level > 0 ? 1 : Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    if (!nextW || !nextH) return;
    if (w && h) for (const layer of layers.values()) for (const p of layer.list) {
      p.x *= nextW / w;
      p.y *= nextH / h;
    }
    w = nextW;
    h = nextH;
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  /** Подгоняет число частиц под интенсивность, площадь экрана, качество и общий потолок. */
  function fit() {
    if (!w) return;
    const area = Math.min(2.6, Math.max(1, (w * h) / (390 * 844)));
    const want = [...layers.values()].map((layer) => {
      const n = EFFECTS[layer.cfg.id].count * (layer.cfg.intensity / 60) * area * QUALITY[level];
      return [layer, Math.max(1, Math.round(n))] as const;
    });
    const scale = Math.min(1, budget / want.reduce((sum, [, n]) => sum + n, 0));
    for (const [layer, n] of want) {
      const size = Math.max(1, Math.round(n * scale));
      while (layer.list.length < size) {
        const p = {} as Particle;
        EFFECTS[layer.cfg.id].spawn(p, w, h);
        layer.list.push(p);
      }
      layer.list.length = size;
    }
  }

  function paint(dt: number) {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const light = html.getAttribute("data-theme") === "light";
    for (const layer of layers.values()) {
      const def = EFFECTS[layer.cfg.id];
      if (motion.matches && !def.calm) continue;
      const step = dt * (layer.cfg.speed / 100);
      layer.t += step;
      def.draw({ ctx, w, h, dpr, dt: step, t: layer.t, alpha: layer.cfg.opacity / 100, light, k: 1 }, layer.list);
    }
    ctx.globalAlpha = 1;
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const fps = coarse || level > 0 ? 30 : 60;
    const gap = now - last;
    if (gap < 1000 / fps - 2) return;
    last = now;
    const start = performance.now();
    paint(Math.min(gap, 100) / 1000);
    cost += performance.now() - start;
    if (gap > 1000 / fps + 20) slow += 1;
    frames += 1;
    if (frames >= 90) {
      if (level < QUALITY.length - 1 && (cost / frames > 9 || slow > frames / 3)) {
        level += 1;
        resize();
        fit();
      }
      frames = cost = slow = 0;
    }
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function sync() {
    stop();
    const hidden = document.hidden || !layers.size || (html.hasAttribute("data-app-bg-off") && canvas.dataset.liveFx === "global");
    canvas.style.visibility = hidden ? "hidden" : "visible";
    if (hidden) return;
    if (!w) resize();
    fit();
    if (motion.matches) {
      paint(0);
      return;
    }
    last = performance.now();
    frames = cost = slow = 0;
    raf = requestAnimationFrame(tick);
  }

  const observer = new MutationObserver(sync);
  observer.observe(html, { attributes: true, attributeFilter: ["data-app-bg-off", "data-theme"] });
  const sizes = new ResizeObserver(() => {
    resize();
    sync();
  });
  sizes.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", sync);
  motion.addEventListener("change", sync);

  return {
    set(effects) {
      const keep = new Set(effects.map((e) => e.id));
      for (const id of [...layers.keys()]) if (!keep.has(id)) layers.delete(id);
      for (const cfg of effects) {
        const layer = layers.get(cfg.id);
        if (layer) layer.cfg = cfg;
        else layers.set(cfg.id, { cfg, list: [], t: Math.random() * 100 });
      }
      sync();
    },
    destroy() {
      stop();
      observer.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", sync);
      motion.removeEventListener("change", sync);
    },
  };
}

/** Неподвижный кадр одного эффекта для карточки в настройках. */
export function renderStill(canvas: HTMLCanvasElement, id: LiveEffectId) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth || 96;
  const h = canvas.clientHeight || 64;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const def = EFFECTS[id];
  const list = Array.from({ length: Math.max(1, Math.round(def.count * 0.3)) }, () => {
    const p = {} as Particle;
    def.spawn(p, w, h);
    return p;
  });
  def.draw({ ctx, w, h, dpr, dt: 0, t: 12, alpha: 1, light: false, k: 0.7 }, list);
}
