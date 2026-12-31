/**
 * Коллекция «Зимняя сказка 2027» (скины 83-92): Санта, пингвин, белый медведь, полярный лис, снежная сова,
 * эльф, Снегурочка, Щелкунчик, полярник, фейерверк.
 *
 * Как и «Праздничные»: овечка остаётся собой (круглая шерсть, чёрная мордочка, глаза из `drawCreature`), меняются костюм и силуэт.
 * Три слоя: неподвижное тело (попадает в общий кэш-спрайт), неподвижные детали поверх мордочки (борода, усы) и подвижные
 * части - каждая один раз рисуется в свой маленький спрайт и на кадре только сдвигается и поворачивается.
 * Координаты: радиус тела = 1, мордочка смотрит вправо-вниз (45°), «верх» - это -y.
 */
import type { Skin, SkinDeco } from "./flockSkins";
import { disc, fluff, lin, rad, sparkle } from "./flockLegendaryDeco";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const REF = Math.PI / 4;

// ---------- примитивы ----------
function shape(c: C, fill: string | CanvasGradient, edge: string | null, draw: () => void, w = 0.04) {
  c.beginPath();
  draw();
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (!edge) return;
  c.strokeStyle = edge;
  c.lineWidth = w;
  c.lineJoin = "round";
  c.stroke();
}
const ellipse = (c: C, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, edge: string | null = null, rot = 0) =>
  shape(c, fill, edge, () => c.ellipse(x, y, rx, ry, rot, 0, TAU));
function stroke(c: C, color: string, width: number, draw: () => void) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  draw();
  c.stroke();
}
/** Пушистый комок: помпон, мех, клок бороды. */
function puff(c: C, x: number, y: number, r: number, fill = "#ffffff", shade = "#cddbea") {
  for (const [color, k, dy] of [[shade, 1, 0.14], [fill, 0.92, -0.04]] as const) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      disc(c, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 + r * dy, r * 0.55 * k, color);
    }
    disc(c, x, y + r * dy, r * 0.66 * k, color);
  }
}
/** Цепочка комков по дуге: меховая оторочка. */
function furTrim(c: C, pts: readonly (readonly [number, number])[], r: number, fill?: string, shade?: string) {
  for (const [x, y] of pts) puff(c, x, y, r, fill, shade);
}
function flake(c: C, x: number, y: number, s: number, color: string) {
  stroke(c, color, s * 0.2, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
      c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    }
  });
}
/** Объёмная шерсть: контур, градиент сверху вниз, блик и мягкая тень внизу. */
function wool(c: C, light: string, mid: string, dark: string, rim: string) {
  fluff(c, lin(c, -0.5, -1, 0.4, 1, [[0, light], [0.55, mid], [1, dark]]), rim, 0.05);
  c.globalAlpha = 0.55;
  ellipse(c, -0.34, -0.42, 0.42, 0.3, light, null, -0.6);
  c.globalAlpha = 1;
  stroke(c, "rgba(40,55,90,0.18)", 0.05, () => {
    for (const [x, y, a] of [[-0.62, 0.28, 2.2], [-0.24, 0.66, 1.4], [0.56, -0.44, -0.6], [-0.7, -0.2, 3]] as const) {
      c.moveTo(x + Math.cos(a - 0.8) * 0.17, y + Math.sin(a - 0.8) * 0.17);
      c.arc(x, y, 0.17, a - 0.8, a + 0.8);
    }
  });
}
/** Шарф по нижнему краю. */
function scarf(c: C, color: string, dark: string) {
  shape(c, lin(c, 0, 0.45, 0, 1, [[0, color], [1, dark]]), dark, () => {
    c.moveTo(-0.95, 0.3);
    c.quadraticCurveTo(0, 0.96, 0.95, 0.42);
    c.lineTo(0.84, 0.76);
    c.quadraticCurveTo(0, 1.26, -0.86, 0.64);
  });
}
/** Звериное ухо на капюшоне. */
function pointedEar(c: C, x: number, y: number, rot: number, fill: string, inner: string, edge: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  shape(c, fill, edge, () => {
    c.moveTo(-0.24, 0.16);
    c.quadraticCurveTo(-0.16, -0.3, 0, -0.5);
    c.quadraticCurveTo(0.18, -0.26, 0.24, 0.16);
  });
  shape(c, inner, null, () => {
    c.moveTo(-0.11, 0.06);
    c.quadraticCurveTo(-0.07, -0.18, 0, -0.3);
    c.quadraticCurveTo(0.09, -0.14, 0.11, 0.06);
  });
  c.restore();
}

