/**
 * Набор для оформления сюжетных зон (блоки 3+): тема (цвета, декор, особые метки) -> `ZoneArt`. Общий каталог меток по виду точки (сундук, рычаг,
 * надпись, дверь, алтарь, факел, флаг, стол, свиток, ящик, следы...) избавляет новые зоны от копирования кода: тема задаёт только то, что у неё своё.
 */
import { rng, type InteriorDef, type Rect } from "./kingdomMap";
import { ell, flame, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import type { MineLight } from "./kingdomMine";
import type { KingdomWorld } from "./kingdomWorld";
import type { ZoneArt } from "./kingdomZoneArt";

export type PFn = (x: number, y: number) => { X: number; Y: number };
export const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 1, terr: -1, margin, draw });

/** Аргументы особой метки темы. */
export interface MarkerArgs {
  c: CanvasRenderingContext2D;
  P: PFn;
  z: number;
  now: number;
  x: number;
  y: number;
  id: number;
  seen: boolean;
  /** Цвет состояния: золотой - ещё не осмотрено, бирюзовый - осмотрено. */
  col: string;
}

export interface Theme {
  /** Верх и низ фона. */
  bg: readonly [string, string];
  /** Внешний и внутренний ободок участков. */
  rim: readonly [string, string];
  /** Цвет пола участка. */
  floor: (s: number) => string;
  /** Дорожка по центру участка (цвет или null). */
  strip?: (s: number) => string | null;
  /** Точки на полу: цвет крапинок. */
  speck: string;
  /** Глубина тьмы. */
  dark: (world: KingdomWorld, def: InteriorDef) => number;
  /** Декор участка (деревья, камыш, лампы). */
  decor: (def: InteriorDef, s: number, r: Rect, rnd: () => number) => Piece[];
  /** Особые метки по виду точки (иначе - общий каталог). */
  markers?: Record<string, (a: MarkerArgs) => void>;
  /** Фигурки у точек: вид точки -> куски (кролики, жабы...). */
  figures?: (kind: string, x: number, y: number, id: number) => Piece[];
  /** Свет: лампы по участкам и особые источники. */
  lights: (world: KingdomWorld, def: InteriorDef) => MineLight[];
  /** Волны на фоне (вода). */
  waves?: string;
}

const WOODC = { l: "#8a5a34", r: "#6b4526", t: "#a8743f", line: "rgba(40,24,10,0.3)" };
const STONEC = { l: "#6a6f78", r: "#4a4e55", t: "#8a8f98", line: "rgba(10,10,14,0.35)" };

