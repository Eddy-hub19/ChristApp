/** Остров лисиц, огород, грибы: рисуем на клиенте (поселение - только вид, лисы-враги приходят с сервера). Стиль: Canvas 2.5D. */
import { FOX_ISLE, FOX_TOWN, GARDEN, HERB, GARDEN_SITE, bedPos, gardenBedsOf, type Rect } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

export type Proj = (x: number, y: number) => { X: number; Y: number };

const ROOF = ["#c8602c", "#6b3a22", "#b4501f", "#7a4326"];

/** Деревянный домик в изометрии: две стены и двускатная крыша; ночью окна светятся. */
function house(c: CanvasRenderingContext2D, P: Proj, z: number, x: number, y: number, i: number, night: number) {
  const hw = 34, hd = 28, h = 34;
  const a = P(x - hw, y + hd), b = P(x + hw, y + hd), d = P(x + hw, y - hd);
  const up = (p: { X: number; Y: number }, k = 1) => ({ X: p.X, Y: p.Y - h * z * k });
  c.fillStyle = "#8a5a34";
  c.beginPath();
  c.moveTo(a.X, a.Y); c.lineTo(b.X, b.Y); c.lineTo(up(b).X, up(b).Y); c.lineTo(up(a).X, up(a).Y);
  c.closePath(); c.fill();
  c.fillStyle = "#a8743f";
  c.beginPath();
  c.moveTo(b.X, b.Y); c.lineTo(d.X, d.Y); c.lineTo(up(d).X, up(d).Y); c.lineTo(up(b).X, up(b).Y);
  c.closePath(); c.fill();
  // окна: днём тёмные, ночью светятся
  const win = (p: { X: number; Y: number }, dx: number) => {
    c.fillStyle = night > 0.3 ? `rgba(255,214,110,${0.55 + 0.4 * night})` : "#3a2a1c";
    c.fillRect(p.X + dx * z, p.Y - 24 * z, 9 * z, 9 * z);
  };
  win(a, 14);
  win(b, 8);
  if (night > 0.3) {
    const g = c.createRadialGradient(a.X + 18 * z, a.Y - 20 * z, 2, a.X + 18 * z, a.Y - 20 * z, 38 * z);
    g.addColorStop(0, `rgba(255,200,90,${0.28 * night})`);
    g.addColorStop(1, "rgba(255,200,90,0)");
    c.fillStyle = g;
    c.fillRect(a.X - 20 * z, a.Y - 60 * z, 90 * z, 80 * z);
  }
  // крыша: коньков по оси x
  const r0 = P(x - hw - 6, y), r1 = P(x + hw + 6, y);
  const ridge = (p: { X: number; Y: number }) => ({ X: p.X, Y: p.Y - (h + 22) * z });
  c.fillStyle = ROOF[i % ROOF.length];
  c.beginPath();
  c.moveTo(up(a, 1).X - 4 * z, up(a, 1).Y + 4 * z); c.lineTo(ridge(r0).X, ridge(r0).Y); c.lineTo(ridge(r1).X, ridge(r1).Y); c.lineTo(up(b, 1).X + 4 * z, up(b, 1).Y + 4 * z);
  c.closePath(); c.fill();
  c.fillStyle = "rgba(0,0,0,0.18)";
  c.beginPath();
  c.moveTo(up(b, 1).X + 4 * z, up(b, 1).Y + 4 * z); c.lineTo(ridge(r1).X, ridge(r1).Y); c.lineTo(up(d, 1).X + 4 * z, up(d, 1).Y + 4 * z);
  c.closePath(); c.fill();
}

function flag(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number) {
  c.strokeStyle = "#4a2f18";
  c.lineWidth = 2 * z;
  c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y - 46 * z); c.stroke();
  const w = Math.sin(now / 300) * 3 * z;
  c.fillStyle = "#c92a2a";
  c.beginPath(); c.moveTo(X, Y - 46 * z); c.lineTo(X + 24 * z, Y - 40 * z + w); c.lineTo(X, Y - 30 * z); c.fill();
}

