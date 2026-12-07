/**
 * Відмальовка режиму «Замки» поверх звичайної сцени: світ (ріка, декор, зони, замки), кільця й індикатори команд,
 * камені, маркери несучих, стрілки до несучого й до власної бази, мінікарта. Лише кешовані спрайти й прості фігури.
 */
import { TEAM_COLOR, castleOf, decorFor, type Team } from "./flockCastles";
import { drawBaseZone, drawCastle, drawDecor, drawLake, drawLakeMinimap, stoneSprite } from "./flockCastleArt";
import { drawSwampMinimap, drawSwampWorld } from "./flockSwamp";
import { drawTerracesMinimap, drawTerracesWorld, terraceDecor } from "./flockTerraces";
import { SNOW_BONUS_STYLE, drawSnowBonuses, drawSnowFightMinimap, drawSnowFightWorld } from "./flockSnowFight";
import type { FlockModel, RCell } from "./flockModel";

const TAU = Math.PI * 2;
/** Тривалість польоту кинутого каменя (мс); дорівнює teamMode.throwMs на сервері. */
const THROW_FLY_MS = 450;
const teams: Team[] = [1, 2];

/** Ріка, декор, зони баз і замки (під клітинами). */
export function drawCastleWorld(ctx: CanvasRenderingContext2D, m: FlockModel, x0: number, x1: number, y0: number, y1: number, pxPerUnit: number, time: number) {
  const cfg = m.cfg.castle;
  if (!cfg) return;
  if (cfg.kind === "snow") {
    // «Снежки»: сугробы, линия фронта, ледяные замки из кусочков (hp = целые кусочки), бонусы на поле
    drawSnowFightWorld(ctx, cfg, m.castle?.hp, x0, x1, y0, y1, time);
    drawSnowBonuses(ctx, m.castle?.bn, m.castle ? m.localNow - m.castle.t0 : 0, time, x0, x1, y0, y1);
    return;
  }
  if (cfg.kind === "terraces" || cfg.kind === "swamp") {
    // острівні карти: небо чи трясовина, острови, мости (під усім), потім декор на островах
    if (cfg.kind === "swamp") drawSwampWorld(ctx, cfg, x0, x1, y0, y1, time);
    else drawTerracesWorld(ctx, cfg, x0, x1, y0, y1, time);
    drawDecor(ctx, terraceDecor(cfg, m.thorns, m.cfg.radiusK), cfg.seed, cfg.world, x0, x1, y0, y1, pxPerUnit);
  } else {
    drawLake(ctx, cfg, x0, x1, y0, y1, time, pxPerUnit);
    drawDecor(ctx, decorFor(cfg, m.thorns, m.cfg.radiusK), cfg.seed, cfg.world, x0, x1, y0, y1, pxPerUnit);
  }
  const cs = m.castle;
  for (const t of teams) {
    const k = castleOf(cfg, t);
    if (k.x < x0 - k.r || k.x > x1 + k.r || k.y < y0 - k.r || k.y > y1 + k.r) continue;
    drawBaseZone(ctx, cfg, t);
    drawCastle(ctx, cfg, t, cs?.hp[t - 1] ?? m.castle?.hpMax ?? 100, cs?.hpMax ?? 100, cs?.st[t - 1] ?? 0, time, pxPerUnit);
  }
  // камені, що лежать на землі
  if (cs) {
    for (const [id, lx, ly, owner, left, fly, fx, fy] of cs.ls) {
      let x = lx;
      let y = ly;
      let bob = Math.sin(time * 4 + id) * 3;
      const s = 44;
      // кинутий камінь летить дугою від кидальника до місця падіння
      const flyLeft = fly === undefined ? 0 : fly - (m.localNow - cs.t0);
      if (fly !== undefined && fx !== undefined && fy !== undefined && flyLeft > 0) {
        const p = 1 - flyLeft / THROW_FLY_MS;
        x = fx + (lx - fx) * p;
        y = fy + (ly - fy) * p;
        bob = -Math.sin(Math.PI * p) * 70;
      }
      if (x < x0 - 60 || x > x1 + 60 || y < y0 - 60 || y > y1 + 60) continue;
      // повільно блимає, коли скоро повернеться сам
      const lms = left - (m.localNow - cs.t0);
      if (lms < 4000 && Math.floor(time * 5) % 2 === 0) ctx.globalAlpha = 0.45;
      ctx.drawImage(stoneSprite(owner === 2 ? 2 : 1), x - s / 2, y - s / 2 + bob, s, s);
      ctx.globalAlpha = 1;
    }
  }
}

