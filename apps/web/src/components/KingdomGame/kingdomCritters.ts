/**
 * Противники сюжетных зон (блоки 3+): рисуются поверх «крысиной» механики сервера (вид 0), оформление зависит от зоны:
 * 4 - берёговой краб, 5 - плесневик нор. Новые зоны добавляют свой вид в `SKINS`.
 */
import { interiorAt } from "./kingdomMap";
import { ell } from "./kingdomFort";
import type { CaveMobView } from "./kingdomWorld";

type Skin = (c: CanvasRenderingContext2D, u: number, z: number, m: CaveMobView, now: number, hurt: boolean, bite: number) => void;

const crab: Skin = (c, u, z, m, now, hurt, bite) => {
  const run = Math.sin(m.walk * 0.45);
  const shell = hurt ? "#ffd2c0" : "#d1553a";
  const dark = hurt ? "#e8a898" : "#9b3524";
  c.strokeStyle = dark;
  c.lineWidth = 2.2 * z;
  c.lineCap = "round";
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const ph = Math.sin(m.walk * 0.45 + i * 1.7 + (s > 0 ? Math.PI : 0)) * 0.22 * u;
      c.beginPath();
      c.moveTo(s * u * 0.5, -u * 0.35 + i * u * 0.12);
      c.lineTo(s * u * 1.2, -u * 0.1 + i * u * 0.18 + ph);
      c.stroke();
    }
  }
  ell(c, 0, -u * 0.5, u * 0.95, u * 0.6, shell);
  ell(c, 0, -u * 0.62, u * 0.6, u * 0.28, "rgba(255,255,255,0.22)");
  // клешни: при укусе смыкаются вперёд
  const open = 0.5 + 0.5 * Math.sin(now / 160 + m.id) - bite * 0.5;
  for (const s of [-1, 1]) {
    ell(c, s * u * 1.05, -u * (0.95 + run * 0.05), u * 0.42, u * 0.3, shell);
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(s * u * 1.3, -u * 1.0);
    c.lineTo(s * u * (1.7 + open * 0.15), -u * (1.25 + open * 0.2));
    c.lineTo(s * u * 1.6, -u * 0.85);
    c.closePath();
    c.fill();
  }
  ell(c, -u * 0.25, -u * 1.05, u * 0.1, u * 0.14, "#111");
  ell(c, u * 0.25, -u * 1.05, u * 0.1, u * 0.14, "#111");
};

const mold: Skin = (c, u, z, m, now, hurt, bite) => {
  const sq = 1 + Math.sin(m.walk * 0.3) * 0.08 + bite * 0.12;
  const body = hurt ? "#e8f2b8" : "#7a9a3a";
  const deep = hurt ? "#c8d898" : "#4f6b24";
  ell(c, 0, -u * 0.55, u * 1.0 * sq, u * 0.62 / sq, deep);
  ell(c, 0, -u * 0.62, u * 0.88 * sq, u * 0.52 / sq, body);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + m.id;
    ell(c, Math.cos(a) * u * 0.5, -u * 0.7 + Math.sin(a) * u * 0.18, u * 0.14, u * 0.14, "#c8e070");
  }
  ell(c, -u * 0.28, -u * 0.8, u * 0.14, u * 0.18, "#fff6c0");
  ell(c, u * 0.28, -u * 0.8, u * 0.14, u * 0.18, "#fff6c0");
  ell(c, -u * 0.26, -u * 0.78, u * 0.06, u * 0.08, "#1b2a08");
  ell(c, u * 0.3, -u * 0.78, u * 0.06, u * 0.08, "#1b2a08");
  // споры поднимаются вверх
  c.fillStyle = "rgba(200,230,120,0.5)";
  for (let i = 0; i < 3; i++) {
    const t = ((now / 900 + i / 3 + m.id * 0.37) % 1);
    c.beginPath();
    c.arc(Math.sin(i * 2 + m.id) * u * 0.6, -u * 1.0 - t * u * 1.2, (1 - t) * 2.4 * z, 0, Math.PI * 2);
    c.fill();
  }
};

