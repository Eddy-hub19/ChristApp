/**
 * Лёгкий снегопад: один холст, одна заливка на кадр. В кадре нет чтения DOM и измерений макета
 * (размеры берутся при старте и на resize). Число частиц зависит от экрана и устройства, при нехватке
 * запаса кадра снижается. Пауза в фоновой вкладке. `stop()` отменяет rAF, снимает слушатели и удаляет холст.
 */
const MAX_DPR = 1.5;
const MIN_PARTICLES = 14;
/** Бюджет кадра: выше - убавляем частицы, ниже - возвращаем (гистерезис). */
const SLOW_MS = 24;
const FAST_MS = 19;

type Env = { width: number; cores: number; memory: number };

/** Целевое число частиц: меньше на узких экранах и слабых устройствах. */
export function snowParticleTarget({ width, cores, memory }: Env): number {
  let n = width < 600 ? 40 : width < 1100 ? 65 : 90;
  if (cores <= 4) n *= 0.65;
  if (memory <= 4) n *= 0.75;
  return Math.max(MIN_PARTICLES, Math.round(n));
}

export type Snowfall = { stop: () => void; canvas: HTMLCanvasElement };

export function startSnowfall(doc: Document = document, win: Window = window): Snowfall {
  const nav = win.navigator as Navigator & { deviceMemory?: number };
  const canvas = doc.createElement("canvas");
  canvas.setAttribute("data-snow-canvas", "");
  canvas.setAttribute("aria-hidden", "true");
  const st = canvas.style;
  st.position = "fixed";
  st.inset = "0";
  st.width = "100%";
  st.height = "100%";
  st.pointerEvents = "none";
  st.zIndex = "2147483000";
  doc.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let w = 0;
  let h = 0;
  let target = 0;
  let active = 0;
  // x, y, радиус, скорость падения, фаза качания, частота качания
  let px = new Float32Array(0);
  let py = new Float32Array(0);
  let pr = new Float32Array(0);
  let pv = new Float32Array(0);
  let pp = new Float32Array(0);
  let pf = new Float32Array(0);

  const fill = (i: number, anywhere: boolean) => {
    px[i] = Math.random() * w;
    py[i] = anywhere ? Math.random() * h : -6 - Math.random() * 40;
    pr[i] = 0.8 + Math.random() * 1.9;
    pv[i] = 28 + pr[i] * 14 + Math.random() * 14;
    pp[i] = Math.random() * 6.28;
    pf[i] = 0.4 + Math.random() * 0.8;
  };

  const resize = () => {
    w = win.innerWidth;
    h = win.innerHeight;
    const dpr = Math.min(win.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const prev = target;
    target = snowParticleTarget({ width: w, cores: nav.hardwareConcurrency || 4, memory: nav.deviceMemory || 8 });
    if (target > px.length) {
      const grow = (a: Float32Array) => {
        const b = new Float32Array(target);
        b.set(a);
        return b;
      };
      px = grow(px); py = grow(py); pr = grow(pr); pv = grow(pv); pp = grow(pp); pf = grow(pf);
    }
    if (active === 0 || target > prev) {
      for (let i = active; i < target; i++) fill(i, true);
      active = target;
    } else active = Math.min(active, target);
  };
  resize();

  let raf = 0;
  let last = 0;
  let avg = 16.7;
  let slowSince = 0;
  let fastSince = 0;

  const frame = (now: number) => {
    raf = win.requestAnimationFrame(frame);
    if (!ctx) return;
    const dtMs = last ? now - last : 16.7;
    last = now;
    if (dtMs > 250) return; // возврат из фона/подвисание: не считаем и не «прыгаем»
    const dt = dtMs / 1000;
    avg += (dtMs - avg) * 0.05;
    if (avg > SLOW_MS) {
      fastSince = 0;
      slowSince ||= now;
      if (now - slowSince > 1500 && active > MIN_PARTICLES) {
        active = Math.max(MIN_PARTICLES, Math.floor(active * 0.75));
        slowSince = now;
      }
    } else if (avg < FAST_MS && active < target) {
      slowSince = 0;
      fastSince ||= now;
      if (now - fastSince > 8000) {
        const from = active;
        active = Math.min(target, Math.ceil(active * 1.15));
        for (let i = from; i < active; i++) fill(i, false);
        fastSince = now;
      }
    } else slowSince = fastSince = 0;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(243,247,255,0.85)";
    ctx.beginPath();
    const t = now / 1000;
    for (let i = 0; i < active; i++) {
      py[i] += pv[i] * dt;
      px[i] += Math.sin(t * pf[i] + pp[i]) * 12 * dt;
      if (py[i] > h + 6) fill(i, false);
      else if (px[i] < -6) px[i] = w + 6;
      else if (px[i] > w + 6) px[i] = -6;
      ctx.moveTo(px[i] + pr[i], py[i]);
      ctx.arc(px[i], py[i], pr[i], 0, 6.2832);
    }
    ctx.fill();
  };

  const startLoop = () => {
    if (!raf) {
      last = 0;
      raf = win.requestAnimationFrame(frame);
    }
  };
  const stopLoop = () => {
    if (raf) win.cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (doc.hidden ? stopLoop() : startLoop());
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("resize", resize);
  if (!doc.hidden) startLoop();

  return {
    canvas,
    stop() {
      stopLoop();
      doc.removeEventListener("visibilitychange", onVisibility);
      win.removeEventListener("resize", resize);
      canvas.remove();
    },
  };
}
