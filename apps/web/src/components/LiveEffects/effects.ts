import type { LiveEffectId } from "@/lib/liveEffects";
import { curtain, glint, glow, leaf, petal, snowflake } from "./sprites";

/** Описание эффекта для общего движка: сколько частиц, как родить частицу и как нарисовать кадр. */
export interface Particle {
  x: number;
  y: number;
  /** Глубина 0..1: дальние меньше, медленнее и бледнее. */
  z: number;
  size: number;
  phase: number;
  spin: number;
  kind: number;
  /** Возраст и срок жизни, с (у эффектов без срока жизни не используются). */
  age: number;
  life: number;
  vx: number;
  vy: number;
}

export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Плотность пикселей холста. */
  dpr: number;
  /** Шаг времени с учётом скорости эффекта, с. */
  dt: number;
  /** Время эффекта, с. */
  t: number;
  alpha: number;
  light: boolean;
  /** Масштаб размеров (меньше 1 в миниатюрах). */
  k: number;
}

export interface EffectDef {
  /** Частиц на экране телефона при интенсивности 60. */
  count: number;
  /** Эффект без заметного движения: при «уменьшить движение» показывается неподвижным кадром. */
  calm: boolean;
  spawn: (p: Particle, w: number, h: number) => void;
  draw: (f: Frame, list: Particle[]) => void;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;
const wrap = (v: number, max: number, pad: number) => (v > max + pad ? -pad : v < -pad ? max + pad : v);

function spread(p: Particle, w: number, h: number) {
  p.x = Math.random() * w;
  p.y = Math.random() * h;
  p.z = Math.random();
  p.size = Math.random();
  p.phase = Math.random() * TAU;
  p.spin = rand(-1, 1);
  p.kind = Math.floor(Math.random() * 12);
  p.life = rand(4, 9);
  p.age = Math.random() * p.life;
  p.vx = rand(-1, 1);
  p.vy = rand(-1, 1);
}

/** Спрайт с поворотом и «переворотом» по горизонтали. */
function stamp(f: Frame, img: CanvasImageSource, x: number, y: number, size: number, alpha: number, rot = 0, flip = 1) {
  const { ctx, dpr } = f;
  const cos = Math.cos(rot) * dpr;
  const sin = Math.sin(rot) * dpr;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * f.alpha));
  ctx.setTransform(cos * flip, sin * flip, -sin, cos, x * dpr, y * dpr);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
}

const reset = (f: Frame) => f.ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);

/** Падающая частица: плывёт вниз с покачиванием и возвращается сверху. */
function fall(f: Frame, p: Particle, speed: number, sway: number, wind: number) {
  p.y += speed * f.dt * f.k;
  p.x += (Math.sin(f.t * 0.9 + p.phase) * sway + wind) * f.dt * f.k;
  if (p.y > f.h + 24) {
    p.y = -24;
    p.x = Math.random() * f.w;
  }
  p.x = wrap(p.x, f.w, 24);
}

const snow: EffectDef = {
  count: 90,
  calm: false,
  spawn: spread,
  draw(f, list) {
    const rgb = f.light ? "112, 142, 184" : "255, 255, 255";
    const soft = glow(rgb, 0.45);
    const crystal = snowflake(rgb);
    const wind = Math.sin(f.t * 0.13) * 14;
    for (const p of list) {
      fall(f, p, 16 + p.z * 46, 8 + p.z * 14, wind * p.z);
      /* Редкие крупные близкие - кристаллы, остальные мягкие. */
      if (p.z > 0.6 && p.kind < 3) stamp(f, crystal, p.x, p.y, (9 + p.size * 9) * f.k, 0.55 + p.z * 0.35, f.t * p.spin * 0.6 + p.phase);
      else stamp(f, soft, p.x, p.y, (3 + p.z * p.z * 8 + p.size * 2) * f.k, 0.35 + p.z * 0.55);
    }
  },
};

/** Падающая звезда общая на сцену: редкая, живёт меньше секунды. */
const meteors = new WeakMap<Particle[], { x: number; y: number; age: number; wait: number }>();