const leech: Skin = (c, u, z, m, now, hurt, bite) => {
  const body = hurt ? "#f0b8b0" : "#3a2a2e";
  const wave = Math.sin(m.walk * 0.4);
  c.strokeStyle = body;
  c.lineWidth = u * 0.7;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-u * 1.3, -u * 0.35);
  c.quadraticCurveTo(-u * 0.5, -u * (0.8 + wave * 0.3), u * 0.3, -u * 0.4);
  c.quadraticCurveTo(u * 0.8, -u * 0.2, u * (1.0 + bite * 0.3), -u * 0.5);
  c.stroke();
  ell(c, u * (1.1 + bite * 0.3), -u * 0.52, u * 0.38, u * 0.3, "#5a2a34");
  ell(c, u * 1.2, -u * 0.62, u * 0.07, u * 0.07, "#ff5040");
  ell(c, u * 0.3, -u * 0.5, u * 0.5, u * 0.12, "rgba(120,30,40,0.5)");
  void now;
  void z;
};

/** Эхо стражей и Хранитель (зона 7): призрачный каменный страж; с большим здоровьем (босс) рисуется огромным, обросшим мхом. */
const warden: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  const s = big ? 2.3 : 1;
  const stone = hurt ? "#f4e8d8" : big ? "#4a5a48" : "#6a7f96";
  const dark = hurt ? "#d8c8b8" : big ? "#2f3b2e" : "#46586c";
  const sway = Math.sin(m.walk * 0.25) * 0.08;
  c.scale(s, s);
  c.rotate(sway);
  ell(c, 0, -u * 0.9, u * 0.95, u * 1.0, dark);
  ell(c, 0, -u * 1.0, u * 0.8, u * 0.85, stone);
  ell(c, 0, -u * 1.95, u * 0.5, u * 0.45, stone);
  const glow = 0.6 + 0.3 * Math.sin(now / 300 + m.id);
  c.fillStyle = big ? `rgba(255,120,60,${glow})` : `rgba(140,230,255,${glow})`;
  c.fillRect(-u * 0.3, -u * 2.0, u * 0.18, u * 0.1);
  c.fillRect(u * 0.12, -u * 2.0, u * 0.18, u * 0.1);
  if (big) {
    c.strokeStyle = "#5a8a3a";
    c.lineWidth = 2 * z;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * u * 0.3, -u * 1.5);
      c.quadraticCurveTo(i * u * 0.5, -u * 2.5, i * u * 0.35, -u * 2.9 + Math.sin(now / 500 + i) * u * 0.1);
      c.stroke();
    }
  }
  ell(c, u * (0.9 + bite * 0.5), -u * 1.1, u * 0.35, u * 0.25, dark);
};

const eel: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.2 : 1, big ? 2.2 : 1);
  c.strokeStyle = hurt ? "#e8f0f8" : big ? "#2a4a6a" : "#3a5a4a";
  c.lineCap = "round";
  c.lineWidth = u * 0.8;
  c.beginPath();
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const px = -u * 1.6 + t * u * 3;
    const py = -u * 0.6 + Math.sin(m.walk * 0.3 + t * 5) * u * 0.35 * (1 - t * 0.4);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.stroke();
  ell(c, u * (1.5 + bite * 0.4), -u * 0.6, u * 0.45, u * 0.3, hurt ? "#fff" : "#4a7a5a");
  ell(c, u * 1.6, -u * 0.7, u * 0.07, u * 0.07, "#ffe040");
  void now;
  void z;
};

const scorpion: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.3 : 1, big ? 2.3 : 1);
  const body = hurt ? "#ffe0c0" : big ? "#7a3a1a" : "#a8682a";
  c.strokeStyle = body;
  c.lineCap = "round";
  c.lineWidth = 2 * z;
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * u * 0.4, -u * 0.4);
    c.lineTo(s * u * 1.0, -u * 0.1 + Math.sin(m.walk * 0.5 + i + s) * u * 0.1 + i * u * 0.12);
    c.stroke();
  }
  ell(c, 0, -u * 0.5, u * 0.8, u * 0.5, body);
  ell(c, u * 0.9, -u * 0.6, u * 0.3, u * 0.25, body);
  // хвост с жалом
  c.lineWidth = 4 * z;
  c.beginPath();
  c.moveTo(-u * 0.7, -u * 0.5);
  c.quadraticCurveTo(-u * 1.6, -u * 1.0, -u * (0.9 - bite * 0.6), -u * (1.7 - bite * 0.3));
  c.stroke();
  ell(c, -u * (0.9 - bite * 0.6), -u * (1.7 - bite * 0.3), u * 0.16, u * 0.16, "#e8e040");
  void now;
};

