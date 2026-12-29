/** Растительность и камни острова: рисуются мазками (листья, лепестки, грани), а не сплошными кругами. */
import { TAU, makeCanvas, random } from "./iso";

export type FloraKind = "oak" | "pine" | "blossom" | "gold" | "bush" | "palm" | "rock" | "flowers" | "grass";

export interface Flora {
  cv: HTMLCanvasElement;
  /** Размер и опорная точка (низ) в единицах мира. */
  w: number;
  h: number;
  ax: number;
  ay: number;
}

type G = CanvasRenderingContext2D;

const LEAVES: Record<"oak" | "blossom" | "gold" | "bush", string[][]> = {
  oak: [["#1f5b3a", "#2f7d42", "#4d9c47", "#7cc153", "#b4dd6a"], ["#2a6030", "#44893a", "#69a93e", "#99c94a", "#d0e36c"], ["#17524a", "#24705a", "#38906a", "#5cb27a", "#97d48c"]],
  blossom: [["#8f3f66", "#c25c86", "#e37fa4", "#f6a9c1", "#ffd9e4"]],
  gold: [["#8a4a1c", "#c0702a", "#e09a34", "#f2bf48", "#ffe27c"]],
  bush: [["#1f5b3a", "#357f40", "#58a246", "#86c553", "#bfe06c"], ["#24583a", "#3a7c48", "#579c55", "#80bb62", "#b2d879"]],
};

/** Крона из комков, каждый - сотня листьев, освещённых слева сверху. */
function canopy(g: G, clumps: readonly (readonly [number, number, number])[], tones: string[], seed: number) {
  const r = random(seed);
  for (const [cx, cy, cr] of clumps) {
    g.fillStyle = tones[0];
    g.beginPath();
    g.ellipse(cx, cy + cr * 0.12, cr * 0.93, cr * 0.86, 0, 0, TAU);
    g.fill();
    const n = Math.round(cr * cr * 0.3);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * cr;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9;
      const light = (-(x - cx) * 0.55 - (y - cy) * 0.85) / cr + (r() - 0.5) * 0.7;
      g.fillStyle = tones[light > 0.62 ? 4 : light > 0.24 ? 3 : light > -0.14 ? 2 : light > -0.55 ? 1 : 0];
      g.beginPath();
      g.ellipse(x, y, 2.6 + r() * 1.8, 1.5 + r(), r() * 3, 0, TAU);
      g.fill();
    }
  }
}

function trunk(g: G, x: number, base: number, top: number, width: number) {
  const grd = g.createLinearGradient(x - width, 0, x + width, 0);
  grd.addColorStop(0, "#a87544");
  grd.addColorStop(1, "#4e2f1c");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - width * 1.35, base + 2);
  g.quadraticCurveTo(x - width * 0.45, base - 6, x - width * 0.4, top);
  g.lineTo(x + width * 0.4, top);
  g.quadraticCurveTo(x + width * 0.45, base - 6, x + width * 1.5, base + 2);
  g.quadraticCurveTo(x, base - 2, x - width * 1.35, base + 2);
  g.fill();
}

const SIZE: Record<FloraKind, [number, number, number, number]> = {
  oak: [84, 100, 42, 94],
  blossom: [84, 100, 42, 94],
  gold: [84, 100, 42, 94],
  pine: [58, 108, 29, 102],
  bush: [44, 34, 22, 29],
  palm: [96, 104, 44, 98],
  rock: [52, 40, 26, 33],
  flowers: [34, 22, 17, 17],
  grass: [24, 22, 12, 19],
};

