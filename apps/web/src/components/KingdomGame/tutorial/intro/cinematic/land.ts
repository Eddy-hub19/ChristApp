/** Остров в кадре: запечённые слои плюс всё живое - река, водопад, деревья, дым, птицы. Общий для всех кадров. */
import { KY, KZ, glow, mix } from "./iso";
import { FALL, RIVER, type IslandArt } from "./island";
import type { View } from "./sea";
import { chimneyAt, HOUSE, PIER } from "./structures";

/** Где остров относительно начала плавания: далеко за краем кадра. */
export const ISLE = { x: 2050, y: -1180 };
/** Где судно останавливается у причала. */
export const BERTH = { x: ISLE.x + PIER.endX - 128, y: ISLE.y + PIER.endY + 92, heading: -0.55 };

export interface Item {
  y: number;
  draw: () => void;
}

export interface Extra {
  /** Детальный участок вокруг деревни и насколько он уже проявлен. */
  patch?: IslandArt;
  alpha?: number;
  /** То, что лежит на земле под персонажами. */
  ground?: () => void;
  items?: readonly Item[];
}

export function drawLand(c: CanvasRenderingContext2D, art: IslandArt, view: View, time: number, calm: number, extra?: Extra) {
  const ox = ISLE.x, oy = ISLE.y * KY;
  const { rect } = art;
  if (ox + rect.x > view.x1 || ox + rect.x + rect.w < view.x0 || oy + rect.y > view.y1 || oy + rect.y + rect.h < view.y0) return;
  c.save();
  c.translate(ox, oy);
  const breathe = Math.sin(time * 1.5) * calm;
  const patch = extra?.patch;
  const near = patch ? (extra?.alpha ?? 1) : 0;
  const layer = (a: IslandArt, alpha: number, foam: number) => {
    const r = a.rect;
    c.globalAlpha = alpha;
    c.drawImage(a.map, r.x, r.y, r.w, r.h);
    c.globalAlpha = foam * (0.55 + breathe * 0.4);
    c.drawImage(a.foam[0], r.x, r.y + breathe * 1.5, r.w, r.h);
    c.globalAlpha = foam * (0.5 - breathe * 0.4);
    c.drawImage(a.foam[1], r.x, r.y - breathe * 3, r.w, r.h);
    c.globalAlpha = 1;
  };
  layer(art, 1, 1 - near);
  // вблизи поверх ложится тот же участок в высоком разрешении
  if (patch && near > 0) layer(patch, near, near);

  const at = (x: number, y: number): [number, number] => [x, y * KY - Math.max(0, art.heightAt(x, y)) * KZ];
  // блики бегут по реке к морю
  c.strokeStyle = "rgba(235,255,255,0.75)";
  c.lineWidth = 3;
  c.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const t = ((i / 34 + time * 0.05) % 1) * (RIVER.length - 1);
    const s = Math.floor(t), f = t - s;
    const x = mix(RIVER[s][0], RIVER[s + 1][0], f) + Math.sin(i * 5) * 7, y = mix(RIVER[s][1], RIVER[s + 1][1], f);
    if (y > FALL.y0 - 8 && y < FALL.y1 + 8) continue;
    const a = at(x, y), b = at(x + (RIVER[s + 1][0] - RIVER[s][0]) * 0.07, y + (RIVER[s + 1][1] - RIVER[s][1]) * 0.07);
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  }
  // водопад и водяная пыль под ним
  const top = at(FALL.x, FALL.y0)[1], bottom = at(FALL.x, FALL.y1)[1];
  const sheet = c.createLinearGradient(0, top, 0, bottom);
  sheet.addColorStop(0, "rgba(150,226,240,0.95)");
  sheet.addColorStop(1, "rgba(240,255,255,0.95)");
  c.fillStyle = sheet;
  c.beginPath();
  c.moveTo(FALL.x - 26, top);
  c.quadraticCurveTo(FALL.x, top - 8, FALL.x + 26, top);
  c.lineTo(FALL.x + 40, bottom);
  c.quadraticCurveTo(FALL.x, bottom + 12, FALL.x - 40, bottom);
  c.fill();
  for (let i = 0; i < 26; i++) {
    const t = (i * 0.37 + time * 1.1) % 1;
    const x = FALL.x + ((i % 13) - 6) * (4 + t * 2);
    c.strokeStyle = `rgba(255,255,255,${0.9 - t * 0.3})`;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(x, mix(top, bottom, t));
    c.lineTo(x, mix(top, bottom, Math.min(1, t + 0.24)));
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const t = (i / 12 + time * 0.4) % 1;
    glow(c, FALL.x + ((i % 7) - 3) * 14, bottom + 4 - t * 30, 14 + t * 24, "245,255,255", 0.85 * (1 - t));
  }
  extra?.ground?.();
  // деревья на берегу качаются от ветра; персонажи встают между ними по глубине
  const inPatch = (x: number, y: number) => !!patch && near > 0.5 && x >= patch.rect.x && x <= patch.rect.x + patch.rect.w && y * KY >= patch.rect.y && y * KY <= patch.rect.y + patch.rect.h;
  const items: Item[] = [...(extra?.items ?? [])];
  for (const [list, close] of [[art.live, false], [patch?.live ?? [], true]] as const) {
    for (const tree of list) {
      if (close ? near <= 0.5 : inPatch(tree.x, tree.y)) continue;
      items.push({
        y: tree.y,
        draw: () => {
          const s = tree.sprite;
          c.save();
          c.translate(tree.x, tree.y * KY - tree.h * KZ);
          c.transform(1, 0, (Math.sin(time * 1.4 + tree.phase + tree.x * 0.01) * 0.045 + 0.01) * calm, 1, 0, 0);
          c.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h);
          c.restore();
        },
      });
    }
  }
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
  // дым из трубы: дед уже дома и ждёт
  const [sx, sy] = chimneyAt(Math.max(0, art.heightAt(HOUSE.x, HOUSE.y)));
  for (let i = 0; i < 7; i++) {
    const t = (i / 7 + time * 0.16) % 1;
    glow(c, sx + t * t * 70 + Math.sin(t * 6 + i) * 6, sy - t * 120, 10 + t * 26, "248,244,236", 0.75 * (1 - t));
  }
  // мягкая тень облаков и стаи птиц над горой
  for (let i = 0; i < 2; i++) glow(c, ((time * 34 + i * 1500) % 3200) - 1600, -90 + i * 260, 330, "20,50,90", 0.2);
  c.strokeStyle = "rgba(38,50,70,0.85)";
  c.lineWidth = 3.4;
  for (let i = 0; i < 11; i++) {
    const a = time * 0.32 + i * 0.19 + (i > 5 ? 3 : 0);
    const x = 380 + Math.cos(a) * (250 + i * 9), y = -560 + Math.sin(a) * 70 + (i % 4) * 12;
    const lift = Math.sin(time * 8 + i) * 5;
    c.beginPath();
    c.moveTo(x - 10, y - lift);
    c.quadraticCurveTo(x - 4, y - 5, x, y);
    c.quadraticCurveTo(x + 4, y - 5, x + 10, y - lift);
    c.stroke();
  }
  c.restore();
}
