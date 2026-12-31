import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import type { FlockStats } from "./flockStats";

/** Числа из flock.config.ts для экрана «Про гру» (приходят в /flock/me, config.game): путь вида `bonusDurations.speed`. */
export type FlockGameConfig = { [key: string]: number | boolean | string[] | FlockGameConfig };

export interface FlockDailyBoard {
  top: { rank: number; name: string; avatarUrl: string | null; mass: number; me: boolean; /** Дні серії №1 у держателя серії (0/немає - не держатель). */ streakDays?: number }[];
  /** Лучший результат игрока за сегодня и место (null - сегодня не играл). */
  me: { rank: number; mass: number } | null;
  /** Заполнено только у текущего лидера дня: сколько дней подряд (с сегодняшним). */
  streak: { days: number; reward: number } | null;
  resetsInMs: number;
  config: { streakRewards: number[]; streakDays: number; minMass: number };
}

export interface FlockMe {
  daily?: FlockDailyBoard;
  /** Рубины за серию дней на 1-м месте, выданные сервером, пока игрока не было (приходят один раз). */
  streakAward?: number;
  /** Какой день серии дал эту награду (1..N); 0 - сумма нескольких непоказанных наград. */
  streakAwardDay?: number;
  rubies: number;
  /** Смарагди (друга валюта). */
  emeralds?: number;
  /** Скільки завдань дня виконано, але ще не взято (крапка на кнопці). */
  questsClaimable?: number;
  ownedSkins: number[];
  selectedSkin: number;
  ownedArtifacts?: number[];
  /** Надетый артефакт (0 - ничего). */
  selectedArtifact?: number;
  /** Последняя просмотренная версия плашки «Що нового». */
  whatsNewSeen?: number;
  /** Приходить лише в тій відповіді, що нарахувала разовий бонус за перший вхід. */
  entryBonus?: number;
  /** Нагорода за колекцію преміум-скінів, нарахована цим запитом (разово). */
  premiumCollection?: number;
  /** Нагорода за колекцію вже отримана. */
  premiumCollectionClaimed?: boolean;
  statsImported: boolean;
  stats: FlockStats;
  /** «Арена»: засчитані перемоги над тигром, кроку до скіна (perSkin) і прогрес поточного кола. */
  coliseum?: { wins: number; perSkin: number; toSkin: number };
  config: { skinPrice: number; premiumSkinPrice?: number; specialSkinPrice?: number; festiveSkinPrice?: number; festiveEmeraldPrice?: number; winterSkinPrices?: Record<number, number>; legendaryForSale?: boolean; legendaryEmeraldPrice?: number; legendaryEmeraldSale?: boolean; emeraldCap?: number; shieldPrice?: number; premiumCollectionReward?: number; artifactPrice?: number; freeSkinIds?: number[]; premiumSkinIds?: number[]; festiveSkinIds?: number[]; specialFrom?: number; hiddenSkins?: number[]; totalSkins: number; top1Reward: number; top1MassThreshold: number; game?: FlockGameConfig };
}

