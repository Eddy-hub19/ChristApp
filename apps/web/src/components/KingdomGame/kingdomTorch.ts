export function drawTorch(c: CanvasRenderingContext2D, x: number, y: number, r: number, side: number, now: number, decorFps: number) {
  const t = Math.floor(now * decorFps / 1000) * 1000 / decorFps;
  const sway = Math.sin(t / 83) * 0.12;
  const flicker = 0.93 + 0.07 * Math.sin(t / 97);
  c.save();
  c.translate(x, y);
  c.scale(r * side, r);
  c.lineCap = "round";
  for (const [width, color] of [[0.22, "#523021"], [0.11, "#b37c4d"]] as const) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(-0.08, 0.34);
    c.lineTo(0.24, -1.09);
    c.stroke();
  }
  c.fillStyle = "#805443";
  c.beginPath();
  c.ellipse(0.24, -1.04, 0.19, 0.1, -0.15, 0, Math.PI * 2);
  c.fill();
  c.translate(0.24, -1.07);
  c.scale(flicker, flicker);
  c.fillStyle = "#f59136";
  c.beginPath();
  c.moveTo(-0.19, 0.03);
  c.bezierCurveTo(-0.41, -0.27, sway - 0.15, -0.44, sway + 0.06, -0.74);
  c.bezierCurveTo(sway + 0.09, -0.42, 0.43, -0.31, 0.18, 0.02);
  c.fill();
  c.fillStyle = "#ffe484";
  c.beginPath();
  c.moveTo(-0.1, 0.02);
  c.quadraticCurveTo(-0.23, -0.13, sway + 0.04, -0.46);
  c.quadraticCurveTo(0.26, -0.17, 0.1, 0.02);
  c.fill();
  const spark = (t % 2150) / 690;
  if (decorFps >= 30 && spark < 1) {
    c.globalAlpha *= 0.8 * (1 - spark);
    c.fillStyle = "#ffc56b";
    c.beginPath();
    c.arc(sway + 0.38 * spark, -0.55 - 0.9 * spark, 0.033, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  return flicker;
}
