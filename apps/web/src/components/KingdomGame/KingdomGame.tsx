"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { INTRO_ID } from "./tutorial/catalog";
import KingdomMiniMap from "./KingdomMiniMap";
import TutorialPanel from "./tutorial/TutorialPanel";
import LessonDialog from "./tutorial/LessonDialog";
import { lessonShot } from "./tutorial/camera";
import { langOf, UI as TUT } from "./tutorial/ui";
import { useTutorial } from "./tutorial/useTutorial";
import { useKingdomRewards } from "./useKingdomRewards";
import { Settings, Play, BookOpen, Check, Mic, MicOff, ChevronDown, ChevronUp, CircleHelp, Link2, MoreVertical, Share2, Pickaxe, Shield, Swords, User, X, Users, Hand, Volume2, VolumeX, Trophy, Clock, Bug, Bell, BellOff, MapPin, MessageCircleQuestion } from "lucide-react";
import { getDirectApiOrigin } from "@/lib/apiBase";
import { suspendAppBackground } from "@/lib/appBackgroundStore";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { copyText } from "@/lib/flockInviteShare";
import { useRefreshWallet } from "@/hooks/useWallet";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import SkinPreview, { isVipSkin } from "./kingdomSkins";
import KingdomShop from "./KingdomShop";
import KingdomAchievements, { KingdomAchievementCard } from "./KingdomAchievements";
import KingdomConceptLobby from "./KingdomConceptLobby";
import KingdomShareDialog from "./KingdomShareDialog";
import KingdomBossBar from "./KingdomBossBar";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { joystickDir } from "../FlockMiniGame/flockInputMath";
import {
  cancelKingdomRequest,
  deleteKingdom,
  fetchKingdomList,
  fetchKingdomSkins,
  selectKingdomSkin,
  kingdomInviteUrl,
  leaveKingdom,
  parseKingdomCode,
  renameKingdom,
  resetKingdom,
  type KingdomList,
  type KingdomListItem,
} from "./kingdomApi";
import { KingdomClient, type KingdomClosedReason, type KingdomErrorCode } from "./kingdomClient";
import { ADVANCED_CHAPTER, CART_MAX_LEVEL, GARDEN, GARDEN_SITE, HERB, RES_FOX, RIVER, SITE_STORAGE, WINGS } from "./kingdomMap";
import { regionAt, showNote } from "./kingdomAway";
import { FARM_TOOLS, type FarmTool } from "./kingdomFarm";
import { CAMP, CHAPTERS, DIALOGS, INTERIORS, ISLE, STORE_BUILT, FRUIT_HEAL, MEDICINE_HEAL, isFinale, ISO_X, ISO_Y, SITES, STORE_RES, TOOL_KEYS, screenToWorldAngle, TOWNHALL_SITE, sitesOfChapter, territoriesOfChapter, type GoalDef } from "./kingdomMap";
import KingdomDinghyBar from "./KingdomDinghyBar";
import KingdomDiveBar from "./KingdomDiveBar";
import AncientMapCinematic from "./cutscenes/AncientMapCinematic";
import SeaCinematic, { type SeaScene } from "./cutscenes/SeaCinematic";
import RescueCinematic from "./cutscenes/RescueCinematic";
import PurifyCinematic from "./cutscenes/PurifyCinematic";
import LiberationCinematic from "./cutscenes/LiberationCinematic";
import { SwampSound } from "./kingdomSwampSound";
import { OathSound } from "./kingdomOathSound";
import { DeepSound } from "./kingdomDeepSound";
import SongCinematic from "./cutscenes/SongCinematic";
import { KingdomRenderer } from "./kingdomRender";
import KingdomBugReport from "./KingdomBugReport";
import KingdomBugList from "./KingdomBugList";
import ControlsGuide from "./controls/ControlsGuide";
import { controlPrefs, keyLabel, moveLabel, type SlotItem } from "./controls/config";
import KeyPrompt from "./controls/KeyPrompt";
import QuickSlots from "./controls/QuickSlots";
import { useControlPrefs, useHintDevice } from "./controls/useControls";
import { useKingdomKeys, type KeysApi } from "./controls/useKingdomKeys";
import { EMOTE_NAMES } from "./kingdomEmotes";
import PadLayer from "./gamepad/PadLayer";
import { inputMode, padSfx, pollPad } from "./gamepad/manager";
import { padLabel, useConsole, useInputMode, useKingdomPad, type PadApi, type RadialItem } from "./gamepad/useKingdomPad";
import RadialMenu from "./gamepad/RadialMenu";
import PauseMenu, { type PauseExtra } from "./gamepad/PauseMenu";
import WinterHud, { saveSnow, snowfallOn } from "./winter/WinterHud";
import { auroraOn, saveAurora } from "./winter/aurora";
import { CtxGroup, CtxMenu, CtxMenus } from "./KingdomCtxMenu";
import { FunActions, FunMenu, funHud, hasFunItems, type FunHud } from "./KingdomFunUi";
import { KingdomMusic } from "./kingdomMusic";
import KingdomLobbySettings, { type SettingsTab } from "./KingdomLobbySettings";
import KingdomSoundPanel from "./KingdomSoundPanel";
import { fetchMyBugs } from "./kingdomBugs";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { captureCanvas, readTester, storeTester } from "./kingdomBugs";
import { fetchTester, type TesterState } from "./kingdomTester";
import KingdomTesterLobby from "./KingdomTesterLobby";
import KingdomIsleHud from "./KingdomIsleHud";
import { IsleSound, isleScene } from "./kingdomIsleSound";
import type { IsleHud } from "./kingdomWorld";
import KingdomTesterPanel from "./KingdomTesterPanel";
import { diagnosticsEnabled, GraphicsClock, KingdomTraffic, QUALITY, readGraphics, readHudHidden, readHudLabels, storeGraphics, storeHudHidden, storeHudLabels, type GraphicsMode } from "./kingdomGraphics";
import KingdomPortrait from "./KingdomPortrait";
import KingdomHelper from "./KingdomHelperPanel";
import { HELPER_SITE } from "./kingdomHelper";
import { FORGE_SITE } from "./kingdomHelper";
import KingdomChatNotes from "./KingdomChatNotes";
import KingdomQuickTalk from "./KingdomQuickTalk";
import { loadChatNotify, pushNote, storeChatNotify, type ChatNote } from "./kingdomNotify";
import { playBeastAt, playSfxAt } from "./kingdomBeastSound";
import { CampSound, playCampAt } from "./kingdomCampSound";
import { MountainSound, playMountainAt } from "./kingdomMountainSound";
import { SecretSound } from "./kingdomSecretSound";
import { HenSound, playHenAt, playTradeSfx } from "./kingdomHenSound";
import { AncientSound, playAncientAt } from "./kingdomAncientSound";
import { ShipSound } from "./kingdomShipSound";
import KingdomHelmBar from "./KingdomHelmBar";
import KingdomWheel from "./KingdomWheel";
import KingdomVoyageBar from "./KingdomVoyageBar";
import KingdomFinale from "./KingdomFinale";
import { TRADE_GOODS } from "./kingdomTrade";
import KingdomHenPanel from "./KingdomHenPanel";
import { kingdomStageFor, winterArt } from "./kingdomLobbyStages";
import { readLobbyWinter, storeLobbyWinter } from "./kingdomLobbySeason";
import KingdomWinterFx from "./KingdomWinterFx";
import { winterBit } from "./winter/config";
import { kingdomTitleFont } from "./kingdomFonts";
import { activeAudioSources, disposeSound, playSfx, soundSettings, unlockSound, updateSound, updateVoice, visibilitySound, voiceSettings, type SoundSettings, type VoiceSettings } from "./kingdomSound";
import { ParrotScheduler, ParrotShipEvents, askHint, decodeHint, encodeHint, type ParrotHint } from "./kingdomParrotHints";
import { parrotState } from "./kingdomParrotState";
import { ParrotTap } from "./kingdomParrotTap";
import { hushParrot, speakParrot, unlockParrotVoice } from "./kingdomParrotVoice";
import { VoiceChat, type VoiceStatus } from "./kingdomVoice";
import { KingdomAmbience } from "./kingdomAmbience";
import KingdomPanel, { RES_EMOJI } from "./KingdomPanel";
import type { ChapterTimes } from "./campaign/campaignTimes";
import KingdomCampaignMap from "./campaign/KingdomCampaignMap";
import { DEFAULT_VIEW, chapterDefOf, parseCampaignView, useBlockAssets, viewForEnd, type CampaignView } from "./campaign/campaignBlocks";
import { arcBig, arcKey, arcOf, arcsDone, arcsTotal, endsBigArc, subLabel, subsTotal } from "./campaign/campaignArcs";
import { useGoalLabel } from "./kingdomGoalLabel";
import { goalVeiled, safeGoalLabel, teaseGoalLabel } from "./kingdomSpoilers";
import { bigArcEnd } from "./campaign/campaignArcs";
import { snapshotOfWorld, peopleOfWorld, type CampaignSnapshot } from "./campaign/campaignData";
import { KingdomStashHost, type StashApi } from "./KingdomStash";
import { playGearAt } from "./kingdomChestSound";
import { readWeatherFlashes, storeWeatherFlashes } from "./kingdomWeather";
import { WeatherSound } from "./kingdomWeatherSound";
import { BENCH } from "./kingdomBench";
import KingdomCampPanel from "./KingdomCampPanel";
import { KingdomWorld, type Note, type SnapshotMsg, type WelcomeMsg } from "./kingdomWorld";
import KingdomNews from "./KingdomNews";
import KingdomNewChapters from "./KingdomNewChapters";
import { ADVANCED_NEWS, ADVANCED_NEWS_KEY, ADVANCED_NEWS_TITLE, KINGDOM_NEWS, loadNewsSeen, pendingNews, type NewsEntry } from "./kingdomNewsData";
import styles from "./KingdomGame.module.scss";

const KingdomExpedition = dynamic(() => import("./KingdomExpedition"), { ssr: false });
const IntroCinematic = dynamic(() => import("./tutorial/intro/IntroCinematic"), { ssr: false });
const TutorialBook = dynamic(() => import("./tutorial/TutorialBook"), { ssr: false });
const TutorialTester = dynamic(() => import("./tutorial/TutorialTester"), { ssr: false });

type Screen = "lobby" | "world" | "chapters";
type Phase = "idle" | "joining" | "playing";

const JOY_RADIUS = 56;
const WIDE_LOBBY = "(min-width: 821px) and (min-height: 500px)";
/** Эмоции в меню: номера из EMOTE_NAMES и их значки. */
const EMOTE_WHEEL = [0, 8, 9, 10, 11, 12, 14, 15];
const EMOTE_GLYPH: Record<number, string> = { 0: "😄", 8: "❤️", 9: "🎉", 10: "😮", 11: "❓", 12: "👋", 14: "👌", 15: "🆘" };

function Heart({ state }: { state: "full" | "half" | "empty" }) {
  const path = "M12 21s-7.5-4.6-9.6-9.2C1 8.6 2.9 5 6.3 5c2 0 3.7 1.1 4.7 2.7h2C14 6.1 15.7 5 17.7 5c3.4 0 5.3 3.6 3.9 6.8C19.5 16.4 12 21 12 21z";
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
      <path d={path} fill="rgba(40,20,20,0.35)" />
      {state === "full" ? <path d={path} fill="#e5384b" /> : null}
      {state === "half" ? (
        <>
          <clipPath id="kingdomHalfHeart">
            <rect x="0" y="0" width="12" height="24" />
          </clipPath>
          <path d={path} fill="#e5384b" clipPath="url(#kingdomHalfHeart)" />
        </>
      ) : null}
    </svg>
  );
}

interface GoalView {
  have: number;
  need: number;
  done: boolean;
}

interface Hud {
  /** Снежков в запасе, пока один из них в копытцах; 0 - в копытцах ничего. */
  ball: number;
  farm: { near: boolean; tool: number; crop: number; hold: boolean; blocked: string; seeds: number; water: number; gt: number; herbs: boolean };
  templeReserve: number;
  ancientCrown: boolean;
  /** VIP-крылья: кнопка видна (VIP и крылья надеты), в полёте, мс до конца полёта / перезарядки, можно ли сейчас взлететь. */
  wings: { show: boolean; flying: boolean; fly: number; cd: number; can: boolean };
  parrotOn: boolean;
  /** 3В: открыть клетки, лодка с жителями (1 посадить, 2 высадить), стрижка (id жителя или 0), пассажиров. */
  freeBtn: boolean;
  /** 1 открыть клетки, 2 открыть ворота крепости. */
  freeMode: number;
  /** Костёр рядом (id или 0) и можно ли построить новый: "" не показывать, ok, poor (нет ресурсов), cap (предел). */
  torch: { owned: boolean; on: boolean };
  weather: number;
  bell: ReturnType<KingdomWorld["bellAction"]>;
  ship: ReturnType<KingdomWorld["shipControls"]>;
  voyage: ReturnType<KingdomWorld["voyageControls"]>;
  dinghy: ReturnType<KingdomWorld["dinghyActions"]>;
  seaStep: number;
  pirateStep: number;
  captive: number;
  ferried: number;
  /** Топи очищены: 1, ещё нет: 0, состояние зоны не пришло: -1. */
  swampPure: number;
  /** Страж освобождён: 1, ещё нет: 0, состояние зоны не пришло: -1. */
  templeFree: number;
  seaGift: number;
  /** Можно идти дальше с изменившейся территории. */
  onward: boolean;
  /** Одиночный режим: для цен травницы. */
  bogSolo: boolean;
  south: boolean;
  flat: boolean;
  invite: boolean;
  homeMoored: boolean;
  wrecked: number;
  diveBtns: (ReturnType<KingdomWorld["seaActions"]>[number] | ReturnType<KingdomWorld["pirateButtons"]>[number] | `t-${ReturnType<KingdomWorld["trophyButtons"]>[number]}` | `p-${ReturnType<KingdomWorld["campButtons"]>[number]}` | `w-${ReturnType<KingdomWorld["warrenButtons"]>[number] | ReturnType<KingdomWorld["trialButtons"]>[number]}` | `c-${ReturnType<KingdomWorld["cafeButtons"]>[number]}` | `b-${ReturnType<KingdomWorld["bogButtons"]>[number]}` | `o-${ReturnType<KingdomWorld["oathButtons"]>[number]}` | `d-${ReturnType<KingdomWorld["deepButtons"]>[number]}`)[];
  flames: number;
  winch: number;
  spears: number;
  /** Идёт сцена отплытия (глава 40). */
  finale: boolean;
  bench: ReturnType<KingdomWorld["benchActions"]>;
  fun: FunHud;
  campNear: number;
  campBuild: "" | "ok" | "poor" | "cap";
  /** Сюжетный зверь в бою: тип, здоровье, фазы, вспышка при попадании. */
  boss: { type: number; hp: number; max: number; phase: number; hit: boolean; warded?: boolean } | null;
  /** Кнопка внутренней зоны (шахта): войти, выйти, осмотреть. */
  zoneBtn: { kind: "enter" | "exit" | "inspect"; zone: number; point: number } | null;
  isle: IsleHud | null;
  /** Алмазные врата: кнопка (осмотр/вставить ключ), рядом ли врата, ключи найдено/вставлено, флаги. */
  gate: { btn: "look" | "put" | null; near: boolean; k: number; i: number; f: number };
  /** Рядом король курочек (можно открыть панель помощи) и id ближайшей сломанной постройки (-1 нет). */
  henNear: boolean;
  fixNear: number;
  /** Оборона королевства курочек: 0 нет, 1 готовимся, 2 волна идёт, 3 пройдена; волна, всего, волков осталось. */
  henDef: { state: number; wave: number; total: number; left: number };
  /** Действия древнего острова, доступные рядом (до трёх): расчистить, взять шестерню, вставить, повернуть диск, расшифровать, открыть ворота, прочитать. */
  ancient: { op: string; arg: number }[];
  /** Стражи руин пробуждены: сколько осталось. */
  guardsLeft: number;
  ferryBtn: number;
  shearId: number;
  passengers: number;
  /** Сколько сообщений чата прислали другие игроки (для индикатора непрочитанных). */
  chatOther: number;
  /** Всего сообщений в чате (свои и чужие): меняется с каждым сообщением, поэтому открытый чат сразу перерисовывается. */
  chatN: number;
  /** Состояние помощника без координат: по нему HUD перерисовывает панель; near - он рядом. */
  helper: string;
  helperNear: boolean;
  /** Лодка: 0 нет кнопки, 1 сесть, 2 выйти. Рыбалка: 0 нет, 1 забросить, 2 ждём поклёвку, 3 клюёт. */
  boatBtn: number;
  fishBtn: number;
  cart: { seat: "push" | "ride" | "leave"; role: "drive" | "swap" | null; cargo: number; cap: number; level: number; pack: boolean; unload: boolean; forge: boolean; carrying: boolean } | null;
  /** Переносной сундук рядом: id ближайшего на земле (0 нет), можно поднять / открыть / поставить свой. */
  chest: { near: number; pick: boolean; open: boolean; place: boolean; carried: number[] };
  /** Шейный колокольчик и сигнал напарника (секунды). */
  neck: { own: boolean; on: boolean; cd: number; signal: number; place: string };
  carried: number;
  cap: number;
  partnerOnline: boolean;
  partnerName: string;
  chapter: number;
  goals: GoalView[];
  armed: boolean;
  /** Оружие 0 меч / 1 лук, щит поднят, есть лук / щит, стрелы, автодобыча, рядом ресурс для ручной добычи. */
  weapon: number;
  guard: boolean;
  hasBow: boolean;
  hasShield: boolean;
  arrows: number;
  auto: boolean;
  gather: boolean;
  hp: number;
  /** Ближайшее построенное здание в зоне досягаемости (-1 нет): для кнопки взаимодействия. */
  near: number;
  /** Первый плод в рюкзаке (a/p/b или "") и его число; жители и вместимость жилья (с главы 8). */
  fruit: string;
  fruitN: number;
  pop: number;
  popCap: number;
  /** Пленные: номер жителя, где он (в пути/в логове/проклят), секунд до превращения, экранный угол и расстояние до него. */
  alerts: { id: number; state: string; left: number; ang: number; dist: number }[];
  /** Налёт лисиц идёт: сколько жителей ещё дома (-1 - не идёт). */
  fox: number;
  siege: { wave: number; total: number; left: number; night: boolean };
  /** Здоровые, раненые, пленные, проклятые жители и стражники. */
  h: { ok: number; wounded: number; taken: number; cursed: number; guards: number };
}

const HUD0: Hud = {
  ball: 0, farm: { near: false, tool: 0, crop: 1, hold: false, blocked: "", seeds: 0, water: 0, gt: 0, herbs: false }, templeReserve: 0, ancientCrown: false, fun: { own: 0, act: 0, tune: 0, swing: null, premium: false, cd: 0, carpetBusy: false, carpet: null }, wings: { show: false, flying: false, fly: 0, cd: 0, can: false }, parrotOn: false, freeBtn: false, freeMode: 0, torch: { owned: false, on: false }, weather: 0, bell: null, ship: null, seaStep: -1, pirateStep: -1, captive: -1, ferried: 0, swampPure: -1, templeFree: -1, seaGift: -1, onward: false, bogSolo: false, south: false, flat: false, invite: false, homeMoored: false, wrecked: -1, diveBtns: [], flames: 0, winch: 0, spears: 0, dinghy: [], voyage: null, finale: false, bench: null, campNear: 0, campBuild: "", boss: null, zoneBtn: null, isle: null, gate: { btn: null, near: false, k: 0, i: 0, f: 0 }, henNear: false, fixNear: -1, henDef: { state: 0, wave: 0, total: 0, left: 0 }, ancient: [], guardsLeft: 0, ferryBtn: 0, shearId: 0, passengers: 0, chatOther: 0, chatN: 0, helper: "", helperNear: false, boatBtn: 0, fishBtn: 0, cart: null, chest: { near: 0, pick: false, open: false, place: false, carried: [] }, neck: { own: false, on: false, cd: 0, signal: 0, place: "" }, carried: 0, cap: 12, partnerOnline: false, partnerName: "", chapter: 1, goals: [], armed: true, weapon: 0, guard: false, hasBow: false, hasShield: false, arrows: 0, auto: true, gather: false, hp: 10, near: -1, fruit: "", fruitN: 0, pop: 0, popCap: 0, fox: -1, alerts: [], siege: { wave: 0, total: 0, left: 0, night: false }, h: { ok: 0, wounded: 0, taken: 0, cursed: 0, guards: 0 } };

/** Полоса босса: зверь главы 23/25 (тип 0/1) или альфа-волк главы 15 (тип 2, фазы по доле здоровья: 66% и 33%). */
function bossOf(w: KingdomWorld): Hud["boss"] {
  const now = performance.now();
  if (w.beast && !w.beast.dyingAt && (w.beast.type < 3 || w.beast.type === 4 || w.mySection() === 5)) return { type: w.beast.type === 4 ? 5 : w.beast.type === 3 ? 4 : w.beast.type === 2 ? 3 : w.beast.type, hp: w.beast.hp, max: w.beast.maxHp, phase: w.beast.phase, warded: !!w.beast.wards, hit: now - w.beast.hitAt < 160 };
  for (const wolf of w.wolves.values()) {
    if (wolf.kind !== "alpha" || wolf.hp <= 0) continue;
    const f = wolf.hp / Math.max(1, wolf.maxHp);
    return { type: 2, hp: wolf.hp, max: wolf.maxHp, phase: f <= 0.33 ? 3 : f <= 0.66 ? 2 : 1, hit: now < wolf.hurtUntil };
  }
  return null;
}

function fruitOf(w: KingdomWorld): { fruit: string; fruitN: number } {
  // сначала еда; если её нет - лекарства из рюкзака (бинт, отвар, аптечка), чтобы лечиться той же кнопкой
  for (const c of ["a", "p", "b", "r", "j", "m", "x", "Y", "D", "K"]) {
    const n = w.carriedOf(c);
    if (n > 0) return { fruit: c, fruitN: n };
  }
  return { fruit: "", fruitN: 0 };
}

/** Итоги королевства для экрана победы: [ключ, значение]. */
function victoryStats(w: KingdomWorld, end: number): [string, number | string][] {
  const built = w.sites.filter((s) => s.built).length;
  const levels = w.sites.reduce((n, s) => n + (s.built ? s.level : 0), 0);
  const h = w.health();
  return [
    ["chapters", `${arcsDone(end + 1, end)}/${arcsTotal(end)}`],
    ["subchapters", `${end}/${end}`],
    ["residents", h.ok + h.wounded + h.taken + h.cursed],
    ["guards", h.guards],
    ["buildings", `${built}/${SITES.length}`],
    ["levels", levels],
    ["kills", w.life.kills],
    ["rescued", w.life.resc],
    ["waves", w.life.waves],
    ["trades", w.life.trades],
    ["grown", w.life.grown],
  ];
}

const WING_MAX = WINGS.maxMs;
const WING_CD = WINGS.cooldownMs;

function WingIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M2.5 14.5c1.2-6 6-10 12-10.5-2 1.5-3 3-3.6 4.8 2.4-1.6 5-2.4 8-2.3-3.2 1.2-5.4 3-6.8 5.4 2-.7 4-.8 6-.4-2.8 1.4-5 3.3-6.3 6.3-1 2.3-3.3 3.4-5.8 3.1l-.5-1.5c.6-1.8.4-3.4-.8-4.7-1.5-1.6-2.4-2.6-2.2-4.2z" />
    </svg>
  );
}

