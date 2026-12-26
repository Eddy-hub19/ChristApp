import { drawCreatureCached } from "/Users/eduardsekan/ChristApp/apps/web/src/components/FlockMiniGame/flockSprites";
import { drawBoatBack, drawBoatFront } from "/Users/eduardsekan/ChristApp/apps/web/src/components/KingdomGame/kingdomBoat";
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = "#2a1a1c";
const RED = "#e03a2f", RED_D = "#a8231f", RED_L = "#ff6a48";
const BLUE = "#2467d6", BLUE_D = "#173f93", BLUE_L = "#54a4ff";
const YEL = "#ffc62e", YEL_D = "#d9901a";

type Look = "A" | "B" | "C";

function oval(c: C, fill: string, x: number, y: number, rx: number, ry: number, a = 0, line = true) {
  c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU);
  c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); }
}
function shape(c: C, fill: string, d: string, line = true) {
  const p = new Path2D(d); c.fillStyle = fill; c.fill(p);
  if (line) { c.strokeStyle = INK; c.lineWidth = 1.3; c.lineJoin = "round"; c.stroke(p); }
}
function grad(c: C, a: string, b: string, y0: number, y1: number) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g as unknown as string;
}

/** Хвост: длинные перья (ара) или короткий веер. */
function tail(c: C, look: Look) {
  if (look === "B") {
    shape(c, BLUE_D, "M -8 6 Q -26 14 -28 28 Q -18 26 -4 14 Z");
    shape(c, RED, "M -8 4 Q -22 8 -28 18 Q -16 20 -3 12 Z");
    return;
  }
  shape(c, BLUE_D, "M -8 8 Q -22 30 -30 58 Q -17 40 0 16 Z");
  shape(c, BLUE, "M -10 6 Q -28 26 -41 48 Q -22 36 -2 14 Z");
  shape(c, grad(c, RED, RED_D, 8, 50), "M -8 6 Q -20 30 -22 50 Q -9 34 1 14 Z");
}

/** Сложенное крыло: красное плечо, жёлтая полоса, синие маховые. */
function foldedWing(c: C) {
  shape(c, grad(c, BLUE_L, BLUE_D, 0, 30), "M -9 -2 Q -24 14 -26 34 Q -16 30 -12 24 Q -11 30 -7 31 Q -4 22 2 17 Q 10 4 4 -4 Z");
  shape(c, grad(c, YEL, YEL_D, -2, 18), "M -10 -4 Q -18 6 -18 17 Q -12 12 -9 16 Q -6 11 -2 14 Q 8 6 5 -5 Z");
  shape(c, RED, "M -9 -6 Q -13 0 -13 6 Q -8 3 -5 7 Q -2 2 1 5 Q 9 -1 6 -8 Q -2 -12 -9 -6 Z");
}

/** Раскрытое крыло; up: -1 (вниз) .. 1 (вверх). far - дальнее, темнее. */
function openWing(c: C, up: number, far: boolean) {
  c.save();
  c.translate(far ? 4 : -3, -4);
  c.rotate(far ? 0.25 : 0);
  c.scale(far ? 0.86 : 1, up * (far ? 0.9 : 1) || 0.08);
  shape(c, far ? BLUE_D : BLUE, "M 6 0 Q 2 -26 -18 -46 Q -20 -37 -26 -38 Q -23 -29 -30 -27 Q -24 -21 -29 -15 Q -20 -13 -21 -6 Q -12 2 -4 4 Z");
  shape(c, far ? YEL_D : YEL, "M 6 0 Q 3 -18 -9 -29 Q -11 -22 -17 -22 Q -14 -15 -19 -12 Q -11 -8 -12 -3 Q -6 3 -1 3 Z");
  shape(c, far ? RED_D : RED, "M 7 0 Q 6 -10 -1 -16 Q -3 -10 -8 -10 Q -6 -5 -9 -2 Q -3 3 2 3 Z");
  c.restore();
}

