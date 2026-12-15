import { NEEDS, RES_OK, RES_WOUNDED, hourOf, isNightHour } from "./kingdomMap";

/** 16 эмоций = ячейки таблицы public/kingdom/emotions.png (4x4, по строкам). По сети идёт только номер. */
export const EMOTE = { count: 16, cooldownMs: 1200, showMs: 2600 } as const;
export const EMOTE_NAMES = ["joy", "sad", "anger", "fear", "hunger", "thirst", "sleep", "wound", "love", "cheer", "surprise", "question", "hello", "laugh", "ok", "help"] as const;
export const EMOTE_JOY = 0;
export const EMOTE_SAD = 1;
export const EMOTE_FEAR = 3;
export const EMOTE_HUNGER = 4;
export const EMOTE_THIRST = 5;
export const EMOTE_SLEEP = 6;
export const EMOTE_WOUND = 7;
export const EMOTE_LOVE = 8;

/** Запасные глифы: используются, пока нет подготовленной таблицы `/kingdom/emotions.png` (4x4, ячейки по порядку EMOTE_NAMES). */
const GLYPH = ["😊", "😢", "😠", "😨", "🍞", "💧", "💤", "🩹", "💗", "🎉", "😮", "❓", "👋", "😂", "👍", "🆘"];
export const emoteGlyph = (id: number) => GLYPH[id] ?? "❔";

export const EMOTE_SHEET_URL = "/kingdom/emotions.png";
let sheet: HTMLImageElement | null = null;
let sheetState: 0 | 1 | 2 = 0; // 0 не грузили, 1 грузится, 2 готово
let sheetFailed = false;

function ensureSheet() {
  if (sheetState !== 0 || sheetFailed || typeof Image === "undefined") return;
  sheetState = 1;
  const img = new Image();
  img.onload = () => {
    sheet = img;
    sheetState = 2;
  };
  img.onerror = () => {
    sheetFailed = true;
    sheetState = 0;
  };
  img.src = EMOTE_SHEET_URL;
}

/** Нарисовать эмоцию (центр x,y; размер s): из таблицы, если она есть, иначе запасным глифом. */
export function drawEmote(c: CanvasRenderingContext2D, id: number, x: number, y: number, s: number, alpha = 1) {
  ensureSheet();
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = "rgba(255,255,255,0.94)";
  c.strokeStyle = "rgba(0,0,0,0.25)";
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, s * 0.62, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(x - s * 0.14, y + s * 0.56);
  c.lineTo(x, y + s * 0.82);
  c.lineTo(x + s * 0.14, y + s * 0.56);
  c.closePath();
  c.fill();
  if (sheet && sheetState === 2) {
    const cw = sheet.width / 4;
    const ch = sheet.height / 4;
    c.drawImage(sheet, (id % 4) * cw, Math.floor(id / 4) * ch, cw, ch, x - s * 0.5, y - s * 0.5, s, s);
  } else {
    c.font = `${Math.round(s * 0.82)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#000";
    c.fillText(emoteGlyph(id), x, y + s * 0.04);
  }
  c.restore();
}

/**
 * Автоэмоция жителя: детерминированная функция от состояния и времени (без таймеров и без сети).
 * Негативные состояния показываются чаще, радость и любовь - редко. Возвращает номер или -1.
 */
export function npcEmote(r: { id: number; st: number; hp: number; food: number; water: number }, hpMax: number, scared: boolean, clockMs: number): number {
  if (r.st !== RES_OK && r.st !== RES_WOUNDED) return -1;
  if (scared) return EMOTE_FEAR;
  const hour = hourOf(clockMs);
  const period = 14_000;
  // игровые часы идут в реальных мс (сутки = 12 минут), поэтому окно считаем прямо по ним
  const real = (clockMs + r.id * 3777) % period;
  const show = real < EMOTE.showMs;
  if (!show) return -1;
  if (r.st === RES_WOUNDED || r.hp < hpMax * 0.5) return EMOTE_WOUND;
  if (r.water < NEEDS.low) return EMOTE_THIRST;
  if (r.food < NEEDS.low) return EMOTE_HUNGER;
  if (isNightHour(hour)) return EMOTE_SLEEP;
  if (r.food < NEEDS.hungry || r.water < NEEDS.thirsty) return EMOTE_SAD;
  const slot = Math.floor((clockMs + r.id * 3777) / period) % 6;
  return slot === 0 ? EMOTE_LOVE : slot === 1 ? EMOTE_JOY : -1;
}
