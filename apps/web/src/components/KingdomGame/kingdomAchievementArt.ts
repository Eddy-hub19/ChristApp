/** Значки достижений: у каждого свой рисунок на медали. Всё рисуется кодом; закрытое достижение - серое, с замком. */
import { drawPirateShip } from "./kingdomPirateArt";
import { drawRabbit } from "./kingdomRabbitArt";
import { glow, TAU } from "./tutorial/intro/cinematic/iso";

const RIBBON: Record<string, string> = { boardingFirst: "#b52f3c", fireSea: "#e0701f", newCaptain: "#6b3fa0", fleet: "#2f7fa3", outfoxed: "#3f8f4f", quietShadow: "#33406a", mazeMaster: "#6e8b3d", hareRacer: "#c2556f" };

function flame(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  for (const [k, color] of [[1, "#d8431f"], [0.68, "#ff9a2a"], [0.38, "#ffe27a"]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - s * k, y);
    c.bezierCurveTo(x - s * k * 1.1, y - s * k, x - s * k * 0.2, y - s * k * 1.2, x, y - s * k * 2.2);
    c.bezierCurveTo(x + s * k * 0.9, y - s * k * 1.3, x + s * k * 1.2, y - s * k * 0.8, x + s * k, y);
    c.quadraticCurveTo(x, y + s * k * 0.6, x - s * k, y);
    c.fill();
  }
}

function line(c: CanvasRenderingContext2D, pts: readonly number[], color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

function boat(c: CanvasRenderingContext2D, x: number, y: number, s: number, sail: string) {
  line(c, [x, y, x, y - s * 1.5], "#5a3b28", s * 0.14);
  c.fillStyle = sail;
  c.beginPath();
  c.moveTo(x + s * 0.1, y - s * 1.45);
  c.quadraticCurveTo(x + s, y - s * 1.1, x + s * 0.75, y - s * 0.35);
  c.lineTo(x + s * 0.1, y - s * 0.35);
  c.fill();
  c.fillStyle = "#7a5230";
  c.beginPath();
  c.moveTo(x - s, y - s * 0.15);
  c.lineTo(x + s, y - s * 0.15);
  c.lineTo(x + s * 0.6, y + s * 0.4);
  c.lineTo(x - s * 0.6, y + s * 0.4);
  c.fill();
}

const EMBLEMS: Record<string, (c: CanvasRenderingContext2D) => void> = {
  // скрещённые абордажный крюк и сабля
  boardingFirst: (c) => {
    line(c, [-18, 18, 14, -14], "#e4ecef", 5);
    line(c, [-19, 9, -9, 19], "#e6c24a", 5);
    line(c, [18, 18, -14, -14], "#cfa968", 4);
    c.strokeStyle = "#5d6a72";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(-12, -15, 8, Math.PI * 0.75, Math.PI * 2.1);
    c.stroke();
  },
  fireSea: (c) => {
    flame(c, 0, 8, 12);
    for (const y of [13, 20]) {
      c.strokeStyle = "#2f7fa3";
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-22, y);
      for (let x = -22; x < 22; x += 11) c.quadraticCurveTo(x + 5.5, y - 6, x + 11, y);
      c.stroke();
    }
  },
  newCaptain: (c) => {
    c.save();
    drawPirateShip(c, 3, 14, 0.085, 0);
    c.restore();
  },
  fleet: (c) => {
    boat(c, -9, 8, 12, "#f4ead2");
    boat(c, 11, 16, 10, "#3a3f48");
  },
  // ходы норы сверху, путь к выходу и гриб-ключ
  mazeMaster: (c) => {
    c.fillStyle = "#c9a06a";
    c.fillRect(-25, -25, 50, 50);
    for (const wall of [[-18, -18, 18, -18, 18, 18, -18, 18, -18, -8], [-18, 2, -6, 2, -6, -8, 8, -8], [18, 4, 6, 4, 6, 12, -8, 12]]) line(c, wall, "#5a3b28", 4);
    c.setLineDash([3, 4]);
    line(c, [-22, -3, -12, -3, -12, -13, 12, -13, 12, -1, 0, -1, 0, 5], "#fff6dd", 2.4);
    c.setLineDash([]);
    c.fillStyle = "#f4ead2";
    c.fillRect(-2, 3, 4, 6);
    c.fillStyle = "#d8433f";
    c.beginPath();
    c.arc(0, 4, 6, Math.PI, TAU);
    c.fill();
  },
  // заяц обгоняет всех у клетчатого флага
  hareRacer: (c) => {
    line(c, [13, 20, 13, -19], "#5a3b28", 3);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = (i + Math.floor(i / 4)) % 2 ? "#23262b" : "#ffffff";
      c.fillRect(-3 + (i % 4) * 4, -19 + Math.floor(i / 4) * 4, 4, 4);
    }
    for (const y of [3, 10, 17]) line(c, [-24, y, -16, y], "#5f8fa6", 2.6);
    drawRabbit(c, -3, 21, 11, { role: "folk", time: 0.4, joy: true, seed: 3 });
  },
  // овечка крадётся под луной: следы копыт и месяц
  quietShadow: (c) => {
    c.fillStyle = "#33406a";
    c.fillRect(-25, -25, 50, 50);
    c.fillStyle = "#ffe9a8";
    c.beginPath();
    c.arc(9, -10, 10, 0, TAU);
    c.fill();
    c.fillStyle = "#33406a";
    c.beginPath();
    c.arc(13, -13, 9, 0, TAU);
    c.fill();
    c.fillStyle = "#11162c";
    for (const [x, y, r] of [[-6, 8, 9], [-13, 5, 6], [1, 5, 6], [4, 10, 5]]) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    for (const [x, y] of [[-18, 18], [-9, 20], [0, 18]]) c.fillRect(x, y, 4, 3);
  },
  // хвост енота, мелькнувший позади уходящего кораблика
  outfoxed: (c) => {
    boat(c, 8, 10, 12, "#f4ead2");
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "#2b2e33" : "#8b929a";
      c.beginPath();
      c.ellipse(-9 - i * 3.2, 14 - i * i * 1.3, 6.4 - i * 0.5, 5.6 - i * 0.4, -0.6, 0, TAU);
      c.fill();
    }
  },
};

