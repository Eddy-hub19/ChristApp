type Point = { X: number; Y: number };
type Corner = [number, number];

export function drawCart(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number) => Point,
  zoom: number,
  cart: { x: number; y: number; sang: number; roll: number; moving: boolean; cargo: string },
  drawPassenger: (lift: number) => void,
): Point {
  const cos = Math.cos(cart.sang);
  const sin = Math.sin(cart.sang);
  const rock = cart.moving ? Math.sin(cart.roll * 2) * 1.25 : 0;
  const point = (u: number, v: number, h = 0) => {
    const { X, Y } = project(cart.x + u * cos - v * sin, cart.y + u * sin + v * cos);
    return { X, Y: Y - (h + rock + (u / 28) * rock * 0.45) * zoom };
  };
  const path = (points: Point[], fill: string | null, stroke: string, width = 1) => {
    ctx.beginPath();
    ctx.moveTo(points[0].X, points[0].Y);
    for (const p of points.slice(1)) ctx.lineTo(p.X, p.Y);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width * zoom;
    ctx.stroke();
  };
  const wheel = (v: number) => {
    const rim: Point[] = [];
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      rim.push(point(-2 + Math.cos(angle) * 13, v, 13 + Math.sin(angle) * 13));
    }
    path(rim, "#6c452b", "#3e2a22", 2.8);
    for (let i = 0; i < 3; i++) {
      const a = cart.roll + i * Math.PI / 3;
      const u = Math.cos(a) * 10;
      const h = Math.sin(a) * 10;
      path([point(-2 - u, v, 13 - h), point(-2 + u, v, 13 + h)], null, "#ad7748", 1.6);
    }
    const hub = point(-2, v, 13);
    ctx.beginPath();
    ctx.arc(hub.X, hub.Y, 2.6 * zoom, 0, Math.PI * 2);
    ctx.fillStyle = "#d0a16b";
    ctx.fill();
  };

  const corners: Corner[] = [[-25, -17], [25, -17], [25, 17], [-25, 17]];
  const sides = corners.map((a, i) => ({ a, b: corners[(i + 1) % 4], i }));
  sides.sort((left, right) => point(...left.a).Y + point(...left.b).Y - point(...right.a).Y - point(...right.b).Y);
  const board = ({ a, b, i }: (typeof sides)[number]) => {
    path([point(...a, 9), point(...b, 9), point(...b, 26), point(...a, 26)], i % 2 ? "#a76b3d" : "#875332", "#523521", 1.4);
    path([point(...a, 17), point(...b, 17)], null, "#694329", 1.1);
    path([point(...a, 26), point(...b, 26)], null, "#d29b5d", 2);
  };

  const nearWheel = cos - sin >= 0 ? 22 : -22;
  const ground = project(cart.x, cart.y);
  ctx.save();
  ctx.fillStyle = "rgba(43,34,24,0.24)";
  ctx.beginPath();
  ctx.ellipse(ground.X, ground.Y + 3 * zoom, 26 * zoom, 12 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  wheel(-nearWheel);
  for (const v of [-14, 14]) {
    const handle = [point(-17, v, 14), point(-45, v * 0.75, 23)];
    path(handle, null, "#583822", 5);
    path(handle, null, "#bd884d", 2.5);
  }
  path(corners.map(([u, v]) => point(u, v, 10)), "#70442b", "#553822");
  sides.slice(0, 2).forEach(board);

  for (let i = 0; i < Math.ceil(cart.cargo.length / 10); i++) {
    const bag = point(13, (i - 1) * 8, 20 + (i % 2) * 3);
    ctx.fillStyle = "#c7ac70";
    ctx.beginPath();
    ctx.ellipse(bag.X, bag.Y, 5 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#745133";
    ctx.fillRect(bag.X - 2 * zoom, bag.Y - 5 * zoom, 4 * zoom, 1.5 * zoom);
  }
  drawPassenger(20 + rock);
  sides.slice(2).forEach(board);
  wheel(nearWheel);

  const lamp = point(21, Math.sign(nearWheel) * 17, 32);
  path([point(21, Math.sign(nearWheel) * 17, 23), lamp], null, "#553821", 2);
  ctx.fillStyle = "#48382b";
  ctx.fillRect(lamp.X - 3.5 * zoom, lamp.Y - 4 * zoom, 7 * zoom, 8 * zoom);
  ctx.fillStyle = "#cfaa68";
  ctx.fillRect(lamp.X - 2 * zoom, lamp.Y - 2.5 * zoom, 4 * zoom, 5 * zoom);
  ctx.restore();
  return lamp;
}
