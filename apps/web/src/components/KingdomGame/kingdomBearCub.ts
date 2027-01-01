/**
 * Медвежата главы 23 (cave mob kind 4): выходят из пещеры перед большим медведем. Рисуем в экранных координатах (X, Y - точка на земле).
 * Состояния с сервера: mode 0 - идёт или ждёт, 1 - замах (CUB_WINDUP_MS); укус приходит событием `Cv` (`biteAt`).
 */
import { ISO_X, ISO_Y } from "./kingdomMap";
import type { CaveMobView } from "./kingdomWorld";

export const CUB_KIND = 4;
const CUB_WINDUP_MS = 450;
/** Радиус красной метки под замахом, в единицах мира (радиус тела 18 плюс лапа). */
const CUB_REACH = 34;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

function paw(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  ell(c, x1 + w * 0.15, y1, w * 0.62, w * 0.4, col);
}

export function drawBearCub(c: CanvasRenderingContext2D, X: number, Y: number, z: number, m: CaveMobView, now: number) {
  const u = 13 * z;
  const moving = Math.hypot(m.tx - m.x, m.ty - m.y) > 1.5;
  const hurt = now - m.hitAt < 140;
  // замах: встаёт на задние лапы; укус: короткий выпад вперёд
  const wind = m.mode === 1 ? clamp01((now - (m.windAt ?? now)) / CUB_WINDUP_MS) : 0;
  const bite = clamp01((now - m.biteAt) / 220);
  const lunge = bite < 1 ? Math.sin(bite * Math.PI) : 0;
  // появление из пещеры: вырастает и отряхивается
  const born = clamp01((now - (m.bornAt ?? 0)) / 420);
  const face = Math.cos(m.ang) - Math.sin(m.ang) >= 0 ? 1 : -1;
  const fur = hurt ? "#f0d0ba" : "#8a6040";
  const furD = hurt ? "#dcb098" : "#66452d";
  const furL = "#b68a60";

  c.save();
  c.translate(X, Y);
  ell(c, 0, 2 * z, u * 1.45, u * 0.5, "rgba(15,20,12,0.28)");
  if (wind > 0) {
    const rx = CUB_REACH * ISO_X * Math.SQRT2 * z;
    const ry = CUB_REACH * ISO_Y * Math.SQRT2 * z;
    ell(c, 0, 0, rx, ry, "rgba(229,83,75,0.16)");
    ell(c, 0, 0, rx * wind, ry * wind, "rgba(229,83,75,0.3)");
    c.strokeStyle = "rgba(255,120,100,0.9)";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.stroke();
  }
  if (born < 1) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ell(c, Math.cos(a) * u * 1.8 * born, Math.sin(a) * u * 0.8 * born - 3 * z, u * 0.45 * (1 - born), u * 0.32 * (1 - born), "#cdbb94");
    }
  }
  const grow = born < 1 ? 0.45 + 0.55 * born + 0.12 * Math.sin(born * Math.PI) : 1;
  c.scale(face * grow, grow);
  const step = m.walk / 9;
  const hop = moving ? Math.abs(Math.sin(step)) * 2.6 * z : Math.sin(now / 520 + m.id) * 0.6 * z;
  c.translate(lunge * u * 0.8, -hop);

  const sw = moving ? Math.sin(step) * 0.34 * u : 0;
  paw(c, -0.65 * u, -0.6 * u, -0.65 * u - sw, -0.05 * u, 0.48 * u, furD);
  ell(c, -1.1 * u, -0.95 * u, 0.2 * u, 0.2 * u, furD);
  // корпус и голова поворачиваются вокруг бёдер при замахе
  c.save();
  c.translate(-0.6 * u, -0.65 * u);
  c.rotate(-wind * 0.8);
  c.translate(0.6 * u, 0.65 * u);
  paw(c, 0.5 * u, -0.65 * u, 0.5 * u + sw + wind * 0.5 * u, -0.05 * u - wind * 0.5 * u, 0.44 * u, furD);
  ell(c, -0.1 * u, -0.85 * u, 1.05 * u, 0.74 * u, fur);
  ell(c, 0.05 * u, -0.65 * u, 0.72 * u, 0.4 * u, furL);
  // большая голова с круглыми ушами
  const hx = 0.85 * u;
  const hy = -1.4 * u + (moving ? Math.sin(step * 2) * 0.05 * u : 0);
  ell(c, hx - 0.38 * u, hy - 0.52 * u, 0.25 * u, 0.25 * u, furD);
  ell(c, hx + 0.3 * u, hy - 0.55 * u, 0.25 * u, 0.25 * u, fur);
  ell(c, hx + 0.3 * u, hy - 0.55 * u, 0.12 * u, 0.12 * u, "#d09a78");
  ell(c, hx, hy, 0.66 * u, 0.58 * u, fur);
  ell(c, hx + 0.4 * u, hy + 0.17 * u, 0.36 * u, 0.26 * u, "#d4ae80");
  ell(c, hx + 0.68 * u, hy + 0.08 * u, 0.12 * u, 0.09 * u, "#1c1410");
  if (wind > 0 || lunge > 0) ell(c, hx + 0.47 * u, hy + 0.34 * u, 0.17 * u, 0.1 * u, "#8a2b2b");
  ell(c, hx + 0.18 * u, hy - 0.1 * u, 0.09 * u, 0.11 * u, "#1c1410");
  ell(c, hx + 0.21 * u, hy - 0.14 * u, 0.03 * u, 0.03 * u, "#ffffff");
  // брови хмурятся на замахе
  if (wind > 0) paw(c, hx + 0.02 * u, hy - 0.34 * u, hx + 0.3 * u, hy - 0.22 * u, 0.07 * u, "#2a1c12");
  paw(c, 0.35 * u, -0.6 * u, 0.35 * u - sw + wind * 0.75 * u + lunge * 0.4 * u, -0.05 * u - wind * 0.7 * u, 0.48 * u, fur);
  c.restore();
  paw(c, -0.25 * u, -0.55 * u, -0.25 * u + sw, -0.02 * u, 0.5 * u, fur);
  c.restore();

  // полоска здоровья - только у раненого
  const max = m.maxHp ?? m.hp;
  if (m.hp < max) {
    const w = 26 * z;
    const top = Y - 34 * z;
    c.fillStyle = "rgba(20,14,10,0.7)";
    c.fillRect(X - w / 2 - z, top - z, w + 2 * z, 5 * z);
    c.fillStyle = "#e5534b";
    c.fillRect(X - w / 2, top, w * clamp01(m.hp / max), 3 * z);
  }
}