// ---------- описание скина ----------
/** [поворот, сдвиг x, сдвиг y, масштаб по x]. */
type Motion = [number, number, number, number];
interface Part {
  /** Точка крепления. */
  at: [number, number];
  /** Границы рисунка относительно точки крепления. */
  box: [number, number, number, number];
  front: boolean;
  draw: (c: C) => void;
  move: (t: number, phase: number, walk: number) => Motion;
}
interface Def {
  ear: string;
  extent: number;
  body: (c: C) => void;
  face?: (c: C) => void;
  parts: Part[];
  /** Движение всего тела (маршировка): [поворот, подъём]. */
  march?: (phase: number, walk: number) => [number, number];
}

const sway = (amp: number, speed: number, shift = 0) => (t: number, phase: number, walk: number): Motion =>
  [Math.sin(t * speed + shift) * amp * 0.45 + Math.sin(phase + shift) * amp * walk, 0, 0, 1];

// ----- Санта -----
const santa: Def = {
  ear: "#c8292f",
  extent: 1.55,
  body(c) {
    wool(c, "#ff6a5c", "#d92b30", "#98161f", "#7d1018");
    shape(c, "#2b2326", "#140f11", () => {
      c.moveTo(-0.97, 0.16);
      c.quadraticCurveTo(-0.1, 0.8, 0.96, 0.34);
      c.lineTo(0.9, 0.62);
      c.quadraticCurveTo(-0.1, 1.08, -0.9, 0.46);
    });
    shape(c, "#f2b93b", "#9b6c11", () => c.roundRect(-0.56, 0.44, 0.34, 0.34, 0.06));
    shape(c, "#2b2326", null, () => c.roundRect(-0.48, 0.52, 0.18, 0.18, 0.03));
    // колпак
    shape(c, lin(c, -0.8, -1.3, 0.2, -0.5, [[0, "#ff6a5c"], [1, "#b81d26"]]), "#7d1018", () => {
      c.moveTo(-0.78, -0.56);
      c.quadraticCurveTo(-0.34, -1.42, 0.5, -0.82);
    });
    furTrim(c, [[-0.78, -0.5], [-0.54, -0.64], [-0.28, -0.73], [0, -0.77], [0.26, -0.74], [0.5, -0.66]], 0.16);
  },
  face(c) {
    furTrim(c, [[-0.2, 0.42], [-0.04, 0.68], [0.22, 0.82], [0.5, 0.78], [0.72, 0.56], [0.8, 0.28]], 0.17);
    furTrim(c, [[0.06, 0.88], [0.38, 0.96], [0.62, 0.84]], 0.14);
  },
  parts: [
    { at: [-0.5, -1.0], box: [-0.75, -0.3, 0.15, 0.75], front: true, move: sway(0.3, 2.6), draw(c) {
      shape(c, "#c8252c", "#7d1018", () => {
        c.moveTo(0.1, -0.1);
        c.quadraticCurveTo(-0.5, -0.12, -0.5, 0.4);
        c.lineTo(-0.3, 0.38);
        c.quadraticCurveTo(-0.26, 0.14, 0.04, 0.16);
      });
      puff(c, -0.42, 0.48, 0.2);
    } },
  ],
};

// ----- Пингвин -----
const flipper = (side: number): Part => ({
  at: [side < 0 ? -0.84 : 0.8, 0.02], box: [-0.45, -0.2, 0.45, 0.85], front: false,
  move: (t, phase, walk) => [side * -(0.25 + Math.sin(t * 2.2) * 0.07 + Math.abs(Math.sin(phase)) * 0.75 * walk), 0, 0, 1],
  draw(c) {
    shape(c, lin(c, 0, 0, 0, 0.8, [[0, "#34406a"], [1, "#141a33"]]), "#0c1022", () => {
      c.moveTo(-0.16, -0.08);
      c.quadraticCurveTo(side * 0.44, 0.3, side * 0.2, 0.76);
      c.quadraticCurveTo(-side * 0.14, 0.52, -0.18, 0.1);
    });
  },
});
const penguin: Def = {
  ear: "#26305a",
  extent: 1.55,
  body(c) {
    wool(c, "#4a5686", "#232c52", "#121833", "#0c1022");
    ellipse(c, 0.08, 0.14, 0.74, 0.72, lin(c, 0, -0.5, 0, 0.9, [[0, "#ffffff"], [1, "#d5e2f2"]]));
    // капюшон-голова пингвина
    ellipse(c, -0.24, -0.72, 0.56, 0.46, lin(c, -0.5, -1.2, 0, -0.3, [[0, "#3a4672"], [1, "#161d3b"]]), "#0c1022");
    for (const [x, y, rx] of [[-0.44, -0.66, 0.2], [0.04, -0.7, 0.19]] as const) ellipse(c, x, y, rx, 0.22, "#ffffff");
    for (const x of [-0.4, 0]) {
      disc(c, x, -0.74, 0.08, "#10131f");
      disc(c, x - 0.025, -0.77, 0.028, "#ffffff");
    }
    shape(c, lin(c, 0, -0.66, 0, -0.38, [[0, "#ffc23a"], [1, "#ee7f16"]]), "#a4520a", () => {
      c.moveTo(-0.38, -0.6);
      c.quadraticCurveTo(-0.18, -0.72, 0.02, -0.6);
      c.quadraticCurveTo(-0.12, -0.34, -0.2, -0.36);
      c.quadraticCurveTo(-0.28, -0.42, -0.38, -0.6);
    });
    for (const x of [-0.42, 0.38]) ellipse(c, x, 0.97, 0.24, 0.12, "#f39a1f", "#a4520a");
  },
  face(c) {
    scarf(c, "#ee3f3c", "#9c1a22");
  },
  parts: [
    flipper(-1),
    flipper(1),
    { at: [-0.5, 0.7], box: [-0.35, -0.1, 0.25, 0.75], front: true, move: sway(0.22, 2.1), draw(c) {
      shape(c, "#d9302f", "#8c141c", () => c.roundRect(-0.17, 0, 0.32, 0.56, 0.08));
      stroke(c, "#8c141c", 0.05, () => {
        for (const x of [-0.11, -0.01, 0.09]) { c.moveTo(x, 0.56); c.lineTo(x, 0.68); }
      });
    } },
  ],
};

