/** Заранее нарисованные спрайты частиц: рисуются один раз, дальше только drawImage. */

const cache = new Map<string, HTMLCanvasElement>();

function make(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let el = cache.get(key);
  if (!el) {
    el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    const c = el.getContext("2d");
    if (c) draw(c);
    cache.set(key, el);
  }
  return el;
}

/** Мягкое свечение; `rgb` - "r, g, b". */
export const glow = (rgb: string, core = 0.35) =>
  make(`glow:${rgb}:${core}`, 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(core, `rgba(${rgb}, 0.55)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });

/** Четырёхлучевой блик. */
export const glint = (rgb: string) =>
  make(`glint:${rgb}`, 64, 64, (c) => {
    c.drawImage(glow(rgb, 0.2), 16, 16, 32, 32);
    c.fillStyle = `rgba(${rgb}, 0.9)`;
    c.beginPath();
    c.moveTo(32, 0);
    for (const [x, y] of [[34, 30], [64, 32], [34, 34], [32, 64], [30, 34], [0, 32], [30, 30]]) c.lineTo(x, y);
    c.fill();
  });

export const snowflake = (rgb: string) =>
  make(`flake:${rgb}`, 64, 64, (c) => {
    c.translate(32, 32);
    c.strokeStyle = `rgba(${rgb}, 0.95)`;
    c.lineCap = "round";
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -28);
      c.moveTo(0, -17);
      c.lineTo(-8, -24);
      c.moveTo(0, -17);
      c.lineTo(8, -24);
      c.stroke();
      c.rotate(Math.PI / 3);
    }
  });

/** Осенний лист трёх форм: 0 - клён, 1 - берёзовый, 2 - дубовый. */
export const leaf = (shape: number, from: string, to: string) =>
  make(`leaf:${shape}:${from}`, 64, 64, (c) => {
    const g = c.createLinearGradient(10, 6, 54, 58);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.translate(32, 32);
    c.beginPath();
    if (shape === 0) {
      const pts = [[0, -30], [6, -16], [17, -21], [14, -6], [29, -7], [19, 5], [24, 13], [7, 13], [2, 21], [-2, 21], [-7, 13], [-24, 13], [-19, 5], [-29, -7], [-14, -6], [-17, -21], [-6, -16]];
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    } else if (shape === 1) {
      c.moveTo(0, -28);
      c.bezierCurveTo(22, -16, 20, 14, 0, 24);
      c.bezierCurveTo(-20, 14, -22, -16, 0, -28);
    } else {
      c.moveTo(0, -29);
      for (const s of [1, -1]) {
        const k = s === 1 ? [-22, -8, 6] : [6, -8, -22];
        for (const y of k) c.quadraticCurveTo(s * 24, y - 2, s * 7, y + 9);
        if (s === 1) c.lineTo(0, 24);
      }
    }
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(70, 30, 10, 0.55)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(0, 30);
    for (const y of [-8, 4]) {
      c.moveTo(0, y + 6);
      c.lineTo(12, y - 4);
      c.moveTo(0, y + 6);
      c.lineTo(-12, y - 4);
    }
    c.stroke();
  });

/** Цветочный лепесток с выемкой на конце. */
export const petal = (from: string, to: string) =>
  make(`petal:${from}`, 64, 64, (c) => {
    const g = c.createLinearGradient(32, 60, 32, 6);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(32, 60);
    c.bezierCurveTo(4, 44, 6, 10, 24, 6);
    c.quadraticCurveTo(30, 8, 32, 14);
    c.quadraticCurveTo(34, 8, 40, 6);
    c.bezierCurveTo(58, 10, 60, 44, 32, 60);
    c.fill();
  });

/** Вертикальная «занавесь» сияния (1×64), растягивается по месту. */
export const curtain = (rgb: string) =>
  make(`curtain:${rgb}`, 1, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, `rgba(${rgb}, 0)`);
    g.addColorStop(0.7, `rgba(${rgb}, 0.75)`);
    g.addColorStop(0.82, `rgba(${rgb}, 0.45)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
  });
