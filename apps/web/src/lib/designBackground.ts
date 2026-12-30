/**
 * Фон приложения в новом дизайне (html[data-design="v2"]): «Ночная хижина» (по умолчанию), «Сливовый закат», «Ночная синева» или «Пустыня» (серо-песочный).
 * Выбор хранится в localStorage этого браузера и ставится на <html data-design-bg> до первого paint
 * (DESIGN_BOOTSTRAP_SCRIPT в app/layout.tsx). Стили - styles/designV2.scss.
 */
export const DESIGN_BACKGROUNDS = ["scene-cabin", "scene-moonlake", "plum", "night", "forest", "desert", "aurora"] as const;
/** Иллюстрированные фоны: видит и выбирает только админ (позже - по рекламе). Картинки: public/design-bg, стили: designV2.scss. */
export const SCENE_BACKGROUNDS = [
  "scene-forest",
  "scene-sunset",
  "scene-night",
  "scene-sky",
  "scene-lavender",
  "scene-desert",
  "scene-sea",
  "scene-mountains",
  "scene-autumn",
  "scene-winter",
] as const;
/** Градиентные фоны за рубины (стили: designV2.scss, $grad-bgs). */
export const GRADIENT_BACKGROUNDS = [
  "grad-morning-sky",
  "grad-peach-dawn",
  "grad-lavender",
  "grad-mint",
  "grad-sea-breeze",
  "grad-azure",
  "grad-golden-dawn",
  "grad-rose-pearl",
  "grad-amethyst",
  "grad-twilight",
  "grad-lagoon",
  "grad-ruby-sunset",
] as const;
/** Многослойные градиенты без картинок, бесплатные (стили: designV2.scss, $live-bgs). */
export const LIVE_BACKGROUNDS = [
  "live-ice-night",
  "live-aurora",
  "live-frost-lavender",
  "live-winter-amber",
  "live-snow-haze",
  "live-fir",
  "live-space",
  "live-crimson",
  "live-ocean",
] as const;
export type DesignBackgroundId = (typeof LIVE_BACKGROUNDS)[number] | (typeof DESIGN_BACKGROUNDS)[number] | (typeof SCENE_BACKGROUNDS)[number] | (typeof GRADIENT_BACKGROUNDS)[number];
export const DEFAULT_DESIGN_BACKGROUND: DesignBackgroundId = "scene-cabin";
export const DESIGN_BG_STORAGE_KEY = "christapp:designBg";

export const isDesignBackgroundId = (v: unknown): v is DesignBackgroundId =>
  typeof v === "string" &&
  ((DESIGN_BACKGROUNDS as readonly string[]).includes(v) || (LIVE_BACKGROUNDS as readonly string[]).includes(v) || (SCENE_BACKGROUNDS as readonly string[]).includes(v) || (GRADIENT_BACKGROUNDS as readonly string[]).includes(v));

export const isSceneBackground = (v: string): boolean => (SCENE_BACKGROUNDS as readonly string[]).includes(v);

export function getDesignBackground(): DesignBackgroundId {
  if (typeof document === "undefined") return DEFAULT_DESIGN_BACKGROUND;
  const v = document.documentElement.getAttribute("data-design-bg");
  return isDesignBackgroundId(v) ? v : DEFAULT_DESIGN_BACKGROUND;
}

export function setDesignBackground(id: DesignBackgroundId) {
  const root = document.documentElement;
  /* Атрибут ставим всегда, в т.ч. для «plum»: без него подставляется фон по умолчанию. */
  root.setAttribute("data-design-bg", id);
  try {
    window.localStorage.setItem(DESIGN_BG_STORAGE_KEY, id);
  } catch {}
}

/** Базовые цвета фонов [тёмная, светлая тема] для критичного CSS первого кадра (RootHtml): без них до загрузки stylesheet виден зелёный/розовый фон по умолчанию. Дублируют designV2.scss. */
export const DESIGN_BG_BASE_COLORS: Record<string, [string, string]> = {
  forest: ["#06120d", "#e7f2e9"],
  night: ["#070b16", "#e5edf9"],
  desert: ["#12100e", "#f4ede2"],
  aurora: ["#050d1f", "#e6f3f1"],
  "live-ice-night": ["#050b1d", "#eaf3fd"],
  "live-aurora": ["#040a17", "#e9f7f4"],
  "live-frost-lavender": ["#120f28", "#f2eefc"],
  "live-winter-amber": ["#140d12", "#fdf4e6"],
  "live-snow-haze": ["#111a26", "#f4f7fb"],
  "live-fir": ["#04120c", "#edf6ee"],
  "live-space": ["#02030a", "#eeeefa"],
  "live-crimson": ["#14061a", "#fdecf2"],
  "live-ocean": ["#02101f", "#e6f6f8"],
  "scene-forest": ["#06140d", "#e7f2e9"],
  "scene-sunset": ["#1a1030", "#f6e6ee"],
  "scene-night": ["#070e22", "#e5edf9"],
  "scene-sky": ["#0e2a52", "#e6f1fb"],
  "scene-lavender": ["#1e1236", "#efe8f8"],
  "scene-desert": ["#2a1a10", "#f6ebdc"],
  "scene-sea": ["#08224a", "#e3f0fa"],
  "scene-mountains": ["#0c2230", "#e6f0f8"],
  "scene-autumn": ["#2a1208", "#f8ebdc"],
  "scene-winter": ["#101c24", "#edf3f7"],
  "scene-moonlake": ["#0b1424", "#e6eef7"],
  "scene-cabin": ["#0a1326", "#e6edf8"],
  "grad-morning-sky": ["#10283d", "#e8f4fd"],
  "grad-peach-dawn": ["#3a1c28", "#fdeee8"],
  "grad-lavender": ["#1f1a3c", "#f1edfc"],
  "grad-mint": ["#0d2e29", "#e8f8f0"],
  "grad-sea-breeze": ["#08262f", "#e4f7f8"],
  "grad-azure": ["#0a1b3b", "#e9f0fd"],
  "grad-golden-dawn": ["#35230c", "#fdf4e0"],
  "grad-rose-pearl": ["#371527", "#fdecf1"],
  "grad-amethyst": ["#17133a", "#eeebfc"],
  "grad-twilight": ["#0b1335", "#efeaf8"],
  "grad-lagoon": ["#04202c", "#e4f6ef"],
  "grad-ruby-sunset": ["#1e0a19", "#fcecea"],
};