function hudOf(w: KingdomWorld, now = performance.now()): Hud {
  const me = w.me;
  // из сюжетной зоны экспедиции до пленников не добраться (и срок у них на это время стоит)
  const atHome = !me || regionAt(me.x, me.y) === "home";
  const alerts = (w.myZone >= ISLE.zone || !atHome ? [] : w.captives(now))
    .slice(0, 2)
    .map((c) => {
      const dx = c.x - (me?.x ?? c.x);
      const dy = c.y - (me?.y ?? c.y);
      return { id: c.id, state: c.state, left: Math.ceil(c.left / 1000), ang: Math.round((Math.atan2((dx + dy) * ISO_Y, (dx - dy) * ISO_X) * 180) / Math.PI), dist: Math.round(Math.hypot(dx, dy) / 10) };
    });
  const partner = w.players.find((p) => p && p.slot !== w.you);
  const goals = (chapterDefOf(w.chapter)?.goals ?? []).map((g) => w.goalProgress(g));
  const fs = w.me ? w.fishing.get(w.me.slot) : undefined;
  // на палубе пиратов овечка «числится в шлюпке»: выйти из неё отсюда нельзя
  const boatBtn = w.me && w.me.hp > 0 && !w.trophyHand(w.me.slot) && !w.pirates.boarder(w.me.slot, performance.now()) ? (w.me.boat ? (w.canLeave() ? 2 : 0) : w.canBoard() ? 1 : 0) : 0;
  const fishBtn = w.canFish() || fs ? (fs ? (fs.st === 2 ? 3 : 2) : 1) : 0;
  const cart: Hud["cart"] = w.cart && me && w.atCart() ? {
    seat: me.cart ? "leave" : partner?.cart === 1 ? "ride" : "push",
    role: me.cart === 2 && partner?.cart !== 1 ? "drive" : me.cart === 1 && partner?.cart === 2 ? "swap" : null,
    cargo: w.cart.cargo.length,
    cap: w.cartCap(),
    level: w.cartLevel,
    pack: w.carried > 0 && w.cart.cargo.length < w.cartCap(),
    unload: w.cart.cargo.length > 0 && w.cartAtStore() && w.stored < w.storeCap,
    forge: w.cartAtForge(),
    carrying: !!w.carriedChest,
  } : null;
  const wingsOn = w.vip && !!me?.wings && me.hp > 0;
  const wings = { show: wingsOn, flying: !!me?.flying, fly: me?.flying ? Math.max(0, Math.round((w.flyEndAt - now) / 100) * 100) : 0, cd: !me?.flying && w.wingsCdAt > now ? Math.round((w.wingsCdAt - now) / 100) * 100 : 0, can: wingsOn && !me?.boat && !me?.cart && !me?.sit && w.chestsAllowFlight };
  const farm = { near: w.farmNear(), tool: w.farm.tool, crop: w.farm.crop, hold: w.farm.hold, blocked: w.farm.blocked, seeds: w.carriedOf("e"), water: w.carriedOf("q"), gt: w.gtools, herbs: w.chapter >= HERB.unlockChapter };
  const sec = (until: number) => Math.max(0, Math.ceil((until - now) / 1000));
  const signal = sec(w.bells[1 - w.you]?.until ?? 0);
  const neck = { own: !!me?.hasBell, on: !!me?.bellOn, cd: sec(w.bells[w.you]?.cdAt ?? 0), signal, place: signal ? w.partnerPlace() : "" };
  return { ball: me && w.winter.holding(me.slot) ? (w.winter.players[me.slot]?.[4] ?? 0) : 0, neck, farm, fun: funHud(w, now, w.mode === "solo"), templeReserve: w.templeReserve, ancientCrown: w.ancientCrown, wings, parrotOn: !!me?.parrot, freeBtn: w.canFree(), freeMode: w.freeMode(), torch: { owned: !!me?.hasTorch, on: !!me?.torch }, weather: w.myZone < 0 ? w.weather[0] : 0, bell: w.bellAction(now), ship: w.shipControls(), seaStep: w.seaStep, pirateStep: w.pirateStep, captive: w.captive, ferried: w.ferried, swampPure: w.zones[6] ? +w.pointSeen(6, 29) : -1, bogSolo: w.mode === "solo", onward: w.ex.nx === 1, templeFree: w.zones[7] ? +w.pointSeen(7, 29) : -1, seaGift: w.zones[8] ? +w.pointSeen(8, 29) : -1, south: w.ex.sg === 1, flat: w.flatView, invite: w.ex.iv === 1, homeMoored: w.ship.launch === 2 && w.ship.nav.moored, wrecked: w.wrecked, diveBtns: [...w.seaActions(), ...w.pirateButtons(), ...w.trophyButtons().map((a) => `t-${a}` as const), ...w.campButtons().map((a) => `p-${a}` as const), ...w.warrenButtons().map((a) => `w-${a}` as const), ...w.trialButtons().filter((a) => a !== "leave").map((a) => `w-${a}` as const), ...(w.inRace ? (["w-leave"] as const) : []), ...w.cafeButtons().map((a) => `c-${a}` as const), ...w.bogButtons().map((a) => `b-${a}` as const), ...w.oathButtons().map((a) => `o-${a}` as const), ...w.deepButtons().map((a) => `d-${a}` as const)], flames: w.flames, winch: w.sea.winch, spears: w.gear.spears, dinghy: w.dinghyActions(), voyage: w.voyageControls(), finale: w.finaleAt !== null, bench: w.benchActions(), campNear: w.nearCamp()?.id ?? 0, campBuild: w.chapter >= 2 && me && me.hp > 0 && !me.boat && !me.cart && !me.sit ? w.campBuildState() : "", boss: bossOf(w), zoneBtn: w.zoneButton(), isle: w.isleHud(), gate: { btn: w.gateButton(), near: w.nearGate(), k: w.secret.k, i: w.secret.i, f: w.secret.f }, henNear: w.nearKing(), fixNear: w.nearFix(), henDef: { state: w.hen.def, wave: w.hen.waves + 1, total: w.hen.total, left: w.hen.left }, ancient: w.ancientActions(), guardsLeft: w.anc.guards ? w.anc.left : 0, ferryBtn: w.ferryMode(), shearId: w.shearTarget(performance.now())?.id ?? 0, passengers: w.passengers, chatOther: w.chatOther, chatN: w.chatTotal, helper: w.helper ? `${w.helper.order}|${w.helper.status}|${w.helper.hp}|${w.helper.bag}|${w.helper.done}|${w.helper.amount}` : "", helperNear: w.helperNear(), boatBtn, fishBtn, cart, chest: w.chestActions(), carried: w.carried, cap: w.cap, partnerOnline: !!partner?.online, partnerName: partner?.name ?? "", chapter: w.chapter, goals, armed: w.me?.armed ?? true, weapon: w.me?.weapon ?? 0, guard: w.me?.guard ?? false, hasBow: w.me?.hasBow ?? false, hasShield: w.me?.hasShield ?? false, arrows: w.me?.arrows ?? 0, auto: w.me?.auto ?? true, gather: w.gatherTarget(), hp: w.me?.hp ?? 10, near: w.nearSite(), ...fruitOf(w), pop: w.population, popCap: w.popCap, fox: w.story === 2 ? w.residents.filter((r) => r.st !== RES_FOX).length : -1, alerts, siege: atHome ? { ...w.siege } : { wave: 0, total: 0, left: 0, night: false }, h: w.health() };
}

/** Значки кнопок действий древнего острова. */
const ANCIENT_ICON: Record<string, string> = { clear: "⛏️", gear: "⚙️", place: "🔩", turn: "🔄", decipher: "📜", open: "🚪", read: "🔍" };

type Dialog =
  | { kind: "create" }
  | { kind: "rename"; item: KingdomListItem; name: string }
  | { kind: "share"; code: string }
  | { kind: "confirm"; action: "delete" | "reset" | "leave"; item: KingdomListItem };

interface DoneInfo {
  /** Награда за эту главу уже была получена в другом королевстве: рубины не начисляются. */
  claimed: boolean;
  /** Пройденная глава. */
  chapter: number;
  rubies: number;
}

/** Шаги окна «Как играть»; keys - есть отдельные подсказки для телефона и компьютера. */
const GUIDE_STEPS = [
  { topic: "move", Icon: Hand, keys: true },
  { topic: "build", Icon: Pickaxe, keys: false },
  { topic: "defend", Icon: Shield, keys: true },
  { topic: "coop", Icon: Users, keys: false },
] as const;

