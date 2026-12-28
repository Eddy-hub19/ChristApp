/**
 * Настройки и раскладки геймпадов. Действия отделены от физических кнопок: для стандартных контроллеров раскладка известна,
 * для остальных (старые USB) она снимается калибровкой. Всё хранится на устройстве, раскладка - отдельно на каждый контроллер.
 */
export const PAD_ACTIONS = ["confirm", "back", "gather", "bag", "attack", "alt", "hold", "hold2", "up", "down", "left", "right", "menu", "map", "center"] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];
export const AXIS_NAMES = ["lx", "ly", "rx", "ry"] as const;
export type AxisName = (typeof AXIS_NAMES)[number];

/** Кнопка, либо положение оси: крестовина и курки у старых контроллеров часто приходят осями. */
export type Binding = { b: number } | { a: number; v: number; rest: number };
export type AxisMap = { i: number; sign: 1 | -1; center: number } | null;
export interface Profile {
  buttons: Partial<Record<PadAction, Binding>>;
  axes: Record<AxisName, AxisMap>;
}

export type GlyphKind = "xbox" | "ps" | "switch" | "generic";
export interface PadPrefs {
  glyphs: "auto" | GlyphKind;
  sensL: number;
  sensR: number;
  dead: number;
  vibro: boolean;
  power: number;
  invertX: boolean;
  invertY: boolean;
  hideTouch: boolean;
  tv: boolean;
  profiles: Record<string, Profile>;
}

const DEFAULTS: PadPrefs = { glyphs: "auto", sensL: 1, sensR: 1, dead: 0.18, vibro: true, power: 0.7, invertX: false, invertY: false, hideTouch: true, tv: false, profiles: {} };
const KEY = "kingdom.gamepad";
let prefs: PadPrefs | null = null;
const listeners = new Set<() => void>();

export function padPrefs(): PadPrefs {
  if (prefs) return prefs;
  let saved: Partial<PadPrefs> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<PadPrefs>;
  } catch {
    // нет доступа или мусор - настройки по умолчанию
  }
  return (prefs = { ...DEFAULTS, ...saved, profiles: saved.profiles ?? {} });
}

export function setPadPrefs(change: Partial<PadPrefs>) {
  prefs = { ...padPrefs(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // приватный режим: живёт до перезагрузки
  }
  for (const fn of listeners) fn();
}

export function subscribePrefs(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

const axis = (i: number): AxisMap => ({ i, sign: 1, center: 0 });
const buttons = (map: Partial<Record<PadAction, number>>) =>
  Object.fromEntries(Object.entries(map).map(([a, b]) => [a, { b }])) as Profile["buttons"];

export const STANDARD_PROFILE: Profile = {
  buttons: buttons({ confirm: 0, back: 1, gather: 2, bag: 3, alt: 4, attack: 5, hold2: 6, hold: 7, map: 8, menu: 9, center: 11, up: 12, down: 13, left: 14, right: 15 }),
  axes: { lx: axis(0), ly: axis(1), rx: axis(2), ry: axis(3) },
};

/**
 * Нестандартный контроллер до калибровки: обычный порядок кнопок дешёвых USB-геймпадов (не гарантирован). Правый стик не
 * назначается - порядок осей у таких устройств разный. Крестовина на «шляпной» оси определяется на лету (см. manager).
 */
export const GENERIC_PROFILE: Profile = {
  buttons: buttons({ bag: 0, back: 1, confirm: 2, gather: 3, hold2: 4, hold: 5, alt: 6, attack: 7, map: 8, menu: 9, center: 11 }),
  axes: { lx: axis(0), ly: axis(1), rx: null, ry: null },
};

export const profileFor = (pad: Gamepad): Profile => padPrefs().profiles[pad.id] ?? (pad.mapping === "standard" ? STANDARD_PROFILE : GENERIC_PROFILE);

export function saveProfile(id: string, profile: Profile | null) {
  const profiles = { ...padPrefs().profiles };
  if (profile) profiles[id] = profile;
  else delete profiles[id];
  setPadPrefs({ profiles });
}

export function glyphKind(id: string): GlyphKind {
  const chosen = padPrefs().glyphs;
  if (chosen !== "auto") return chosen;
  const s = id.toLowerCase();
  if (/054c|dualsense|dualshock|playstation/.test(s)) return "ps";
  if (/045e|xbox|xinput/.test(s)) return "xbox";
  if (/057e|pro controller|joy-con/.test(s)) return "switch";
  return "generic";
}

const LABELS: Record<Exclude<GlyphKind, "generic">, Record<PadAction, string>> = {
  xbox: { confirm: "A", back: "B", gather: "X", bag: "Y", attack: "RB", alt: "LB", hold: "RT", hold2: "LT", up: "↑", down: "↓", left: "←", right: "→", menu: "Menu", map: "View", center: "R3" },
  ps: { confirm: "×", back: "○", gather: "□", bag: "△", attack: "R1", alt: "L1", hold: "R2", hold2: "L2", up: "↑", down: "↓", left: "←", right: "→", menu: "Options", map: "Share", center: "R3" },
  // у Nintendo буквы на тех же местах переставлены
  switch: { confirm: "B", back: "A", gather: "Y", bag: "X", attack: "R", alt: "L", hold: "ZR", hold2: "ZL", up: "↑", down: "↓", left: "←", right: "→", menu: "+", map: "−", center: "R3" },
};

/** Подпись кнопки действия. У неизвестных контроллеров - номер физической кнопки, как он напечатан на корпусе. */
export function glyphText(kind: GlyphKind, action: PadAction, profile: Profile): string {
  if (kind !== "generic") return LABELS[kind][action];
  const bind = profile.buttons[action];
  if (action === "up" || action === "down" || action === "left" || action === "right") return LABELS.xbox[action];
  return bind && "b" in bind ? String(bind.b + 1) : "•";
}