const mummy: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.2 : 1, big ? 2.2 : 1);
  const wrap = hurt ? "#fff6e0" : "#d8cca8";
  const sw = Math.sin(m.walk * 0.3) * u * 0.1;
  ell(c, 0, -u * 0.8, u * 0.7, u * 0.9, wrap);
  ell(c, u * 0.1 + sw, -u * 1.8, u * 0.45, u * 0.45, wrap);
  c.strokeStyle = "rgba(90,70,40,0.5)";
  c.lineWidth = z;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-u * 0.6, -u * (0.3 + i * 0.35));
    c.lineTo(u * 0.6, -u * (0.5 + i * 0.35));
    c.stroke();
  }
  c.fillStyle = big ? "#ffcc40" : "#ff6a40";
  c.fillRect(-u * 0.05 + sw, -u * 1.9, u * 0.15, u * 0.1);
  c.fillRect(u * 0.25 + sw, -u * 1.9, u * 0.15, u * 0.1);
  ell(c, u * (0.8 + bite * 0.4), -u * 1.0, u * 0.25, u * 0.2, wrap);
  void now;
};

const wolf: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.2 : 1, big ? 2.2 : 1);
  const body = big ? (hurt ? "#ffffff" : "#cfeaff") : hurt ? "#ffffff" : "#aab6c4";
  const sw = Math.sin(m.walk * 0.4) * u * 0.12;
  ell(c, 0, -u * 0.7, u * 1.0, u * 0.5, body);
  ell(c, u * (0.9 + bite * 0.3), -u * 0.95, u * 0.42, u * 0.32, body);
  ell(c, -u * 0.55 + sw, -u * 0.15, u * 0.16, u * 0.35, body);
  ell(c, u * 0.5 - sw, -u * 0.15, u * 0.16, u * 0.35, body);
  c.fillStyle = big ? "#7fd6ff" : "#ffdf60";
  c.fillRect(u * 1.0, -u * 1.1, u * 0.12, u * 0.1);
  void now;
};

const golem: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.3 : 1, big ? 2.3 : 1);
  const rock = hurt ? "#ffe0c0" : big ? "#5a3a30" : "#6e6460";
  const sw = Math.sin(m.walk * 0.25) * u * 0.1;
  ell(c, 0, -u * 0.9, u * 0.85, u * 1.0, rock);
  ell(c, u * 0.1, -u * 2.0, u * 0.5, u * 0.45, rock);
  ell(c, -u * 0.95 + sw, -u * 0.8, u * 0.28, u * 0.6, rock);
  ell(c, u * (0.95 + bite * 0.4) - sw, -u * 0.8, u * 0.28, u * 0.6, rock);
  const glow = 0.6 + 0.4 * Math.sin(now / 200);
  c.fillStyle = `rgba(255,${big ? 140 : 100},30,${glow})`;
  c.fillRect(-u * 0.1, -u * 2.1, u * 0.14, u * 0.1);
  c.fillRect(u * 0.25, -u * 2.1, u * 0.14, u * 0.1);
  c.fillRect(-u * 0.3, -u * 1.0, u * 0.6, u * 0.08);
};

const harpy: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.4 : 1, big ? 2.4 : 1);
  const fl = Math.sin(now / 90 + m.walk) * u * 0.5;
  const body = hurt ? "#ffffff" : big ? "#7a6aa8" : "#9a8a70";
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(0, -u * 1.0);
  c.lineTo(-u * 1.3, -u * 1.5 - fl);
  c.lineTo(-u * 0.3, -u * 0.7);
  c.lineTo(u * 0.3, -u * 0.7);
  c.lineTo(u * 1.3, -u * 1.5 - fl);
  c.closePath();
  c.fill();
  ell(c, 0, -u * 0.9, u * 0.4, u * 0.55, body);
  ell(c, u * (0.1 + bite * 0.3), -u * 1.5, u * 0.3, u * 0.28, body);
  c.fillStyle = big ? "#fff060" : "#ff5040";
  c.fillRect(u * 0.15, -u * 1.55, u * 0.1, u * 0.08);
};

