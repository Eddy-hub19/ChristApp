/**
 * Генерирует иллюстрированные фоны приложения (только админ): public/design-bg/<id>-<dark|light>.svg.
 * Запуск: node scripts/generate-design-bgs.mjs
 * Тёмная версия - как на макете, светлая - те же сцены в светлой палитре (цвета смешиваются с белым).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "design-bg");
mkdirSync(OUT, { recursive: true });

const W = 800;
const H = 1600;

/* Детерминированный генератор, чтобы файлы не менялись между запусками. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (r) => "#" + r.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => {
  const x = hex2rgb(a);
  const y = hex2rgb(b);
  return rgb2hex(x.map((v, i) => v + (y[i] - v) * t));
};

let uid = 0;
const id = (p) => `${p}${uid++}`;

/** Контекст сцены: tone() переводит цвет в нужную тему. */
function ctx(light, seed, dim = 0) {
  const r = rng(seed);
  const tone = (c) => (light ? mix(c, "#ffffff", 0.52) : dim ? mix(c, "#070d1e", dim) : c);
  const defs = [];
  const body = [];
  const grad = (stops, dir = "v") => {
    const gid = id("g");
    const [x2, y2] = dir === "v" ? [0, 1] : [1, 0];
    defs.push(
      `<linearGradient id="${gid}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
        .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${tone(c)}" stop-opacity="${a}"/>`)
        .join("")}</linearGradient>`,
    );
    return `url(#${gid})`;
  };
  const radial = (cx, cy, rad, stops) => {
    const gid = id("r");
    defs.push(
      `<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${rad}">${stops
        .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${tone(c)}" stop-opacity="${a}"/>`)
        .join("")}</radialGradient>`,
    );
    return `url(#${gid})`;
  };
  const blur = (std) => {
    const fid = id("f");
    defs.push(`<filter id="${fid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${std}"/></filter>`);
    return `filter="url(#${fid})"`;
  };
  const add = (s) => body.push(s);
  /** Горная гряда: y = base + шум, острые вершины. */
  const ridge = (base, amp, step, fill, opts = {}) => {
    const { sharp = 1, op = 1, snow } = opts;
    const pts = [];
    for (let x = -step; x <= W + step; x += step) {
      const peak = r() < 0.5 ? 1 : 0.35;
      pts.push([x, base - amp * peak * (0.4 + r() * 0.6 * sharp)]);
    }
    const d = `M${pts.map(([x, y]) => `${x.toFixed(0)},${y.toFixed(0)}`).join(" L")} L${W + step},${H} L${-step},${H} Z`;
    add(`<path d="${d}" fill="${fill}" opacity="${op}"/>`);
    if (snow) {
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        if (y < base - amp * 0.55) {
          const w = step * 0.32;
          const dd = Math.min(amp * 0.22, 90);
          add(
            `<path d="M${x},${y} L${x - w},${y + dd} L${x - w * 0.4},${y + dd * 0.7} L${x},${y + dd * 1.1} L${x + w * 0.45},${y + dd * 0.7} L${x + w},${y + dd} Z" fill="${tone(snow)}" opacity="0.92"/>`,
          );
        }
      }
    }
  };
  /** Плавная дюна/холм. */
  const dune = (base, amp, phase, fill, op = 1) => {
    let d = `M-20,${H} L-20,${base}`;
    for (let x = 0; x <= W + 20; x += 20) {
      d += ` L${x},${(base + Math.sin(x / 150 + phase) * amp + Math.sin(x / 63 + phase * 2) * amp * 0.25).toFixed(1)}`;
    }
    d += ` L${W + 20},${H} Z`;
    add(`<path d="${d}" fill="${fill}" opacity="${op}"/>`);
  };
  const out = () =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
  return { light, r, tone, grad, radial, blur, add, ridge, dune, out };
}

const star = (c, x, y, s, o) => c.add(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="#fff" opacity="${o.toFixed(2)}"/>`);

/* Тёплый огонёк-«светлячок» на сугробе (для хижины). */
function lantern2(c, x, y) {
  c.add(`<circle cx="${x}" cy="${y}" r="16" fill="${c.radial(x, y, 16, [[0, "#ffd27a", 0.7], [1, "#ffd27a", 0]])}"/><circle cx="${x}" cy="${y}" r="2.2" fill="#fff3c8"/>`);
}

/* ───────── Сцены ───────── */

