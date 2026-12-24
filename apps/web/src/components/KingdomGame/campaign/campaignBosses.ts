/**
 * Миниатюры сюжетных противников на карте. Рисуются теми же функциями, что и в игре (волки, медведи, король лисиц, каменные стражи,
 * хранитель храма): статичная «стойка», без боя. Побеждённый противник получает зелёную отметку победы, у текущей главы - красное
 * свечение угрозы. Закрытая глава противника не показывает (без спойлеров).
 */
import { drawCreatureCached } from "../../FlockMiniGame/flockSprites";
import { SKINS } from "../../FlockMiniGame/flockSkins";
import { drawBear, drawGuardian, drawKing } from "../kingdomBeast";
import { drawAncientGuard } from "../kingdomAncient";
import type { BeastView, CaveMobView } from "../kingdomWorld";
import type { BossKind } from "./campaignConfig";

const WOLF_SKIN = Math.max(0, SKINS.findIndex((s) => s.kind === "wolf"));
const WOLF_R = 26;

const beast = (type: 0 | 1 | 2 | 3, ang: number): BeastView => ({
  id: type,
  type,
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  hp: 1,
  maxHp: 1,
  phase: 1,
  ang,
  engaged: false,
  atk: null,
  hitAt: -1e9,
  phaseAt: 0,
  bornAt: 0,
  dyingAt: 0,
  walk: 0,
});

const guard = (kind: number): CaveMobView => ({ id: kind, kind, x: 0, y: 0, tx: 0, ty: 0, hp: 1, ang: 0.6, mode: 0, hitAt: -1e9, biteAt: -1e9, swoopAt: -1e9, walk: 0 });

const GUARD_BIG = guard(2);
const GUARD_SMALL = guard(3);
const BEARS = { bear: beast(0, 0.9), caveBear: beast(2, 0.9), foxKing: beast(1, 0.9), guardian: beast(3, 0.9) };

/** Высота миниатюры над точкой (для значка победы), в единицах мира. */
export const BOSS_BADGE_LIFT: Record<BossKind, number> = { wolfLeader: 58, alpha: 62, bear: 82, foxKing: 90, caveBear: 86, ancientGuard: 74, guardian: 150 };

export interface BossPaint {
  kind: BossKind;
  X: number;
  Y: number;
  z: number;
  now: number;
  /** dpr для кэша существ. */
  dpr: number;
  /** Побеждён: рисуем с отметкой; иначе - живой, с красным свечением. */
  defeated: boolean;
  /** Зелёный значок победы над фигурой (в подземных сценах; на общей карте победа видна в панели подглавы). По умолчанию включён. */
  badge?: boolean;
}

/** Нарисовать миниатюру противника. Масштаб чуть меньше игрового, чтобы сцена читалась. */
export function drawBossMini(c: CanvasRenderingContext2D, p: BossPaint) {
  const { kind, X, Y, now, dpr, defeated } = p;
  const z = p.z * 0.9;
  const breathe = 1 + 0.015 * Math.sin(now / 520);
  if (!defeated) {
    // угроза: пульсирующее красное кольцо на земле
    c.save();
    c.translate(X, Y);
    c.scale(1, 0.5);
    c.strokeStyle = `rgba(255,90,70,${0.35 + 0.2 * Math.sin(now / 380)})`;
    c.lineWidth = 3 * p.z;
    c.beginPath();
    c.arc(0, 0, 70 * p.z, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  c.save();
  if (defeated) c.globalAlpha = 0.9;
  switch (kind) {
    case "wolfLeader":
    case "alpha": {
      const r = (kind === "alpha" ? WOLF_R * 1.7 : WOLF_R * 1.9) * z * breathe;
      c.fillStyle = "rgba(15,20,12,0.28)";
      c.beginPath();
      c.ellipse(X, Y + r * 0.15, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
      c.fill();
      c.translate(X, Y);
      c.scale(1, 0.86);
      drawCreatureCached(c, WOLF_SKIN, 0, 0, r, 2.4, 0, 1, 1, dpr, now / 1000);
      break;
    }
    case "bear":
      drawBear(c, X, Y, z, BEARS.bear, now);
      break;
    case "caveBear":
      drawBear(c, X, Y, z, BEARS.caveBear, now, true);
      break;
    case "foxKing":
      drawKing(c, X, Y, z, BEARS.foxKing, now);
      break;
    case "guardian":
      drawGuardian(c, X, Y, z, BEARS.guardian, now);
      break;
    case "ancientGuard":
      drawAncientGuard(c, X - 26 * z, Y + 4 * z, z, GUARD_BIG, now);
      drawAncientGuard(c, X + 22 * z, Y + 10 * z, z, GUARD_SMALL, now);
      break;
  }
  c.restore();
  if (defeated && p.badge !== false) badge(c, X, Y - BOSS_BADGE_LIFT[kind] * p.z, p.z);
}

/** Зелёный значок победы с галочкой. */
function badge(c: CanvasRenderingContext2D, X: number, Y: number, z: number) {
  const r = Math.max(7, 13 * Math.min(1.6, Math.max(0.55, z)));
  c.save();
  c.fillStyle = "#2f9f55";
  c.strokeStyle = "#e9ffe9";
  c.lineWidth = Math.max(1.5, r * 0.18);
  c.shadowColor = "rgba(0,0,0,0.4)";
  c.shadowBlur = r * 0.5;
  c.beginPath();
  c.arc(X, Y, r, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  c.stroke();
  c.strokeStyle = "#fff";
  c.lineWidth = Math.max(2, r * 0.26);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(X - r * 0.42, Y + r * 0.02);
  c.lineTo(X - r * 0.1, Y + r * 0.34);
  c.lineTo(X + r * 0.46, Y - r * 0.3);
  c.stroke();
  c.restore();
}
