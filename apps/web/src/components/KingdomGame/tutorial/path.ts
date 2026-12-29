/** Дорожка из стрелок по земле от игрока к цели шага: бегущие «уголки» показывают, куда идти. */
export function drawPath(c: CanvasRenderingContext2D, from: { X: number; Y: number }, to: { X: number; Y: number }, z: number, now: number) {
  const dx = to.X - from.X;
  const dy = to.Y - from.Y;
  const len = Math.hypot(dx, dy);
  // не наезжаем на самого игрока и на кольцо вокруг цели
  const skip = 42 * z;
  const end = len - 58 * z;
  if (end <= skip) return;
  const gap = 34 * z;
  const s = 9 * z;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let d = skip + (((now / 22) * z) % gap); d < end; d += gap) {
    c.save();
    c.translate(from.X + (dx / len) * d, from.Y + (dy / len) * d);
    // сплющиваем по вертикали: стрелка лежит на земле изометрии
    c.scale(1, 0.62);
    c.rotate(Math.atan2(dy / 0.62, dx));
    c.globalAlpha = Math.min(1, (d - skip) / gap, (end - d) / gap);
    c.beginPath();
    c.moveTo(-s, -s);
    c.lineTo(s * 0.4, 0);
    c.lineTo(-s, s);
    c.strokeStyle = "rgba(60,40,0,0.6)";
    c.lineWidth = 8 * z;
    c.stroke();
    c.strokeStyle = "#f2c14e";
    c.lineWidth = 4.5 * z;
    c.stroke();
    c.restore();
  }
  c.restore();
}