/** Медаль 64x64 с центром в (x, y); `size` - её диаметр на экране. */
export function drawAchievement(c: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, unlocked: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(size / 72, size / 72);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (!unlocked) c.filter = "grayscale(1) brightness(0.75)";
  for (const side of [-1, 1]) {
    c.fillStyle = RIBBON[id] ?? "#8a6a2a";
    c.beginPath();
    c.moveTo(side * 6, 14);
    c.lineTo(side * 24, 20);
    c.lineTo(side * 27, 38);
    c.lineTo(side * 19, 32);
    c.lineTo(side * 11, 36);
    c.fill();
  }
  if (unlocked) glow(c, 0, -2, 40, "255,215,94", 0.35);
  const rim = c.createLinearGradient(-30, -32, 30, 28);
  rim.addColorStop(0, "#fff1b8");
  rim.addColorStop(0.5, "#e6b53c");
  rim.addColorStop(1, "#9a6a18");
  c.fillStyle = rim;
  c.beginPath();
  c.arc(0, -2, 31, 0, TAU);
  c.fill();
  c.fillStyle = "#dff1f4";
  c.beginPath();
  c.arc(0, -2, 25, 0, TAU);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(0, -2, 25, 0, TAU);
  c.clip();
  c.translate(0, -2);
  EMBLEMS[id]?.(c);
  c.restore();
  if (!unlocked) {
    c.filter = "none";
    c.fillStyle = "#3a3f48";
    c.fillRect(11, 10, 18, 14);
    c.strokeStyle = "#3a3f48";
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(20, 10, 6, Math.PI, TAU);
    c.stroke();
  }
  c.restore();
}