// ----- Белый медведь -----
const bear: Def = {
  ear: "#e8eef7",
  extent: 1.55,
  body(c) {
    wool(c, "#ffffff", "#f1f5fb", "#c9d7ea", "#9fb1cc");
    for (const x of [-0.72, 0.28]) {
      disc(c, x, -1.04, 0.25, "#f4f7fc");
      stroke(c, "#9fb1cc", 0.04, () => c.arc(x, -1.04, 0.25, Math.PI * 0.8, Math.PI * 2.2));
      disc(c, x, -1.04, 0.12, "#f4b8c4");
    }
    ellipse(c, -0.22, -0.76, 0.6, 0.46, lin(c, -0.4, -1.2, 0, -0.3, [[0, "#ffffff"], [1, "#dce6f4"]]), "#9fb1cc");
    for (const x of [-0.46, 0]) disc(c, x, -0.82, 0.06, "#27252b");
    ellipse(c, -0.22, -0.56, 0.24, 0.17, "#ffffff", "#b9c8de");
    ellipse(c, -0.22, -0.63, 0.09, 0.065, "#27252b");
    stroke(c, "#27252b", 0.03, () => { c.moveTo(-0.22, -0.58); c.lineTo(-0.22, -0.5); c.quadraticCurveTo(-0.15, -0.45, -0.09, -0.5); });
  },
  face(c) {
    scarf(c, "#58b4f2", "#1d6dc0");
    flake(c, -0.46, 0.68, 0.11, "#ffffff");
    flake(c, 0.3, 0.91, 0.09, "#ffffff");
  },
  parts: [
    { at: [0.72, 0.66], box: [-0.3, -0.1, 0.4, 0.75], front: true, move: sway(0.28, 2), draw(c) {
      shape(c, lin(c, 0, 0, 0, 0.6, [[0, "#58b4f2"], [1, "#1d6dc0"]]), "#14528f", () => c.roundRect(-0.16, 0, 0.36, 0.6, 0.1));
      flake(c, 0.02, 0.3, 0.12, "#ffffff");
    } },
  ],
};

// ----- Полярный лис -----
const fox: Def = {
  ear: "#a9cdf2",
  extent: 1.75,
  body(c) {
    wool(c, "#ffffff", "#e8f2ff", "#adcbee", "#7fa6d6");
    pointedEar(c, -0.66, -0.88, -0.42, "#d5e8ff", "#6f9fe0", "#7fa6d6");
    pointedEar(c, 0.22, -0.98, 0.22, "#d5e8ff", "#6f9fe0", "#7fa6d6");
    ellipse(c, -0.22, -0.7, 0.55, 0.42, lin(c, -0.4, -1.1, 0, -0.3, [[0, "#f4f9ff"], [1, "#c4dbf6"]]), "#7fa6d6");
    shape(c, "#8fbcee", null, () => { c.moveTo(-0.22, -1.1); c.lineTo(-0.12, -0.88); c.lineTo(-0.22, -0.66); c.lineTo(-0.32, -0.88); });
    stroke(c, "#2c4a78", 0.05, () => {
      for (const x of [-0.45, 0.02]) { c.moveTo(x - 0.1, -0.74); c.quadraticCurveTo(x, -0.66, x + 0.1, -0.76); }
    });
    ellipse(c, -0.22, -0.5, 0.08, 0.06, "#2c4a78");
    furTrim(c, [[-0.72, 0.5], [-0.4, 0.72], [-0.02, 0.86], [0.38, 0.86]], 0.19, "#ffffff", "#c4dbf6");
  },
  parts: [
    { at: [-0.66, 0.42], box: [-1.15, -0.85, 0.25, 0.45], front: false, move: sway(0.3, 2.4), draw(c) {
      shape(c, lin(c, 0, 0, -1, -0.6, [[0, "#ffffff"], [0.6, "#cfe3fb"], [1, "#8fbcee"]]), "#7fa6d6", () => {
        c.moveTo(0.1, -0.1);
        c.bezierCurveTo(-0.3, -0.8, -0.95, -0.82, -1.02, -0.6);
        c.bezierCurveTo(-0.86, -0.55, -1.12, -0.18, -0.82, 0.14);
        c.bezierCurveTo(-0.5, 0.42, -0.1, 0.36, 0.16, 0.18);
      });
      shape(c, "#ffffff", null, () => { c.moveTo(-1.0, -0.6); c.quadraticCurveTo(-0.66, -0.72, -0.56, -0.46); c.quadraticCurveTo(-0.76, -0.38, -1.02, -0.36); });
    } },
  ],
};