/** Помилка від сервера з машинним кодом (`not_enough`, `already_owned`, ...). */
export class FlockApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code ?? `flock request failed: ${status}`);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new FlockApiError(401, null);
  const res = await apiFetch(`${getHttpApiBase()}/flock${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string } & Record<string, unknown>;
    throw new FlockApiError(res.status, typeof body.code === "string" ? body.code : null, body);
  }
  return (await res.json()) as T;
}

export const fetchFlockMe = () => call<FlockMe>("/me");

/** Скины овечки в «Дудле» (баланс рубинов, купленные ключи, цена). */
export const fetchDoodleSkins = () => call<{ rubies: number; owned: string[]; price: number }>("/doodle/skins");
export const buyDoodleSkin = (key: string) => call<{ rubies: number; skinKey: string }>(`/doodle/skins/${encodeURIComponent(key)}/buy`, { method: "POST" });
export const fetchFlockDaily = () => call<FlockDailyBoard>("/daily");
/** Покупка скіна; `currency` лише для «Святкових» (рубіни за замовчуванням або смарагди), решта скінів за смарагди не продається. */
export const buyFlockSkin = (skinId: number, currency: "ruby" | "emerald" = "ruby") =>
  call<{ rubies?: number; emeralds?: number; skinId: number; premiumCollection?: number }>(`/skins/${skinId}/buy`, { method: "POST", body: JSON.stringify({ currency }) });
export const selectFlockSkin = (skin: number) => call<{ ok: true }>("/skin", { method: "PUT", body: JSON.stringify({ skin }) });
export const buyFlockArtifact = (artifactId: number) => call<{ rubies?: number; emeralds?: number; artifactId: number }>(`/artifacts/${artifactId}/buy`, { method: "POST" });
export const selectFlockArtifact = (artifact: number) => call<{ ok: true }>("/artifact", { method: "PUT", body: JSON.stringify({ artifact }) });
export const importFlockStats = (stats: FlockStats) =>
  call<{ imported: boolean; stats: FlockStats }>("/stats/import", { method: "POST", body: JSON.stringify(stats) });
export const markWhatsNewSeen = (version: number) =>
  call<{ whatsNewSeen: number }>("/whats-new", { method: "PUT", body: JSON.stringify({ version }) });

/** Вікно-оголошення при вході в застосунок: що переглянуто (GET) і позначка «переглянуто» (PUT). */
export const fetchAnnouncement = () => call<{ seen: number; gameSeen: number; hasChats: boolean }>("/announcement");
export const markAnnouncementSeen = (version: number) => call<{ seen: number }>("/announcement", { method: "PUT", body: JSON.stringify({ version }) });

/** Лобі режиму «Замки»: скільки людей на кожній стороні (без входу в арену). */
export const fetchCastlesLobby = () => call<import("./flockCastles").CastlesLobby>("/castles/lobby");

/** Лобі режиму «Снежки»: те саме, що «Замки» (без входу в арену). */
export const fetchSnowLobby = () => call<import("./flockCastles").CastlesLobby>("/snow/lobby");

/** Лобі режиму «Лабіринт»: чи ввімкнено, фаза раунду (0 набір, 1 відлік, 2 гонка, 3 підсумки) і скільки людей (без входу в арену). */
export interface MazeLobbyInfo {
  enabled: boolean;
  phase: number;
  leftMs: number;
  humans: number;
  max: number;
}
export const fetchMazeLobby = () => call<MazeLobbyInfo>("/maze/lobby");

/** Щоденні завдання (GET /flock/quests). */
export interface FlockQuest {
  slot: number;
  id: string;
  kind: string;
  target: number;
  progress: number;
  claimed: boolean;
  done: boolean;
  reward: { type: "rubies" | "emeralds"; amount: number };
}
export interface FlockQuestsView {
  day: string;
  resetInMs: number;
  quests: FlockQuest[];
  claimable: number;
}
export const fetchFlockQuests = () => call<FlockQuestsView>("/quests");
export const claimFlockQuest = (slot: number) =>
  call<FlockQuestsView & { type: "rubies" | "emeralds"; amount: number; balance: number }>(`/quests/${slot}/claim`, { method: "POST" });

/** «Складні досягнення» (GET /flock/achievements): серія днів гри, маса за життя, збір особливих скінів; нагорода - смарагди. */
export interface FlockAchievement {
  key: "streak" | "mass" | "specials";
  progress: number;
  target: number;
  done: boolean;
  claimed: boolean;
  reward: { type: "emeralds"; amount: number };
  /** Серия: секунды живой игры за сегодня и порог дня. */
  todaySec?: number;
  needSec?: number;
}
export interface FlockAchievementsView {
  items: FlockAchievement[];
  claimable: number;
  emeraldDailyCap: number;
}
export const fetchFlockAchievements = () => call<FlockAchievementsView>("/achievements");
export const claimFlockAchievement = (key: FlockAchievement["key"]) =>
  call<FlockAchievementsView & { type: "emeralds"; amount: number; balance: number }>(`/achievements/${key}/claim`, { method: "POST" });