const stars: EffectDef = {
  count: 110,
  calm: true,
  spawn: spread,
  draw(f, list) {
    const rgb = f.light ? "150, 108, 40" : "255, 248, 228";
    const dot = glow(rgb, 0.3);
    const cross = glint(f.light ? "180, 120, 30" : "255, 236, 190");
    for (const p of list) {
      const twinkle = 0.55 + 0.45 * Math.sin(f.t * (0.4 + p.size * 1.6) + p.phase);
      const big = p.kind === 0 && p.z > 0.4;
      stamp(f, big ? cross : dot, p.x, p.y * 0.85, (big ? 8 + p.size * 9 : 2 + p.z * p.z * 4.5) * f.k, (0.25 + p.z * 0.65) * twinkle);
    }
    let m = meteors.get(list);
    if (!m) meteors.set(list, (m = { x: f.w * 0.3, y: f.h * 0.15, age: f.k < 1 ? 0.4 : 9, wait: rand(3, 8) }));
    m.age += f.dt;
    if (m.age > m.wait) Object.assign(m, { x: rand(0.05, 0.6) * f.w, y: rand(0.04, 0.3) * f.h, age: 0, wait: rand(7, 16) });
    if (m.age < 0.9) {
      const k = m.age / 0.9;
      const len = Math.min(f.w, 600) * 0.5;
      const x = m.x + len * k;
      const y = m.y + len * 0.42 * k;
      reset(f);
      const tail = f.ctx.createLinearGradient(x - len * 0.28, y - len * 0.12, x, y);
      tail.addColorStop(0, `rgba(${rgb}, 0)`);
      tail.addColorStop(1, `rgba(${rgb}, 1)`);
      f.ctx.globalAlpha = f.alpha * Math.sin(k * Math.PI);
      f.ctx.strokeStyle = tail;
      f.ctx.lineWidth = 1.6 * f.k;
      f.ctx.lineCap = "round";
      f.ctx.beginPath();
      f.ctx.moveTo(x - len * 0.28, y - len * 0.12);
      f.ctx.lineTo(x, y);
      f.ctx.stroke();
      stamp(f, cross, x, y, 12 * f.k, Math.sin(k * Math.PI));
    }
  },
};

const fireflies: EffectDef = {
  count: 26,
  calm: true,
  spawn: spread,
  draw(f, list) {
    const halo = glow(f.light ? "190, 140, 10" : "214, 255, 120", 0.18);
    const core = glow(f.light ? "150, 100, 0" : "255, 252, 200", 0.55);
    for (const p of list) {
      /* Плавное блуждание: направление медленно меняется. */
      p.vx += Math.sin(f.t * 0.7 + p.phase * 3) * f.dt * 0.9;
      p.vy += Math.cos(f.t * 0.53 + p.phase * 5) * f.dt * 0.9;
      p.vx *= 1 - f.dt * 0.5;
      p.vy *= 1 - f.dt * 0.5;
      p.x = wrap(p.x + p.vx * 22 * f.dt * f.k, f.w, 20);
      p.y = wrap(p.y + p.vy * 18 * f.dt * f.k, f.h, 20);
      const pulse = Math.max(0, Math.sin(f.t * (0.6 + p.size * 0.9) + p.phase));
      const lit = 0.15 + pulse * pulse * 0.85;
      stamp(f, halo, p.x, p.y, (16 + p.z * 24) * f.k, lit * 0.7);
      stamp(f, core, p.x, p.y, (3 + p.z * 4) * f.k, lit);
    }
  },
};

const fog: EffectDef = {
  count: 9,
  calm: true,
  spawn: spread,
  draw(f, list) {
    const puff = glow(f.light ? "255, 255, 255" : "176, 192, 214", 0.5);
    const base = Math.max(f.w, 320 * f.k);
    reset(f);
    for (const p of list) {
      p.x = wrap(p.x + (p.spin > 0 ? 1 : -1) * (5 + p.z * 11) * f.dt * f.k, f.w, base * 0.6);
      const width = base * (0.8 + p.size * 0.7);
      const height = width * (0.28 + p.z * 0.16);
      const y = f.h * (0.45 + (p.y / f.h) * 0.6) + Math.sin(f.t * 0.12 + p.phase) * 18 * f.k;
      f.ctx.globalAlpha = f.alpha * (f.light ? 0.5 : 0.2) * (0.7 + 0.3 * Math.sin(f.t * 0.18 + p.phase));
      f.ctx.drawImage(puff, p.x - width / 2, y - height / 2, width, height);
    }
  },
};

