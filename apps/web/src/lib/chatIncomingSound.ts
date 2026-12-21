/**
 * Звук входящего сообщения мессенджера в открытом приложении.
 * - Один общий AudioContext, разблокируется первым жестом пользователя (autoplay-политика, iOS Safari).
 * - Источников событий может быть несколько (сокет списка чатов и сокет открытой переписки), поэтому дубли
 *   отсекаются по id сообщения, а звуки не накладываются (минимальная пауза).
 * - Звук только когда вкладка видна: в фоне сообщение приходит системным пушем со своим звуком, двойного звука нет.
 */

const PREF_KEY = "christapp:chat:incomingSound";
/** Длина звука около 0,3 с; пауза чуть больше, чтобы серия сообщений не превращалась в кашу. */
export const INCOMING_SOUND_GAP_MS = 350;
const SEEN_LIMIT = 200;
/** Сообщения старше этого возраста считаются историей/синхронизацией, а не новыми. */
export const INCOMING_MAX_AGE_MS = 60_000;

export const isIncomingSoundEnabled = () => {
  try {
    return window.localStorage.getItem(PREF_KEY) !== "0";
  } catch {
    return true;
  }
};
export const setIncomingSoundEnabled = (on: boolean) => {
  try {
    if (on) window.localStorage.removeItem(PREF_KEY);
    else window.localStorage.setItem(PREF_KEY, "0");
  } catch {}
};

export type IncomingInput = {
  id?: string | null;
  createdAt?: string | null;
  own: boolean;
  /** Переписка этого сообщения открыта и видна прямо сейчас: человек и так её читает. */
  viewingRoom: boolean;
  visible: boolean;
  enabled: boolean;
  /** Системные уведомления запрещены пользователем: звук тоже не играем. */
  notificationsDenied: boolean;
};

const seen = new Set<string>();
let lastAt = -1e9;

/** Решение «играть ли звук» с учётом дублей и паузы. Вызов запоминает id, поэтому повтор того же сообщения вернёт false. */
export function shouldPlayIncoming(i: IncomingInput, now = Date.now()): boolean {
  if (i.own || i.viewingRoom || !i.visible || !i.enabled || i.notificationsDenied) return false;
  if (i.id) {
    if (seen.has(i.id)) return false;
    seen.add(i.id);
    if (seen.size > SEEN_LIMIT) seen.delete(seen.values().next().value as string);
  }
  const created = i.createdAt ? Date.parse(i.createdAt) : NaN;
  if (Number.isFinite(created) && now - created > INCOMING_MAX_AGE_MS) return false;
  if (now - lastAt < INCOMING_SOUND_GAP_MS) return false;
  lastAt = now;
  return true;
}

/** Только для тестов. */
export function resetIncomingSoundState() {
  seen.clear();
  lastAt = -1e9;
}

type AudioCtor = typeof AudioContext;
let ctx: AudioContext | null = null;
let unlockInstalled = false;

function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor: AudioCtor | undefined = typeof window !== "undefined" ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext) : undefined;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Разблокировка звука первым жестом: создаём/возобновляем контекст на pointerdown/touchend/keydown (iOS требует именно жест). */
export function installIncomingSoundUnlock() {
  if (unlockInstalled || typeof window === "undefined") return;
  unlockInstalled = true;
  const unlock = () => {
    const c = getCtx();
    if (!c) return;
    if (c.state === "suspended") void c.resume().catch(() => undefined);
    if (c.state === "running") {
      for (const ev of ["pointerdown", "touchend", "keydown", "click"]) window.removeEventListener(ev, unlock, true);
    }
  };
  for (const ev of ["pointerdown", "touchend", "keydown", "click"]) window.addEventListener(ev, unlock, { capture: true, passive: true });
  // Вернулись во вкладку/PWA: iOS мог усыпить контекст.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx?.state === "suspended") void ctx.resume().catch(() => undefined);
  });
}

/** Мягкий двухнотный «динь» (~0,3 с). Если контекст ещё не разблокирован жестом, тихо ничего не делаем. */
export function playIncomingChime() {
  const c = ctx ?? getCtx();
  if (!c || c.state !== "running") {
    if (c?.state === "suspended") void c.resume().catch(() => undefined);
    return;
  }
  const t0 = c.currentTime;
  const master = c.createGain();
  master.gain.value = 0.9;
  master.connect(c.destination);
  [880, 1175].forEach((hz, i) => {
    const at = t0 + i * 0.12;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.28, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + 0.19);
    osc.onended = () => {
      g.disconnect();
      if (i === 1) master.disconnect();
    };
  });
}

export type IncomingMessageLike = { id?: string | number; createdAt?: string | Date; roomId?: string };

/** Вызывается из любого обработчика `newMessage`: сама решает, играть ли звук. */
export function onIncomingMessage(msg: IncomingMessageLike, own: boolean, viewingRoom: boolean) {
  if (typeof document === "undefined") return;
  const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
  if (
    shouldPlayIncoming({
      id: msg.id == null ? null : String(msg.id),
      createdAt: msg.createdAt == null || Number.isNaN(new Date(msg.createdAt).getTime()) ? null : new Date(msg.createdAt).toISOString(),
      own,
      viewingRoom,
      visible: document.visibilityState === "visible",
      enabled: isIncomingSoundEnabled(),
      notificationsDenied: denied,
    })
  ) {
    playIncomingChime();
  }
}
