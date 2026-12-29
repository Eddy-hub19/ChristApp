/**
 * Раскладка клавиатуры и общие настройки управления. Клавиши различаются по месту (KeyboardEvent.code), поэтому
 * раскладка языка не влияет. Всё хранится на устройстве.
 */
export const KEY_ACTIONS = ["up", "down", "left", "right", "interact", "weapon", "attack", "shield", "tool", "special", "heal", "camp", "emotes", "slot1", "slot2", "slot3", "slot4", "bag", "map", "shop", "chat", "confirm", "back"] as const;
export type KeyAction = (typeof KEY_ACTIONS)[number];

export const DEFAULT_BINDINGS: Record<KeyAction, string[]> = {
  up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"],
  interact: ["KeyE"], weapon: ["KeyF"], attack: ["Space", "KeyJ"], shield: ["KeyQ"], tool: ["KeyR"], special: ["ShiftLeft", "ShiftRight"],
  heal: ["KeyX"], camp: ["KeyC"], emotes: ["KeyV"], slot1: ["Digit1"], slot2: ["Digit2"], slot3: ["Digit3"], slot4: ["Digit4"],
  bag: ["Tab"], map: ["KeyM"], shop: ["KeyK"], chat: ["KeyT"], confirm: ["Enter", "NumpadEnter"], back: ["Escape"],
};

export const SLOT_ITEMS = ["food", "sword", "bow", "fish", "wings", "bell", "torch", "shield", "tool1", "tool2", "tool3", "tool4"] as const;
export type SlotItem = (typeof SLOT_ITEMS)[number] | "";

export type DevicePref = "auto" | "keys" | "pad" | "touch";
export interface ControlPrefs {
  bindings: Partial<Record<KeyAction, string[]>>;
  hints: boolean;
  /** Какие подсказки показывать: по последнему использованному устройству или выбранные вручную. На сам ввод не влияет. */
  device: DevicePref;
  slots: SlotItem[];
}

const DEFAULTS: ControlPrefs = { bindings: {}, hints: true, device: "auto", slots: ["food", "sword", "bow", "fish"] };
const KEY = "kingdom.controls";
let prefs: ControlPrefs | null = null;
const listeners = new Set<() => void>();

export function controlPrefs(): ControlPrefs {
  if (prefs) return prefs;
  let saved: Partial<ControlPrefs> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ControlPrefs>;
  } catch {
    // нет доступа или мусор - настройки по умолчанию
  }
  return (prefs = { ...DEFAULTS, ...saved, bindings: saved.bindings ?? {}, slots: saved.slots?.length === 4 ? saved.slots : DEFAULTS.slots });
}

export function setControlPrefs(change: Partial<ControlPrefs>) {
  prefs = { ...controlPrefs(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // приватный режим: живёт до перезагрузки
  }
  for (const fn of listeners) fn();
}

export function subscribeControls(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Настройки ждут новую клавишу: игра и окна её не получают. */
let capturing = false;
export const setCapturing = (on: boolean) => void (capturing = on);
export const isCapturing = () => capturing;

export const bindingsOf = (action: KeyAction, p = controlPrefs()) => p.bindings[action] ?? DEFAULT_BINDINGS[action];

/** Действие клавиши; назначенное игроком важнее стандартного. */
export function actionOf(code: string): KeyAction | null {
  const p = controlPrefs();
  return KEY_ACTIONS.find((a) => p.bindings[a]?.includes(code)) ?? KEY_ACTIONS.find((a) => !p.bindings[a] && DEFAULT_BINDINGS[a].includes(code)) ?? null;
}

const NAMES: Record<string, string> = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "Space", ShiftLeft: "Shift", ShiftRight: "Shift", ControlLeft: "Ctrl", ControlRight: "Ctrl",
  AltLeft: "Alt", AltRight: "Alt", Escape: "Esc", Enter: "Enter", NumpadEnter: "Num Enter", Tab: "Tab", Backspace: "⌫", CapsLock: "Caps",
  Minus: "−", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", Backquote: "`",
};
export const codeLabel = (code: string) => NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");

/** Подпись клавиши действия - первая из назначенных. */
export const keyLabel = (action: KeyAction) => codeLabel(bindingsOf(action)[0] ?? "");
/** Все клавиши действия без повторов: «W / ↑». */
export const keyLabels = (action: KeyAction) => [...new Set(bindingsOf(action).map(codeLabel))].join(" / ");
export const moveLabel = () => {
  const main = (["up", "left", "down", "right"] as const).map(keyLabel).join("");
  return (["up", "down", "left", "right"] as const).every((a) => bindingsOf(a).some((c) => c.startsWith("Arrow"))) ? `${main} / ←↑↓→` : main;
};

/** Клавиши, назначенные больше чем одному действию. */
export function conflicts(): { code: string; actions: KeyAction[] }[] {
  const map = new Map<string, KeyAction[]>();
  for (const a of KEY_ACTIONS) for (const code of bindingsOf(a)) map.set(code, [...(map.get(code) ?? []), a]);
  return [...map].filter(([, actions]) => actions.length > 1).map(([code, actions]) => ({ code, actions }));
}

/** Подставляет актуальные клавиши в тексты подсказок: {move}, {interact}, {attack}, ... */
export const fillKeys = (text: string) =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => (k === "move" ? moveLabel() : (KEY_ACTIONS as readonly string[]).includes(k) ? keyLabel(k as KeyAction) : all));
