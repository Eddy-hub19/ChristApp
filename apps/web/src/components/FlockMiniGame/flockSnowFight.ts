/**
 * Режим «Снежки» (5 на 5): рисование поля — ледяные замки из кусочков, ледяные площадки баз, сугробы, бонусы.
 * Земля — общий снежный тайл (flockGround), ёлки-укрытия — обычные «кусты» карты. Всё без кадровых аллокаций, кроме пары путей.
 */
import { TEAM_COLOR, castleOf, type CastleCfg, type Team } from "./flockCastles";

const TAU = Math.PI * 2;
export const SNOWFIGHT_PIECES = 6;

/** Эмодзи и цвет бонусов; порядок = индекс вида в `cm.bn` / `welcome.castle.fight.bonuses` (rapid, speed, triple, shield, heal). */
export const SNOW_BONUS_STYLE: { key: string; glyph: string; color: string }[] = [
  { key: "rapid", glyph: "⚡", color: "#fbbf24" },
  { key: "speed", glyph: "👟", color: "#34d399" },
  { key: "triple", glyph: "❄️", color: "#60a5fa" },
  { key: "shield", glyph: "🛡️", color: "#a78bfa" },
  { key: "heal", glyph: "❤️", color: "#fb7185" },
];

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Одна ледяная «штучка» замка (вид сверху): грани, блик и полоска цвета команды. */
function iceBlock(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, team: Team, seed: number, time: number) {
  const col = TEAM_COLOR[team];
  const x = cx - s / 2;
  const y = cy - s / 2;
  // тень
  ctx.fillStyle = "rgba(60,90,140,0.28)";
  roundRect(ctx, x + s * 0.06, y + s * 0.1, s, s, s * 0.18);
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + s, y + s);
  g.addColorStop(0, "#f4fbff");
  g.addColorStop(0.55, "#bfe3fa");
  g.addColorStop(1, "#7fb8e6");
  ctx.fillStyle = g;
  roundRect(ctx, x, y, s, s, s * 0.18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1.5, s * 0.04);
  ctx.stroke();
  // грани
  ctx.strokeStyle = "rgba(110,160,210,0.55)";
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.18, y + s * 0.18);
  ctx.lineTo(x + s * 0.82, y + s * 0.82);
  ctx.moveTo(x + s * 0.82, y + s * 0.2);
  ctx.lineTo(x + s * 0.55, y + s * 0.5);
  ctx.stroke();
  // полоска команды
  ctx.fillStyle = col.main;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, x + s * 0.14, y + s * 0.8, s * 0.72, s * 0.09, s * 0.04);
  ctx.fill();
  ctx.globalAlpha = 1;
  // мерцающий блик
  const tw = 0.5 + 0.5 * Math.sin(time * 2.2 + seed * 1.7);
  ctx.fillStyle = `rgba(255,255,255,${0.35 + tw * 0.45})`;
  ctx.beginPath();
  ctx.arc(x + s * (0.22 + 0.1 * hash(seed)), y + s * 0.24, s * 0.07, 0, TAU);
  ctx.fill();
}

/** Обломки разрушенной «штучки»: лужица и осколки льда. */
function iceRubble(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, seed: number) {
  ctx.fillStyle = "rgba(120,170,215,0.28)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.05, s * 0.46, s * 0.3, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = hash(seed * 3 + i) * TAU;
    const d = s * (0.1 + hash(seed * 5 + i) * 0.28);
    const sz = s * (0.1 + hash(seed * 7 + i) * 0.1);
    ctx.fillStyle = i % 2 ? "#d7efff" : "#a8d3f2";
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d - sz);
    ctx.lineTo(cx + Math.cos(a) * d + sz * 0.8, cy + Math.sin(a) * d + sz * 0.6);
    ctx.lineTo(cx + Math.cos(a) * d - sz * 0.8, cy + Math.sin(a) * d + sz * 0.6);
    ctx.closePath();
    ctx.fill();
  }
}

/** Ледяной замок команды: центральный шпиль и кольцо из `max` кусочков; уцелело `pieces`, остальные в обломках. */
export function drawIceCastle(ctx: CanvasRenderingContext2D, cfg: CastleCfg, team: Team, pieces: number, max: number, time: number) {
  const k = castleOf(cfg, team);
  const col = TEAM_COLOR[team];
  const R = k.r * 0.46;
  const s = k.r * 0.3;
  // ледяная площадка под замком
  const pad = ctx.createRadialGradient(k.x, k.y, k.r * 0.1, k.x, k.y, k.r * 0.95);
  pad.addColorStop(0, "rgba(214,238,255,0.95)");
  pad.addColorStop(0.7, "rgba(190,226,250,0.55)");
  pad.addColorStop(1, "rgba(190,226,250,0)");
  ctx.fillStyle = pad;
  ctx.beginPath();
  ctx.arc(k.x, k.y, k.r * 0.95, 0, TAU);
  ctx.fill();
  for (let i = 0; i < max; i++) {
    const a = -Math.PI / 2 + (i / max) * TAU;
    const bx = k.x + Math.cos(a) * R;
    const by = k.y + Math.sin(a) * R;
    if (i < pieces) iceBlock(ctx, bx, by, s, team, i + team * 10, time);
    else iceRubble(ctx, bx, by, s, i + team * 10);
  }
  // шпиль: стоит, пока цел хоть один кусочек
  if (pieces > 0) {
    const h = k.r * (0.22 + 0.14 * (pieces / Math.max(1, max)));
    ctx.fillStyle = "rgba(60,90,140,0.25)";
    ctx.beginPath();
    ctx.ellipse(k.x + h * 0.12, k.y + h * 0.18, h * 0.62, h * 0.4, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createLinearGradient(k.x - h * 0.5, k.y - h, k.x + h * 0.5, k.y + h * 0.4);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.6, "#bfe3fa");
    g.addColorStop(1, "#6faee0");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - h * 1.05);
    ctx.lineTo(k.x + h * 0.5, k.y + h * 0.35);
    ctx.lineTo(k.x - h * 0.5, k.y + h * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(2, h * 0.05);
    ctx.stroke();
    // флаг команды
    const sway = Math.sin(time * 3 + team) * h * 0.06;
    ctx.fillStyle = col.main;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - h * 1.05);
    ctx.lineTo(k.x + h * 0.55 + sway, k.y - h * 0.92);
    ctx.lineTo(k.x, k.y - h * 0.78);
    ctx.closePath();
    ctx.fill();
  } else {
    iceRubble(ctx, k.x, k.y, k.r * 0.5, 99 + team);
  }
}