function lantern(c: CanvasRenderingContext2D, X: number, Y: number, z: number, night: number) {
  c.fillStyle = "#4a2f18";
  c.fillRect(X - 1.5 * z, Y - 26 * z, 3 * z, 26 * z);
  c.fillStyle = night > 0.2 ? "#ffd866" : "#d9a441";
  c.fillRect(X - 4 * z, Y - 34 * z, 8 * z, 9 * z);
  if (night > 0.2) {
    const g = c.createRadialGradient(X, Y - 30 * z, 1, X, Y - 30 * z, 46 * z);
    g.addColorStop(0, `rgba(255,210,100,${0.4 * night})`);
    g.addColorStop(1, "rgba(255,210,100,0)");
    c.fillStyle = g;
    c.fillRect(X - 46 * z, Y - 76 * z, 92 * z, 92 * z);
  }
}

function stall(c: CanvasRenderingContext2D, X: number, Y: number, z: number, i: number) {
  c.fillStyle = "#6b4526";
  c.fillRect(X - 20 * z, Y - 22 * z, 3 * z, 22 * z);
  c.fillRect(X + 17 * z, Y - 22 * z, 3 * z, 22 * z);
  c.fillStyle = "#9b6a3a";
  c.fillRect(X - 20 * z, Y - 10 * z, 40 * z, 10 * z);
  for (let k = 0; k < 5; k++) {
    c.fillStyle = k % 2 ? "#f4e6c8" : i % 2 ? "#c92a2a" : "#d9622b";
    c.fillRect(X - 22 * z + k * 9 * z, Y - 32 * z, 9 * z, 12 * z);
  }
  // товары
  c.fillStyle = "#e8b04a";
  c.beginPath(); c.arc(X - 8 * z, Y - 12 * z, 3 * z, 0, Math.PI * 2); c.arc(X + 2 * z, Y - 12 * z, 3 * z, 0, Math.PI * 2); c.fill();
}

function tower(c: CanvasRenderingContext2D, P: Proj, z: number, x: number, y: number, night: number) {
  const p = P(x, y);
  c.fillStyle = "rgba(20,30,20,0.22)";
  c.beginPath(); c.ellipse(p.X, p.Y + 3 * z, 20 * z, 8 * z, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#7a5230";
  for (const dx of [-12, 12]) c.fillRect(p.X + dx * z - 2 * z, p.Y - 50 * z, 4 * z, 50 * z);
  c.fillStyle = "#9b6a3a";
  c.fillRect(p.X - 18 * z, p.Y - 66 * z, 36 * z, 18 * z);
  c.fillStyle = "#6b3a22";
  c.beginPath(); c.moveTo(p.X - 22 * z, p.Y - 66 * z); c.lineTo(p.X, p.Y - 88 * z); c.lineTo(p.X + 22 * z, p.Y - 66 * z); c.fill();
  c.fillStyle = night > 0.3 ? "#ffd866" : "#3a2a1c";
  c.fillRect(p.X - 5 * z, p.Y - 62 * z, 10 * z, 8 * z);
}

function cage(c: CanvasRenderingContext2D, X: number, Y: number, z: number, open: boolean) {
  c.strokeStyle = open ? "rgba(120,100,70,0.5)" : "#3a2f26";
  c.lineWidth = 2 * z;
  const w = 20 * z, h = 30 * z;
  c.strokeRect(X - w, Y - h, w * 2, h);
  if (!open) for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(X + k * 8 * z, Y - h); c.lineTo(X + k * 8 * z, Y); c.stroke(); }
  c.fillStyle = "#4a3a2c";
  c.fillRect(X - w - 2 * z, Y - h - 3 * z, w * 2 + 4 * z, 4 * z);
}

function polyline(c: CanvasRenderingContext2D, P: Proj, z: number, pts: readonly (readonly [number, number])[]) {
  c.beginPath();
  pts.forEach(([x, y], i) => { const p = P(x, y); if (i) c.lineTo(p.X, p.Y); else c.moveTo(p.X, p.Y); });
  c.stroke();
}