/** Голова с белой щекой, клювом и глазом. tilt - наклон. */
function head(c: C, look: Look, tilt: number, talk: number) {
  c.save();
  const big = look === "B" ? 1.24 : 1;
  c.translate(8, -17); c.rotate(tilt); c.scale(big, big);
  // хохолок
  shape(c, YEL, "M -4 -12 Q -12 -24 -22 -22 Q -14 -18 -13 -12 Q -20 -13 -24 -8 Q -14 -8 -8 -5 Z", look !== "A");
  oval(c, grad(c, RED_L, RED, -14, 14), 0, 0, 14.5, 13.5);
  oval(c, "#fff6e6", 6, 0, 8.2, 7.6, -0.2, false);
  c.strokeStyle = "rgba(160,60,50,0.45)"; c.lineWidth = 0.8;
  for (const y of [1.5, 4]) { c.beginPath(); c.moveTo(1, y); c.quadraticCurveTo(5, y + 1.6, 10, y); c.stroke(); }
  // подклювье
  c.save(); c.translate(11, 4); c.rotate(talk * 0.42);
  shape(c, "#3a3038", "M -1 -1 Q 4 8 10 4 Q 9 0 6 -1 Z");
  c.restore();
  // верхний крючок
  shape(c, grad(c, "#fff0cf", "#e0b36a", -8, 9), "M 9 -7 Q 22 -9 22 4 Q 22 10 18 11 Q 19 4 13 3 Q 9 1 9 -7 Z");
  shape(c, "#3a3038", "M 20 6 Q 22 8 18 11 Q 18 8 17 5 Z", false);
  oval(c, "#ffffff", 4.5, -3.5, 4.3, 4.3, 0, false);
  oval(c, INK, 5.3, -3.3, 2.9, 2.9, 0, false);
  oval(c, "#fff", 6.3, -4.4, 1, 1, 0, false);
  if (look === "C") {
    // маленькая капитанская треуголка на затылке и золотая серьга
    shape(c, "#232c52", "M -16 -9 Q -6 -26 4 -19 Q 14 -18 13 -10 Q 0 -15 -16 -9 Z");
    c.strokeStyle = YEL; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, -10); c.quadraticCurveTo(0, -15.5, 12, -11); c.stroke();
    oval(c, YEL, -1, -18, 2.2, 2.2);
    c.strokeStyle = YEL; c.lineWidth = 1.6; c.beginPath(); c.arc(-4, 9, 3.2, 0, TAU); c.stroke();
  }
  c.restore();
}

/** Попугай лицом вправо; (x,y) - точка опоры лап. */
function parrot(c: C, x: number, y: number, s: number, look: Look, o: { fly?: boolean; up?: number; tilt?: number; talk?: number; left?: boolean } = {}) {
  c.save(); c.translate(x, y); c.scale(o.left ? -s : s, s);
  c.translate(0, -24);
  if (o.fly) c.rotate(0.35);
  if (o.fly) openWing(c, o.up ?? 1, true);
  tail(c, look);
  if (!o.fly) for (const dx of [-3, 7]) {
    c.strokeStyle = "#5d5560"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(dx, 16); c.lineTo(dx, 23); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(dx - 4, 24.5); c.lineTo(dx, 22); c.lineTo(dx + 5, 24.5); c.stroke();
  }
  const fat = look === "B" ? 1.14 : 1;
  oval(c, grad(c, RED_L, RED_D, -14, 22), 0, 3, 13 * fat, 18 * fat, 0.45);
  oval(c, "rgba(255,190,90,0.55)", 5, 8, 6 * fat, 10 * fat, 0.45, false);
  if (look === "C") shape(c, "#2f7d6d", "M -1 -7 Q 10 -2 19 -8 L 12 5 Z");
  if (o.fly) openWing(c, o.up ?? 1, false); else foldedWing(c);
  head(c, look, o.tilt ?? 0, o.talk ?? 0);
  c.restore();
}

const cv = document.querySelector("canvas")!;
const g = cv.getContext("2d")!;
const W = 1600;
function panel(x: number, y: number, w: number, h: number, fill: string, title: string) {
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill();
  g.fillStyle = "rgba(255,255,255,0.92)"; g.font = "600 20px system-ui"; g.textAlign = "left"; g.fillText(title, x + 18, y + 30);
}
function shadow(x: number, y: number, rx: number) { oval(g, "rgba(0,0,0,0.22)", x, y, rx, rx * 0.34, 0, false); }
function sheep(x: number, y: number, r: number, ang: number) {
  shadow(x, y + r * 0.45, r);
  g.save(); g.translate(x, y); g.scale(1, 0.86); drawCreatureCached(g, 1, 0, 0, r, ang, 0, 0, 1, 2, 0); g.restore();
}
function bubble(x: number, y: number, text: string) {
  g.font = "600 19px system-ui"; const w = g.measureText(text).width + 28;
  g.fillStyle = "#fffaf0"; g.strokeStyle = "#4a3320"; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x - w / 2, y - 42, w, 36, 12); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 8, y - 7); g.lineTo(x - 2, y + 8); g.lineTo(x + 9, y - 7); g.fill(); g.stroke();
  g.fillRect(x - 7, y - 10, 15, 4);
  g.fillStyle = "#33241a"; g.textAlign = "center"; g.fillText(text, x, y - 18);
}