/** Ледяная кромка зоны базы: тонкое кольцо цвета команды. */
function baseRing(ctx: CanvasRenderingContext2D, cfg: CastleCfg, team: Team) {
  const k = castleOf(cfg, team);
  ctx.save();
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = `${TEAM_COLOR[team].main}aa`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(k.x, k.y, k.r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

const drifts = new Map<number, { x: number; y: number; r: number }[]>();
function driftsFor(cfg: CastleCfg) {
  let list = drifts.get(cfg.seed);
  if (!list) {
    list = [];
    for (let i = 0; i < 46; i++) {
      list.push({ x: 120 + hash(cfg.seed + i * 3) * (cfg.world - 240), y: 120 + hash(cfg.seed + i * 3 + 1) * (cfg.world - 240), r: 40 + hash(cfg.seed + i * 3 + 2) * 70 });
    }
    drifts.set(cfg.seed, list);
  }
  return list;
}

/** Поле «Снежков»: сугробы, центральная линия и кольцо, зоны баз и ледяные замки. Бонусы и снежки рисуются отдельно. */
export function drawSnowFightWorld(ctx: CanvasRenderingContext2D, cfg: CastleCfg, hp: [number, number] | undefined, x0: number, x1: number, y0: number, y1: number, time: number) {
  const max = cfg.fight?.pieces ?? SNOWFIGHT_PIECES;
  // сугробы (мягкие светлые пятна с тенью снизу)
  for (const d of driftsFor(cfg)) {
    if (d.x < x0 - d.r || d.x > x1 + d.r || d.y < y0 - d.r || d.y > y1 + d.r) continue;
    ctx.fillStyle = "rgba(120,160,205,0.16)";
    ctx.beginPath();
    ctx.ellipse(d.x + d.r * 0.08, d.y + d.r * 0.12, d.r, d.r * 0.58, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  // центр: линия фронта и кольцо
  const mid = cfg.world / 2;
  ctx.save();
  ctx.strokeStyle = "rgba(96,140,200,0.35)";
  ctx.lineWidth = 6;
  ctx.setLineDash([26, 22]);
  ctx.beginPath();
  ctx.moveTo(0, cfg.world);
  ctx.lineTo(cfg.world, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(mid, mid, 260, 0, TAU);
  ctx.stroke();
  ctx.restore();
  for (const t of [1, 2] as Team[]) {
    const k = castleOf(cfg, t);
    if (k.x < x0 - k.r || k.x > x1 + k.r || k.y < y0 - k.r || k.y > y1 + k.r) continue;
    baseRing(ctx, cfg, t);
    drawIceCastle(ctx, cfg, t, hp?.[t - 1] ?? max, max, time);
  }
}

/** Бонусы на поле: светящийся шар с глифом, покачивается, мигает перед исчезновением. */
export function drawSnowBonuses(ctx: CanvasRenderingContext2D, bonuses: [number, number, number, number, number][] | undefined, elapsedMs: number, time: number, x0: number, x1: number, y0: number, y1: number) {
  if (!bonuses?.length) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [id, x, y, kind, left] of bonuses) {
    if (x < x0 - 60 || x > x1 + 60 || y < y0 - 60 || y > y1 + 60) continue;
    const st = SNOW_BONUS_STYLE[kind] ?? SNOW_BONUS_STYLE[0];
    const ms = left - elapsedMs;
    if (ms < 4000 && Math.floor(time * 5) % 2 === 0) ctx.globalAlpha = 0.45;
    const bob = Math.sin(time * 3 + id) * 4;
    const glow = ctx.createRadialGradient(x, y + bob, 4, x, y + bob, 46);
    glow.addColorStop(0, `${st.color}cc`);
    glow.addColorStop(1, `${st.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + bob, 46, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y + bob, 25, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.font = "26px system-ui, sans-serif";
    ctx.fillStyle = "#000";
    ctx.fillText(st.glyph, x, y + bob + 1);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Мини-карта «Снежков»: ледяной фон и линия фронта; замки и точки игроков рисует общая мини-карта режима. */
export function drawSnowFightMinimap(ctx: CanvasRenderingContext2D, cfg: CastleCfg, size: number) {
  ctx.fillStyle = "#dbeefc";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(96,140,200,0.55)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(size, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  void cfg;
}
