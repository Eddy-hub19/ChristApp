/** Река, берега, лодка, поплавок и следы лис: всё рисуется на клиенте, на сервере ничего из этого нет. */
import { BOAT, NAV, darknessOf, warmthOf, waterPoint, type Rect } from "./kingdomMap";
import type { KingdomWorld, PlayerView } from "./kingdomWorld";

export type Proj = (x: number, y: number) => { X: number; Y: number };

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const DAY = [52, 140, 196];
const DUSK = [196, 112, 96];
const NIGHT = [14, 28, 66];
const MORN = [128, 176, 206];

/** Цвет воды по времени суток: утро - светло-голубая, день - синяя, вечер - тёплая розовая, ночь - тёмная. */
export function waterColor(h: number): number[] {
  const dark = darknessOf(h);
  const warm = warmthOf(h);
  let col = mix(DAY, NIGHT, dark);
  if (warm > 0) col = mix(col, h < 12 ? MORN : DUSK, Math.min(1, warm) * 0.85);
  return col;
}

export function drawWater(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number, world: KingdomWorld, now: number) {
  const h = world.hour(now);
  const col = waterColor(h);
  const r: Rect = NAV[0];
  const a = P(r.x0, r.y0), b = P(r.x1, r.y0), d = P(r.x1, r.y1), e = P(r.x0, r.y1);
  const ax = [a.X, b.X, d.X, e.X], ay = [a.Y, b.Y, d.Y, e.Y];
  if (Math.max(...ax) < 0 || Math.min(...ax) > W || Math.max(...ay) < 0 || Math.min(...ay) > H) return;
  c.save();
  c.beginPath();
  c.moveTo(a.X, a.Y);
  c.lineTo(b.X, b.Y);
  c.lineTo(d.X, d.Y);
  c.lineTo(e.X, e.Y);
  c.closePath();
  c.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
  c.fill();
  c.clip();
  // волны: бегущие светлые штрихи
  const light = mix(col, [255, 255, 255], 0.35 - 0.2 * darknessOf(h));
  c.strokeStyle = `rgba(${light[0]},${light[1]},${light[2]},0.55)`;
  c.lineWidth = Math.max(1, 1.4 * zoom);
  const t = now / 1000;
  const x0 = Math.max(r.x0, 0);
  for (let wy = r.y0 + 30; wy < r.y1; wy += 46) {
    for (let wx = x0 + ((wy * 7) % 61); wx < r.x1; wx += 83) {
      const ph = Math.sin(t * 0.9 + wx * 0.013 + wy * 0.011);
      const p = P(wx + ph * 8, wy);
      if (p.X < -40 || p.X > W + 40 || p.Y < -20 || p.Y > H + 20) continue;
      const len = (12 + 6 * ph) * zoom;
      c.beginPath();
      c.moveTo(p.X - len, p.Y);
      c.quadraticCurveTo(p.X, p.Y - 3 * zoom * ph, p.X + len, p.Y);
      c.stroke();
    }
  }
  // рыбы: иногда выпрыгивают (по детерминированному расписанию, без серверных сущностей)
  for (let i = 0; i < 5; i++) {
    const period = 7 + i * 1.7;
    const k = ((t + i * 3.1) % period) / period;
    if (k > 0.07) continue;
    const slot = Math.floor((t + i * 3.1) / period);
    const fx = r.x0 + 60 + ((slot * 131 + i * 197) % (r.x1 - r.x0 - 120));
    const fy = r.y0 + 100 + ((slot * 277 + i * 331) % (r.y1 - r.y0 - 200));
    const f = k / 0.07;
    const p = P(fx, fy);
    const arc = Math.sin(f * Math.PI);
    c.fillStyle = i % 5 === 0 ? "#f4c542" : "#c9d6e0";
    c.beginPath();
    c.ellipse(p.X, p.Y - arc * 14 * zoom, 6 * zoom, 2.6 * zoom, f * 1.2 - 0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.beginPath();
    c.ellipse(p.X, p.Y, (4 + 10 * f) * zoom, (2 + 4 * f) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // кильватер
  for (const w of world.wake) {
    const age = (now - w.born) / 1800;
    if (age >= 1) continue;
    const p = P(w.x, w.y);
    c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - age)})`;
    c.beginPath();
    c.ellipse(p.X, p.Y, (5 + 16 * age) * zoom, (2.5 + 8 * age) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** Камыш, кувшинки и песчаные пятна вдоль берегов (детерминированно, привязано к границам русла). */
export function drawBanks(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number, now: number) {
  const r = NAV[0];
  const t = now / 1000;
  const spots: [number, number, number][] = [];
  for (let y = r.y0 + 20; y < r.y1 - 20; y += 52) {
    spots.push([r.x0 + 6, y + ((y * 13) % 17), y]);
    spots.push([r.x1 - 6, y + ((y * 7) % 19), y + 3]);
  }
  for (const [x, y, s] of spots) {
    const p = P(x, y);
    if (p.X < -40 || p.X > W + 40 || p.Y < -40 || p.Y > H + 40) continue;
    const kind = Math.floor(s / 52) % 4;
    if (kind === 0) {
      // песок
      c.fillStyle = "rgba(226,206,150,0.9)";
      c.beginPath();
      c.ellipse(p.X, p.Y, 20 * zoom, 8 * zoom, 0, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 1 || kind === 2) {
      // камыш
      c.strokeStyle = "#5c7a3a";
      c.lineWidth = Math.max(1, 1.6 * zoom);
      for (let j = -2; j <= 2; j++) {
        const sway = Math.sin(t * 1.3 + s + j) * 2 * zoom;
        c.beginPath();
        c.moveTo(p.X + j * 4 * zoom, p.Y);
        c.lineTo(p.X + j * 4 * zoom + sway, p.Y - (16 + (j & 1) * 6) * zoom);
        c.stroke();
        c.fillStyle = "#8a5a2a";
        c.fillRect(p.X + j * 4 * zoom + sway - 1 * zoom, p.Y - (20 + (j & 1) * 6) * zoom, 2.4 * zoom, 6 * zoom);
      }
    } else {
      // кувшинка
      c.fillStyle = "#3f8f4a";
      c.beginPath();
      c.ellipse(p.X + 12 * zoom, p.Y + 4 * zoom, 9 * zoom, 4 * zoom, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f6d6e4";
      c.beginPath();
      c.arc(p.X + 12 * zoom, p.Y + 2 * zoom, 2.2 * zoom, 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** Лодка: корпус в изометрии, повёрнутый по курсу; два сиденья. Рисуем контурами (без картинок). */
export function drawBoat(c: CanvasRenderingContext2D, P: Proj, zoom: number, x: number, y: number, ang: number, now: number) {
  const bob = Math.sin(now / 520) * 1.4 * zoom;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const K = 1.55;
  const pt = (u: number, v: number) => P(x + (ca * u - sa * v) * K, y + (sa * u + ca * v) * K);
  const hull = [[-30, 0], [-22, -11], [18, -11], [34, 0], [18, 11], [-22, 11]] as const;
  const s0 = P(x, y);
  c.fillStyle = "rgba(10,30,50,0.25)";
  c.beginPath();
  c.ellipse(s0.X, s0.Y + 4 * zoom, 50 * zoom, 16 * zoom, 0, 0, Math.PI * 2);
  c.fill();
  const path = (dz: number) => {
    c.beginPath();
    hull.forEach(([u, v], i) => {
      const q = pt(u, v);
      if (i === 0) c.moveTo(q.X, q.Y + dz + bob);
      else c.lineTo(q.X, q.Y + dz + bob);
    });
    c.closePath();
  };
  c.fillStyle = "#6b4526";
  path(5 * zoom);
  c.fill();
  c.fillStyle = "#b07a42";
  path(0);
  c.fill();
  c.strokeStyle = "#e0b676";
  c.lineWidth = Math.max(1, 1.6 * zoom);
  path(0);
  c.stroke();
  c.strokeStyle = "rgba(60,36,16,0.6)";
  for (const u of [-14, 0]) {
    const a = pt(u, -9), b = pt(u, 9);
    c.beginPath();
    c.moveTo(a.X, a.Y + bob);
    c.lineTo(b.X, b.Y + bob);
    c.stroke();
  }
}

/** Поплавок и брызги. Позиция поплавка - вычисляется на клиенте: точка воды перед рыбаком. */
export function drawFishing(c: CanvasRenderingContext2D, P: Proj, zoom: number, world: KingdomWorld, now: number) {
  for (const [slot, f] of world.fishing) {
    const p: PlayerView | undefined = world.players[slot];
    if (!p) continue;
    const wp = waterPoint(p.x + Math.cos(p.ang) * 90, p.y + Math.sin(p.ang) * 90);
    const q = P(wp.x, wp.y);
    const bite = f.st === 2;
    const dip = bite ? Math.sin(now / 55) * 3 * zoom : Math.sin(now / 400) * 1 * zoom;
    const s = P(p.x, p.y);
    c.strokeStyle = "rgba(240,240,240,0.7)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(s.X, s.Y - 20 * zoom);
    c.quadraticCurveTo((s.X + q.X) / 2, Math.min(s.Y, q.Y) - 24 * zoom, q.X, q.Y + dip);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.6)";
    c.beginPath();
    c.ellipse(q.X, q.Y + dip + 2 * zoom, (6 + ((now / 120) % 5)) * zoom, 3 * zoom, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#e84a3a";
    c.beginPath();
    c.arc(q.X, q.Y + dip - 2 * zoom, 3.4 * zoom, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(q.X - 3.4 * zoom, q.Y + dip - 3 * zoom, 6.8 * zoom, 1.4 * zoom);
    if (bite) {
      c.fillStyle = "#fff";
      c.font = `700 ${Math.round(16 * zoom)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.fillText("!", s.X, s.Y - 52 * zoom);
    }
  }
  for (const ct of world.catches) {
    const p = world.players[ct.slot];
    if (!p) continue;
    const k = (now - ct.born) / 1400;
    const wp = waterPoint(p.x + Math.cos(p.ang) * 90, p.y + Math.sin(p.ang) * 90);
    const q = P(wp.x, wp.y);
    const s = P(p.x, p.y);
    const X = q.X + (s.X - q.X) * Math.min(1, k * 1.4);
    const Y = q.Y + (s.Y - q.Y) * Math.min(1, k * 1.4) - Math.sin(Math.min(1, k * 1.4) * Math.PI) * 30 * zoom;
    c.fillStyle = ct.code === "g" ? "#f6c93a" : ct.code === "o" ? "#c46a3a" : "#aab4bd";
    c.beginPath();
    c.ellipse(X, Y, 8 * zoom, 3.6 * zoom, k * 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
    c.beginPath();
    c.ellipse(q.X, q.Y, (6 + 18 * k) * zoom, (3 + 8 * k) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
}

/** Признаки лис на острове (территория 7): следы, ящики, флажок. Без узлов добычи. */
export function drawFoxIsle(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number) {
  const cx = 1550, cy = 3000;
  const m = P(cx, cy);
  if (m.X < -300 || m.X > W + 300 || m.Y < -300 || m.Y > H + 300) return;
  for (let i = 0; i < 10; i++) {
    const p = P(cx - 180 + i * 36, cy + 80 - i * 18 + (i % 2) * 8);
    c.fillStyle = "rgba(90,60,40,0.55)";
    c.beginPath();
    c.ellipse(p.X, p.Y, 4 * zoom, 2.4 * zoom, 0.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    for (const [dx, dy] of [[-4, -4], [0, -6], [4, -4]]) c.rect(p.X + dx * zoom, p.Y + dy * zoom, 1.6 * zoom, 1.6 * zoom);
    c.fill();
  }
  for (const [dx, dy] of [[-40, -30], [20, -50], [60, 10]]) {
    const p = P(cx + dx, cy + dy);
    c.fillStyle = "#8a5a2a";
    c.fillRect(p.X - 12 * zoom, p.Y - 14 * zoom, 24 * zoom, 14 * zoom);
    c.strokeStyle = "#5a3a1a";
    c.strokeRect(p.X - 12 * zoom, p.Y - 14 * zoom, 24 * zoom, 14 * zoom);
  }
  const f = P(cx + 90, cy - 70);
  c.strokeStyle = "#4a2f18";
  c.lineWidth = 2 * zoom;
  c.beginPath();
  c.moveTo(f.X, f.Y);
  c.lineTo(f.X, f.Y - 44 * zoom);
  c.stroke();
  c.fillStyle = "#d9622b";
  c.beginPath();
  c.moveTo(f.X, f.Y - 44 * zoom);
  c.lineTo(f.X + 22 * zoom, f.Y - 36 * zoom);
  c.lineTo(f.X, f.Y - 28 * zoom);
  c.fill();
}

export { BOAT };
