"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { suspendAppBackground } from "@/lib/appBackgroundStore";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Crown, Info, Lock, MoreVertical, Play, Swords, Volume2, X, Trophy } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { ChatBubbleIcon, EmeraldIcon, QuestScrollIcon, SnowballIcon } from "@/components/icons/game";
import { BONUS_ICON_COMPONENTS, BonusIcon, EagleEyeIcon, FirefliesJarIcon, LanternIcon, PipeIcon, StarfallIcon, WindIcon, WingsIcon } from "@/components/icons/game";
import { TOTAL_SKINS, HIDDEN_SKIN_IDS, FESTIVE_SKIN_ROWS, isFestiveSkin, isLegendarySkin, isLobbySelectableSkin, LEGENDARY_SKIN_ROWS, LOBBY_FREE_SKIN_ROWS, isWinterSkin, isPaidSkin, isPremiumSkin, isSpecialSkin, PAID_SKIN_IDS, PREMIUM_SKIN_IDS, SPECIAL_SKIN_IDS } from "@/lib/rubies";
import { visibleSkinIds } from "./flockSkinVisibility";
import { getDirectApiOrigin } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { FlockClient, type CircleEndInfo, type DeathInfo, type FlockMode, type FlockNotice, type FlockStatus, type RewardInfo } from "./flockClient";
import { useSetWalletRubies } from "@/hooks/useWallet";
import { buyFlockArtifact, buyFlockSkin, fetchFlockMe, FlockApiError, importFlockStats, markWhatsNewSeen, selectFlockArtifact, selectFlockSkin, type FlockMe } from "./flockApi";
import { LOBBY_ARTIFACT_IDS, LOBBY_HIDDEN_ARTIFACT_IDS, artifactIconSrc, isEmeraldArtifact } from "./flockArtifacts";
import { artifactDescParams } from "./flockInfoData";
import { PERK_ICON, perkList, perksOf } from "./flockSkinPerks";
import FlockInvite from "./FlockInvite";
import { clipCustom, CUSTOM_COOLDOWN_MS, CUSTOM_MAX_LEN, customLen, loadHidePhrases, PHRASES, saveHidePhrases, toPhraseLang } from "./flockPhrases";
import { isResumable, loadFlockSession } from "./flockSession";
import FlockDailyBoard from "./FlockDailyBoard";
import FlockInfo from "./FlockInfo";
import { FlockColiseumHud, TigerResultCard } from "./FlockColiseumHud";
import colStyles from "./FlockColiseum.module.scss";
import type { ColiseumHud } from "./flockColiseum";
import type { TigerResult } from "./flockClient";
import FlockQuests from "./FlockQuests";
import FlockModes from "./FlockModes";
import { requestOnboardingHint } from "@/components/Onboarding/onboardingBus";
import FlockMazeLobby from "./FlockMazeLobby";
import { MAZE_MODE_READY, mazeAdapter } from "./flockMazeAdapter";
import FlockRaceHud, { RaceResultsCard } from "./FlockRaceHud";
import type { RaceHudData, RaceResults, RaceToast } from "./flockRace";
import { applyReward, hudOf, type RaceEventMsg } from "./flockRaceNet";
import FlockCastlesLobby from "./FlockCastlesLobby";
import FlockChatFeed from "./FlockChatFeed";
import FlockCustomInput from "./FlockCustomInput";
import { feedStore } from "./flockFeedStore";
import FlockCastleHud, { CastleEndCard, type CastleHudData } from "./FlockCastleHud";
import type { CastleEndInfo, CastleEvent, CastleRewardInfo, CastlesGameConfig, Team } from "./flockCastles";
import castleStyles from "./FlockCastles.module.scss";
import FlockSheet from "./FlockSheet";
import CurrencyShop, { type ShopTab } from "@/components/CurrencyShop/CurrencyShop";
import FlockLobbySkins, { type GridTile } from "./FlockLobbySkins";
import FlockLobbyQuests from "./FlockLobbyQuests";
import lobby from "./FlockLobby.module.scss";
import FlockSoundSettings, { FlockSoundButton } from "./FlockSoundSettings";
import { installFlockSoundUnlock, playFlockSound, setFlockSoundPaused, setFlockSoundRunning } from "./flockSound";
import { resetFlockSoundLoops, tickFlockSound } from "./flockSoundDirector";
import { releaseValley } from "./flockValleyArt";
import FlockWhatsNew from "./FlockWhatsNew";
import { createMatchTracker, questDifficulty, skinCategory, skinCurrency } from "./flockAnalytics";
import { track } from "@/lib/analytics";
import { decideAnnouncement, loadLocalSeen, saveLocalSeen, type Announcement } from "./flockWhatsNewLogic";
import { joystickDir, inputChanged, pointerDir, type Dir } from "./flockInputMath";
import { useAuth } from "@/hooks/useAuth";
import { drawMinimap, drawScene, THEMES, BONUS_ICON, type Theme } from "./flockRender";
import SkinPreview from "./FlockSkinPreview";
import { createHoldTracker } from "./flockHold";
import {
  clearLegacyFlockStats,
  EMPTY_FLOCK_STATS,
  loadLegacyFlockStats,
  type FlockStats,
} from "./flockStats";
import styles from "./FlockMiniGame.module.scss";
import { MAX_DPR, dprFromUrl, fpsMeter, disposeFpsMeter } from "./flockFps";
import { AdaptiveDpr, budgetForDevice } from "./flockAdaptiveDpr";

/** Скільки місць показує таблиця в матчі; гравець поза ними бачить свій рядок окремо під списком. */
const BOARD_SIZE = 5;
const BOARD_COLLAPSED_KEY = "christapp:flockBoardCollapsed";

type Props = {
  open: boolean;
  userId: string;
  /** Арена з посилання-запрошення (для нового входу). */
  arenaId?: number | null;
  onClose: () => void;
};

type Hud = {
  total: number;
  rank: number;
  alive: number;
  top: { pid: number; mass: number; name: string; bot?: boolean }[];
  /** pid друзей на арене (подсветка в таблице лидеров). */
  friends: ReadonlySet<number>;
  /** Держатель серії днів на 1-му місці (pid на арені) і скільки днів. */
  streak: { pid: number; days: number } | null;
  selfPid: number;
  effects: { kind: string; remainingMs: number; totalMs: number }[];
  arenaId: number | null;
  /** «Прискорення»: сервер його підтримує, зараз достатньо маси (кнопка активна) і воно діє просто зараз. */
  sprintSupported: boolean;
  sprintReady: boolean;
  sprintActive: boolean;
  /** Режим «Звужуване коло»: стадія/фаза кола (null - звичайна арена). */
  circle: { phase: "warmup" | "hold" | "shrink" | "final"; leftMs: number; stage: number; stages: number } | null;
  /** «Вітер»: попередження (warn) або снос (active) з напрямком (рад); null - вітру нема. */
  wind: { phase: "warn" | "active"; angle: number } | null;
  /** Своя клітина зараз під «Сопілкою пастуха» (коротка підказка «Тебе кличе сопілка!»). */
  pipeCalled: boolean;
  /** Режим «Замки»: шапка матчу (null - інший режим або ще нема `cm`). */
  castle: CastleHudData | null;
  /** Карта «Арена»: HUD хвиль (з таймером паузи, що тікає локально); null - інша карта. */
  coliseum: { hud: ColiseumHud; nextMs: number; leftMs: number | null; carry: number; carryMax: number } | null;
  /** «Снежная деревня»: снежки в кармане (null - другая карта). */
  snow: { carry: number; carryMax: number } | null;
  /** «Лабіринт»: HUD гонки (null - інший режим). */
  race: RaceHudData | null;
};

/** Ключи названий карт (flock.mapNames) по номеру карты FLOCK_MAPS (индекс 11 свободен: карта «Затонулые руины» удалена). */
const MAP_KEYS = ["meadow", "grove", "frost", "volcano", "lake", "night", "sky", "coliseum", "candy", "treasure", "terraces", "terraces", "swamp", "snowvillage", "bethlehem", "snowfight", "frostvalley"] as const;

const EMPTY_HUD: Hud = { total: 0, rank: 0, alive: 0, top: [], friends: new Set(), streak: null, selfPid: 0, effects: [], arenaId: null, sprintSupported: false, sprintReady: false, sprintActive: false, circle: null, wind: null, pipeCalled: false, castle: null, coliseum: null, snow: null, race: null };
const MINIMAP_SIZE = 96;
/** Максимум пікселів буфера ігрового канвасу (≈1080p): вище - зменшуємо ефективний DPR, вигляд майже не змінюється. */
const MAX_CANVAS_PX = 2_400_000;
const SKIN_KEY = "christapp:flock:skin";
/** Дзеркало FLOCK_CONFIG.phrases.cooldownMs на сервері (лише для сірих кнопок; ліміт тримає сервер). */
const PHRASE_COOLDOWN_MS = 3000;

function currentTheme(): Theme {
  if (typeof document === "undefined") return THEMES.dark;
  return document.documentElement.dataset.theme === "light" ? THEMES.light : THEMES.dark;
}

/** Запомнить выбранный облик сразу при выборе (а не только при входе в игру) и на сервере: после перезагрузки, смерти, смены устройства он не слетает на белый. Ключ по пользователю; старый общий ключ читается как запасной. */
const skinKey = (userId: string | undefined) => (userId ? `${SKIN_KEY}:${userId}` : SKIN_KEY);

function saveSkin(id: number, userId?: string) {
  try {
    localStorage.setItem(skinKey(userId), String(id));
  } catch {
    /* сховище недоступне */
  }
  // профиль на сервере - основной источник (все устройства); localStorage только запасной
  void selectFlockSkin(id).catch(() => undefined);
}

function loadSkin(userId?: string) {
  try {
    let raw = localStorage.getItem(skinKey(userId));
    // общий старый ключ: только как запасной и только для бесплатных (владелец старого выбора неизвестен)
    if (raw === null && userId) {
      const legacy = localStorage.getItem(SKIN_KEY);
      if (legacy !== null && !isPaidSkin(Number(legacy))) raw = legacy;
    }
    const v = Number(raw);
    return raw !== null && isLobbySelectableSkin(v) ? v : 0;
  } catch {
    return 0;
  }
}

function lagFromEnv() {
  if (typeof window === "undefined") return 0;
  const v = Number(new URLSearchParams(window.location.search).get("flockLag"));
  return Number.isFinite(v) && v > 0 && v < 2000 ? v : 0;
}

/** `?flockDebug=1`: кладе модель в window.__flockModel (для замірів плавності/FPS у браузерних тестах). */
function debugFromEnv() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("flockDebug") === "1";
}

function formatDuration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Показывать ли «Легендарные» облики в лобби (пока скрыты). */
const SHOW_LEGENDARY_SKINS = false;
const SHOW_SPECIAL_AND_PREMIUM_SKINS: boolean = false;