// ----- Снежная сова -----
const owlEyes: [number, number][] = [[-0.5, -0.74], [0.06, -0.76]];
const owlWing = (side: number): Part => ({
  at: [side < 0 ? -0.82 : 0.78, -0.02], box: [-0.75, -0.3, 0.75, 0.85], front: false,
  move: (t, phase, walk) => [side * -(Math.sin(t * 2) * 0.09 + (0.3 + Math.sin(phase * 1.5) * 0.4) * walk), 0, 0, 1],
  draw(c) {
    for (let i = 2; i >= 0; i--) {
      ellipse(c, side * (0.3 - i * 0.06), 0.1 + i * 0.2, 0.38 - i * 0.04, 0.14, i % 2 ? "#dce8f8" : "#ffffff", "#9fb4d6", side * (0.5 + i * 0.14));
    }
  },
});
const owl: Def = {
  ear: "#e6eefb",
  extent: 1.65,
  body(c) {
    wool(c, "#ffffff", "#eef4fd", "#bfd0ea", "#93a9cc");
    pointedEar(c, -0.72, -0.98, -0.6, "#ffffff", "#c8d8f0", "#93a9cc");
    pointedEar(c, 0.28, -1.0, 0.55, "#ffffff", "#c8d8f0", "#93a9cc");
    ellipse(c, -0.22, -0.72, 0.62, 0.44, "#f6faff", "#93a9cc");
    for (const [x, y] of owlEyes) {
      disc(c, x, y, 0.21, "#d3e1f5");
      disc(c, x, y, 0.16, rad(c, x, y, 0.02, 0.17, [[0, "#ffd14d"], [1, "#e08a14"]]));
      disc(c, x, y, 0.085, "#1b1720");
      disc(c, x - 0.04, y - 0.045, 0.03, "#ffffff");
    }
    shape(c, "#f2a11d", "#9a5a08", () => { c.moveTo(-0.32, -0.66); c.lineTo(-0.12, -0.67); c.lineTo(-0.22, -0.42); });
    // пестринки на перьях
    for (const [x, y] of [[-0.7, 0.2], [-0.52, 0.5], [-0.2, 0.76], [0.2, 0.86], [-0.78, -0.16], [0.72, -0.3]] as const) {
      stroke(c, "#9fb4d6", 0.05, () => { c.moveTo(x - 0.07, y); c.quadraticCurveTo(x, y + 0.1, x + 0.07, y); });
    }
  },
  parts: [
    owlWing(-1),
    owlWing(1),
    // веки: закрывают глаза на капюшоне на долю секунды
    { at: [-0.22, -0.75], box: [-0.5, -0.22, 0.5, 0.22], front: true, move: (t) => [0, 0, 0, t % 3.4 < 0.16 ? 1 : 0], draw(c) {
      for (const [x, y] of owlEyes) {
        const dx = x + 0.22, dy = y + 0.75;
        disc(c, dx, dy, 0.18, "#e4edfb");
        stroke(c, "#6d83a8", 0.045, () => c.arc(dx, dy - 0.06, 0.13, 0.35, Math.PI - 0.35));
      }
    } },
  ],
};