const rain: EffectDef = {
  count: 120,
  calm: false,
  spawn: spread,
  draw(f, list) {
    const rgb = f.light ? "70, 100, 150" : "186, 210, 244";
    reset(f);
    f.ctx.lineCap = "round";
    /* Три глубины - три общих контура: по одному stroke на слой. */
    for (let depth = 0; depth < 3; depth++) {
      f.ctx.globalAlpha = f.alpha * (0.18 + depth * 0.16);
      f.ctx.strokeStyle = `rgb(${rgb})`;
      f.ctx.lineWidth = (0.6 + depth * 0.45) * f.k;
      f.ctx.beginPath();
      for (const p of list) {
        if (p.kind % 3 !== depth) continue;
        const speed = (420 + depth * 190 + p.size * 120) * f.k;
        p.y += speed * f.dt;
        p.x += speed * 0.16 * f.dt;
        if (p.y > f.h + 30) {
          p.y = -30 - Math.random() * 60;
          p.x = Math.random() * f.w * 1.1 - f.w * 0.1;
        }
        const len = (9 + depth * 7 + p.size * 6) * f.k;
        f.ctx.moveTo(p.x, p.y);
        f.ctx.lineTo(p.x - len * 0.16, p.y - len);
      }
      f.ctx.stroke();
    }
    /* Круги на «земле» у нижнего края. */
    f.ctx.lineWidth = f.k;
    for (const p of list) {
      if (p.kind !== 0) continue;
      const k = (f.t * (0.8 + p.size) + p.phase) % 1;
      const round = Math.floor(f.t * (0.8 + p.size) + p.phase);
      const x = (p.z * 9973 + round * 0.618) % 1;
      f.ctx.globalAlpha = f.alpha * 0.45 * (1 - k);
      f.ctx.beginPath();
      f.ctx.ellipse(x * f.w, f.h - (6 + p.size * 46) * f.k, (2 + k * 12) * f.k, (1 + k * 3.4) * f.k, 0, 0, TAU);
      f.ctx.stroke();
    }
  },
};

/** Сияние считается на крошечном холсте и растягивается: мягкие края почти бесплатно. */
let auroraBuffer: HTMLCanvasElement | null = null;

const aurora: EffectDef = {
  count: 1,
  calm: true,
  spawn: spread,
  draw(f) {
    if (!auroraBuffer) {
      auroraBuffer = document.createElement("canvas");
      auroraBuffer.width = 96;
      auroraBuffer.height = 80;
    }
    const b = auroraBuffer.getContext("2d");
    if (!b) return;
    b.clearRect(0, 0, 96, 80);
    b.globalCompositeOperation = f.light ? "source-over" : "lighter";
    const bands = f.light ? ["40, 170, 130", "70, 130, 210", "150, 100, 210"] : ["80, 255, 170", "70, 190, 255", "170, 110, 255"];
    bands.forEach((rgb, i) => {
      const img = curtain(rgb);
      for (let x = 0; x < 96; x++) {
        const u = x / 96;
        const y = 8 + i * 9 + Math.sin(u * 5.2 + f.t * 0.16 + i * 2) * 8 + Math.sin(u * 11 - f.t * 0.23 + i) * 4;
        const height = 34 + Math.sin(u * 7 + f.t * 0.3 + i * 4) * 12;
        const ray = 0.5 + 0.3 * Math.sin(u * 31 + f.t * 0.7 + i) + 0.2 * Math.sin(u * 13 - f.t * 0.45);
        b.globalAlpha = Math.max(0, ray) * (0.75 - i * 0.14);
        b.drawImage(img, x, y, 1.6, height);
      }
    });
    reset(f);
    f.ctx.globalAlpha = f.alpha * (f.light ? 0.6 : 0.75);
    f.ctx.drawImage(auroraBuffer, 0, 0, f.w, f.h * 0.72);
  },
};