const shade: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.4 : 1, big ? 2.4 : 1);
  const sw = Math.sin(now / 260 + m.walk) * u * 0.12;
  c.fillStyle = hurt ? "rgba(255,255,255,0.95)" : big ? "rgba(70,40,110,0.92)" : "rgba(30,20,50,0.85)";
  c.beginPath();
  c.moveTo(-u * 0.7, 0);
  c.quadraticCurveTo(-u * 0.9, -u * 1.6, 0, -u * 1.8);
  c.quadraticCurveTo(u * 0.9, -u * 1.6, u * 0.7, 0);
  c.lineTo(u * 0.35 + sw, -u * 0.25);
  c.lineTo(0, 0);
  c.lineTo(-u * 0.35 - sw, -u * 0.25);
  c.closePath();
  c.fill();
  c.fillStyle = big ? "#c8ff80" : "#90ffe0";
  c.fillRect(-u * 0.25, -u * (1.3 - bite * 0.1), u * 0.14, u * 0.12);
  c.fillRect(u * 0.12, -u * (1.3 - bite * 0.1), u * 0.14, u * 0.12);
};

const cog: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.4 : 1, big ? 2.4 : 1);
  const brass = hurt ? "#fff6d0" : big ? "#d8a838" : "#a88444";
  const rot = now / 300 + m.walk * 0.2;
  ell(c, 0, -u * 0.8, u * 0.7, u * 0.85, brass);
  c.save();
  c.translate(0, -u * 0.9);
  c.rotate(rot);
  c.fillStyle = "#5a4418";
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.fillRect(-u * 0.06, -u * 0.5, u * 0.12, u * 0.16);
  }
  c.restore();
  ell(c, u * (0.15 + bite * 0.3), -u * 1.7, u * 0.38, u * 0.34, brass);
  c.fillStyle = big ? "#ff6040" : "#ffe060";
  c.fillRect(u * 0.1 + u * bite * 0.3, -u * 1.75, u * 0.18, u * 0.08);
};

const cometSkin: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.5 : 1, big ? 2.5 : 1);
  const core = hurt ? "#ffffff" : big ? "#1a1030" : "#c8d8ff";
  const tail = c.createLinearGradient(-u * 1.8, 0, 0, 0);
  tail.addColorStop(0, "rgba(160,190,255,0)");
  tail.addColorStop(1, big ? "rgba(120,70,200,0.7)" : "rgba(160,190,255,0.7)");
  c.fillStyle = tail;
  c.beginPath();
  c.moveTo(-u * 1.8, -u * 0.9);
  c.lineTo(0, -u * 1.3);
  c.lineTo(0, -u * 0.5);
  c.closePath();
  c.fill();
  ell(c, 0, -u * 0.9, u * 0.6, u * 0.6, core);
  const tw = 0.5 + 0.5 * Math.sin(now / 120 + m.walk);
  c.fillStyle = big ? `rgba(255,220,120,${tw})` : `rgba(255,255,255,${tw})`;
  c.fillRect(u * 0.1 + u * bite * 0.3, -u * 1.0, u * 0.16, u * 0.1);
};