// ----- Рождественский эльф -----
const bellPart = (x: number, y: number, shift: number): Part => ({
  at: [x, y], box: [-0.22, -0.06, 0.22, 0.46], front: true, move: sway(0.42, 3.4, shift),
  draw(c) {
    stroke(c, "#b98a18", 0.04, () => { c.moveTo(0, 0); c.lineTo(0, 0.13); });
    disc(c, 0, 0.25, 0.15, rad(c, -0.05, 0.2, 0.01, 0.18, [[0, "#fff1a8"], [1, "#d99b14"]]));
    stroke(c, "#8a5d08", 0.035, () => { c.moveTo(-0.11, 0.28); c.quadraticCurveTo(0, 0.33, 0.11, 0.28); });
    disc(c, 0, 0.36, 0.035, "#6b4706");
  },
});
const elf: Def = {
  ear: "#2f8f43",
  extent: 1.6,
  body(c) {
    wool(c, "#ffffff", "#f4f1ea", "#cfc8b8", "#a39b88");
    // зубчатый воротник
    for (let i = 0; i < 7; i++) {
      const a = 0.35 + (i / 6) * 2.45;
      const x = Math.cos(a) * 0.86, y = Math.sin(a) * 0.86;
      shape(c, i % 2 ? "#d92f34" : "#2f8f43", "#f2c14a", () => {
        c.moveTo(x + Math.cos(a - 1.57) * 0.24, y + Math.sin(a - 1.57) * 0.24);
        c.lineTo(Math.cos(a) * 1.24, Math.sin(a) * 1.24);
        c.lineTo(x + Math.cos(a + 1.57) * 0.24, y + Math.sin(a + 1.57) * 0.24);
      });
    }
    shape(c, lin(c, -0.6, -1.3, 0.3, -0.5, [[0, "#57bd5c"], [1, "#1d6b32"]]), "#124a22", () => {
      c.moveTo(-0.8, -0.56);
      c.quadraticCurveTo(-0.5, -1.36, 0.2, -1.12);
      c.quadraticCurveTo(0.46, -1.0, 0.56, -0.66);
    });
    for (let i = 0; i < 5; i++) {
      const x = -0.72 + i * 0.31;
      const y = -0.62 - Math.sin((i / 4) * Math.PI) * 0.14;
      shape(c, i % 2 ? "#f2c14a" : "#d92f34", "#8c161c", () => { c.moveTo(x - 0.19, y); c.lineTo(x + 0.19, y); c.lineTo(x, y + 0.28); });
    }
  },
  parts: [
    bellPart(-0.8, -0.6, 0),
    bellPart(0.56, -0.68, 1.7),
    bellPart(0.16, -1.14, 3.1),
  ],
};

// ----- Снегурочка -----
const snegurochka: Def = {
  ear: "#8ec9f5",
  extent: 1.65,
  body(c) {
    wool(c, "#ffffff", "#eef7ff", "#c2dcf4", "#8fb4da");
    shape(c, lin(c, 0, 0.3, 0, 1.1, [[0, "#6fbcf5"], [1, "#2a74c9"]]), "#1c5596", () => {
      c.moveTo(-1.02, 0.14);
      c.quadraticCurveTo(0, 0.98, 1.0, 0.3);
      c.quadraticCurveTo(0.78, 1.22, -0.06, 1.18);
      c.quadraticCurveTo(-0.82, 1.06, -1.02, 0.14);
    });
    furTrim(c, [[-0.92, 0.34], [-0.64, 0.56], [-0.34, 0.7]], 0.13);
    flake(c, -0.6, 0.86, 0.1, "#eaf7ff");
    flake(c, 0.04, 1.02, 0.09, "#eaf7ff");
    // кокошник
    shape(c, lin(c, 0, -1.5, 0, -0.5, [[0, "#9ad8ff"], [1, "#2f7fd2"]]), "#ffffff", () => {
      c.moveTo(-1.0, -0.36);
      c.quadraticCurveTo(-1.1, -1.0, -0.62, -1.08);
      c.quadraticCurveTo(-0.52, -1.42, -0.18, -1.52);
      c.quadraticCurveTo(0.18, -1.42, 0.28, -1.08);
      c.quadraticCurveTo(0.72, -1.0, 0.68, -0.44);
      c.quadraticCurveTo(-0.16, -0.94, -1.0, -0.36);
    }, 0.09);
    flake(c, -0.18, -1.12, 0.2, "#ffffff");
    flake(c, -0.66, -0.78, 0.1, "#ffffff");
    flake(c, 0.34, -0.8, 0.1, "#ffffff");
    for (let i = 0; i < 7; i++) disc(c, -0.86 + i * 0.24, -0.56 - Math.sin((i / 6) * Math.PI) * 0.22, 0.055, "#fdfdff");
  },
  parts: [
    { at: [-0.74, -0.1], box: [-0.45, -0.1, 0.35, 1.45], front: true, move: sway(0.2, 2.2), draw(c) {
      for (let i = 0; i < 6; i++) {
        const x = -0.02 - i * 0.025 + (i % 2 ? 0.055 : -0.055);
        ellipse(c, x, 0.1 + i * 0.17, 0.15 - i * 0.008, 0.11, i % 2 ? "#f7dfa4" : "#efcd7f", "#b88a3a", i % 2 ? -0.5 : 0.5);
      }
      shape(c, "#4aa3ec", "#1c5596", () => { c.moveTo(-0.14, 1.1); c.lineTo(-0.34, 1.0); c.lineTo(-0.32, 1.24); c.lineTo(-0.14, 1.14); c.lineTo(0.06, 1.26); c.lineTo(0.06, 1.02); });
      shape(c, "#efcd7f", "#b88a3a", () => { c.moveTo(-0.22, 1.18); c.quadraticCurveTo(-0.26, 1.36, -0.2, 1.42); c.quadraticCurveTo(-0.04, 1.34, -0.04, 1.18); });
    } },
  ],
};