/**
 * Яркость фона приложения, %: 100 - как есть, меньше - затемнение, больше - осветление. Хранится в localStorage и ставится на <html> как
 * --design-bg-dim / --design-bg-lift (прозрачность чёрного и белого слоя поверх фона; стили - designV2.scss). Те же формулы в
 * DESIGN_BOOTSTRAP_SCRIPT (RootHtml.tsx), чтобы значение применялось до первого paint.
 */
export const BG_BRIGHTNESS_KEY = "christapp:designBgBrightness";
export const BG_BRIGHTNESS_MIN = 40;
export const BG_BRIGHTNESS_MAX = 130;
export const BG_BRIGHTNESS_DEFAULT = 100;

export function clampBrightness(v: number): number {
  return Math.min(BG_BRIGHTNESS_MAX, Math.max(BG_BRIGHTNESS_MIN, Math.round(v)));
}

export function getBgBrightness(): number {
  try {
    const n = Number(window.localStorage.getItem(BG_BRIGHTNESS_KEY));
    return Number.isFinite(n) && n > 0 ? clampBrightness(n) : BG_BRIGHTNESS_DEFAULT;
  } catch {
    return BG_BRIGHTNESS_DEFAULT;
  }
}

export function applyBgBrightness(v: number) {
  const root = document.documentElement;
  const dim = v < 100 ? ((100 - v) / 100) * 1.1 : 0;
  const lift = v > 100 ? ((v - 100) / 100) * 1.2 : 0;
  root.style.setProperty("--design-bg-dim", dim.toFixed(3));
  root.style.setProperty("--design-bg-lift", lift.toFixed(3));
}

export function setBgBrightness(v: number) {
  const value = clampBrightness(v);
  applyBgBrightness(value);
  try {
    window.localStorage.setItem(BG_BRIGHTNESS_KEY, String(value));
  } catch {}
}

/**
 * Размытие фона приложения, px (0 - выключено): чтобы текст не сливался с яркими картинками. Хранится в localStorage и ставится на <html>
 * как --design-bg-blur (backdrop-filter слоя поверх фона, стили - designV2.scss). Применяется и до первого paint (RootHtml.tsx).
 */
export const BG_BLUR_KEY = "christapp:designBgBlur";
export const BG_BLUR_MIN = 0;
export const BG_BLUR_MAX = 24;
/** ≈30% от максимума, по делению ползунка (шаг 2). Тот же дефолт в DESIGN_BOOTSTRAP_SCRIPT (RootHtml.tsx). */
export const BG_BLUR_DEFAULT = 8;

export function clampBlur(v: number): number {
  return Math.min(BG_BLUR_MAX, Math.max(BG_BLUR_MIN, Math.round(v)));
}

export function getBgBlur(): number {
  try {
    const stored = window.localStorage.getItem(BG_BLUR_KEY);
    const n = Number(stored);
    /* Number(null) === 0: без явной проверки «не выбирали» превращалось бы в «выключено». */
    return stored !== null && Number.isFinite(n) ? clampBlur(n) : BG_BLUR_DEFAULT;
  } catch {
    return BG_BLUR_DEFAULT;
  }
}

export function applyBgBlur(v: number) {
  const style = document.documentElement.style;
  /* При 0 переменную убираем совсем: тогда backdrop-filter не создаётся и анимация снега не тормозит. */
  if (v > 0) style.setProperty("--design-bg-blur", `blur(${v}px)`);
  else style.removeProperty("--design-bg-blur");
}

export function setBgBlur(v: number) {
  const value = clampBlur(v);
  applyBgBlur(value);
  try {
    window.localStorage.setItem(BG_BLUR_KEY, String(value));
  } catch {}
}
