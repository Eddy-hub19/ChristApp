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

export function drawPortrait(c: CanvasRenderingContext2D, s: number, speaker: string) {
  c.clearRect(0, 0, s, s);
  const bg = c.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, "#9ed3ee");
  bg.addColorStop(1, "#dcefc9");
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(0, 0, s, s, s * 0.18);
  c.fill();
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