export default function FlockMiniGame({ open, userId, arenaId = null, onClose }: Props) {
  // Навбар і лампочка теми не потрібні на арені — ні на маршруті /games/flock, ні в модалці з чату.
  useFullscreenMode(open);
  // «Отара» рисует свою сцену: корневой фон приложения на это время не показываем.
  useEffect(() => (open ? suspendAppBackground() : undefined), [open]);

  const t = useTranslations("flock");
  const locale = useLocale();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);
  const clientRef = useRef<FlockClient | null>(null);
  const dirRef = useRef<Dir>({ angle: 0, power: 0 });
  const throwHeldRef = useRef(false);
  /** Короткий тап W (< такта отправки 100 мс) не должен теряться: нажатие «защёлкивается» до ближайшей отправки. */
  const throwPulseRef = useRef(false);
  const splitQueuedRef = useRef(false);
  /** Кнопка / Shift «Прискорення» утримується. */
  const sprintHeldRef = useRef(false);
  const stepInputRef = useRef({ angle: 0, power: 0, sprint: false });
  const sprintSentRef = useRef(false);
  /** Палец, держащий кнопку «Прискорення»: кнопка может стать неактивной (мало массы) и не получить pointerup - отпускаем по окну. */
  const sprintHoldRef = useRef(createHoldTracker());
  const throwHoldRef = useRef(createHoldTracker());
  const lastSentRef = useRef<{ dir: Dir; at: number } | null>(null);
  const themeRef = useRef<Theme>(currentTheme());
  const stickRef = useRef<{ id: number; bx: number; by: number } | null>(null);
  const maxTotalRef = useRef(0);
  const aspectRef = useRef(1);

  const [status, setStatus] = useState<FlockStatus>("connecting");
  /** Аналитика матча: режим последнего входа и трекер «начало/итог» (срабатывает только на смену статуса). */
  const matchModeRef = useRef<string>("normal");
  const matchTrackerRef = useRef(createMatchTracker());
  const lobbyTrackedRef = useRef(false);
  const matchContext = useCallback(() => {
    const model = clientRef.current?.model;
    return { map: MAP_KEYS[model?.cfg.map ?? 0] ?? MAP_KEYS[0], mode: matchModeRef.current, rank: model?.rank() ?? 0 };
  }, []);
  const [skin, setSkin] = useState(0);
  const skinRef = useRef(0);
  skinRef.current = skin;
  /** Игрок выбрал облик сам / профиль уже применён: серверный выбор не затирает ручной. */
  const skinTouchedRef = useRef(false);
  const skinServerAppliedRef = useRef(false);
  const [stats, setStats] = useState<FlockStats>(EMPTY_FLOCK_STATS);
  const [me, setMe] = useState<FlockMe | null>(null);
  const setWalletRubies = useSetWalletRubies();
  // Общий баланс рубинов приложения (профиль, шапки) повторяет баланс игры.
  const meRubies = me?.rubies;
  useEffect(() => {
    if (typeof meRubies === "number") setWalletRubies(meRubies);
  }, [meRubies, setWalletRubies]);
  const [previewSkin, setPreviewSkin] = useState<number | null>(null);
  /** Надетый артефакт (0 - нет): хранится на сервере, выбирается независимо от скина. */
  const [artifact, setArtifact] = useState(0);
  const [previewArtifact, setPreviewArtifact] = useState<number | null>(null);
  const [artifactConfirming, setArtifactConfirming] = useState(false);
  const [artifactBusy, setArtifactBusy] = useState(false);
  const [artifactError, setArtifactError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  /** Чим платимо за «Святковий» скін (рубіни чи смарагди); для решти скінів завжди рубіни (легендарні - смарагди). */
  const [buyCurrency, setBuyCurrency] = useState<"ruby" | "emerald">("ruby");
  /** Напис «Зорепад!» (id - щоб анімація стартувала знову при повторі події). */
  const [zorepad, setZorepad] = useState<number | null>(null);
  /** «Острів скарбів»: підказка «Міст не витримає» (мітка часу; гасне через 2 с). */
  const [bridgeHint, setBridgeHint] = useState<number | null>(null);
  const [scissorsMsg, setScissorsMsg] = useState<{ id: number; taker: boolean; count: number; gain: number } | null>(null);
  /** Подсказка при подборе «Орлиного зору» (id - чтобы анимация стартовала снова). */
  const [eagleHint, setEagleHint] = useState<number | null>(null);
  /** Підказка при підборі «Сопілки пастуха» і назва карти при вході (3 с). */
  const [pipeHint, setPipeHint] = useState<number | null>(null);
  /** «Ніч»: підказка при підборі «Ліхтарика» / «Пляшки зі світлячками». */
  const [lightHint, setLightHint] = useState<{ kind: "lantern" | "jar"; at: number } | null>(null);
  const [mapToast, setMapToast] = useState<string | null>(null);
  const [reviveMsg, setReviveMsg] = useState<number | null>(null);
  const [bossMsg, setBossMsg] = useState<{ id: number; kind: 1 | 2 | 3; name: string } | null>(null);
  const [reward, setReward] = useState<(RewardInfo & { id: number }) | null>(null);
  const [death, setDeath] = useState<DeathInfo | null>(null);
  /** Идёт показ смерти перед карточкой итогов: управление выключено, HUD приглушён, нажатие пропускает (не раньше 0,4 с). */
  const [dying, setDying] = useState(false);
  const dyingRef = useRef(false);
  const deathLabelRef = useRef<string | null>(null);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  /** «Режими» (окно в лобби), подведение итогов раунда «Звужуване коло» и «раунд ещё идёт» для мёртвого. */
  const [modesOpen, setModesOpen] = useState(false);
  const [circleEnd, setCircleEnd] = useState<(CircleEndInfo & { at: number }) | null>(null);
  /** «Замки»: лобі режиму, підсумок матчу, нагорода, напис події, помилка входу. */
  const [castlesOpen, setCastlesOpen] = useState(false);
  const [snowOpen, setSnowOpen] = useState(false);
  const [mazeOpen, setMazeOpen] = useState(false);
  /** «Лабіринт»: підсумок раунду (картка), тости про поїдання, помилка сітки. */
  const [raceResults, setRaceResults] = useState<RaceResults | null>(null);
  const [raceToasts, setRaceToasts] = useState<RaceToast[]>([]);
  const [raceError, setRaceError] = useState(false);
  const raceToastIdRef = useRef(0);
  const [castleEnd, setCastleEnd] = useState<CastleEndInfo | null>(null);
  const [castleReward, setCastleReward] = useState<CastleRewardInfo | null>(null);
  const [castleToast, setCastleToast] = useState<{ id: number; text: string; good: boolean } | null>(null);
  const [roundWait, setRoundWait] = useState<{ ms: number; at: number } | null>(null);
  /** Текущее время для секунд на карточке итогов и подсказке «раунд ещё идёт» (обновляется таймером, не при рендере). */
  const [nowMs, setNowMs] = useState(0);
  const [isTouch, setIsTouch] = useState(false);
  /** «Топ-5» згорнуто в плашку: вибір зберігається локально, за замовчуванням - згорнуто на телефоні й розгорнуто на ПК. */
  const [boardCollapsed, setBoardCollapsed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<FlockNotice>(null);
  const { patchUser } = useAuth();
  const patchUserRef = useRef(patchUser);
  patchUserRef.current = patchUser;
  /** Разовый бонус за первый вход (показывается один раз в лобби). */
  const [entryBonus, setEntryBonus] = useState(0);
  /** Нагорода за колекцію преміум: з входу (/me) или з покупки последнего скина. */
  const [collectionAward, setCollectionAward] = useState<{ amount: number; fromBuy: boolean } | null>(null);
  const [streakAward, setStreakAward] = useState(0);
  const [streakAwardDay, setStreakAwardDay] = useState(0);
  const [reconnectLeft, setReconnectLeft] = useState(0);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const announcedRef = useRef(false);
  /** Шторка «Про гру» (кнопка «i») и раздел «Артефакти» в лобби: оба каждый раз стартуют свёрнутыми / закрытыми. */
  const [phrasesOpen, setPhrasesOpen] = useState(false);
  const phrasesOpenRef = useRef(false);
  phrasesOpenRef.current = phrasesOpen;
  /** Пауза між фразами (дзеркало серверного ліміту): кнопки сіріють, щоб не здавалось, що фраза "не пішла". */
  const [phraseCooldown, setPhraseCooldown] = useState(false);
  const [hideOthersPhrases, setHideOthersPhrases] = useState(false);
  /** Стрічка повідомлень арени (останні FEED_MAX; лише пам'ять клієнта). */
  /** Свій текст: поле вводу, пауза між повідомленнями, відмова сервера й висота клавіатури (visualViewport). */
  const [customCooldown, setCustomCooldown] = useState(false);
  const [sayNotice, setSayNotice] = useState<string | null>(null);
  const [joinToast, setJoinToast] = useState<{ id: number; name: string; skin: number; top: number | null } | null>(null);
  const boardElRef = useRef<HTMLButtonElement | null>(null);
  const [kbInset, setKbInset] = useState(0);
  const typingRef = useRef(false);
  const customInputRef = useRef<HTMLInputElement | null>(null);
  const hideOthersPhrasesRef = useRef(false);
  const phraseLangRef = useRef(toPhraseLang(locale));
  phraseLangRef.current = toPhraseLang(locale);
  const [infoOpen, setInfoOpen] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [skinsSheetOpen, setSkinsSheetOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  /** Плашка «Завдання виконано» у грі (значення - метка часу появи). */
  const [questToast, setQuestToast] = useState<number | null>(null);
  /** «Арена»: підсумок поразки тигра (картка по центру, зникає сама або за кнопкою). */
  const [colNotice, setColNotice] = useState<{ id: number; kind: "warn" | "reset" } | null>(null);
  const [tigerResult, setTigerResult] = useState<(TigerResult & { id: number }) | null>(null);
  /** Статистика лобби: одна строка, по нажатию разворачивается в три карточки. */
  const [statsOpen, setStatsOpen] = useState(false);
  /** ПК: рекорды и статистика спрятаны в окно, чтобы лобби было пустым от лишнего. */
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [artifactsOpen, setArtifactsOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTab | null>(null);
  const [soundOpen, setSoundOpen] = useState(false);
  /** Версия «Що нового», просмотренная ДО этого открытия игры (для точки «Нове» во вкладке «Оновлення»). */
  const seenBeforeRef = useRef<number | null>(null);
  const resumableAtOpenRef = useRef(false);

  // «Що нового» / «Ласкаво просимо»: решаем один раз за открытие, когда пришёл профиль с сервера.
  useEffect(() => {
    if (!open) {
      announcedRef.current = false;
      seenBeforeRef.current = null;
      setAnnouncement(null);
      setInfoOpen(false);
      feedStore.clear();
      setArtifactsOpen(false);
      setSoundOpen(false);
      return;
    }
    resumableAtOpenRef.current = isResumable(loadFlockSession());
  }, [open]);
  // звук: контекст создаётся первым касанием; пока игра закрыта - приостановлен
  useEffect(() => {
    if (!open) return;
    setFlockSoundRunning(true);
    const off = installFlockSoundUnlock();
    return () => {
      off();
      resetFlockSoundLoops();
      setFlockSoundRunning(false);
    };
  }, [open]);
  // Лобби показано (один раз за открытие игры).
  useEffect(() => {
    if (!open) {
      lobbyTrackedRef.current = false;
      return;
    }
    if (status === "ready" && !lobbyTrackedRef.current) {
      lobbyTrackedRef.current = true;
      track("otara_lobby_open");
    }
  }, [open, status]);
  const onUpdatesViewed = useCallback(
    (version: number) => {
      track("otara_whats_new_open");
      saveLocalSeen(userId, version);
      void markWhatsNewSeen(version).catch(() => undefined);
      setMe((m) => (m ? { ...m, whatsNewSeen: Math.max(m.whatsNewSeen ?? 0, version) } : m));
    },
    [userId],
  );
  const lobbyClickSound = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest?.("button")) playFlockSound("click", { self: true });
  }, []);
  const closeInfo = useCallback(() => setInfoOpen(false), []);
  const closeQuests = useCallback(() => setQuestsOpen(false), []);
  const onQuestsChanged = useCallback((v: { rubies?: number; emeralds?: number; claimable: number }) => {
    setMe((m) => (m ? { ...m, ...(v.rubies !== undefined ? { rubies: v.rubies } : {}), ...(v.emeralds !== undefined ? { emeralds: v.emeralds } : {}), questsClaimable: v.claimable } : m));
  }, []);
  const closeArtifacts = useCallback(() => setArtifactsOpen(false), []);

  // запоминаем «просмотрено» до того, как плашка ниже пометит версию как просмотренную
  useEffect(() => {
    if (!open || !me || seenBeforeRef.current !== null) return;
    seenBeforeRef.current = Math.max(me.whatsNewSeen ?? 0, loadLocalSeen(userId));
  }, [open, me, userId]);
  useEffect(() => {
    if (!open || !me || announcedRef.current) return;
    const a = decideAnnouncement({
      serverSeen: me.whatsNewSeen ?? 0,
      localSeen: loadLocalSeen(userId),
      games: me.stats.games,
      status,
      resumable: resumableAtOpenRef.current,
    });
    if (!a) return;
    announcedRef.current = true;
    setAnnouncement(a);
    track("otara_whats_new_open");
    // «один раз»: помечаем как просмотренное сразу при показе (локально и на сервере)
    saveLocalSeen(userId, a.version);
    void markWhatsNewSeen(a.version).catch(() => undefined);
  }, [open, me, status, userId]);

  useEffect(() => {
    setSkin(loadSkin(userId));
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    setIsTouch(coarse);
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(BOARD_COLLAPSED_KEY);
    } catch {
      /* сховище недоступне - беремо значення за замовчуванням */
    }
    setBoardCollapsed(stored === null ? coarse : stored === "1");
  }, [userId]);

  const toggleBoard = useCallback(() => {
    setBoardCollapsed((prev) => {
      try {
        localStorage.setItem(BOARD_COLLAPSED_KEY, prev ? "0" : "1");
      } catch {
        /* не критично: стан просто не запам'ятається */
      }
      return !prev;
    });
  }, []);

  /** Баланс, куплені скіни й статистика - з сервера; стара статистика з localStorage переноситься один раз. */
  const castlesNumsRef = useRef<CastlesGameConfig>({});
  const castlesNums = ((me?.config.game as Record<string, unknown> | undefined)?.castles ?? {}) as CastlesGameConfig;
  castlesNumsRef.current = castlesNums;
  /** «Замки»: події тіку -> звук і напис (звуки лише наявні). Ref, щоб клієнт не тримав застарілий замикання. */
  /** «Лабіринт»: подія раунду -> тост (поїдання) або закриття картки підсумків (нове лобі). */
  const handleRaceEventRef = useRef<(e: RaceEventMsg) => void>(() => undefined);
  handleRaceEventRef.current = (e) => {
    if (e.k === "lobby" || e.k === "go") setRaceResults(null);
    if (e.k === "eaten" || e.k === "ate") {
      const id = ++raceToastIdRef.current;
      const name = e.k === "eaten" ? e.by : e.name;
      setRaceToasts((prev) => [...prev.slice(-2), { id, kind: e.k === "eaten" ? "eatenBy" : "ate", name }]);
      setTimeout(() => setRaceToasts((prev) => prev.filter((x) => x.id !== id)), 3200);
    }
  };
  const handleCastleEventsRef = useRef<(events: CastleEvent[], team: Team | 0, pid: number) => void>(() => undefined);
  handleCastleEventsRef.current = (events, team, pid) => {
    const fight = Boolean(clientRef.current?.model?.cfg.castle?.fight);
    for (const e of events) {
      const good = e.t === team;
      let key: string | null = null;
      let ok = good;
      if (fight) {
        // «Снежки»: бросок (звук только своего), потеря кусочка замка, бонус
        if (e.k === "throw") {
          if (e.p === pid) playFlockSound("throw", { self: true });
        } else if (e.k === "castle") {
          // t - команда, чей кусочек замка отколот (овцу выбили)
          setCastleToast({ id: Date.now() + Math.random(), text: t(good ? "snowfight.toast.pieceMine" : "snowfight.toast.pieceEnemy"), good: !good });
          playFlockSound(good ? "death" : "revive", { self: true });
        } else if (e.k === "bonus" && e.p === pid) {
          setCastleToast({ id: Date.now() + Math.random(), text: t(`snowfight.bonus.${["rapid", "speed", "triple", "shield", "heal"][e.t] ?? "rapid"}`), good: true });
          playFlockSound("bonus", { self: true });
        }
        continue;
      }
      switch (e.k) {
        case "steal":
          key = good ? "toast.stealMine" : "toast.stealEnemy";
          playFlockSound(good ? "bonus" : "eaten", { self: true });
          break;
        case "deliver":
          key = good ? "toast.deliverMine" : "toast.deliverEnemy";
          playFlockSound(good ? "coins" : "eaten", { self: true });
          break;
        case "drop":
          // t - команда вора: його ловлять
          key = good ? "toast.dropMine" : "toast.dropEnemy";
          ok = !good;
          playFlockSound(good ? "eaten" : "bonus", { self: true });
          break;
        case "throw":
          key = good ? "toast.throwMine" : "toast.throwEnemy";
          ok = good;
          playFlockSound("throw", { self: true });
          break;
        case "return":
          key = "toast.returned";
          playFlockSound("bonusEnd", { self: true });
          break;
        case "fall":
          // «Небесні тераси»: t - команда того, хто впав; «Кристальні болота»: той, хто потонув
          if (clientRef.current?.model?.cfg.castle?.kind === "swamp") key = good ? "toast.sinkMine" : "toast.sinkEnemy";
          else key = good ? "toast.fallMine" : "toast.fallEnemy";
          ok = !good;
          playFlockSound("fall", { self: true });
          break;
        case "castle":
          // t - команда, чий замок зруйновано
          key = good ? "toast.castleMine" : "toast.castleEnemy";
          ok = !good;
          playFlockSound(good ? "death" : "revive", { self: true });
          break;
        default:
          break;
      }
      void pid;
      if (key) setCastleToast({ id: Date.now() + Math.random(), text: t(`castles.${key}`, { damage: castlesNums.damage ?? "…" }), good: ok });
    }
  };
  const refreshMe = useCallback(async () => {
    try {
      let data = await fetchFlockMe();
      if (!data.statsImported) {
        const legacy = loadLegacyFlockStats(userId);
        if (legacy) {
          const res = await importFlockStats(legacy);
          clearLegacyFlockStats(userId);
          data = { ...data, stats: res.stats, statsImported: true };
        } else {
          // нічого переносити: позначимо, щоб не питати щоразу
          await importFlockStats(EMPTY_FLOCK_STATS);
          clearLegacyFlockStats(userId);
        }
      }
      setMe(data);
      // Заход в игру засчитан (разовые 20 рубинов получены): список чатов больше не обещает их в промо.
      patchUserRef.current({ flockEntered: true });
      if (data.entryBonus) setEntryBonus(data.entryBonus);
      if (data.premiumCollection) setCollectionAward({ amount: data.premiumCollection, fromBuy: false });
      if (data.streakAward) {
        setStreakAward(data.streakAward);
        setStreakAwardDay(data.streakAwardDay ?? 0);
      }
      setStats(data.stats);
      // обраний скін мусить бути доступним (безкоштовний або куплений)
      // выбранный облик: при первой загрузке берём профиль с сервера (если там не 0), иначе локальный; недоступный не подменяем молча, а сообщаем
      {
        const usable = (id: number) => isLobbySelectableSkin(id) && (!isPaidSkin(id) || data.ownedSkins.includes(id));
        if (process.env.NODE_ENV !== "production" && data.config.totalSkins !== TOTAL_SKINS) console.warn(`[flock] totalSkins сервера (${data.config.totalSkins}) != TOTAL_SKINS клиента (${TOTAL_SKINS})`);
        const cur = skinRef.current;
        let next = cur;
        if (!skinTouchedRef.current && !skinServerAppliedRef.current) {
          skinServerAppliedRef.current = true;
          if (data.selectedSkin !== 0 && usable(data.selectedSkin)) next = data.selectedSkin;
        }
        if (!usable(next)) {
          if (next !== 0) setNotice("skinUnavailable");
          next = 0;
        }
        if (next !== cur) {
          setSkin(next);
          try {
            localStorage.setItem(skinKey(userId), String(next));
          } catch {
            /* ignore */
          }
        }
      }
      // прибраний з лобі артефакт (кадило) не надіваємо, навіть якщо він був обраний раніше
      setArtifact(LOBBY_HIDDEN_ARTIFACT_IDS.includes(data.selectedArtifact ?? 0) ? 0 : (data.selectedArtifact ?? 0));
    } catch {
      /* офлайн: лобі працює з безкоштовними скінами */
    }
  }, [userId]);

  useEffect(() => {
    if (open) void refreshMe();
  }, [open, refreshMe]);

  // тема: стежимо за data-theme на <html>
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => {
      themeRef.current = currentTheme();
    });
    obs.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  // підключення - тільки поки гра відкрита
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let client: FlockClient | null = null;
    setStatus("connecting");
    void (async () => {
      let token = getAuthToken();
      if (!token) {
        try {
          token = await ensureAccessToken();
        } catch {
          token = null;
        }
      }
      if (cancelled) return;
      if (!token) {
        setStatus("error");
        return;
      }
      client = new FlockClient({
        url: `${getDirectApiOrigin()}/flock`,
        token,
        lagMs: lagFromEnv(),
        arenaId,
        autoResume: true,
        onNotice: setNotice,
        onCircleEnd: (info) => setCircleEnd({ ...info, at: Date.now() }),
        onCircleStart: () => setCircleEnd(null),
        onRoundWait: (ms) => setRoundWait({ ms, at: Date.now() }),
        onCastleEvents: (events, team, pid) => handleCastleEventsRef.current(events, team, pid),
        onCastleEnd: (info) => {
          setCastleEnd(info);
          setCastleReward(null);
        },
        onCastleReward: (info) => {
          setCastleReward(info);
          if (typeof info.balance === "number") setMe((m) => (m ? { ...m, rubies: info.balance as number } : m));
        },
        onCastleStart: () => {
          setCastleEnd(null);
          setCastleReward(null);
        },
        onRaceEvent: (e, _pid) => handleRaceEventRef.current(e),
        onRaceResults: (res) => setRaceResults(res),
        onRaceReward: (rw) => {
          setRaceResults((r) => (r ? applyReward(r, rw) : r));
          if (typeof rw.balance === "number") setMe((m) => (m ? { ...m, rubies: rw.balance as number } : m));
        },
        onRaceError: () => setRaceError(true),
        onStatus: (s) => {
          setStatus(s);
          matchTrackerRef.current.onStatus(s, matchContext());
        },
        onZorepad: () => setZorepad(Date.now()),
        onBridgeBlocked: () => setBridgeHint(Date.now()),
        onFeed: (m) => {
          feedStore.push({ pid: m.p, name: m.n, team: m.k, phrase: m.i, text: m.x, at: Date.now() });
        },
        onSayRejected: (reason) => setSayNotice(t(`phrases.rejected.${reason}`)),
        onBoss: (e) => setBossMsg({ id: Date.now(), kind: e.kind, name: e.name }),
        onScissors: (r) => setScissorsMsg({ id: Date.now(), taker: r.taker, count: r.count, gain: r.gain }),
        onRevive: () => setReviveMsg(Date.now()),
        onPlayerJoined: (e) => {
          // одне сповіщення за раз: нове замінює старе; під таблицею лідерів (її висота лише в момент показу)
          const board = boardElRef.current;
          setJoinToast({ id: Date.now(), name: e.name, skin: e.skin, top: board ? board.offsetTop + board.offsetHeight + 8 : null });
        },
        onColiseumNotice: (kind) => setColNotice({ id: Date.now(), kind }),
        onTigerResult: (res) => {
          setTigerResult({ ...res, id: Date.now() });
          setMe((m) =>
            m
              ? {
                  ...m,
                  rubies: typeof res.balance === "number" ? res.balance : m.rubies,
                  emeralds: (m.emeralds ?? 0) + (res.emeralds > 0 ? res.emeralds : 0),
                  ownedSkins: res.skinId !== undefined && !m.ownedSkins.includes(res.skinId) ? [...m.ownedSkins, res.skinId] : m.ownedSkins,
                  coliseum: { wins: res.wins, perSkin: res.perSkin, toSkin: res.toSkin },
                }
              : m,
          );
        },
        onQuestDone: () => {
          setQuestToast(Date.now());
          setMe((m) => (m ? { ...m, questsClaimable: (m.questsClaimable ?? 0) + 1 } : m));
        },
        onReward: (r) => {
          setReward({ ...r, id: Date.now() });
          setMe((m) => (m ? { ...m, rubies: r.balance } : m));
        },
        onDying: (v) => {
          dyingRef.current = v;
          setDying(v);
          const d = clientRef.current?.model?.death;
          deathLabelRef.current = v && d ? (d.kind === "boss" ? t("dead.eatenByBoss") : d.kind === "eat" && d.killerName ? t("dead.eatenBy", { name: d.killerName }) : null) : null;
        },
        onDeath: (info) => {
          setDeath(info);
          // статистику пише сервер; через мить тягнемо оновлену
          setTimeout(() => void refreshMe(), 800);
        },
      });
      clientRef.current = client;
    })();
    return () => {
      cancelled = true;
      matchTrackerRef.current.dispose(matchContext());
      client?.dispose();
      clientRef.current = null;
    };
  }, [open, userId, attempt, arenaId, refreshMe, matchContext]);

  const play = useCallback((mode?: FlockMode) => {
    try {
      localStorage.setItem(skinKey(userId), String(skin));
    } catch {
      /* ignore */
    }
    maxTotalRef.current = 0;
    matchModeRef.current = mode ?? "normal";
    track("otara_play_click");
    requestOnboardingHint("flock.play");
    setDeath(null);
    setReward(null);
    if (isPaidSkin(skin)) void selectFlockSkin(skin).catch(() => undefined);
    setCircleEnd(null);
    setRoundWait(null);
    setModesOpen(false);
    clientRef.current?.join(skin, me?.ownedArtifacts?.includes(artifact) ? artifact : 0, mode, perksOf(me?.config.game, skin));
  }, [skin, artifact, me, userId]);

  /** «Замки»: вхід у матч за обраними стороною й скіном (платні скіни й артефакти в режимі не діють). */
  const playCastles = useCallback((team: Team, skinId: number, castleMap?: number, snow = false) => {
    maxTotalRef.current = 0;
    matchModeRef.current = snow ? "snow" : "castles";
    track("otara_play_click");
    requestOnboardingHint(snow ? "flock.mode.snow" : "flock.mode.castles");
    setDeath(null);
    setReward(null);
    setCircleEnd(null);
    setRoundWait(null);
    setCastleEnd(null);
    setCastleReward(null);
    setModesOpen(false);
    setCastlesOpen(false);
    setSnowOpen(false);
    setMazeOpen(false);
    clientRef.current?.join(skinId, 0, snow ? "snow" : "castles", {}, team, castleMap);
  }, []);

  /** «Лабіринт»: вхід в окрему арену режиму; скін будь-який (лише вигляд), бонуси й артефакти вимкнені. */
  const playMaze = useCallback(() => {
    maxTotalRef.current = 0;
    matchModeRef.current = "maze";
    track("otara_play_click");
    setDeath(null);
    setReward(null);
    setCircleEnd(null);
    setRoundWait(null);
    setCastleEnd(null);
    setRaceResults(null);
    setRaceToasts([]);
    setRaceError(false);
    setModesOpen(false);
    setCastlesOpen(false);
    setSnowOpen(false);
    setMazeOpen(false);
    clientRef.current?.join(skin, 0, "maze", {});
  }, [skin]);
  useEffect(() => {
    mazeAdapter.join = playMaze;
    return () => {
      mazeAdapter.join = null;
    };
  }, [playMaze]);

  // секунды на карточке итогов и в подсказке «раунд ещё идёт» тикают раз в 500 мс
  useEffect(() => {
    if (!circleEnd && !roundWait) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [circleEnd, roundWait]);

  const eagleOn = hud.effects.some((e) => e.kind === "eagle");
  const eagleWasOn = useRef(false);
  useEffect(() => {
    if (eagleOn && !eagleWasOn.current) setEagleHint(Date.now());
    eagleWasOn.current = eagleOn;
  }, [eagleOn]);
  const wingsOn = hud.effects.some((e) => e.kind === "wings");
  const wingsWasOn = useRef(false);
  const [wingsHint, setWingsHint] = useState<number | null>(null);
  useEffect(() => {
    if (wingsOn && !wingsWasOn.current) setWingsHint(Date.now());
    wingsWasOn.current = wingsOn;
  }, [wingsOn]);
  useEffect(() => {
    if (wingsHint === null) return;
    const id = setTimeout(() => setWingsHint(null), 2600);
    return () => clearTimeout(id);
  }, [wingsHint]);
  const pipeOn = hud.effects.some((e) => e.kind === "pipe");
  const pipeWasOn = useRef(false);
  useEffect(() => {
    if (pipeOn && !pipeWasOn.current) setPipeHint(Date.now());
    pipeWasOn.current = pipeOn;
  }, [pipeOn]);
  useEffect(() => {
    if (pipeHint === null) return;
    const id = setTimeout(() => setPipeHint(null), 2600);
    return () => clearTimeout(id);
  }, [pipeHint]);
  const lanternOn = hud.effects.some((e) => e.kind === "lantern");
  const jarOn = hud.effects.some((e) => e.kind === "jar");
  const lanternWasOn = useRef(false);
  const jarWasOn = useRef(false);
  useEffect(() => {
    if (lanternOn && !lanternWasOn.current) setLightHint({ kind: "lantern", at: Date.now() });
    lanternWasOn.current = lanternOn;
  }, [lanternOn]);
  useEffect(() => {
    if (jarOn && !jarWasOn.current) setLightHint({ kind: "jar", at: Date.now() });
    jarWasOn.current = jarOn;
  }, [jarOn]);
  useEffect(() => {
    if (lightHint === null) return;
    const id = setTimeout(() => setLightHint(null), 2600);
    return () => clearTimeout(id);
  }, [lightHint]);
  // назва карти на 3 с при кожному вході на арену (за id арени, а не за кадром)
  const entryArenaId = hud.arenaId;
  useEffect(() => {
    if (entryArenaId === null) return;
    const model = clientRef.current?.model;
    const map = model?.cfg.map ?? 0;
    // «Лабіринт»: замість назви пасовища - підказка «Лабіринт»
    setMapToast(model?.race ? "maze" : (MAP_KEYS[map] ?? MAP_KEYS[0]));
    const id = setTimeout(() => setMapToast(null), 3000);
    return () => clearTimeout(id);
  }, [entryArenaId]);
  useEffect(() => {
    if (eagleHint === null) return;
    const id = setTimeout(() => setEagleHint(null), 2600);
    return () => clearTimeout(id);
  }, [eagleHint]);

  useEffect(() => {
    if (bridgeHint === null) return;
    const id = setTimeout(() => setBridgeHint(null), 2000);
    return () => clearTimeout(id);
  }, [bridgeHint]);

  useEffect(() => {
    if (zorepad === null) return;
    const id = setTimeout(() => setZorepad(null), 2600);
    return () => clearTimeout(id);
  }, [zorepad]);

  useEffect(() => {
    if (scissorsMsg === null) return;
    const id = setTimeout(() => setScissorsMsg(null), 2200);
    return () => clearTimeout(id);
  }, [scissorsMsg]);

  useEffect(() => {
    if (reviveMsg === null) return;
    const id = setTimeout(() => setReviveMsg(null), 2600);
    return () => clearTimeout(id);
  }, [reviveMsg]);

  useEffect(() => {
    if (bossMsg === null) return;
    const id = setTimeout(() => setBossMsg(null), 3200);
    return () => clearTimeout(id);
  }, [bossMsg]);

  useEffect(() => {
    if (colNotice === null) return;
    const id = setTimeout(() => setColNotice(null), 5000);
    return () => clearTimeout(id);
  }, [colNotice]);

  useEffect(() => {
    if (tigerResult === null) return;
    const id = setTimeout(() => setTigerResult(null), 12000);
    return () => clearTimeout(id);
  }, [tigerResult]);

  useEffect(() => {
    if (questToast === null) return;
    const id = setTimeout(() => setQuestToast(null), 4000);
    return () => clearTimeout(id);
  }, [questToast]);

  // «+10»: підпис і анімація зникають самі
  useEffect(() => {
    if (!reward) return;
    const id = setTimeout(() => setReward(null), 3500);
    return () => clearTimeout(id);
  }, [reward]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [moreOpen]);

  /** Просмотр скина в шторке «Усі обліки»: закрытый - на покупку, открытый - без надевания (только сброс просмотра). */
  const peekSkin = (i: number) => {
    setBuyError(null);
    setConfirming(false);
    setPreviewSkin(isPaidSkin(i) && !me?.ownedSkins.includes(i) ? i : null);
  };

  const openSkin = (i: number) => {
    setBuyError(null);
    setConfirming(false);
    if (isPaidSkin(i) && !me?.ownedSkins.includes(i)) {
      setPreviewSkin(i);
      return;
    }
    setPreviewSkin(null);
    skinTouchedRef.current = true;
    setSkin(i);
    saveSkin(i, userId);
    track("otara_skin_selected", { category: skinCategory(i) });
  };

  const buy = async (i: number, currency: "ruby" | "emerald" = "ruby") => {
    setBuying(true);
    setBuyError(null);
    try {
      const res = await buyFlockSkin(i, currency);
      setMe((m) => (m ? { ...m, rubies: res.rubies ?? m.rubies, emeralds: res.emeralds ?? m.emeralds, ownedSkins: [...m.ownedSkins, i].sort((a, b) => a - b), premiumCollectionClaimed: m.premiumCollectionClaimed || Boolean(res.premiumCollection) } : m));
      if (res.premiumCollection) setCollectionAward({ amount: res.premiumCollection, fromBuy: true });
      skinTouchedRef.current = true;
      setSkin(i);
      saveSkin(i, userId);
      playFlockSound("coins", { self: true });
      track("otara_skin_purchased", { category: skinCategory(i), currency: currency === "emerald" ? "emerald" : skinCurrency(i), price: currency === "emerald" ? festiveEmeraldPrice : priceOf(i) });
      setPreviewSkin(null);
      setConfirming(false);
    } catch (e) {
      const code = e instanceof FlockApiError ? e.code : null;
      setBuyError(code === "not_enough" || code === "already_owned" ? code : "generic");
      if (code === "already_owned" || code === "not_enough") void refreshMe();
      setConfirming(false);
    } finally {
      setBuying(false);
    }
  };

  const ownedArtifacts = me?.ownedArtifacts ?? [];
  const artifactRubyPrice = me?.config.artifactPrice ?? 350;
  const artifactPriceOverrides = me?.config.game?.artifactPrices as Record<string, number> | undefined;
  /** Ціна артефакта: «Щит» - у смарагдах (config.shieldPrice), решта - у рубінах. */
  const priceOfArtifact = (id: number) => (isEmeraldArtifact(id) ? (me?.config.shieldPrice ?? 100) : (artifactPriceOverrides?.[String(id)] ?? artifactRubyPrice));
  const walletOfArtifact = (id: number) => (isEmeraldArtifact(id) ? (me?.emeralds ?? 0) : (me?.rubies ?? 0));
  const artifactCurrency = (id: number, size: number) => (isEmeraldArtifact(id) ? <EmeraldIcon size={size} /> : <RubyIcon size={size} />);
  const artifactParams = artifactDescParams(me?.config.game);

  /** Тап по плитке: купленный - надеть/снять, не купленный - панель покупки. */
  const openArtifact = (id: number) => {
    setArtifactError(null);
    setArtifactConfirming(false);
    if (!ownedArtifacts.includes(id)) {
      setPreviewArtifact(id);
      return;
    }
    setPreviewArtifact(null);
    wearArtifact(artifact === id ? 0 : id);
  };

  const wearArtifact = (id: number) => {
    setArtifact(id);
    void selectFlockArtifact(id).catch(() => void refreshMe());
  };

  const buyArtifact = async (id: number) => {
    setArtifactBusy(true);
    setArtifactError(null);
    try {
      const res = await buyFlockArtifact(id);
      setMe((m) => (m ? { ...m, rubies: res.rubies ?? m.rubies, emeralds: res.emeralds ?? m.emeralds, ownedArtifacts: [...(m.ownedArtifacts ?? []), id].sort((a, b) => a - b) } : m));
      playFlockSound("coins", { self: true });
      track("otara_artifact_purchased", { currency: isEmeraldArtifact(id) ? "emerald" : "ruby", price: priceOfArtifact(id) });
      setPreviewArtifact(null);
      setArtifactConfirming(false);
      wearArtifact(id);
    } catch (e) {
      const code = e instanceof FlockApiError ? e.code : null;
      setArtifactError(code === "not_enough" || code === "already_owned" ? code : "generic");
      if (code === "already_owned" || code === "not_enough") void refreshMe();
      setArtifactConfirming(false);
    } finally {
      setArtifactBusy(false);
    }
  };

  // скрытые скины (сервер: config.hiddenSkins) не показываем, пока профиль не загружен - тоже; купленные остаются
  const hiddenSkins = me ? (me.config.hiddenSkins ?? []) : HIDDEN_SKIN_IDS;
  const ownedSkins = me?.ownedSkins ?? null;
  const paidIds = visibleSkinIds(PAID_SKIN_IDS, hiddenSkins, ownedSkins);
  const specialIds = visibleSkinIds(SPECIAL_SKIN_IDS, hiddenSkins, ownedSkins);
  /** Премиум-скины, которые сейчас в продаже (без снятых): их надо собрать для награды. */
  const collectionIds = PREMIUM_SKIN_IDS.filter((id) => !hiddenSkins.includes(id));
  /** Ціна скіна: «Легендарні» - у смарагдах (config.legendaryEmeraldPrice), решта - у рубінах. */
  const priceOf = (i: number) =>
    isLegendarySkin(i)
      ? (me?.config.legendaryEmeraldPrice ?? 80)
      : isWinterSkin(i) ? (me?.config.winterSkinPrices?.[i] ?? 300) : isFestiveSkin(i) ? (me?.config.festiveSkinPrice ?? 100) : isSpecialSkin(i) ? (me?.config.specialSkinPrice ?? 150) : isPremiumSkin(i) ? (me?.config.premiumSkinPrice ?? 200) : (me?.config.skinPrice ?? 50);
  /** «Святкові» можна купити і за смарагди: їхня ціна (config.festiveEmeraldPrice). */
  const festiveEmeraldPrice = me?.config.festiveEmeraldPrice ?? 5;

  /** Строки бонуса скина с иконкой («+10% радіус підбору»). */
  const perkLines = (id: number) => {
    const list = perkList(me?.config.game, id);
    if (list.length === 0) return null;
    return (
      <ul className={styles.perkLines}>
        {list.map((p) => (
          <li key={p.key}>
            <span aria-hidden>{PERK_ICON[p.key]}</span> {t(`perks.${p.key}`, { v: p.value })}
          </li>
        ))}
      </ul>
    );
  };

  /** «Легендарні»: поки закрито продаж за смарагди (сервер: config.legendaryEmeraldSale) - без ціни й кнопки «Купити», замість них «Скоро». */
  const notForSale = (i: number) => isLegendarySkin(i) && !(me?.config.legendaryEmeraldSale ?? false);
  /** Іконка валюти ціни скіна. */
  const priceIcon = (i: number, size: number) => (isLegendarySkin(i) ? <EmeraldIcon size={size} /> : <RubyIcon size={size} />);

  /** Блок покупки «Святкового» скіна: на вибір рубіни або смарагди (дві кнопки з цінами), підтвердження, нестача по кожній валюті. */
  const festiveBuyBlock = (id: number) => {
    const rubyPrice = priceOf(id);
    const emeraldPrice = festiveEmeraldPrice;
    const rubies = me?.rubies ?? 0;
    const emeralds = me?.emeralds ?? 0;
    const rubyMissing = Math.max(0, rubyPrice - rubies);
    const emeraldMissing = Math.max(0, emeraldPrice - emeralds);
    const price = buyCurrency === "emerald" ? emeraldPrice : rubyPrice;
    const choose = (currency: "ruby" | "emerald") => {
      track("otara_skin_purchase_click", { category: skinCategory(id) });
      setBuyCurrency(currency);
      setConfirming(true);
    };
    return (
      <>
        {confirming ? (
          <>
            <span>{t(buyCurrency === "emerald" ? "emeralds.confirmText" : "rubies.confirmText", { name: t(`skins.${id}`), price })}</span>
            <div className={styles.buyButtons}>
              <button type="button" className={styles.primary} disabled={buying} onClick={() => void buy(id, buyCurrency)}>
                {buying ? t("rubies.buying") : t("rubies.confirm")}
              </button>
              <button type="button" className={styles.secondary} disabled={buying} onClick={() => setConfirming(false)}>
                {t("rubies.cancel")}
              </button>
            </div>
          </>
        ) : (
          <>
            {isWinterSkin(id) ? <span>{t(`skinDesc.${id}`)}</span> : null}
            <span>{t("lobby.festivePay")}</span>
            <div className={styles.buyButtons}>
              <button type="button" className={styles.primary} disabled={rubyMissing > 0 || !me} onClick={() => choose("ruby")}>
                {t("rubies.buy", { price: rubyPrice })} <RubyIcon size={14} />
              </button>
              <button type="button" className={styles.primary} disabled={emeraldMissing > 0 || !me} onClick={() => choose("emerald")}>
                {t("rubies.buy", { price: emeraldPrice })} <EmeraldIcon size={14} />
              </button>
              <button type="button" className={styles.secondary} onClick={() => setPreviewSkin(null)}>
                {t("rubies.cancel")}
              </button>
            </div>
            {me && rubyMissing > 0 ? <span className={styles.missing}>{t("rubies.missing", { count: rubyMissing })}</span> : null}
            {me && emeraldMissing > 0 ? <span className={styles.missing}>{t("emeralds.progress", { have: Math.min(emeralds, emeraldPrice), need: emeraldPrice })}</span> : null}
          </>
        )}
        {buyError ? <span className={styles.error}>{buyError === "not_enough" && buyCurrency === "emerald" ? t("emeralds.notEnough") : t(`rubies.errors.${buyError}`)}</span> : null}
      </>
    );
  };

  /** Блок покупки скина id в карточке облика: цена, подтверждение, «Скоро» для закрытых легендарных, ошибки. */
  const buyBlock = (id: number) => {
    if (notForSale(id)) {
      return (
        <>
          <span>{t("rubies.soonForSale")}</span>
          <div className={styles.buyButtons}>
            <button type="button" className={styles.secondary} onClick={() => setPreviewSkin(null)}>
              {t("rubies.cancel")}
            </button>
          </div>
        </>
      );
    }
    if (isFestiveSkin(id)) return festiveBuyBlock(id);
    const price = priceOf(id);
    const wallet = isLegendarySkin(id) ? (me?.emeralds ?? 0) : (me?.rubies ?? 0);
    const missing = Math.max(0, price - wallet);
    return (
      <>
        {confirming ? (
          <>
            <span>{t(isLegendarySkin(id) ? "emeralds.confirmText" : "rubies.confirmText", { name: t(`skins.${id}`), price })}</span>
            <div className={styles.buyButtons}>
              <button type="button" className={styles.primary} disabled={buying} onClick={() => void buy(id)}>
                {buying ? t("rubies.buying") : t("rubies.confirm")}
              </button>
              <button type="button" className={styles.secondary} disabled={buying} onClick={() => setConfirming(false)}>
                {t("rubies.cancel")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={styles.buyButtons}>
              <button type="button" className={styles.primary} disabled={missing > 0 || !me} onClick={() => {
                track("otara_skin_purchase_click", { category: skinCategory(id) });
                setConfirming(true);
              }}>
                {t("rubies.buy", { price })} {priceIcon(id, 14)}
              </button>
              <button type="button" className={styles.secondary} onClick={() => setPreviewSkin(null)}>
                {t("rubies.cancel")}
              </button>
            </div>
            {missing > 0 && me ? (
              <span className={styles.missing}>{isLegendarySkin(id) ? t("emeralds.progress", { have: Math.min(wallet, price), need: price }) : t("rubies.missing", { count: missing })}</span>
            ) : null}
          </>
        )}
        {buyError ? <span className={styles.error}>{buyError === "not_enough" && isLegendarySkin(id) ? t("emeralds.notEnough") : t(`rubies.errors.${buyError}`)}</span> : null}
      </>
    );
  };

  const lobbyTabs = [
    { key: "regular" as const, ids: [...LOBBY_FREE_SKIN_ROWS.flat(), ...paidIds] },
    { key: "festive" as const, ids: visibleSkinIds(FESTIVE_SKIN_ROWS.flat(), hiddenSkins, ownedSkins) },
    /* «Особенные» и «Премиум» скрыты из лобби (вернуть: SHOW_SPECIAL_AND_PREMIUM_SKINS = true). */
    { key: "special" as const, ids: SHOW_SPECIAL_AND_PREMIUM_SKINS ? specialIds : [] },
    { key: "premium" as const, ids: SHOW_SPECIAL_AND_PREMIUM_SKINS ? visibleSkinIds(PREMIUM_SKIN_IDS, hiddenSkins, ownedSkins) : [] },
    /* «Легендарные» пока скрыты из лобби (вернуть: SHOW_LEGENDARY_SKINS = true). */
    { key: "legendary" as const, ids: SHOW_LEGENDARY_SKINS ? LEGENDARY_SKIN_ROWS.flat() : [] },
  ].filter((x) => x.ids.length > 0);

  const skinButton = (i: number, grid?: GridTile) => {
    const locked = isPaidSkin(i) && !me?.ownedSkins.includes(i);
    const hasPerk = perkList(me?.config.game, i).length > 0;
    return (
      <button
        key={i}
        type="button"
        role="radio"
        aria-checked={grid ? grid.focused : skin === i}
        aria-label={locked ? `${t(`skins.${i}`)}: ${t("rubies.locked")}, ${notForSale(i) ? t("rubies.soon") : t("rubies.price", { price: priceOf(i) })}` : t(`skins.${i}`)}
        title={t(`skins.${i}`)}
        className={`${styles.skin} ${isPremiumSkin(i) ? styles.skinPremium : ""} ${isSpecialSkin(i) ? styles.skinSpecial : ""} ${isFestiveSkin(i) ? styles.skinFestive : ""} ${(grid ? grid.focused : (previewSkin ?? skin) === i) ? styles.skinActive : ""} ${locked ? styles.skinLocked : ""}`}
        onClick={grid ? grid.onPick : () => openSkin(i)}
      >
        <SkinPreview skinId={i} />
        {hasPerk ? <span className={styles.perkBadge} title={t("premiumCollection.perkBadge")} aria-hidden /> : null}
        {locked ? (
          <>
            <span className={styles.lockBadge}>
              <Lock size={12} aria-hidden />
            </span>
            <span className={styles.priceTag}>
              {notForSale(i) ? (
                t("rubies.soon")
              ) : (
                <>
                  {priceIcon(i, 11)}
                  {priceOf(i)}
                </>
              )}
            </span>
          </>
        ) : null}
      </button>
    );
  };

  // --- цикл відмальовки: жодних React-рендерів на кадр ---
  // reconnecting: звʼязок обірвався, але екран гри лишається (овечка чекає на сервері)
  const playing = status === "playing" || status === "reconnecting";
  const reconnecting = status === "reconnecting";
  useEffect(() => {
    setFlockSoundPaused(reconnecting);
  }, [reconnecting]);
  // музыка в лобби отключена (по просьбе): мелодии карт в самой игре не затронуты

  useEffect(() => {
    if (!reconnecting) return;
    const tick = () => {
      const s = loadFlockSession();
      setReconnectLeft(s ? Math.max(0, Math.ceil((s.pauseMs - (Date.now() - s.savedAt)) / 1000)) : 0);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [reconnecting]);

  /** Явний вихід: сервер прибирає овечку одразу, без паузи. */
  /** «Арена»: після поразки гравця повертає в лобі (через мить після картки підсумків). */
  const toLobby = useCallback(() => {
    clientRef.current?.toLobby();
    setDeath(null);
  }, []);
  /** Кнопка «Ривок»: короткий імпульс «утримання» - сервер і передбачення стартують ривок по фронту. */
  const pulseRaceDash = useCallback(() => {
    sprintHeldRef.current = true;
    setTimeout(() => {
      sprintHeldRef.current = false;
    }, 180);
  }, []);
  const arenaDeath = status === "dead" && !!death && !!clientRef.current?.model?.coliseum;
  useEffect(() => {
    if (!arenaDeath) return;
    const id = setTimeout(toLobby, 8000);
    return () => clearTimeout(id);
  }, [arenaDeath, toLobby]);
  const handleClose = useCallback(() => {
    clientRef.current?.leave();
    clientRef.current = null;
    onClose();
  }, [onClose]);
  useEffect(() => {
    if (!open || !playing) return;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d", { alpha: false });
    const mini = miniRef.current;
    const mctx = mini?.getContext("2d");
    if (!cv || !ctx) return;
    let raf = 0;
    const debug = debugFromEnv();
    let last = performance.now();
    let lastMini = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const forcedDpr = dprFromUrl(window.location.search);
    const meter = fpsMeter();
    // авто-разрешение: кадры не укладываются в бюджет -> внутренний DPR плавно ниже, есть запас -> возвращается (?dpr= отключает)
    const adaptive = forcedDpr ? null : new AdaptiveDpr({ budgetMs: budgetForDevice(window.matchMedia("(pointer: coarse)").matches) });
    const resize = () => {
      const r = cv.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      // на ПК канвас великий (Retina 1440x900 при DPR 2 = 5 млн px, 2560x1440 = 15 млн): ліміт пікселів буфера, інакше заливка землі в кадрі впирається в fill-rate
      // ?dpr=1|2|3 задаёт разрешение вручную (для сравнения), иначе: не выше MAX_DPR и бюджета пикселей
      dpr = forcedDpr ?? Math.max(0.75, Math.min(MAX_DPR, window.devicePixelRatio || 1, Math.sqrt(MAX_CANVAS_PX / (w * h))) * (adaptive?.scale ?? 1));
      aspectRef.current = w / h;
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (cv.width !== bw || cv.height !== bh) {
        cv.width = bw;
        cv.height = bh;
      }
      if (meter) {
        meter.canvasW = cv.width;
        meter.canvasH = cv.height;
        meter.dpr = dpr;
        meter.adaptiveScale = adaptive?.scale ?? 1;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    if (mini) {
      const d = Math.min(2, window.devicePixelRatio || 1);
      mini.width = mini.height = MINIMAP_SIZE * d;
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const model = clientRef.current?.model;
      if (!model) return;
      const dt = (now - last) / 1000;
      last = now;
      const workStart = performance.now();
      meter?.frame(now, dt * 1000);
      model.aspect = aspectRef.current;
      const stepInput = stepInputRef.current;
      stepInput.angle = dirRef.current.angle;
      stepInput.power = model.death ? 0 : dirRef.current.power;
      stepInput.sprint = sprintHeldRef.current;
      model.step(dt, stepInput, now);
      // показ смерти закончился (время вышло или пропущен): карточка итогов
      if (model.death && model.deathFinished(now)) clientRef.current?.finishDeath();
      tickFlockSound(model, now);
      if (debug) (window as unknown as { __flockModel?: unknown }).__flockModel = model;
      if (model.total > maxTotalRef.current) maxTotalRef.current = model.total;
      drawScene(ctx, model, {
        width: w,
        height: h,
        dpr,
        time: now / 1000,
        theme: themeRef.current,
        selfAngle: dirRef.current.angle,
        showNames: true,
        botLabel: "",
        phraseLang: phraseLangRef.current,
        hideOthersPhrases: hideOthersPhrasesRef.current,
        deathLabel: deathLabelRef.current,
        stats: meter?.stats,
        lowFx: adaptive?.lowFx ?? false,
      });
      if (adaptive && adaptive.frame(now, dt * 1000, performance.now() - workStart)) resize();
      if (meter) meter.lowFx = adaptive?.lowFx ?? false;
      if (mctx && now - lastMini > 120) {
        lastMini = now;
        drawMinimap(mctx, model, MINIMAP_SIZE, Math.min(2, window.devicePixelRatio || 1), themeRef.current);
      }
    };
    raf = requestAnimationFrame(frame);

    // HUD оновлюємо рідко (4 Гц), а не щокадру
    const hudTimer = setInterval(() => {
      const model = clientRef.current?.model;
      if (!model) return;
      setHud({
        total: model.total,
        rank: model.rank(),
        alive: model.board.alive,
        top: model.board.top,
        friends: model.friends,
        streak: model.streak,
        selfPid: model.cfg.pid,
        arenaId: model.cfg.arenaId,
        effects: model.effects.map((e) => ({ ...e })),
        sprintSupported: Boolean(model.cfg.speed.sprint) && !model.race,
        sprintReady: model.sprintReady(),
        sprintActive: model.sprintActive,
        circle: model.cfg.mode === "circle" ? model.circleStatus(performance.now()) : null,
        wind: (() => {
          const w = model.windStatus(performance.now());
          return w ? { phase: w.phase, angle: w.angle } : null;
        })(),
        pipeCalled: performance.now() - model.pipeCalledAt < 1500,
        coliseum: model.coliseum && model.coliseumHud ? { hud: model.coliseumHud, nextMs: Math.max(0, (model.coliseumHud.next ?? 0) - (performance.now() - model.coliseumHudAt)), carry: model.carry, carryMax: model.carryMax, leftMs: model.coliseumHud.tl === undefined ? null : Math.max(0, model.coliseumHud.tl - (performance.now() - model.coliseumHudAt)) } : null,
        snow: model.snow ? { carry: model.snowCarry, carryMax: model.snowCarryMax } : null,
        race: model.race ? hudOf(model.race, performance.now()) : null,
        castle: (() => {
          const cs = model.castle;
          const cc = model.cfg.castle;
          if (!cc) return null;
          const now = performance.now();
          return {
            ph: cs?.ph ?? 0,
            leftMs: model.castleLeftMs(now),
            sc: cs?.sc ?? [0, 0],
            hp: cs?.hp ?? [100, 100],
            hpMax: cs?.hpMax ?? 100,
            st: cs?.st ?? [0, 0],
            hu: cs?.hu ?? [0, 0],
            team: cc.team,
            carrying: model.carryingStone(),
            sp: cs?.sp ?? 0,
            rsMs: model.castleRespawnMs(now),
            fall: cs?.fl ?? 0,
            swamp: cc.kind === "swamp",
            fight: cc.fight ? { hits: cc.fight.hits, mine: model.castle?.ht ?? 0, bf: model.castle?.bf ?? [0, 0, 0] } : undefined,
            nums: castlesNumsRef.current,
          };
        })(),
      });
    }, 250);

    // ввід: не частіше за тік сервера (10/с) - зайві повідомлення сервер усе одно відкине; лише при зміні + keepalive
    const sendTimer = setInterval(() => {
      const client = clientRef.current;
      if (!client) return;
      const dir = dirRef.current;
      const split = splitQueuedRef.current;
      const thr = throwHeldRef.current || throwPulseRef.current;
      throwPulseRef.current = false;
      splitQueuedRef.current = false;
      const nowMs = performance.now();
      const prev = lastSentRef.current;
      // пока «Прискорення» утримується - шлём ввод каждый такт (сервер держит его ~0.45 с после последнего пакета)
      const sprint = sprintHeldRef.current;
      const sprintChanged = sprint !== sprintSentRef.current;
      // «Замки»: кидок - одноразовий (не повторюється, поки утримують клавішу)
      if (thr && client.model?.castle) throwHeldRef.current = false;
      if (split || thr || sprint || sprintChanged || inputChanged(prev?.dir ?? null, dir, prev ? nowMs - prev.at : 1e9)) {
        sprintSentRef.current = sprint;
        client.sendInput(dir, split, thr, aspectRef.current, sprint);
        lastSentRef.current = { dir: { ...dir }, at: nowMs };
      }
    }, 100);

    return () => {
      cancelAnimationFrame(raf);
      resetFlockSoundLoops();
      releaseValley();
      ro.disconnect();
      clearInterval(hudTimer);
      clearInterval(sendTimer);
      disposeFpsMeter();
    };
  }, [open, playing]);

  // клавіатура: пробіл - розділитись, W - кинути
  useEffect(() => {
    if (!open) return;
    const down = (e: KeyboardEvent) => {
      // у полі свого тексту пробіл/W/T - звичайні літери, а не «розділитись»/«кинути»/панель; Escape закриває панель
      const el0 = e.target as HTMLElement | null;
      if (el0 && (el0.tagName === "INPUT" || el0.tagName === "TEXTAREA" || el0.isContentEditable)) {
        if (e.code === "Escape" && playing) setPhrasesOpen(false);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        // «Лабіринт»: пробіл - «Ривок» (по фронту натискання), поділу в режимі нема
        if (clientRef.current?.model?.race) sprintHeldRef.current = true;
        else if (!e.repeat) splitQueuedRef.current = true;
      } else if (e.code === "KeyF" && playing && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // «Арена»: постріл стрілою; «Снежная деревня»: бросок снежка (каждая кнопка работает только на своей карте)
        clientRef.current?.sendArrow();
        clientRef.current?.sendSnowball();
      } else if (e.code === "KeyW") {
        throwHeldRef.current = true;
        throwPulseRef.current = true;
      } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        sprintHeldRef.current = true;
      } else if (e.code === "KeyT" && playing && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const el = e.target as HTMLElement | null;
        if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
        setPhrasesOpen((v) => !v);
      } else if (e.code === "Escape" && playing) {
        // Esc: спершу закриває панель фраз, інакше повертає в лобі (явний вихід з арени)
        if (phrasesOpenRef.current) setPhrasesOpen(false);
        else {
          clientRef.current?.toLobby(true);
          setDeath(null);
        }
      } else if (e.code === "Escape" && !playing) {
        handleClose();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && clientRef.current?.model?.race) sprintHeldRef.current = false;
      if (e.code === "KeyW") throwHeldRef.current = false;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") sprintHeldRef.current = false;
    };
    // окно потеряло фокус / приложение свёрнуто / вкладка скрыта - keyup и pointerup могут не прийти: отпускаем всё зажатое
    const sprintHold = sprintHoldRef.current;
    const throwHold = throwHoldRef.current;
    const release = () => {
      sprintHold.releaseAll();
      throwHold.releaseAll();
      sprintHeldRef.current = false;
      throwHeldRef.current = false;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") release();
    };
    // приложение свёрнуто: pointerup/keyup не придут - отпускаем джойстик и кнопки, иначе овечка «едет» сама, пока игрок в другом приложении
    const onHidden = () => {
      if (document.visibilityState !== "hidden") return;
      sprintHeldRef.current = false;
      throwHeldRef.current = false;
      stickRef.current = null;
      dirRef.current = { angle: dirRef.current.angle, power: 0 };
      if (stickBaseRef.current) stickBaseRef.current.style.display = "none";
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onHidden);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const releasePointer = (e: PointerEvent) => {
      sprintHold.release(e.pointerId);
      throwHold.release(e.pointerId);
      sprintHeldRef.current = sprintHold.held;
      throwHeldRef.current = throwHold.held;
    };
    window.addEventListener("blur", release);
    window.addEventListener("pagehide", release);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerup", releasePointer);
    window.addEventListener("pointercancel", releasePointer);
    return () => {
      window.removeEventListener("pointerup", releasePointer);
      window.removeEventListener("pointercancel", releasePointer);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onHidden);
      window.removeEventListener("pagehide", release);
      document.removeEventListener("visibilitychange", onVisibility);
      sprintHold.releaseAll();
      throwHold.releaseAll();
      sprintHeldRef.current = false;
    };
  }, [open, playing, handleClose]);

  // збережена настройка «Ховати чужі фрази»
  useEffect(() => {
    if (!open) return;
    const v = loadHidePhrases();
    hideOthersPhrasesRef.current = v;
    setHideOthersPhrases(v);
  }, [open]);

  // панель фраз живе лише під час гри
  useEffect(() => {
    if (!playing) setPhrasesOpen(false);
  }, [playing]);

  // пока идёт ввод в чате игры, повторяем сигнал «печатаю»: сервер на это время не даёт съесть овечку
  useEffect(() => {
    if (!phrasesOpen) return;
    const id = window.setInterval(() => {
      if (typingRef.current) clientRef.current?.sendTyping(true);
    }, 1500);
    return () => {
      window.clearInterval(id);
      clientRef.current?.sendTyping(false);
    };
  }, [phrasesOpen]);

  // клавіатура на телефоні: панель стоїть над нею (visualViewport), керування вимкнене, поки поле у фокусі
  useEffect(() => {
    if (!phrasesOpen) {
      typingRef.current = false;
      setKbInset(0);
      customInputRef.current?.blur();
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setKbInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [phrasesOpen]);

  useEffect(() => {
    if (!joinToast) return;
    const id = setTimeout(() => setJoinToast(null), 4000);
    return () => clearTimeout(id);
  }, [joinToast]);

  useEffect(() => {
    if (sayNotice === null) return;
    const id = setTimeout(() => setSayNotice(null), 3200);
    return () => clearTimeout(id);
  }, [sayNotice]);

  // обработчики стабильны (useCallback), чтобы поле ввода (memo) не перерисовывалось вместе с игрой
  const sendCustom = useCallback((text: string) => {
    clientRef.current?.sendText(text);
    setCustomCooldown(true);
    setTimeout(() => setCustomCooldown(false), CUSTOM_COOLDOWN_MS);
    // після відправки панель закривається, клавіатура ховається, керування повертається
    customInputRef.current?.blur();
    typingRef.current = false;
    setPhrasesOpen(false);
  }, []);
  const onCustomFocus = useCallback(() => {
    typingRef.current = true;
    clientRef.current?.sendTyping(true);
    stickRef.current = null;
    dirRef.current = { angle: dirRef.current.angle, power: 0 };
    if (stickBaseRef.current) stickBaseRef.current.style.display = "none";
  }, []);
  const onCustomBlur = useCallback(() => {
    typingRef.current = false;
    clientRef.current?.sendTyping(false);
  }, []);

  const sendPhrase = (id: number) => {
    setPhrasesOpen(false);
    if (phraseCooldown) return;
    clientRef.current?.sendPhrase(id);
    setPhraseCooldown(true);
    setTimeout(() => setPhraseCooldown(false), PHRASE_COOLDOWN_MS);
  };

  const toggleHidePhrases = (v: boolean) => {
    hideOthersPhrasesRef.current = v;
    setHideOthersPhrases(v);
    saveHidePhrases(v);
  };

  // жести на канвасі
  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dyingRef.current) return;
    if (typingRef.current && e.pointerType !== "mouse") return; // клавіатура відкрита: джойстик вимкнено
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    if (e.pointerType !== "mouse") {
      const st = stickRef.current;
      if (st && st.id === e.pointerId) {
        dirRef.current = joystickDir(px, py, st.bx, st.by);
        const knob = stickKnobRef.current;
        if (knob) {
          const dx = px - st.bx;
          const dy = py - st.by;
          const d = Math.min(52, Math.hypot(dx, dy));
          const a = Math.atan2(dy, dx);
          knob.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px)`;
        }
      }
      return;
    }
    dirRef.current = pointerDir(px, py, r.width / 2, r.height / 2);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // идёт показ смерти: нажатие пропускает его (модель сама проверяет, что прошло >= 0,4 с)
    if (dyingRef.current) {
      clientRef.current?.skipDeath();
      return;
    }
    if (typingRef.current && e.pointerType !== "mouse") return; // клавіатура відкрита: джойстик вимкнено
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (e.pointerType !== "mouse") {
      const r = e.currentTarget.getBoundingClientRect();
      const bx = e.clientX - r.left;
      const by = e.clientY - r.top;
      if (!stickRef.current) {
        stickRef.current = { id: e.pointerId, bx, by };
        const base = stickBaseRef.current;
        const knob = stickKnobRef.current;
        if (base) {
          base.style.display = "block";
          base.style.left = `${bx}px`;
          base.style.top = `${by}px`;
        }
        if (knob) knob.style.transform = "translate(0px, 0px)";
      }
      return;
    }
    onPointer(e);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stickRef.current?.id === e.pointerId) {
      stickRef.current = null;
      dirRef.current = { angle: dirRef.current.angle, power: 0 };
      if (stickBaseRef.current) stickBaseRef.current.style.display = "none";
    }
  };

  if (!open) return null;

  /**
   * Обработчики кнопки с удержанием. Палец «захватывается» кнопкой (setPointerCapture): уход пальца с неё, второй палец
   * на джойстике и смена элемента под пальцем не рвут нажатие; отпускание ловим по up/cancel/lostpointercapture.
   * Контекстное меню и выделение при долгом нажатии гасим.
   */
  const holdHandlers = (tracker: ReturnType<typeof createHoldTracker>, flag: { current: boolean }, enabled: boolean) => {
    const release = (e: React.PointerEvent<HTMLButtonElement>) => {
      tracker.release(e.pointerId);
      flag.current = tracker.held;
    };
    return {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          /* указатель уже исчез */
        }
        if (tracker.press(e.pointerId, enabled)) flag.current = true;
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
      onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
    };
  };

  const rank = hud.rank > 0 ? `#${hud.rank}/${hud.alive}` : "—";
  const showLobby =
    status === "ready" ||
    status === "connecting" ||
    status === "resuming" ||
    status === "full" ||
    status === "error" ||
    status === "afk" ||
    status === "taken";

  return (
    <div className={`${styles.overlay} ${dying ? styles.dying : ""}`} role="dialog" aria-modal="true" data-app-overlay aria-label={t("title")}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        onPointerMove={onPointer}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={stickBaseRef} className={styles.stickBase} aria-hidden>
        <div ref={stickKnobRef} className={styles.stickKnob} />
      </div>

      {showLobby ? null : (
        // после смерти «закрыть» возвращает в лобби игры, а не выкидывает из игры; в самой игре - выход как раньше
        <button type="button" className={styles.closeBtn} onClick={status === "dead" ? toLobby : handleClose} aria-label={t("close")} title={t("close")}>
          <X size={20} aria-hidden />
        </button>
      )}

      {playing ? (
        <>
          {reconnecting ? (
            <div className={styles.reconnect} role="status">
              <span className={styles.spinner} aria-hidden />
              <span>{t("reconnecting", { seconds: reconnectLeft })}</span>
            </div>
          ) : null}
          {sayNotice ? (
            <div className={styles.sayNotice} role="status">
              {sayNotice}
            </div>
          ) : null}
          {joinToast ? (
            <div
              key={joinToast.id}
              className={styles.joinToast}
              role="status"
              aria-live="polite"
              style={joinToast.top !== null ? { top: joinToast.top } : undefined}
            >
              <SkinPreview skinId={joinToast.skin} size={28} />
              <span className={styles.joinToastText}>{t("hud.joined", { name: joinToast.name })}</span>
            </div>
          ) : null}
          {eagleHint !== null ? (
            <div key={eagleHint} className={styles.eagleBanner} role="status">
              <EagleEyeIcon size={30} /> {t("events.eagle", { sec: Math.round((hud.effects.find((e) => e.kind === "eagle")?.totalMs ?? 10000) / 1000) })}
            </div>
          ) : null}
          {wingsHint !== null ? (
            <div key={wingsHint} className={styles.eagleBanner} role="status">
              <WingsIcon size={30} /> {t("sky.wingsHint", { sec: Math.round((hud.effects.find((e) => e.kind === "wings")?.totalMs ?? 15000) / 1000) })}
            </div>
          ) : null}
          {pipeHint !== null ? (
            <div key={pipeHint} className={styles.eagleBanner} role="status">
              <PipeIcon size={30} /> {t("pipe.hint")}
            </div>
          ) : null}
          {lightHint !== null ? (
            <div key={lightHint.at} className={styles.eagleBanner} role="status">
              {lightHint.kind === "lantern" ? <LanternIcon size={30} /> : <FirefliesJarIcon size={30} />} {t(`night.${lightHint.kind}Hint`)}
            </div>
          ) : null}
          {hud.pipeCalled ? (
            <div className={styles.pipeCall} role="status">
              {t("pipe.pull")}
            </div>
          ) : null}
          {hud.wind ? (
            <div className={`${styles.windBanner} ${hud.wind.phase === "warn" ? styles.windWarn : styles.windChip}`} role="status">
              <span className={styles.windArrow} style={{ transform: `rotate(${hud.wind.angle}rad)` }} aria-hidden>
                ➜
              </span>
              <WindIcon size={hud.wind.phase === "warn" ? 28 : 20} /> {t("wind.warn")}
            </div>
          ) : null}
          {mapToast ? (
            <div key={entryArenaId} className={styles.mapToast} role="status">
              {mapToast === "maze" ? t("maze.entryHint") : t(`mapNames.${mapToast}`)}
              {mapToast === "night" ? <small className={styles.mapToastSub}>{t("night.mapSub")}</small> : null}
              {mapToast === "sky" ? <small className={styles.mapToastSub}>{t("sky.mapSub")}</small> : null}
              {mapToast === "candy" ? <small className={styles.mapToastSub}>{t("candy.mapSub")}</small> : null}
              {mapToast === "treasure" ? <small className={styles.mapToastSub}>{t("treasure.mapSub", { n: (me?.config.game?.treasure as { bridgeMaxMass?: number } | undefined)?.bridgeMaxMass ?? 1000 })}</small> : null}
              {mapToast === "bethlehem" ? <small className={styles.mapToastSub}>{t("bethlehem.mapSub")}</small> : null}
              {mapToast === "frostvalley" ? <small className={styles.mapToastSub}>{t("frostvalley.mapSub")}</small> : null}
              {mapToast === "snowvillage" ? <small className={styles.mapToastSub}>{t("snowvillage.mapSub", { n: (me?.config.game?.snow as { carry?: number } | undefined)?.carry ?? 3 })}</small> : null}
              {mapToast === "coliseum" ? <small className={styles.mapToastSub}>{t("coliseum.mapSub", { n: (me?.config.game?.coliseum as { arrowHitsRequired?: number } | undefined)?.arrowHitsRequired ?? 3 })}</small> : null}
            </div>
          ) : null}
          {bridgeHint !== null ? (
            <div key={bridgeHint} className={styles.zorepadBanner} role="status">
              {t("treasure.bridgeNo")}
            </div>
          ) : null}
          {zorepad !== null ? (
            <div key={zorepad} className={styles.zorepadBanner} role="status">
              <StarfallIcon size={40} /> {t("events.zorepad")}
            </div>
          ) : null}
          {scissorsMsg ? (
            <div key={scissorsMsg.id} className={styles.scissorsBanner} role="status">
              {scissorsMsg.taker ? t("events.scissorsTaker", { count: scissorsMsg.count, gain: scissorsMsg.gain }) : t("events.scissorsVictim")}
            </div>
          ) : null}
          {reviveMsg ? (
            <div key={reviveMsg} className={styles.scissorsBanner} role="status">
              {t("events.revived")}
            </div>
          ) : null}
          {bossMsg ? (
            <div key={bossMsg.id} className={`${styles.bossBanner} ${bossMsg.kind === 3 ? styles.bossBannerEat : ""}`} role="status">
              {bossMsg.kind === 1
                ? t("events.bossSpawn")
                : bossMsg.kind === 2
                  ? t("events.bossDefeated", { name: bossMsg.name })
                  : t("events.bossAteLeader", { name: bossMsg.name })}
            </div>
          ) : null}
          {hud.coliseum ? <FlockColiseumHud c={hud.coliseum.hud} nextMs={hud.coliseum.nextMs} leftMs={hud.coliseum.leftMs} carry={hud.coliseum.carry} carryMax={hud.coliseum.carryMax} /> : null}
          {colNotice ? (
            <div key={colNotice.id} className={colStyles.notice} role="status">
              {t(colNotice.kind === "warn" ? "coliseum.roundWarn" : "coliseum.roundReset")}
            </div>
          ) : null}
          {tigerResult ? (
            <TigerResultCard
              key={tigerResult.id}
              r={tigerResult}
              skinName={tigerResult.skinId !== undefined ? t(`skins.${tigerResult.skinId}`) : null}
              preview={tigerResult.skinId !== undefined ? <SkinPreview skinId={tigerResult.skinId} artifactId={0} size={72} /> : null}
              onClose={() => setTigerResult(null)}
            />
          ) : null}
          {questToast ? (
            <div key={questToast} className={styles.questToast} role="status">
              <QuestScrollIcon size={18} />
              {t("quests.done")}
            </div>
          ) : null}
          {reward ? (
            <div key={reward.id} className={styles.rewardPop} role="status">
              <span className={styles.rewardAmount}>
                <RubyIcon size={36} />+{reward.amount}
              </span>
              <span className={styles.rewardText}>{t("rubies.reward", { count: reward.amount })}</span>
            </div>
          ) : null}
          {hud.race ? <FlockRaceHud hud={hud.race} toasts={raceToasts} onDash={pulseRaceDash} /> : null}
          {raceError ? (
            <div className={styles.sayNotice} role="alert">
              {t("maze.gridError")}
            </div>
          ) : null}
          {hud.castle ? (
            <>
              <FlockCastleHud c={hud.castle} />
              {hud.castle.fight && hud.castle.ph === 2 ? (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={[styles.actionBtn, styles.snowBtn].join(" ")}
                    aria-label={t("snowfight.throw")}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      clientRef.current?.sendSnowball();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <SnowballIcon size={18} />
                    {t("snowfight.throw")}
                  </button>
                </div>
              ) : hud.castle.carrying && hud.castle.ph === 2 ? (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      throwHeldRef.current = true;
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    {t("castles.throw")}
                  </button>
                </div>
              ) : null}
              {castleToast ? (
                <div key={castleToast.id} className={`${castleStyles.toast} ${castleToast.good ? castleStyles.toastGood : castleStyles.toastBad}`} role="status">
                  {castleToast.text}
                </div>
              ) : null}
            </>
          ) : null}
          {!hud.castle && !hud.race ? (
          <div className={styles.massBadge} aria-live="off">
            <span className={styles.massLabel}>{t("hud.mass")}</span>
            <span className={styles.massRow}>
              <span className={styles.massValue}>{Math.round(hud.total)}</span>
              <span className={styles.rank}>{rank}</span>
            </span>
          </div>
          ) : null}

          {!hud.castle && !hud.race ? (
          <button
            type="button"
            ref={boardElRef}
            className={`${styles.board} ${boardCollapsed ? styles.boardCollapsed : ""}`}
            aria-expanded={!boardCollapsed}
            title={t("hud.boardToggle")}
            onClick={toggleBoard}
          >
            <span className={styles.boardHead}>
              <span className={styles.boardTitle}>{t("hud.leaderboard")}</span>
              {boardCollapsed ? (
                <span className={styles.boardSummary}>
                  {hud.rank > 0 ? <span className={styles.boardSummaryRank}>{rank}</span> : null}
                  {hud.top[0] ? (
                    <>
                      <span className={styles.boardName}>{hud.top[0].name}</span>
                      <span className={styles.boardMass}>{Math.round(hud.top[0].mass)}</span>
                    </>
                  ) : null}
                </span>
              ) : null}
              <ChevronDown size={14} aria-hidden className={styles.boardChevron} />
            </span>
            {boardCollapsed ? null : (
            <span className={styles.boardRows}>
              {hud.top.slice(0, BOARD_SIZE).map((p, i) => (
                <span key={p.pid} className={`${styles.boardRow} ${p.bot ? styles.boardBot : styles.boardHuman} ${p.pid === hud.selfPid ? styles.me : ""} ${hud.friends.has(p.pid) ? styles.boardFriend : ""}`}>
                  <span className={styles.boardPos}>{i + 1}.</span>
                  <span className={styles.boardName}>{hud.friends.has(p.pid) ? `♥ ${p.name}` : p.name}</span>
                  {hud.streak && hud.streak.pid === p.pid ? (
                    <span className={styles.boardStreak} title={t("hud.streakTitle", { days: hud.streak.days })}>
                      <Crown size={11} aria-hidden /> {t("hud.streakDays", { days: hud.streak.days })}
                    </span>
                  ) : null}
                  <span className={styles.boardMass}>{Math.round(p.mass)}</span>
                </span>
              ))}
              {hud.rank > BOARD_SIZE && hud.total > 0 ? (
                <span className={`${styles.boardRow} ${styles.boardSelf} ${styles.me}`}>
                  <span className={styles.boardPos}>{hud.rank}.</span>
                  <span className={styles.boardName}>{t("hud.boardYou")}</span>
                  <span className={styles.boardMass}>{Math.round(hud.total)}</span>
                </span>
              ) : null}
            </span>
            )}
          </button>
          ) : null}

          {hud.circle ? (
            <div className={styles.circleBanner} role="status" aria-live="polite">
              <strong>
                {hud.circle.phase === "warmup"
                  ? t("circle.warmup", { s: Math.ceil(hud.circle.leftMs / 1000) })
                  : hud.circle.phase === "hold"
                    ? t("circle.hold", { s: Math.ceil(hud.circle.leftMs / 1000) })
                    : hud.circle.phase === "shrink"
                      ? t("circle.shrinking", { s: Math.ceil(hud.circle.leftMs / 1000) })
                      : t("circle.final")}
              </strong>
              <span>{t("circle.alive", { n: hud.alive })}</span>
            </div>
          ) : null}

          <canvas ref={miniRef} className={styles.minimap} style={{ width: MINIMAP_SIZE, height: MINIMAP_SIZE }} aria-hidden />

          <div className={`${styles.leftStack} ${hud.circle ? styles.leftStackBelowBanner : ""}`}>
          <FlockChatFeed selfPid={hud.selfPid} lang={toPhraseLang(locale)} hideOthers={hideOthersPhrases} />
          {hud.effects.length > 0 ? (
            <ul className={styles.effects}>
              {hud.effects.map((e) => (
                <li
                  key={e.kind}
                  title={t(`bonuses.${e.kind}`)}
                  className={[e.kind === "boost" || e.kind === "freeze" || e.kind === "light" ? styles.effectLabeled : "", e.kind === "eagle" ? styles.effectEagle : ""].filter(Boolean).join(" ") || undefined}
                >
                  <span className={styles.effectIcon}>{BONUS_ICON_COMPONENTS[e.kind] ? <BonusIcon kind={e.kind} size={22} /> : BONUS_ICON[e.kind]}</span>
                  {e.kind === "boost" || e.kind === "freeze" || e.kind === "light" ? <span className={styles.effectLabel}>{t(`bonuses.${e.kind}`)}</span> : null}
                  <span className={styles.effectBar}>
                    <span style={{ width: `${Math.max(0, Math.min(100, (e.remainingMs / Math.max(1, e.totalMs)) * 100))}%` }} />
                  </span>
                  {e.kind === "freeze" || e.kind === "eagle" || e.kind === "lantern" || e.kind === "jar" || e.kind === "wings" ? <span className={styles.effectTime}>{Math.max(1, Math.ceil(e.remainingMs / 1000))}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          </div>

          {isTouch && !hud.castle && !hud.race ? (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.actionBtn}
              onPointerDown={(e) => {
                e.preventDefault();
                splitQueuedRef.current = true;
              }}
            >
              {t("controls.split")}
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              {...holdHandlers(throwHoldRef.current, throwHeldRef, true)}
            >
              {t("controls.throw")}
            </button>
            {hud.coliseum ? (
              <button
                type="button"
                className={styles.actionBtn}
                disabled={hud.coliseum.carry <= 0}
                onPointerDown={(e) => {
                  e.preventDefault();
                  clientRef.current?.sendArrow();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {t("controls.arrow", { n: hud.coliseum.carry })}
              </button>
            ) : null}
            {hud.snow ? (
              <button
                type="button"
                className={[styles.actionBtn, styles.snowBtn].join(" ")}
                disabled={hud.snow.carry <= 0}
                aria-label={t("controls.snowball", { n: hud.snow.carry })}
                onPointerDown={(e) => {
                  e.preventDefault();
                  clientRef.current?.sendSnowball();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <SnowballIcon size={18} />
                {t("controls.snowball", { n: hud.snow.carry })}
              </button>
            ) : null}
            {hud.sprintSupported ? (
              <button
                type="button"
                className={[styles.actionBtn, styles.sprintBtn, hud.sprintActive ? styles.sprintBtnActive : ""].filter(Boolean).join(" ")}
                // не disabled: отключённая посреди зажатия кнопка не получает pointerup и «залипала»; недоступность - вид и игнор нажатия
                aria-disabled={!hud.sprintReady && !hud.sprintActive}
                aria-pressed={hud.sprintActive}
                {...holdHandlers(sprintHoldRef.current, sprintHeldRef, hud.sprintReady || hud.sprintActive)}
              >
                {t("controls.sprint")}
              </button>
            ) : null}
          </div>
          ) : null}
          {phrasesOpen ? <div className={styles.phrasesBackdrop} onPointerDown={() => setPhrasesOpen(false)} aria-hidden /> : null}
          {phrasesOpen ? (
            <div className={styles.phrasesPanel} role="menu" aria-label={t("phrases.title")} style={kbInset > 0 ? { bottom: kbInset + 12 } : undefined}>
              <div className={styles.phrasesGrid}>
                {PHRASES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="menuitem"
                    className={styles.phraseItem}
                    disabled={phraseCooldown}
                    onClick={() => sendPhrase(p.id)}
                  >
                    <span>{p.text[toPhraseLang(locale)]}</span>
                  </button>
                ))}
              </div>
              <FlockCustomInput
                inputRef={customInputRef}
                cooldown={customCooldown}
                onSend={sendCustom}
                onFocusInput={onCustomFocus}
                onBlurInput={onCustomBlur}
              />
              <label className={styles.phrasesToggle}>
                <input type="checkbox" checked={hideOthersPhrases} onChange={(e) => toggleHidePhrases(e.target.checked)} />
                <span>{t("phrases.hideOthers")}</span>
              </label>
            </div>
          ) : null}
          <button
            type="button"
            className={styles.phrasesBtn}
            aria-haspopup="menu"
            aria-expanded={phrasesOpen}
            aria-label={t("phrases.open")}
            title={`${t("phrases.open")} (T)`}
            onClick={(e) => {
              e.currentTarget.blur(); // щоб пробіл ("розділитися") не тиснув цю кнопку
              setPhrasesOpen((v) => !v);
            }}
          >
            <ChatBubbleIcon size={28} />
          </button>
          <FlockSoundButton variant="hud" onOpen={() => setSoundOpen(true)} />
          {!isTouch && !hud.castle && !hud.race ? <p className={styles.keyHint}>{t("controls.keys")}</p> : null}
        </>
      ) : null}

      {(status === "playing" || status === "dead") && circleEnd ? (
        <div className={styles.cardWrap} onClickCapture={lobbyClickSound}>
          <div className={styles.card} role="alertdialog" aria-label={t("circle.endTitle")}>
            <h2>{t("circle.endTitle")}</h2>
            <p className={styles.sub}>
              {circleEnd.winner ? t("circle.winner", { name: circleEnd.winner.name, mass: circleEnd.winner.mass }) : t("circle.noWinner")}
            </p>
            <p className={circleEnd.you.win ? styles.notice : styles.sub}>
              {circleEnd.you.win
                ? t("circle.youWon")
                : circleEnd.you.place > 0
                  ? t("circle.youPlace", { place: circleEnd.you.place })
                  : t("circle.youOut")}
            </p>
            <dl className={styles.summary}>
              <div>
                <dt>{t("dead.maxSize")}</dt>
                <dd>{circleEnd.you.mass}</dd>
              </div>
            </dl>
            {circleEnd.top.length > 0 ? (
              <ol className={styles.killed}>
                {circleEnd.top.map((row, i) => (
                  <li key={`${row.name}-${i}`}>
                    {i + 1}. {row.name} — {row.mass}
                  </li>
                ))}
              </ol>
            ) : null}
            <p className={styles.sub}>
              {t("circle.next", { s: Math.max(0, Math.ceil((circleEnd.at + circleEnd.restartMs - (nowMs || circleEnd.at)) / 1000)) })}
            </p>
            <div className={styles.cardButtons}>
              {arenaDeath ? (
                <button type="button" className={styles.primary} onClick={toLobby} autoFocus>
                  {t("dead.toLobby")}
                </button>
              ) : (
                <>
                  <button type="button" className={styles.primary} onClick={() => play()} autoFocus>
                    {t("again")}
                  </button>
                  <button type="button" className={styles.secondary} onClick={toLobby}>
                    {t("close")}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {status === "playing" && raceResults && hud.race ? (
        <div onClickCapture={lobbyClickSound}>
          <RaceResultsCard results={raceResults} onClose={() => setRaceResults(null)} />
        </div>
      ) : null}

      {status === "playing" && castleEnd && hud.castle ? (
        <div onClickCapture={lobbyClickSound}>
          <CastleEndCard info={castleEnd} reward={castleReward} fight={Boolean(hud.castle.fight)} onClose={handleClose} onAgain={() => {
              clientRef.current?.sendPlayAgain();
              setCastleEnd(null);
            }} />
        </div>
      ) : null}

      {status === "dead" && death && !circleEnd ? (
        <div className={styles.cardWrap} onClickCapture={lobbyClickSound}>
          <div className={`${styles.card} ${styles.deathCard}`} role="alertdialog" aria-label={t("dead.title")}>
            {/* Клочки шерсти и душа овечки - чисто украшение. */}
            <div className={styles.deathWool} aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <div className={styles.deathHero} aria-hidden="true">
              <span className={styles.deathGhost}>🐑</span>
              <span className={styles.deathIcon}>{death.burned ? "🌋" : death.fell ? "☁️" : death.swept ? "🍫" : death.iced ? "🧊" : death.shark ? "🦈" : death.zone ? "⭕" : death.killer ? "🐺" : "💫"}</span>
            </div>
            <h2>{death.burned ? t("dead.burnedTitle") : death.fell ? t("dead.fellTitle") : death.swept ? t("dead.sweptTitle") : death.iced ? t("dead.icedTitle") : death.shark ? t("dead.sharkTitle") : t("dead.title")}</h2>
            {death.burned ? <p className={styles.sub}>{t("dead.burned")}</p> : null}
            {death.fell ? <p className={styles.sub}>{t("dead.fell")}</p> : null}
            {death.swept ? <p className={styles.sub}>{t("dead.swept")}</p> : null}
            {death.iced ? <p className={styles.sub}>{t("dead.iced")}</p> : null}
            {death.shark ? <p className={styles.sub}>{t("dead.shark")}</p> : null}
            {death.zone ? <p className={styles.sub}>{t("dead.zone")}</p> : null}
            {death.killer ? <p className={styles.sub}>{t("dead.by", { name: death.killer })}</p> : null}
            {death.topMs > 0 ? <p className={styles.leaderBadge}>👑 {t("dead.leaderFor", { time: formatDuration(death.topMs) })}</p> : null}
            <dl className={styles.summary}>
              <div>
                <span className={styles.statIcon} aria-hidden="true">📏</span>
                <dt>{t("dead.maxSize")}</dt>
                <dd>{Math.round(death.maxMass)}</dd>
              </div>
              <div>
                <span className={styles.statIcon} aria-hidden="true">⏱️</span>
                <dt>{t("dead.time")}</dt>
                <dd>{formatDuration(death.survivedMs)}</dd>
              </div>
              <div>
                <span className={styles.statIcon} aria-hidden="true">🍽️</span>
                <dt>{t("dead.ate")}</dt>
                <dd>{death.kills > 0 ? `${death.kills}` : t("dead.nobody")}</dd>
              </div>
            </dl>
            {death.killed.length > 0 ? (
              <ul className={styles.killedList}>
                {death.killed.slice(0, 8).map((n, i) => (
                  <li key={`${n}-${i}`}>{n}</li>
                ))}
                {death.killed.length > 8 ? <li>+{death.killed.length - 8}</li> : null}
              </ul>
            ) : null}
            {clientRef.current?.model?.coliseum && me?.coliseum ? <p className={styles.sub}>{t("coliseum.toSkin", { n: me.coliseum.toSkin, per: me.coliseum.perSkin })}</p> : null}
            <div className={styles.cardButtons}>
              <button type="button" className={styles.primary} onClick={() => play()} autoFocus>
                {t("again")}
              </button>
              <button type="button" className={styles.secondary} onClick={toLobby}>
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {announcement && showLobby ? (
        <FlockWhatsNew
          announcement={announcement}
          canPlay={status === "ready"}
          onClose={(withPlay) => {
            setAnnouncement(null);
            if (withPlay) play("normal");
          }}
        />
      ) : null}

      {shopTab && showLobby ? <CurrencyShop initialTab={shopTab} rubies={me?.rubies ?? 0} emeralds={me?.emeralds ?? 0} onClose={() => setShopTab(null)} /> : null}

      {artifactsOpen && showLobby ? (
        <FlockSheet
          title={t("artifacts.title")}
          closeLabel={t("artifacts.close")}
          onClose={closeArtifacts}
          testId="flock-artifacts"
          headExtra={
            <div className={styles.balances}>
              <button type="button" onClick={() => setShopTab("rubies")} className={`${styles.balance} ${styles.balanceBtn}`} aria-label={t("rubies.balance", { count: me?.rubies ?? 0 })} title={t("rubies.name")}>
                <RubyIcon size={18} />
                <span>{me?.rubies ?? 0}</span>
              </button>
              <button type="button" onClick={() => setShopTab("emeralds")} className={`${styles.balance} ${styles.balanceEmerald} ${styles.balanceBtn}`} aria-label={t("emeralds.balance", { count: me?.emeralds ?? 0 })} title={`${t("emeralds.name")}: ${t("emeralds.hint")}`}>
                <EmeraldIcon size={18} />
                <span>{me?.emeralds ?? 0}</span>
              </button>
            </div>
          }
        >
          {() => (
            <>
    <p className={styles.artifactHint}>{t("artifacts.hint")}</p>
    <div className={styles.artifactPreviewRow}>
      <SkinPreview skinId={skin} artifactId={previewArtifact ?? artifact} size={64} />
      <span>{previewArtifact !== null ? t(`artifacts.items.${previewArtifact}.name`) : artifact > 0 ? t(`artifacts.items.${artifact}.name`) : t("artifacts.none")}</span>
      {artifact > 0 ? (
        <button type="button" className={styles.artifactTakeOff} onClick={() => wearArtifact(0)}>
          {t("artifacts.takeOff")}
        </button>
      ) : null}
    </div>
    <div className={styles.artifacts}>
      {LOBBY_ARTIFACT_IDS.map((id) => {
        const owned = ownedArtifacts.includes(id);
        const worn = artifact === id;
        const name = t(`artifacts.items.${id}.name`);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={worn}
            aria-label={owned ? `${name}${worn ? `: ${t("artifacts.worn")}` : ""}` : `${name}: ${t("rubies.locked")}, ${t("rubies.price", { price: priceOfArtifact(id) })}`}
            className={`${styles.artifact} ${worn ? styles.artifactWorn : ""} ${owned ? "" : styles.artifactLocked}`}
            onClick={() => openArtifact(id)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artifactIconSrc(id) ?? ""} alt="" width={36} height={36} loading="lazy" decoding="async" />
            <strong>{name}</strong>
            <span className={styles.artifactDesc}>{t(`artifacts.items.${id}.desc`, artifactParams)}</span>
            {owned ? (
              worn ? <span className={styles.artifactState}>{t("artifacts.worn")}</span> : null
            ) : (
              <span className={styles.priceTag}>
                <Lock size={11} aria-hidden />
                {artifactCurrency(id, 11)}
                {priceOfArtifact(id)}
              </span>
            )}
          </button>
        );
      })}
    </div>
    {previewArtifact !== null ? (
      <div className={styles.buyPanel} role="group" aria-label={t("rubies.preview")}>
        <div className={styles.buyInfo}>
          <strong>{t(`artifacts.items.${previewArtifact}.name`)}</strong>
          <span>{t(`artifacts.items.${previewArtifact}.desc`, artifactParams)}</span>
          {artifactConfirming ? (
            <>
              <span>{t(isEmeraldArtifact(previewArtifact) ? "emeralds.confirmText" : "rubies.confirmText", { name: t(`artifacts.items.${previewArtifact}.name`), price: priceOfArtifact(previewArtifact) })}</span>
              <div className={styles.buyButtons}>
                <button type="button" className={styles.primary} disabled={artifactBusy} onClick={() => void buyArtifact(previewArtifact)}>
                  {artifactBusy ? t("rubies.buying") : t("rubies.confirm")}
                </button>
                <button type="button" className={styles.secondary} disabled={artifactBusy} onClick={() => setArtifactConfirming(false)}>
                  {t("rubies.cancel")}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.buyButtons}>
                <button type="button" className={styles.primary} disabled={walletOfArtifact(previewArtifact) < priceOfArtifact(previewArtifact) || !me} onClick={() => setArtifactConfirming(true)}>
                  {t("rubies.buy", { price: priceOfArtifact(previewArtifact) })} {artifactCurrency(previewArtifact, 14)}
                </button>
                <button type="button" className={styles.secondary} onClick={() => setPreviewArtifact(null)}>
                  {t("rubies.cancel")}
                </button>
              </div>
              {me && walletOfArtifact(previewArtifact) < priceOfArtifact(previewArtifact) ? (
                <span className={styles.missing}>
                  {isEmeraldArtifact(previewArtifact) ? t("emeralds.progress", { have: walletOfArtifact(previewArtifact), need: priceOfArtifact(previewArtifact) }) : t("rubies.missing", { count: priceOfArtifact(previewArtifact) - walletOfArtifact(previewArtifact) })}
                </span>
              ) : null}
            </>
          )}
          {artifactError ? <span className={styles.error}>{artifactError === "not_enough" && isEmeraldArtifact(previewArtifact) ? t("emeralds.notEnough") : t(`rubies.errors.${artifactError}`)}</span> : null}
        </div>
      </div>
    ) : null}
            </>
          )}
        </FlockSheet>
      ) : null}
      {modesOpen && showLobby ? (
        <FlockModes game={me?.config.game} canPlay={status === "ready"} onPlayCastles={() => {
          track("otara_mode_selected", { mode: "castles" });
          setCastlesOpen(true);
        }} onPlayMaze={MAZE_MODE_READY ? () => {
          track("otara_mode_selected", { mode: "maze" });
          setMazeOpen(true);
        } : undefined} onPlaySnow={() => {
          track("otara_mode_selected", { mode: "snow" });
          setSnowOpen(true);
        }} onClose={() => setModesOpen(false)} />
      ) : null}
      {mazeOpen && showLobby ? (
        <FlockMazeLobby
          canPlay={status === "ready"}
          error={notice === "mazeOff" ? t("maze.off") : undefined}
          onPlay={() => {
            requestOnboardingHint("flock.mode.maze");
            mazeAdapter.join?.();
          }}
          onClose={() => setMazeOpen(false)}
        />
      ) : null}
      {castlesOpen && showLobby ? (
        <FlockCastlesLobby
          canPlay={status === "ready"}
          error={notice === "teamUnbalanced" ? t("castles.errUnbalanced") : notice === "teamFull" ? t("castles.errFull") : notice === "skinSide" ? t("castles.errSkin") : notice === "castlesOff" ? t("castles.off") : status === "full" ? t("status.full") : null}
          onJoin={playCastles}
          onClose={() => setCastlesOpen(false)}
        />
      ) : null}
      {snowOpen && showLobby ? (
        <FlockCastlesLobby
          variant="snow"
          canPlay={status === "ready"}
          error={notice === "teamUnbalanced" ? t("castles.errUnbalanced") : notice === "teamFull" ? t("castles.errFull") : notice === "skinSide" ? t("castles.errSkin") : notice === "castlesOff" ? t("castles.off") : status === "full" ? t("status.full") : null}
          onJoin={(team, skinId, map) => playCastles(team, skinId, map, true)}
          onClose={() => setSnowOpen(false)}
        />
      ) : null}
      {soundOpen ? <FlockSoundSettings onClose={() => setSoundOpen(false)} /> : null}
      {questsOpen && showLobby ? <FlockQuests onClose={closeQuests} onChanged={onQuestsChanged} /> : null}
      {infoOpen && showLobby ? <FlockInfo game={me?.config.game} coliseum={me?.coliseum} seenBefore={seenBeforeRef.current ?? 0} onUpdatesViewed={onUpdatesViewed} onClose={closeInfo} /> : null}

      {recordsOpen && showLobby ? (
        <FlockSheet title={t("lobby.records")} closeLabel={t("close")} onClose={() => setRecordsOpen(false)}>
          {() => (
            <>
              <dl className={lobby.statsFull}>
                <div>
                  <dt>{t("stats.best")}</dt>
                  <dd>{stats.bestMass}</dd>
                </div>
                <div>
                  <dt>{t("stats.eaten")}</dt>
                  <dd>{stats.eaten}</dd>
                </div>
                <div>
                  <dt>{t("stats.top1")}</dt>
                  <dd>{formatDuration(stats.topMs)}</dd>
                </div>
              </dl>
              <FlockDailyBoard initial={me?.daily} />
            </>
          )}
        </FlockSheet>
      ) : null}

      {showLobby ? (
        <div className={lobby.lobbyWrap} onClickCapture={lobbyClickSound}>
          <div className={lobby.lobbyCard}>
            <div className={lobby.scroll}>
              <div className={lobby.head}>
                <button type="button" className={lobby.closeInline} onClick={handleClose} aria-label={t("close")} title={t("close")}>
                  <X size={20} aria-hidden />
                </button>
                <h2 className={lobby.headTitle}>{t("title")}</h2>
                <div className={lobby.headTools}>
                  <button type="button" data-onboard="flock-info" className={`${styles.infoBtn} ${lobby.toolInline}`} onClick={() => setInfoOpen(true)} aria-label={t("info.open")} title={t("info.open")} aria-haspopup="dialog">
                    i
                  </button>
                  <button type="button" className={`${styles.infoBtn} ${styles.artifactsBtn} ${lobby.toolInline}`} onClick={() => setArtifactsOpen(true)} aria-label={t("artifacts.open")} title={t("artifacts.title")} aria-haspopup="dialog">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={artifactIconSrc(artifact > 0 ? artifact : LOBBY_ARTIFACT_IDS[0]) ?? ""} alt="" width={18} height={18} decoding="async" />
                    {artifact > 0 ? <span className={styles.wornDot} aria-hidden /> : null}
                  </button>
                  <button type="button" data-onboard="flock-quests" className={`${styles.infoBtn} ${styles.questsBtn}`} onClick={() => setQuestsOpen(true)} aria-label={t("quests.open")} title={t("quests.title")} aria-haspopup="dialog">
                    <QuestScrollIcon size={18} />
                    {(me?.questsClaimable ?? 0) > 0 ? <span className={styles.wornDot} aria-hidden /> : null}
                  </button>
                  <button type="button" className={`${styles.infoBtn} ${lobby.deskOnly}`} onClick={() => setRecordsOpen(true)} aria-label={t("lobby.records")} title={t("lobby.records")} aria-haspopup="dialog">
                    <Trophy size={16} aria-hidden />
                  </button>
                  <span className={lobby.toolInline}>
                    <FlockSoundButton variant="lobby" onOpen={() => setSoundOpen(true)} />
                  </span>
                  <div className={lobby.more} ref={moreRef}>
                    <button type="button" className={`${styles.infoBtn} ${lobby.moreBtn}`} onClick={() => setMoreOpen((v) => !v)} aria-label={t("lobby.more")} title={t("lobby.more")} aria-haspopup="menu" aria-expanded={moreOpen}>
                      <MoreVertical size={16} aria-hidden />
                      {artifact > 0 ? <span className={styles.wornDot} aria-hidden /> : null}
                    </button>
                    {moreOpen ? (
                      <div className={lobby.moreMenu} role="menu">
                        <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); setInfoOpen(true); }}>
                          <Info size={16} aria-hidden /> {t("info.open")}
                        </button>
                        <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); setArtifactsOpen(true); }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={artifactIconSrc(artifact > 0 ? artifact : LOBBY_ARTIFACT_IDS[0]) ?? ""} alt="" width={16} height={16} decoding="async" /> {t("artifacts.title")}
                        </button>
                        <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); setSoundOpen(true); }}>
                          <Volume2 size={16} aria-hidden /> {t("sound.open")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className={lobby.balances} data-onboard="flock-balances">
                  <button type="button" onClick={() => setShopTab("rubies")} className={`${styles.balance} ${lobby.chip} ${styles.balanceBtn}`} aria-label={t("rubies.balance", { count: me?.rubies ?? 0 })} title={t("rubies.name")}>
                    <RubyIcon size={16} />
                    <span>{me?.rubies ?? 0}</span>
                  </button>
                  <button type="button" onClick={() => setShopTab("emeralds")} className={`${styles.balance} ${styles.balanceEmerald} ${lobby.chip} ${styles.balanceBtn}`} aria-label={t("emeralds.balance", { count: me?.emeralds ?? 0 })} title={t("emeralds.name")}>
                    <EmeraldIcon size={16} />
                    <span>{me?.emeralds ?? 0}</span>
                  </button>
                </div>
              </div>
              <p className={lobby.tagline}>{t("tagline")}</p>

              <div className={lobby.colSkins}>
              <FlockLobbySkins
                shownSkin={previewSkin ?? skin}
                previewing={previewSkin !== null}
                artifact={artifact}
                tabs={lobbyTabs}
                isOwned={(id) => !isPaidSkin(id) || Boolean(me?.ownedSkins.includes(id))}
                currentSkin={skin}
                previewSkin={previewSkin}
                isLocked={(id) => isPaidSkin(id) && !me?.ownedSkins.includes(id)}
                isSoon={notForSale}
                priceNode={(id) =>
                  isFestiveSkin(id) ? (
                    <span className={lobby.priceInline}>
                      <RubyIcon size={14} />
                      {priceOf(id)}
                      <span aria-hidden>/</span>
                      <EmeraldIcon size={14} />
                      {festiveEmeraldPrice}
                    </span>
                  ) : (
                    <span className={lobby.priceInline}>
                      {priceIcon(id, 14)}
                      {priceOf(id)}
                    </span>
                  )
                }
                renderTile={skinButton}
                perks={perkLines}
                buyBlock={buyBlock}
                onPeek={peekSkin}
                onSelect={openSkin}
                onSheetChange={setSkinsSheetOpen}
                skinName={(id) => t(`skins.${id}`)}
                tabHint={(key) =>
                  key === "premium" && me && !me.premiumCollectionClaimed ? (
                    <p className={styles.collectHint}>
                      <span>{t("premiumCollection.collectHint", { count: me.config.premiumCollectionReward ?? 300 })}</span>
                      <strong>{t("premiumCollection.collectProgress", { n: collectionIds.filter((id) => me.ownedSkins.includes(id)).length, m: collectionIds.length })}</strong>
                    </p>
                  ) : null
                }
              />
              </div>

              <div className={lobby.colQuests}>
                <FlockLobbyQuests active={!questsOpen} onChanged={onQuestsChanged} />
              </div>

              <div className={lobby.colStats}>
                <h3 className={lobby.statsTitle}>{t("stats.title")}</h3>
              <button type="button" className={lobby.statsToggle} onClick={() => setStatsOpen((v) => !v)} aria-expanded={statsOpen} aria-label={t("lobby.statsToggle")}>
                <span className={lobby.statCell}>
                  <span className={lobby.statLabel}>{t("lobby.statBest")}</span>
                  <strong className={lobby.statValue}>{stats.bestMass}</strong>
                </span>
                <span className={lobby.statCell}>
                  <span className={lobby.statLabel}>{t("stats.eaten")}</span>
                  <strong className={lobby.statValue}>{stats.eaten}</strong>
                </span>
                <span className={lobby.statCell}>
                  <span className={lobby.statLabel}>{t("lobby.statTop1")}</span>
                  <strong className={lobby.statValue}>{formatDuration(stats.topMs)}</strong>
                </span>
                <ChevronDown size={16} aria-hidden className={statsOpen ? lobby.flip : undefined} />
              </button>
              {statsOpen ? (
                <dl className={lobby.statsFull}>
                  <div>
                    <dt>{t("stats.best")}</dt>
                    <dd>{stats.bestMass}</dd>
                  </div>
                  <div>
                    <dt>{t("stats.eaten")}</dt>
                    <dd>{stats.eaten}</dd>
                  </div>
                  <div>
                    <dt>{t("stats.top1")}</dt>
                    <dd>{formatDuration(stats.topMs)}</dd>
                  </div>
                </dl>
              ) : null}

              </div>

              <div className={lobby.colBoard}>
                <FlockDailyBoard initial={me?.daily} />
              </div>

              <div className={lobby.notices}>
                {collectionAward?.fromBuy ? (
                  <p className={styles.notice} role="status">
                    {t("premiumCollection.collectDone", { count: collectionAward.amount })}
                  </p>
                ) : null}

              {streakAward > 0 ? <p className={styles.notice}>{streakAwardDay > 0 ? t("status.streakAward", { days: streakAwardDay, count: streakAward }) : t("status.streakAwardSum", { count: streakAward })}</p> : null}
              {collectionAward && !collectionAward.fromBuy ? <p className={styles.notice}>{t("premiumCollection.collectDone", { count: collectionAward.amount })}</p> : null}
              {entryBonus > 0 ? <p className={styles.notice}>{t("status.entryBonus", { count: entryBonus })}</p> : null}
              {notice === "teamUnbalanced" || notice === "teamFull" || notice === "skinSide" || notice === "castlesOff" ? <p className={styles.error}>{t(`castles.${notice === "teamUnbalanced" ? "errUnbalanced" : notice === "teamFull" ? "errFull" : notice === "skinSide" ? "errSkin" : "off"}`)}</p> : null}
              {notice === "skinLocked" ? <p className={styles.error}>{t("status.skinLocked")}</p> : null}
              {notice === "skinUnavailable" ? <p className={styles.error}>{t("status.skinUnavailable")}</p> : null}
              {notice === "artifactLocked" ? <p className={styles.error}>{t("status.artifactLocked")}</p> : null}
              {notice === "roundRunning" ? (
                <p className={styles.notice}>
                  {t("status.roundRunning", { s: roundWait ? Math.max(1, Math.ceil((roundWait.ms - ((nowMs || roundWait.at) - roundWait.at)) / 1000)) : 1 })}
                </p>
              ) : null}
              {notice === "expired" ? <p className={styles.notice}>{t("status.expired")}</p> : null}
              {status === "resuming" ? <p className={styles.notice}>{t("status.resuming")}</p> : null}
              {status === "full" ? <p className={styles.error}>{t("status.full")}</p> : null}
              {status === "afk" ? <p className={styles.error}>{t("status.afk")}</p> : null}
              {status === "taken" ? <p className={styles.error}>{t("status.taken")}</p> : null}
              {status === "error" ? <p className={styles.error}>{t("status.error")}</p> : null}
              </div>
            </div>

            <p className={lobby.modesHint}>{t("modesHint")}</p>
            <div className={lobby.dock}>
              {status === "error" || status === "afk" || status === "full" || status === "taken" ? (
                <button type="button" className={lobby.play} onClick={() => setAttempt((n) => n + 1)}>
                  {t("retry")}
                </button>
              ) : (
                <button type="button" data-onboard="flock-play" className={lobby.play} onClick={() => play("normal")} disabled={status !== "ready"}>
                  {status === "ready" ? <Play size={20} fill="currentColor" aria-hidden /> : null}
                  {status === "ready" ? t("play") : status === "resuming" ? t("resuming") : t("connecting")}
                </button>
              )}
              <button type="button" className={lobby.dockModes} onClick={() => setModesOpen(true)} aria-haspopup="dialog" aria-label={t("modes.open")} title={t("modesHint")}>
                <Swords size={20} aria-hidden />
                {t("modes.label")}
              </button>
              <FlockInvite arenaId={arenaId} className={lobby.dockInvite} direction="up" align="right" iconOnly />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
