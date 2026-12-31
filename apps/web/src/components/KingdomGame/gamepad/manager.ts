/**
 * Gamepad Input Manager. Своего цикла отрисовки нет: игра зовёт `pollPad` из игрового цикла, а пока цикла нет (лобби),
 * опрос идёт таймером и только при подключённом контроллере. Наружу отдаёт действия, а не номера кнопок.
 */
import { AXIS_NAMES, PAD_ACTIONS, padPrefs, profileFor, type Binding, type PadAction, type Profile } from "./config";

export interface PadFrame {
  now: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  held: ReadonlySet<PadAction>;
  pressed: ReadonlySet<PadAction>;
  released: ReadonlySet<PadAction>;
}
export type InputMode = "touch" | "keys" | "pad";
export interface PadStatus {
  connected: boolean;
  id: string;
  standard: boolean;
  buttons: number;
  axes: number;
  vibration: boolean;
  calibrated: boolean;
}
export type Rumble = "hit" | "hurt" | "light" | "bite" | "bump" | "thunder" | "wreck" | "win" | "reward";

const NONE: PadStatus = { connected: false, id: "", standard: false, buttons: 0, axes: 0, vibration: false, calibrated: false };
let status: PadStatus = NONE;
let mode: InputMode = "keys";
let frameHandler: ((f: PadFrame) => void) | null = null;
let rawHandler: ((pad: Gamepad, now: number) => void) | null = null;
let monitor: ((pad: Gamepad) => void) | null = null;
let activeIndex = -1;
let held = new Set<PadAction>();
/** Нажатые в момент подключения или возврата: не срабатывают, пока их не отпустят. */
const ignored = new Set<PadAction>();
let fresh = true;
let lastPoll = -1e9;
const hats = new Set<string>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((fn) => fn());

export const padStatus = () => status;
export const inputMode = () => mode;
export function subscribePad(fn: () => void) {
  subs.add(fn);
  return () => void subs.delete(fn);
}

function setMode(next: InputMode) {
  if (mode === next) return;
  mode = next;
  emit();
}

const coarse = () => !!window.matchMedia?.("(pointer: coarse)").matches;
/** Без клавиш и геймпада: на телефоне это касания, на компьютере - клавиатура и мышь. */
const fallback = (): InputMode => (coarse() ? "touch" : "keys");

const pads = (): Gamepad[] => (typeof navigator !== "undefined" && navigator.getGamepads ? [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected) : []);
export const activePad = (): Gamepad | null => pads().find((p) => p.index === activeIndex) ?? pads()[0] ?? null;

/** Калибровка: пока задан приёмник, игра ввода не получает. */
export function setCapture(fn: typeof rawHandler) {
  rawHandler = fn;
  release(performance.now());
}
/** Индикатор в настройках: сырые значения каждый опрос. */
export function setMonitor(fn: typeof monitor) {
  monitor = fn;
}

function bindingOn(pad: Gamepad, bind: Binding): boolean {
  if ("b" in bind) {
    const b = pad.buttons[bind.b];
    return !!b && (b.pressed || b.value > 0.5);
  }
  const x = pad.axes[bind.a] ?? bind.rest;
  // «шляпная» крестовина: значения идут с шагом 2/7, соседние по диагонали засчитываются обоим направлениям
  if (bind.rest > 1.1) return Math.abs(x - bind.v) < 0.3;
  const span = bind.v - bind.rest;
  return Math.abs(span) > 0.2 && (x - bind.rest) / span > 0.55;
}

const HAT: [PadAction, number][] = [["up", -1], ["right", -0.428], ["down", 0.143], ["left", 0.714]];

function actionsOf(pad: Gamepad, profile: Profile): Set<PadAction> {
  const out = new Set<PadAction>();
  for (const a of PAD_ACTIONS) {
    const bind = profile.buttons[a];
    if (bind && bindingOn(pad, bind)) out.add(a);
  }
  // неоткалиброванный нестандартный контроллер: ось, которая в покое за пределами -1..1, - это крестовина
  if (pad.mapping !== "standard" && !padPrefs().profiles[pad.id]) {
    pad.axes.forEach((x, i) => {
      if (x > 1.1) hats.add(`${pad.index}:${i}`);
      if (hats.has(`${pad.index}:${i}`)) for (const [a, v] of HAT) if (Math.abs(x - v) < 0.3) out.add(a);
    });
  }
  return out;
}

function sticks(pad: Gamepad, profile: Profile) {
  const raw = AXIS_NAMES.map((name) => {
    const m = profile.axes[name];
    if (!m) return 0;
    const v = ((pad.axes[m.i] ?? m.center) - m.center) * m.sign;
    return Math.max(-1, Math.min(1, v / Math.max(0.3, 1 - Math.abs(m.center))));
  });
  const { dead, sensL, sensR } = padPrefs();
  const radial = (x: number, y: number, sens: number): [number, number] => {
    const len = Math.hypot(x, y);
    if (len <= dead) return [0, 0];
    const k = (Math.min(1, ((len - dead) / (1 - dead)) * sens) / len);
    return [x * k, y * k];
  };
  const [lx, ly] = radial(raw[0], raw[1], sensL);
  const [rx, ry] = radial(raw[2], raw[3], sensR);
  return { lx, ly, rx, ry, strength: Math.max(Math.hypot(raw[0], raw[1]), Math.hypot(raw[2], raw[3])) };
}

const EMPTY: ReadonlySet<PadAction> = new Set();

/** Отпустить всё: потеря фокуса, отключение, скрытие приложения. */
function release(now: number) {
  const released = held;
  held = new Set();
  fresh = true;
  frameHandler?.({ now, lx: 0, ly: 0, rx: 0, ry: 0, held: EMPTY, pressed: EMPTY, released });
}