/** Общий каталог меток: true - вид нарисован. */
export function genericMarker(kind: string, a: MarkerArgs): boolean {
  const { c, P, z, now, x, y, id, seen, col } = a;
  const p = P(x, y);
  switch (kind) {
    case "chest":
    case "gift":
      prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 19, WOODC);
      prism(c, P, z, x - 22, y - 15, x + 22, y + (seen ? -8 : 15), seen ? 29 : 19, 6, { l: "#6a4a2a", r: "#4a321c", t: kind === "gift" ? "#e8c050" : "#8a643a", line: "#000" });
      return true;
    case "lever":
    case "vent":
      post(c, P, z, x, y, 0, 32, 3, WOOD);
      c.strokeStyle = col;
      c.lineWidth = 4 * z;
      c.beginPath();
      c.moveTo(p.X, p.Y - 30 * z);
      c.lineTo(p.X + (seen ? 14 : -14) * z, p.Y - 50 * z);
      c.stroke();
      return true;
    case "lore":
    case "tablet":
    case "journal":
    case "petition":
    case "pact":
      prism(c, P, z, x - 12, y - 8, x + 12, y + 8, 0, 4, { l: "#e8dcb8", r: "#c8b890", t: "#f4ecd0", line: "#000" });
      return true;
    case "stele":
    case "rune": {
      prism(c, P, z, x - 12, y - 8, x + 12, y + 8, 0, 44, STONEC, 2);
      c.fillStyle = col;
      c.fillRect(p.X - 3 * z, p.Y - 36 * z, 6 * z, 10 * z);
      return true;
    }
    case "door":
    case "gate":
      prism(c, P, z, x - 24, y - 6, x + 24, y + 6, 0, 66, WOODC, 3);
      c.fillStyle = col;
      c.beginPath();
      c.arc(p.X + 12 * z, p.Y - 28 * z, 2.5 * z, 0, Math.PI * 2);
      c.fill();
      return true;
    case "altar":
    case "seal":
    case "pedestal":
      prism(c, P, z, x - 18, y - 14, x + 18, y + 14, 0, 26, STONEC, 1);
      ell(c, p.X, p.Y - 30 * z, 9 * z, 4 * z, seen ? "#74dbc6" : "#f8ba62");
      return true;
    case "torch":
    case "lantern":
    case "lamp":
      post(c, P, z, x, y, 0, 46, 3, WOOD);
      if (seen || kind !== "torch") flame(c, p.X, p.Y - 46 * z, z, now, id, 1.5);
      return true;
    case "flag":
    case "banner":
      post(c, P, z, x, y, 0, 70, 2.5, WOOD);
      poly(c, [{ X: p.X, Y: p.Y - 70 * z }, { X: p.X + 34 * z, Y: p.Y - 62 * z + Math.sin(now / 250 + id) * 3 * z }, { X: p.X, Y: p.Y - 48 * z }], seen ? "#74dbc6" : "#e5483d");
      return true;
    case "table":
    case "feast":
      prism(c, P, z, x - 50, y - 18, x + 50, y + 18, 0, 24, WOODC, 1);
      if (kind === "feast") for (let i = -2; i <= 2; i++) ell(c, p.X + i * 16 * z, p.Y - 28 * z, 6 * z, 4 * z, i % 2 ? "#e8832a" : "#d8c070");
      return true;
    case "crate":
      prism(c, P, z, x - 16, y - 12, x + 16, y + 12, 0, 20, WOODC, 1);
      return true;
    case "tracks":
    case "clue":
      for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 10 * z, p.Y + (i % 2 ? 3 : -3) * z, 3.4 * z, 2 * z, "rgba(50,34,18,0.7)");
      if (seen) ell(c, p.X, p.Y - 5 * z, 8 * z, 3 * z, "#74dbc6");
      return true;
    case "bed":
    case "plant": {
      prism(c, P, z, x - 28, y - 20, x + 28, y + 20, 0, 8, { l: "#4a3622", r: "#33241a", t: "#5a432a", line: "#000" });
      for (let i = -1; i <= 1; i++) {
        c.strokeStyle = "#4fa03a";
        c.lineWidth = 2 * z;
        c.beginPath();
        c.moveTo(p.X + i * 12 * z, p.Y - 8 * z);
        c.lineTo(p.X + i * 12 * z, p.Y - 26 * z);
        c.stroke();
        ell(c, p.X + i * 12 * z, p.Y - 28 * z, 5 * z, 5 * z, seen ? "#74dbc6" : "#d8e8ff");
      }
      return true;
    }
    case "nest":
    case "mound":
      ell(c, p.X, p.Y, 36 * z, 13 * z, "#3a4a22");
      ell(c, p.X, p.Y - 7 * z, 27 * z, 12 * z, "#6a8a34");
      for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 12 * z, p.Y - 15 * z, 5 * z, 4 * z, "#c8e070");
      return true;
    case "statue": {
      prism(c, P, z, x - 14, y - 14, x + 14, y + 14, 0, 18, STONEC, 1);
      ell(c, p.X, p.Y - 36 * z, 10 * z, 16 * z, "#8a8f98");
      ell(c, p.X, p.Y - 56 * z, 7 * z, 7 * z, "#9a9fa8");
      return true;
    }
    case "stage":
      prism(c, P, z, x - 56, y - 30, x + 56, y + 30, 0, 14, WOODC, 2);
      return true;
    default:
      return false;
  }
}

function openRects(world: KingdomWorld, def: InteriorDef): { r: Rect; s: number }[] {
  const out: { r: Rect; s: number }[] = [];
  for (const s of def.sections) if (world.zoneOpen(def.id, s.id)) for (const r of s.walk) out.push({ r, s: s.id });
  return out;
}