/** «Небесні тераси»: червоне пунктирне кільце навколо своєї клітини, поки вона над порожнечею (чим ближче падіння, тим яскравіше). */
export function drawFallWarning(ctx: CanvasRenderingContext2D, m: FlockModel, scale: number, time: number) {
  const fl = m.castle?.fl ?? 0;
  if (fl <= 0) return;
  for (const c of m.ownCells()) {
    const r = m.radiusOf(c.mass);
    const pulse = 0.55 + 0.45 * Math.sin(time * 12);
    ctx.strokeStyle = `rgba(255,70,50,${0.4 + 0.5 * fl * pulse})`;
    ctx.lineWidth = Math.max(3 / scale, r * 0.12);
    ctx.setLineDash([r * 0.35, r * 0.2]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * (1.3 + 0.2 * fl), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Кільце команди під кожною клітиною (до самих клітин). */
export function drawTeamRings(ctx: CanvasRenderingContext2D, m: FlockModel, cells: RCell[], scale: number) {
  const me = m.cfg.pid;
  for (const c of cells) {
    const t = m.teams.get(c.pid);
    if (!t) continue;
    const r = m.radiusOf(c.mass);
    ctx.strokeStyle = TEAM_COLOR[t].main;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.max(3 / scale, r * 0.16);
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 1.2, 0, TAU);
    ctx.stroke();
    if (c.pid === me) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(1.5 / scale, r * 0.05);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 1.34, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function pointer(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, team: Team, outline: number) {
  ctx.fillStyle = TEAM_COLOR[team].main;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = outline;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 1.1);
  ctx.lineTo(x + s, y - s * 1.1);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

/** Трикутний індикатор команди над клітиною й значок каменя над несучими (видно всім, навіть коли несучий у кущі). */
export function drawTeamMarkers(ctx: CanvasRenderingContext2D, m: FlockModel, cells: RCell[], scale: number, time: number) {
  const cs = m.castle;
  const drawn = new Set<number>();
  for (const c of cells) {
    const t = m.teams.get(c.pid);
    if (!t) continue;
    const r = m.radiusOf(c.mass);
    const s = Math.max(r * 0.45, 7 / scale);
    pointer(ctx, c.x, c.y - r * 1.3, s, t, Math.max(1.2 / scale, s * 0.18));
    drawn.add(c.pid);
  }
  if (!cs) return;
  for (const [pid, x, y, owner] of cs.cr) {
    const cell = m.cells.get(findCellId(m, pid));
    const px = cell ? cell.x : x;
    const py = cell ? cell.y : y;
    const r = cell ? m.radiusOf(cell.mass) : m.cfg.castle ? m.radiusOf(m.cfg.castle.mass) : 24;
    const size = Math.max(r * 1.5, 22 / scale);
    const bob = Math.sin(time * 5 + pid) * size * 0.07;
    ctx.drawImage(stoneSprite(owner === 2 ? 2 : 1), px - size / 2, py - r * 1.3 - size * 1.55 + bob, size, size);
    if (!cell) {
      // несучий у кущі: клітини не видно - лише маркер з кільцем на місці
      const t = (m.teams.get(pid) ?? (owner === 1 ? 2 : 1)) as Team;
      ctx.strokeStyle = TEAM_COLOR[t].main;
      ctx.lineWidth = Math.max(2 / scale, 3);
      ctx.beginPath();
      ctx.arc(px, py, r * 1.25, 0, TAU);
      ctx.stroke();
    }
  }
}

function findCellId(m: FlockModel, pid: number): number {
  for (const c of m.cells.values()) if (c.pid === pid) return c.id;
  return -1;
}

function edgeArrow(ctx: CanvasRenderingContext2D, W: number, H: number, sx: number, sy: number, color: string, label?: CanvasImageSource) {
  const cx = W / 2;
  const cy = H / 2;
  const ang = Math.atan2(sy - cy, sx - cx);
  const pad = 46;
  const k = Math.min((W / 2 - pad) / Math.max(1e-6, Math.abs(Math.cos(ang))), (H / 2 - pad - 40) / Math.max(1e-6, Math.abs(Math.sin(ang))));
  const x = cx + Math.cos(ang) * k;
  const y = cy + Math.sin(ang) * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -10);
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  if (label) ctx.drawImage(label, x - 13 - Math.cos(ang) * 22, y - 13 - Math.sin(ang) * 22, 26, 26);
}

/** Екранні стрілки: до несучих камінь за межами екрана й (коли я несу) до своєї бази. */
export function drawCastleScreenArrows(ctx: CanvasRenderingContext2D, m: FlockModel, W: number, H: number, scale: number, time: number) {
  const cs = m.castle;
  const cfg = m.cfg.castle;
  if (!cs || !cfg) return;
  const toScreen = (x: number, y: number) => [W / 2 + (x - m.camX) * scale, H / 2 + (y - m.camY) * scale] as const;
  for (const [pid, x, y, owner] of cs.cr) {
    const [sx, sy] = toScreen(x, y);
    if (sx > 20 && sx < W - 20 && sy > 60 && sy < H - 20) continue;
    const t = (m.teams.get(pid) ?? (owner === 1 ? 2 : 1)) as Team;
    edgeArrow(ctx, W, H, sx, sy, TEAM_COLOR[t].main, stoneSprite(owner === 2 ? 2 : 1));
  }
  if (m.carryingStone()) {
    const own = m.ownCells()[0];
    if (!own) return;
    const home = castleOf(cfg, cfg.team);
    const [sx, sy] = toScreen(own.x, own.y);
    const [hx, hy] = toScreen(home.x, home.y);
    const dist = Math.hypot(hx - sx, hy - sy);
    const r = m.radiusOf(own.mass) * scale;
    if (dist < home.r * scale * 0.9) return; // уже на базі
    const ang = Math.atan2(hy - sy, hx - sx);
    const off = r * 1.9 + 14 + Math.sin(time * 6) * 3;
    ctx.save();
    ctx.translate(sx + Math.cos(ang) * off, sy + Math.sin(ang) * off);
    ctx.rotate(ang);
    ctx.fillStyle = TEAM_COLOR[cfg.team].main;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

/** Мінікарта режиму: ріка, мости, замки, союзники, несучі камені, лежачі камені, я. */
export function drawCastleMinimap(ctx: CanvasRenderingContext2D, m: FlockModel, size: number) {
  const cfg = m.cfg.castle;
  if (!cfg) return;
  const k = size / cfg.world;
  if (cfg.kind === "snow") drawSnowFightMinimap(ctx, cfg, size);
  else if (cfg.kind === "terraces") drawTerracesMinimap(ctx, cfg, size);
  else if (cfg.kind === "swamp") drawSwampMinimap(ctx, cfg, size);
  else drawLakeMinimap(ctx, cfg, size);
  const cs = m.castle;
  for (const t of teams) {
    const c = castleOf(cfg, t);
    const hp = cs?.hp[t - 1] ?? 1;
    const s = 11;
    ctx.fillStyle = hp > 0 ? TEAM_COLOR[t].main : "#555";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.rect(c.x * k - s / 2, c.y * k - s / 2, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillRect(c.x * k - s / 2, c.y * k - s / 2 - 2, s, 2);
  }
  if (cs) {
    ctx.fillStyle = TEAM_COLOR[cfg.team].light;
    for (const [, x, y] of cs.al) {
      ctx.beginPath();
      ctx.arc(x * k, y * k, 2.2, 0, TAU);
      ctx.fill();
    }
    for (const [, x, y, kind] of cs.bn ?? []) {
      ctx.fillStyle = SNOW_BONUS_STYLE[kind]?.color ?? "#fbbf24";
      ctx.beginPath();
      ctx.arc(x * k, y * k, 2.6, 0, TAU);
      ctx.fill();
    }
    for (const [, x, y, owner] of cs.ls) ctx.drawImage(stoneSprite(owner === 2 ? 2 : 1), x * k - 4, y * k - 4, 8, 8);
    for (const [pid, x, y, owner] of cs.cr) {
      const t = (m.teams.get(pid) ?? (owner === 1 ? 2 : 1)) as Team;
      ctx.fillStyle = TEAM_COLOR[t].main;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x * k, y * k, 3.6, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(stoneSprite(owner === 2 ? 2 : 1), x * k - 5, y * k - 14, 10, 10);
    }
  }
}

// ---------------------------------------------------------------------------
// Ніки над гравцями й ботами: кешовані спрайти за парою «нік + команда», без створення щокадру
// ---------------------------------------------------------------------------

const NAME_COLOR: Record<Team, string> = { 1: "#7db4ff", 2: "#ff8a8a" };
const NAME_OWN = "#ffe27a";
/** Ім'я не малюємо, якщо клітина на екрані менша за стільки px (дуже далеко). */
const NAME_MIN_CELL_PX = 7;
const NAME_FONT_PX = 13;
const nameCache = new Map<string, { cv: HTMLCanvasElement; px: number }>();

function teamNameSprite(text: string, team: Team, own: boolean, fontPx: number) {
  const px = Math.max(8, Math.round(fontPx / 2) * 2);
  const key = `${text}|${team}|${own ? 1 : 0}|${px}`;
  const hit = nameCache.get(key);
  if (hit) return hit;
  if (nameCache.size > 300) nameCache.clear();
  const font = `800 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const cv = document.createElement("canvas");
  const probe = cv.getContext("2d");
  let w = px * 2;
  if (probe) {
    probe.font = font;
    w = probe.measureText(text).width;
  }
  const pad = Math.ceil(px * 0.3);
  cv.width = Math.ceil(w + pad * 2);
  cv.height = Math.ceil(px * 1.4 + pad * 2);
  const c = cv.getContext("2d");
  if (c) {
    c.font = font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const cx = cv.width / 2;
    const cy = cv.height / 2;
    c.lineWidth = px * 0.3;
    c.strokeStyle = "rgba(8,12,22,0.95)";
    c.strokeText(text, cx, cy);
    c.fillStyle = own ? NAME_OWN : NAME_COLOR[team];
    c.fillText(text, cx, cy);
  }
  const spr = { cv, px };
  nameCache.set(key, spr);
  return spr;
}

/**
 * Ніки над гравцями (колір за командою, свій - золотий і трохи більший). Не малюємо для далеких клітин (приховані кущами
 * серверу не приходять); при щільності залишаємо найближчих до камери, інші, що налізли б, пропускаємо. Над несучим камінь -
 * ім'я вище значка каменя.
 */
export function drawTeamNames(ctx: CanvasRenderingContext2D, m: FlockModel, cells: RCell[], scale: number, dpr: number) {
  const me = m.cfg.pid;
  const carriers = new Set<number>();
  for (const r of m.castle?.cr ?? []) carriers.add(r[0]);
  const order = cells
    .filter((c) => m.teams.has(c.pid) && m.radiusOf(c.mass) * scale >= NAME_MIN_CELL_PX)
    .sort((a, b) => (a.pid === me ? -1 : b.pid === me ? 1 : Math.hypot(a.x - m.camX, a.y - m.camY) - Math.hypot(b.x - m.camX, b.y - m.camY)));
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const seen = new Set<number>();
  for (const c of order) {
    if (seen.has(c.pid)) continue;
    const meta = m.players.get(c.pid);
    const team = m.teams.get(c.pid);
    if (!meta || !team) continue;
    seen.add(c.pid);
    const own = c.pid === me;
    const r = m.radiusOf(c.mass);
    const size = (own ? NAME_FONT_PX * 1.15 : NAME_FONT_PX) / scale;
    const spr = teamNameSprite(meta.name, team, own, size * scale * dpr);
    const f = size / spr.px;
    const w = spr.cv.width * f;
    const h = spr.cv.height * f;
    const ptr = Math.max(r * 0.45, 7 / scale) * 1.1;
    const stone = carriers.has(c.pid) ? Math.max(r * 1.5, 22 / scale) * 1.55 : 0;
    const bottom = c.y - r * 1.3 - Math.max(ptr, stone) - 2 / scale;
    const box = { x0: c.x - w / 2, x1: c.x + w / 2, y0: bottom - h, y1: bottom };
    if (!own && placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0)) continue;
    placed.push(box);
    ctx.drawImage(spr.cv, box.x0, box.y0, w, h);
  }
}