export function pollPad(now: number) {
  if (!status.connected || now - lastPoll < 8) return;
  lastPoll = now;
  if (document.hidden) return;
  const list = pads();
  // активным становится тот контроллер, на котором что-то нажали
  for (const p of list) if (p.buttons.some((b) => b.pressed)) activeIndex = p.index;
  const pad = activePad();
  if (!pad) return refresh();
  monitor?.(pad);
  if (rawHandler) return rawHandler(pad, now);
  const profile = profileFor(pad);
  const { lx, ly, rx, ry, strength } = sticks(pad, profile);
  const down = actionsOf(pad, profile);
  if (fresh) {
    fresh = false;
    ignored.clear();
    down.forEach((a) => ignored.add(a));
  }
  for (const a of ignored) if (!down.has(a)) ignored.delete(a);
  ignored.forEach((a) => down.delete(a));
  const pressed = new Set([...down].filter((a) => !held.has(a)));
  const released = new Set([...held].filter((a) => !down.has(a)));
  held = down;
  // дрейф стика не переключает управление: нужен явный наклон или кнопка
  if (pad.buttons.some((b) => b.pressed) || strength > Math.max(0.5, padPrefs().dead + 0.25) || down.size) setMode("pad");
  frameHandler?.({ now, lx, ly, rx, ry, held: down, pressed, released });
}

function refresh() {
  const pad = activePad();
  const next: PadStatus = pad
    ? {
        connected: true,
        id: pad.id,
        standard: pad.mapping === "standard",
        buttons: pad.buttons.length,
        axes: pad.axes.length,
        vibration: !!(pad as Gamepad & { vibrationActuator?: unknown }).vibrationActuator,
        calibrated: !!padPrefs().profiles[pad.id],
      }
    : NONE;
  if (JSON.stringify(next) === JSON.stringify(status)) return;
  const was = status.connected;
  status = next;
  if (was && !next.connected) {
    release(performance.now());
    hats.clear();
    setMode(fallback());
  }
  if (!was && next.connected) fresh = true;
  emit();
}

/** Подключает обработчики; возвращает отключение. `onFrame` получает действия на каждом опросе. */
export function startPad(onFrame: (f: PadFrame) => void): () => void {
  if (typeof window === "undefined" || !navigator.getGamepads) return () => {};
  frameHandler = onFrame;
  const connect = () => refresh();
  const touch = (e: PointerEvent) => {
    if (!e.isTrusted) return;
    // настройки геймпада можно крутить мышью: иначе раздел пропал бы под курсором раньше, чем дойдёт щелчок
    if (mode === "pad" && e.pointerType === "mouse" && (e.target as Element | null)?.closest?.("[data-kg-keep-mode]")) return;
    setMode(e.pointerType === "mouse" ? "keys" : "touch");
  };
  const key = (e: KeyboardEvent) => {
    if (!e.isTrusted) return;
    // экранная клавиатура телефона (чат, имя королевства) - это всё ещё сенсорное управление
    const el = e.target as HTMLElement | null;
    if (coarse() && (el?.isContentEditable || el?.tagName === "INPUT" || el?.tagName === "TEXTAREA")) return;
    setMode("keys");
  };
  const lost = () => release(performance.now());
  window.addEventListener("gamepadconnected", connect);
  window.addEventListener("gamepaddisconnected", connect);
  window.addEventListener("pointerdown", touch, true);
  window.addEventListener("keydown", key, true);
  window.addEventListener("blur", lost);
  document.addEventListener("visibilitychange", lost);
  if (coarse()) setMode("touch");
  refresh();
  const timer = window.setInterval(() => {
    refresh();
    const now = performance.now();
    if (now - lastPoll > 45) pollPad(now);
  }, 50);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("gamepadconnected", connect);
    window.removeEventListener("gamepaddisconnected", connect);
    window.removeEventListener("pointerdown", touch, true);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("blur", lost);
    document.removeEventListener("visibilitychange", lost);
    release(performance.now());
    frameHandler = null;
  };
}

// сила (слабый/сильный мотор), длительность, пауза перед повтором, число импульсов
const EFFECTS: Record<Rumble, [number, number, number, number]> = {
  hit: [0.5, 0.2, 80, 1], hurt: [0.8, 0.8, 200, 1], light: [0.25, 0, 50, 1], bite: [0.6, 0.2, 90, 3], bump: [0.9, 1, 320, 1],
  thunder: [0.2, 0.35, 900, 1], wreck: [1, 1, 260, 4], win: [0.6, 0.7, 450, 1], reward: [0.5, 0.3, 90, 2],
};
let rumbleUntil = 0;

const SFX_RUMBLE: Record<string, Rumble> = { sword: "hit", hurt: "hurt", chop: "light", mine: "light", chapter: "win", townhall: "reward", buy: "reward", rescue: "reward" };
export function padSfx(name: string) {
  const kind = SFX_RUMBLE[name];
  if (kind) rumble(kind);
}

export function rumble(kind: Rumble) {
  const { vibro, power } = padPrefs();
  if (!vibro || mode !== "pad") return;
  const actuator = (activePad() as (Gamepad & { vibrationActuator?: { playEffect?: (type: string, p: object) => Promise<unknown> } }) | null)?.vibrationActuator;
  const [weak, strong, ms, times] = EFFECTS[kind];
  const now = performance.now();
  if (!actuator?.playEffect || now < rumbleUntil) return;
  rumbleUntil = now + times * (ms + 80) + 60;
  for (let i = 0; i < times; i++) {
    window.setTimeout(() => {
      void actuator.playEffect?.("dual-rumble", { duration: ms, weakMagnitude: weak * power, strongMagnitude: strong * power })?.catch(() => {});
    }, i * (ms + 80));
  }
}