const LEAF_COLORS: [string, string][] = [["#f4a62a", "#b8431c"], ["#e0662a", "#8f2a1c"], ["#f7cf55", "#c98218"], ["#a8702f", "#5e3618"]];

const leaves: EffectDef = {
  count: 22,
  calm: false,
  spawn: spread,
  draw(f, list) {
    const wind = 14 + Math.sin(f.t * 0.21) * 22;
    for (const p of list) {
      fall(f, p, 26 + p.z * 40, 34, wind);
      const [from, to] = LEAF_COLORS[p.kind % LEAF_COLORS.length];
      const flip = Math.cos(f.t * (0.8 + p.size) + p.phase);
      stamp(f, leaf(p.kind % 3, from, to), p.x, p.y, (13 + p.z * 17) * f.k, 0.55 + p.z * 0.4, p.phase + f.t * p.spin * 0.8, Math.abs(flip) < 0.12 ? 0.12 : flip);
    }
  },
};

const PETAL_COLORS: [string, string][] = [["#f48fb1", "#ffe3ee"], ["#ffc4d8", "#fff7fa"], ["#e79ad0", "#f8ddf2"]];

const petals: EffectDef = {
  count: 30,
  calm: false,
  spawn: spread,
  draw(f, list) {
    const wind = 10 + Math.sin(f.t * 0.17) * 18;
    for (const p of list) {
      fall(f, p, 18 + p.z * 30, 30, wind);
      const [from, to] = PETAL_COLORS[p.kind % PETAL_COLORS.length];
      const flip = Math.cos(f.t * (1 + p.size) + p.phase);
      stamp(f, petal(from, to), p.x, p.y, (8 + p.z * 11) * f.k, 0.5 + p.z * 0.45, p.phase + Math.sin(f.t * 0.6 + p.phase) * 1.4, Math.abs(flip) < 0.18 ? 0.18 : flip);
    }
  },
};

const sparks: EffectDef = {
  count: 48,
  calm: true,
  spawn: spread,
  draw(f, list) {
    const dot = glow(f.light ? "186, 128, 20" : "255, 196, 90", 0.25);
    const flash = glint(f.light ? "170, 116, 10" : "255, 226, 150");
    for (const p of list) {
      p.age += f.dt;
      if (p.age > p.life) {
        p.age = 0;
        p.x = Math.random() * f.w;
        p.y = f.h * rand(0.35, 1.02);
      }
      p.y -= (8 + p.z * 22) * f.dt * f.k;
      p.x += Math.sin(f.t * 1.1 + p.phase) * 9 * f.dt * f.k;
      const fade = Math.sin((p.age / p.life) * Math.PI);
      const flicker = 0.7 + 0.3 * Math.sin(f.t * (3 + p.size * 4) + p.phase * 7);
      const big = p.kind < 2;
      stamp(f, big ? flash : dot, p.x, p.y, (big ? 9 + p.z * 12 : 3 + p.z * 6) * f.k, fade * flicker, big ? f.t * 0.3 * p.spin : 0);
    }
  },
};

const dust: EffectDef = {
  count: 130,
  calm: true,
  spawn: spread,
  draw(f, list) {
    const colors = f.light ? ["110, 80, 180", "40, 120, 170", "170, 80, 140"] : ["196, 170, 255", "140, 220, 255", "255, 180, 225"];
    const cx = f.w * 0.62;
    const cy = f.h * 0.4;
    for (const p of list) {
      /* Туманности - несколько больших бледных пятен, остальное - пыль, медленно кружащая вокруг центра. */
      const cloud = p.kind === 0 && p.z < 0.45;
      const angle = f.t * (0.006 + p.z * 0.016);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const x = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
      const y = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
      const color = colors[p.kind % 3];
      if (cloud) stamp(f, glow(color, 0.4), x, y, (90 + p.size * 130) * f.k, 0.1);
      else stamp(f, glow(color, 0.3), x, y, (1.5 + p.z * p.z * 4) * f.k, 0.3 + 0.5 * p.z * (0.7 + 0.3 * Math.sin(f.t + p.phase)));
    }
  },
};

export const EFFECTS: Record<LiveEffectId, EffectDef> = { snow, stars, fireflies, fog, rain, aurora, leaves, petals, sparks, dust };
