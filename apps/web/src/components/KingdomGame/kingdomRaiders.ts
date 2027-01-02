/**
 * Пираты-еноты в открытом море (подэтап 5.5-5.6): разбор строки `Jq`, доступные действия и метки боя поверх мира.
 * Сам пиратский корабль - тот же игровой корабль в тёмной окраске (его строит рендерер), палуба с той же локальной геометрией.
 */
import { deckToWorld, SHIP } from "./kingdomMap";
import { badge, drawRaccoon, flame } from "./kingdomPirateArt";
import { STORM_REACH, STORM_SPOTS } from "./kingdomStorm";

/** Зеркало чисел `PIRATES` сервера, нужных для кнопок. */
export const PIRATES = { flameRange: 520, raidDist: 150 + SHIP.len / 2, introMs: 11_000, flames: { w: 3, l: 3 }, batch: 10, max: 200 } as const;
const STALE_MS = 700;

export interface FoeView {
  id: number;
  captain: boolean;
  v: number;
  u: number;
  hp: number;
  max: number;
  winding: boolean;
}

export interface PirateView {
  /** 0 на море, 1 наши на их палубе, 2 еноты на нашей. */
  mode: number;
  x: number;
  y: number;
  h: number;
  fire: number;
  leaks: { spot: number; pct: number }[];
  foes: FoeView[];
  tied: number;
  boarders: { slot: number; v: number; u: number }[];
  at: number;
}

export function parsePirates(e: readonly unknown[], now: number): PirateView {
  let i = 1;
  const next = () => Number(e[i++]) || 0;
  const mode = next();
  const x = next();
  const y = next();
  const h = next() / 1000;
  const fire = next();
  const leaks = Array.from({ length: next() }, () => ({ spot: next(), pct: next() }));
  const foes = Array.from({ length: next() }, () => {
    const [id, kind, v, u, hp, max, winding] = [next(), next(), next(), next(), next(), next(), next()];
    return { id, captain: kind === 1, v, u, hp, max, winding: winding === 1 };
  });
  const tied = next();
  const boarders = Array.from({ length: next() }, () => ({ slot: next(), v: next(), u: next() }));
  return { mode, x, y, h, fire, leaks, foes, tied, boarders, at: now };
}

type Scr = (x: number, y: number) => { X: number; Y: number };

/** Состояние боя комнаты: последняя строка сервера и сглаженное положение пиратского корабля. */
export class PirateScene {
  row: PirateView | null = null;
  pos = { x: 0, y: 0, h: 0 };
  /** Когда начался перехват (локально): пока идёт катсцена, стрелять и лезть нельзя. */
  introAt = -1e9;
  private hits = new Map<number, number>();
  private arrows: { x: number; y: number; at: number }[] = [];
  private poofs: { x: number; y: number; at: number }[] = [];
  private lastAt = 0;

  live(now: number): PirateView | null {
    return this.row && now - this.row.at < STALE_MS ? this.row : null;
  }

  set(next: PirateView) {
    if (!this.live(next.at)) this.pos = { x: next.x, y: next.y, h: next.h };
    this.row = next;
  }

  clear() {
    this.row = null;
    this.arrows = [];
    this.poofs = [];
    this.hits.clear();
  }

  /** Плавное положение между строками (раз в 100 мс). */
  step(now: number) {
    const r = this.live(now);
    const k = Math.min(1, (now - this.lastAt) / 120);
    this.lastAt = now;
    if (!r) return;
    this.pos.x += (r.x - this.pos.x) * k;
    this.pos.y += (r.y - this.pos.y) * k;
    this.pos.h += Math.atan2(Math.sin(r.h - this.pos.h), Math.cos(r.h - this.pos.h)) * k;
  }

  boarder(slot: number, now: number) {
    return this.live(now)?.boarders.find((b) => b.slot === slot) ?? null;
  }

  isTied(slot: number, now: number): boolean {
    return (((this.live(now)?.tied ?? 0) >> slot) & 1) === 1;
  }

  hit(id: number, now: number) {
    this.hits.set(id, now);
  }

  gone(id: number, now: number, ship: { x: number; y: number; h: number }) {
    const r = this.row;
    const f = r?.foes.find((q) => q.id === id);
    if (!r || !f) return;
    const deck = r.mode === 1 ? this.pos : ship;
    const [x, y] = deckToWorld(deck.x, deck.y, deck.h, f.v, f.u);
    this.poofs.push({ x, y, at: now });
  }

  /** Огненная стрела летит от нашей овечки к пиратскому борту. */
  arrow(x: number, y: number, now: number) {
    this.arrows.push({ x, y, at: now });
  }

