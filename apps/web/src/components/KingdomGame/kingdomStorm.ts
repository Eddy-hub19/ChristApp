/** Шторм главы 11 на палубе: точки работ (зеркало `STORM.spots` сервера) и их метки на корабле. */
import { deckToWorld } from "./kingdomMap";
import type { StormView } from "./kingdomWorld";

export const STORM_SPOTS: readonly (readonly [number, number])[] = [[-30, 60], [32, 200], [-34, 290], [28, 400], [24, 186], [-30, 130], [30, 100]];
export const STORM_REACH = 46;
export const STORM_REEF_MS = 12_000;
/** Виды задач: течь, парус, груз. */
export const STORM_KINDS = ["leak", "sail", "cargo"] as const;

/** Часть корабля по расстоянию от кормы - чтобы сказать игроку, куда идти. */
export const stormWhere = (spot: number) => (STORM_SPOTS[spot][1] < 150 ? "stern" : STORM_SPOTS[spot][1] < 300 ? "mid" : "bow");

export function drawStormMarks(
  c: CanvasRenderingContext2D,
  scr: (x: number, y: number) => { X: number; Y: number },
  z: number,
  storm: StormView,
  nav: { x: number; y: number; h: number },
  now: number,
) {
  for (const t of storm.tasks) {
    const [v, u] = STORM_SPOTS[t.spot];
    const { X, Y } = scr(...deckToWorld(nav.x, nav.y, nav.h, v, u));
    const pulse = (now / 800) % 1;
    c.strokeStyle = `rgba(255,211,77,${1 - pulse})`;
    c.lineWidth = 3 * z;
    c.beginPath();
    c.ellipse(X, Y, (14 + pulse * 24) * z, (7 + pulse * 12) * z, 0, 0, Math.PI * 2);
    c.stroke();
    if (t.kind === 0) {
      // течь: лужа и бьющая вода
      c.fillStyle = "rgba(90,180,230,0.8)";
      c.beginPath();
      c.ellipse(X, Y, 15 * z, 7 * z, 0, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 3; i++) {
        const k = (now / 500 + i / 3) % 1;
        c.fillRect(X + (i - 1) * 6 * z, Y - k * 22 * z, 2.5 * z, 5 * z);
      }
    }
    // значок над местом и готовность
    const top = Y - (44 + Math.sin(now / 200 + t.spot) * 4) * z;
    c.fillStyle = "rgba(24,34,40,0.92)";
    c.beginPath();
    c.arc(X, top, 14 * z, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ffd34d";
    c.lineWidth = 3 * z;
    c.beginPath();
    c.arc(X, top, 14 * z, -Math.PI / 2, -Math.PI / 2 + (Math.max(t.pct, 4) / 100) * Math.PI * 2);
    c.stroke();
    c.font = `${Math.round(14 * z)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff";
    c.fillText(t.kind === 0 ? "💧" : t.kind === 1 ? "⛵" : "📦", X, top + z);
  }
  c.textBaseline = "alphabetic";
}
