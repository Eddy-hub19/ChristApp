/** Шейный колокольчик: золотой ремешок и колокол; качается только при ходьбе. */
export function drawNeckBell(c: CanvasRenderingContext2D, X: number, Y: number, r: number, ang: number, moving: boolean, now: number) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // шея: чуть впереди центра тела, ниже морды
  const nx = X + ca * r * 0.34;
  const ny = Y + sa * r * 0.24 + r * 0.46;
  const px = -sa * r * 0.34;
  const py = ca * r * 0.22;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "#7a3f2a";
  c.lineWidth = r * 0.1;
  c.beginPath();
  c.moveTo(nx - px, ny - py - r * 0.04);
  c.quadraticCurveTo(nx, ny + r * 0.2, nx + px, ny + py - r * 0.04);
  c.stroke();
  c.translate(nx, ny + r * 0.1);
  if (moving) c.rotate(Math.sin(now / 115) * 0.38);
  const s = r * 0.17;
  c.fillStyle = "#f2c14e";
  c.strokeStyle = "#6e4a10";
  c.lineWidth = Math.max(1, r * 0.04);
  c.beginPath();
  c.moveTo(-s, s * 1.5);
  c.quadraticCurveTo(-s * 0.85, 0, 0, 0);
  c.quadraticCurveTo(s * 0.85, 0, s, s * 1.5);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#6e4a10";
  c.beginPath();
  c.arc(0, s * 1.68, s * 0.24, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(255,248,210,0.8)";
  c.beginPath();
  c.ellipse(-s * 0.3, s * 0.65, s * 0.15, s * 0.42, 0.25, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