const knightSkin: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.4 : 1, big ? 2.4 : 1);
  const iron = hurt ? "#ffffff" : big ? "#1c1c24" : "#3a3a44";
  const sw = Math.sin(m.walk * 0.3) * u * 0.1;
  ell(c, 0, -u * 0.9, u * 0.7, u * 0.95, iron);
  ell(c, u * 0.05, -u * 2.0, u * 0.42, u * 0.42, iron);
  c.fillStyle = iron;
  c.fillRect(-u * 0.9 + sw, -u * 1.3, u * 0.25, u * 0.9);
  c.fillRect(u * (0.65 + bite * 0.4) - sw, -u * 1.3, u * 0.25, u * 0.9);
  c.fillStyle = big ? "#ff4040" : "#50ff90";
  c.fillRect(-u * 0.1, -u * 2.05, u * 0.3, u * 0.07);
  if (big) {
    c.fillStyle = "#c8c8d8";
    c.fillRect(-u * 0.3, -u * 2.55, u * 0.12, u * 0.25);
    c.fillRect(0, -u * 2.65, u * 0.12, u * 0.35);
    c.fillRect(u * 0.3, -u * 2.55, u * 0.12, u * 0.25);
  }
  void now;
};

const echoSkin: Skin = (c, u, z, m, now, hurt, bite) => {
  const big = (m.maxHp ?? m.hp) >= 30;
  c.scale(big ? 2.4 : 1, big ? 2.4 : 1);
  c.globalAlpha = 0.55 + 0.25 * Math.sin(now / 220 + m.walk);
  c.fillStyle = hurt ? "#ffffff" : big ? "#2a1a3a" : "#8a7ab0";
  c.beginPath();
  c.moveTo(-u * 0.7, 0);
  c.quadraticCurveTo(-u * 0.8, -u * 1.7, 0, -u * 1.9);
  c.quadraticCurveTo(u * 0.8, -u * 1.7, u * 0.7, 0);
  c.lineTo(u * 0.4, -u * 0.3);
  c.lineTo(u * 0.1, 0);
  c.lineTo(-u * 0.2, -u * 0.3);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = big ? "#ffd060" : "#e8e0ff";
  c.fillRect(-u * 0.25, -u * (1.4 - bite * 0.1), u * 0.14, u * 0.14);
  c.fillRect(u * 0.12, -u * (1.4 - bite * 0.1), u * 0.14, u * 0.14);
};

const SKINS: Record<number, Skin> = { 4: crab, 5: mold, 6: leech, 7: warden, 8: eel, 9: scorpion, 10: mummy, 11: wolf, 12: golem, 13: harpy, 14: shade, 15: cog, 16: cometSkin, 17: knightSkin, 18: echoSkin };

/** Рисует противника сюжетной зоны. X, Y - точка на земле. */
const KING_CRAB_HP = 20;
const KING_CRAB_SCALE = 2.2;

export function drawStoryMob(c: CanvasRenderingContext2D, X: number, Y: number, z: number, m: CaveMobView, now: number) {
  const skin = SKINS[interiorAt(m.x, m.y)] ?? crab;
  const u = 14 * z;
  const hurt = now - m.hitAt < 140;
  const bite = Math.max(0, 1 - (now - m.biteAt) / 220);
  c.save();
  c.translate(X, Y);
  ell(c, 0, 2 * z, u * 1.2, u * 0.4, "rgba(0,0,0,0.35)");
  // Король крабов (глава 11) - та же фигура, но вдвое крупнее и в короне; в соло здоровья у него меньше 30
  const king = skin === crab && (m.maxHp ?? m.hp) >= KING_CRAB_HP;
  if (king) c.scale(KING_CRAB_SCALE, KING_CRAB_SCALE);
  skin(c, u, z, m, now, hurt, bite);
  if (king) {
    c.fillStyle = "#f0c24a";
    c.beginPath();
    c.moveTo(-u * 0.45, -u * 0.98);
    for (const [dx, dy] of [[-0.55, -1.5], [-0.22, -1.22], [0, -1.65], [0.22, -1.22], [0.55, -1.5], [0.45, -0.98]]) c.lineTo(u * dx, u * dy);
    c.closePath();
    c.fill();
  }
  c.restore();
  // полоска здоровья крупного противника
  const mx = m.maxHp ?? m.hp;
  if ((mx >= 30 || king) && m.hp > 0) {
    const w = 70 * z;
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fillRect(X - w / 2, Y - 92 * z, w, 6 * z);
    c.fillStyle = "#d9534f";
    c.fillRect(X - w / 2 + z, Y - 91 * z, (w - 2 * z) * Math.max(0, m.hp / mx), 4 * z);
  }
}