export default function KingdomGame({ inviteCode, onClose }: { inviteCode: string | null; onClose: () => void }) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const refreshWallet = useRefreshWallet();
  const isAdmin = useAdminAccess().can("games.manage");

  const [screen, setScreen] = useState<Screen>("lobby");
  // карта кампании закрывает мир целиком: пока она открыта, мир не рисуем (симуляция и снапшоты идут как обычно)
  const screenRef = useRef<Screen>("lobby");
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [list, setList] = useState<KingdomList | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [winterSeen, setWinterSeen] = useState<boolean | null>(null);
  useEffect(() => setWinterSeen(readLobbyWinter()), []);
  useEffect(() => {
    if (list) storeLobbyWinter(!!((list.season ?? 0) & winterBit("look")));
  }, [list]);
  const [menu, setMenu] = useState<string | null>(null);
  const [chapterRoom, setChapterRoom] = useState<string>("");
  const [mapSnap, setMapSnap] = useState<CampaignSnapshot | null>(null);
  const [mapTimes, setMapTimes] = useState<ChapterTimes>({});
  const [mapSkins, setMapSkins] = useState<{ me: number; partner: number | null }>({ me: 0, partner: null });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [soloMode, setSoloMode] = useState(false);
  const [newMode, setNewMode] = useState<"solo" | "coop">("solo");
  const [newName, setNewName] = useState("");
  const [skins, setSkins] = useState<number[]>([0]);
  const [skin, setSkin] = useState(0);
  // новое лобби по макету - только на большом экране; на телефоне (и боком) прежнее
  const wide = useSyncExternalStore(
    (onChange) => {
      const q = window.matchMedia(WIDE_LOBBY);
      q.addEventListener("change", onChange);
      return () => q.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE_LOBBY).matches,
    () => false,
  );
  const [error, setError] = useState<KingdomErrorCode | null>(null);
  const [roomCode, setRoomCode] = useState<string>("");
  const [hud, setHud] = useState<Hud>(HUD0);
  const [mix, setMix] = useState<SoundSettings>(() => ({ master: 0.85, ambient: 0.6, effects: 1, spatial: true, muted: false, chat: true, parrot: true }));
  const [soundOpen, setSoundOpen] = useState(false);
  // места для зимних кнопок: в правой колонке и среди контекстных действий
  const [winterSide, setWinterSide] = useState<HTMLDivElement | null>(null);
  const [winterCtx, setWinterCtx] = useState<HTMLDivElement | null>(null);
  const [lobbySettings, setLobbySettings] = useState(false);
  const [bugList, setBugList] = useState(false);
  /** Непрочитанные уведомления об исправленных багах: один запрос при открытии игры, без опроса. */
  const [bugUnread, setBugUnread] = useState(0);
  const [bugTick, setBugTick] = useState(0);
  const { socket: appSocket } = usePresenceSocket();
  // Администратор сменил статус моего репорта: сервер шлёт сигнал по общему WebSocket приложения (работает и в лобби, и в игре).
  useEffect(() => {
    if (!appSocket) return;
    const onFeedback = () => {
      setBugTick((n) => n + 1);
      void fetchMyBugs().then((d) => d && setBugUnread(d.unread));
    };
    appSocket.on("kingdomBugFeedback", onFeedback);
    return () => {
      appSocket.off("kingdomBugFeedback", onFeedback);
    };
  }, [appSocket]);
  useEffect(() => {
    let live = true;
    void fetchMyBugs().then((d) => live && d && setBugUnread(d.unread));
    return () => {
      live = false;
    };
  }, []);
  const sound = !mix.muted;
  const [voiceCfg, setVoiceCfg] = useState<VoiceSettings>(() => ({ enabled: true, volume: 1, mutePartner: false }));
  const [voiceSt, setVoiceSt] = useState<VoiceStatus | null>(null);
  const voiceRef = useRef<VoiceChat | null>(null);
  const changeVoice = (change: Partial<VoiceSettings>) => {
    const next = updateVoice(change);
    setVoiceCfg({ ...next });
    voiceRef.current?.setSettings(next);
  };
  const changeMix = (change: Partial<SoundSettings>) => setMix({ ...updateSound(change) });
  const [graphics, setGraphics] = useState<GraphicsMode>(readGraphics);
  const [hudLabels, setHudLabels] = useState(readHudLabels);
  const [hudHidden, setHudHidden] = useState(readHudHidden);
  /** При скрытом интерфейсе открыто маленькое меню слева. */
  const [hudPeek, setHudPeek] = useState(false);
  const graphicsRef = useRef(graphics);
  const [weatherFlashes, setWeatherFlashes] = useState(true);
  const weatherFlashesRef = useRef(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const reduceMotionRef = useRef(false);
  useEffect(() => {
    const enabled = readWeatherFlashes();
    weatherFlashesRef.current = enabled;
    setWeatherFlashes(enabled);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reduceMotionRef.current = motion.matches;
      setReduceMotion(motion.matches);
    };
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  const diagnosticsRef = useRef<HTMLPreElement | null>(null);
  const [diagnostics] = useState(diagnosticsEnabled);
  const [traffic] = useState(() => diagnostics ? new KingdomTraffic() : undefined);
  const changeGraphics = (mode: GraphicsMode) => {
    graphicsRef.current = mode;
    setGraphics(mode);
    storeGraphics(mode);
  };
  useEffect(() => {
    setMix({ ...soundSettings() });
    setVoiceCfg({ ...voiceSettings() });
    // жест пользователя: разблокирует и звук игры, и воспроизведение голоса (Safari/iOS/PWA)
    const unlock = () => {
      unlockSound();
      voiceRef.current?.unlock();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchend", unlock, { passive: true });
    window.addEventListener("touchend", unlockParrotVoice, { passive: true });
    window.addEventListener("click", unlockParrotVoice);
    const vis = () => {
      if (document.visibilityState === "visible") voiceRef.current?.onVisible();
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchend", unlock);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  const [link, setLink] = useState(true);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [tester, setTester] = useState(false);
  const [bug, setBug] = useState<{ shot: Blob | null } | null>(null);
  /** Режим тестировщика: что разрешил сервер, открыто ли тестовое лобби и идёт ли игра в тестовом королевстве. */
  const [testState, setTestState] = useState<TesterState>({ tester: false });
  const [testLobby, setTestLobby] = useState(false);
  const [testMode, setTestMode] = useState(false);
  /** Учебная поляна «Главы 0» и королевство, которое создать после неё. */
  const [training, setTraining] = useState(false);
  const trainingRef = useRef(false);
  /** Повторяемая глава (личная копия без наград) или null. */
  const [replayOf, setReplayOf] = useState<number | null>(null);
  const afterTraining = useRef<{ mode: "solo" | "coop"; name: string } | null>(null);
  const [tutBook, setTutBook] = useState(false);
  const testModeRef = useRef(false);
  const reloadTester = useCallback(() => {
    void fetchTester().then((s) => setTestState(s ?? { tester: false }));
  }, []);
  useEffect(reloadTester, [reloadTester]);
  useEffect(() => setTester(readTester()), []);
  const changeTester = (on: boolean) => {
    setTester(on);
    storeTester(on);
  };
  /** Кадр снимается в момент нажатия (drawImage выполняется синхронно), окно открывается после. */
  const openBug = () => {
    playSfx("tap");
    const p = captureCanvas(canvasRef.current);
    void p.then((shot) => setBug({ shot }));
  };
  const [copied, setCopied] = useState(false);
  const [taskOpen, setTaskOpen] = useState(true);
  /** «Начать заново»: подтверждение, ожидание партнёра (я спросил) или вопрос партнёра. */
  const [restartUi, setRestartUi] = useState<{ step: "confirm" | "wait" | "ask"; scope: "c" | "b"; name?: string } | null>(null);
  const [partnerOpen, setPartnerOpen] = useState(false);
  // после создания королевства на двоих плашка приглашения открывается сама, пока её не закроют
  const [invitePrompt, setInvitePrompt] = useState(false);
  const [done, setDone] = useState<DoneInfo | null>(null);
  /** Приглашение кроликов отложено: вместо окна - кнопка в задании. */
  const [inviteLater, setInviteLater] = useState(false);
  const [isleStory, setIsleStory] = useState<number | null>(null);
  const isleStoryT = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Что сервер открыл в кампании этого королевства; блок 1 по умолчанию (старый сервер). */
  const [campaign, setCampaign] = useState<CampaignView>(DEFAULT_VIEW);
  const campaignRef = useRef<CampaignView>(DEFAULT_VIEW);
  /** Блок, о котором показываем «Новое приключение» (подтверждение уходит на сервер один раз). */
  const [newBlock, setNewBlock] = useState<number | null>(null);
  // ресурсы открытых блоков (цели глав 31+) нужны и без карты: подгружаем сразу, как только сервер открыл блок
  useBlockAssets(campaign);
  const applyCampaign = useCallback((raw: unknown) => {
    const v = parseCampaignView(raw);
    campaignRef.current = v;
    setCampaign(v);
    if (v.notice !== null) setNewBlock((cur) => cur ?? v.notice);
  }, []);
  /** Диалог о возвращении домой после победы над королём лисиц. */
  const [finale, setFinale] = useState(false);
  const paidRef = useRef(new Map<number, number>());
  const rewards = useKingdomRewards();
  const rewardsRef = useRef(rewards);
  rewardsRef.current = rewards;
  /** Главы, окно завершения которых уже показано в этой сессии. */
  const doneShownRef = useRef(new Set<number>());
  /** Сюжетные диалоги: очередь на показ (id из DIALOGS), номер реплики и уже закрытые в этой сессии (повторно не ставим). */
  const [dialogQueue, setDialogQueue] = useState<number[]>([]);
  const [dialogLine, setDialogLine] = useState(0);
  const dialogDoneRef = useRef(new Set<number>());
  /** Катсцена обнаружения Древней карты уже показана в этой сессии: дальше идёт сам диалог. */
  const [mapSeen, setMapSeen] = useState(false);
  const [rescueSeen, setRescueSeen] = useState(false);
  // катсцены моря: только по переходу шага на глазах игрока, после перезагрузки не повторяются
  const [seaScenes, setSeaScenes] = useState<SeaScene[]>([]);
  const [seenStep, setSeenStep] = useState(-1);
  if (hud.seaStep !== seenStep) {
    setSeenStep(hud.seaStep);
    const due: SeaScene[] = [];
    if (seenStep >= 0 && seenStep < 1 && hud.seaStep >= 1 && hud.seaStep <= 2) due.push("collision");
    if (seenStep >= 0 && seenStep < 2 && hud.seaStep === 2) due.push("dive");
    if (due.length) setSeaScenes((q) => [...q, ...due]);
  }
  const [seenPirates, setSeenPirates] = useState(-1);
  if (hud.pirateStep !== seenPirates) {
    setSeenPirates(hud.pirateStep);
    if (seenPirates === 0 && hud.pirateStep >= 1) setSeaScenes((q) => [...q, "pirates"]);
  }
  const [seenWreck, setSeenWreck] = useState(-1);
  if (hud.wrecked !== seenWreck) {
    setSeenWreck(hud.wrecked);
    if (seenWreck === 0 && hud.wrecked === 1) setSeaScenes((q) => [...q, "wreck"]);
  }
  const [seenCaptive, setSeenCaptive] = useState(-1);
  if (hud.captive !== seenCaptive) {
    setSeenCaptive(hud.captive);
    if (seenCaptive === 0 && hud.captive === 1) setSeaScenes((q) => [...q, "captured"]);
  }
  const [seenFerry, setSeenFerry] = useState(0);
  const [arrivalDue, setArrivalDue] = useState(false);
  if (hud.ferried !== seenFerry) {
    setSeenFerry(hud.ferried);
    if (hud.ferried > seenFerry) setArrivalDue(true);
  }
  // очищение топей: катсцена только по переходу на глазах игрока
  const [seenPure, setSeenPure] = useState(-1);
  const [purifyDue, setPurifyDue] = useState(false);
  if (hud.swampPure !== seenPure) {
    setSeenPure(hud.swampPure);
    if (seenPure === 0 && hud.swampPure === 1) setPurifyDue(true);
  }
  const [seenFree, setSeenFree] = useState(-1);
  const [liberationDue, setLiberationDue] = useState(false);
  if (hud.templeFree !== seenFree) {
    setSeenFree(hud.templeFree);
    if (seenFree === 0 && hud.templeFree === 1) setLiberationDue(true);
  }  const [seenGift, setSeenGift] = useState(hud.seaGift);
  const [songDue, setSongDue] = useState(false);
  if (hud.seaGift !== seenGift) {
    setSeenGift(hud.seaGift);
    if (seenGift === 0 && hud.seaGift === 1) setSongDue(true);
  }

  const [loaded, setLoaded] = useState(false);
  // джойстик рисуется напрямую в DOM: палец шлёт 60-120 событий/с, и каждое не должно перерисовывать React-дерево
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clientRef = useRef<KingdomClient | null>(null);
  const partnerParrotRef = useRef<(w: KingdomWorld, slot: number, data: (string | number)[]) => void>(() => {});
  const [panelSite, setPanelSite] = useState<number | null>(null);
  /** Открытая панель хранилища: телега или id сундука. */
  const [stash, setStash] = useState<"cart" | number | null>(null);
  const [campOpen, setCampOpen] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [henOpen, setHenOpen] = useState(false);
  const [exOpen, setExOpen] = useState(false);
  const shipOpRef = useRef(0);
  const cafeAtRef = useRef(-1e9);
  const bogAtRef = useRef(-1e9);
  const areaRef = useRef<"bog" | "oath" | "deep">("bog");
  const onSea = useCallback((op: string) => {
    const sea = worldRef.current?.sea;
    if (op === "struggle" && sea) sea.struggles++;
    // удар - обычный взмах оружием, а не команда корабля
    if (op === "strike") clientRef.current?.swing();
    else if (op.startsWith("t-")) clientRef.current?.ship("trophy", op.slice(2));
    else if (op.startsWith("p-")) clientRef.current?.ship("prison", op.slice(2));
    else if (op.startsWith("w-suspect:")) {
      if (worldRef.current) worldRef.current.accusePick = op.slice("w-suspect:".length);
    } else if (op.startsWith("w-evidence:")) {
      const w = worldRef.current;
      if (w?.accusePick) clientRef.current?.warren(`accuse:${w.accusePick}:${op.slice("w-evidence:".length)}`);
      if (w) w.accusePick = "";
    } else if (op.startsWith("w-")) clientRef.current?.warren(op.slice(2));
    else if (op.startsWith("d-")) { bogAtRef.current = performance.now(); areaRef.current = "deep"; clientRef.current?.deep(op.slice(2)); }
    else if (op.startsWith("o-")) { bogAtRef.current = performance.now(); areaRef.current = "oath"; clientRef.current?.oath(op.slice(2)); }
    else if (op.startsWith("b-")) { areaRef.current = "bog"; bogAtRef.current = performance.now(); clientRef.current?.swamp(op.slice(2)); }
    else if (op.startsWith("c-")) { cafeAtRef.current = performance.now(); clientRef.current?.cafe(op.slice(2)); }
    else clientRef.current?.ship(op);
  }, []);
  const onShip = useCallback((op: string, arg?: number | string) => {
    shipOpRef.current = performance.now();
    clientRef.current?.ship(op, arg);
  }, []);
  const exOpRef = useRef({ op: "", at: -1e9 });
  const onExpAct = useCallback((op: string, arg?: number) => {
    exOpRef.current = { op, at: performance.now() };
    clientRef.current?.expedition(op, arg);
  }, []);
  const closeExp = useCallback(() => setExOpen(false), []);
  const [testerOpen, setTesterOpen] = useState(false);
  const campOpRef = useRef({ op: "", at: -1e9 });
  const tradeAtRef = useRef(-1e9);
  /** Когда в последний раз ушло действие на грядке: ответы-отказы сервера в это время не показываем всплывашкой (гонка с напарником - обычное дело). */
  const farmAtRef = useRef(-1e9);
  // снегопад - местная настройка графики этого устройства
  const [snowfall, setSnowfall] = useState(true);
  const [aurora, setAurora] = useState(true);
  const onAurora = useCallback((on: boolean) => {
    saveAurora(on);
    setAurora(on);
  }, []);
  const snowRef = useRef(true);
  useEffect(() => {
    snowRef.current = snowfallOn();
    setSnowfall(snowRef.current);
    setAurora(auroraOn());
  }, []);
  const onSnow = useCallback((on: boolean) => {
    snowRef.current = on;
    setSnowfall(on);
    saveSnow(on);
  }, []);
  const funAtRef = useRef(-1e9);
  const markFun = useCallback(() => { funAtRef.current = performance.now(); }, []);
  // рюкзак: окно выбрасывания ресурсов (выбранный код, сколько, подтверждение очистки)
  const [bagOpen, setBagOpen] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [achOpen, setAchOpen] = useState(false);
  const [achNew, setAchNew] = useState<{ id: string; rubies: number }[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  // открытый чат сам показывает сообщения: всплывшие не должны вернуться после закрытия
  useEffect(() => { if (chatOpen) setChatNotes([]); }, [chatOpen]);
  const [chatText, setChatText] = useState("");
  /** Быстрые фразы: null - как удобнее устройству (с геймпада открыты сразу). */
  const [talk, setTalk] = useState<boolean | null>(null);
  /** Показ набора текста: 0 выключено, 1 точки (по умолчанию), 2 живой текст (передаём черновик партнёру). */
  const typingSent = useRef(false);
  const typingAt = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // индикатор набора: не чаще 4 раз в секунду, изменения объединяются; пустое поле/закрытый чат/выкл - стоп
  useEffect(() => {
    const stop = () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = null;
      if (typingSent.current) {
        typingSent.current = false;
        clientRef.current?.typing(0);
      }
    };
    if (!chatOpen || !chatText.trim()) {
      stop();
      return;
    }
    if (typingTimer.current) return;
    const wait = Math.max(0, 250 - (performance.now() - typingAt.current));
    typingTimer.current = setTimeout(() => {
      typingTimer.current = null;
      const now = performance.now();
      // пишущим над овечкой видны три точки; освежать их достаточно раз в секунду
      if (typingSent.current && now - typingAt.current < 1000) return;
      typingAt.current = now;
      typingSent.current = true;
      clientRef.current?.typing(1);
    }, wait);
  }, [chatText, chatOpen]);
  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (typingSent.current) clientRef.current?.typing(0);
    },
    [],
  );
  const [chatSeen, setChatSeen] = useState(0);
  const [kb, setKb] = useState(0);
  const chatEnd = useRef<HTMLDivElement | null>(null);
  const chatSentAt = useRef(0);
  const [bagCode, setBagCode] = useState<string | null>(null);
  const [bagN, setBagN] = useState(1);
  const [bagAsk, setBagAsk] = useState(false);
  // Панель здания, до которого игрок уже не достаёт (отошёл, переподключение, смена главы), закрываем, иначе кнопка «Открыть» оставалась бы скрытой.
  useEffect(() => {
    if (panelSite === null || hud.near === panelSite) return;
    const id = setTimeout(() => setPanelSite(null), 350);
    return () => clearTimeout(id);
  }, [panelSite, hud.near]);
  const namesRef = useRef<Record<string, string>>({});
  const useHintRef = useRef("");
  const hintDevice = useHintDevice();
  const controlHints = useControlPrefs();
  useEffect(() => {
    namesRef.current = {
      house: t("buildings.house"),
      storage: t("buildings.storage"),
      sawmill: t("buildings.sawmill"),
      farm: t("buildings.farm"),
      bakery: t("buildings.bakery"),
      forge: t("buildings.forge"),
      tower: t("buildings.tower"),
      castle: t("buildings.castle"),
      market: t("buildings.market"),
      barracks: t("buildings.barracks"),
      well: t("buildings.well"),
      dock: t("buildings.dock"),
      garden: t("buildings.garden"),
      armory: t("buildings.armory"),
      apothecary: t("buildings.apothecary"),
      smelter: t("buildings.smelter"),
      bigpier: t("buildings.bigpier"),
      shipyard: t("buildings.shipyard"),
      shipstore: t("buildings.shipstore"),
    };
    // на сенсорном экране подсказки-плашки нет: там есть кнопка действия
    useHintRef.current = !controlHints.hints || hintDevice === "touch" ? "" : `[${hintDevice === "pad" ? padLabel("confirm") : keyLabel("interact")}] ${t("controls.open")}`;
  });
  const worldRef = useRef<KingdomWorld | null>(null);
  const guideRef = useRef<HTMLDialogElement | null>(null);
  const [news, setNews] = useState<NewsEntry[]>([]);
  useEffect(() => {
    setNews(pendingNews(loadNewsSeen(), KINGDOM_NEWS));
  }, []);
  // плашка нововведений после 30-й главы: один раз, когда игрок вошёл в такое королевство
  const [advNews, setAdvNews] = useState<NewsEntry[]>([]);
  const advReached = screen === "world" && hud.chapter >= ADVANCED_CHAPTER;
  useEffect(() => {
    if (advReached) setAdvNews(pendingNews(loadNewsSeen(ADVANCED_NEWS_KEY), ADVANCED_NEWS));
  }, [advReached]);
  const skinRef = useRef(0);
  const skinSave = useRef(Promise.resolve());

  // --- обучение: в тестовом королевстве прогресс живёт только в памяти ---
  const lang = langOf(locale);
  const tut = useTutorial(!testMode, lang, SITES);
  const tutRef = useRef(tut);
  tutRef.current = tut;
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const tutUi = useRef({ panel: null as number | null, bagOpen: false, shopOpen: false, mapOpen: false, chatOpen: false, helpOpen: false, expeditionOpen: false, touch: false });
  tutUi.current = { panel: panelSite, bagOpen, shopOpen, mapOpen: screen === "chapters", chatOpen, helpOpen: tutBook, expeditionOpen: exOpen, touch };
  // вступительный ролик: «new» - ждёт учебную поляну, «created» - новое королевство без неё, «again» - открыли из справочника
  const [introFilm, setIntroFilm] = useState<"new" | "watched" | "created" | "again">("new");
  const tutBusy = useRef(false);
  tutBusy.current = dialogQueue.length > 0 || done !== null || newBlock !== null || finale;
  /** Колонка под заданиями: сюда встаёт наставник. */
  const [feed, setFeed] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const w = worldRef.current;
    if (!hud.farm.near && w?.farm.tool) w.farmEquip(w.farm.tool);
  }, [hud.farm.near, hud.farm.tool]);
  const padApi = useRef<PadApi>(null) as React.MutableRefObject<PadApi>;
  const { context: padContext, radial: padRadial } = useKingdomPad(padApi);
  const padMode = useInputMode() === "pad";
  const consoleMode = useConsole();
  const talkOpen = talk ?? (padMode || consoleMode);
  const [pause, setPause] = useState<"main" | SettingsTab | null>(null);
  const [questFocus, setQuestFocus] = useState(false);
  const joyRef = useRef<{ id: number; bx: number; by: number } | null>(null);
  /** Штурвал на экране: обычный джойстик отключён. */
  const wheelOnRef = useRef(false);
  const rowingRef = useRef(false);
  const toastId = useRef(0);
  const roomCodeRef = useRef("");
  const autoJoined = useRef(false);

  const say = useCallback((text: string) => setToast({ text, id: ++toastId.current }), []);
  const chooseSkin = useCallback((id: number) => {
    // Последовательная запись при быстром переключении в лобби.
    skinSave.current = skinSave.current.then(async () => {
      try {
        const { selected } = await selectKingdomSkin(id);
        setSkin(selected);
        setSkins((ids) => ids.includes(selected) ? ids : [...ids, selected]);
      } catch {
        say(t("error.skin"));
      }
      clientRef.current?.refreshPerks();
    });
  }, [say, t]);
  useEffect(() => {
    if (shopOpen && !testMode) clientRef.current?.refreshPerks();
  }, [shopOpen, testMode]);

  const [chatNotes, setChatNotes] = useState<ChatNote[]>([]);
  const [notesOn, setNotesOn] = useState(true);
  useEffect(() => setNotesOn(loadChatNotify()), []);
  const noteDone = useCallback((id: number) => setChatNotes((list) => list.filter((n) => n.id !== id)), []);
  // надпись на руинах: подсказка остаётся на экране, пока её не закроют (или не пройдёт время)
  const [inscription, setInscription] = useState<{ text: string; title: string; id: number } | null>(null);
  useEffect(() => {
    if (!inscription) return;
    const h = setTimeout(() => setInscription(null), 14000);
    return () => clearTimeout(h);
  }, [inscription]);
  const ancientOpRef = useRef({ op: "", at: -1e9 });
  useEffect(() => {
    if (!toast) return;
    const h = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(h);
  }, [toast]);
  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

  // При возврате в лобби обновляем доступные облики и выбор профиля.
  useEffect(() => {
    if (screen !== "lobby") return;
    let cancelled = false;
    const pending = skinSave.current;
    void Promise.allSettled([pending.then(fetchKingdomSkins), fetchKingdomList()]).then(([s, m]) => {
      if (cancelled) return;
      if (s.status === "fulfilled" && pending === skinSave.current) {
        setSkins(s.value.skins.length ? s.value.skins : [0]);
        setSkin(s.value.selected);
      }
      if (m.status === "fulfilled") setList(m.value);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [screen]);
  const reloadList = useCallback(() => {
    void fetchKingdomList().then(setList).catch(() => undefined);
  }, []);

  /** Поставить сюжетный диалог в очередь (дубли и уже закрытые отбрасываются); здания, магазин и чат закрываем, чтобы окно не встало поверх них. */
  const enqueueDialog = useCallback((id: number) => {
    if (dialogDoneRef.current.has(id) || !DIALOGS.some((d) => d.id === id)) return;
    setPanelSite(null);
    setCampOpen(false);
    setHenOpen(false);
    setShopOpen(false);
    setBagOpen(false);
    setChatOpen(false);
    setPartnerOpen(false);
    setSoundOpen(false);
    setDialogQueue((q) => (q.includes(id) ? q : [...q, id]));
  }, []);
  const closeDialog = () => {
    const id = dialogQueue[0];
    if (id === undefined) return;
    dialogDoneRef.current.add(id);
    clientRef.current?.seeDialog(id);
    setDialogQueue((q) => q.slice(1));
    setDialogLine(0);
  };

  const onNote = useCallback(
    (n: Note) => {
      if (n.kind === "dialog") {
        enqueueDialog(n.id);
        return;
      }
      if (n.kind === "bell") {
        say(t("bell.notification", { name: n.name }));
        return;
      }
      if (n.kind === "restartAsk") {
        const w = worldRef.current;
        if (!w || n.slot === w.you) return;
        setRestartUi({ step: "ask", scope: n.scope, name: w.players[n.slot]?.name ?? "" });
        return;
      }
      if (n.kind === "restartNo") {
        setRestartUi(null);
        say(t(n.slot < 0 ? "restart.expired" : "restart.declined"));
        return;
      }
      if (!showNote(n.kind, worldRef.current?.me, "site" in n ? SITES[n.site] : undefined)) return;
      if (n.kind === "built") say(t("toast.built", { name: t(`buildings.${SITES[n.site].type}`) }));
      else if (n.kind === "upgraded") say(t("toast.upgraded", { name: t(`buildings.${SITES[n.site].type}`), level: n.level }));
      else if (n.kind === "territory") say(t("toast.territory"));
      else if (n.kind === "river") {
        say(t("toast.river"));
        try {
          localStorage.setItem(`kingdom.river.${roomCodeRef.current}`, "1");
        } catch {
          /* приватный режим */
        }
      }
      else if (n.kind === "bossDown") say(t("toast.bossDown"));
      else if (n.kind === "chapter") {
        const finished = Math.min(n.chapter - 1, campaignRef.current.end);
        // повторное событие той же главы (переподключение, повтор пакета) окно награды второй раз не открывает
        if (doneShownRef.current.has(finished)) return;
        doneShownRef.current.add(finished);
        // здания, магазин, рюкзак и чат закрываем: иначе окно главы встанет поверх них
        setPanelSite(null);
        setCampOpen(false);
        setHenOpen(false);
        setShopOpen(false);
        setBagOpen(false);
        setChatOpen(false);
        setPartnerOpen(false);
        setSoundOpen(false);
        const claimed = !!worldRef.current?.claimed.has(finished);
        setDone({ chapter: finished, claimed, rubies: claimed ? 0 : (paidRef.current.get(finished) ?? rewardsRef.current?.[finished] ?? 0) });
      } else if (n.kind === "died") say(t(n.slot === worldRef.current?.you ? "toast.died" : "toast.partnerDied"));
      else if (n.kind === "respawn") {
        if (n.slot === worldRef.current?.you) say(t("toast.respawn"));
      } else if (n.kind === "bite") say(t("toast.bite"));
      else if (n.kind === "wolfDown") say(t("toast.wolfDown"));
      else if (n.kind === "newResident") say(t(n.kid ? "toast.newKid" : "toast.newResident"));
      else if (n.kind === "grownUp") say(t("toast.grownUp"));
      else if (n.kind === "grabbed") say(t("toast.grabbed", { n: n.id }));
      else if (n.kind === "grabStopped") say(t("toast.grabStopped"));
      else if (n.kind === "delivered") say(t("toast.delivered", { n: n.id }));
      else if (n.kind === "freed") say(t(n.how === 2 ? "toast.curedRes" : "toast.freed", { n: n.id }));
      else if (n.kind === "cursedRes") say(t("toast.cursedRes", { n: n.id }));
      else if (n.kind === "wounded") say(t("toast.wounded", { n: n.id }));
      else if (n.kind === "guardHired") say(t("toast.guardHired"));
      else if (n.kind === "structDown") say(t("toast.structDown", { name: t(`buildings.${SITES[n.site].type}`) }));
      else if (n.kind === "siege") say(n.done ? t("toast.siegeEnd") : n.night ? t("toast.siegeWave", { n: n.wave, total: n.total }) : t("toast.siegeEnd"));
      else if (n.kind === "alphaDown") say(t("toast.alphaDown"));
      else if (n.kind === "trap") say(t("toast.trap"));
      else if (n.kind === "trapReset") say(t("toast.trapReset"));
      else if (n.kind === "foxTake") say(t("toast.foxTake", { n: n.id }));
      else if (n.kind === "foxEnd") say(t("toast.foxEnd"));
      else if (n.kind === "clue") say(t(`story.clue${n.id}`));
      else if (n.kind === "rod") say(t("toast.rod"));
      else if (n.kind === "eagle") say(t("toast.eagle"));
      else if (n.kind === "eagleGrab") say(t("toast.eagleGrab"));
      else if (n.kind === "boatBuilt") say(t("toast.boatBuilt"));
      else if (n.kind === "boatReturn") say(t("toast.boatReturn"));
      else if (n.kind === "boarded") say(n.role !== 1 ? t("toast.boardedPassenger") : inputMode() === "keys" ? t("toast.boardedPilotKeys", { keys: moveLabel() }) : t(inputMode() === "pad" ? "toast.boardedPilotPad" : "toast.boardedPilot"));
      else if (n.kind === "left") say(t("toast.leftBoat"));
      else if (n.kind === "zoneCleared") say(t(n.zone === 2 ? "toast.yardCleared" : "toast.zoneCleared"));
      else if (n.kind === "beastWake") say(t(`toast.beastWake${n.type}`));
      else if (n.kind === "beastDown") say(t(`toast.beastDown${n.type}`));
      else if (n.kind === "beastReset") say(t("toast.beastReset"));
      else if (n.kind === "beastPhase") say(t(n.type === 4 ? `toast.diamondPhase${n.phase}` : n.type === 3 ? `toast.guardianPhase${n.phase}` : n.type === 0 ? "toast.beastPhase0" : n.type === 2 ? "toast.beastPhaseCave" : `toast.beastPhase${n.phase}`));
      else if (n.kind === "zoneEnter") say(t(n.zone === 2 ? "toast.sanctumEnter" : n.zone >= 4 ? `toast.${INTERIORS[n.zone].key}Enter` : "toast.zoneEnter"));
      else if (n.kind === "zoneExit") say(t("toast.zoneExit"));
      else if (n.kind === "storyWave") {
        const k = `interior.${INTERIORS[n.zone].key}.wave${n.round}`;
        if (t.has(k)) say(t(k));
      } else if (n.kind === "sectionOpen") say(t("toast.sectionOpen"));
      else if (n.kind === "oath") say(t(`oath.say.${n.name}`));
      else if (n.kind === "deep") say(t(`deep.say.${n.name}`));
      else if (n.kind === "bog") {
        if (n.name !== "drink" && n.name !== "unleech") say(t(`bog.say.${n.name}`));
      }
      else if (n.kind === "raceEnd") say(t(n.first ? "toast.raceWon" : "toast.raceLost"));
      // остров главы 11: найденное рассказывается крупной подписью, а не коротким всплывающим сообщением
      else if (n.kind === "pointSeen" && n.zone === ISLE.zone) {
        setIsleStory(n.point);
        clearTimeout(isleStoryT.current);
        isleStoryT.current = setTimeout(() => setIsleStory(null), 8000);
      } else if (n.kind === "pointSeen") say(t(`interior.${n.zone >= 4 ? INTERIORS[n.zone].key : n.zone === 2 ? "sanctum" : n.zone === 1 ? "temple" : "mine"}.point${n.point}`));
      else if (n.kind === "mineOpened") say(t("toast.mineOpened"));
      else if (n.kind === "keyFound") say(t(n.mine ? "secret.keyFound" : "secret.keyFoundPartner", { name: t(n.bit === 1 ? "secret.keyTree" : n.bit === 2 ? "secret.keyRiver" : "secret.keyStone") }));
      else if (n.kind === "gatePut") say(t("secret.inserted"));
      else if (n.kind === "gateOpened") say(t("secret.opened"));
      else if (n.kind === "secretWon") say(t("secret.won"));
      else if (n.kind === "secretLoot") say(t("secret.loot"));
      else if (n.kind === "gateOpen") say(t("toast.gateOpen"));
      else if (n.kind === "courtReached") say(t("toast.courtReached"));
      else if (n.kind === "surrender") {
        say(t("toast.surrender"));
        setFinale(true);
      }
      else if (n.kind === "freedCells") say(t("toast.freedCells", { n: n.n }));
      else if (n.kind === "loadedBoat") say(t("toast.loadedBoat", { n: n.n }));
      else if (n.kind === "unloadedBoat") say(t("toast.unloadedBoat", { n: n.n }));
      else if (n.kind === "homeAgain") say(t("toast.homeAgain"));
      else if (n.kind === "sheared") say(t("toast.sheared"));
      else if (n.kind === "fishBite") say(t("toast.fishBite"));
      else if (n.kind === "fishLost") say(t("toast.fishLost"));
      else if (n.kind === "fishCaught") say(t(`toast.fish_${n.code}`));
      else if (n.kind === "campBuilt") say(t("toast.campBuilt"));
      else if (n.kind === "campOut") say(t("toast.campOut"));
      else if (n.kind === "dishReady") say(t("toast.dishReady", { name: t(`res.${n.code}`) }));
      else if (n.kind === "dishTaken") say(t("toast.dishTaken", { n: n.n }));
      else if (n.kind === "campCook") say(t("toast.campCook", { name: t(`camp.recipe${n.recipe}`) }));
      else if (n.kind === "henGave") say(t("toast.henGave", { n: n.n, name: t(`hen.res.${["w", "s", "f", "i"][n.res] ?? "w"}`) }));
      else if (n.kind === "henFixStart") say(t("toast.henFixStart", { name: t(`hen.repair.${n.id}`) }));
      else if (n.kind === "henFixed") say(t("toast.henFixed", { name: t(`hen.repair.${n.id}`) }));
      else if (n.kind === "henFixFailed") say(t("toast.henFixFailed"));
      else if (n.kind === "henDefense") say(t(n.state === 3 ? "toast.henDefenseDone" : n.state === 1 ? "toast.henDefensePrep" : n.state === 2 ? "toast.henDefenseWave" : "toast.henDefenseReset", { n: n.wave, total: n.total }));
      else if (n.kind === "henPact") say(t("toast.henPact"));
      else if (n.kind === "ancient") {
        if (n.code === "read") setInscription({ text: t(`ancient.point.${n.a}.text`), title: t(`ancient.point.${n.a}.title`), id: ++toastId.current });
        else say(n.code === "tablet" ? t("toast.ancient_tablet", { name: t(`ancient.tablet.${n.a}`) }) : t(`toast.ancient_${n.code}`, { n: n.a }));
      }
      else if (n.kind === "tradeDeal") {
        const g = TRADE_GOODS[n.id];
        if (g && n.slot === worldRef.current?.you) {
          say(t(n.dir === 0 ? "toast.tradeBuy" : "toast.tradeSell", { n: n.qty * g.lot, name: t(`res.${g.code}`), price: n.qty * (n.dir === 0 ? g.buy : g.sell) }));
          playTradeSfx(n.dir === 0 ? "deal" : "sell");
        }
      }
      else if (n.kind === "phase") say(t(n.phase === 3 ? "toast.alphaRage" : "toast.alphaPhase"));
    },
    [say, t],
  );

  const startClient = useCallback(
    async (action: (c: KingdomClient) => void) => {
      setError(null);
      setPhase("joining");
      let token = getAuthToken();
      if (!token) {
        try {
          token = await ensureAccessToken();
        } catch {
          token = null;
        }
      }
      if (!token) {
        setError("connect");
        setPhase("idle");
        return;
      }
      voiceRef.current?.close();
      voiceRef.current = null;
      clientRef.current?.dispose();
      const voice = new VoiceChat({ send: (p) => c.sendVoice(p) });
      voiceRef.current = voice;
      setVoiceSt(voice.state);
      voice.subscribe((st) => {
        setVoiceSt(st);
        if (st.error) say(t(`voice.err.${st.error}`));
      });
      const c: KingdomClient = new KingdomClient({
        traffic,
        url: `${getDirectApiOrigin()}/kingdom`,
        token,
        onWelcome: (w: WelcomeMsg, re: boolean) => {
          if (!re) {
            doneShownRef.current.clear();
            dialogDoneRef.current.clear();
            setDialogQueue([]);
            setDialogLine(0);
          }
          testModeRef.current = w.test === true;
          setTestMode(testModeRef.current);
          if (testModeRef.current) setTestLobby(false);
          trainingRef.current = w.training === true;
          setTraining(trainingRef.current);
          if (w.trainingFresh) tutRef.current.restartIntro();
          setReplayOf(w.replay ?? null);
          applyCampaign(w.campaign);
          if (w.replay) setNewBlock(null); // в повторе главы объявлять нечего
          const world = new KingdomWorld(w, performance.now());
          if (!testModeRef.current && world.me) setSkin(world.me.skin);
          world.onNote = onNote;
          world.onHelperNote = (kind) => {
            // помощник работает дома: вдали от него его сообщения не показываются
            if (showNote("delivered", world.me)) say(t(`helper.note.${kind}`));
          };
          world.onChatIn = (slot, text) => {
            const who = world.players[slot];
            setChatNotes((list) => pushNote(list, { id: ++toastId.current, name: who?.name ?? "", skin: who?.skin ?? 0, text }));
          };
          world.onSfx = (n) => {
            playSfx(n);
            padSfx(n);
          };
          world.onBell = (kind, slot) => {
            const who = world.players[slot]?.name ?? "";
            if (kind === "ask") {
              playSfx("neckBell");
              say(t("signal.asked", { name: who }));
              return;
            }
            playSfx("neckBell");
            if (slot !== world.you) say(t("signal.rang", { name: who }));
          };
          world.onBeastSfx = (n, x, y) => playBeastAt(n, world, x, y);
          world.onSfxAt = (n, x, y) => { if (!playGearAt(n, world, x, y)) playSfxAt(n, world, x, y); };
          world.onCampSfx = (n, x, y) => playCampAt(n, world, x, y);
          world.onParrot = (slot, data) => partnerParrotRef.current(world, slot, data);
          world.onMountainSfx = (n, x, y) => playMountainAt(n, world, x, y);
          world.onAncientSfx = (n, x, y) => playAncientAt(n, world, x, y);
          world.onHenSfx = (n, x, y) => playHenAt(n, world, x, y);
          worldRef.current = world;
          if (!w.training) for (const id of world.pendingDialogs) enqueueDialog(id);
          // личная настройка автодобычи хранится на устройстве и применяется к каждому королевству
          try {
            if (localStorage.getItem("kingdom.autoGather") === "0" && world.me?.auto) {
              world.setAutoLocal(false, performance.now());
              c.autoGather(false);
            }
          } catch {
            /* приватный режим */
          }
          const other = w.players.find((p) => p.i !== w.you);
          voice.configure({ solo: w.mode === "solo", mySlot: w.you, partnerSlot: other?.i, partnerOnline: !!other?.online, ice: w.voice?.ice });
          voice.setSettings(voiceSettings());
          if (re) voice.onReconnect();
          setRoomCode(w.code);
          setSoloMode(w.mode === "solo");
          setHud(hudOf(world));
          setPanelSite(null);
          setStash(null);
          setPhase("playing");
          setScreen("world");
          roomCodeRef.current = w.code;
          if (re && !testModeRef.current) say(t("toast.reconnected"));
          else if (w.chapter >= RIVER.chapter) {
            // королевство, где река разлилась раньше: короткое сообщение один раз на устройство
            try {
              if (!localStorage.getItem(`kingdom.river.${w.code}`)) {
                localStorage.setItem(`kingdom.river.${w.code}`, "1");
                say(t("toast.river"));
              }
            } catch {
              /* приватный режим */
            }
          }
        },
        onVoice: (m) => voice.onSignal(m),
        onPerks: (m) => {
          worldRef.current?.applyPerks(m);
          if (!testModeRef.current) setSkin(m.skin);
        },
        onSnapshot: (s: SnapshotMsg) => worldRef.current?.applySnapshot(s, performance.now()),
        onPartner: (m) => {
          const w = worldRef.current;
          if (!w) return;
          w.applyPartner(m);
          voice.configure({ partnerSlot: m.i, partnerOnline: m.online });
          if (m.online) say(t("toast.partnerIn", { name: w.players[m.i]?.name ?? "" }));
          else say(t("toast.partnerOut"));
        },
        onCampaign: applyCampaign,
        onExpedition: (m) => worldRef.current?.applyEx(m, performance.now()),
        onCafe: (m) => worldRef.current?.applyCafe(m, performance.now()),
        onAchievement: (a) => {
          setAchNew((q) => [...q, a]);
          refreshWallet();
        },
        onReward: (r) => {
          if (r.secret) {
            say(t("secret.lootRubies", { n: r.rubies }));
            refreshWallet();
            return;
          }
          paidRef.current.set(r.chapter, r.rubies);
          worldRef.current?.claimed.add(r.chapter);
          setDone((d) => (d && d.chapter === r.chapter ? { ...d, rubies: r.rubies, claimed: r.rubies === 0 } : d));
          refreshWallet();
        },
        onError: (code) => {
          if (code === "connect") return; // socket.io сам переподключается
          if (code.startsWith("winter_")) {
            const key = `winter.err.${code.slice(7)}`;
            say(t(t.has(key) ? key : "winter.err.bad"));
            return;
          }
          setError(code);
          if (code === "taken") {
            clientRef.current = null;
            worldRef.current = null;
          }
          setPhase("idle");
          setScreen("lobby");
        },
        onLink: (up) => setLink(up),
        onRestarted: () => {
          setRestartUi(null);
          setDone(null);
          if (testModeRef.current) {
            // другой сценарий: уже закрытые диалоги должны показаться снова
            dialogDoneRef.current.clear();
            setDialogQueue([]);
            setDialogLine(0);
            return;
          }
          say(t("restart.done"));
        },
        onUseError: (code, scope) => {
          const exOp = exOpRef.current;
          if (performance.now() - exOp.at < 2500 && (exOp.op === "load" || exOp.op === "fix" || exOp.op === "ready")) {
            const k = code === "poor" ? `ship.exErr.${exOp.op}Poor` : `ship.exErr.${code}`;
            if (t.has(k)) {
              say(t(k));
              return;
            }
          }
          const bogArea = areaRef.current;
          if (performance.now() - bogAtRef.current < 1500 && t.has(`${bogArea}.err.${code}`)) {
            say(t(`${bogArea}.err.${code}`));
            return;
          }
          if (performance.now() - cafeAtRef.current < 1500 && t.has(`cafe.err.${code}`)) {
            say(t(`cafe.err.${code}`));
            return;
          }
          if (performance.now() - shipOpRef.current < 2500 && t.has(`ship.err.${code}`)) {
            say(t(`ship.err.${code}`));
            return;
          }
          if (performance.now() - neckAtRef.current < 1500 && t.has(`signal.err.${code}`)) {
            say(t(`signal.err.${code}`));
            return;
          }
          if (code.startsWith("carpet_") || performance.now() - funAtRef.current < 1500) {
            if (t.has(`fun.err.${code}`)) {
              say(t(`fun.err.${code}`));
              return;
            }
          }
          if (scope === "bench") {
            const key = `bench.errors.${code}`;
            say(t(t.has(key) ? key : `use.${code}`));
            return;
          }
          if (performance.now() - farmAtRef.current < 900) {
            if (code === "none" || code === "far" || code === "bad") return;
            const key = `farm.err.${code}`;
            if (t.has(key)) say(t(key));
            return;
          }
          // ответ на действие у костра: свои тексты (одни и те же коды значат другое, чем у зданий)
          const c = campOpRef.current;
          if (performance.now() - c.at < 2500) {
            const key = [`camp.err.${c.op}.${code}`, `camp.err.${code}`].find((k) => t.has(k));
            if (key) {
              say(t(key));
              return;
            }
          }
          const an = ancientOpRef.current;
          if (performance.now() - an.at < 2500) {
            const key = [`ancient.err.${an.op}.${code}`, `ancient.err.${code}`].find((k) => t.has(k));
            if (key) {
              say(t(key));
              return;
            }
          }
          if (performance.now() - tradeAtRef.current < 2500 && t.has(`trade.err.${code}`)) {
            say(t(`trade.err.${code}`));
            playTradeSfx("refuse");
            return;
          }
          say(t(`use.${code}`));
        },
        onClosed: (reason: KingdomClosedReason) => {
          voice.close();
          clientRef.current?.dispose();
          clientRef.current = null;
          worldRef.current = null;
          setPhase("idle");
          setScreen("lobby");
          setDone(null);
          setNotice(t(`closed.${reason}`));
          setTestMode(false);
          testModeRef.current = false;
          reloadList();
          reloadTester();
        },
      });
      clientRef.current = c;
      await skinSave.current;
      if (clientRef.current === c) action(c);
    },
    [onNote, enqueueDialog, applyCampaign, refreshWallet, reloadList, reloadTester, say, t, traffic],
  );

  const create = (mode: "solo" | "coop", name: string) => {
    setDialog(null);
    setInvitePrompt(false);
    // первое королевство начинается с «Главы 0»; тем, кто уже играл, она не навязывается
    if (tutRef.current.introPending() && !list?.rooms.some((r) => r.chapter > 1)) {
      afterTraining.current = { mode, name: name.trim() };
      void startClient((c) => c.training());
      return;
    }
    // новое королевство всегда начинается с вступления, даже если «Глава 0» уже позади
    setIntroFilm("created");
    setInvitePrompt(mode === "coop");
    void startClient((c) => c.create(mode, name.trim()));
  };
  const resume = (code: string) => {
    setInvitePrompt(false);
    void startClient((c) => c.open(code));
  };
  const join = useCallback((code: string) => void startClient((c) => c.join(code)), [startClient]);

  // приглашение по ссылке: входим сразу, как только загрузились облики
  useEffect(() => {
    if (!loaded || autoJoined.current) return;
    const code = parseKingdomCode(inviteCode);
    if (!code) return;
    autoJoined.current = true;
    join(code);
  }, [loaded, inviteCode, join]);

  const leave = useCallback(() => {
    setHudPeek(false);
    voiceRef.current?.close();
    voiceRef.current = null;
    clientRef.current?.leave();
    clientRef.current?.dispose();
    clientRef.current = null;
    worldRef.current = null;
    setPhase("idle");
    setScreen("lobby");
    setTestMode(false);
    testModeRef.current = false;
    setTraining(false);
    trainingRef.current = false;
    setReplayOf(null);
    setTutBook(false);
    setIntroFilm("new");
    reloadList();
    reloadTester();
  }, [reloadList, reloadTester]);

  const replayChapter = useCallback(
    (chapter: number) => {
      clientRef.current?.leave();
      clientRef.current?.dispose();
      clientRef.current = null;
      worldRef.current = null;
      setScreen("world");
      void startClient((c) => c.replay(chapter));
    },
    [startClient],
  );
  // повторяемая глава пройдена: копия больше не нужна
  useEffect(() => {
    // сверяемся с миром, а не с hud: в нём сразу после входа ещё может лежать глава настоящего королевства
    if (replayOf === null || phase !== "playing" || (worldRef.current?.chapter ?? 0) <= bigArcEnd(replayOf)) return;
    clientRef.current?.replayDone();
    say(t("chapters.map.replayDone"));
    leave();
  }, [replayOf, phase, hud.chapter, say, t, leave]);
  /** Где сейчас овечки: карта опрашивает раз в секунду. */
  const mapPeople = useCallback(() => (worldRef.current ? peopleOfWorld(worldRef.current) : undefined), []);

  // «Глава 0» пройдена или пропущена: поляна убирается, начинается настоящая первая глава
  const introOver = tut.progress.done.includes(INTRO_ID) || tut.progress.skipped.includes(INTRO_ID);
  const newcomer = training && introFilm === "new" && phase === "playing" && tut.loaded && !introOver && tut.progress.step === 0;
  const film = newcomer || introFilm === "again" || (introFilm === "created" && phase === "playing");
  const partnerShown = partnerOpen || (invitePrompt && !film && dialogQueue.length === 0);
  const closePartner = () => {
    setPartnerOpen(false);
    setInvitePrompt(false);
  };
  if (film) tutBusy.current = true;
  // режим обучения «Первые шаги»: крупный наставник, приближенная камера, лишний интерфейс скрыт
  const [lessonFolded, setLessonFolded] = useState(false);
  const lessonBox = useRef<HTMLElement>(null);
  const lessonOn = !film && phase === "playing" && tut.view?.tutorial.id === INTRO_ID && dialogQueue.length === 0 && !done && !hud.finale;
  // разговор - шаг без действия и без кнопки интерфейса; повтор из справочника всегда разговор
  const lessonTalk = lessonOn && (tut.view!.replay ? !tut.view!.waiting : !tut.view!.step.done && tut.view!.step.target?.kind !== "ui");
  const lessonMode = lessonOn && !lessonFolded && !tutBook ? (lessonTalk ? "talk" : "do") : undefined;
  const lessonRef = useRef(lessonMode);
  useEffect(() => {
    lessonRef.current = lessonMode;
  }, [lessonMode]);
  useEffect(() => {
    if (!training || !introOver || phase !== "playing") return;
    const next = afterTraining.current ?? { mode: "solo" as const, name: "" };
    afterTraining.current = null;
    trainingRef.current = false;
    setTraining(false);
    clientRef.current?.trainingDone();
    setInvitePrompt(next.mode === "coop");
    void startClient((c) => c.create(next.mode, next.name));
  }, [training, introOver, phase, startClient]);

  useEffect(() => {
    return () => {
      voiceRef.current?.close();
      voiceRef.current = null;
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const voiceBlocked = voiceSt?.blocked ?? false;
  useEffect(() => {
    if (voiceBlocked) say(t("voice.tapToEnable"));
  }, [voiceBlocked, say, t]);

  // --- игровой цикл ---
  useEffect(() => {
    if (phase !== "playing") return;
    const cv = canvasRef.current;
    if (!cv) return;
    const renderer = new KingdomRenderer(cv);
    const releaseBackdrop = suspendAppBackground();
    let clock = new GraphicsClock(graphicsRef.current);
    const fit = () => renderer.resize(window.innerWidth, window.innerHeight, Math.min(QUALITY[clock.quality].dpr, window.devicePixelRatio || 1));
    fit();
    window.addEventListener("resize", fit);
    const ambience = new KingdomAmbience();
    const isleSound = new IsleSound();
    const swampSound = new SwampSound();
    const oathSound = new OathSound();
    const deepSound = new DeepSound();
    const weatherSound = new WeatherSound();
    const campSound = new CampSound();
    const mountainSound = new MountainSound();
    const ancientSound = new AncientSound();
    const henSound = new HenSound();
    const secretSound = new SecretSound();
    const shipSound = new ShipSound();
    const music = new KingdomMusic();
    let raf = 0;
    let lastHud = 0;
    let lastAudio = 0;
    let lastHudKey = "";
    const loop = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      raf = requestAnimationFrame(loop);
      pollPad(now);
      if (graphicsRef.current !== clock.mode) {
        clock = new GraphicsClock(graphicsRef.current);
        fit();
      }
      const w = worldRef.current;
      if (!w || !clock.due(now)) return;
      const start = performance.now();
      const quality = clock.quality;
      w.update(now);
      // работа на грядках: удержание кнопки действия отправляет одно действие не чаще раза в FARM_MS
      const fa = w.farmTick(now);
      if (fa) {
        farmAtRef.current = now;
        clientRef.current?.use(GARDEN_SITE, fa.op, fa.idx, fa.crop);
      }
      if (now - lastAudio >= 80) {
        lastAudio = now;
        ambience.update(w, now);
        isleSound.update(isleScene(w), now);
        swampSound.update(w, now);
        oathSound.update(w, now);
        w.giftLabel = t("deep.gift");
        deepSound.update(w, now);
        weatherSound.update(w, now);
        campSound.update(w, now);
        mountainSound.update(w, now);
        ancientSound.update(w, now);
        henSound.update(w, now);
        secretSound.update(w, now);
        shipSound.update(w, now);
        music.update(w, now);
      }
      if (screenRef.current !== "chapters") {
        const guide = tutRef.current.guide.current;
        const mode = lessonRef.current;
        renderer.lesson = mode && guide && w.me
          ? lessonShot({ talk: mode === "talk", me: w.me, mentor: guide.at, mark: guide.mark, w: window.innerWidth, h: window.innerHeight, box: lessonBox.current?.getBoundingClientRect() ?? null })
          : null;
        renderer.draw(w, now, { hint: true, dark: false, names: namesRef.current, useHint: useHintRef.current, quality: QUALITY[quality], flashes: weatherFlashesRef.current && !reduceMotionRef.current, snow: snowRef.current && !reduceMotionRef.current });
        renderer.signal(w, now);
        renderer.parrots(w, now);
        renderer.tutorial(w, tutRef.current.guide.current, now);
        rendererRef.current = renderer;
      }
      if (now - lastHud >= 200) {
        lastHud = now;
        tutRef.current.tick(w, tutUi.current, { training: trainingRef.current, busy: tutBusy.current }, now);
        const next = hudOf(w, now);
        const key = JSON.stringify(next);
        if (key !== lastHudKey) {
          lastHudKey = key;
          setHud(next);
        }
      }
      if (clock.mode === "auto" || diagnostics) {
        const stats = clock.record(now, performance.now() - start);
        if (clock.quality !== quality) fit();
        if (stats && diagnosticsRef.current) {
          const r = renderer.performanceStats();
          const n = traffic?.take(stats.seconds);
          // performance.memory есть только в Chromium; в Safari/WebKit строка просто не показывается.
          const heap = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize;
          diagnosticsRef.current.textContent =
            `${stats.fps.toFixed(1)} FPS · ${stats.mean.toFixed(2)} ms · p95 ${stats.p95.toFixed(2)} ms · ↓${stats.missed}
` +
            `${clock.mode}/${quality} · DPR ${r.dpr.toFixed(2)} · ${r.visible}/${r.processed} objects
` +
            `${r.particles} FX · ${(r.cacheBytes / 1048576).toFixed(1)} MiB canvas · audio ${activeAudioSources()}
` +
            (n ? `↓ ${n.rx.toFixed(1)} msg/s ${n.rxBytes.toFixed(0)} B/s · ↑ ${n.tx.toFixed(1)} msg/s ${n.txBytes.toFixed(0)} B/s` : "") +
            (heap ? `
JS heap ${(heap / 1048576).toFixed(1)} MiB` : "");
        }
      }
    };
    const onVisible = () => {
      visibilitySound();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clock.reset();
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisible);
    if (!document.hidden) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisible);
      ambience.dispose();
      isleSound.dispose();
      weatherSound.dispose();
      campSound.dispose();
      mountainSound.dispose();
      ancientSound.dispose();
      henSound.dispose();
      secretSound.dispose();
      shipSound.dispose();
      music.dispose();
      disposeSound();
      renderer.dispose();
      releaseBackdrop();
      window.removeEventListener("resize", fit);
    };
  }, [phase, diagnostics, traffic]);

  // --- меч: кнопка и пробел/J. Замах виден сразу, сервер лишь считает попадания и перезарядку ---
  const doSwing = useCallback(() => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w || !c) return;
    // снежок в копытцах: кнопка действия бросает его туда, куда смотрит овечка
    if (w.me && w.winter.holding(w.you)) {
      c.winter("ball", Math.round(Math.atan2(Math.sin(w.me.ang), Math.cos(w.me.ang)) * 1000));
      return;
    }
    // без меча кнопка достаёт его
    if (w.me && !w.me.armed) {
      c.equip(w.toggleArmed(performance.now()));
      return;
    }
    if (w.me?.guard) {
      say(t("use.guard"));
      return;
    }
    if (w.me?.weapon === 1 && w.me.arrows <= 0) {
      say(t("toast.noArrows"));
      return;
    }
    if (w.swing(performance.now())) {
      if (w.me?.weapon === 1) playSfx("bowDraw");
      c.swing();
    }
  }, [say, t]);
  const onDrop = useCallback((code: string, n = 0) => {
    playSfx("drop");
    clientRef.current?.drop(code, n);
  }, []);
  const onEat = useCallback((code: string) => clientRef.current?.eat(code), []);
  const onTrade = useCallback((op: "buy" | "sell", id: number, qty: number) => {
    tradeAtRef.current = performance.now();
    clientRef.current?.trade(op, id, qty);
  }, []);
  // Панель короля закрываем, когда игрок отошёл
  useEffect(() => {
    if (!henOpen || hud.henNear) return;
    const id = setTimeout(() => setHenOpen(false), 350);
    return () => clearTimeout(id);
  }, [henOpen, hud.henNear]);
  const campAct = useCallback((op: string, id?: number, arg?: number) => {
    campOpRef.current = { op, at: performance.now() };
    clientRef.current?.camp(op, id, arg);
  }, []);
  const restItems = !!((hud.bench?.unlocked && !hud.bench.seated && !hud.bench.placement) || hud.campBuild || hud.torch.owned || hasFunItems(hud.fun));
  const startBenchPlacement = (id: number) => {
    const w = worldRef.current;
    if (w) w.benchPlacement = { id, rotation: w.benches.find(b => b.id === id)?.rotation ?? 0 };
  };
  // Панель костра закрываем, когда игрок отошёл (так кнопка «Костёр» не пропадёт под открытой панелью).
  useEffect(() => {
    if (!campOpen || hud.campNear) return;
    const id = setTimeout(() => setCampOpen(false), 350);
    return () => clearTimeout(id);
  }, [campOpen, hud.campNear]);
  const getWorld = useCallback(() => worldRef.current, []);
  const getClient = useCallback(() => clientRef.current, []);
  const stashApi = useMemo<StashApi>(() => ({
    cartPut: (code, n) => clientRef.current?.cart(n ? ["put", code, n] : ["put", code]),
    cartTake: (code, n) => clientRef.current?.cart(n ? ["take", code, n] : ["take", code]),
    chestUp: (id, level) => clientRef.current?.chest(["up", id, level]),
    chestPut: (id, code, n) => clientRef.current?.chest(n ? ["put", id, code, n] : ["put", id, code]),
    chestTake: (id, code, n) => clientRef.current?.chest(n ? ["take", id, code, n] : ["take", id, code]),
    use: (site, op, a, b) => clientRef.current?.use(site, op, a, b),
  }), []);
  const onUse = useCallback((site: number, op: string, a?: string | number, b?: string | number) => clientRef.current?.use(site, op, a, b), []);
  const neckAtRef = useRef(0);
  const neckBell = (op: "wear" | "ring" | "ask", on?: boolean) => {
    neckAtRef.current = performance.now();
    playSfx("tap");
    clientRef.current?.neckBell(op, on);
    if (op === "ask") say(t("signal.askSent"));
  };
  // --- попугай: подсказки голосом и субтитрами ---
  const goalName = useGoalLabel(t);
  // попугай говорит о текущем задании и не называет противника раньше встречи
  const parrotGoal = useCallback((g: GoalDef) => teaseGoalLabel(g, goalName, t), [goalName, t]);
  const rendererRef = useRef<{ parrotHit(w: KingdomWorld, x: number, y: number): boolean; parrotTalk(w: KingdomWorld, until: number, slot?: number): void } | null>(null);
  const schedulerRef = useRef(new ParrotScheduler());
  const shipEventsRef = useRef(new ParrotShipEvents());
  const [parrotLine, setParrotLine] = useState<{ text: string; id: number } | null>(null);
  const parrotId = useRef(0);
  const parrotSay = useCallback((w: KingdomWorld, hint: ParrotHint, partner?: number) => {
    const text = [t(`parrot.say.${hint.key}`, hint.vars), hint.dir ? t(`parrot.dir.${hint.dir}`) : ""].filter(Boolean).join(" ");
    setParrotLine({ text, id: ++parrotId.current });
    rendererRef.current?.parrotTalk(w, performance.now() + Math.min(6000, 1200 + text.length * 55), partner ?? w.you);
    playSfx("squawk");
    speakParrot(text, locale, partner !== undefined);
    if (partner === undefined) clientRef.current?.parrot(encodeHint(hint));
  }, [t, locale]);
  // реплика попугая в сцене главы: тот же пузырь и голос, что у подсказок
  const parrotQuip = useCallback((text: string) => {
    const w = worldRef.current;
    if (!w) return;
    setParrotLine({ text, id: ++parrotId.current });
    rendererRef.current?.parrotTalk(w, performance.now() + Math.min(6000, 1200 + text.length * 55), w.you);
    playSfx("squawk");
    speakParrot(text, locale, false);
  }, [locale]);
  const readParrot = useCallback((w: KingdomWorld) => parrotState(w, parrotGoal, (code) => t(`res.${code}`)), [parrotGoal, t]);
  const askParrot = useCallback(() => {
    const w = worldRef.current;
    const now = performance.now();
    if (!w || now - parrotAskRef.current < 4000) return;
    parrotAskRef.current = now;
    schedulerRef.current.asked(now);
    parrotSay(w, askHint(readParrot(w)));
  }, [parrotSay, readParrot]);
  const parrotAskRef = useRef(-1e9);
  const parrotTapRef = useRef(new ParrotTap());
  useEffect(() => {
    partnerParrotRef.current = (w, slot, data) => {
      if (document.visibilityState !== "visible") return;
      const hint = decodeHint(data, (i) => {
        const g = CHAPTERS[w.chapter - 1]?.goals[i];
        return g ? parrotGoal(g) : null;
      }, (code) => t(`res.${code}`));
      if (hint) parrotSay(w, hint, slot);
    };
  }, [parrotSay, parrotGoal, t]);
  useEffect(() => {
    const id = window.setInterval(() => {
      const w = worldRef.current;
      if (!w?.me?.parrot || document.visibilityState !== "visible") return;
      const st = readParrot(w);
      // подсказки при швартовке: в момент события, без общей очереди (их не заглушает «тихая» пауза)
      const ev = shipEventsRef.current.tick(st.ship);
      if (ev) {
        schedulerRef.current.asked(performance.now());
        parrotSay(w, { key: ev, vars: {}, dir: null });
        return;
      }
      const hint = schedulerRef.current.tick(st, performance.now());
      if (hint) parrotSay(w, hint);
    }, 1000);
    return () => {
      window.clearInterval(id);
      hushParrot();
    };
  }, [parrotSay, readParrot]);
  useEffect(() => {
    if (!parrotLine) return;
    const id = window.setTimeout(() => setParrotLine(null), Math.min(7000, 2200 + parrotLine.text.length * 55));
    return () => window.clearTimeout(id);
  }, [parrotLine]);

  /** Убрать снежок: выбран меч, лук или инструмент. Возвращает, был ли он в копытцах. */
  const stowBall = useCallback(() => {
    const w = worldRef.current;
    if (!w?.winter.holding(w.you)) return false;
    clientRef.current?.winter("hold", 0);
    return true;
  }, []);
  const toggleSword = useCallback(() => {
    if (stowBall()) return;
    const w = worldRef.current;
    const c = clientRef.current;
    if (w && c) {
      const armed = w.toggleArmed(performance.now());
      playSfx(armed ? "tap" : "sheathe");
      c.equip(armed);
    }
  }, []);

  const toggleAuto = useCallback(() => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w?.me || !c) return;
    const on = !w.me.auto;
    w.setAutoLocal(on, performance.now());
    c.autoGather(on);
    playSfx("tap");
    try {
      localStorage.setItem("kingdom.autoGather", on ? "1" : "0");
    } catch {
      /* приватный режим */
    }
    say(t(on ? "hud.autoOn" : "hud.autoOff"));
  }, [say, t]);
  const gatherTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopGather = useCallback(() => {
    if (gatherTimer.current) clearInterval(gatherTimer.current);
    gatherTimer.current = null;
  }, []);
  const startGather = useCallback(() => {
    stopGather();
    clientRef.current?.gather();
    gatherTimer.current = setInterval(() => clientRef.current?.gather(), 160);
  }, [stopGather]);
  useEffect(() => stopGather, [stopGather]);
  const pickWeapon = useCallback(() => {
    stowBall();
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w?.me || !c || !w.me.hasBow) return;
    const next = w.me.weapon === 1 ? 0 : 1;
    w.setWeaponLocal(next);
    c.weapon(next as 0 | 1);
    c.equip(true);
    playSfx("tap");
  }, []);
  const toggleWings = useCallback(() => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w?.me || !c || !w.vip || !w.me.wings) return;
    if (w.me.flying) c.wings("down");
    else if (w.wingsCdAt <= performance.now() && !w.me.boat && !w.me.cart && w.chestsAllowFlight) c.wings("up");
    else playSfx("tap");
  }, []);

  const toggleGuard = useCallback(() => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w?.me || !c || !w.me.hasShield) return;
    const on = !w.me.guard;
    w.setGuardLocal(on);
    c.guard(on);
    playSfx(on ? "shieldRaise" : "tap");
  }, []);

  // --- ввод: джойстик и WASD ---
  const hideJoy = useCallback(() => {
    if (joyBaseRef.current) joyBaseRef.current.style.display = "none";
  }, []);

  const applyInput = useCallback((dx: number, dy: number, power: number) => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w || !c) return;
    // кафе, лабиринт и трасса показаны сверху: там направление на экране и есть направление в мире
    const ang = power > 0 ? (w.flatView ? Math.atan2(dy, dx) : screenToWorldAngle(dx, dy)) : w.inputAng;
    if (w.setInput(ang, power)) c.sendInput(w.inputAng, w.inputPw);
  }, []);

  /** Штурвал: руль -1..1 превращается в «курс чуть левее/правее текущего» (сервер ведёт корабль к направлению ввода: руль = разность / 0.5 рад). */
  const onSteer = useCallback((s: number, held: boolean, back: boolean) => {
    const w = worldRef.current;
    const c = clientRef.current;
    if (!w || !c) return;
    // паруса убраны: гребут, пока держат штурвал (палец вниз - назад, для этого «курс» уходит за корму)
    const rowing = rowingRef.current;
    const pw = (rowing ? held : Math.abs(s) > 0.02) ? 1 : 0;
    const ang = !pw ? w.inputAng : rowing && back ? w.navNow.h + Math.PI - s * 0.5 : w.navNow.h + s * 0.5;
    w.setInput(ang, pw);
    c.sendInput(ang, pw);
  }, []);


  // мобильная клавиатура: поднимаем окно чата над ней
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv || !chatOpen) {
      setKb(0);
      return;
    }
    const on = () => setKb(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    on();
    vv.addEventListener("resize", on);
    vv.addEventListener("scroll", on);
    return () => {
      vv.removeEventListener("resize", on);
      vv.removeEventListener("scroll", on);
    };
  }, [chatOpen]);

  useEffect(() => {
    if (chatOpen) {
      setChatSeen(hud.chatOther);
      chatEnd.current?.scrollIntoView({ block: "end" });
    }
  }, [chatOpen, hud.chatOther, hud.chatN]);

  const chatInput = useRef<HTMLInputElement | null>(null);
  // на ПК в открытом чате можно писать сразу; на телефоне не фокусируем - иначе сама выскочит клавиатура
  useEffect(() => {
    if (chatOpen && window.matchMedia("(pointer: fine)").matches) chatInput.current?.focus();
  }, [chatOpen]);

  // Одно окно за раз: только что открытое закрывает остальные, откуда бы оно ни открылось (кнопка, клавиша, соседнее окно).
  const windows: Record<string, [boolean, () => void]> = {
    chat: [chatOpen, () => setChatOpen(false)],
    expedition: [exOpen, closeExp],
    shop: [shopOpen, () => setShopOpen(false)],
    achievements: [achOpen, () => setAchOpen(false)],
    bag: [bagOpen, () => setBagOpen(false)],
    camp: [campOpen, () => setCampOpen(false)],
    hen: [henOpen, () => setHenOpen(false)],
    panel: [panelSite !== null, () => setPanelSite(null)],
    stash: [stash !== null, () => setStash(null)],
    sound: [soundOpen, () => setSoundOpen(false)],
    partner: [partnerShown, closePartner],
    rest: [restOpen, () => setRestOpen(false)],
    book: [tutBook, () => setTutBook(false)],
    tester: [testerOpen, () => setTesterOpen(false)],
    bug: [bug !== null, () => setBug(null)],
    pause: [pause !== null, () => setPause(null)],
    quests: [questFocus, () => setQuestFocus(false)],
  };
  const openWindows = Object.keys(windows).filter((k) => windows[k][0]).join(" ");
  const shownWindows = useRef<string[]>([]);
  useEffect(() => {
    const now = openWindows ? openWindows.split(" ") : [];
    const fresh = now.find((k) => !shownWindows.current.includes(k));
    shownWindows.current = fresh ? [fresh] : now;
    if (!fresh) return;
    for (const k of now) if (k !== fresh) windows[k][1]();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- закрывать нужно только при смене набора открытых окон
  }, [openWindows]);

  // радиальное меню открывает только уже существующие окна
  const openBag = () => {
    playSfx("tap");
    setBagOpen((v) => !v);
    setBagCode(null);
    setBagAsk(false);
  };
  const radialItem = (id: RadialItem["id"], reason: string, run: () => void): RadialItem => ({ id, label: t(`pad.radial.${id}`), reason: reason && t(`pad.radial.why.${reason}`), run });
  const radialItems: RadialItem[] = [
    radialItem("bag", "", openBag),
    radialItem("map", training ? "training" : "", () => openChapters()),
    radialItem("build", hud.near >= 0 || restItems ? "" : "noSite", () => (hud.near >= 0 ? setPanelSite(hud.near) : setRestOpen(true))),
    radialItem("shop", training ? "training" : testMode ? "testMode" : "", () => setShopOpen(true)),
    radialItem("settings", "", () => setPause("game")),
    radialItem("chat", "", () => setChatOpen(true)),
    radialItem("rest", restItems ? "" : "noRest", () => setRestOpen(true)),
    radialItem("quests", training ? "training" : "", () => {
      setTaskOpen(true);
      setQuestFocus(true);
    }),
  ];

  // геймпад: те же действия, что у клавиатуры, джойстика и кнопок HUD
  padApi.current = {
    playing: screen === "world" && phase === "playing",
    screen,
    world: () => worldRef.current,
    renderer: () => rendererRef.current as KingdomRenderer | null,
    move: applyInput,
    steer: onSteer,
    helm: !!hud.ship?.helming,
    wheel: !!hud.ship && hud.ship.helming && !hud.ship.moored && !hud.ship.docking,
    rowing: !!hud.ship?.rowing,
    ship: (op) => {
      const ship = hud.ship;
      if (!ship) return;
      const moving = !ship.moored && !ship.docking;
      if (op === "leave") onShip("unhelm");
      else if (op === "gw") {
        if (ship.moored && !ship.docking) onShip("gw", ship.gw ? 0 : 1);
      } else if (op === "sail") {
        if (moving) onShip("sail", ship.sail ? 0 : 1);
        else if (ship.moored && !ship.docking && ship.phase !== 3) onShip("cast");
      } else if (op === "anchor") {
        if (moving) onShip("anchor", ship.anchor ? 0 : 1);
      } else if (ship.docking || (ship.moored && ship.phase === 3)) onShip("cdock");
      else if (!ship.moored && ship.canDock) onShip("dock");
    },
    closeWindow: () => {
      const open = Object.values(windows).filter(([on]) => on);
      for (const [, close] of open) close();
      return open.length > 0;
    },
    cancelPlacement: () => {
      const w = worldRef.current;
      if (w?.benchPlacement || w?.swingPlacement) {
        w.benchPlacement = null;
        w.swingPlacement = null;
        return true;
      }
      if (!inscription) return false;
      setInscription(null);
      return true;
    },
    attack: doSwing,
    sword: toggleSword,
    guard: (on) => {
      const me = worldRef.current?.me;
      if (me?.hasShield && me.guard !== on) toggleGuard();
    },
    gather: (on) => {
      if (!on) {
        stopGather();
        return false;
      }
      if (hud.gather) {
        startGather();
        return true;
      }
      toggleAuto();
      return false;
    },
    bag: openBag,
    menu: () => setPause((v) => (v ? null : "main")),
    map: () => {
      if (!training) openChapters();
    },
    pass: () => {
      if (!hud.ship?.partner) return;
      onShip("pass");
      say(t("ship.passed"));
    },
    radial: radialItems,
    farm: (on) => {
      const w = worldRef.current;
      if (!w || (on && !(w.farm.tool && w.farmNear()))) return false;
      w.farmHold(on);
      return true;
    },
    cycleTool: () => {
      const w = worldRef.current;
      stowBall();
      if (w?.farmNear()) w.farmEquip(((w.farm.tool % 4) + 1) as FarmTool);
      else clientRef.current?.fish();
    },
    fishBite: hud.fishBtn === 3,
  };

  // клавиатура: те же действия, что у геймпада и кнопок HUD
  const slotUse = (item: SlotItem) => {
    const w = worldRef.current;
    if (!w?.me || !item) return;
    if (item === "food") keysApi.current.heal();
    else if (item === "sword" || item === "bow") {
      const bow = item === "bow";
      if (bow && !w.me.hasBow) return;
      if ((w.me.weapon === 1) !== bow) pickWeapon();
      else toggleSword();
    } else if (item === "fish") clientRef.current?.fish();
    else if (item === "wings") toggleWings();
    else if (item === "bell") neckBell("ring");
    else if (item === "torch") {
      if (hud.torch.owned) clientRef.current?.torch(!hud.torch.on);
    } else if (item === "shield") toggleGuard();
    else if (w.farmNear()) {
      stowBall();
      w.farmEquip(Number(item.slice(4)) as FarmTool);
    }
  };
  const slotState = (item: Exclude<SlotItem, "">) => {
    if (item === "food") return { count: hud.fruit ? hud.fruitN : 0, off: !hud.fruit };
    if (item === "sword") return { active: hud.armed && hud.weapon !== 1 };
    if (item === "bow") return { count: hud.hasBow ? hud.arrows : undefined, active: hud.armed && hud.weapon === 1, off: !hud.hasBow };
    if (item === "fish") return { active: hud.fishBtn > 1, off: !hud.fishBtn };
    if (item === "wings") return { active: hud.wings.flying, cooldown: hud.wings.cd > 0 ? Math.ceil(hud.wings.cd / 1000) : 0, off: !hud.wings.show };
    if (item === "torch") return { active: hud.torch.on, off: !hud.torch.owned };
    if (item === "shield") return { active: hud.guard, off: !hud.hasShield };
    if (item === "bell") return {};
    const n = Number(item.slice(4));
    return { active: hud.farm.tool === n, count: n === 2 ? hud.farm.seeds : n === 3 ? hud.farm.water : undefined, off: !hud.farm.near && !hud.farm.tool };
  };
  const keysApi = useRef<KeysApi>(null) as React.MutableRefObject<KeysApi>;
  keysApi.current = {
    pad: padApi.current,
    walk: (dx, dy) => applyInput(dx, dy, dx || dy ? 1 : 0),
    tool: (on) => {
      const w = worldRef.current;
      if (!w) return;
      if (!on) {
        w.farmHold(false);
        stopGather();
      } else if (w.farm.tool && w.farmNear()) w.farmHold(true);
      else if (hud.gather) startGather();
    },
    shield: toggleGuard,
    special: toggleWings,
    swordOnOff: toggleSword,
    heal: () => {
      if (hud.fruit && hud.hp < 10 && hud.hp > 0) onEat(hud.fruit);
    },
    camp: () => {
      if (restItems) setRestOpen(true);
      else say(t("pad.radial.why.noRest"));
    },
    shop: () => {
      if (training || testMode) say(t(`pad.radial.why.${training ? "training" : "testMode"}`));
      else setShopOpen(true);
    },
    chat: () => {
      setBagOpen(false);
      setChatOpen(true);
      chatInput.current?.focus();
    },
    repair: () => {
      if (hud.voyage?.fix) onExpAct("fix");
    },
    slot: (n, digit) => {
      const w = worldRef.current;
      // в огороде цифры берут инструменты, как и раньше
      if (digit && w?.farmNear()) w.farmEquip((n + 1) as FarmTool);
      else slotUse(controlPrefs().slots[n]);
    },
    emotes: EMOTE_WHEEL.map((id) => ({ id: `em${id}`, icon: EMOTE_GLYPH[id], label: t(`controls.emote.${EMOTE_NAMES[id]}`), reason: "", run: () => clientRef.current?.emote(id) })),
    gather: hud.gather ? { id: "gather", icon: "⛏️", label: t("hud.gather"), reason: "", run: () => clientRef.current?.gather() } : null,
  };
  const keyWheel = useKingdomKeys(keysApi);

  const sendPhrase = (text: string) => {
    const nowT = performance.now();
    if (nowT - chatSentAt.current < 700) return;
    chatSentAt.current = nowT;
    playSfx("chatOut");
    clientRef.current?.chat(text);
  };

  const sendChat = useCallback(() => {
    const text = chatText.trim();
    const nowT = performance.now();
    if (!text || nowT - chatSentAt.current < 700) return;
    chatSentAt.current = nowT;
    playSfx("chatOut");
    clientRef.current?.chat(text);
    setChatText("");
    chatInput.current?.focus();
  }, [chatText]);

  // свернули или ушли из окна: отпускаем джойстик и работу на грядке (клавиши сбрасывает useKingdomKeys)
  useEffect(() => {
    if (screen !== "world" || phase !== "playing") return;
    const hidden = () => {
      if (!document.hidden) return;
      worldRef.current?.farmHold(false);
      joyRef.current = null;
      hideJoy();
      applyInput(0, 0, 0);
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [screen, phase, applyInput, hideJoy]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const world = worldRef.current;
    const box = e.currentTarget.getBoundingClientRect();
    if (joyRef.current || wheelOnRef.current) return;
    // касание попугая не отнимает управление: джойстик стартует как обычно, подсказка - только если это был короткий тап на месте
    if (e.button === 0 && world && rendererRef.current?.parrotHit(world, e.clientX - box.left, e.clientY - box.top)) parrotTapRef.current.down(e.pointerId, e.clientX, e.clientY, performance.now());
    else parrotTapRef.current.cancel();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyRef.current = { id: e.pointerId, bx: e.clientX, by: e.clientY };
    const base = joyBaseRef.current;
    if (base) {
      base.style.left = `${e.clientX}px`;
      base.style.top = `${e.clientY}px`;
      base.style.display = "block";
    }
    if (joyKnobRef.current) joyKnobRef.current.style.transform = "translate(0px, 0px)";
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const j = joyRef.current;
    if (!j || j.id !== e.pointerId) return;
    parrotTapRef.current.move(e.pointerId, e.clientX, e.clientY);
    const d = joystickDir(e.clientX, e.clientY, j.bx, j.by, JOY_RADIUS);
    const k = Math.min(JOY_RADIUS, Math.hypot(e.clientX - j.bx, e.clientY - j.by));
    if (joyKnobRef.current) joyKnobRef.current.style.transform = `translate(${Math.cos(d.angle) * k}px, ${Math.sin(d.angle) * k}px)`;
    applyInput(Math.cos(d.angle), Math.sin(d.angle), d.power);
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const j = joyRef.current;
    if (!j || j.id !== e.pointerId) return;
    if (e.type === "pointerup" && parrotTapRef.current.up(e.pointerId, e.clientX, e.clientY, performance.now())) askParrot();
    else parrotTapRef.current.cancel();
    joyRef.current = null;
    hideJoy();
    applyInput(0, 0, 0);
  };

  // --- приглашение ---
  const inviteOf = (code: string) => kingdomInviteUrl(typeof window === "undefined" ? "" : window.location.origin, locale, code);
  const inviteUrl = roomCode ? inviteOf(roomCode) : "";
  const doCopy = async () => {
    if (!inviteUrl) return;
    if (await copyText(inviteUrl)) flashCopied();
    else say(t("share.failed"));
  };
  const flashCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const errorText = error ? t(`error.${error}`) : null;

  const chapterDef = chapterDefOf(hud.chapter);
  const campaignDone = hud.chapter > campaign.end;
  const goalLabel = useGoalLabel(t);
  const goalKey = (g: GoalDef) => (g.kind === "ms" ? `ms${g.id}` : g.kind === "zp" ? `zp${g.zone}_${g.points[0]}` : g.kind === "templeStage" ? `templeStage${g.section}` : g.kind === "gather" ? `gather${g.res}` : g.kind === "stat" ? `stat_${g.key}` : g.kind === "beast" ? `beast${g.id}` : g.kind === "fort" ? `fort${g.bit}` : g.kind === "have" ? `have_${g.res}` : g.kind === "deliver" ? `deliver${g.res}` : g.kind === "clue" && g.id >= 20 ? `clue${g.id}` : g.kind === "depot" ? `depot${g.code}` : g.kind === "ship" ? `ship${g.stage}` : g.kind === "hold" ? `hold${g.code}` : g.kind === "explore" && g.zone === 3 ? "explore3" : g.kind);
  /** Подсказка постройки ратуши особая: её строят у площадки через панель, а не доставкой. */
  const hintKey = (g: GoalDef) => (g.kind === "build" && STORE_BUILT.includes(SITES[g.site].type) ? `build_${SITES[g.site].type}` : goalKey(g));
  const firstOpen = chapterDef ? chapterDef.goals.findIndex((_, i) => !hud.goals[i]?.done) : -1;
  const doneCount = hud.goals.filter((g) => g.done).length;
  const orderedGoals = chapterDef?.goals
    .map((goal, index) => ({ goal, index, progress: hud.goals[index] }))
    .sort((a, b) => Number(!!a.progress?.done) - Number(!!b.progress?.done));
  const goalsDone = chapterDef?.goals.map((_, i) => !!hud.goals[i]?.done) ?? [];
  // задания, до которых ещё не дошли, сворачиваются в одну строку без названия
  const firstVeiled = chapterDef ? chapterDef.goals.findIndex((_, i) => goalVeiled(chapterDef.goals, goalsDone, i)) : -1;

  const renderDone = (d: DoneInfo) => {
    const next = d.chapter + 1;
    const finished = next > campaign.end;
    const last = finished && isFinale();
    const soon = finished && !last;
    const lands = territoriesOfChapter(next);
    const sites = sitesOfChapter(next);
    const goals = chapterDefOf(next)?.goals ?? [];
    return (
      <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("done.title", { n: subLabel(d.chapter) })}>
        <div className={styles.modal}>
          <div className={styles.modalGlow} aria-hidden />
          {last ? (
            <div className={styles.victoryBadge} aria-hidden>
              <Trophy size={34} />
            </div>
          ) : null}
          <p className={styles.modalEyebrow}>{last ? t("done.campaignTitle") : t("done.title", { n: subLabel(d.chapter) })}</p>
          <h3>{t(`chapters.list.${d.chapter}.title`)}</h3>
          {endsBigArc(d.chapter) ? <p className={styles.modalText}>{t("done.arcDone", { n: arcBig(arcOf(d.chapter)!), title: t(`chapters.arcs.${arcKey(arcOf(d.chapter)!)}.title`) })}</p> : null}
          {/* подглавы без денежной награды: строку не показываем */}
          {!rewards?.[d.chapter] && !d.rubies ? null : (
            <div className={styles.reward}>
              <span>{t("done.reward")}</span>
              {d.claimed ? (
                <b className={styles.rewardClaimed}>{t("done.claimed")}</b>
              ) : (
                <b>
                  <RubyIcon size="1.3em" /> +{d.rubies}
                </b>
              )}
            </div>
          )}
          {d.chapter === 15 ? <p className={styles.modalText}>{t("done.story15")}</p> : null}
          {d.chapter >= 16 && d.chapter <= 29 ? <p className={styles.modalText}>{t(`done.story${d.chapter}`)}</p> : null}
          {soon && d.chapter === 40 ? (
            <>
              <p className={styles.modalText}>{t("done.story40")}</p>
              <p className={styles.modalText}>{t("done.story40Free")}</p>
              <p className={styles.modalText}>{t("done.toBeContinued")}</p>
            </>
          ) : soon ? (
            <p className={styles.modalText}>{t("done.allChapters", { arcs: arcsTotal(campaign.end), subs: subsTotal(campaign.end) })}</p>
          ) : null}
          {last ? (
            <>
              <p className={styles.modalText}>{t("done.campaignText", { arcs: arcsTotal(campaign.end), subs: subsTotal(campaign.end) })}</p>
              <p className={styles.modalText}>{t("done.campaignLoot")}</p>
              <p className={styles.modalText}>{t("done.toBeContinued")}</p>
              {worldRef.current ? (
                <ul className={styles.victoryStats} aria-label={t("done.statsTitle")}>
                  {victoryStats(worldRef.current, campaign.end).map(([k, v]) => (
                    <li key={k}>
                      <b>{v}</b>
                      <span>{t(`done.stat.${k}`)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : finished ? null : (
            <div className={styles.news}>
              <p className={styles.modalText}>{t("done.next", { n: subLabel(next), name: t(`chapters.list.${next}.title`) })}</p>
              <ul>
                {lands.map((l) => (
                  <li key={`t${l.id}`}>🌿 {t("done.newLand")}: {t(`territories.${l.id}`)}</li>
                ))}
                {sites.length ? <li>🏗 {t("done.newSites")}: {sites.map((x) => t(`buildings.${x.type}`)).join(", ")}</li> : null}
                {goals.length ? <li>🎯 {t("done.newGoals")}: {goals.length}</li> : null}
              </ul>
            </div>
          )}
          <button type="button" className={styles.primary} onClick={() => setDone(null)}>
            {last ? t("done.victoryContinue") : t("done.continue")}
          </button>
        </div>
      </div>
    );
  };


  /** «Начать заново»: подтверждение, ожидание второго игрока или его вопрос. */
  const renderRestart = () => {
    const u = restartUi;
    if (!u) return null;
    const close = () => setRestartUi(null);
    return (
      <div className={styles.modalBack} role="alertdialog" aria-modal="true" aria-label={t("restart.title")}>
        <div className={styles.modal}>
          <p className={styles.modalEyebrow}>{t("restart.title")}</p>
          {u.step === "ask" ? <p className={styles.modalText}>{t("restart.partnerAsks", { name: u.name ?? "" })}</p> : null}
          <p className={styles.modalText}>{t(u.scope === "b" ? "restart.confirmBlock" : "restart.confirmChapter")}</p>
          {u.step === "wait" ? <p className={styles.modalText}>{t("restart.waiting")}</p> : null}
          <div className={styles.restartActions}>
            {u.step === "confirm" ? (
              <>
                <button type="button" className={styles.primary} onClick={() => { clientRef.current?.restart("ask", u.scope); if (hud.partnerOnline) setRestartUi({ step: "wait", scope: u.scope }); else close(); }}>
                  {t("restart.yes")}
                </button>
                <button type="button" data-pad-back className={styles.secondary} onClick={close}>{t("restart.no")}</button>
              </>
            ) : u.step === "ask" ? (
              <>
                <button type="button" className={styles.primary} onClick={() => { clientRef.current?.restart("yes"); close(); }}>{t("restart.yes")}</button>
                <button type="button" onClick={() => { clientRef.current?.restart("no"); close(); }}>{t("restart.no")}</button>
              </>
            ) : (
              <button type="button" data-pad-back onClick={() => { clientRef.current?.restart("cancel"); close(); }}>{t("restart.cancel")}</button>
            )}
          </div>
        </div>
      </div>
    );
  };

  /** «Новое приключение»: один раз на королевство. Любая кнопка подтверждает показ на сервере; «К карте» ещё и открывает карту глав. */
  const renderNewBlock = () => {
    const seen = (toMap: boolean) => {
      if (newBlock !== null) clientRef.current?.ackCampaign(newBlock);
      setNewBlock(null);
      if (toMap) {
        const w = worldRef.current;
        const other = w?.players.find((p) => p && p.slot !== w.you);
        setMapSkins({ me: w?.me?.skin ?? skin, partner: other ? other.skin : null });
        setMapSnap(w ? snapshotOfWorld(w) : null);
        setMapWinter({ flags: w?.winter.flags ?? 0, tree: w?.winter.tree.stage ?? 0 });
        setScreen("chapters");
        void clientRef.current?.chapterTimes().then((v) => v && setMapTimes(v));
      }
    };
    return (
      <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("newBlock.title")}>
        <div className={styles.modal}>
          <div className={styles.modalGlow} aria-hidden />
          <p className={styles.modalEyebrow}>{t("newBlock.eyebrow")}</p>
          <h3>{t("newBlock.title")}</h3>
          <p className={styles.modalText}>{t("newBlock.text")}</p>
          <button type="button" className={styles.primary} onClick={() => seen(true)}>
            {t("newBlock.map")}
          </button>
          <button type="button" data-pad-back className={styles.secondary} onClick={() => seen(false)}>
            {t("newBlock.later")}
          </button>
        </div>
      </div>
    );
  };

  const acceptInvite = () => {
    setInviteLater(true);
    clientRef.current?.acceptInvite();
  };

  const renderInvite = () => (
    <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("invite.title")}>
      <div className={styles.modal}>
        <div className={styles.modalGlow} aria-hidden />
        <h3>{t("invite.title")}</h3>
        <p className={styles.modalText}>{t("invite.text")}</p>
        <button type="button" className={styles.primary} onClick={acceptInvite}>
          {t("invite.go")}
        </button>
        <button type="button" data-pad-back className={styles.secondary} onClick={() => setInviteLater(true)}>
          {t("invite.later")}
        </button>
      </div>
    </div>
  );

  /** Сюжетный диалог: портрет и имя говорящего, реплики по кнопке «Далее»; закрытие запоминает сервер (`seeDialog`). */
  const renderStory = (id: number) => {
    const def = DIALOGS.find((d) => d.id === id);
    if (!def) return null;
    const line = Math.min(dialogLine, def.lines - 1);
    const last = line >= def.lines - 1;
    return (
      <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t(`dialogs.${def.key}.name`)}>
        <div className={`${styles.modal} ${styles.dialog}`}>
          <div className={styles.modalGlow} aria-hidden />
          <div className={styles.dialogHead}>
            <KingdomPortrait speaker={def.speaker} />
            <div className={styles.dialogWho}>
              <p className={styles.modalEyebrow}>{t("storyDialog.title")}</p>
              <b className={styles.dialogName}>{t(`dialogs.${def.key}.name`)}</b>
            </div>
          </div>
          <p className={styles.dialogText} aria-live="polite">
            {t(`dialogs.${def.key}.${line + 1}`)}
          </p>
          <span className={styles.dialogDots} aria-hidden>
            {Array.from({ length: def.lines }, (_, i) => (
              <i key={i} className={i <= line ? styles.dialogDotOn : ""} />
            ))}
          </span>
          <button type="button" className={styles.primary} autoFocus onClick={() => (last ? closeDialog() : setDialogLine(line + 1))}>
            {last ? t("storyDialog.done") : t("storyDialog.next")}
          </button>
        </div>
      </div>
    );
  };

  // ---------------- экраны ----------------
  // ---- действия лобби ----
  const nameOf = (it: KingdomListItem) => it.name || t("lobby.defaultName", { code: it.code });
  const flash = (text: string) => {
    setNotice(text);
  };
  const runRemove = async (action: "delete" | "reset" | "leave", it: KingdomListItem) => {
    setBusy(true);
    try {
      const r = action === "delete" ? await deleteKingdom(it.code) : action === "reset" ? await resetKingdom(it.code) : await leaveKingdom(it.code);
      flash(r.status === "pending" ? t("notice.pending") : t(`notice.${action}`));
    } catch {
      flash(t("error.error"));
    }
    setBusy(false);
    setDialog(null);
    reloadList();
  };
  const cancelRequest = async (it: KingdomListItem) => {
    setBusy(true);
    try {
      await cancelKingdomRequest(it.code);
    } catch {
      flash(t("error.error"));
    }
    setBusy(false);
    reloadList();
  };
  const doRename = async (it: KingdomListItem, name: string) => {
    setBusy(true);
    try {
      await renameKingdom(it.code, name.trim());
    } catch {
      flash(t("error.error"));
    }
    setBusy(false);
    setDialog(null);
    reloadList();
  };
  const copyInvite = async (code: string) => {
    flash((await copyText(inviteOf(code))) ? t("share.copied") : t("share.failed"));
  };
  /** Открывает карту глав; облики овечек читаем из мира один раз при открытии. */
  /** Сезон в момент открытия карты. */
  const [mapWinter, setMapWinter] = useState({ flags: 0, tree: 0 });
  const openChapters = () => {
    const winter = worldRef.current?.winter;
    setMapWinter({ flags: winter?.flags ?? 0, tree: winter?.tree.stage ?? 0 });
    const w = worldRef.current;
    const other = w?.players.find((p) => p && p.slot !== w.you);
    setMapSkins({ me: w?.me?.skin ?? skin, partner: other ? other.skin : null });
    setMapSnap(w ? snapshotOfWorld(w) : null);
    setScreen("chapters");
    // один запрос при открытии: пока карта открыта, время не обновляется
    if (phase === "playing") void clientRef.current?.chapterTimes().then((v) => v && setMapTimes(v));
  };
  const atLimit = !!list && list.rooms.length >= list.limit;

  const playText = (pl: NonNullable<KingdomListItem["play"]>) => {
    if (pl.ms === null) return t("lobby.finishedUnknown");
    const min = Math.floor(pl.ms / 60000);
    const time = min >= 60 ? t("lobby.durationHM", { h: Math.floor(min / 60), m: min % 60 }) : t("lobby.durationM", { m: min });
    return t(pl.partial ? "lobby.playTimeSince" : "lobby.playTime", { time });
  };

  // сезон лобби: ответ сервера, до него - запомненный; null - ещё неизвестно, картинки не грузим
  const lobbyWinter: boolean | null = list ? !!((list.season ?? 0) & winterBit("look")) : (winterSeen ?? (loaded ? false : null));
  const lively = !reduceMotion && graphics !== "saver";
  const seasonArt = (image: string) => (lobbyWinter ? winterArt(image) : image);

  const card = (it: KingdomListItem) => {
    // последняя доступная глава пройдена: «Кампания пройдена» (финал) или «25 из 25 глав», а не «глава 26 из 25»
    const end = it.end ?? CHAPTERS.length;
    const done = it.chapter > end;
    const pct = Math.round((100 * (Math.min(it.chapter, end + 1) - 1)) / end);
    return (
      <li key={it.code} className={styles.kcard}>
        <div className={styles.kArt} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {lobbyWinter === null ? null : <img src={seasonArt(kingdomStageFor(it.chapter).image)} alt="" width={363} height={277} loading="lazy" decoding="async" draggable={false} />}
        </div>
        <div className={styles.kTop}>
          <div className={styles.kTitle}>
            <b>{nameOf(it)}</b>
            <span className={styles.kMeta}>
              {it.mode === "solo" ? t("mode.solo") : it.partner ? t("lobby.withPartner", { name: it.partner }) : t("lobby.alone")}
              {" · "}
              <i>{done ? (isFinale() ? t("lobby.campaignDone") : t("lobby.chaptersAll", { arcs: arcsTotal(end), subs: subsTotal(end) })) : t("lobby.chapterOf", { arc: arcOf(it.chapter) ? arcBig(arcOf(it.chapter)!) : 1, arcs: arcsTotal(end), n: subLabel(it.chapter), done: arcsDone(it.chapter, end) })}</i>
            </span>
          </div>
          <button type="button" className={styles.iconBtnSm} onClick={(e) => { e.stopPropagation(); setMenu(menu === it.code ? null : it.code); }} aria-label={t("lobby.menu")} aria-expanded={menu === it.code}>
            <MoreVertical size={18} />
          </button>
        </div>
        <div className={styles.kProgress}><span className={styles.bar} role="progressbar" aria-label={t("chapters.open")} aria-valuenow={done ? 100 : pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${done ? 100 : pct}%` }} />
        </span><span>{done ? 100 : pct}%</span></div>
        {it.play ? (
          <div className={styles.kPlay}>
            <Clock size={12} aria-hidden="true" />
            <span>{playText(it.play)}</span>
          </div>
        ) : null}
        {menu === it.code ? (
          <div className={styles.kMenu} role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog({ kind: "rename", item: it, name: it.name }); }}>
              {t("menu.rename")}
            </button>
            {it.mode === "coop" ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog({ kind: "share", code: it.code }); }}>
                {t("menu.send")}
              </button>
            ) : null}
            {it.mode === "coop" ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(null); void copyInvite(it.code); }}>
                {t("menu.invite")}
              </button>
            ) : null}
            <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog({ kind: "confirm", action: "reset", item: it }); }}>
              {t("menu.reset")}
            </button>
            {it.mode === "coop" && it.partner ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(null); setDialog({ kind: "confirm", action: "leave", item: it }); }}>
                {t("menu.leave")}
              </button>
            ) : null}
            <button type="button" role="menuitem" className={styles.danger} onClick={() => { setMenu(null); if (isAdmin) void runRemove("delete", it); else setDialog({ kind: "confirm", action: "delete", item: it }); }}>
              {t("menu.delete")}
            </button>
          </div>
        ) : null}
        {it.pending ? (
          <div className={styles.kPending}>
            {it.pending.by === "partner" ? (
              <>
                <span>{t(it.pending.action === "delete" ? "pending.askDelete" : "pending.askReset", { name: it.partner ?? "" })}</span>
                <div>
                  <button type="button" className={styles.dangerBtn} disabled={busy} onClick={() => void runRemove(it.pending!.action, it)}>
                    {t("pending.agree")}
                  </button>
                  <button type="button" className={styles.secondary} disabled={busy} onClick={() => void cancelRequest(it)}>
                    {t("pending.decline")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <span>{t("pending.waiting")}</span>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => void cancelRequest(it)}>
                  {t("pending.cancel")}
                </button>
              </>
            )}
          </div>
        ) : null}
        <button type="button" className={styles.primary} disabled={phase === "joining"} onClick={() => resume(it.code)}>
          <Play size={14} fill="currentColor" aria-hidden="true" /> {phase === "joining" ? t("connecting") : t("lobby.continue")}
        </button>
      </li>
    );
  };

  const renderDialog = (d: Dialog) => {
    if (d.kind === "create") {
      return (
        <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("lobby.create")}>
          <div className={styles.sheet}>
            <h3>{t("create.title")}</h3>
            <div className={styles.modeRow} role="radiogroup" aria-label={t("create.mode")}>
              {(["solo", "coop"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={newMode === m} className={`${styles.modeCard} ${newMode === m ? styles.modeOn : ""}`} onClick={() => setNewMode(m)}>
                  {m === "solo" ? <User size={22} /> : <Users size={22} />}
                  <b>{t(`mode.${m}`)}</b>
                  <span>{t(`mode.${m}Sub`)}</span>
                </button>
              ))}
            </div>
            <input className={styles.input} value={newName} maxLength={24} onChange={(e) => setNewName(e.target.value)} placeholder={t("create.namePlaceholder")} aria-label={t("create.namePlaceholder")} />
            <div className={styles.dlgBtns}>
              <button type="button" data-pad-back className={styles.secondary} onClick={() => setDialog(null)}>
                {t("dialog.cancel")}
              </button>
              <button type="button" className={styles.primary} disabled={phase === "joining"} onClick={() => create(newMode, newName)}>
                {t("create.go")}
              </button>
            </div>
          </div>
        </div>
      );
    }
    if (d.kind === "share") {
      return <KingdomShareDialog code={d.code} onClose={() => setDialog(null)} onSent={(chat) => { setDialog(null); (screen === "world" ? say : flash)(t("share.sent", { chat })); }} />;
    }
    if (d.kind === "rename") {
      return (
        <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("menu.rename")}>
          <div className={styles.sheet}>
            <h3>{t("menu.rename")}</h3>
            <input className={styles.input} autoFocus value={d.name} maxLength={24} onChange={(e) => setDialog({ ...d, name: e.target.value })} placeholder={t("create.namePlaceholder")} aria-label={t("create.namePlaceholder")} />
            <div className={styles.dlgBtns}>
              <button type="button" data-pad-back className={styles.secondary} onClick={() => setDialog(null)}>
                {t("dialog.cancel")}
              </button>
              <button type="button" className={styles.primary} disabled={busy} onClick={() => void doRename(d.item, d.name)}>
                {t("dialog.save")}
              </button>
            </div>
          </div>
        </div>
      );
    }
    const coop = d.item.mode === "coop" && !!d.item.partner;
    return (
      <div className={styles.modalBack} role="alertdialog" aria-modal="true" aria-label={t(`confirm.title.${d.action}`)}>
        <div className={styles.sheet}>
          <h3>{t(`confirm.title.${d.action}`, { name: nameOf(d.item) })}</h3>
          <p className={styles.modalText}>{t(d.action === "leave" ? "confirm.leave" : `confirm.${d.action}.${coop ? "coop" : "solo"}`, { name: nameOf(d.item), partner: d.item.partner ?? "" })}</p>
          <div className={styles.dlgBtns}>
            <button type="button" data-pad-back className={styles.secondary} onClick={() => setDialog(null)}>
              {t("dialog.cancel")}
            </button>
            <button type="button" className={styles.dangerBtn} disabled={busy} onClick={() => void runRemove(d.action, d.item)}>
              {t(`confirm.go.${d.action}${d.action !== "leave" && coop ? "Coop" : ""}`)}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderSettings = (canTest: boolean, initialTab?: SettingsTab) => (
    <KingdomLobbySettings
      mix={mix}
      onMix={(change) => { unlockSound(); changeMix(change); }}
      voice={voiceCfg}
      onVoice={changeVoice}
      graphics={graphics}
      onGraphics={changeGraphics}
      snowfall={snowfall}
      onSnowfall={onSnow}
      aurora={aurora}
      onAurora={onAurora}
      hudLabels={hudLabels}
      onHudLabels={(on) => { setHudLabels(on); storeHudLabels(on); }}
      hudHidden={hudHidden}
      onHudHidden={(on) => { setHudHidden(on); setHudPeek(false); storeHudHidden(on); }}
      hints={tut.progress.hints}
      hintsLabel={TUT.hints[lang]}
      onHints={tut.setHints}
      chatNotes={notesOn}
      onChatNotes={(on) => { setNotesOn(on); storeChatNotify(on); if (!on) setChatNotes([]); }}
      canTest={canTest}
      initialTab={initialTab}
      tester={tester}
      onTester={changeTester}
      onTestLobby={() => { reloadTester(); setTestLobby(true); }}
      onBugs={() => setBugList(true)}
      bugUnread={bugUnread}
    />
  );

  const toggleFullscreen = () => {
    // часть браузеров не считает нажатие на геймпаде действием пользователя и отказывает
    const fail = () => say(t("pad.pause.noFullscreen"));
    if (document.fullscreenElement) void document.exitFullscreen().catch(fail);
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(fail);
    else fail();
  };
  const closeThen = (run: () => void) => () => {
    setPause(null);
    run();
  };
  // то, что в консольном режиме скрыто вместе с боковыми кнопками
  const pauseExtra: PauseExtra[] = [
    ...(hud.helper && worldRef.current?.sites[HELPER_SITE]?.built ? [{ key: "helper", label: t("helper.name"), run: closeThen(() => setHelperOpen(true)) }] : []),
    ...(hud.chapter >= 31 && hud.chapter <= campaign.end ? [{ key: "expedition", label: t("expedition.title"), run: closeThen(() => setExOpen(true)) }] : []),
    { key: "auto", label: t(hud.auto ? "hud.autoOn" : "hud.autoOff"), run: toggleAuto },
    ...(!soloMode ? [{ key: "partner", label: t("partner.show"), run: closeThen(() => setPartnerOpen(true)) }] : []),
    ...(!soloMode && voiceCfg.enabled && voiceSt?.supported ? [{ key: "mic", label: t(voiceSt.mic === "off" ? "voice.micOff" : "voice.micOn"), run: () => void voiceRef.current?.toggleMic() }] : []),
    { key: "tutorial", label: TUT.book[lang], run: closeThen(() => setTutBook(true)) },
    ...((tester && testState.tester) || testMode ? [{ key: "bug", label: t("bugs.button"), run: closeThen(openBug) }] : []),
  ];

  const lobby = (
    <div className={`${styles.lobbyWrap} ${styles.fantasyLobby} ${wide ? styles.concept : styles.phone} ${lobbyWinter ? styles.winter : lobbyWinter === null ? styles.artPending : ""} ${kingdomTitleFont.variable}`} data-pad-scope onClick={() => setMenu(null)}>
      {lobbyWinter ? <KingdomWinterFx snow={lively && snowfall && !!((list?.season ?? 0) & winterBit("snowfall"))} lights={lively && !!((list?.season ?? 0) & winterBit("festive"))} /> : null}
      {wide ? (
      <KingdomConceptLobby
        title={t("title")}
        tagline={t("tagline")}
        skins={skins}
        skin={skin}
        onSkin={chooseSkin}
        listTitle={t("lobby.yourKingdoms")}
        count={list ? `${list.rooms.length}/${list.limit}` : ""}
        cards={list?.rooms.map(card)}
        messages={
          <>
            {errorText ? <p className={styles.error} role="alert">{errorText}</p> : null}
            {notice ? <p className={styles.notice} role="status" onClick={() => setNotice(null)}>{notice}</p> : null}
            {!loaded ? <p className={styles.empty}>{t("connecting")}</p> : null}
          </>
        }
        createLabel={t("lobby.create")}
        createDisabled={phase === "joining" || !loaded || atLimit}
        onCreate={() => { setNewName(""); setDialog({ kind: "create" }); }}
        settings={renderSettings(testState.tester)}
        settingsOpen={lobbySettings}
        onSettings={() => setLobbySettings((v) => !v)}
        onGuide={() => guideRef.current?.showModal()}
        onClose={onClose}
        winter={!!lobbyWinter}
      />
      ) : (
      <div className={styles.lobbyCard} data-kg-zoom>
        <div className={styles.closeDock}>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("close")}>
            <X size={20} />
          </button>
        </div>
        <div className={`${styles.lobbyHead} ${styles.lobbyBanner}`}>
          <div>
            <h2>{t("title")}</h2>
            <p className={styles.tagline}>{t("tagline")}</p>
          </div>
        </div>

        <div className={styles.scroll} onClick={() => setMenu(null)}>
          <div className={styles.skinLine}>
            <SkinPreview skinId={skin} size={64} />
            <div className={styles.skinCol}>
              <p className={styles.label}>{isVipSkin(skin) ? t(`shop.skinName.${skin}`) : t("chooseSheep")}</p>
              <div className={styles.skinRow} role="radiogroup" aria-label={t("chooseSheep")}>
                {/* VIP-наряды в ряд не выводим: их выбирают в магазине; надетый остаётся, чтобы было видно выбор. */}
                {skins.filter((id) => !isVipSkin(id) || id === skin).map((id) => (
                  <button key={id} type="button" role="radio" aria-checked={id === skin} aria-label={isVipSkin(id) ? t(`shop.skinName.${id}`) : undefined} title={isVipSkin(id) ? t(`shop.skinName.${id}`) : undefined} className={`${styles.skin} ${id === skin ? styles.skinOn : ""}`} onClick={() => chooseSkin(id)}>
                    <SkinPreview skinId={id} size={40} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorText ? (
            <p className={styles.error} role="alert">
              {errorText}
            </p>
          ) : null}
          {notice ? (
            <p className={styles.notice} role="status" onClick={() => setNotice(null)}>
              {notice}
            </p>
          ) : null}

          <div className={styles.listHead}>
            <b>{t("lobby.yourKingdoms")}</b>
            {list ? (
              <span>
                {list.rooms.length}/{list.limit}
              </span>
            ) : null}
          </div>
          {list && list.rooms.length ? <ul className={styles.klist}>{list.rooms.map(card)}</ul> : <p className={styles.empty}>{loaded ? t("lobby.empty") : t("connecting")}</p>}

          <button type="button" className={`${styles.primary} ${styles.newKingdom}`} disabled={phase === "joining" || !loaded || atLimit} onClick={() => { setNewName(""); setDialog({ kind: "create" }); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {lobbyWinter === null ? null : <img className={styles.newArt} src={seasonArt("/kingdom-lobby/new-kingdom.webp")} alt="" width={504} height={270} decoding="async" draggable={false} aria-hidden="true" />}
            <span>{t("lobby.create")}</span>
          </button>
          {atLimit ? <p className={styles.hintLine}>{t("lobby.limit", { n: list!.limit })}</p> : null}

          <div className={styles.lobbyLinks}>
            <button type="button" className={styles.linkBtn} onClick={openChapters}>
              <BookOpen size={16} /> {t("chapters.open")}
            </button>
            <button type="button" className={styles.linkBtn} onClick={() => guideRef.current?.showModal()}>
              <CircleHelp size={16} /> {t("guide.title")}
            </button>
            <button type="button" className={styles.linkBtn} aria-expanded={lobbySettings} onClick={() => setLobbySettings(v => !v)}><Settings size={16} /> {t("sound.settings")}{testState.tester && bugUnread > 0 ? <i className={styles.redDot} aria-label={t("bugs.unread", { n: bugUnread })}>{Math.min(9, bugUnread)}</i> : null}</button>
          </div>
          {lobbySettings ? renderSettings(testState.tester) : null}
        </div>
      </div>
      )}

      {testLobby && testState.tester ? (
        <KingdomTesterLobby
          state={testState}
          onClose={() => setTestLobby(false)}
          onChanged={reloadTester}
          onCreate={(o) => void startClient((c) => c.testCreate(skinRef.current, o))}
          onOpen={(code) => void startClient((c) => c.testOpen(code, skinRef.current))}
          onJoin={(code) => void startClient((c) => c.testJoin(code, skinRef.current))}
        />
      ) : null}
      {bugList ? <KingdomBugList onClose={() => setBugList(false)} onUnread={setBugUnread} tick={bugTick} /> : null}
      <dialog ref={guideRef} className={styles.guide} aria-labelledby="kingdom-guide-title">
        <div className={styles.lobbyHead}>
          <h2 id="kingdom-guide-title">{t("guide.title")}</h2>
          <form method="dialog">
            <button type="submit" className={styles.iconBtn} aria-label={t("close")}>
              <X size={20} />
            </button>
          </form>
        </div>
        <div className={styles.guideBody}>
          <p className={styles.guideGoal}>{t("guide.purpose")}</p>
          <ol className={styles.guideSteps}>
            {GUIDE_STEPS.map(({ topic, Icon, keys }) => (
              <li key={topic} data-topic={topic}>
                <span className={styles.guideIcon} aria-hidden="true">
                  <Icon size={22} />
                </span>
                <div>
                  <b>{t(`guide.${topic}.title`)}</b>
                  <p>{t(`guide.${topic}.text`)}</p>
                  {keys ? (
                    <dl className={styles.guideKeys}>
                      <div>
                        <dt>{t(hintDevice === "touch" ? "guide.phone" : hintDevice === "pad" ? "guide.pad" : "guide.pc")}</dt>
                        <dd>
                          {hintDevice === "touch" ? t(`guide.${topic}.phone`) : hintDevice === "pad" ? (topic === "move" ? t("guide.move.pad") : padLabel("attack")) : topic === "move" ? moveLabel() : keyLabel("attack")}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          <ControlsGuide />
        </div>
        <form method="dialog" className={styles.guideFoot}>
          <button type="submit">{t("guide.ok")}</button>
        </form>
      </dialog>
      {news.length > 0 ? <KingdomNews entries={news} onClose={() => setNews([])} /> : null}
      {news.length === 0 && screen === "world" && advNews.length > 0 ? <KingdomNews entries={advNews} title={ADVANCED_NEWS_TITLE} seenKey={ADVANCED_NEWS_KEY} onClose={() => setAdvNews([])} /> : null}
      {dialog ? renderDialog(dialog) : null}
    </div>
  );

  const chaptersRoom = list?.rooms.find((r) => r.code === chapterRoom) ?? list?.rooms[0];
  const chapters = (() => {
    const playing = phase === "playing";
    const coop = playing ? !soloMode : chaptersRoom?.mode === "coop";
    return (
      <KingdomCampaignMap
        key={playing ? `in:${roomCode}` : `lobby:${chaptersRoom?.code ?? ""}`}
        current={playing ? hud.chapter : (chaptersRoom?.chapter ?? 1)}
        campaign={viewForEnd((playing ? (campaign.top ?? campaign.end) : (chaptersRoom?.top ?? chaptersRoom?.end)) ?? CHAPTERS.length)}
        mode={coop ? "coop" : "solo"}
        partnerName={playing ? hud.partnerName || null : (chaptersRoom?.partner ?? null)}
        mySkin={playing ? mapSkins.me : skin}
        partnerSkin={playing ? mapSkins.partner : null}
        goalProgress={playing ? hud.goals : null}
        snapshot={playing ? mapSnap : (chaptersRoom?.map ?? null)}
        winter={playing ? mapWinter.flags : (list?.season ?? 0)}
        winterTree={playing ? mapWinter.tree : chaptersRoom?.winterTree}
        goalLabel={goalLabel}
        times={playing ? mapTimes : chaptersRoom?.times}
        seenKey={(playing ? roomCode : chaptersRoom?.code) ? `kingdom.mapseen.${playing ? roomCode : chaptersRoom?.code}` : undefined}
        rooms={playing ? undefined : list?.rooms}
        roomCode={chaptersRoom?.code}
        onSelectRoom={setChapterRoom}
        onRestart={playing ? (scope) => setRestartUi({ step: "confirm", scope }) : undefined}
        onReplay={testMode || training || replayOf !== null ? undefined : replayChapter}
        getPeople={playing ? mapPeople : undefined}
        onContinue={() => {
          if (playing) setScreen("world");
          else if (chaptersRoom) resume(chaptersRoom.code);
          else setScreen("lobby");
        }}
        onClose={() => setScreen(playing ? "world" : "lobby")}
      />
    );
  })();

  // открыто окно или окно поверх экрана: уведомление уходит к верхнему краю, чтобы не лечь на его кнопки
  const toastUp = panelSite !== null || bagOpen || shopOpen || chatOpen || stash !== null || campOpen || henOpen || exOpen || bug !== null;
  /** Панель здания или костра перекрывает низ экрана: контекстные действия прячем, чтобы кнопки не лезли поверх неё. */
  const panelUp = (panelSite !== null && hud.near === panelSite) || (campOpen && hud.campNear > 0) || (henOpen && hud.henNear) || (stash !== null && panelSite === null);
  // «скрыть интерфейс» из лобби; в обучении кнопки нужны, там не прячем
  const bare = hudHidden && !training;
  const wheelOn = !!hud.ship && hud.ship.helming && !hud.ship.moored && !hud.ship.docking;
  wheelOnRef.current = wheelOn;
  rowingRef.current = !!hud.ship?.rowing;
  // первое прохождение уроков управления кораблём: стрелки у штурвала и подписи кнопок
  const helmLesson = !!tut.view && !tut.view.replay && ["helm", "sails", "manoeuvre", "mooring"].includes(tut.view.tutorial.id);
  const world = (
    <div className={`${styles.world} ${chatOpen && kb > 80 ? styles.kbUp : ""} ${bare ? styles.bare : ""} ${bare && hudPeek ? styles.peekOpen : ""}`}>
      <canvas ref={canvasRef} className={styles.canvas} />
      <div className={styles.touch} onPointerDown={(e) => { setRestOpen(false); onPointerDown(e); }} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} />
      <div ref={joyBaseRef} className={styles.joyBase} style={{ display: "none" }} aria-hidden>
        <div ref={joyKnobRef} className={styles.joyKnob} />
      </div>
      {bare ? (
        <button type="button" className={`${styles.hudBtn} ${styles.peek}`} aria-label={t("hud.menu")} aria-expanded={hudPeek} onClick={() => { setHudPeek((v) => !v); setSoundOpen(false); setRestOpen(false); }}>
          {hudPeek ? <X size={16} aria-hidden /> : <MoreVertical size={16} aria-hidden />}
        </button>
      ) : null}
      {wheelOn ? <div data-pad-touch><KingdomWheel onSteer={onSteer} label={t("ship.helm")} arrows={helmLesson} hint={hud.ship?.rowing ? t("ship.thrust.hint") : null} /></div> : null}

      <div className={`${styles.hudTop} ${hudLabels ? "" : styles.noLabels}`} data-pad-hud>
        <div className={styles.leftCol} data-pad-side data-kg-zoom>
          <button type="button" className={styles.hudBtn} onClick={leave} data-label={t("hud.short.exit")} aria-label={t("leave")}>
            <X size={18} />
          </button>
          <div className={styles.restWrap}>
            <button
              type="button"
              className={styles.hudBtn}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                unlockSound();
                setSoundOpen((v) => !v);
              }}
              aria-expanded={soundOpen}
              data-label={t("hud.short.sound")} aria-label={t("sound.settings")}
              title={t("sound.settings")}
            >
              {sound && mix.master > 0 ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
            {soundOpen ? <KingdomSoundPanel mix={mix} onChange={changeMix} onClose={() => setSoundOpen(false)} /> : null}
          </div>
          <button
            type="button"
            className={`${styles.hudBtn} ${hud.auto ? "" : styles.autoOff}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={toggleAuto}
            role="switch"
            aria-checked={hud.auto}
            data-label={t("hud.short.auto")} aria-label={t(hud.auto ? "hud.autoOn" : "hud.autoOff")}
            title={t(hud.auto ? "hud.autoOn" : "hud.autoOff")}
          >
            <Pickaxe size={17} />
          </button>
          {restItems ? (
            <div className={styles.restWrap}>
              <button type="button" data-tut="rest" className={styles.hudBtn} onPointerDown={(e) => e.stopPropagation()} onClick={() => setRestOpen((v) => !v)}
                aria-expanded={restOpen} data-label={t("hud.short.rest")} aria-label={t("hud.rest")} title={t("hud.rest")}>
                <span aria-hidden>🔥</span>
              </button>
              {restOpen ? (
                <div className={styles.restMenu} role="menu" onPointerDown={(e) => e.stopPropagation()}>
                  {hud.bench?.unlocked && !hud.bench.seated && !hud.bench.placement ? (
                    <button type="button" role="menuitem" disabled={!hud.bench.build} onClick={() => { setRestOpen(false); startBenchPlacement(0); }}>
                      <span aria-hidden>🪑</span>{t("bench.build", { n: BENCH.cost })}
                    </button>
                  ) : null}
                  {hud.campBuild ? (
                    <button type="button" role="menuitem" disabled={hud.campBuild !== "ok"} onClick={() => { setRestOpen(false); campAct("b"); }}>
                      <span aria-hidden>🔥</span>{t(`hud.campBuild.${hud.campBuild}`, { max: CAMP.max })}
                    </button>
                  ) : null}
                  <FunMenu fun={hud.fun} client={clientRef} world={worldRef} mark={markFun} close={() => setRestOpen(false)} />
                  {hud.torch.owned ? (
                    <button type="button" role="menuitemcheckbox" aria-checked={hud.torch.on} onClick={() => { setRestOpen(false); clientRef.current?.torch(!hud.torch.on); }}>
                      <span aria-hidden>🪔</span>{t(hud.torch.on ? "torch.off" : "torch.on")}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          {screen === "world" && !soloMode && voiceCfg.enabled && voiceSt?.supported
            ? (() => {
                const m = voiceSt.mic;
                const link = voiceSt.link;
                const label = t(m === "off" ? "voice.micOff" : m === "connecting" ? "voice.micConnecting" : "voice.micOn");
                const full = link === "idle" ? label : `${label} · ${t(`voice.link.${link}`)}`;
                return (
                  <button
                    type="button"
                    className={`${styles.hudBtn} ${m === "off" ? styles.micOff : ""} ${m === "speaking" ? styles.micSpeaking : ""} ${m === "connecting" ? styles.micConnecting : ""}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => voiceRef.current?.toggleMic()}
                    role="switch"
                    aria-checked={m !== "off"}
                    data-label={t("hud.short.mic")} aria-label={full}
                    title={full}
                  >
                    {m === "off" ? <MicOff size={17} /> : <Mic size={17} />}
                    {link !== "idle" ? <i className={`${styles.linkDot} ${styles[`linkDot_${link}`]}`} aria-hidden /> : null}
                  </button>
                );
              })()
            : null}
          {screen === "world" && !soloMode ? (
            <button
              type="button"
              className={styles.hudBtn}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => (partnerShown ? closePartner() : setPartnerOpen(true))}
              aria-expanded={partnerShown}
              data-tut="partner"
              data-label={t("hud.short.partner")} aria-label={t("partner.show")}
              title={hud.partnerOnline ? t("hud.partnerPresent", { name: hud.partnerName }) : hud.partnerName ? t("hud.partnerAway", { name: hud.partnerName }) : t("hud.waiting")}
            >
              <span className={styles.partnerIn}>
                <Users size={14} />
                <b>{hud.partnerOnline ? "2/2" : "1/2"}</b>
              </span>
              {voiceSt?.partnerSpeaking && voiceCfg.enabled ? <Mic size={11} className={styles.partnerMicBadge} aria-label={t("voice.partnerSpeaking", { name: hud.partnerName })} /> : null}
              <span className={`${styles.partnerDot} ${hud.partnerOnline ? styles.partnerDotOn : ""}`} aria-hidden />
            </button>
          ) : null}
          {(tester && testState.tester) || testMode ? (
            <button type="button" className={styles.hudBtn} onClick={openBug} data-label={t("bugs.button")} aria-label={t("bugs.button")}>
              <Bug size={17} aria-hidden />
            </button>
          ) : null}
        </div>

        <div className={styles.midCol} data-kg-zoom>
          {training ? (
            <div className={styles.task} role="status">
              <span className={styles.taskTitle}>🎓 {TUT.chapter0[lang]}{tut.view ? ` · ${tut.view.index + 1}/${tut.view.total}` : ""}</span>
              <span className={styles.bar}>
                <span style={{ width: `${tut.view ? Math.round((100 * tut.view.index) / tut.view.total) : 0}%` }} />
              </span>
            </div>
          ) : <div className={styles.task} data-pad-scope={questFocus || undefined} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <button type="button" className={styles.taskHead} onClick={() => setTaskOpen((v) => !v)} aria-expanded={taskOpen} aria-label={taskOpen ? t("hudCollapse") : t("hudExpand")}>
              <span className={styles.taskTitle} role="status">
                {campaignDone ? t("allDone") : `${subLabel(hud.chapter)} ${t("chapters.list." + hud.chapter + ".title")} · ${doneCount}/${hud.goals.length}`}
              </span>
              {taskOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {!campaignDone ? (
              <span className={styles.bar}>
                <span style={{ width: `${Math.round((100 * doneCount) / Math.max(1, hud.goals.length))}%` }} />
              </span>
            ) : null}
            {(taskOpen && campaignDone) || hud.fox >= 0 || hud.alerts.length > 0 ? (
              <div className={styles.taskScroll}>
                {hud.fox >= 0 ? (
                  <div className={styles.alerts} role="alert" aria-live="polite">
                    <span className={styles.alert}>🦊 {t("hud.foxRaid", { n: hud.fox })}</span>
                  </div>
                ) : null}
                {hud.alerts.length > 0 ? (
                  <div className={styles.alerts} role="alert" aria-live="polite">
                    {hud.alerts.map((a) => (
                      <div key={a.id} className={`${styles.alert} ${a.state === "cursed" ? styles.alertCursed : ""}`}>
                        <span className={styles.alertArrow} style={{ transform: `rotate(${a.ang}deg)` }} aria-hidden>
                          ➤
                        </span>
                        <span className={styles.alertText}>
                          <b>{t("alert.title", { n: a.id })}</b>
                          <i>{a.state === "carried" ? t("alert.carried") : a.state === "cursed" ? t("alert.cursed") : t("alert.lair", { s: a.left })}</i>
                        </span>
                        <span className={styles.alertDist}>{a.dist} {t("alert.m")}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {taskOpen && campaignDone ? (
                  <>
                    <span className={styles.taskSub}>{t("done.toBeContinued")}</span>
                    {hud.ancientCrown ? <span className={styles.taskSub}>{t("done.artifacts")}</span> : null}
                    {hud.templeReserve > 0 ? <span className={styles.taskSub}>{t("done.overflow", { n: hud.templeReserve })}</span> : null}
                  </>
                ) : null}
              </div>
            ) : null}
            {/* дальше кампания закрыта: про юг не говорим, но домой из норы ещё надо доплыть */}
            {hud.invite && inviteLater ? (
              <button type="button" className={styles.secondary} onClick={() => setInviteLater(false)}>
                {t("invite.open")}
              </button>
            ) : null}
            {hud.onward ? (
              <button type="button" className={styles.secondary} onClick={() => clientRef.current?.goOnward()}>
                {t("bog.onward")}
              </button>
            ) : null}
            {taskOpen && campaignDone && hud.south && !hud.homeMoored ? <span className={`${styles.taskSub} ${styles.goalHint}`}>{t("cafe.home")}</span> : null}
            {taskOpen && !campaignDone && hud.south ? <span className={`${styles.taskSub} ${styles.goalHint}`}>{t("cafe.south")}</span> : null}
            {/* до согласия на приглашение кроликов цели норы не показываем: овечки ещё дома */}
            {taskOpen && !campaignDone && !hud.south && !hud.invite && chapterDef ? (
              <div key={hud.chapter} className={styles.goalViewport} role="group" tabIndex={0} aria-label={t(`chapters.list.${hud.chapter}.title`)}>
                <ul className={styles.goalList}>
                  {orderedGoals?.map(({ goal, index, progress }) => {
                    const veiled = goalVeiled(chapterDef.goals, goalsDone, index);
                    if (veiled && index !== firstVeiled) return null;
                    const pct = progress ? Math.round((100 * progress.have) / Math.max(1, progress.need)) : 0;
                    return (
                      <li key={index} className={`${styles.goal} ${progress?.done ? styles.goalDone : ""}`}>
                        <span className={styles.goalRow}>
                          {progress?.done ? <Check size={12} /> : <span className={styles.dot} />}
                          <span className={styles.goalContent}>
                            <span className={styles.goalNum}>{veiled ? "" : goal.kind === "boss" ? (progress?.done ? "✓" : "") : `${progress?.have ?? 0}/${progress?.need ?? 0}`}</span>
                            {safeGoalLabel(chapterDef.goals, goalsDone, index, goalLabel, t)}
                          </span>
                        </span>
                        <span className={styles.bar}>
                          <span style={{ width: `${pct}%` }} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {firstOpen >= 0 ? <span className={`${styles.taskSub} ${styles.goalHint}`}>{t(`hint.${hintKey(chapterDef.goals[firstOpen])}`)}</span> : null}
              </div>
            ) : null}
            {tut.view && !tut.view.replay ? <span className={styles.taskSub}>🎓 {tut.view.tutorial.title[lang]} · {tut.view.index + 1}/{tut.view.total}</span> : null}
          </div>}
          <div ref={setFeed} className={styles.feed} />
          {notesOn && !chatOpen ? <KingdomChatNotes notes={chatNotes} onDone={noteDone} feed={feed} /> : null}
          <KingdomIsleHud winter={!!worldRef.current?.winter.on("look")} info={hud.isle} story={isleStory} parrot={hud.parrotOn} onParrot={parrotQuip} onTask={(id) => clientRef.current?.stormTask(id)} />
          {hud.boss ? <KingdomBossBar type={hud.boss.type} hp={hud.boss.hp} max={hud.boss.max} phase={hud.boss.phase} hit={hud.boss.hit} name={t(hud.boss.type === 0 ? "hud.boss.bear" : hud.boss.type === 2 ? "hud.boss.alpha" : hud.boss.type === 3 ? "hud.boss.cave" : hud.boss.type === 4 ? "hud.boss.guardian" : hud.boss.type === 5 ? "hud.boss.diamond" : "hud.boss.king")} shieldLabel={hud.boss.warded ? t(hud.boss.type === 5 ? "hud.boss.crystalBarrier" : "hud.boss.barrier") : undefined} phaseLabel={t("hud.boss.phase", { n: hud.boss.phase, total: hud.boss.type === 0 || hud.boss.type === 3 ? 2 : 3 })} /> : null}
          {screen === "world" && !soloMode && partnerShown ? (
            <div className={styles.waiting} data-pad-scope onPointerDown={(e) => e.stopPropagation()}>
              <div className={styles.waitHead}>
                <b>
                  {hud.partnerOnline ? t("hud.partnerPresent", { name: hud.partnerName }) : hud.partnerName ? t("hud.partnerAway", { name: hud.partnerName }) : t("hud.waiting")}
                  {voiceSt?.partnerMic && voiceCfg.enabled ? <Mic size={13} className={`${styles.partnerMic} ${voiceSt.partnerSpeaking ? styles.partnerMicOn : ""}`} aria-label={t("voice.partnerMicOn")} /> : null}
                </b>
                <button type="button" className={styles.iconBtnSm} data-pad-back onClick={closePartner} aria-label={t("partner.close")}>
                  <X size={16} />
                </button>
              </div>
              {hud.partnerOnline ? null : <span>{t("hud.waitingSub")}</span>}
              {hud.partnerOnline ? (
                <div className={styles.inviteBtns}>
                  {hud.neck.own ? (
                    <button type="button" className={styles.secondary} disabled={hud.neck.on && hud.neck.cd > 0} onClick={() => (hud.neck.on ? neckBell("ring") : neckBell("wear", true))}>
                      <Bell size={16} /> {hud.neck.on ? (hud.neck.cd > 0 ? t("signal.cooldown", { n: hud.neck.cd }) : t("signal.ring")) : t("signal.wear")}
                    </button>
                  ) : null}
                  {hud.neck.own && hud.neck.on ? (
                    <button type="button" className={styles.secondary} onClick={() => neckBell("wear", false)}>
                      <BellOff size={16} /> {t("signal.unwear")}
                    </button>
                  ) : null}
                  <button type="button" className={styles.secondary} onClick={() => neckBell("ask")}>
                    <MessageCircleQuestion size={16} /> {t("signal.ask")}
                  </button>
                  {hud.neck.signal > 0 ? (
                    <button type="button" className={styles.secondary} onClick={() => { if (worldRef.current) worldRef.current.lookUntil = performance.now() + 4000; setPartnerOpen(false); }}>
                      <MapPin size={16} /> {t("signal.show")}
                    </button>
                  ) : null}
                </div>
              ) : null}
              <div className={styles.inviteBtns}>
                <button type="button" className={styles.secondary} onClick={doCopy}>
                  {copied ? <Check size={16} /> : <Link2 size={16} />} {copied ? t("share.copied") : t("share.copy")}
                </button>
                <button type="button" className={styles.secondary} onClick={() => { closePartner(); setDialog({ kind: "share", code: roomCode }); }}>
                  <Share2 size={16} /> {t("share.share")}
                </button>
              </div>
            </div>
          ) : null}
          {hud.neck.signal > 0 && hud.neck.place ? (
            <div className={styles.signalChip} role="status">
              <Bell size={13} aria-hidden /> {t("signal.where", { place: t(`signal.zones.${hud.neck.place}`) })}
            </div>
          ) : null}
          {parrotLine ? (
            <div key={parrotLine.id} className={styles.parrotSay} role="status">
              🦜 {parrotLine.text}
            </div>
          ) : null}
          {hud.hp <= 0 ? (
            <div className={styles.deadBanner} role="status">
              {t("hud.respawning")}
            </div>
          ) : null}
          {toast && !toastUp ? (
            <div className={styles.toastSlot}>
              <div key={toast.id} className={styles.toast} role="status">
                {toast.text}
              </div>
            </div>
          ) : null}
        </div>

        <div className={styles.rightCol} data-pad-side data-kg-zoom>
          {hud.flat ? null : <KingdomMiniMap getWorld={getWorld} label={t("hud.short.map")} />}
          <span className={styles.hearts} role="img" aria-label={t("hud.health", { n: hud.hp / 2 })}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Heart key={i} state={hud.hp >= i * 2 + 2 ? "full" : hud.hp === i * 2 + 1 ? "half" : "empty"} />
            ))}
          </span>
          {hud.gate.k > 0 && !(hud.gate.f & 1) ? (
            // найденные ключи от древних врат видны всегда, а не только рядом с ними
            <span className={styles.chip} title={t("secret.progress", { n: [1, 2, 4].filter((bit) => hud.gate.k & bit).length })} aria-label={t("secret.progress", { n: [1, 2, 4].filter((bit) => hud.gate.k & bit).length })}>
              💎 {[1, 2, 4].filter((bit) => hud.gate.k & bit).length}/3
            </span>
          ) : null}
          {hud.siege.night ? (
            <span className={`${styles.chip} ${styles.pillNight}`} title={t("hud.siege")}>
              🌙 {hud.siege.wave}/{hud.siege.total}
              {hud.siege.left > 0 ? ` · 🐺${hud.siege.left}` : ""}
            </span>
          ) : null}
          <button type="button" data-tut="bag" className={`${styles.chip} ${styles.chipBtn} ${styles.bagBtn} ${hud.carried >= hud.cap ? styles.pillFull : ""}`} title={t("hud.backpack")} aria-label={t("hud.backpack")} aria-expanded={bagOpen} onClick={() => { playSfx("tap"); setBagOpen((v) => !v); setBagCode(null); setBagAsk(false); }}>
            <span aria-hidden>🎒</span> {hud.carried}/{hud.cap}
          </button>
          {testMode || training ? null : (
            <button type="button" data-tut="shop" className={styles.hudBtn} title={t("shop.title")} data-label={t("hud.short.shop")} aria-label={t("shop.title")} aria-expanded={shopOpen} onClick={() => { playSfx("tap"); setShopOpen((v) => !v); setBagOpen(false); setChatOpen(false); }}>
              <span aria-hidden>🛍️</span>
            </button>
          )}
          {testMode || training ? null : (
            <button type="button" className={styles.hudBtn} title={t("ach.title")} data-label={t("ach.title")} aria-label={t("ach.title")} aria-expanded={achOpen} onClick={() => { playSfx("tap"); setAchOpen((v) => !v); setBagOpen(false); setChatOpen(false); }}>
              <span aria-hidden>🏆</span>
            </button>
          )}
          <button type="button" data-tut="chat" className={`${styles.hudBtn} ${styles.chatToggle}`} title={t("chat.open")} data-label={t("hud.short.chat")} aria-label={t("chat.open")} aria-expanded={chatOpen} onClick={() => { playSfx("tap"); setChatOpen((v) => !v); setBagOpen(false); }}>
            <span aria-hidden>💬</span>
            {!chatOpen && hud.chatOther > chatSeen ? <i className={styles.chatDot} aria-label={t("chat.unread", { n: hud.chatOther - chatSeen })}>{Math.min(9, hud.chatOther - chatSeen)}</i> : null}
          </button>
          {hud.chapter >= 31 && hud.chapter <= campaign.end ? (
            <button type="button" data-tut="expedition" className={styles.hudBtn} title={t("expedition.title")} data-label={t("hud.short.map")} aria-label={t("expedition.title")} aria-expanded={exOpen} onClick={() => setExOpen((v) => !v)}>
              <span aria-hidden>🧭</span>
            </button>
          ) : null}
          <button type="button" data-tut="help" className={styles.hudBtn} onClick={() => setTutBook(true)} data-label={TUT.short[lang]} aria-label={TUT.book[lang]} title={TUT.book[lang]}>
            <span aria-hidden>🎓</span>
          </button>
          {training ? null : <button type="button" data-tut="book" className={styles.hudBtn} onClick={openChapters} data-label={t("hud.short.book")} aria-label={t("chapters.open")}>
            <BookOpen size={17} />
          </button>}
          <div ref={setWinterSide} style={{ display: "contents" }} />
        </div>
      </div>
      {!bare && dialogQueue.length === 0 && !done && !hud.finale && !hud.isle?.storm && !film && !lessonOn ? <TutorialPanel api={tut} lang={lang} into={feed} top={panelSite !== null || bagOpen || shopOpen || chatOpen || stash !== null || !!hud.ship?.helming} /> : null}
      {lessonOn && !bare && !tutBook ? <LessonDialog api={tut} lang={lang} talk={lessonTalk} compact={panelSite !== null || bagOpen || shopOpen || chatOpen || stash !== null} low={bagOpen} folded={lessonFolded} onFold={setLessonFolded} boxRef={lessonBox} /> : null}
      {tutBook ? <TutorialBook api={tut} lang={lang} onClose={() => setTutBook(false)} onIntro={() => { setTutBook(false); setIntroFilm("again"); }} /> : null}
      {film ? <IntroCinematic lang={lang} skin={skinRef.current} finish={newcomer ? "lesson" : introFilm === "created" ? "play" : "close"} onDone={() => setIntroFilm("watched")} /> : null}
      {testMode ? <TutorialTester api={tut} lang={lang} /> : null}
      {diagnostics ? <pre ref={diagnosticsRef} className={styles.performance} /> : null}
      {campOpen && hud.campNear && worldRef.current ? <KingdomCampPanel world={worldRef.current} campId={hud.campNear} onAct={campAct} onClose={() => setCampOpen(false)} /> : null}
      <WinterHud client={clientRef} world={worldRef} side={winterSide} ctx={winterCtx} />
      {hud.finale ? <KingdomFinale getWorld={getWorld} t={t} /> : null}
      {exOpen && hud.chapter >= 31 ? <KingdomExpedition getWorld={getWorld} onAct={onExpAct} onClose={closeExp} onOpenMap={() => { closeExp(); openChapters(); }} onRestart={(scope) => setRestartUi({ step: "confirm", scope })} /> : null}
      {henOpen && hud.henNear && worldRef.current ? (
        <KingdomHenPanel world={worldRef.current} onGive={(res, n) => clientRef.current?.henGive(res, n)} onFix={(id) => clientRef.current?.henFix(id)} onStart={() => clientRef.current?.henStart()} onClose={() => setHenOpen(false)} />
      ) : null}
      {panelSite !== null && worldRef.current && hud.near === panelSite ? <KingdomPanel world={worldRef.current} site={panelSite} onUse={onUse} stash={stashApi} onTrade={onTrade} onClose={() => setPanelSite(null)} onNeckBell={(on) => neckBell("wear", on)} onHelper={(order, amount) => clientRef.current?.helper(order, amount)} /> : null}

      {stash !== null && panelSite === null ? <KingdomStashHost getWorld={getWorld} kind={stash === "cart" ? "cart" : "chest"} chestId={stash === "cart" ? 0 : stash} api={stashApi} emoji={RES_EMOJI} onClose={() => setStash(null)} /> : null}

      {helperOpen && worldRef.current?.helper ? (
        <div className={styles.panel} role="dialog" aria-label={t("helper.name")} onPointerDown={(e) => e.stopPropagation()}>
          <div className={styles.chatHead}>
            <b>{t("buildings.helperhouse")}</b>
            <button type="button" aria-label={t("close")} onClick={() => setHelperOpen(false)}>
              ✕
            </button>
          </div>
          <KingdomHelper helper={worldRef.current.helper} forge={!!worldRef.current.sites[FORGE_SITE]?.built} onOrder={(order, amount) => clientRef.current?.helper(order, amount)} />
        </div>
      ) : null}

      <div className={`${styles.dock} ${panelUp ? styles.dockPanel : ""} ${chatOpen ? styles.dockChat : ""}`} data-pad-dock data-kg-zoom>
        {chatOpen ? null : (
          <div className={styles.ctx} data-pad-ctx>
            {hud.helperNear && !helperOpen ? (
              <button type="button" className={styles.ctxBtn} onClick={() => setHelperOpen(true)}>
                🎒 {t("helper.name")}
              </button>
            ) : null}
            {hud.farm.near ? (
              <div className={styles.farmBar} role="group" aria-label={t("farm.tools")}>
                {hud.farm.tool ? (
                  <button
                    type="button"
                    className={`${styles.act} ${styles.farmGo} ${hud.farm.hold ? styles.farmHeld : ""}`}
                    data-pad-skip
                    data-key-skip
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      worldRef.current?.farmHold(true);
                    }}
                    onPointerUp={() => worldRef.current?.farmHold(false)}
                    onPointerCancel={() => worldRef.current?.farmHold(false)}
                    onLostPointerCapture={() => worldRef.current?.farmHold(false)}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <span>{t(`farm.act_${hud.farm.tool}`)}</span>
                  </button>
                ) : null}
                {hud.farm.blocked ? <small className={styles.farmHint}>{t(`farm.blocked_${hud.farm.blocked}`)}</small> : null}
                <CtxMenu
                  id="farm"
                  icon={FARM_TOOLS.find((tl) => tl.id === hud.farm.tool)?.emoji ?? "🌱"}
                  label={hud.farm.tool === 2 ? t(`res.${GARDEN.crop[hud.farm.crop]}`) : hud.farm.tool ? t(`farm.tool_${FARM_TOOLS.find((tl) => tl.id === hud.farm.tool)!.key}`) : t("ctx.garden")}
                >
                  {FARM_TOOLS.filter((tl) => (tl.id === 1 ? hud.farm.gt & 1 : tl.id === 3 ? hud.farm.gt & 2 : true)).flatMap((tl) =>
                    tl.id === 2
                      ? (hud.farm.herbs ? [1, 2, 3, GARDEN.herbCrop] : [1, 2, 3]).map((crop) => (
                          <button
                            key={`seed${crop}`}
                            type="button"
                            className={styles.act}
                            onClick={() => {
                              const w = worldRef.current;
                              if (!w) return;
                              playSfx("tap");
                              stowBall();
                              w.farm.crop = crop;
                              if (w.farm.tool !== 2) w.farmEquip(2);
                            }}
                          >
                            <span aria-hidden>{RES_EMOJI[GARDEN.crop[crop]]}</span>
                            <span>{`${t("ctx.plant", { name: t(`res.${GARDEN.crop[crop]}`) })} · ${hud.farm.seeds}`}</span>
                          </button>
                        ))
                      : [
                          <button
                            key={tl.id}
                            type="button"
                            className={styles.act}
                            onClick={() => {
                              const w = worldRef.current;
                              if (!w) return;
                              playSfx("tap");
                              stowBall();
                              if (w.farm.tool !== tl.id) w.farmEquip(tl.id);
                            }}
                          >
                            <span aria-hidden>{tl.emoji}</span>
                            <span>{`${t(`farm.tool_${tl.key}`)}${tl.id === 3 ? ` · ${hud.farm.water}` : ""}`}</span>
                          </button>,
                        ],
                  )}
                  {hud.farm.tool ? (
                    <button type="button" className={styles.act} onClick={() => { const w = worldRef.current; if (w?.farm.tool) w.farmEquip(w.farm.tool); }}>
                      <span>{t("ctx.empty")}</span>
                    </button>
                  ) : null}
                </CtxMenu>
              </div>
            ) : null}
            {hud.near >= 0 && panelSite === null ? (
              <button type="button" data-tut="panel" data-site={hud.near} className={styles.act} onPointerDown={(e) => { e.stopPropagation(); setPanelSite(hud.near); }} aria-label={t("panel.open", { name: t(`buildings.${SITES[hud.near].type}`) })}>
                <Hand size={16} />
                <span>{t(`buildings.${SITES[hud.near].type}`)}</span>
              </button>
            ) : null}
            {hud.henNear && !henOpen ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); setHenOpen(true); setPanelSite(null); setCampOpen(false); }} aria-label={t("hen.open")}>
                <span aria-hidden>👑</span>
                <span>{t("hen.open")}</span>
              </button>
            ) : null}
            {hud.fixNear >= 0 ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.henFix(hud.fixNear); }}>
                <span aria-hidden>🔨</span>
                <span>{t("hen.fixBtn", { name: t(`hen.repair.${hud.fixNear}`) })}</span>
              </button>
            ) : null}
            <CtxGroup id="ancient" icon="🗿" label={t("ctx.ancient")}>
            {hud.ancient.map((a) => (
              <button
                key={`${a.op}${a.arg}`}
                type="button"
                className={styles.act}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  ancientOpRef.current = { op: a.op, at: performance.now() };
                  clientRef.current?.ancient(a.op, a.op === "place" || a.op === "decipher" || a.op === "open" ? undefined : a.arg);
                }}
              >
                <span aria-hidden>{ANCIENT_ICON[a.op] ?? "🗿"}</span>
                <span>{t(`ancient.act.${a.op}`)}</span>
              </button>
            ))}
            </CtxGroup>
            {hud.guardsLeft > 0 ? <span className={`${styles.act} ${styles.actInfo}`}>🗿 {t("ancient.guards", { n: hud.guardsLeft })}</span> : null}
            {hud.henDef.state === 2 ? <span className={`${styles.act} ${styles.actInfo}`}>🛡️ {t("hen.banner", { n: hud.henDef.wave, total: hud.henDef.total, left: hud.henDef.left })}</span> : null}
            {hud.ship ? <KingdomHelmBar ship={hud.ship} t={t} onShip={onShip} onPass={() => say(t("ship.passed"))} labels={helmLesson} /> : null}
            {hud.diveBtns.length > 0 ? <KingdomDiveBar actions={hud.diveBtns} winch={hud.winch} spears={hud.spears} flames={hud.flames} solo={hud.bogSolo} t={t} onAct={onSea} /> : null}
            {hud.dinghy.length > 0 && !hud.ship?.helming ? <KingdomDinghyBar actions={hud.dinghy} t={t} onAct={onShip} /> : null}
            {hud.voyage && !hud.ship?.helming ? <KingdomVoyageBar voyage={hud.voyage} t={t} onAct={onExpAct} /> : null}
            {hud.bell?.ready ? (
              <button type="button" className={styles.act}
                onPointerDown={e => e.stopPropagation()} onClick={() => clientRef.current?.use(TOWNHALL_SITE, "bell")}>
                <span aria-hidden>🔔</span>
                <span>{t("bell.ring")}</span>
              </button>
            ) : null}
            <FunActions fun={hud.fun} client={clientRef} world={worldRef} mark={markFun} />
            <div ref={setWinterCtx} style={{ display: "contents" }} />
            {hud.bench?.placement ? (
              <>
                <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()} onClick={() => {
                  const w = worldRef.current;
                  const p = w?.benchPlacement;
                  if (w && p) w.benchPlacement = { ...p, rotation: (p.rotation + 1) % 4 };
                }}>{t("bench.rotate")}</button>
                <button type="button" data-key-confirm className={styles.act} onPointerDown={e => e.stopPropagation()} onClick={() => {
                  const p = worldRef.current?.benchPlacement;
                  if (p) clientRef.current?.camp(p.id ? "benchMove" : "benchBuild", p.id, p.rotation);
                }}>{hud.bench.placement.id ? t("bench.place") : t("bench.placeCost", { n: BENCH.cost })}</button>
                <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()} onClick={() => {
                  const w = worldRef.current;
                  if (w) w.benchPlacement = null;
                }}>{t("bench.cancel")}</button>
              </>
            ) : hud.bench?.seated ? (
              <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()}
                onClick={() => clientRef.current?.camp("benchStand")}>{t("bench.stand")}</button>
            ) : hud.bench?.near ? (
              <CtxGroup id="bench" icon="🪑" label={t("ctx.bench")}>
                <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()}
                  onClick={() => clientRef.current?.camp("benchSit", hud.bench?.near)}>{t("bench.sit")}</button>
                {hud.bench.free ? (
                    <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()}
                      onClick={() => startBenchPlacement(hud.bench!.near)}>{t("bench.move")}</button>
                ) : null}
                {hud.bench.free ? (
                    <button type="button" className={styles.act} onPointerDown={e => e.stopPropagation()}
                      onClick={() => clientRef.current?.camp("benchRemove", hud.bench?.near)}>{t("bench.remove")}</button>
                ) : null}
              </CtxGroup>
            ) : null}
            {hud.campNear && !campOpen ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); setCampOpen(true); setPanelSite(null); }} aria-label={t("camp.open")}>
                <span aria-hidden>🔥</span>
                <span>{t("camp.title")}</span>
              </button>
            ) : null}
            {hud.freeBtn ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.freeCells(); }}>
                <span aria-hidden>{hud.freeMode === 2 ? "🚪" : "🔓"}</span>
                <span>{t(hud.freeMode === 2 ? "hud.openGate" : "hud.freeCells")}</span>
              </button>
            ) : null}
            {hud.gate.near && !(hud.gate.f & 1) ? (
              <div className={styles.gatePanel} role="status" aria-live="polite" onPointerDown={(e) => e.stopPropagation()}>
                <strong>{t("secret.title")}</strong>
                <span className={styles.gateKeys} aria-label={t("secret.progress", { n: [1, 2, 4].filter((b) => hud.gate.k & b).length })}>
                  {[1, 2, 4].map((b) => (
                    <i key={b} className={`${hud.gate.i & b ? styles.keyIn : hud.gate.k & b ? styles.keyHave : ""}`} aria-hidden>
                      💎
                    </i>
                  ))}
                  <b>{t("secret.progress", { n: [1, 2, 4].filter((b) => hud.gate.k & b).length })}</b>
                </span>
                <small>{hud.gate.f & 2 || hud.gate.k ? t("secret.firstText") : t("secret.hint")}</small>
              </div>
            ) : null}
            {hud.gate.btn ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.secretGate(hud.gate.btn === "put" ? "put" : "look"); }}>
                <span aria-hidden>{hud.gate.btn === "put" ? "🗝️" : "🔍"}</span>
                <span>{t(hud.gate.btn === "put" ? "secret.put" : "secret.look")}</span>
              </button>
            ) : null}
            {hud.zoneBtn && !(hud.isle && hud.isle.work !== null && hud.zoneBtn.point === hud.isle.goal) ? (
              <button
                type="button"
                className={styles.act}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const z = hud.zoneBtn;
                  if (!z) return;
                  if (z.kind === "enter") clientRef.current?.zoneEnter(z.zone);
                  else if (z.kind === "exit") clientRef.current?.zoneExit();
                  else clientRef.current?.zoneInspect(z.point);
                }}
              >
                <span aria-hidden>{hud.zoneBtn.kind === "inspect" ? "🔍" : hud.zoneBtn.kind === "enter" ? "⛏️" : "🚪"}</span>
                <span>{t(hud.zoneBtn.zone === ISLE.zone && hud.zoneBtn.kind === "inspect" ? `interior.isle.act.${hud.zoneBtn.point === 17 ? "leverDoor" : INTERIORS[ISLE.zone].points[hud.zoneBtn.point].kind}` : hud.zoneBtn.zone === 2 && hud.zoneBtn.kind === "enter" ? "hud.zone.sanctumEnter" : hud.zoneBtn.zone === 1 && hud.zoneBtn.kind === "enter" ? "hud.zone.templeEnter" :
                  hud.zoneBtn.point >= 19 && hud.zoneBtn.point <= 21 ? "hud.zone.ward" :
                  hud.zoneBtn.point === 22 ? "hud.zone.crown" :
                  hud.zoneBtn.point === 23 ? "hud.zone.armor" : `hud.zone.${hud.zoneBtn.kind}`)}</span>
              </button>
            ) : null}
            {hud.ferryBtn ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.ferry(); }}>
                <span aria-hidden>🐑</span>
                <span>{t(hud.ferryBtn === 1 ? "hud.ferryLoad" : "hud.ferryUnload")}</span>
              </button>
            ) : null}
            {hud.shearId ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.shear(hud.shearId); }}>
                <span aria-hidden>✂️</span>
                <span>{t("hud.shear")}</span>
              </button>
            ) : null}
            {hud.passengers > 0 ? <span className={`${styles.act} ${styles.actInfo}`}>⛵ {t("hud.passengers", { n: hud.passengers, max: 6 })}</span> : null}
            {hud.boatBtn ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.board(); }}>
                <span aria-hidden>⛵</span>
                <span>{t(hud.boatBtn === 1 ? "hud.board" : "hud.leaveBoat")}</span>
              </button>
            ) : null}
            {hud.fishBtn && !hud.ship?.helming ? (
              <button type="button" className={`${styles.act} ${hud.fishBtn === 3 ? styles.fishBite : ""}`} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.fish(); }}>
                <span aria-hidden>🎣</span>
                <span>{t(hud.fishBtn === 1 ? "hud.fishCast" : hud.fishBtn === 2 ? "hud.fishWait" : "hud.fishHook")}</span>
              </button>
            ) : null}
            {hud.cart ? (
              <CtxGroup id="cart" icon="🛒" label={t("ctx.cart")}>
                {hud.cart.carrying ? null : (
                  <button type="button" className={styles.act} onClick={() => clientRef.current?.cart("seat")}>
                    {t(`cart.${hud.cart.seat}`)}
                  </button>
                )}
                {hud.cart.role && !hud.cart.carrying ? (
                  <button type="button" className={styles.act} onClick={() => hud.cart?.role && clientRef.current?.cart(hud.cart.role)}>
                    {t(`cart.${hud.cart.role}`)}
                  </button>
                ) : null}
                <button type="button" className={styles.act} aria-expanded={stash === "cart"} onClick={() => { playSfx("tap"); setPanelSite(null); setStash((v) => (v === "cart" ? null : "cart")); }}>
                  🧺 {t("cart.open")}
                </button>
                {hud.cart.forge && hud.cart.level < CART_MAX_LEVEL ? (
                  <button type="button" className={styles.act} onClick={() => { playSfx("tap"); setPanelSite(null); setStash("cart"); }}>
                    ⚒️ {t("cart.upgrade")}
                  </button>
                ) : null}
                {hud.cart.pack ? <button type="button" className={styles.act} onClick={() => clientRef.current?.cart("pack")}>{t("cart.pack")}</button> : null}
                {hud.cart.unload ? <button type="button" className={styles.act} onClick={() => onUse(SITE_STORAGE, "c-")}>{t("cart.unload")}</button> : null}
                <span className={`${styles.act} ${styles.actInfo}`}>{t("cart.cargo", { n: hud.cart.cargo, max: hud.cart.cap })} · {t("cart.level", { n: hud.cart.level })}</span>
              </CtxGroup>
            ) : null}
            <CtxGroup id="chest" icon="🧰" label={t("ctx.chest")}>
            {hud.chest.open && typeof stash !== "number" ? (
              <button type="button" className={styles.act} onClick={() => { playSfx("tap"); setPanelSite(null); setStash(hud.chest.near); }}>
                {t("chest.open")}
              </button>
            ) : null}
            {hud.chest.pick ? (
              <button type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.chest(["pick", hud.chest.near]); }}>
                {t("chest.pick")}
              </button>
            ) : null}
            {hud.chest.place
              ? hud.chest.carried.map((id, i) => (
                  <button key={id} type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); clientRef.current?.chest(["place", id]); }}>
                    {hud.chest.carried.length > 1 ? t("chest.placeN", { n: i + 1 }) : t("chest.place")}
                  </button>
                ))
              : null}
            </CtxGroup>
            {hud.gather ? (
              <button
                type="button"
                className={styles.act}
                data-pad-skip
                data-pad-key="gather"
                onPointerDown={(e) => { e.stopPropagation(); startGather(); }}
                onPointerUp={stopGather}
                onPointerLeave={stopGather}
                onPointerCancel={stopGather}
              >
                <Pickaxe size={15} /> <span>{t("hud.gather")}</span>
              </button>
            ) : null}
            {hud.fruit && hud.hp < 10 && hud.hp > 0 ? (
              <button type="button" data-tut="eat" data-key-skip className={`${styles.act} ${styles.actEat}`} onPointerDown={(e) => { e.stopPropagation(); onEat(hud.fruit); }} aria-label={t(MEDICINE_HEAL[hud.fruit] ? "bag.use" : "hud.eat")}>
                <span aria-hidden>{RES_EMOJI[hud.fruit]}</span>
                <b>×{hud.fruitN}</b>
              </button>
            ) : null}
          </div>
        )}
        <div className={styles.combat}>
          {hud.hasBow || hud.hasShield || hud.wings.show ? (
            <div className={styles.gearCol} data-pad-ctx data-key-skip onPointerDown={(e) => e.stopPropagation()}>
              {hud.wings.show ? (
                <button
                  type="button"
                  className={`${styles.gearBtn} ${styles.wingBtn} ${hud.wings.flying ? styles.wingFly : hud.wings.cd > 0 || !hud.wings.can ? styles.wingCd : styles.wingReady}`}
                  aria-pressed={hud.wings.flying}
                  aria-label={t(hud.wings.flying ? "hud.wingsLand" : hud.wings.cd > 0 ? "hud.wingsCd" : "hud.wingsFly")}
                  title={t(hud.wings.flying ? "hud.wingsLand" : hud.wings.cd > 0 ? "hud.wingsCd" : "hud.wingsFly")}
                  onClick={toggleWings}
                  data-tut="wings"
                >
                  <svg className={styles.wingRing} viewBox="0 0 44 44" aria-hidden>
                    <circle className={styles.wingTrack} cx="22" cy="22" r="20" />
                    <circle
                      className={styles.wingArc}
                      cx="22"
                      cy="22"
                      r="20"
                      pathLength="100"
                      strokeDasharray="100"
                      strokeDashoffset={100 - (hud.wings.flying ? (hud.wings.fly / WING_MAX) * 100 : hud.wings.cd > 0 ? (1 - hud.wings.cd / WING_CD) * 100 : 100)}
                    />
                  </svg>
                  <WingIcon />
                  {hud.wings.flying || hud.wings.cd > 0 ? <i>{Math.ceil((hud.wings.flying ? hud.wings.fly : hud.wings.cd) / 1000)}</i> : null}
                </button>
              ) : null}
              {hud.hasShield ? (
                <button type="button" data-pad-dup className={`${styles.gearBtn} ${hud.guard ? styles.gearOn : ""}`} aria-pressed={hud.guard} aria-label={t(hud.guard ? "hud.shieldDown" : "hud.shield")} title={t(hud.guard ? "hud.shieldDown" : "hud.shield")} onClick={toggleGuard}>
                  <Shield size={20} />
                </button>
              ) : null}
              {hud.hasBow ? (
                <button type="button" className={styles.gearBtn} aria-label={t(hud.weapon === 1 ? "hud.weaponSword" : "hud.weaponBow")} title={t(hud.weapon === 1 ? "hud.weaponSword" : "hud.weaponBow")} onClick={pickWeapon}>
                  <span aria-hidden>{hud.weapon === 1 ? "⚔️" : "🏹"}</span>
                  {hud.weapon === 1 ? null : <i>{hud.arrows}</i>}
                </button>
              ) : null}
            </div>
          ) : null}
          <div className={styles.swordCol} data-pad-skip data-pad-touch>
            <button type="button" data-tut="draw" className={styles.sheatheBtn} onPointerDown={(e) => { e.stopPropagation(); toggleSword(); }} aria-pressed={hud.armed} aria-label={hud.armed ? t("hud.sheathe") : t("hud.drawSword")}>
              {hud.armed ? t("hud.sheathe") : t("hud.drawSword")}
            </button>
            <button
              type="button"
              className={styles.swordBtn}
              data-tut="attack"
              onPointerDown={(e) => {
                e.stopPropagation();
                doSwing();
              }}
              aria-label={hud.ball ? t("winter.throw") : hud.weapon === 1 ? t("hud.shoot") : hud.armed ? t("hud.sword") : t("hud.drawSword")}
            >
              {hud.ball ? <span className={styles.bowIcon} aria-hidden>❄<i>{hud.ball}</i></span> : hud.weapon === 1 ? <span className={styles.bowIcon} aria-hidden>🏹<i>{hud.arrows}</i></span> : <Swords size={28} style={hud.armed ? undefined : { opacity: 0.45 }} />}
            </button>
          </div>
        </div>
      </div>

      {chatOpen ? (
        <div className={`${styles.chat} ${talkOpen ? styles.chatTalk : ""}`} style={kb > 0 ? { bottom: kb } : undefined} role="dialog" aria-label={t("chat.title")} onPointerDown={(e) => e.stopPropagation()}>
          <div className={styles.chatHead}>
            <b>{t("chat.title")}</b>
            <button type="button" aria-label={t("chat.close")} onClick={() => { setChatOpen(false); }}>
              ✕
            </button>
          </div>
          <div className={styles.chatLog} aria-live="polite">
            {(worldRef.current?.chat ?? []).length === 0 ? <p className={styles.chatEmpty}>{t("chat.empty")}</p> : null}
            {(worldRef.current?.chat ?? []).map((m, i) => (
              <p key={i} className={m.slot === worldRef.current?.you ? styles.chatMine : undefined}>
                <b>{worldRef.current?.players[m.slot]?.name ?? "?"}</b> {m.text}
              </p>
            ))}
            <div ref={chatEnd} />
          </div>
          {talkOpen ? <KingdomQuickTalk lang={lang} onSend={sendPhrase} onClose={() => setChatOpen(false)} /> : null}
          <form
            className={styles.chatForm}
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
          >
            <input
              ref={chatInput}
              value={chatText}
              maxLength={250}
              enterKeyHint="send"
              autoComplete="off"
              placeholder={t("chat.placeholder")}
              aria-label={t("chat.placeholder")}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setChatOpen(false); }}
            />
            <button type="button" aria-label={t("chat.quick")} title={t("chat.quick")} aria-pressed={talkOpen} onClick={() => setTalk(!talkOpen)}>
              💡
            </button>
            {/* нажатие не забирает фокус у поля: клавиатура на телефоне остаётся открытой */}
            <button type="submit" disabled={!chatText.trim()} aria-label={t("chat.send")} onMouseDown={(e) => e.preventDefault()}>
              ➤
            </button>
          </form>
        </div>
      ) : null}

      {achOpen ? <KingdomAchievements onClose={() => setAchOpen(false)} /> : null}
      {achNew.length > 0 && seaScenes.length === 0 ? <KingdomAchievementCard key={achNew[0].id} id={achNew[0].id} rubies={achNew[0].rubies} onDone={() => setAchNew((q) => q.slice(1))} /> : null}
      {shopOpen && !testMode ? (
        <KingdomShop
          skin={skin}
          onClose={() => setShopOpen(false)}
          onWallet={refreshWallet}
          wingsOn={hud.wings.show}
          onWings={(on) => clientRef.current?.wings(on ? "on" : "off")}
          parrotOn={hud.parrotOn}
          onParrot={(on) => clientRef.current?.parrotWear(on)}
          onChanged={(sk) => {
            if (sk !== undefined) chooseSkin(sk);
            else clientRef.current?.refreshPerks();
          }}
        />
      ) : null}

      {bagOpen ? (() => {
        const rows = STORE_RES.map(({ code }) => ({ code, n: worldRef.current?.carriedOf(code) ?? 0 })).filter((r) => r.n > 0);
        const sel = rows.find((r) => r.code === bagCode) ?? null;
        const n = sel ? Math.max(1, Math.min(sel.n, bagN)) : 1;
        return (
          <div className={styles.bag} data-pad-bag role="dialog" aria-label={t("bag.title")} onPointerDown={(e) => e.stopPropagation()}>
            <div className={styles.bagHead}>
              <b>{t("bag.title")} {hud.carried}/{hud.cap}</b>
              <button type="button" className={styles.iconBtnSm} onClick={() => setBagOpen(false)} aria-label={t("close")}>
                <X size={16} />
              </button>
            </div>
            {rows.length === 0 ? <p className={styles.bagEmpty}>{t("bag.empty")}</p> : null}
            <ul className={styles.bagRows}>
              {rows.map((r) => (
                <li key={r.code}>
                  <button type="button" className={`${styles.bagItem} ${bagCode === r.code ? styles.bagItemOn : ""}`} onClick={() => { setBagCode(bagCode === r.code ? null : r.code); setBagN(1); }}>
                    <span aria-hidden>{RES_EMOJI[r.code]}</span> {t(`res.${r.code}`)} <b>×{r.n}</b>
                  </button>
                </li>
              ))}
            </ul>
            {sel ? (
              <div className={styles.bagActions}>
                <div className={styles.bagStep}>
                  <button type="button" onClick={() => setBagN(Math.max(1, n - 1))} aria-label="-1">−</button>
                  <input type="number" min={1} max={sel.n} value={n} aria-label={t("bag.amount")} onChange={(e) => setBagN(Math.max(1, Math.min(sel.n, Math.floor(Number(e.target.value) || 1))))} />
                  <button type="button" onClick={() => setBagN(Math.min(sel.n, n + 1))} aria-label="+1">+</button>
                </div>
                {FRUIT_HEAL[sel.code] ? <button type="button" onClick={() => onEat(sel.code)}>{t("hud.eat")}</button> : null}
                {MEDICINE_HEAL[sel.code] ? (
                  <>
                    <small>{hud.hp >= 10 ? t("bag.healFull") : t("bag.healInfo", { n: Math.min(MEDICINE_HEAL[sel.code], 10 - hud.hp) })}</small>
                    <button type="button" disabled={hud.hp >= 10 || hud.hp <= 0} onClick={() => onEat(sel.code)}>{t("bag.use")}</button>
                  </>
                ) : null}
                <button type="button" onClick={() => onDrop(sel.code, 1)}>{t("bag.dropOne")}</button>
                <button type="button" onClick={() => { onDrop(sel.code, n); setBagN(1); }}>{t("bag.dropN", { n })}</button>
                <button type="button" onClick={() => { onDrop(sel.code, 0); setBagCode(null); }}>{t("bag.dropAll")}</button>
              </div>
            ) : null}
            {rows.length > 0 ? (
              bagAsk ? (
                <div className={styles.bagAsk}>
                  <span>{t("bag.clearAsk")}</span>
                  <button type="button" onClick={() => setBagAsk(false)}>{t("bag.cancel")}</button>
                  <button type="button" className={styles.bagDanger} onClick={() => { onDrop("*"); setBagAsk(false); setBagCode(null); }}>{t("bag.clearYes")}</button>
                </div>
              ) : (
                <button type="button" className={styles.bagClear} onClick={() => setBagAsk(true)}>{t("bag.clear")}</button>
              )
            ) : null}
          </div>
        );
      })() : null}


      {!finale && done ? renderDone(done) : null}
      {!testMode && !finale && !done && newBlock !== null ? renderNewBlock() : null}
      {restartUi ? renderRestart() : null}
      {arrivalDue && !finale ? (
        <RescueCinematic part="arrival" skins={skins} lang={lang} caption={t("cine.rescue")} next={t("storyDialog.next")} onDone={() => setArrivalDue(false)} />
      ) : purifyDue && !finale ? (
        <PurifyCinematic skins={skins} lang={lang} caption={t("cine.purify")} next={t("storyDialog.next")} onDone={() => setPurifyDue(false)} />
      ) : songDue && !finale ? (
        <SongCinematic skins={skins} lang={lang} caption={t("cine.song")} next={t("storyDialog.next")} onDone={() => setSongDue(false)} />
      ) : liberationDue && !finale ? (
        <LiberationCinematic skins={skins} lang={lang} caption={t("cine.liberation")} next={t("storyDialog.next")} onDone={() => setLiberationDue(false)} />
      ) : seaScenes.length > 0 && !finale ? (
        <SeaCinematic key={seaScenes[0]} scene={seaScenes[0]} skins={skins} lang={lang} caption={t(`cine.${seaScenes[0]}`)} next={t("storyDialog.next")} onDone={() => setSeaScenes((q) => q.slice(1))} />
      ) : null}
      {!finale && !done && !arrivalDue && !purifyDue && !liberationDue && !songDue && seaScenes.length === 0 && dialogQueue.length > 0 ? (
        !mapSeen && DIALOGS.find((d) => d.id === dialogQueue[0])?.key === "ancientFinale" ? (
          <AncientMapCinematic lang={lang} caption={t("done.artifacts")} next={t("storyDialog.next")} onDone={() => setMapSeen(true)} />
        ) : !rescueSeen && DIALOGS.find((d) => d.id === dialogQueue[0])?.key === "isleRescue" ? (
          <RescueCinematic part="signal" skins={skins} lang={lang} caption={t("cine.rescue")} next={t("storyDialog.next")} onDone={() => setRescueSeen(true)} />
        ) : (
          renderStory(dialogQueue[0])
        )
      ) : null}
      {screen === "world" && news.length === 0 && !training && !film && replayOf === null && !testModeRef.current && !(hud.invite && !inviteLater) && !finale && !done && !arrivalDue && !purifyDue && !liberationDue && !songDue && newBlock === null && seaScenes.length === 0 && dialogQueue.length === 0 ? <KingdomNewChapters /> : null}
      {screen === "world" && hud.invite && !inviteLater && !finale && !done && !arrivalDue && !purifyDue && !liberationDue && !songDue && newBlock === null && seaScenes.length === 0 && dialogQueue.length === 0 ? renderInvite() : null}
      {finale ? (
        <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("finale.title")}>
          <div className={`${styles.modal} ${styles.finale}`}>
            <div className={styles.modalGlow} aria-hidden />
            <p className={styles.modalEyebrow}>{t("finale.title")}</p>
            <ul className={styles.finaleLines}>
              {(["king", "hero", "villager", "hero", "villager", "king", "villager", "hero"] as const).map((who, i) => (
                <li key={i} className={styles[`finale_${who}`]}>
                  <b>{t(`finale.who.${who}`)}</b>
                  <span>{t(`finale.l${i + 1}`)}</span>
                </li>
              ))}
            </ul>
            <button type="button" className={styles.primary} onClick={() => setFinale(false)}>
              {t("finale.continue")}
            </button>
          </div>
        </div>
      ) : null}

      {!link ? <div className={styles.reconnect}>{t("reconnecting")}</div> : null}
      {inscription ? (
        <div key={inscription.id} className={styles.inscription} data-pad-passive role="dialog" aria-label={inscription.title} onPointerDown={() => setInscription(null)}>
          <div className={styles.inscriptionTitle}>{inscription.title}</div>
          <div>{inscription.text}</div>
        </div>
      ) : null}
      <RadialMenu open={padRadial.open || !!keyWheel} at={keyWheel?.at ?? padRadial.at} items={keyWheel?.items ?? radialItems} hint={t("pad.radial.title")} />
      {!chatOpen && !bare ? <KeyPrompt tick={hud} ship={hud.ship} voyage={hud.voyage} /> : null}
      {!chatOpen && !bare && !training ? <QuickSlots state={slotState} onUse={(n) => slotUse(controlPrefs().slots[n])} /> : null}
      {pause ? (
        <PauseMenu
          initial={pause}
          settings={(tab) => renderSettings(false, tab)}
          extra={pauseExtra}
          onClose={() => setPause(null)}
          onFullscreen={toggleFullscreen}
          onLobby={closeThen(leave)}
          onExit={closeThen(() => {
            leave();
            onClose();
          })}
        />
      ) : null}
      {testMode && screen === "world" ? <KingdomTesterPanel getClient={getClient} getWorld={getWorld} skins={skins} open={testerOpen} setOpen={setTesterOpen} /> : null}
      {bug ? <KingdomBugReport shot={bug.shot} code={roomCodeRef.current} onClose={() => setBug(null)} onSent={() => { setBug(null); say(t("bugs.sent")); }} /> : null}
      {toast && toastUp ? (
        <div key={toast.id} className={`${styles.toast} ${styles.toastTop}`} role="status">
          {toast.text}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className={styles.overlay} data-kg-root data-lesson={lessonMode}>
      <CtxMenus>
      <PadLayer context={padContext} say={say} />
      {phase === "playing" ? world : null}
      {/* отправка приглашения в чат прямо из игры; остальные окна живут в лобби */}
      {screen === "world" && dialog?.kind === "share" ? renderDialog(dialog) : null}
      {screen === "lobby" ? lobby : null}
      {screen === "chapters" ? chapters : null}
      </CtxMenus>
    </div>
  );
}