/** Поселение лисиц: тропы, домики, рынок, склады, клетки, башни, ворота крепости, флаги, фонари. */
export function drawIsle(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, world: KingdomWorld, now: number) {
  const m = P(1550, 3000);
  if (m.X < -520 * z || m.X > W + 520 * z || m.Y < -520 * z || m.Y > H + 520 * z) return;
  const night = world.nightK;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "rgba(150,112,70,0.55)";
  c.lineWidth = 16 * z;
  for (const path of FOX_TOWN.paths) polyline(c, P, z, path);
  // ограда вдоль зон (деревянные столбики)
  c.fillStyle = "#6b4526";
  for (const Z of [...FOX_ISLE.zones, FOX_ISLE.fortress]) {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const p = P(Z.x + Math.cos(a) * (Z.r + 14), Z.y + Math.sin(a) * (Z.r + 14) * 0.8);
      c.fillRect(p.X - 1.5 * z, p.Y - 14 * z, 3 * z, 14 * z);
    }
  }
  // отсортировано по глубине (x + y): ближние поверх дальних
  const items: { d: number; f: () => void }[] = [];
  FOX_TOWN.houses.forEach(([x, y], i) => items.push({ d: x + y, f: () => house(c, P, z, x, y, i, night) }));
  FOX_TOWN.stalls.forEach(([x, y], i) => items.push({ d: x + y, f: () => { const p = P(x, y); stall(c, p.X, p.Y, z, i); } }));
  FOX_TOWN.storages.forEach(([x, y]) => items.push({ d: x + y, f: () => { const p = P(x, y); c.fillStyle = "#8a5a34"; c.fillRect(p.X - 22 * z, p.Y - 20 * z, 44 * z, 20 * z); c.fillStyle = "#a8743f"; c.fillRect(p.X - 22 * z, p.Y - 26 * z, 44 * z, 7 * z); c.fillStyle = "#6b4526"; c.fillRect(p.X - 3 * z, p.Y - 20 * z, 6 * z, 20 * z); } }));
  FOX_TOWN.towers.forEach(([x, y]) => items.push({ d: x + y, f: () => tower(c, P, z, x, y, night) }));
  [[1500, 2790], [1560, 2960], [1400, 2930], [1630, 3010], [1560, 3140]].forEach(([x, y], i) => items.push({ d: x + y, f: () => { const p = P(x, y); if (i % 2) lantern(c, p.X, p.Y, z, night); else flag(c, p.X, p.Y, z, now); } }));
  // клетки с пленницами: открытые после победы над охраной
  const cells: [number, number, number][] = [];
  for (const r of world.residents) if (r.st === 4 && r.cell > 0 && r.cell < 3) cells.push([r.id, r.cell, 0]);
  for (const [id, cell] of cells) {
    const q = captive(id, cell);
    items.push({ d: q.x + q.y + 1, f: () => { const p = P(q.x, q.y); cage(c, p.X, p.Y + 4 * z, z, (world.foxCleared >> (cell - 1)) & 1 ? true : false); } });
  }
  // ворота крепости: закрыты
  if (world.chapter >= 23) items.push({ d: FOX_ISLE.fortress.x + FOX_ISLE.fortress.y, f: () => {
    // путь через лес открыт: два каменных столба с красными флагами, между ними тропа к мосту на юг, указатель
    const p = P(FOX_ISLE.fortress.x, FOX_ISLE.fortress.y + 40);
    for (const dx of [-62, 62]) {
      const q = P(FOX_ISLE.fortress.x + dx * 0.7, FOX_ISLE.fortress.y + 40 - dx * 0.0);
      c.fillStyle = "#6b6873"; c.fillRect(q.X - 9 * z, q.Y - 58 * z, 18 * z, 58 * z);
      c.fillStyle = "#8a8791"; c.fillRect(q.X - 11 * z, q.Y - 62 * z, 22 * z, 6 * z);
      c.fillStyle = "#c92a2a"; c.fillRect(q.X - 3 * z, q.Y - 52 * z, 14 * z, 20 * z);
    }
    c.strokeStyle = "#7a5230"; c.lineWidth = 3 * z;
    c.beginPath(); c.moveTo(p.X, p.Y); c.lineTo(p.X, p.Y - 40 * z); c.stroke();
    c.fillStyle = "#a8743f"; c.beginPath(); c.moveTo(p.X - 14 * z, p.Y - 40 * z); c.lineTo(p.X + 16 * z, p.Y - 40 * z); c.lineTo(p.X + 22 * z, p.Y - 34 * z); c.lineTo(p.X + 16 * z, p.Y - 28 * z); c.lineTo(p.X - 14 * z, p.Y - 28 * z); c.closePath(); c.fill();
    c.fillStyle = "#3b2a1a"; c.beginPath(); c.moveTo(p.X - 6 * z, p.Y - 36 * z); c.lineTo(p.X + 12 * z, p.Y - 34 * z); c.lineTo(p.X - 6 * z, p.Y - 32 * z); c.closePath(); c.fill();
  } });
  else items.push({ d: FOX_ISLE.fortress.x + FOX_ISLE.fortress.y, f: () => {
    const p = P(FOX_ISLE.fortress.x, FOX_ISLE.fortress.y + 40);
    c.fillStyle = "#5a5560";
    c.fillRect(p.X - 60 * z, p.Y - 50 * z, 120 * z, 50 * z);
    c.fillStyle = "#3b3640";
    c.fillRect(p.X - 16 * z, p.Y - 34 * z, 32 * z, 34 * z);
    c.fillStyle = "#c92a2a";
    c.fillRect(p.X - 56 * z, p.Y - 58 * z, 8 * z, 10 * z);
    c.fillRect(p.X + 48 * z, p.Y - 58 * z, 8 * z, 10 * z);
    c.fillStyle = "#e8d6a8";
    c.font = `700 ${Math.round(18 * z)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillText("🔒", p.X, p.Y - 14 * z);
  } });
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.f();
  c.restore();
}

import { captivePos } from "./kingdomMap";
function captive(id: number, cell: number) {
  return captivePos(id, cell, 0);
}

/** Грядки огорода: пустая / вспаханная / семена / росток / растёт / урожай; политая земля темнее. */
export function drawGarden(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, world: KingdomWorld, now: number) {
  if (!world.sites[GARDEN_SITE]?.built) return;
  // открыты только грядки текущего уровня огорода; остальные места пустые (трава)
  const open = Math.min(GARDEN.beds, gardenBedsOf(world.sites[GARDEN_SITE].level));
  for (let i = 0; i < open; i++) {
    const b = world.beds[i];
    const bp = bedPos(i);
    const p = P(bp.x, bp.y);
    if (p.X < -80 || p.X > W + 80 || p.Y < -80 || p.Y > H + 80) continue;
    const wet = world.bedWet(i, now);
    const hw = 26 * z, hh = 13 * z;
    c.fillStyle = b.soil ? (wet ? "#4a3322" : "#8c6a44") : "#7f9a58";
    c.beginPath();
    c.moveTo(p.X, p.Y - hh); c.lineTo(p.X + hw, p.Y); c.lineTo(p.X, p.Y + hh); c.lineTo(p.X - hw, p.Y);
    c.closePath(); c.fill();
    c.strokeStyle = "rgba(60,40,24,0.45)";
    c.lineWidth = 1;
    c.stroke();
    if (b.soil) {
      c.strokeStyle = wet ? "rgba(20,14,8,0.5)" : "rgba(80,56,32,0.6)";
      for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(p.X - hw * 0.6 + k * 4 * z, p.Y + k * 3 * z); c.lineTo(p.X + hw * 0.6 + k * 4 * z, p.Y + k * 3 * z - 0.01); c.stroke(); }
    }
    if (wet) {
      c.fillStyle = "rgba(120,180,230,0.45)";
      c.beginPath(); c.ellipse(p.X, p.Y, hw * 0.7, hh * 0.7, 0, 0, Math.PI * 2); c.fill();
    }
    const st = world.bedStageOf(i, now);
    if (st > 0) plant(c, p.X, p.Y, z, b.c, st, now);
  }
}

function plant(c: CanvasRenderingContext2D, X: number, Y: number, z: number, crop: number, st: number, now: number) {
  if (st === 1) {
    c.fillStyle = "#5a3a1c";
    for (const dx of [-10, 0, 10]) { c.beginPath(); c.arc(X + dx * z, Y, 1.8 * z, 0, Math.PI * 2); c.fill(); }
    return;
  }
  const h = (st === 2 ? 7 : st === 3 ? 13 : 16) * z;
  for (const dx of [-12, 0, 12]) {
    const x = X + dx * z;
    // созревшие растения слегка покачиваются: сдвиг верхушки (shear вокруг основания), у каждого стебля своя фаза
    const sway = st === 4 ? Math.sin(now / 520 + dx * 0.4 + X * 0.03) * 1.8 * z : 0;
    if (sway) {
      c.save();
      c.translate(x, Y);
      c.transform(1, 0, -sway / h, 1, 0, 0);
      c.translate(-x, -Y);
    }
    c.strokeStyle = crop === 3 ? "#3f8f3a" : "#4fa23f";
    c.lineWidth = 2 * z;
    c.beginPath(); c.moveTo(x, Y); c.lineTo(x, Y - h); c.stroke();
    c.fillStyle = "#58b046";
    c.beginPath(); c.ellipse(x - 3 * z, Y - h, 3.5 * z, 1.8 * z, -0.5, 0, Math.PI * 2); c.ellipse(x + 3 * z, Y - h, 3.5 * z, 1.8 * z, 0.5, 0, Math.PI * 2); c.fill();
    if (crop === 4) {
      // лечебные травы: узкие листья и белые цветки по созреванию
      c.fillStyle = "#4f9a46";
      c.beginPath(); c.ellipse(x - 5 * z, Y - h * 0.55, 2.2 * z, 4.5 * z, -0.7, 0, Math.PI * 2); c.ellipse(x + 5 * z, Y - h * 0.5, 2.2 * z, 4.5 * z, 0.7, 0, Math.PI * 2); c.fill();
      if (st === 4) {
        c.fillStyle = "#ffffff";
        c.beginPath(); c.arc(x, Y - h - 2 * z, 2.2 * z, 0, Math.PI * 2); c.arc(x - 4 * z, Y - h * 0.6, 1.7 * z, 0, Math.PI * 2); c.arc(x + 4 * z, Y - h * 0.55, 1.7 * z, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#f2d04a";
        c.beginPath(); c.arc(x, Y - h - 2 * z, 0.8 * z, 0, Math.PI * 2); c.fill();
      }
      if (sway) c.restore();
      continue;
    }
    if (st === 4) {
      c.fillStyle = crop === 1 ? "#f08a24" : crop === 2 ? "#e4d28a" : "#e03a2e";
      c.beginPath();
      if (crop === 3) { c.arc(x, Y - h + 3 * z, 3.4 * z, 0, Math.PI * 2); c.arc(x + 4 * z, Y - h + 6 * z, 3 * z, 0, Math.PI * 2); }
      else c.ellipse(x, Y - 2 * z, 3 * z, 4 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (sway) c.restore();
  }
}

/** Лечебные травы (с главы 26): зелёный кустик с мелкими белыми цветками; после сбора - только росток, пока не отрастёт. */
export function drawHerbs(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, world: KingdomWorld, now: number) {
  if (world.chapter < HERB.unlockChapter) return;
  for (let j = 0; j < world.herbSpots.length; j++) {
    const s = world.herbSpots[j];
    const p = P(s.x, s.y);
    if (p.X < -20 || p.X > W + 20 || p.Y < -20 || p.Y > H + 20) continue;
    const ready = world.herbReady(j, now);
    const k = ready ? 1 : 0.38;
    c.fillStyle = "rgba(20,40,20,0.18)";
    c.beginPath(); c.ellipse(p.X, p.Y + 1 * z, 8 * z * k, 3 * z * k, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = ready ? "#4f9f45" : "#7ab66a";
    for (const [dx, a] of [[-5, -0.7], [-1.5, -0.2], [2, 0.25], [5.5, 0.75]] as const) {
      c.beginPath(); c.ellipse(p.X + dx * z * k, p.Y - 5 * z * k, 2 * z * k, 6 * z * k, a, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = ready ? "#3a8a3a" : "#6aa65a";
    c.beginPath(); c.ellipse(p.X, p.Y - 3 * z * k, 2 * z * k, 5 * z * k, 0, 0, Math.PI * 2); c.fill();
    if (ready) {
      c.fillStyle = "#ffffff";
      for (const [dx, dy] of [[-5, -11], [-1, -13], [3, -11.5], [6, -9]] as const) {
        c.beginPath(); c.arc(p.X + dx * z, p.Y + dy * z, 1.5 * z, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = "#f2d04a";
      c.beginPath(); c.arc(p.X - 1 * z, p.Y - 13 * z, 0.6 * z, 0, Math.PI * 2); c.fill();
    }
  }
}

/** Грибы в лесу: красные шляпки с точками, пока не срезаны. */
export function drawMush(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, world: KingdomWorld, now: number) {
  if (world.chapter < 19) return;
  for (let j = 0; j < world.mushSpots.length; j++) {
    if (world.mushAt[j] > now) continue;
    const s = world.mushSpots[j];
    const p = P(s.x, s.y);
    if (p.X < -20 || p.X > W + 20 || p.Y < -20 || p.Y > H + 20) continue;
    c.fillStyle = "#f2ead8";
    c.fillRect(p.X - 1.5 * z, p.Y - 5 * z, 3 * z, 6 * z);
    c.fillStyle = "#d3382c";
    c.beginPath(); c.ellipse(p.X, p.Y - 6 * z, 6 * z, 4 * z, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#fff";
    c.beginPath(); c.arc(p.X - 2 * z, p.Y - 8 * z, 1 * z, 0, Math.PI * 2); c.arc(p.X + 2 * z, p.Y - 7 * z, 1 * z, 0, Math.PI * 2); c.fill();
  }
}

const FUR = ["#e0782b", "#d9a441", "#8a4a22", "#6b4a32", "#a8662a"];
const FUR_NEW: Record<number, string> = { 5: "#9a5a2a", 6: "#d9a441", 7: "#8c2f1f" };
/**
 * Лиса: kind 0 житель, 1 торговец, 2 патруль, 3 стражник, 4 охранник пленников, 5 со щитом, 6 лучник, 7 элитная охрана.
 * Для лучника `hit` - доля натяжения лука (0..1), для элиты - доля рывка. Рисуем в экранных координатах.
 */
export function drawFox(c: CanvasRenderingContext2D, X: number, Y: number, z: number, kind: number, ang: number, now: number, hit = 0, hurt = 0, hpFrac = 1) {
  const r = 11 * z * (kind === 7 ? 1.25 : 1);
  const fur = FUR_NEW[kind] ?? (kind === 3 ? FUR[2] : kind === 4 ? FUR[3] : kind === 2 ? FUR[4] : kind === 1 ? FUR[1] : FUR[0]);
  const face = (kind >= 5 ? Math.cos(ang) - Math.sin(ang) : Math.cos(ang)) >= 0 ? 1 : -1;
  c.save();
  c.translate(X, Y);
  c.fillStyle = "rgba(20,30,20,0.22)";
  c.beginPath(); c.ellipse(0, 3 * z, r * 1.2, r * 0.45, 0, 0, Math.PI * 2); c.fill();
  c.scale(face, 1);
  const bob = Math.sin(now / 180 + X) * (kind >= 2 ? 0.6 : 0.3) * z;
  // хвост
  c.fillStyle = fur;
  c.beginPath(); c.ellipse(-r * 1.1, -r * 0.7 + bob, r * 0.9, r * 0.38, -0.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#f6efe2";
  c.beginPath(); c.ellipse(-r * 1.6, -r * 1.0 + bob, r * 0.35, r * 0.25, -0.6, 0, Math.PI * 2); c.fill();
  // тело
  c.fillStyle = hurt > 0 ? "#ffe0d0" : fur;
  c.beginPath(); c.ellipse(0, -r * 0.7 + bob, r * 0.95, r * 0.7, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#f6efe2";
  c.beginPath(); c.ellipse(r * 0.35, -r * 0.5 + bob, r * 0.45, r * 0.4, 0, 0, Math.PI * 2); c.fill();
  // голова и уши
  c.fillStyle = hurt > 0 ? "#ffe0d0" : fur;
  c.beginPath(); c.ellipse(r * 0.8, -r * 1.25 + bob, r * 0.62, r * 0.5, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(r * 0.55, -r * 1.55 + bob); c.lineTo(r * 0.5, -r * 2.2 + bob); c.lineTo(r * 0.9, -r * 1.7 + bob); c.fill();
  c.beginPath(); c.moveTo(r * 0.95, -r * 1.65 + bob); c.lineTo(r * 1.15, -r * 2.2 + bob); c.lineTo(r * 1.3, -r * 1.5 + bob); c.fill();
  c.fillStyle = "#2b1d14";
  c.beginPath(); c.arc(r * 1.05, -r * 1.3 + bob, r * 0.09, 0, Math.PI * 2); c.arc(r * 1.4, -r * 1.2 + bob, r * 0.1, 0, Math.PI * 2); c.fill();
  // снаряжение
  if (kind === 3) {
    c.fillStyle = "#8c8f98";
    c.beginPath(); c.ellipse(r * 0.8, -r * 1.65 + bob, r * 0.55, r * 0.25, 0, Math.PI, 0); c.fill();
    c.strokeStyle = "#d8dce2";
    c.lineWidth = 2 * z;
    const sw = hit > 0 ? Math.sin(hit * 6) * 0.9 : 0;
    c.beginPath(); c.moveTo(r * 1.3, -r * 0.5); c.lineTo(r * 2.3 + sw * r, -r * 1.3 + sw * r); c.stroke();
  } else if (kind === 4) {
    c.fillStyle = "#5a6a7a";
    c.fillRect(-r * 0.4, -r * 1.1 + bob, r * 0.9, r * 0.6);
    c.fillStyle = "#e8c050";
    c.beginPath(); c.arc(r * 0.35, -r * 0.5 + bob, r * 0.18, 0, Math.PI * 2); c.fill();
  } else if (kind === 2) {
    c.strokeStyle = "#6b4526";
    c.lineWidth = 2 * z;
    c.beginPath(); c.moveTo(r * 1.2, 0); c.lineTo(r * 1.4, -r * 2.6); c.stroke();
    c.fillStyle = "#c8ccd4";
    c.beginPath(); c.moveTo(r * 1.4, -r * 2.9); c.lineTo(r * 1.25, -r * 2.5); c.lineTo(r * 1.55, -r * 2.5); c.fill();
  } else if (kind === 1) {
    c.fillStyle = "#c92a2a";
    c.fillRect(-r * 0.3, -r * 1.0 + bob, r * 0.8, r * 0.5);
    c.fillStyle = "#e8c050";
    c.fillRect(r * 0.45, -r * 1.75 + bob, r * 0.7, r * 0.2);
  } else if (kind === 5) {
    // лиса со щитом: круглый деревянный щит с железным ободом спереди (по взгляду), на голове лёгкий шлем
    c.fillStyle = "#8c8f98";
    c.beginPath(); c.ellipse(r * 0.8, -r * 1.62 + bob, r * 0.5, r * 0.22, 0, Math.PI, 0); c.fill();
    const sx = r * 1.55, sy = -r * 0.85 + bob;
    c.fillStyle = "#9b6a3a";
    c.beginPath(); c.ellipse(sx, sy, r * 0.62, r * 1.0, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(60,36,16,0.55)";
    c.lineWidth = 1.2 * z;
    for (const dx of [-0.25, 0, 0.25]) { c.beginPath(); c.moveTo(sx + dx * r, sy - r * 0.92); c.lineTo(sx + dx * r, sy + r * 0.92); c.stroke(); }
    c.strokeStyle = "#a9afb8";
    c.lineWidth = 2.4 * z;
    c.beginPath(); c.ellipse(sx, sy, r * 0.62, r * 1.0, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#c9ced6";
    c.beginPath(); c.arc(sx, sy, r * 0.2, 0, Math.PI * 2); c.fill();
    const bash = hit > 0 ? Math.sin(hit * 6) * 0.25 * r : 0;
    c.strokeStyle = "#d8dce2";
    c.lineWidth = 2 * z;
    c.beginPath(); c.moveTo(r * 0.1, -r * 0.5 + bob); c.lineTo(r * 0.9 + bash, -r * 0.2 + bob); c.stroke();
  } else if (kind === 6) {
    // лучник: зелёный капюшон, лук перед собой; натяжение растёт, пока цель в прицеле
    c.fillStyle = "#3f7a3a";
    c.beginPath(); c.moveTo(r * 0.35, -r * 1.45 + bob); c.lineTo(r * 0.75, -r * 2.2 + bob); c.lineTo(r * 1.3, -r * 1.35 + bob); c.closePath(); c.fill();
    c.fillStyle = "#6b4526";
    c.fillRect(-r * 0.6, -r * 1.25 + bob, r * 0.5, r * 0.9);
    const pull = Math.max(0, Math.min(1, hit));
    const bx = r * 1.6, by = -r * 0.95 + bob;
    c.strokeStyle = "#7a4f2a";
    c.lineWidth = 2.4 * z;
    c.beginPath(); c.arc(bx - r * 0.35, by, r * 0.95, -1.05, 1.05); c.stroke();
    const tx = bx + Math.cos(-1.05) * r * 0.95 - r * 0.35, ty1 = by + Math.sin(-1.05) * r * 0.95, ty2 = by + Math.sin(1.05) * r * 0.95;
    const hx = bx - r * 0.35 + r * 0.1 - pull * r * 0.9;
    c.strokeStyle = "rgba(240,230,200,0.9)";
    c.lineWidth = 1.1 * z;
    c.beginPath(); c.moveTo(tx, ty1); c.lineTo(hx, by); c.lineTo(tx, ty2); c.stroke();
    if (pull > 0.05) {
      c.strokeStyle = "#7a5230";
      c.lineWidth = 1.8 * z;
      c.beginPath(); c.moveTo(hx, by); c.lineTo(bx + r * 0.8, by); c.stroke();
      c.fillStyle = "#cfd3da";
      c.beginPath(); c.moveTo(bx + r * 1.05, by); c.lineTo(bx + r * 0.75, by - r * 0.15); c.lineTo(bx + r * 0.75, by + r * 0.15); c.closePath(); c.fill();
    }
  } else if (kind === 7) {
    // элита: тёмно-красные латы с золотой отделкой, шлем с гребнем, большой меч; в рывке наклоняется вперёд
    c.fillStyle = "#6a2a24";
    c.beginPath(); c.ellipse(0, -r * 0.7 + bob, r * 0.98, r * 0.66, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#e8c050";
    c.lineWidth = 1.6 * z;
    c.beginPath(); c.ellipse(0, -r * 0.7 + bob, r * 0.98, r * 0.66, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#9aa0a8";
    c.beginPath(); c.ellipse(r * 0.45, -r * 1.05 + bob, r * 0.38, r * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#8c8f98";
    c.beginPath(); c.ellipse(r * 0.8, -r * 1.62 + bob, r * 0.62, r * 0.3, 0, Math.PI, 0); c.fill();
    c.fillRect(r * 0.2, -r * 1.64 + bob, r * 1.2, r * 0.12);
    c.fillStyle = "#c92a2a";
    c.beginPath(); c.moveTo(r * 0.55, -r * 1.9 + bob); c.quadraticCurveTo(r * 0.1, -r * 2.5 + bob, -r * 0.35, -r * 2.0 + bob); c.quadraticCurveTo(r * 0.1, -r * 2.05 + bob, r * 0.85, -r * 1.78 + bob); c.closePath(); c.fill();
    const lunge = Math.max(hit, 0);
    c.strokeStyle = "#e1e5ea";
    c.lineWidth = 3 * z;
    c.beginPath(); c.moveTo(r * 1.1, -r * 0.5 + bob); c.lineTo(r * (2.2 + lunge * 0.6), -r * (1.6 - lunge * 0.9) + bob); c.stroke();
    c.strokeStyle = "#e8c050";
    c.lineWidth = 2.4 * z;
    c.beginPath(); c.moveTo(r * 1.0, -r * 0.62 + bob); c.lineTo(r * 1.3, -r * 0.4 + bob); c.stroke();
  }
  c.restore();
  if (hpFrac < 1) {
    c.fillStyle = "rgba(0,0,0,0.45)";
    c.fillRect(X - 14 * z, Y - 40 * z, 28 * z, 4 * z);
    c.fillStyle = "#e5534b";
    c.fillRect(X - 14 * z, Y - 40 * z, 28 * z * Math.max(0, hpFrac), 4 * z);
  }
}

export type { Rect };
