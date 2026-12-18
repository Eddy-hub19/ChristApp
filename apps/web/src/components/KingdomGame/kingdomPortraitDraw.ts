/**
 * Портреты говорящих в сюжетных диалогах (Canvas, без картинок). `speaker` берётся из DIALOGS (kingdomMap.ts).
 * Новый говорящий = новая ветка в `drawPortrait`; неизвестный рисуется обычной овечкой.
 */
export const PORTRAIT_SIZE = 96;

function wool(c: CanvasRenderingContext2D, s: number, color: string, shade: string) {
  const cx = s / 2;
  const cy = s * 0.56;
  const R = s * 0.34;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x = cx + Math.cos(a) * R;
    const y = cy + Math.sin(a) * R * 0.9;
    const g = c.createRadialGradient(x - s * 0.03, y - s * 0.03, 1, x, y, s * 0.15);
    g.addColorStop(0, color);
    g.addColorStop(1, shade);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, s * 0.15, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = color;
  c.beginPath();
  c.arc(cx, cy - s * 0.12, s * 0.2, 0, Math.PI * 2);
  c.fill();
}

function face(c: CanvasRenderingContext2D, s: number, fur: string) {
  const cx = s / 2;
  const cy = s * 0.6;
  // уши
  c.fillStyle = fur;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + side * s * 0.26, cy - s * 0.02, s * 0.1, s * 0.05, side * 0.35, 0, Math.PI * 2);
    c.fill();
  }
  // мордочка
  c.fillStyle = fur;
  c.beginPath();
  c.ellipse(cx, cy, s * 0.2, s * 0.24, 0, 0, Math.PI * 2);
  c.fill();
  // глаза
  for (const side of [-1, 1]) {
    c.fillStyle = "#fff";
    c.beginPath();
    c.ellipse(cx + side * s * 0.08, cy - s * 0.03, s * 0.045, s * 0.055, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#1c1612";
    c.beginPath();
    c.arc(cx + side * s * 0.075, cy - s * 0.025, s * 0.025, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(cx + side * s * 0.067, cy - s * 0.035, s * 0.008, 0, Math.PI * 2);
    c.fill();
  }
  // носик и улыбка
  c.fillStyle = "#c98a7c";
  c.beginPath();
  c.ellipse(cx, cy + s * 0.06, s * 0.03, s * 0.02, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#5a3a30";
  c.lineWidth = Math.max(1, s * 0.013);
  c.beginPath();
  c.arc(cx, cy + s * 0.07, s * 0.045, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
}

/** Широкополая шляпа путешественника с красной лентой. */
function travelerHat(c: CanvasRenderingContext2D, s: number) {
  const cx = s / 2;
  const y = s * 0.3;
  c.fillStyle = "#5a3d22";
  c.beginPath();
  c.ellipse(cx, y + s * 0.03, s * 0.34, s * 0.09, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#7a5430";
  c.beginPath();
  c.moveTo(cx - s * 0.18, y);
  c.quadraticCurveTo(cx - s * 0.16, y - s * 0.2, cx, y - s * 0.21);
  c.quadraticCurveTo(cx + s * 0.16, y - s * 0.2, cx + s * 0.18, y);
  c.closePath();
  c.fill();
  c.fillStyle = "#c8553d";
  c.fillRect(cx - s * 0.18, y - s * 0.07, s * 0.36, s * 0.05);
  c.fillStyle = "#e0b84a";
  c.fillRect(cx + s * 0.02, y - s * 0.075, s * 0.045, s * 0.06);
}

/** Король курочек: тёплый фон, красная мантия с горностаем, белая голова, большой гребешок, золотая корона. */
function henKingPortrait(c: CanvasRenderingContext2D, s: number) {
  const bg = c.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, "#f1c98a");
  bg.addColorStop(1, "#c9733a");
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(0, 0, s, s, s * 0.18);
  c.fill();
  const cx = s / 2;
  // мантия
  c.fillStyle = "#b8262c";
  c.beginPath();
  c.moveTo(cx - s * 0.42, s);
  c.quadraticCurveTo(cx - s * 0.36, s * 0.72, cx, s * 0.7);
  c.quadraticCurveTo(cx + s * 0.36, s * 0.72, cx + s * 0.42, s);
  c.closePath();
  c.fill();
  c.fillStyle = "#f7f1df";
  c.beginPath();
  c.ellipse(cx, s * 0.76, s * 0.3, s * 0.08, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#2b2420";
  for (const dx of [-0.2, -0.06, 0.1, 0.22]) c.fillRect(cx + s * dx, s * 0.76, s * 0.02, s * 0.035);
  // голова
  c.fillStyle = "#fbf6e8";
  c.beginPath();
  c.ellipse(cx, s * 0.5, s * 0.27, s * 0.26, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#e8dcc0";
  c.beginPath();
  c.ellipse(cx - s * 0.21, s * 0.56, s * 0.07, s * 0.1, 0.3, 0, Math.PI * 2);
  c.ellipse(cx + s * 0.21, s * 0.56, s * 0.07, s * 0.1, -0.3, 0, Math.PI * 2);
  c.fill();
  // большой гребешок под короной
  c.fillStyle = "#d9352b";
  for (const [dx, r] of [[-0.14, 0.07], [-0.05, 0.085], [0.05, 0.085], [0.14, 0.07]] as const) {
    c.beginPath();
    c.arc(cx + s * dx, s * 0.27, s * r, 0, Math.PI * 2);
    c.fill();
  }
  // корона
  c.fillStyle = "#e8c050";
  c.beginPath();
  c.moveTo(cx - s * 0.2, s * 0.3);
  c.lineTo(cx - s * 0.22, s * 0.14);
  c.lineTo(cx - s * 0.1, s * 0.22);
  c.lineTo(cx, s * 0.1);
  c.lineTo(cx + s * 0.1, s * 0.22);
  c.lineTo(cx + s * 0.22, s * 0.14);
  c.lineTo(cx + s * 0.2, s * 0.3);
  c.closePath();
  c.fill();
  c.fillStyle = "#c82828";
  c.beginPath();
  c.arc(cx, s * 0.25, s * 0.025, 0, Math.PI * 2);
  c.fill();
  // глаза, клюв, серёжка
  c.fillStyle = "#2b2420";
  c.beginPath();
  c.arc(cx - s * 0.1, s * 0.47, s * 0.027, 0, Math.PI * 2);
  c.arc(cx + s * 0.1, s * 0.47, s * 0.027, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#2b2420";
  c.lineWidth = s * 0.014;
  c.beginPath();
  c.moveTo(cx - s * 0.16, s * 0.42);
  c.lineTo(cx - s * 0.05, s * 0.44);
  c.moveTo(cx + s * 0.16, s * 0.42);
  c.lineTo(cx + s * 0.05, s * 0.44);
  c.stroke();
  c.fillStyle = "#e8962a";
  c.beginPath();
  c.moveTo(cx - s * 0.06, s * 0.53);
  c.lineTo(cx + s * 0.06, s * 0.53);
  c.lineTo(cx, s * 0.64);
  c.closePath();
  c.fill();
  c.fillStyle = "#d9352b";
  c.beginPath();
  c.ellipse(cx, s * 0.67, s * 0.035, s * 0.05, 0, 0, Math.PI * 2);
  c.fill();
}

/** Говорящая древняя табличка: каменная плита с мягко светящимися глифами (посланник исчезнувших). */
function ancientPortrait(c: CanvasRenderingContext2D, s: number) {
  const bg = c.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, "#3c5560");
  bg.addColorStop(1, "#7f9a8a");
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(0, 0, s, s, s * 0.18);
  c.fill();
  const g = c.createRadialGradient(s / 2, s * 0.5, s * 0.05, s / 2, s * 0.5, s * 0.6);
  g.addColorStop(0, "rgba(255,196,100,0.55)");
  g.addColorStop(1, "rgba(120,205,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  c.fillStyle = "#a9b5ae";
  c.beginPath();
  c.roundRect(s * 0.24, s * 0.12, s * 0.52, s * 0.76, s * 0.06);
  c.fill();
  c.fillStyle = "#8a9893";
  c.beginPath();
  c.roundRect(s * 0.54, s * 0.12, s * 0.22, s * 0.76, s * 0.06);
  c.fill();
  c.strokeStyle = "rgba(30,48,50,0.6)";
  c.lineWidth = s * 0.018;
  c.beginPath();
  c.roundRect(s * 0.24, s * 0.12, s * 0.52, s * 0.76, s * 0.06);
  c.stroke();
  c.strokeStyle = "rgba(255,190,90,0.95)";
  c.lineWidth = s * 0.025;
  c.lineCap = "round";
  c.beginPath();
  c.arc(s / 2, s * 0.3, s * 0.07, 0, Math.PI * 2);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.moveTo(s / 2 + Math.cos(a) * s * 0.095, s * 0.3 + Math.sin(a) * s * 0.095);
    c.lineTo(s / 2 + Math.cos(a) * s * 0.14, s * 0.3 + Math.sin(a) * s * 0.14);
  }
  c.stroke();
  c.strokeStyle = "rgba(120,205,255,0.95)";
  c.beginPath();
  c.moveTo(s * 0.36, s * 0.52);
  for (let i = 1; i <= 4; i++) c.quadraticCurveTo(s * 0.36 + (i - 0.5) * s * 0.07, s * 0.52 + (i % 2 ? -s * 0.03 : s * 0.03), s * 0.36 + i * s * 0.07, s * 0.52);
  c.moveTo(s * 0.5, s * 0.72);
  c.lineTo(s * 0.5, s * 0.62);
  c.moveTo(s * 0.45, s * 0.67);
  c.lineTo(s * 0.55, s * 0.67);
  c.stroke();
  c.fillStyle = "#5f8a62";
  c.beginPath();
  c.ellipse(s * 0.4, s * 0.88, s * 0.14, s * 0.035, 0, 0, Math.PI * 2);
  c.fill();
}

export function drawPortrait(c: CanvasRenderingContext2D, s: number, speaker: string) {
  c.clearRect(0, 0, s, s);
  const bg = c.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, "#9ed3ee");
  bg.addColorStop(1, "#dcefc9");
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(0, 0, s, s, s * 0.18);
  c.fill();
  if (speaker === "king-hen") {
    henKingPortrait(c, s);
    return;
  }
  if (speaker === "ancient") {
    ancientPortrait(c, s);
    return;
  }
  if (speaker === "traveler") {
    // посох за плечом
    c.strokeStyle = "#6b4526";
    c.lineWidth = s * 0.035;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(s * 0.86, s * 0.95);
    c.lineTo(s * 0.9, s * 0.2);
    c.stroke();
    c.fillStyle = "#c79a3a";
    c.beginPath();
    c.arc(s * 0.9, s * 0.18, s * 0.04, 0, Math.PI * 2);
    c.fill();
    // шарф и лямка сумки
    wool(c, s, "#efe6d2", "#cfc3a8");
    face(c, s, "#4a3b34");
    c.fillStyle = "#3f6fb5";
    c.beginPath();
    c.ellipse(s / 2, s * 0.9, s * 0.24, s * 0.06, 0, 0, Math.PI * 2);
    c.fill();
    travelerHat(c, s);
    return;
  }
  wool(c, s, "#f6f1e7", "#d8d0bf");
  face(c, s, "#4a3b34");
}
