/**
 * Названия территорий: парящая подпись над каждым открытым островом и крупная надпись, когда овечка на него заходит.
 * Всё рисуется на холсте игры; своих слушателей и таймеров нет.
 */
import { TERRITORIES, insideRects } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

export type PlaceLang = "ru" | "ua" | "en";
type Names = Record<PlaceLang, string>;
const L = (ru: string, ua: string, en: string): Names => ({ ru, ua, en });

/** По id территории. Те же названия, что в переводах (kingdom.territories): своих не придумывать, это проверяет тест. */
export const PLACE_NAMES: readonly Names[] = [
  L("Родной остров", "Рідний острів", "Home island"),
  L("Лесной остров", "Лісовий острів", "Forest island"),
  L("Плодородные земли", "Родючі землі", "Fertile lands"),
  L("Каменная долина", "Кам’яна долина", "Stone valley"),
  L("Фруктовый остров", "Фруктовий острів", "Fruit island"),
  L("Тёмный лес", "Темний ліс", "Dark forest"),
  L("Проклятая земля", "Проклята земля", "Cursed land"),
  L("Лисий остров", "Лисячий острів", "Fox Island"),
  L("Густой лес", "Густий ліс", "Dense Forest"),
  L("Лисья крепость", "Лисяча фортеця", "Fox Fortress"),
  L("Горный остров", "Гірський острів", "Mountain Island"),
  L("Королевство курочек", "Королівство курочок", "Chicken Kingdom"),
  L("Древний остров", "Давній острів", "Ancient Island"),
  L("Бухта", "Затока", "The Bay"),
];

/** Сколько видна надпись при входе, мс. */
export const BANNER_MS = 3200;

/** Территория, на которой стоит точка; на мостах и в воде - null. */
export function placeAt(x: number, y: number): number | null {
  const t = TERRITORIES.find((q) => insideRects(x, y, [q.rect]));
  return t ? t.id : null;
}

const langFromPath = (): PlaceLang => {
  const seg = typeof location === "undefined" ? "" : location.pathname.split("/")[1];
  return seg === "ua" || seg === "en" ? seg : "ru";
};

/** Последняя объявленная территория: уход на мост и обратно повторно не объявляется. */
const seen = new WeakMap<KingdomWorld, { id: number; at: number }>();

type Proj = (x: number, y: number) => { X: number; Y: number };

function label(c: CanvasRenderingContext2D, text: string, X: number, Y: number, size: number, alpha: number) {
  c.globalAlpha = alpha;
  c.font = `800 ${size}px system-ui, sans-serif`;
  const w = c.measureText(text).width + size * 1.6;
  const h = size * 1.75;
  c.beginPath();
  c.roundRect(X - w / 2, Y - h / 2, w, h, h / 2);
  c.fillStyle = "rgba(20, 32, 40, 0.72)";
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = "rgba(255, 210, 90, 0.85)";
  c.stroke();
  c.fillStyle = "#fff3cf";
  c.fillText(text, X, Y + 1);
}

export function drawPlaces(c: CanvasRenderingContext2D, world: KingdomWorld, now: number, P: Proj, z: number, W: number, H: number, lang: PlaceLang = langFromPath()) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";

  // парящие подписи - над северным углом острова
  const size = Math.round(Math.max(11, Math.min(14, 12 * z)));
  for (const t of TERRITORIES) {
    if (!world.territoryOpen(t.id)) continue;
    const { X, Y } = P(t.rect.x0, t.rect.y0);
    const y = Y - 46 * z + Math.sin(now / 900 + t.id) * 4 * z;
    if (X < -200 || X > W + 200 || y < -40 || y > H + 40) continue;
    label(c, PLACE_NAMES[t.id][lang], X, y, size, 0.95);
  }

  const me = world.me;
  const here = me ? placeAt(me.x, me.y) : null;
  let cur = seen.get(world);
  if (here !== null && cur?.id !== here) {
    cur = { id: here, at: now };
    seen.set(world, cur);
  }
  const age = cur ? now - cur.at : BANNER_MS;
  if (cur && age < BANNER_MS) {
    const alpha = Math.min(1, age / 250, (BANNER_MS - age) / 600);
    let big = Math.round(Math.max(16, Math.min(22, W / 30)));
    c.font = `800 ${big}px system-ui, sans-serif`;
    const wide = c.measureText(PLACE_NAMES[cur.id][lang]).width + big * 1.6;
    if (wide > W - 24) big = Math.floor((big * (W - 24)) / wide);
    label(c, PLACE_NAMES[cur.id][lang], W / 2, H * 0.22, big, Math.max(0, alpha));
  }
  c.restore();
}