g.fillStyle = "#1d2a33"; g.fillRect(0, 0, W, 1500);
const names: [Look, string][] = [["A", "A · Ара: длинный хвост"], ["B", "B · Пухляш: большая голова"], ["C", "C · Юнга: треуголка и платок"]];
names.forEach(([look, name], i) => {
  const x = 20 + i * 527;
  panel(x, 20, 506, 400, "#3d6b8a", name);
  shadow(x + 253, 384, 70);
  parrot(g, x + 270, 318, 3.6, look);
});
g.fillStyle = "#fff"; g.font = "600 24px system-ui"; g.textAlign = "left"; g.fillText("Анимация (вариант A): взмахи, наклон головы, речь", 24, 462);
panel(20, 478, 1560, 250, "#4d7c4a", "");
[1, 0.45, -0.25, -0.85].forEach((up, i) => { shadow(130 + i * 230, 705, 34); parrot(g, 130 + i * 230, 635 - up * 6, 2, "A", { fly: true, up }); });
[[-0.28, 0], [0.3, 0], [0, 1]].forEach(([tilt, talk], i) => { shadow(1110 + i * 180, 690, 34); parrot(g, 1110 + i * 180, 685, 2.1, "A", { tilt, talk }); });

names.forEach(([look], i) => {
  const y = 750 + i * 245;
  g.fillStyle = "#fff"; g.font = "600 22px system-ui"; g.textAlign = "left"; g.fillText(`Вариант ${look} в игре`, 24, y + 20);
  // на овечке
  panel(20, y + 32, 500, 200, "#4d7c4a", "");
  sheep(130, y + 165, 46, 0.5); parrot(g, 116, y + 143, 1.15, look);
  sheep(360, y + 170, 46, 0.5); shadow(455, y + 205, 16); parrot(g, 455, y + 178, 1.15, look, { fly: true, up: 0.8, left: true });
  bubble(370, y + 84, ["Капитан, якорь ещё опущен!", "Твой рюкзак уже полон!", "Расправь паруса!"][i]);
  // на лодке: перила
  panel(540, y + 32, 520, 200, "#2f7aa0", "");
  const P = (bx: number, by: number) => ({ X: 790 + (bx - by) * 0.7071 * 2.3, Y: y + 172 + (bx + by) * 0.3536 * 2.3 });
  const b = { id: 1, x: 0, y: 0, sang: -0.3, speed: 0, oar: 0 } as never;
  drawBoatBack(g, P, 2.3, b, 0, 12, 3); sheep(775, y + 148, 34, -0.2); drawBoatFront(g, P, 2.3, b, 0, 12, 3);
  parrot(g, 848, y + 160, 1.05, look, { left: true, tilt: 0.12 });
  // мачта большого корабля: сидит на рее
  g.strokeStyle = "#6a4426"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(985, y + 222); g.lineTo(985, y + 75); g.moveTo(940, y + 128); g.lineTo(1040, y + 128); g.stroke();
  g.fillStyle = "#efe6d2"; g.beginPath(); g.moveTo(945, y + 133); g.lineTo(1035, y + 133); g.quadraticCurveTo(1020, y + 185, 1028, y + 205); g.lineTo(952, y + 205); g.quadraticCurveTo(962, y + 180, 945, y + 133); g.fill();
  parrot(g, 1012, y + 125, 1.05, look);
  // настоящий размер
  panel(1080, y + 32, 500, 200, "#4d7c4a", "");
  g.font = "500 15px system-ui"; g.textAlign = "left"; g.fillStyle = "#eaf5e4"; g.fillText("размер на телефоне", 1096, y + 56);
  sheep(1160, y + 160, 19, 0.5); parrot(g, 1154, y + 151, 0.46, look);
  sheep(1280, y + 165, 19, 2.4); shadow(1315, y + 176, 7); parrot(g, 1315, y + 138, 0.46, look, { fly: true, up: 1, left: true });
  sheep(1430, y + 160, 19, -0.6); parrot(g, 1470, y + 175, 0.46, look);
});