function paint(g: G, kind: FloraKind, variant: number) {
  const r = random(97 + variant * 31 + kind.length);
  if (kind === "oak" || kind === "blossom" || kind === "gold") {
    trunk(g, 42, 94, 56, 8);
    const tones = LEAVES[kind][variant % LEAVES[kind].length];
    canopy(g, [[42, 40, 23], [23, 57, 18], [61, 56, 19], [42, 61, 20], [33, 27, 15], [55, 31, 14]], tones, 5 + variant);
  } else if (kind === "pine") {
    trunk(g, 29, 102, 70, 5);
    const tones = variant % 2 ? ["#123f3a", "#1f5e4a", "#35805a", "#63a96a"] : ["#164433", "#27643c", "#418845", "#77b355"];
    for (let k = 0; k < 4; k++) {
      const top = 4 + k * 17, bottom = 42 + k * 17, half = 13 + k * 4.6;
      for (const [color, side] of [[tones[2], -1], [tones[0], 1]] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(29, top);
        g.quadraticCurveTo(29 + side * half * 0.4, bottom - 14, 29 + side * half, bottom);
        for (let i = 3; i >= 0; i--) g.lineTo(29 + side * half * (i / 4), bottom - (i % 2 ? 6 : 0) + r() * 3);
        g.closePath();
        g.fill();
      }
      for (let i = 0; i < 26; i++) {
        const t = r(), x = 29 + (r() - 0.62) * half * 1.5 * t;
        g.fillStyle = tones[x < 27 ? 3 : 1];
        g.fillRect(x, top + 8 + t * (bottom - top - 12), 1.4, 3.4);
      }
    }
  } else if (kind === "bush") {
    canopy(g, [[14, 21, 10], [30, 21, 10], [22, 15, 12]], LEAVES.bush[variant % 2], 11 + variant);
    if (variant % 2) for (let i = 0; i < 9; i++) {
      g.fillStyle = "#fff3b0";
      g.beginPath();
      g.arc(10 + r() * 24, 8 + r() * 17, 1.4, 0, TAU);
      g.fill();
    }
  } else if (kind === "palm") {
    g.strokeStyle = "#8a5c33";
    g.lineCap = "round";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(44, 97);
    g.quadraticCurveTo(36, 66, 50, 36);
    g.stroke();
    g.strokeStyle = "#c39058";
    g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(37 + Math.abs(i - 4), 90 - i * 6);
      g.lineTo(46 + Math.abs(i - 4) * 0.6, 88 - i * 6);
      g.stroke();
    }
    for (const [ex, ey, color] of [[6, 46, "#236b38"], [90, 50, "#2c7a3a"], [16, 16, "#3f9444"], [82, 16, "#4fa648"], [50, 4, "#6cbc4c"], [66, 58, "#2c7a3a"]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(50, 36);
      g.quadraticCurveTo((50 + ex) / 2, Math.min(36, ey) - 20, ex, ey);
      g.quadraticCurveTo((50 + ex) / 2, Math.min(36, ey) - 2, 50, 40);
      g.fill();
    }
    g.fillStyle = "#6b4220";
    for (const [x, y] of [[46, 40], [54, 41], [50, 45]]) {
      g.beginPath();
      g.arc(x, y, 4, 0, TAU);
      g.fill();
    }
  } else if (kind === "rock") {
    const pts = [[5, 32], [8, 19], [18, 8], [32, 6], [43, 15], [48, 29], [38, 36], [16, 37]];
    const facet = (ids: number[], color: string) => {
      g.fillStyle = color;
      g.beginPath();
      ids.forEach((i, k) => (k ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1])));
      g.closePath();
      g.fill();
    };
    facet([0, 1, 2, 3, 4, 5, 6, 7], "#8d8a92");
    facet([1, 2, 3, 4], variant % 2 ? "#d8d2c6" : "#c8c6cc");
    facet([0, 1, 4, 7], "#a9a5aa");
    facet([4, 5, 6], "#6a6874");
    g.fillStyle = "#6f9c46";
    for (let i = 0; i < 26; i++) g.fillRect(12 + r() * 20, 8 + r() * 8, 2.4, 1.6);
  } else if (kind === "flowers") {
    const petal = ["#ffffff", "#ffd45c", "#f58fb0", "#b79bf2", "#ff8a5c"][variant % 5];
    for (let i = 0; i < 9; i++) {
      const x = 4 + r() * 26, y = 4 + r() * 13;
      g.fillStyle = "#3f8a3c";
      g.fillRect(x - 0.5, y, 1.2, 5);
      g.fillStyle = petal;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(x + Math.cos((k / 5) * TAU) * 1.9, y + Math.sin((k / 5) * TAU) * 1.5, 1.5, 0, TAU);
        g.fill();
      }
      g.fillStyle = "#f0a81e";
      g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
  } else {
    g.lineCap = "round";
    for (let i = 0; i < 13; i++) {
      const x = 5 + r() * 14;
      g.strokeStyle = ["#3f8a3c", "#69ad44", "#a2cf55"][i % 3];
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, 19);
      g.quadraticCurveTo(x, 12, x + (r() - 0.5) * 12, 3 + r() * 9);
      g.stroke();
    }
  }
}

/** Спрайт с плотностью `res` пикселей на единицу мира; `scale` - размер растения. */
export function floraSprite(kind: FloraKind, variant: number, res: number, scale = 1): Flora {
  const [w, h, ax, ay] = SIZE[kind];
  const { cv, g } = makeCanvas(w * scale * res, h * scale * res);
  g.scale(scale * res, scale * res);
  paint(g, kind, variant);
  return { cv, w: w * scale, h: h * scale, ax: ax * scale, ay: ay * scale };
}
