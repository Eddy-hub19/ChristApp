/** Чистая логика телеги-хранилища и переносных сундуков (без DOM): лимиты переноса, улучшение телеги, изготовление сундука. */
import { CART, CART_LEVELS, CART_MAX_LEVEL, CART_TAKE_LEVEL, CHEST, cartCapOf } from "./kingdomMap";

/** Сундук королевства: carrier - слот несущего игрока или -1 (на земле); cargo - строка кодов, как у телеги. Анимации - по метке времени. */
export interface ChestView {
  id: number;
  x: number;
  y: number;
  carrier: number;
  cargo: string;
  /** Уровень 1..3. */
  lv: number;
  /** Когда подняли / поставили (мс клиента) и что это было: 1 - подъём, 2 - установка. */
  hopAt: number;
  hopKind: 0 | 1 | 2;
  /** Крышка: когда открыли и закрыли панель сундука (локально). */
  openAt: number;
  closeAt: number;
}

export const HOP_MS = 380;
export const LID_MS = 220;

/** Остаток анимации подъёма/установки: 1 в начале -> 0 в конце (0 - покой), как ждёт модуль рисования сундука. */
export function chestHop(c: ChestView, now: number): number {
  const k = (now - c.hopAt) / HOP_MS;
  return k >= 0 && k < 1 ? 1 - k : 0;
}

/** Открытость крышки 0..1 (плавно). */
export function chestLid(c: ChestView, open: boolean, now: number): number {
  if (open) return Math.max(0, Math.min(1, (now - c.openAt) / LID_MS));
  return Math.max(0, Math.min(1, 1 - (now - c.closeAt) / LID_MS));
}

/** Сколько каждого кода в строке груза (порядок - по первому появлению). */
export function countCodes(s: string): [string, number][] {
  const m = new Map<string, number>();
  for (let i = 0; i < s.length; i++) m.set(s[i], (m.get(s[i]) ?? 0) + 1);
  return [...m];
}

export const countOf = (s: string, code: string): number => {
  let n = 0;
  for (let i = 0; i < s.length; i++) if (s[i] === code) n++;
  return n;
};

/** С какого уровня телеги можно забирать груз прямо в рюкзак. */
export const cartTakeLocked = (level: number): boolean => level < CART_TAKE_LEVEL;

export interface StashLimitIn {
  /** Свободно в контейнере и в рюкзаке. */
  free: number;
  bagFree: number;
  /** Этого ресурса в рюкзаке и в контейнере. */
  bagHave: number;
  inside: number;
  /** Забирать нельзя (телега 1-го уровня). */
  takeLocked?: boolean;
}

/** Максимум, что можно положить / забрать за один раз; причина блокировки для подсказки. */
export function stashLimits(o: StashLimitIn): { put: number; take: number; putWhy: "" | "empty" | "full"; takeWhy: "" | "empty" | "full" | "lvl" } {
  const put = Math.max(0, Math.min(o.bagHave, o.free));
  const take = o.takeLocked ? 0 : Math.max(0, Math.min(o.inside, o.bagFree));
  return {
    put,
    take,
    putWhy: put > 0 ? "" : o.bagHave <= 0 ? "empty" : "full",
    takeWhy: take > 0 ? "" : o.takeLocked ? "lvl" : o.inside <= 0 ? "empty" : "full",
  };
}

/** Состояние склада-контейнера при переносе между складом и телегой. */
export function storeLimits(o: { free: number; storeHave: number; inside: number; storeFree: number }): { load: number; unload: number } {
  return { load: Math.max(0, Math.min(o.storeHave, o.free)), unload: Math.max(0, Math.min(o.inside, o.storeFree)) };
}

export interface CartUpgradeState {
  level: number;
  cap: number;
  maxed: boolean;
  nextCap: number;
  cost: [string, number][];
  /** poor - не хватает на складе; far - телега или игрок далеко от кузницы; max - уровень максимальный; none - нет телеги. */
  state: "ok" | "poor" | "far" | "max" | "none";
  lack: boolean;
}

/** Данные улучшения телеги: цена следующего уровня и можно ли улучшить прямо сейчас. */
export function cartUpgradeState(level: number, store: Record<string, number>, hasCart: boolean, near: boolean): CartUpgradeState {
  const lv = Math.min(CART_MAX_LEVEL, Math.max(1, Math.floor(level) || 1));
  const maxed = lv >= CART_MAX_LEVEL;
  const cost = maxed ? [] : (Object.entries(CART_LEVELS[lv].cost) as [string, number][]);
  const lack = cost.some(([c, n]) => (store[c] ?? 0) < n);
  const state = !hasCart ? "none" : maxed ? "max" : !near ? "far" : lack ? "poor" : "ok";
  return { level: lv, cap: cartCapOf(lv), maxed, nextCap: maxed ? cartCapOf(lv) : cartCapOf(lv + 1), cost, state, lack };
}

/** Телега у кузницы: телега близко к кузнице, игрок близко к телеге (как проверяет сервер). */
export function cartNearForge(forge: { x: number; y: number }, cart: { x: number; y: number }, me: { x: number; y: number }, seated: boolean): boolean {
  return Math.hypot(forge.x - cart.x, forge.y - cart.y) <= CART.storeRange - 4 && (seated || Math.hypot(me.x - cart.x, me.y - cart.y) <= CART.boardRange - 6);
}

/** Изготовление сундука на лесопилке: чего не хватает. */
export function chestCraftState(count: number, store: Record<string, number>, unlocked: boolean): "ok" | "cap" | "poor" | "locked" {
  if (count >= CHEST.max) return "cap";
  if (!unlocked) return "locked";
  for (const [c, n] of Object.entries(CHEST.cost)) if ((store[c] ?? 0) < n) return "poor";
  return "ok";
}

/** Сундуки на земле в радиусе досягаемости, ближайший первым. */
export function chestsNearOf(chests: readonly ChestView[], x: number, y: number, reach = CHEST.reach): ChestView[] {
  return chests
    .filter((c) => c.carrier < 0 && Math.hypot(c.x - x, c.y - y) <= reach)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
}

/** Применить строку `Cs` / элемент welcome: возвращает переход (1 - подняли, 2 - поставили, 0 - иначе). */
export function upsertChest(chests: ChestView[], id: number, x: number, y: number, carrier: number, cargo: string, now: number, lv = 1): { chest: ChestView; change: 0 | 1 | 2; from: number } {
  let chest = chests.find((c) => c.id === id);
  if (!chest) {
    chest = { id, x, y, carrier, cargo, lv, hopAt: -1e9, hopKind: 0, openAt: -1e9, closeAt: -1e9 };
    chests.push(chest);
    return { chest, change: 0, from: carrier };
  }
  const from = chest.carrier;
  const change = from < 0 && carrier >= 0 ? 1 : from >= 0 && carrier < 0 ? 2 : 0;
  chest.x = x;
  chest.y = y;
  chest.carrier = carrier;
  chest.cargo = cargo;
  chest.lv = lv;
  if (change) {
    chest.hopAt = now;
    chest.hopKind = change;
  }
  return { chest, change, from };
}