// ----- Щелкунчик -----
const boot = (side: number): Part => ({
  at: [side * 0.42, 0.86], box: [-0.3, -0.15, 0.35, 0.45], front: false,
  move: (_t, phase, walk) => [0, 0, -Math.max(0, Math.sin(phase + (side > 0 ? Math.PI : 0))) * 0.24 * walk, 1],
  draw(c) {
    shape(c, "#222026", "#0d0c10", () => c.roundRect(-0.18, 0, 0.36, 0.3, 0.09));
    ellipse(c, 0.06, 0.28, 0.23, 0.1, "#141318");
    stroke(c, "#f2c14a", 0.05, () => { c.moveTo(-0.16, 0.08); c.lineTo(0.16, 0.08); });
  },
});
const nutcracker: Def = {
  ear: "#c7272f",
  extent: 1.75,
  march: (phase, walk) => [Math.sin(phase) * 0.08 * walk, -Math.abs(Math.sin(phase)) * 0.12 * walk],
  body(c) {
    wool(c, "#ffffff", "#f6f3ee", "#d4cdc0", "#a8a090");
    shape(c, lin(c, 0, 0.2, 0, 1.1, [[0, "#ee4248"], [1, "#8f111c"]]), "#6b0c14", () => {
      c.moveTo(-1.0, 0.16);
      c.quadraticCurveTo(0, 0.82, 1.0, 0.3);
      c.quadraticCurveTo(0.74, 1.2, -0.04, 1.14);
      c.quadraticCurveTo(-0.8, 1.02, -1.0, 0.16);
    });
    stroke(c, "#f2c14a", 0.06, () => {
      for (const y of [0.7, 0.86, 1.02]) { c.moveTo(-0.4, y - 0.02); c.lineTo(0.02, y + 0.04); }
    });
    for (const y of [0.68, 0.84, 1.0]) for (const x of [-0.42, 0.06]) disc(c, x, y, 0.06, "#ffd66b");
    // эполеты
    for (const [x, y] of [[-0.93, 0.18], [0.94, 0.32]] as const) {
      stroke(c, "#d99b14", 0.055, () => { for (let i = -2; i <= 2; i++) { c.moveTo(x + i * 0.07, y); c.lineTo(x + i * 0.085, y + 0.28); } });
      ellipse(c, x, y, 0.24, 0.14, "#ffd66b", "#a8740a");
    }
    // высокая шапка
    shape(c, lin(c, -0.8, 0, 0.4, 0, [[0, "#3c3a46"], [0.5, "#201f28"], [1, "#121117"]]), "#0b0a0f", () => c.roundRect(-0.76, -1.56, 1.04, 0.86, 0.1));
    shape(c, "#2b2a35", "#f2c14a", () => c.ellipse(-0.24, -1.55, 0.52, 0.11, 0, 0, TAU));
    shape(c, "#ffd66b", "#a8740a", () => { c.moveTo(-0.24, -1.4); c.lineTo(-0.08, -1.14); c.lineTo(-0.24, -0.9); c.lineTo(-0.4, -1.14); });
    stroke(c, "#f2c14a", 0.08, () => { c.moveTo(-0.76, -0.82); c.quadraticCurveTo(-0.24, -0.66, 0.28, -0.82); });
    shape(c, "#141318", null, () => { c.moveTo(-0.82, -0.72); c.quadraticCurveTo(-0.2, -0.46, 0.4, -0.72); c.quadraticCurveTo(-0.2, -0.62, -0.82, -0.72); });
  },
  face(c) {
    // усы: под носиком, завитки в стороны
    for (const side of [-1, 1]) {
      c.save();
      c.translate(0.5, 0.52);
      c.rotate(-REF);
      c.scale(side, 1);
      shape(c, "#2a201c", "#100b09", () => { c.moveTo(0, -0.02); c.bezierCurveTo(0.18, -0.08, 0.3, 0.16, 0.5, -0.04); c.bezierCurveTo(0.44, 0.26, 0.14, 0.2, 0, 0.09); });
      c.restore();
    }
  },
  parts: [boot(-1), boot(1)],
};