/** Собирает оформление зоны по теме. */
export function themedArt(theme: Theme): ZoneArt {
  const cache = new Map<string, Piece[]>();
  return {
    floor(c, P, z, world, def, now, W, H) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, theme.bg[0]);
      g.addColorStop(1, theme.bg[1]);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      if (theme.waves) {
        c.strokeStyle = theme.waves;
        c.lineWidth = Math.max(1, z);
        const step = 46 * z;
        c.beginPath();
        for (let y = (now / 90) % step; y < H; y += step) {
          for (let x = ((y * 1.7) % 120) - 120; x < W; x += 120 * z) {
            const dy = Math.sin(now / 600 + x * 0.02 + y * 0.03) * 3 * z;
            c.moveTo(x, y + dy);
            c.lineTo(x + 38 * z, y + dy);
          }
        }
        c.stroke();
      }
      const rects = openRects(world, def);
      const quad = (r: Rect, e: number, fill: string) => poly(c, [P(r.x0 - e, r.y0 - e), P(r.x1 + e, r.y0 - e), P(r.x1 + e, r.y1 + e), P(r.x0 - e, r.y1 + e)], fill);
      for (const { r } of rects) quad(r, 16, theme.rim[0]);
      for (const { r } of rects) quad(r, 8, theme.rim[1]);
      for (const { r, s } of rects) quad(r, 0, theme.floor(s));
      for (const { r, s } of rects) {
        const strip = theme.strip?.(s);
        if (strip) quad({ x0: r.x0, y0: r.y0 + 90, x1: r.x1, y1: r.y1 - 90 }, 0, strip);
        const rnd = rng(Math.round(r.x0 * 5 + r.y0));
        const n = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 2400);
        c.fillStyle = theme.speck;
        for (let i = 0; i < n; i++) {
          const q = P(r.x0 + rnd() * (r.x1 - r.x0), r.y0 + rnd() * (r.y1 - r.y0));
          c.beginPath();
          c.ellipse(q.X, q.Y, (3 + rnd() * 6) * z, (1.5 + rnd() * 2.5) * z, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
    pieces(world, def) {
      const [open, seen] = world.zones[def.id] ?? [1, 0];
      const key = `${open}:${seen}`;
      const hit = cache.get(key);
      if (hit) return hit;
      const sees = (id: number) => ((seen >> id) & 1) === 1;
      const out: Piece[] = [];
      for (const s of def.sections) {
        if (!((open >> s.id) & 1)) continue;
        const r = s.walk[0];
        out.push(...theme.decor(def, s.id, r, rng(s.id * 31 + def.id * 7 + 5)));
      }
      for (const pt of def.points) {
        if (!((open >> pt.section) & 1)) continue;
        const seenPt = sees(pt.id);
        const custom = theme.markers?.[pt.kind];
        out.push(
          mk(pt.x, pt.y, 120, ({ c, P, z, now }) => {
            const p = P(pt.x, pt.y);
            const pulse = 0.5 + 0.5 * Math.sin(now / 420 + pt.x);
            if (!seenPt) {
              c.fillStyle = `rgba(248,210,110,${0.14 + pulse * 0.14})`;
              c.beginPath();
              c.ellipse(p.X, p.Y, 26 * z, 10 * z, 0, 0, Math.PI * 2);
              c.fill();
            }
            const args: MarkerArgs = { c, P, z, now, x: pt.x, y: pt.y, id: pt.id, seen: seenPt, col: seenPt ? "#74dbc6" : "#f8ba62" };
            if (custom) custom(args);
            else if (!genericMarker(pt.kind, args)) {
              // неизвестный вид: светящийся камень-метка
              ell(c, p.X, p.Y - 6 * z, 9 * z, 6 * z, args.col);
            }
          }),
        );
        out.push(...(theme.figures?.(pt.kind, pt.x, pt.y, pt.id) ?? []));
      }
      out.sort((a, b) => a.d - b.d);
      cache.set(key, out);
      return out;
    },
    lights: theme.lights,
    dark: theme.dark,
    ground: theme.floor,
  };
}