const scenes = {
  /* Зелёный лес: тёмная чаща, стволы в дымке, листья слева сверху, тропа. */
  forest(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#0e2a1a"], [0.5, "#0a2016"], [1, "#050f0a"]])}"/>`);
    c.add(`<rect width="${W}" height="${H}" fill="${c.radial(560, 520, 700, [[0, "#6fd29a", 0.28], [1, "#6fd29a", 0]])}"/>`);
    for (let i = 0; i < 9; i++) {
      const x = c.r() * W;
      const w = 22 + c.r() * 50;
      c.add(`<rect x="${x.toFixed(0)}" y="0" width="${w.toFixed(0)}" height="${H * 0.82}" fill="${c.tone("#06140d")}" opacity="${(0.35 + c.r() * 0.4).toFixed(2)}" ${c.blur(6 + c.r() * 8)}/>`);
    }
    c.add(`<polygon points="440,0 640,0 560,${H * 0.7} 330,${H * 0.7}" fill="${c.grad([[0, "#9fe8b8", 0.3], [1, "#9fe8b8", 0]])}" ${c.blur(24)}/>`);
    c.add(`<path d="M260,${H} C330,${H * 0.78} 410,${H * 0.72} 430,${H * 0.62} C460,${H * 0.72} 600,${H * 0.8} 700,${H} Z" fill="${c.grad([[0, "#9ad08a", 0.5], [1, "#0b2415", 0.2]])}" ${c.blur(10)}/>`);
    for (let i = 0; i < 16; i++) {
      const x = c.r() * 330;
      const y = c.r() * 380;
      const rot = -50 + c.r() * 100;
      c.add(`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${28 + c.r() * 26}" ry="${12 + c.r() * 10}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="${c.tone(["#7ac24a", "#9bd65a", "#4f9a38"][i % 3])}" opacity="${(0.55 + c.r() * 0.4).toFixed(2)}"/>`);
    }
    c.add(`<rect width="${W}" height="${H}" fill="${c.radial(400, 800, 1100, [[0.55, "#000", 0], [1, "#000", 0.5]])}"/>`);
  },

  /* Закат: фиолетово-оранжевое небо, солнце у горизонта справа, силуэты гор. */
  sunset(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#3a2552"], [0.3, "#6e3d6e"], [0.5, "#d2685f"], [0.62, "#f0a05a"], [1, "#4a2a50"]])}"/>`);
    c.add(`<circle cx="610" cy="${H * 0.57}" r="170" fill="${c.radial(610, H * 0.57, 190, [[0, "#ffe9a8", 0.95], [0.3, "#ffb668", 0.55], [1, "#ff8a5c", 0]])}"/>`);
    c.add(`<circle cx="610" cy="${H * 0.57}" r="22" fill="${c.tone("#fff3c8")}"/>`);
    for (let i = 0; i < 5; i++) {
      c.add(`<ellipse cx="${(c.r() * W).toFixed(0)}" cy="${(H * (0.34 + c.r() * 0.18)).toFixed(0)}" rx="${180 + c.r() * 140}" ry="${10 + c.r() * 12}" fill="${c.tone("#ffb27a")}" opacity="0.28" ${c.blur(8)}/>`);
    }
    c.ridge(H * 0.62, 90, 70, c.tone("#8a4a78"), { op: 0.85 });
    c.ridge(H * 0.68, 120, 60, c.tone("#5b3366"), { op: 0.95 });
    c.ridge(H * 0.76, 100, 55, c.tone("#32204a"));
    c.add(`<rect y="${H * 0.82}" width="${W}" height="${H * 0.18}" fill="${c.grad([[0, "#2a1a40", 0], [1, "#1a1030", 0.85]])}"/>`);
  },

  /* Ночная синева: звёзды, месяц справа сверху, синие горы слоями. */
  night(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#0a1230"], [0.45, "#142a5a"], [0.7, "#1e3f7a"], [1, "#0a1630"]])}"/>`);
    for (let i = 0; i < 130; i++) star(c, c.r() * W, c.r() * H * 0.6, 0.6 + c.r() * 1.7, 0.35 + c.r() * 0.65);
    c.add(`<circle cx="640" cy="200" r="120" fill="${c.radial(640, 200, 130, [[0, "#cfe0ff", 0.5], [1, "#cfe0ff", 0]])}"/>`);
    c.add(`<circle cx="640" cy="200" r="52" fill="${c.tone("#f4f8ff")}"/>`);
    c.add(`<circle cx="668" cy="186" r="48" fill="${c.tone("#0e1c42")}"/>`);
    c.ridge(H * 0.6, 120, 60, c.tone("#2a4f94"), { op: 0.6 });
    c.ridge(H * 0.67, 130, 54, c.tone("#1c3a78"), { op: 0.85 });
    c.ridge(H * 0.76, 120, 50, c.tone("#122a5c"));
    c.add(`<rect y="${H * 0.8}" width="${W}" height="${H * 0.2}" fill="${c.grad([[0, "#0a1c44", 0], [1, "#060e24", 0.9]])}"/>`);
  },

  /* Небо: голубой градиент и пышные облака. */
  sky(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#3f86e0"], [0.5, "#74b2ee"], [1, "#a9d3f6"]])}"/>`);
    const cloud = (cx, cy, s, o) => {
      for (let i = 0; i < 7; i++) {
        const x = cx + (c.r() - 0.5) * 240 * s;
        const y = cy + (c.r() - 0.5) * 60 * s;
        c.add(`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(70 + c.r() * 80) * s}" ry="${(34 + c.r() * 34) * s}" fill="#fff" opacity="${o}" ${c.blur(14 * s)}/>`);
      }
    };
    cloud(120, 130, 1.3, 0.85);
    cloud(660, 90, 1.1, 0.8);
    cloud(520, 520, 1, 0.7);
    cloud(110, 860, 1.4, 0.75);
    cloud(640, 1120, 1.5, 0.8);
    cloud(260, 1400, 1.6, 0.85);
    cloud(700, 1500, 1.2, 0.8);
  },

  /* Лаванда: розово-лиловое небо и поле лаванды. */
  lavender(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#5a3a8a"], [0.3, "#8a58a8"], [0.5, "#d98aa6"], [0.62, "#f0b6a0"], [1, "#4a2a6a"]])}"/>`);
    c.add(`<ellipse cx="400" cy="${H * 0.55}" rx="420" ry="90" fill="${c.tone("#ffd2a8")}" opacity="0.45" ${c.blur(26)}/>`);
    c.dune(H * 0.6, 22, 1, c.tone("#8a5aa0"), 0.8);
    c.dune(H * 0.66, 26, 3, c.tone("#6a3f8a"), 0.95);
    c.add(`<rect y="${H * 0.66}" width="${W}" height="${H * 0.34}" fill="${c.grad([[0, "#6a3f8a"], [1, "#3a1f5a"]])}"/>`);
    for (let row = 0; row < 9; row++) {
      const y = H * 0.68 + row * row * 6 + row * 40;
      const size = 0.4 + row * 0.22;
      const n = 22 - row * 2;
      for (let i = 0; i < n; i++) {
        const x = (i + c.r() * 0.7) * (W / n) - 10;
        const hgt = (60 + c.r() * 60) * size;
        const col = ["#8a5ec8", "#a273dc", "#6a44a8", "#b88af0"][Math.floor(c.r() * 4)];
        c.add(`<path d="M${x.toFixed(0)},${(y + 30 * size).toFixed(0)} Q${(x + 4 * size).toFixed(0)},${(y - hgt * 0.5).toFixed(0)} ${(x + 2).toFixed(0)},${(y - hgt).toFixed(0)}" stroke="${c.tone(col)}" stroke-width="${(6 * size).toFixed(1)}" stroke-linecap="round" fill="none" opacity="0.95"/>`);
        c.add(`<path d="M${x.toFixed(0)},${(y + 30 * size).toFixed(0)} L${(x - 1).toFixed(0)},${(y - hgt * 0.1).toFixed(0)}" stroke="${c.tone("#4a8a4a")}" stroke-width="${(1.6 * size).toFixed(1)}" fill="none" opacity="0.8"/>`);
      }
    }
  },

  /* Пустыня: тёплые барханы. */
  desert(c) {
    const n = !c.light;
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad(n ? [[0, "#0a1030"], [0.35, "#1c2a5c"], [0.55, "#3d3f7a"], [1, "#1a1530"]] : [[0, "#e49a58"], [0.35, "#f0b87a"], [0.55, "#f6cf9c"], [1, "#a8683a"]])}"/>`);
    if (c.light) c.add(`<circle cx="560" cy="${H * 0.28}" r="150" fill="${c.radial(560, H * 0.28, 170, [[0, "#fff2cc", 0.6], [1, "#fff2cc", 0]])}"/>`);
    c.dune(H * 0.5, 40, 0.5, c.tone(n ? "#4a4a86" : "#d89a62"), 0.85);
    c.dune(H * 0.58, 50, 2, c.tone(n ? "#3a3870" : "#c4823f"));
    c.dune(H * 0.68, 60, 4, c.tone(n ? "#2c2a58" : "#a86a35"));
    c.dune(H * 0.8, 50, 1, c.tone(n ? "#1e1c40" : "#8a5230"));
    c.add(`<path d="M-20,${H * 0.62} Q300,${H * 0.56} 820,${H * 0.7} L820,${H} L-20,${H} Z" fill="${c.grad(n ? [[0, "#8a8ad0", 0.12], [1, "#0a0818", 0.4]] : [[0, "#ffe0b0", 0.18], [1, "#6a3a22", 0.4]])}"/>`);
  },

  /* Море: небо и слои волн с пеной. */
  sea(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#9fc8ee"], [0.3, "#b9d6ee"], [0.42, "#3f7fb8"], [1, "#0e3a6e"]])}"/>`);
    for (let i = 0; i < 4; i++) {
      c.add(`<ellipse cx="${(c.r() * W).toFixed(0)}" cy="${(H * (0.06 + c.r() * 0.2)).toFixed(0)}" rx="${150 + c.r() * 120}" ry="${30 + c.r() * 24}" fill="#fff" opacity="0.7" ${c.blur(14)}/>`);
    }
    const waves = [
      [0.42, "#4a88bd", 14],
      [0.5, "#2f6fa8", 26],
      [0.6, "#1f5a96", 40],
      [0.72, "#134a82", 58],
      [0.86, "#0c3a6e", 74],
    ];
    waves.forEach(([y, col, amp], i) => {
      c.dune(H * y, amp, i * 1.7, c.tone(col));
      /* пена на гребнях */
      let d = "";
      for (let x = 0; x <= W; x += 14) {
        const yy = H * y + Math.sin(x / 150 + i * 1.7) * amp + Math.sin(x / 63 + i * 3.4) * amp * 0.25;
        d += `${x === 0 ? "M" : " L"}${x},${yy.toFixed(1)}`;
      }
      c.add(`<path d="${d}" stroke="#fff" stroke-width="${3 + i * 1.6}" fill="none" opacity="${0.5 + i * 0.08}" stroke-linecap="round" ${c.blur(1.5)}/>`);
    });
  },

  /* Горы: снежные вершины, ель на переднем плане. */
  mountains(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#4a8fd8"], [0.45, "#8cc0ee"], [0.7, "#cfe4f6"], [1, "#2a5a8a"]])}"/>`);
    c.ridge(H * 0.55, 260, 130, c.tone("#6a8fb8"), { op: 0.85, snow: "#f4f9ff" });
    c.ridge(H * 0.64, 300, 120, c.tone("#4a6f9c"), { snow: "#ffffff" });
    c.ridge(H * 0.74, 160, 70, c.tone("#2c5a60"));
    c.add(`<rect y="${H * 0.78}" width="${W}" height="${H * 0.22}" fill="${c.grad([[0, "#1f4a50"], [1, "#0e2a30"]])}"/>`);
    for (let i = 0; i < 26; i++) {
      const x = c.r() * W;
      const y = H * (0.76 + c.r() * 0.2);
      const s = 0.7 + c.r() * 1.1;
      c.add(`<path d="M${x.toFixed(0)},${(y - 80 * s).toFixed(0)} L${(x + 26 * s).toFixed(0)},${y.toFixed(0)} L${(x - 26 * s).toFixed(0)},${y.toFixed(0)} Z" fill="${c.tone(["#0f3a2c", "#14463a", "#0a2c24"][i % 3])}"/>`);
    }
  },

  /* Осенний лес: оранжевые кроны, золотой свет, тропа. */
  autumn(c) {
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad([[0, "#a8541a"], [0.4, "#d98a2a"], [0.75, "#b8541a"], [1, "#4a200e"]])}"/>`);
    c.add(`<rect width="${W}" height="${H}" fill="${c.radial(420, 640, 520, [[0, "#ffe08a", 0.55], [1, "#ffe08a", 0]])}"/>`);
    for (let i = 0; i < 8; i++) {
      const x = c.r() * W;
      c.add(`<rect x="${x.toFixed(0)}" y="${(H * 0.05).toFixed(0)}" width="${10 + c.r() * 36}" height="${H * 0.78}" fill="${c.tone("#3a1a0c")}" opacity="${(0.45 + c.r() * 0.4).toFixed(2)}" ${c.blur(2 + c.r() * 5)}/>`);
    }
    for (let i = 0; i < 70; i++) {
      const x = c.r() * W;
      const y = c.r() * H * 0.62;
      c.add(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(18 + c.r() * 46).toFixed(0)}" fill="${c.tone(["#e8741a", "#f0a02a", "#c4501a", "#f4c24a"][i % 4])}" opacity="${(0.4 + c.r() * 0.45).toFixed(2)}" ${c.blur(5)}/>`);
    }
    c.add(`<path d="M250,${H} C330,${H * 0.82} 400,${H * 0.76} 420,${H * 0.66} C450,${H * 0.76} 560,${H * 0.84} 650,${H} Z" fill="${c.grad([[0, "#f0b050", 0.55], [1, "#6a2e10", 0.35]])}" ${c.blur(8)}/>`);
    for (let i = 0; i < 60; i++) {
      const x = c.r() * W;
      const y = H * (0.7 + c.r() * 0.3);
      c.add(`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="9" ry="4" transform="rotate(${(c.r() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="${c.tone(["#e8741a", "#f4c24a", "#c4501a"][i % 3])}" opacity="0.85"/>`);
    }
    c.add(`<rect width="${W}" height="${H}" fill="${c.radial(400, 800, 1100, [[0.55, "#000", 0], [1, "#2a0e04", 0.5]])}"/>`);
  },

  /* Хижина под снегом: бревенчатый домик, сугробы со всех сторон; в тёмной теме - ночь, светящиеся окна и дымок. */
  hut(c) {
    const night = !c.light;
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad(night ? [[0, "#0a1422"], [0.4, "#16293e"], [0.7, "#2a4560"], [1, "#4a6a86"]] : [[0, "#6f8fae"], [0.45, "#9db8cf"], [0.75, "#c9dae8"], [1, "#e8f0f6"]])}"/>`);
    if (night) {
      for (let i = 0; i < 90; i++) star(c, c.r() * W, c.r() * H * 0.5, 0.6 + c.r() * 1.4, 0.3 + c.r() * 0.65);
      c.add(`<circle cx="640" cy="${H * 0.1}" r="95" fill="${c.radial(640, H * 0.1, 95, [[0, "#dfe9ff", 0.4], [1, "#dfe9ff", 0]])}"/><circle cx="640" cy="${H * 0.1}" r="30" fill="#f3f7ff"/>`);
    }
    /* дальние заснеженные ёлки */
    const pine = (x, y, sc, col, snow) => {
      for (let k = 0; k < 4; k++) {
        const w = (60 - k * 12) * sc;
        const top = y - (k + 1) * 54 * sc;
        const bot = y - k * 54 * sc + 12 * sc;
        c.add(`<path d="M${x},${top} L${x + w},${bot} L${x - w},${bot} Z" fill="${c.tone(col)}"/><path d="M${x},${top} L${x + w * 0.6},${top + (bot - top) * 0.55} Q${x},${top + (bot - top) * 0.42} ${x - w * 0.6},${top + (bot - top) * 0.55} Z" fill="${c.tone(snow)}"/>`);
      }
    };
    const ground = H * 0.66;
    for (const [x, sc] of [[60, 0.9], [150, 0.7], [250, 0.55], [560, 0.55], [650, 0.75], [745, 1]]) pine(x, ground - 20 + (sc < 0.8 ? -10 : 0), sc, night ? "#1b3a46" : "#4a7480", night ? "#9fb4c6" : "#f2f7fa");
    c.dune(ground - 18, 14, 0.7, c.tone(night ? "#8fa6ba" : "#e4eef5"));
    /* домик */
    const hx = 400;
    const base = ground + 40;
    const hutW = 280;
    const hutH = 170;
    c.add(`<ellipse cx="${hx}" cy="${base + 6}" rx="${hutW * 0.62}" ry="16" fill="#000" opacity="${night ? 0.3 : 0.12}" ${c.blur(8)}/>`);
    c.add(`<rect x="${hx - hutW / 2}" y="${base - hutH}" width="${hutW}" height="${hutH}" fill="${c.tone(night ? "#4a2c1a" : "#8a5a38")}"/>`);
    for (let i = 1; i < 8; i++) {
      const y = base - hutH + i * (hutH / 8);
      c.add(`<path d="M${hx - hutW / 2},${y} H${hx + hutW / 2}" stroke="${c.tone(night ? "#2c180c" : "#5e3a20")}" stroke-width="3"/>`);
      c.add(`<circle cx="${hx - hutW / 2 + 5}" cy="${y - hutH / 16}" r="${hutH / 17}" fill="${c.tone(night ? "#5c3a22" : "#a06c44")}"/><circle cx="${hx + hutW / 2 - 5}" cy="${y - hutH / 16}" r="${hutH / 17}" fill="${c.tone(night ? "#5c3a22" : "#a06c44")}"/>`);
    }
    /* окна и дверь */
    const win = (x) => {
      if (night) c.add(`<circle cx="${x + 26}" cy="${base - 100}" r="80" fill="${c.radial(x + 26, base - 100, 80, [[0, "#ffd27a", 0.55], [1, "#ffb64a", 0]])}"/>`);
      c.add(`<rect x="${x}" y="${base - 126}" width="52" height="46" rx="3" fill="${night ? "#ffd887" : "#bcdcf0"}" stroke="${c.tone("#2c180c")}" stroke-width="4"/><path d="M${x + 26},${base - 126} V${base - 80} M${x},${base - 103} H${x + 52}" stroke="${c.tone("#2c180c")}" stroke-width="3"/>`);
    };
    win(hx - 112);
    win(hx + 60);
    c.add(`<rect x="${hx - 24}" y="${base - 92}" width="48" height="92" rx="4" fill="${c.tone(night ? "#2c180c" : "#5e3a20")}"/><circle cx="${hx + 14}" cy="${base - 46}" r="3.5" fill="#ffd27a"/>`);
    if (night) c.add(`<path d="M${hx - 60},${base} L${hx - 24},${base - 8} L${hx + 24},${base - 8} L${hx + 60},${base} Z" fill="#ffd27a" opacity="0.18"/>`);
    /* крыша с шапкой снега */
    c.add(`<path d="M${hx - hutW / 2 - 26},${base - hutH + 6} L${hx},${base - hutH - 92} L${hx + hutW / 2 + 26},${base - hutH + 6} Z" fill="${c.tone(night ? "#3a2018" : "#7a4a30")}"/>`);
    c.add(`<path d="M${hx - hutW / 2 - 34},${base - hutH + 14} L${hx},${base - hutH - 104} L${hx + hutW / 2 + 34},${base - hutH + 14} Q${hx + hutW / 2 + 10},${base - hutH + 4} ${hx + hutW / 2 - 10},${base - hutH + 22} Q${hx + 60},${base - hutH + 6} ${hx + 30},${base - hutH + 26} Q${hx},${base - hutH + 8} ${hx - 30},${base - hutH + 26} Q${hx - 60},${base - hutH + 6} ${hx - hutW / 2 + 10},${base - hutH + 22} Q${hx - hutW / 2 - 10},${base - hutH + 4} ${hx - hutW / 2 - 34},${base - hutH + 14} Z" fill="${c.tone(night ? "#dbe6f0" : "#ffffff")}"/>`);
    /* труба, снег на ней и дымок */
    c.add(`<rect x="${hx + 52}" y="${base - hutH - 92}" width="30" height="64" fill="${c.tone(night ? "#4a3a36" : "#7a6a64")}"/><rect x="${hx + 46}" y="${base - hutH - 100}" width="42" height="14" rx="6" fill="${c.tone(night ? "#dbe6f0" : "#ffffff")}"/>`);
    for (let i = 0; i < 5; i++) c.add(`<circle cx="${hx + 68 + i * 14 + (c.r() - 0.5) * 8}" cy="${base - hutH - 120 - i * 34}" r="${14 + i * 7}" fill="${night ? "#9fb0c2" : "#ffffff"}" opacity="${(0.5 - i * 0.08).toFixed(2)}" ${c.blur(6)}/>`);
    /* сугробы по всей ширине, налезают на дом */
    c.dune(base - 16, 12, 2, c.tone(night ? "#c4d4e2" : "#f4f9fc"));
    c.dune(base + 40, 20, 4.2, c.tone(night ? "#a8bccd" : "#ebf3f8"));
    c.dune(base + 110, 26, 1.1, c.tone(night ? "#8da5ba" : "#e0ecf4"));
    c.dune(base + 190, 30, 3.3, c.tone(night ? "#6f8aa2" : "#d4e4ef"));
    c.dune(base + 300, 34, 0.4, c.tone(night ? "#58728a" : "#c8dbe8"));
    c.add(`<rect y="${base + 330}" width="${W}" height="${H}" fill="${c.tone(night ? "#46607a" : "#bdd3e2")}"/>`);
    /* верхний сугроб-«шапка» кромки неба и снегопад */
    for (let i = 0; i < 130; i++) star(c, c.r() * W, c.r() * H, 1 + c.r() * 2.6, 0.45 + c.r() * 0.5);
    if (night) for (let i = 0; i < 6; i++) lantern2(c, 40 + i * 140 + c.r() * 40, base + 60 + (i % 3) * 50);
  },

  /* Зимний лес: ёлки ровными рядами по всей ширине; в тёмной теме - ночь и тёплые фонарики. */
  winter(c) {
    const night = !c.light;
    const sky = night ? [[0, "#0b1624"], [0.45, "#16293c"], [0.75, "#243c52"], [1, "#35516a"]] : [[0, "#5a6e82"], [0.4, "#8ea2b4"], [0.7, "#c4d2de"], [1, "#e8eff4"]];
    c.add(`<rect width="${W}" height="${H}" fill="${c.grad(sky)}"/>`);
    if (night) for (let i = 0; i < 70; i++) star(c, c.r() * W, c.r() * H * 0.45, 0.6 + c.r() * 1.3, 0.3 + c.r() * 0.6);
    const pine = (x, y, s, col, snow) => {
      for (let k = 0; k < 5; k++) {
        const w = (70 - k * 11) * s;
        const top = y - (k + 1) * 62 * s;
        const bot = y - k * 62 * s + 14 * s;
        c.add(`<path d="M${x},${top} L${x + w},${bot} L${x - w},${bot} Z" fill="${c.tone(col)}"/>`);
        c.add(`<path d="M${x},${top} L${x + w * 0.62},${top + (bot - top) * 0.55} Q${x},${top + (bot - top) * 0.42} ${x - w * 0.62},${top + (bot - top) * 0.55} Z" fill="${c.tone(snow)}" opacity="0.95"/>`);
      }
      c.add(`<rect x="${x - 6 * s}" y="${y}" width="${12 * s}" height="${26 * s}" fill="${c.tone(night ? "#1a1412" : "#3a2a22")}"/>`);
    };
    const lantern = (x, y, s) => {
      c.add(`<circle cx="${x}" cy="${y}" r="${70 * s}" fill="${c.radial(x, y, 70 * s, [[0, "#ffd27a", 0.55], [0.4, "#ffb64a", 0.18], [1, "#ffb64a", 0]])}"/>`);
      c.add(`<rect x="${x - 1.6 * s}" y="${y}" width="${3.2 * s}" height="${60 * s}" fill="#1c1a1e"/>`);
      c.add(`<rect x="${x - 7 * s}" y="${y - 9 * s}" width="${14 * s}" height="${18 * s}" rx="${3 * s}" fill="#ffe3a0" stroke="#3a2a1a" stroke-width="${1.6 * s}"/>`);
      c.add(`<path d="M${x - 9 * s},${y - 9 * s} L${x},${y - 17 * s} L${x + 9 * s},${y - 9 * s} Z" fill="#2a2026"/>`);
    };
    c.add(`<rect y="${H * 0.45}" width="${W}" height="${H * 0.55}" fill="${c.grad(night ? [[0, "#35516a", 0], [1, "#5a7690", 0.8]] : [[0, "#c4d2de", 0], [1, "#e8eff4", 0.9]])}"/>`);
    /* Ряды от дальнего к ближнему; в каждом ёлки стоят с равным шагом и небольшим разбросом. */
    const rows = [
      { y: 0.5, n: 9, s: 0.5, col: "#5a7a86", snow: "#e6eef2", dark: "#2c4658", dsnow: "#9fb4c6" },
      { y: 0.6, n: 8, s: 0.7, col: "#46707a", snow: "#eef4f7", dark: "#213d4c", dsnow: "#b0c2d2" },
      { y: 0.72, n: 6, s: 1, col: "#2e5a5a", snow: "#f4f8fa", dark: "#183440", dsnow: "#c2d2de" },
      { y: 0.86, n: 5, s: 1.45, col: "#1f4a4a", snow: "#ffffff", dark: "#10282f", dsnow: "#d2dfe9" },
    ];
    rows.forEach((row, ri) => {
      const step = W / row.n;
      for (let i = 0; i < row.n; i++) {
        const x = step * (i + 0.5) + (c.r() - 0.5) * step * 0.35 + (ri % 2 ? step * 0.25 : 0);
        pine(x, H * row.y + (c.r() - 0.5) * 24, row.s * (0.9 + c.r() * 0.25), night ? row.dark : row.col, night ? row.dsnow : row.snow);
      }
    });
    if (night) for (let i = 0; i < 6; i++) lantern((W / 6) * (i + 0.5) + (c.r() - 0.5) * 24, H * (0.58 + (i % 3) * 0.045), 0.9);
    if (night) for (let i = 0; i < 4; i++) lantern(70 + i * 220 + (c.r() - 0.5) * 30, H * (0.9 + (i % 2) * 0.03), 1.4);
    c.dune(H * 0.93, 14, 1, c.tone(night ? "#a9bccd" : "#f4f8fb"));
    for (let i = 0; i < 110; i++) star(c, c.r() * W, c.r() * H, 1 + c.r() * 2.6, 0.5 + c.r() * 0.5);
  },
};