// ----- Полярник -----
const explorer: Def = {
  ear: "#8a5c36",
  extent: 1.7,
  body(c) {
    wool(c, "#fff6e3", "#efdcb8", "#c4a67a", "#9a7c50");
    shape(c, lin(c, 0, 0.3, 0, 1.1, [[0, "#b07c48"], [1, "#6d4526"]]), "#4b2d16", () => {
      c.moveTo(-1.0, 0.18);
      c.quadraticCurveTo(0, 0.9, 1.0, 0.34);
      c.quadraticCurveTo(0.76, 1.18, -0.04, 1.12);
      c.quadraticCurveTo(-0.8, 1.02, -1.0, 0.18);
    });
    stroke(c, "#e8d2a4", 0.04, () => { c.moveTo(-0.14, 0.66); c.lineTo(-0.08, 1.1); });
    shape(c, "#3f78b5", "#234a75", () => c.roundRect(-0.6, 0.72, 0.36, 0.2, 0.05));
    shape(c, "#ffd66b", "#a8740a", () => c.roundRect(-0.48, 0.74, 0.12, 0.16, 0.03));
    // меховой капюшон
    const hood: [number, number][] = [];
    for (let i = 0; i <= 9; i++) {
      const a = Math.PI * 0.86 + (i / 9) * Math.PI * 1.16;
      hood.push([Math.cos(a) * 0.9, Math.sin(a) * 0.9]);
    }
    furTrim(c, hood, 0.2, "#fbeed0", "#c9aa78");
    // очки на лбу
    stroke(c, "#5b3a20", 0.12, () => { c.moveTo(-0.92, -0.5); c.quadraticCurveTo(-0.2, -0.92, 0.66, -0.66); });
    for (const x of [-0.44, 0.08]) {
      ellipse(c, x, -0.77, 0.24, 0.19, "#caa04a", "#7a5612");
      ellipse(c, x, -0.77, 0.16, 0.12, lin(c, x - 0.15, -0.9, x + 0.15, -0.66, [[0, "#bfeaff"], [0.5, "#3f8fd0"], [1, "#1f4d80"]]));
      disc(c, x - 0.06, -0.81, 0.035, "#ffffff");
    }
  },
  parts: [
    { at: [-0.82, 0.1], box: [-0.75, -0.55, 0.3, 0.8], front: false, move: (t, phase, walk) => [Math.sin(t * 1.6) * 0.03 + Math.sin(phase * 2) * 0.12 * walk, 0, Math.abs(Math.sin(phase)) * 0.07 * walk, 1], draw(c) {
      ellipse(c, -0.18, -0.26, 0.34, 0.18, "#8d7a4a", "#55461f", -0.3);
      disc(c, -0.47, -0.17, 0.13, "#b6a06a");
      stroke(c, "#55461f", 0.035, () => c.arc(-0.47, -0.17, 0.07, 0, 5));
      shape(c, lin(c, -0.6, 0, 0, 0.6, [[0, "#c58d4e"], [1, "#7a4c24"]]), "#4b2d16", () => c.roundRect(-0.62, -0.06, 0.62, 0.66, 0.16));
      shape(c, "#a56f38", "#4b2d16", () => c.roundRect(-0.6, -0.06, 0.58, 0.24, 0.1));
      shape(c, "#ffd66b", "#a8740a", () => c.roundRect(-0.37, 0.12, 0.12, 0.14, 0.03));
    } },
  ],
};

// ----- Фейерверк -----
const firework: Def = {
  ear: "#a45be8",
  extent: 1.75,
  body(c) {
    c.globalAlpha = 0.28;
    disc(c, 0, 0, 1.3, rad(c, 0, 0, 0.6, 1.3, [[0, "#d77bff"], [1, "rgba(215,123,255,0)"]]));
    c.globalAlpha = 1;
    wool(c, "#f3c4ff", "#b46af0", "#6c34c4", "#56239e");
    for (const [x, y, r, color] of [[-0.55, -0.45, 0.26, "#ff86d6"], [0.45, -0.66, 0.22, "#8fb4ff"], [-0.6, 0.45, 0.24, "#7f8cff"], [0.18, 0.82, 0.2, "#ff9ae0"]] as const) {
      c.globalAlpha = 0.75;
      disc(c, x, y, r, rad(c, x, y, 0.02, r, [[0, color], [1, "rgba(255,255,255,0)"]]));
      c.globalAlpha = 1;
    }
    for (const [x, y, s] of [[-0.38, -0.3, 0.3], [-0.5, 0.36, 0.22], [0.14, -0.72, 0.17]] as const) {
      stroke(c, "#ffe27a", 0.035, () => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          c.moveTo(x + Math.cos(a) * s * 0.35, y + Math.sin(a) * s * 0.35);
          c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
        }
      });
      sparkle(c, x, y, s * 0.55, "#fff8d0");
    }
  },
  // пять искр по кругу, каждая вспыхивает в свою очередь
  parts: (["#ffe066", "#ff7ac8", "#6fd8ff", "#b9ff7a", "#ffb14d"] as const).map((color, i): Part => {
    const a = i * 1.31 + 3.4;
    return {
      at: [Math.cos(a) * 1.3, Math.sin(a) * 1.3], box: [-0.32, -0.32, 0.32, 0.32], front: true,
      move: (t) => {
        const k = (t * 0.8 + i * 0.37) % 1;
        const size = k < 0.55 ? Math.sin((k / 0.55) * Math.PI) : 0;
        return [k * 1.4, 0, 0, size];
      },
      draw(c) {
        sparkle(c, 0, 0, 0.28, color);
        disc(c, 0, 0, 0.06, "#ffffff");
        for (let j = 0; j < 4; j++) disc(c, Math.cos(j * 1.57 + 0.78) * 0.22, Math.sin(j * 1.57 + 0.78) * 0.22, 0.035, color);
      },
    };
  }),
};