  /** Енот на палубе: тело, замах и сердечки. `lift` - высота палубы на экране. */
  drawFoe(c: CanvasRenderingContext2D, scr: Scr, z: number, now: number, id: number, deck: { x: number; y: number; h: number }, lift: number) {
    const f = this.live(now)?.foes.find((q) => q.id === id);
    if (!f) return;
    const p = scr(...deckToWorld(deck.x, deck.y, deck.h, f.v, f.u));
    const y = p.Y - lift * z;
    const r = (f.captain ? 21 : 14) * z;
    const hurt = now - (this.hits.get(id) ?? -1e9) < 160;
    if (f.winding) {
      c.strokeStyle = "rgba(255,80,60,0.9)";
      c.fillStyle = "rgba(255,80,60,0.18)";
      c.lineWidth = 2 * z;
      c.beginPath();
      // капитан бьёт по площади
      c.ellipse(p.X, y, (f.captain ? 75 : 40) * z, (f.captain ? 38 : 20) * z, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    const bounce = f.winding ? -4 * z : Math.abs(Math.sin(now / 140 + id)) * -2.5 * z;
    drawRaccoon(c, p.X + (hurt ? Math.sin(now / 18) * 3 * z : 0), y + bounce, r, { captain: f.captain, face: id % 2 ? 1 : -1, time: now / 1000 });
    const w = (f.captain ? 48 : 30) * z;
    const top = y - r * (f.captain ? 2.9 : 2.4);
    c.fillStyle = "rgba(20,14,12,0.8)";
    c.fillRect(p.X - w / 2 - 1, top - 1, w + 2, 5 * z + 2);
    c.fillStyle = hurt ? "#fff" : "#e0526c";
    c.fillRect(p.X - w / 2, top, (w * f.hp) / Math.max(1, f.max), 5 * z);
    if (f.winding) {
      c.font = `900 ${Math.round(18 * z)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.fillStyle = "#ffd75e";
      c.fillText("!", p.X, top - 5 * z);
    }
  }

  /** Поверх мира: пожар и флаг на пиратском корабле, летящие стрелы, облачка. `deck` - высота палубы. */
  drawOver(c: CanvasRenderingContext2D, scr: Scr, z: number, now: number, ship: { x: number; y: number }, fire: number, deck: number) {
    const time = now / 1000;
    const p = scr(ship.x, ship.y);
    for (let i = 0; i < Math.ceil(fire / 14); i++) {
      const q = scr(ship.x + (((i * 53) % 70) - 35), ship.y - 190 + ((i * 131) % 380));
      flame(c, q.X, q.Y - (deck + ((i * 37) % 60)) * z, 11 * z, time, i * 3);
    }
    this.arrows = this.arrows.filter((a) => now - a.at < 500);
    for (const a of this.arrows) {
      const k = (now - a.at) / 500;
      const from = scr(a.x, a.y);
      const x = from.X + (p.X - from.X) * k;
      const y = from.Y - deck * z + (p.Y - from.Y) * k - Math.sin(Math.PI * k) * 70 * z;
      flame(c, x, y, 7 * z, time, 2);
    }
    this.poofs = this.poofs.filter((q) => now - q.at < 500);
    for (const q of this.poofs) {
      const k = (now - q.at) / 500;
      const s = scr(q.x, q.y);
      c.fillStyle = `rgba(235,238,242,${0.8 * (1 - k)})`;
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(s.X + Math.cos(i) * 24 * k * z, s.Y - (deck + 14) * z + Math.sin(i * 2) * 18 * k * z, (9 - 5 * k) * z, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  /** Флаг с мордой енота над пиратским кораблём. */
  static flag(c: CanvasRenderingContext2D, x: number, y: number, z: number, now: number) {
    const wave = Math.sin(now / 180) * 3 * z;
    c.fillStyle = "#15171b";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 46 * z, y + 4 * z + wave);
    c.lineTo(x + 38 * z, y + 16 * z + wave);
    c.lineTo(x + 46 * z, y + 28 * z + wave);
    c.lineTo(x, y + 24 * z);
    c.fill();
    badge(c, x + 20 * z, y + 13 * z + wave * 0.5, 8 * z);
  }

  /** Шкала пожара пиратов и число пробоин у нас - сверху по центру. */
  static status(c: CanvasRenderingContext2D, w: number, fire: number, leaks: number) {
    const width = Math.min(240, w * 0.45);
    const x = w / 2 - width / 2;
    c.fillStyle = "rgba(6,20,30,0.75)";
    c.fillRect(x - 2, 94, width + 4, 12);
    c.fillStyle = "#ff8a3a";
    c.fillRect(x, 96, (width * Math.min(100, fire)) / 100, 8);
    c.font = "15px system-ui, sans-serif";
    c.textBaseline = "middle";
    c.textAlign = "right";
    c.fillStyle = "#fff";
    c.fillText("🏴‍☠️🔥", x - 8, 100);
    if (leaks > 0) {
      c.textAlign = "left";
      c.fillText("💧".repeat(leaks), x + width + 8, 100);
    }
    c.textBaseline = "alphabetic";
  }
}

/** Верёвки на связанной овечке. */
export function drawTied(c: CanvasRenderingContext2D, x: number, ground: number, z: number) {
  c.strokeStyle = "#cfa968";
  c.lineWidth = 2.6 * z;
  for (const [dy, rx] of [[9, 15], [15, 17], [21, 14]]) {
    c.beginPath();
    c.ellipse(x, ground - dy * z, rx * z, 4 * z, 0.08, 0, Math.PI * 2);
    c.stroke();
  }
}

export type PirateAction = "patch" | "flame" | "raid" | "retreat" | "strike";

interface Me {
  slot: number;
  deck: boolean;
  lv: number;
  lu: number;
  boat: number;
  boatId: number;
  x: number;
  y: number;
  hasBow: boolean;
}

/** Действия своей овечки в пиратском бою (те же условия, что у сервера). */
export function pirateActions(s: PirateScene, now: number, me: Me, ship: { x: number; y: number }, flames: number, dinghyId: number): PirateAction[] {
  const r = s.live(now);
  if (!r || s.isTied(me.slot, now)) return [];
  if (s.boarder(me.slot, now)) return ["strike", "retreat"];
  const out: PirateAction[] = [];
  const intro = now - s.introAt < PIRATES.introMs;
  if (me.boat > 0) {
    if (me.boatId === dinghyId && r.mode !== 2 && !intro && Math.hypot(me.x - r.x, me.y - r.y) <= PIRATES.raidDist) out.push("raid");
    return out;
  }
  if (!me.deck) return out;
  if (r.mode === 2) out.push("strike");
  if (r.leaks.some((l) => Math.hypot(me.lv - STORM_SPOTS[l.spot][0], me.lu - STORM_SPOTS[l.spot][1]) <= STORM_REACH)) out.push("patch");
  if (r.mode === 0 && !intro && me.hasBow && flames > 0 && Math.hypot(ship.x - r.x, ship.y - r.y) <= PIRATES.flameRange) out.push("flame");
  return out;
}

/** Зеркало `TROPHY` сервера: дальности буксира и перехода между кораблями. */
export const TROPHY = { towRange: 700, cross: 280, boat: 380 } as const;

export interface TrophyView {
  /** Середина корпуса. */
  x: number;
  y: number;
  h: number;
  towed: boolean;
  home: boolean;
  /** Слот рулевого или -1. */
  helm: number;
  anchored: boolean;
  sails: boolean;
  crew: { slot: number; v: number; u: number }[];
}

/** `[x, y, курс*1000, на буксире, дома, рулевой+1, якорь %, паруса %, ход*10, (слот, v, u)...]` начиная с `from`. */
export function parseTrophy(e: readonly unknown[], from = 0): TrophyView {
  const n = (i: number) => Number(e[from + i]) || 0;
  const crew: TrophyView["crew"] = [];
  for (let i = from + 9; i + 2 < e.length; i += 3) crew.push({ slot: n(i - from), v: n(i - from + 1), u: n(i - from + 2) });
  return { x: n(0), y: n(1), h: n(2) / 1000, towed: n(3) === 1, home: n(4) === 1, helm: n(5) - 1, anchored: n(6) >= 50, sails: n(7) >= 50, crew };
}

export type TrophyAction = "man" | "leave" | "helm" | "unhelm" | "sail" | "anchor" | "tow" | "untow";

/** Действия с трофейным кораблём (те же условия, что у сервера). */
export function trophyActions(t: TrophyView | null, me: Me, ship: { x: number; y: number }, dinghy: { x: number; y: number } | null, dinghyId: number): TrophyAction[] {
  if (!t) return [];
  if (t.crew.some((c) => c.slot === me.slot)) {
    const out: TrophyAction[] = [t.helm === me.slot ? "unhelm" : "helm"];
    if (!t.home && !t.towed) out.push("sail", "anchor");
    const byShip = Math.hypot(ship.x - t.x, ship.y - t.y) <= TROPHY.cross;
    if (byShip || (dinghy && Math.hypot(dinghy.x - t.x, dinghy.y - t.y) <= TROPHY.boat)) out.push("leave");
    return out;
  }
  const near = Math.hypot(ship.x - t.x, ship.y - t.y);
  if (me.boat > 0) return me.boatId === dinghyId && Math.hypot(me.x - t.x, me.y - t.y) <= TROPHY.boat ? ["man"] : [];
  if (!me.deck) return [];
  const out: TrophyAction[] = [];
  if (near <= TROPHY.cross) out.push("man");
  if (t.towed) out.push("untow");
  else if (!t.home && t.helm < 0 && near <= TROPHY.towRange) out.push("tow");
  return out;
}

/** Канат буксира: от нашей кормы к носу трофея, чуть провисает. */
export function drawTowRope(c: CanvasRenderingContext2D, from: { X: number; Y: number }, to: { X: number; Y: number }, z: number) {
  c.strokeStyle = "#cfa968";
  c.lineWidth = 3 * z;
  c.beginPath();
  c.moveTo(from.X, from.Y);
  c.quadraticCurveTo((from.X + to.X) / 2, Math.max(from.Y, to.Y) + 26 * z, to.X, to.Y);
  c.stroke();
}