/* ───────── Тёмная тема: затемнение сцены и «ночные» детали, чтобы сразу было видно, что тема тёмная ───────── */
const DIM = { sunset: 0.38, sky: 0.62, sea: 0.5, mountains: 0.55, autumn: 0.45, lavender: 0.4 };

const moon = (c, x, y, r) => {
  c.add(`<circle cx="${x}" cy="${y}" r="${r * 2.8}" fill="${c.radial(x, y, r * 2.8, [[0, "#dfe9ff", 0.45], [1, "#dfe9ff", 0]])}"/>`);
  c.add(`<circle cx="${x}" cy="${y}" r="${r}" fill="#f3f7ff"/>`);
  c.add(`<circle cx="${x - r * 0.3}" cy="${y - r * 0.2}" r="${r * 0.18}" fill="#d5dff2"/><circle cx="${x + r * 0.35}" cy="${y + r * 0.3}" r="${r * 0.13}" fill="#d5dff2"/>`);
};
const skyStars = (c, n, maxY) => {
  for (let i = 0; i < n; i++) star(c, c.r() * W, c.r() * maxY, 0.6 + c.r() * 1.5, 0.35 + c.r() * 0.6);
};
const fireflies = (c, n, y0, y1, col = "#e8ff8a") => {
  for (let i = 0; i < n; i++) {
    const x = c.r() * W;
    const y = y0 + c.r() * (y1 - y0);
    c.add(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="14" fill="${c.radial(x, y, 14, [[0, col, 0.7], [1, col, 0]])}"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.2" fill="#fffbd0"/>`);
  }
};
const lamp = (c, x, y, s = 1) => {
  c.add(`<circle cx="${x}" cy="${y}" r="${60 * s}" fill="${c.radial(x, y, 60 * s, [[0, "#ffd27a", 0.55], [0.4, "#ffb64a", 0.18], [1, "#ffb64a", 0]])}"/>`);
  c.add(`<rect x="${x - 1.5 * s}" y="${y}" width="${3 * s}" height="${50 * s}" fill="#1c1a1e"/>`);
  c.add(`<rect x="${x - 6 * s}" y="${y - 8 * s}" width="${12 * s}" height="${16 * s}" rx="${2.5 * s}" fill="#ffe3a0" stroke="#3a2a1a" stroke-width="${1.4 * s}"/>`);
  c.add(`<path d="M${x - 8 * s},${y - 8 * s} L${x},${y - 15 * s} L${x + 8 * s},${y - 8 * s} Z" fill="#2a2026"/>`);
};
const campfire = (c, x, y) => {
  c.add(`<circle cx="${x}" cy="${y}" r="90" fill="${c.radial(x, y, 90, [[0, "#ffb050", 0.6], [0.5, "#ff8a30", 0.2], [1, "#ff8a30", 0]])}"/>`);
  c.add(`<path d="M${x - 16},${y + 8} L${x + 16},${y - 2} M${x - 16},${y - 2} L${x + 16},${y + 8}" stroke="#4a2a14" stroke-width="5" stroke-linecap="round"/>`);
  c.add(`<path d="M${x},${y - 28} Q${x + 12},${y - 10} ${x + 7},${y} Q${x},${y + 4} ${x - 7},${y} Q${x - 12},${y - 12} ${x},${y - 28} Z" fill="#ff9a2a"/><path d="M${x},${y - 16} Q${x + 5},${y - 6} ${x + 2},${y} Q${x - 4},${y} ${x - 4},${y - 6} Z" fill="#ffe27a"/>`);
};
const cabin = (c, x, y, s = 1) => {
  c.add(`<circle cx="${x}" cy="${y - 10 * s}" r="${70 * s}" fill="${c.radial(x, y - 10 * s, 70 * s, [[0, "#ffd27a", 0.4], [1, "#ffd27a", 0]])}"/>`);
  c.add(`<rect x="${x - 26 * s}" y="${y - 22 * s}" width="${52 * s}" height="${30 * s}" fill="#1a1620"/><path d="M${x - 32 * s},${y - 22 * s} L${x},${y - 46 * s} L${x + 32 * s},${y - 22 * s} Z" fill="#14101a"/>`);
  c.add(`<rect x="${x - 14 * s}" y="${y - 14 * s}" width="${10 * s}" height="${10 * s}" fill="#ffd27a"/><rect x="${x + 5 * s}" y="${y - 14 * s}" width="${10 * s}" height="${10 * s}" fill="#ffd27a"/>`);
};

const nightDetails = {
  forest(c) {
    moon(c, 620, 150, 34);
    fireflies(c, 28, H * 0.3, H * 0.85);
  },
  sunset(c) {
    skyStars(c, 80, H * 0.32);
    moon(c, 160, 180, 30);
    fireflies(c, 14, H * 0.74, H * 0.9, "#ffd27a");
  },
  night(c) {
    /* падающая звезда и домик с тёплыми окнами у подножия гор */
    c.add(`<path d="M120 120 L330 210" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><path d="M120 120 L220 163" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".25"/>`);
    cabin(c, 210, H * 0.74, 1.3);
    cabin(c, 590, H * 0.78, 1);
  },
  sky(c) {
    skyStars(c, 120, H * 0.7);
    moon(c, 600, 190, 42);
  },
  lavender(c) {
    skyStars(c, 70, H * 0.3);
    moon(c, 620, 170, 32);
    fireflies(c, 36, H * 0.66, H * 0.95);
  },
  desert(c) {
    skyStars(c, 110, H * 0.45);
    moon(c, 580, 200, 40);
    campfire(c, 260, H * 0.74);
    /* силуэты кактусов */
    for (const [x, y, sc] of [[110, H * 0.66, 1], [690, H * 0.7, 1.3]]) {
      c.add(`<g fill="#0e1424"><rect x="${x - 7 * sc}" y="${y - 70 * sc}" width="${14 * sc}" height="${70 * sc}" rx="${7 * sc}"/><rect x="${x - 30 * sc}" y="${y - 46 * sc}" width="${10 * sc}" height="${26 * sc}" rx="${5 * sc}"/><rect x="${x - 30 * sc}" y="${y - 28 * sc}" width="${30 * sc}" height="${9 * sc}" rx="${4 * sc}"/><rect x="${x + 20 * sc}" y="${y - 56 * sc}" width="${10 * sc}" height="${26 * sc}" rx="${5 * sc}"/><rect x="${x}" y="${y - 38 * sc}" width="${28 * sc}" height="${9 * sc}" rx="${4 * sc}"/></g>`);
    }
  },
  sea(c) {
    skyStars(c, 90, H * 0.4);
    moon(c, 560, 160, 38);
    /* лунная дорожка на воде */
    for (let i = 0; i < 16; i++) {
      const y = H * 0.44 + i * 38;
      const w = 30 + i * 9 + c.r() * 20;
      c.add(`<ellipse cx="${(560 + (c.r() - 0.5) * 30).toFixed(0)}" cy="${y}" rx="${w}" ry="3" fill="#dfe9ff" opacity="${(0.55 - i * 0.025).toFixed(2)}"/>`);
    }
  },
  mountains(c) {
    skyStars(c, 100, H * 0.5);
    moon(c, 190, 210, 36);
    cabin(c, 560, H * 0.8, 1.2);
    lamp(c, 380, H * 0.82, 0.9);
  },
  autumn(c) {
    fireflies(c, 30, H * 0.2, H * 0.8, "#ffc24a");
    lamp(c, 150, H * 0.72, 1.1);
    lamp(c, 660, H * 0.74, 1.1);
    lamp(c, 400, H * 0.62, 0.8);
  },
};

for (const [name, fn] of Object.entries(scenes)) {
  for (const mode of ["dark", "light"]) {
    uid = 0;
    const c = ctx(mode === "light", [...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7), mode === "dark" ? DIM[name] ?? 0 : 0);
    fn(c);
    if (mode === "dark") nightDetails[name]?.(c);
    writeFileSync(join(OUT, `scene-${name}-${mode}.svg`), c.out());
  }
}
console.log("done:", Object.keys(scenes).length * 2, "files");