const DEFS: Partial<Record<SkinDeco, Def>> = {
  wtSanta: santa,
  wtPenguin: penguin,
  wtBear: bear,
  wtFox: fox,
  wtOwl: owl,
  wtElf: elf,
  wtSnegurochka: snegurochka,
  wtNutcracker: nutcracker,
  wtExplorer: explorer,
  wtFirework: firework,
};

export const isWinterDeco = (d: SkinDeco | undefined): boolean => !!d && d in DEFS;
export const winterExtent = (skin: Skin): number => (skin.deco && DEFS[skin.deco]?.extent) || 1.5;

/** Неподвижное тело с костюмом (мордочку и глаза рисует `drawCreature` поверх). */
export function drawWinterBody(c: C, skin: Skin, r: number, ang: number) {
  const def = skin.deco ? DEFS[skin.deco] : undefined;
  if (!def) return;
  c.save();
  c.rotate(ang - REF);
  c.scale(r, r);
  disc(c, 0.05, 0.07, 0.98, "rgba(0,0,0,0.16)");
  def.body(c);
  c.restore();
}

export function drawWinterEars(c: C, skin: Skin, r: number, ang: number) {
  const def = skin.deco ? DEFS[skin.deco] : undefined;
  if (!def) return;
  for (const side of [-1, 1]) {
    const a = ang + side * 1.75;
    ellipse(c, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.23, r * 0.13, def.ear, null, a);
  }
}

/** Детали поверх мордочки: борода, шарф, усы. */
export function drawWinterFace(c: C, skin: Skin, r: number, ang: number) {
  const def = skin.deco ? DEFS[skin.deco] : undefined;
  if (!def?.face) return;
  c.save();
  c.rotate(ang - REF);
  c.scale(r, r);
  def.face(c);
  c.restore();
}

/** Спрайты подвижных частей: (скин, часть, радиус в пикселях). */
const sprites = new Map<string, HTMLCanvasElement>();
function partSprite(deco: SkinDeco, i: number, part: Part, px: number) {
  const key = `${deco}:${i}:${px}`;
  let cv = sprites.get(key);
  if (!cv) {
    const [x0, y0, x1, y1] = part.box;
    cv = document.createElement("canvas");
    cv.width = Math.ceil((x1 - x0) * px) + 2;
    cv.height = Math.ceil((y1 - y0) * px) + 2;
    const g = cv.getContext("2d");
    if (g) {
      g.scale(px, px);
      g.translate(-x0 + 1 / px, -y0 + 1 / px);
      part.draw(g);
    }
    sprites.set(key, cv);
    if (sprites.size > 400) sprites.delete(sprites.keys().next().value as string);
  }
  return cv;
}

/** Маршировка: вызывается до тела, смещает всё изображение овечки. */
export function applyWinterMarch(c: C, skin: Skin, r: number, phase: number, wobble: number) {
  const march = skin.deco ? DEFS[skin.deco]?.march : undefined;
  if (!march || !wobble) return;
  const [rot, lift] = march(phase, Math.min(1, wobble));
  c.translate(0, lift * r);
  c.rotate(rot);
}

/**
 * Подвижные части одного слоя (сзади тела или спереди) в текущей системе координат овечки.
 * `px` - радиус тела в пикселях, под который нарисованы спрайты частей.
 */
export function drawWinterParts(c: C, skin: Skin, r: number, ang: number, front: boolean, time: number, phase: number, wobble: number, px: number) {
  const def = skin.deco ? DEFS[skin.deco] : undefined;
  if (!def) return;
  const walk = Math.min(1, Math.max(0, wobble));
  const size = Math.max(6, Math.min(160, Math.ceil(px / 4) * 4));
  for (let i = 0; i < def.parts.length; i++) {
    const part = def.parts[i];
    if (part.front !== front) continue;
    const [rot, dx, dy, k] = part.move(time, phase, walk);
    if (k <= 0.02) continue;
    const cv = partSprite(skin.deco!, i, part, size);
    const [x0, y0] = part.box;
    c.save();
    c.rotate(ang - REF);
    c.translate((part.at[0] + dx) * r, (part.at[1] + dy) * r);
    c.rotate(rot);
    if (k !== 1) c.scale(k, k);
    const f = r / size;
    c.drawImage(cv, x0 * r - f, y0 * r - f, cv.width * f, cv.height * f);
    c.restore();
  }
}
