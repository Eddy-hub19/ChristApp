"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronUp, Lock, Map as MapIcon, Navigation, RotateCcw, Trophy } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import SkinPreview from "../kingdomSkins";
import { QUALITY, readGraphics } from "../kingdomGraphics";
import { CHAPTERS, LAIRS, SECRET, SITES, territoriesOfChapter, type GoalDef } from "../kingdomMap";
import { safeGoalLabel } from "../kingdomSpoilers";
import { centerOn, fitZoom, MAX_ZOOM, minZoomFor, startZoomFor, toScreen, type Camera, type View } from "./campaignCamera";
import { cameraOf, CHAPTER_PLACES, iso, MAP_NODES, nodeOf, placeOf, sceneBounds, territoryAtG, WORLD_BOUNDS, worldBounds, type Pt, type SceneId } from "./campaignConfig";
import { landOfChapter, landSpot, mapSpot, NEW_FROM, visibleLands } from "./campaignLands";
import { siteLevels, type CampaignSnapshot } from "./campaignData";
import { BUILD_KINDS, secretKeyCount, secretNodeState, campaignFinished, nodeState, normChapter, WIN_KINDS, type NodeState } from "./campaignProgress";
import { arcBig, arcKey, arcChapters, arcDoneCount, arcOf, arcSize, arcState, arcsDone, arcsTotal, subLabel, subsDone, subsTotal, visibleArcs, type Arc } from "./campaignArcs";
import { chapterDefOf, nodeOfChapter, useBlockAssets, viewForEnd, DEFAULT_VIEW, type CampaignView } from "./campaignBlocks";
import { useKingdomRewards } from "../useKingdomRewards";
import { pointAlong, routeBetween } from "./campaignRoute";
import { seedOf } from "./campaignScene";
import { CampaignWorldRenderer, OPEN_SEA } from "./campaignWorldRenderer";
import { useCampaignCamera } from "./useCampaignCamera";
import KingdomChapterTime, { useDuration } from "./KingdomChapterTime";
import { arcRun, type ChapterTimes } from "./campaignTimes";
import styles from "./KingdomCampaignMap.module.scss";
import { winterBit } from "../winter/config";

export interface CampaignRoom {
  code: string;
  name: string;
  chapter: number;
  mode: "solo" | "coop";
  partner: string | null;
}

export interface CampaignMapProps {
  /** Номер текущей главы выбранного королевства (CAMPAIGN_DONE = кампания пройдена). */
  current: number;
  /** Что сервер открыл в кампании (блоки, последняя доступная глава). Нет у старого сервера: только блок 1. */
  campaign?: CampaignView;
  mode: "solo" | "coop";
  partnerName: string | null;
  mySkin: number;
  /** null: облик напарника неизвестен (например, из лобби) - рисуем стандартную овечку. */
  partnerSkin: number | null;
  /** Живой прогресс заданий текущей главы; есть только внутри игры. */
  goalProgress?: readonly { have: number; need: number; done: boolean }[] | null;
  /** Настоящее сохранение королевства: здания и уровни, жители, противники, награды. Нет у очень старых ответов сервера. */
  snapshot?: CampaignSnapshot | null;
  /** Маска зимнего сезона и этап ели: зимой карта заснежена. */
  winter?: number;
  winterTree?: number;
  goalLabel: (g: GoalDef) => string;
  /** Время и даты глав с сервера. */
  times?: ChapterTimes;
  /** Ключ localStorage для анимации «глава пройдена → дорога золотится, туман рассеивается». */
  seenKey?: string;
  /** Список королевств для компактного выбора (из лобби, если их несколько). */
  rooms?: readonly CampaignRoom[];
  roomCode?: string;
  onSelectRoom?: (code: string) => void;
  /** Глава, панель которой открыта сразу (глубокая ссылка, стенд). */
  initialSel?: number;
  /** Сцена, открытая сразу (стенд). */
  initialScene?: SceneId;
  /** Только внутри игры: начать этап заново (подтверждение и запрос партнёру показывает игра). */
  onRestart?: (scope: "c" | "b") => void;
  /** Пройти пройденную главу ещё раз (без наград). */
  onReplay?: (chapter: number) => void;
  /** Где сейчас стоят овечки (внутри игры); без него берётся из snapshot.people. */
  getPeople?: () => CampaignSnapshot["people"];
  onContinue: () => void;
  onClose: () => void;
}

function usePrefersReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const upd = () => setR(m.matches);
    upd();
    m.addEventListener("change", upd);
    return () => m.removeEventListener("change", upd);
  }, []);
  return r;
}

const readSeen = (key?: string) => {
  try {
    const v = key ? Number(localStorage.getItem(key)) : 0;
    return Number.isFinite(v) && v >= 1 ? v : 0;
  } catch {
    return 0;
  }
};
const writeSeen = (key: string | undefined, v: number) => {
  try {
    if (key) localStorage.setItem(key, String(v));
  } catch {}
};

/** Масштаб при открытии: глобальная карта вокруг текущей главы, острова уже узнаваемы. */
const OPEN_ZOOM = 0.34;
const SHEEP_STEP_MS = 1500;

/** Кадр подземной сцены: у места сражения (если оно есть), крупнее, чем «вся сцена»; остальное доступно перетаскиванием. */
function sceneCamera(v: View, scene: SceneId): Camera {
  const b = sceneBounds(scene);
  const boss = CHAPTER_PLACES.find((p) => p.boss?.scene === scene)?.boss;
  const z = Math.min(MAX_ZOOM, Math.max(fitZoom(v, b) * 1.05, 0.62));
  const f = boss ? iso(boss.at[0], boss.at[1]) : { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  return centerOn(v, f.x, f.y, z, 0.45);
}

/** Цели про освобождение жителей: показываем в панели пройденной главы. */
const isFreedGoal = (g: GoalDef) => g.kind === "curefree" || (g.kind === "stat" && (g.key === "freed" || g.key === "homed"));

export default function KingdomCampaignMap(props: CampaignMapProps) {
  const rewards = useKingdomRewards();
  const { current, campaign = DEFAULT_VIEW, mode, partnerName, mySkin, partnerSkin, goalProgress, snapshot, winter, winterTree, goalLabel, seenKey, rooms, roomCode, onSelectRoom, initialSel, initialScene, onRestart, onReplay, getPeople, onContinue, onClose, times = {} } = props;
  const duration = useDuration();
  const t = useTranslations("kingdom");
  const reduced = usePrefersReducedMotion();
  const top = campaign.end;
  const cur = normChapter(current, top);
  const finished = campaignFinished(cur, top);

  // Показываемый этап: если с прошлого открытия глава завершилась, сначала рисуем старое состояние, затем «открываем» новое.
  const [initial] = useState(() => {
    const seen = readSeen(seenKey);
    return seen >= 1 && seen < cur ? seen : cur;
  });
  const [shown, setShown] = useState(initial);
  // Карта-книга: пока не пройдена десятая глава, известный мир - только родное королевство. Ни островов, ни глав, ни камеры дальше.
  const revealed = shown >= NEW_FROM && top >= NEW_FROM;
  const end = revealed ? top : Math.min(top, NEW_FROM - 1);
  const known = useMemo(() => viewForEnd(end), [end]);
  const assets = useBlockAssets(known); // ресурсы блоков: только видимых, по требованию; подгрузка перерисовывает карту
  const arcs = useMemo(() => visibleArcs(end), [end]);
  // раскрытие показываем один раз на королевство
  const openKey = seenKey ? `${seenKey}.newlands` : undefined;
  const [unopened] = useState(() => !!openKey && !readSeen(openKey));
  /** Идёт раскрытие: значки новых земель ещё не показаны. */
  const [veil, setVeil] = useState(false);
  const [banner, setBanner] = useState(false);
  useEffect(() => {
    if (shown >= cur) {
      writeSeen(seenKey, cur);
      return;
    }
    const id = window.setTimeout(
      () => {
        setShown(cur);
        writeSeen(seenKey, cur);
      },
      reduced ? 0 : 900,
    );
    return () => window.clearTimeout(id);
  }, [shown, cur, seenKey, reduced]);

  // выбрана большая глава (номер), внутри неё раскрыта одна подглава (номер маленькой главы)
  const [sel, setSel] = useState<number | null>(initialSel ? (arcOf(initialSel)?.n ?? null) : null);
  const [sub, setSub] = useState<number | null>(initialSel ?? null);
  const [open, setOpen] = useState(true);
  const [secretSel, setSecretSel] = useState(false);
  const [scene, setScene] = useState<SceneId | null>(initialScene ?? null);
  const [fade, setFade] = useState(false);

  const seed = useMemo(() => snapshot?.seed ?? seedOf(roomCode ?? seenKey), [snapshot, roomCode, seenKey]);
  const secretSt = secretNodeState(snapshot?.sx);
  const secretAt = useMemo(() => iso(SECRET.gate.x, SECRET.gate.y), []);
  const sanctumAt = useMemo(() => iso(SECRET.gate.x + 20, SECRET.gate.y - 150), []);
  const lairAt = useMemo(() => {
    const L = LAIRS.find((l) => l.territory === SECRET.gate.territory) ?? LAIRS[0];
    return iso(L.x, L.y);
  }, []);
  const levels = useMemo(() => siteLevels({ cur: shown, snapshot, live: goalProgress }), [shown, snapshot, goalProgress]);

  // Мир: один canvas, свой цикл кадров. Кадры идут только пока карта открыта и видна; при закрытии всё освобождается.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CampaignWorldRenderer | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const dirty = useRef(true);
  const camState = useRef<() => { cam: Camera; view: View }>(() => ({ cam: { x: 0, y: 0, z: 1 }, view: { w: 0, h: 0 } }));
  const reducedRef = useRef(reduced);
  const touched = useRef(0);
  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const valleyBits = winterBit("look") | winterBit("valley");
  const valley = ((winter ?? 0) & valleyBits) === valleyBits;
  const world = useMemo(() => worldBounds(end, valley), [end, valley]);
  const bounds = useMemo(() => (scene ? sceneBounds(scene) : world), [scene, world]);
  /** Где на карте идёт глава: остров-зона известен сразу, остальное - из мест глав (блок мог ещё не загрузиться). */
  const focusAt = useCallback(
    (chapter: number): { focus: Pt; zoom: number } => {
      const c = Math.min(chapter, end);
      const spot = landSpot(c);
      return spot ? { focus: iso(spot[0], spot[1]), zoom: 0.75 } : cameraOf(c);
    },
    [end],
  );
  const onCamera = useCallback(() => {
    dirty.current = true;
  }, []);

  /** Доля высоты окна, на которой должна оказаться цель кадра, чтобы она была над нижней панелью. */
  const yFracAbove = useCallback(() => {
    const { view } = camState.current();
    const ph = panelRef.current?.getBoundingClientRect().height ?? 0;
    if (view.h <= 0 || ph <= 0) return 0.5;
    return Math.min(0.5, Math.max(0.26, (view.h - ph) / 2 / view.h));
  }, []);

  const initialCamera = useCallback(
    (v: View) => {
      if (scene) return sceneCamera(v, scene);
      // впереди раскрытие новых земель: начинаем с родного королевства целиком
      if (unopened && initial >= NEW_FROM) {
        const home = iso(1500, 1700);
        return centerOn(v, home.x, home.y, startZoomFor(v, WORLD_BOUNDS), 0.5);
      }
      // вход: издалека над текущей территорией, затем камера плавно приближается к ней
      const f = focusAt(initial).focus;
      return centerOn(v, f.x, f.y, Math.max(OPEN_ZOOM * 0.55, startZoomFor(v, WORLD_BOUNDS) * 0.6), 0.45);
    },
    [initial, scene, focusAt, unopened],
  );
  const { viewportRef, worldRef, flyTo, flyToPoint, wasDragging, state: cameraState } = useCampaignCamera({ bounds, reducedMotion: reduced, onSettle: () => {}, initialCamera, onCamera });
  useEffect(() => {
    camState.current = cameraState;
  }, [cameraState]);

  const introDone = useRef(false);
  useEffect(() => {
    if (introDone.current || scene || sel !== null || (unopened && revealed)) return;
    // кадр после того, как камера получила начальное положение
    const id = window.setTimeout(() => {
      const { view } = camState.current();
      if (view.w <= 0 || performance.now() - touched.current < 1000) return;
      introDone.current = true;
      flyToPoint(focusAt(initial).focus, { z: Math.max(OPEN_ZOOM, startZoomFor(view, WORLD_BOUNDS)), yFrac: 0.45, ms: reduced ? 0 : 1100 });
    }, 250);
    return () => window.clearTimeout(id);
  }, [assets, initial, scene, sel, focusAt, flyToPoint, reduced, unopened, revealed]);


  useEffect(() => {
    const cv = canvasRef.current;
    const vp = viewportRef.current;
    if (!cv || !vp) return;
    const r = new CampaignWorldRenderer(cv);
    rendererRef.current = r;
    const mode = readGraphics();
    const q = QUALITY[mode === "auto" ? "balanced" : mode];
    const resize = () => {
      const b = vp.getBoundingClientRect();
      r.resize(b.width, b.height, Math.min(q.dpr, window.devicePixelRatio || 1));
      dirty.current = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(vp);
    resize();
    let raf = 0;
    let last = 0;
    // в покое декор (вода, облака) идёт реже: 30 к/с, на экономном режиме 15. Пока камера движется, canvas рисуется
    // каждый кадр: метки (DOM) двигаются сразу, и отстающий мир выглядел бы рывками
    const idleMs = 1000 / (q === QUALITY.saver ? 15 : 30) - 5; // допуск на шаг rAF (16.7 мс)
    const moveMs = q === QUALITY.saver ? 1000 / q.fps - 1 : 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const since = now - last;
      const idle = !reducedRef.current && since >= idleMs;
      const moving = (dirty.current || r.animating) && since >= moveMs;
      if (!moving && !idle) return;
      last = now;
      dirty.current = false;
      const { cam, view } = camState.current();
      if (view.w > 0) r.draw(cam, now);
    };
    // свёрнутое приложение: цикл полностью остановлен, а не просто пропускает кадры
    const start = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVis = () => {
      if (document.hidden) stop();
      else {
        dirty.current = true;
        start();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    if (!document.hidden) start();
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stop();
      ro.disconnect();
      r.dispose();
      rendererRef.current = null;
    };
  }, [viewportRef]);

  useEffect(() => {
    const q = readGraphics();
    rendererRef.current?.setState({ seed, cur: shown, arcs, snapshot, live: goalProgress, solo: mode === "solo", winter, winterTree, reduced, fx: q === "saver" ? 0 : q === "high" ? 2 : 1 });
    dirty.current = true;
  }, [seed, shown, arcs, snapshot, goalProgress, mode, reduced, winter, winterTree]);

  // смена сцены: камера встаёт на новые границы (мир или подземелье)
  const prevScene = useRef<SceneId | null>(scene);
  useEffect(() => {
    rendererRef.current?.setScene(scene);
    dirty.current = true;
    // повторный запуск эффекта (StrictMode) и первый показ не двигают камеру
    if (prevScene.current === scene) return;
    prevScene.current = scene;
    const { view } = camState.current();
    if (scene) flyTo(sceneCamera(view, scene), 0);
    else {
      const c = focusAt(shown);
      flyTo(centerOn(view, c.focus.x, c.focus.y, c.zoom, yFracAbove()), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const changeScene = useCallback(
    (next: SceneId | null) => {
      if (reduced) {
        setScene(next);
        return;
      }
      setFade(true);
      window.setTimeout(() => {
        setScene(next);
        window.setTimeout(() => setFade(false), 40);
      }, 280);
    },
    [reduced],
  );

  // Раскрытие новых земель: отдаление (родное королевство уходит вправо) -> лист открывается влево -> море, остров, маршрут,
  // маркер -> приближение к новой территории. Если игрок сам двигает карту, камеру больше не трогаем.
  useEffect(() => {
    if (!revealed || !unopened || !openKey || readSeen(openKey)) return;
    const first = visibleLands(top)[0];
    const spot = landSpot(NEW_FROM);
    if (!first || !spot) return;
    if (reduced) {
      writeSeen(openKey, 1);
      return;
    }
    const startedAt = performance.now();
    touched.current = startedAt;
    introDone.current = true;
    setVeil(true);
    rendererRef.current?.startReveal(startedAt);
    const free = () => touched.current <= startedAt;
    const at = (ms: number, fn: () => void) => window.setTimeout(fn, ms);
    const timers = [
      at(100, () => {
        writeSeen(openKey, 1);
        const { view } = camState.current();
        const b = { x0: first.box.x0 - 200, x1: WORLD_BOUNDS.x1, y0: WORLD_BOUNDS.y0, y1: WORLD_BOUNDS.y1 };
        flyTo(centerOn(view, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, fitZoom(view, b), 0.5), 1900);
      }),
      at(4800, () => {
        setVeil(false);
        setBanner(true);
      }),
      at(6000, () => {
        if (free()) flyToPoint(iso(spot[0], spot[1]), { z: 0.6, yFrac: 0.5, ms: 1600 });
      }),
      at(8200, () => setBanner(false)),
    ];
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      rendererRef.current?.stopReveal();
      setVeil(false);
      setBanner(false);
    };
  }, [revealed, unopened, openKey, top, reduced, flyTo, flyToPoint]);

  // овечка идёт по дороге к новой текущей точке; камера следует, если игрок не двигает карту сам
  const sheepRef = useRef<HTMLDivElement | null>(null);
  const walkRaf = useRef(0);
  const lastShown = useRef(shown);
  const placeSheep = useCallback((p: Pt) => {
    const el = sheepRef.current;
    if (el) {
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
    }
  }, []);
  useEffect(() => {
    const from = lastShown.current;
    if (from === shown) return;
    lastShown.current = shown;
    const follow = (p: Pt) => {
      if (performance.now() - touched.current > 4500) flyToPoint(p, { yFrac: yFracAbove(), ms: 900 });
    };
    const last = Math.min(shown, end);
    const first = Math.min(from, end);
    if (shown < from || reduced || first >= last || landOfChapter(last) || last > MAP_NODES.length) {
      const n = nodeOf(last);
      if (n) placeSheep(n);
      follow(focusAt(last).focus);
      return;
    }
    // отрезки по очереди: from -> from+1 -> ... -> shown
    let ch = first;
    let t0 = performance.now();
    let seg = routeBetween(ch, ch + 1);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / SHEEP_STEP_MS);
      const e = k * k * (3 - 2 * k);
      placeSheep(pointAlong(seg, e));
      if (k >= 1) {
        ch++;
        if (ch >= last) {
          walkRaf.current = 0;
          return;
        }
        seg = routeBetween(ch, ch + 1);
        t0 = now;
      }
      walkRaf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(walkRaf.current);
    walkRaf.current = requestAnimationFrame(step);
    follow(focusAt(last).focus);
  }, [shown, end, flyToPoint, placeSheep, reduced, yFracAbove, focusAt]);
  useEffect(() => () => cancelAnimationFrame(walkRaf.current), []);

  const goHome = useCallback(() => {
    const c = focusAt(shown);
    flyToPoint(c.focus, { z: c.zoom, yFrac: yFracAbove(), ms: 700 });
  }, [shown, flyToPoint, yFracAbove, focusAt]);
  /** Мельче этого масштаба здания и значки уже не разобрать: большой мир не ужимаем в один экран. */
  const readable = (w: number) => (w < 600 ? 0.11 : 0.13);
  const goOverview = useCallback(() => {
    const { view } = camState.current();
    const fit = minZoomFor(view, world);
    // весь мир помещается - показываем его; нет - обзор вокруг текущей главы
    const f = !revealed || fit >= readable(view.w) ? { x: (world.x0 + world.x1) / 2, y: (world.y0 + world.y1) / 2 } : focusAt(shown).focus;
    flyTo(centerOn(view, f.x, f.y, revealed ? Math.max(fit, readable(view.w)) : fit), 800);
  }, [flyTo, world, revealed, focusAt, shown]);
  /** Переход между страницами: родное королевство справа, новые земли слева. */
  const goPart = useCallback(
    (part: "home" | "new") => {
      const { view } = camState.current();
      const lands = visibleLands(end);
      if (part === "new" && !lands.length) return;
      const b =
        part === "home"
          ? WORLD_BOUNDS
          : { x0: Math.min(...lands.map((l) => l.box.x0)), x1: Math.max(...lands.map((l) => l.box.x1)), y0: Math.min(...lands.map((l) => l.box.y0)), y1: Math.max(...lands.map((l) => l.box.y1)) };
      const fit = fitZoom(view, b) * 0.94;
      const z = Math.min(0.7, Math.max(fit, readable(view.w)));
      let f = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
      // не помещается целиком: к главному острову или к текущей (первой) новой земле
      if (fit < z) f = part === "home" ? iso(1400, 1300) : focusAt(shown >= NEW_FROM ? shown : NEW_FROM).focus;
      touched.current = performance.now();
      flyTo(centerOn(view, f.x, f.y, z), 900);
    },
    [end, flyTo, focusAt, shown],
  );

  /** Куда лететь камере при выборе подглавы. */
  const flyToChapter = useCallback(
    (chapter: number) => {
      const c = focusAt(chapter);
      const locked = nodeState(chapter, shown, end) === "locked";
      // панель появляется после рендера: берём её высоту и ставим кадр так, чтобы точка была над панелью
      requestAnimationFrame(() => {
        const yFrac = yFracAbove();
        if (!locked) flyToPoint(c.focus, { z: c.zoom, yFrac, ms: 800 });
        else {
          const { cam, view } = camState.current();
          const s = toScreen(cam, c.focus);
          if (s.y > view.h * yFrac * 1.9 || s.y < 80) flyToPoint(c.focus, { yFrac, ms: 450 });
        }
      });
    },
    [flyToPoint, shown, end, yFracAbove, focusAt],
  );

  const choose = useCallback(
    (arc: Arc) => {
      if (wasDragging()) return;
      setSecretSel(false);
      setSel(arc.n);
      setOpen(true);
      // раскрыта текущая подглава идущей большой главы; у пройденной и закрытой - ничего, пока игрок сам не выберет
      const st = arcState(arc, shown, end);
      const focus = st === "current" ? Math.min(shown, arc.to) : arc.anchor;
      setSub(st === "current" ? focus : null);
      flyToChapter(focus);
    },
    [flyToChapter, shown, end, wasDragging],
  );
  const pickSub = useCallback(
    (chapter: number) => {
      setSub((v) => (v === chapter ? null : chapter));
      flyToChapter(chapter);
    },
    [flyToChapter],
  );

  const done = subsDone(shown, end);
  const total = subsTotal(end);
  const pct = Math.round((100 * done) / Math.max(1, total));
  const partnerLine = mode === "solo" ? t("chapters.map.solo") : partnerName ? t("chapters.map.withPartner", { name: partnerName }) : t("chapters.map.alone");
  // овечки на карте только настоящие: соло - одна, кооператив - две, если напарник есть; ожидающего напарника не рисуем
  const sheepSet = useMemo(() => (mode === "coop" && partnerName ? [mySkin, partnerSkin ?? 0] : [mySkin]), [mode, mySkin, partnerSkin, partnerName]);
  const sheepAt = !finished ? nodeOf(Math.min(shown, end)) : undefined;

  // настоящее положение овечек: из живого мира (обновляется, пока карта открыта) или из сохранения
  const [liveAt, setLiveAt] = useState(() => getPeople?.());
  useEffect(() => {
    if (!getPeople) return;
    const id = window.setInterval(() => setLiveAt(getPeople()), 1000);
    return () => window.clearInterval(id);
  }, [getPeople]);
  const people = useMemo(() => {
    const list = (liveAt ?? snapshot?.people ?? []).map(([x, y, skin, me]) => {
      const [gx, gy] = mapSpot(x, y);
      return { ...iso(gx, gy), skin, me: me === 1 };
    });
    // стоящих рядом раздвигаем, чтобы были видны обе
    if (list.length === 2 && Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y) < 40) {
      list[0] = { ...list[0], x: list[0].x - 14 };
      list[1] = { ...list[1], x: list[1].x + 14 };
    }
    return list;
  }, [liveAt, snapshot]);

  /** Подписи островов и моря: только для уже достигнутого, без спойлеров. */
  const lands = visibleLands(end).filter((l) => shown >= l.first);
  const names: { key: string; at: Pt; text: string }[] = [];
  for (const l of lands) {
    const a = arcOf(l.first);
    const text = l.zone === 4 ? t("chapters.map.wreckIsle") : a ? t(`chapters.arcs.${arcKey(a)}.title`) : "";
    names.push({ key: `land-${l.zone}`, at: { x: (l.box.x0 + l.box.x1) / 2, y: l.box.y0 + 60 }, text });
  }
  if (revealed) names.push({ key: "sea", at: iso(OPEN_SEA[0] + 160, OPEN_SEA[1] + 160), text: t("chapters.map.openSea") });

  /** Нажатие по самой земле: открывает главу, события которой здесь происходят. */
  const arcAt = (x: number, y: number): Arc | undefined => {
    const land = visibleLands(end).find((l) => x >= l.box.x0 && x <= l.box.x1 && y >= l.box.y0 && y <= l.box.y1);
    if (land) return arcs.find((a) => a.from >= land.first && a.from <= land.last);
    const terr = territoryAtG((x / 0.8 + y / 0.4) / 2, (y / 0.4 - x / 0.8) / 2);
    if (terr < 0) return undefined;
    const here = arcs.filter((a) => arcChapters(a).some((c) => territoryAtG(...(placeOf(c)?.at ?? [-1e9, -1e9])) === terr));
    return here.find((a) => arcState(a, shown, end) === "current") ?? here.filter((a) => arcState(a, shown, end) === "done").pop() ?? here[0];
  };
  const hasMore = CHAPTERS.length > MAP_NODES.length;

  const panel = (chapter: number) => {
    const def = chapterDefOf(chapter);
    const st = nodeState(chapter, shown, end);
    if (!def) return null;
    if (st === "locked") return null;
    // одинаковые по названию цели (например, пять «Найди следы») показываем одной строкой со счётчиком
    const groups: { label: string; total: number; done: number; have?: number; need?: number }[] = [];
    const doneFlags = def.goals.map((_, i) => st === "done" || !!(st === "current" && goalProgress?.[i]?.done));
    def.goals.forEach((_, i) => {
      const label = safeGoalLabel(def.goals, doneFlags, i, goalLabel, t);
      const pr = st === "current" ? goalProgress?.[i] : undefined;
      const ok = doneFlags[i];
      const row = groups.find((r) => r.label === label);
      if (row) {
        row.total++;
        row.done += ok ? 1 : 0;
      } else groups.push({ label, total: 1, done: ok ? 1 : 0, have: pr?.have, need: pr?.need });
    });
    const goalRows = groups.map((r) => ({
      label: r.label,
      ok: r.done === r.total,
      count: st === "done" || r.done === r.total || r.label === t("goal.veiled") ? null : r.total > 1 ? <em>{r.done}/{r.total}</em> : r.need !== undefined ? <em>{r.have}/{r.need}</em> : null,
    }));
    const place = placeOf(chapter);
    const wins = def.goals.filter((g) => WIN_KINDS.has(g.kind));
    const builds = def.goals.filter((g) => BUILD_KINDS.has(g.kind));
    const freed = def.goals.filter(isFreedGoal);
    const lands = st === "done" ? territoriesOfChapter(chapter) : [];
    const got = !!snapshot?.rewarded?.includes(chapter);
    const lvl = (siteId: number) => {
      const l = levels[SITES.findIndex((s) => s.id === siteId)] ?? 0;
      return l > 1 ? ` · ${t("chapters.map.level", { n: l })}` : "";
    };
    return (
      <div className={styles.subBody}>
        <div className={styles.sheetTop}>
          <p className={styles.desc}>{t(`chapters.list.${chapter}.goal`)}</p>
        </div>
        <h4>{t("chapters.map.tasks")}</h4>
        <ul className={styles.goals}>
          {goalRows.map((r) => (
            <li key={r.label} className={r.ok ? styles.ok : ""}>
              {r.ok ? <Check size={13} aria-hidden /> : <span className={styles.dot} aria-hidden />}
              <span>{r.label}</span>
              {r.count}
            </li>
          ))}
        </ul>
        {st === "done" && wins.length ? (
          <>
            <h4>{t("chapters.map.defeated")}</h4>
            <ul className={styles.tags}>
              {[...new Set(wins.map(goalLabel))].map((l) => (
                <li key={l}>
                  <Trophy size={12} aria-hidden /> {l}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {st === "done" && builds.length ? (
          <>
            <h4>{t("chapters.map.built")}</h4>
            <ul className={styles.tags}>
              {[...new Set(builds.map((g) => (g.kind === "build" || g.kind === "level" ? `${t(`buildings.${SITES[g.site].type}`)}${lvl(SITES[g.site].id)}` : goalLabel(g))))].map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        ) : null}
        {st === "done" && freed.length ? (
          <>
            <h4>{t("chapters.map.freed")}</h4>
            <ul className={styles.tags}>
              {[...new Set(freed.map(goalLabel))].map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        ) : null}
        {lands.length ? (
          <>
            <h4>{t("chapters.map.lands")}</h4>
            <ul className={styles.tags}>
              {lands.map((l) => (
                <li key={l.id}>{t(`territories.${l.id}`)}</li>
              ))}
            </ul>
          </>
        ) : null}
        <div className={styles.rewardRow}>
          {rewards?.[def.id] ? (
            <span className={styles.reward}>
              {t("chapters.map.reward")}: <RubyIcon size="1em" />+{rewards[def.id]}
              {st === "done" && snapshot?.rewarded ? <span className={got ? styles.got : ""}> · {got ? t("chapters.map.rewardGot") : t("chapters.map.rewardPending")}</span> : null}
            </span>
          ) : null}
          {place?.scene ? (
            <button type="button" className={styles.enter} onClick={() => changeScene(place.scene!)}>
              {t(`chapters.map.enter.${place.scene}`)}
            </button>
          ) : null}
          {st === "current" ? (
            <button type="button" className={styles.cta} onClick={onContinue}>
              {t("chapters.map.continue")}
            </button>
          ) : null}
        </div>
        {st === "current" && !goalProgress ? <p className={styles.hint}>{t("chapters.map.noProgress")}</p> : null}
      </div>
    );
  };

  const selArc = sel === null ? undefined : arcs.find((a) => a.n === sel);
  const selState: NodeState | null = selArc ? arcState(selArc, shown, end) : null;
  const sheetTitle = !selArc ? "" : selState === "locked" ? t("chapters.map.arcN", { n: selArc.n }) : t(`chapters.arcs.${arcKey(selArc)}.title`);
  const statusLabel = selState === "done" ? t("chapters.map.status.done") : selState === "current" ? t("chapters.map.status.current") : t("chapters.map.status.closed");

  const arcPanel = (a: Arc) => {
    const st = arcState(a, shown, end);
    if (st === "locked") {
      return (
        <div className={styles.sheetBody}>
          <p className={styles.lockedLine}>
            <Lock size={15} aria-hidden /> {t("chapters.map.arcUnlock", { n: arcs[Math.max(0, arcs.indexOf(a) - 1)]?.n ?? a.n - 1 })}
          </p>
        </div>
      );
    }
    const dn = arcDoneCount(a, shown, end);
    const size = arcSize(a);
    // большая глава на двух территориях («10» и «10.1») считается целиком
    const whole = arcs.filter((x) => arcBig(x) === arcBig(a)).flatMap(arcChapters);
    const total = arcRun(times, whole, "f", cur);
    const again = arcRun(times, whole, "a", cur);
    return (
      <div className={styles.sheetBody}>
        {/* пройденная глава рассказывает, что в ней случилось на самом деле; до того - только завязка */}
        {st === "done" && t.has(`chapters.arcs.${arcKey(a)}.story`) ? (
          <>
            <h4>{t("chapters.map.history")}</h4>
            <p className={styles.desc}>{t(`chapters.arcs.${arcKey(a)}.story`)}</p>
          </>
        ) : (
          <p className={styles.desc}>{t(`chapters.arcs.${arcKey(a)}.desc`)}</p>
        )}
        <div className={styles.arcProg}>
          <b>{t("chapters.map.subDone", { done: dn, total: size })}</b>
          <span className={styles.bar} role="progressbar" aria-valuenow={dn} aria-valuemin={0} aria-valuemax={size} aria-label={t("chapters.map.subs")}>
            <span style={{ width: `${(100 * dn) / size}%` }} />
          </span>
        </div>
        <KingdomChapterTime first={total?.run} again={again?.run} partial={total?.partial ?? dn > 0} />
        {onReplay && whole.every((c) => nodeState(c, shown, end) === "done") ? (
          <>
            <div className={styles.restartRow}>
              <button type="button" className={styles.restartBtn} onClick={() => onReplay(whole[0])}>
                <RotateCcw size={13} aria-hidden /> {t("chapters.map.replay")}
              </button>
            </div>
            <p className={styles.hint}>{t("chapters.map.replayNote")}</p>
          </>
        ) : null}
        {st === "current" && onRestart ? (
          <div className={styles.restartRow}>
            <button type="button" className={styles.restartBtn} onClick={() => onRestart("c")}>
              <RotateCcw size={13} aria-hidden /> {t("restart.chapter")}
            </button>
            <button type="button" className={styles.restartBtn} onClick={() => onRestart("b")}>
              <RotateCcw size={13} aria-hidden /> {t("restart.block")}
            </button>
          </div>
        ) : null}
        <h4>{t("chapters.map.subs")}</h4>
        <ul className={styles.subList}>
          {arcChapters(a).map((c) => {
            const cs = nodeState(c, shown, end);
            const expandable = cs !== "locked";
            return (
              <li key={c} className={`${styles.subItem} ${styles[`sub_${cs}`]}`}>
                <button type="button" className={styles.subRow} disabled={!expandable} onClick={() => pickSub(c)} aria-expanded={expandable ? sub === c : undefined}>
                  <span className={styles.subMark} aria-hidden>
                    {cs === "done" ? <Check size={11} strokeWidth={3.4} /> : cs === "locked" ? <Lock size={10} /> : <span className={styles.subDot} />}
                  </span>
                  <span className={styles.subName}>
                    <span className={styles.subNum}>{subLabel(c)}</span>{" "}
                    {cs === "locked" ? t("chapters.map.subN", { n: subLabel(c) }) : t(`chapters.list.${c}.title`)}
                  </span>
                  {times[c] ? <small className={styles.subTime}>{duration((times[c].a ?? times[c].f)[0])}</small> : null}
                  <small className={styles[`st_${cs}`]}>{cs === "done" ? t("chapters.map.status.done") : cs === "current" ? t("chapters.map.status.current") : t("chapters.map.status.closed")}</small>
                </button>
                {sub === c ? (
                  <>
                    <KingdomChapterTime first={times[c]?.f} again={times[c]?.a} />
                    {panel(c)}
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  // геймпад «назад»: сначала закрывает карточку, потом карту
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onBack = (e: Event) => {
      if (sel === null && !secretSel) return;
      e.preventDefault();
      setSel(null);
      setSub(null);
      setSecretSel(false);
    };
    vp.addEventListener("kg-pad-back", onBack);
    return () => vp.removeEventListener("kg-pad-back", onBack);
  }, [sel, secretSel, viewportRef]);

  const closeOnEmpty = (e: React.MouseEvent) => {
    if (wasDragging() || scene) return;
    if ((e.target as HTMLElement).closest("button")) return;
    const box = viewportRef.current?.getBoundingClientRect();
    if (box) {
      const { cam } = camState.current();
      const hit = arcAt((e.clientX - box.left - cam.x) / cam.z, (e.clientY - box.top - cam.y) / cam.z);
      if (hit) return choose(hit);
    }
    setSel(null);
    setSub(null);
    setSecretSel(false);
  };

  return (
    <div className={styles.root} data-pad-scope>
      <header className={styles.top}>
        <button type="button" className={styles.back} onClick={onClose} aria-label={t("back")}>
          <ChevronLeft size={22} />
        </button>
        <div className={styles.topMain}>
          <h2>{t("chapters.title")}</h2>
          {rooms && rooms.length > 1 ? (
            <select className={styles.roomPick} value={roomCode} onChange={(e) => onSelectRoom?.(e.target.value)} aria-label={t("chapters.map.room")}>
              {rooms.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name} · {r.mode === "coop" && r.partner ? r.partner : t("mode.solo")}
                </option>
              ))}
            </select>
          ) : (
            <p>{partnerLine}</p>
          )}
        </div>
        <div className={styles.prog}>
          <b>{t("chapters.map.chaptersDone", { done: arcsDone(shown, end), total: arcsTotal(end) })}</b>
          <small>{t("chapters.map.subsProg", { done, total })}</small>
          <span className={styles.bar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("chapters.title")}>
            <span style={{ width: `${pct}%` }} />
          </span>
        </div>
      </header>

      <div
        className={styles.viewport}
        ref={viewportRef}
        data-pad-map
        tabIndex={0}
        role="application"
        aria-label={t("chapters.map.aria")}
        onPointerDown={() => (touched.current = performance.now())}
        onWheel={() => (touched.current = performance.now())}
        onClick={closeOnEmpty}
      >
        <canvas ref={canvasRef} className={styles.worldCanvas} aria-hidden />
        <div className={styles.world} ref={worldRef} data-reduced={reduced ? "1" : undefined} data-scene={scene ? "1" : undefined}>
          {arcs.map((a) => {
            const n = MAP_NODES[a.anchor - 1] ?? nodeOfChapter(a.anchor);
            if (!n || (veil && n.x < WORLD_BOUNDS.x0)) return null;
            const st = arcState(a, shown, end);
            return (
              <button
                key={a.n}
                type="button"
                data-pad-arc={a.n}
                className={`${styles.node} ${styles[st]} ${sel === a.n ? styles.sel : ""}`}
                style={{ left: n.x, top: n.y }}
                onClick={() => choose(a)}
                aria-label={st === "locked" ? `${t("chapters.map.arcN", { n: a.n })} · ${t("chapters.map.status.closed")}` : `${t("chapters.map.arcN", { n: a.n })} · ${t(`chapters.arcs.${arcKey(a)}.title`)}`}
              >
                <span className={styles.nodeScale}>
                  <span className={styles.medal}>
                    <b>{a.n}</b>
                    {st === "done" ? (
                      <span className={styles.tick}>
                        <Check size={9} strokeWidth={3.4} aria-hidden />
                      </span>
                    ) : null}
                    {st === "locked" ? (
                      <span className={styles.lock}>
                        <Lock size={9} aria-hidden />
                      </span>
                    ) : null}
                  </span>
                  {st !== "locked" ? <span className={styles.cap}>{t(`chapters.arcs.${arcKey(a)}.title`)}</span> : null}
                </span>
              </button>
            );
          })}
          {secretSt !== "hidden" ? (
            <>
              <span className={styles.secretTrail} style={{ left: lairAt.x, top: lairAt.y, width: Math.hypot(secretAt.x - lairAt.x, secretAt.y - lairAt.y), transform: `rotate(${Math.atan2(secretAt.y - lairAt.y, secretAt.x - lairAt.x)}rad)` }} aria-hidden />
              {secretSt !== "gate" ? <span className={`${styles.secretRoute} ${secretSt === "done" ? styles.secretRouteDone : ""}`} style={{ left: secretAt.x, top: secretAt.y, width: Math.hypot(sanctumAt.x - secretAt.x, sanctumAt.y - secretAt.y), transform: `rotate(${Math.atan2(sanctumAt.y - secretAt.y, sanctumAt.x - secretAt.x)}rad)` }} aria-hidden /> : null}
              <button
                type="button"
                className={`${styles.node} ${styles.secretNode} ${secretSel ? styles.sel : ""}`}
                style={{ left: secretAt.x, top: secretAt.y }}
                onClick={() => {
                  if (wasDragging()) return;
                  setSel(null);
                  setSub(null);
                  setSecretSel(true);
                  setOpen(true);
                }}
                aria-label={t("secret.mapNode")}
              >
                <span className={styles.nodeScale}>
                  <span className={`${styles.medal} ${styles.gateMini}`}>
                    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
                      <path d="M5 29V12l4-4h14l4 4v17h-6V15a5 5 0 0 0-10 0v14z" fill="#8d94a3" stroke="#3a4050" strokeWidth="1.4" strokeLinejoin="round" />
                      <path d="M5 12l4-4h14l4 4z" fill="#b7bdca" stroke="#3a4050" strokeWidth="1.2" strokeLinejoin="round" />
                      <path d="M11 29V15a5 5 0 0 1 10 0v14z" fill={secretSt === "open" || secretSt === "done" ? "#5db7ff" : "#141a28"} />
                      <circle cx="11" cy="10.2" r="1.3" fill={secretKeyCount(snapshot?.sx) > 0 ? "#6be8ff" : "#4a5060"} />
                      <circle cx="16" cy="9.4" r="1.3" fill={secretKeyCount(snapshot?.sx) > 1 ? "#6be8ff" : "#4a5060"} />
                      <circle cx="21" cy="10.2" r="1.3" fill={secretKeyCount(snapshot?.sx) > 2 ? "#6be8ff" : "#4a5060"} />
                    </svg>
                  </span>
                  <span className={styles.cap}>{t("secret.mapNode")}</span>
                </span>
              </button>
              {secretSt !== "gate" ? (
                <span className={`${styles.secretSanctum} ${secretSt === "done" ? styles.secretSanctumDone : ""}`} style={{ left: sanctumAt.x, top: sanctumAt.y }} aria-hidden>
                  {secretSt === "done" ? <Check size={11} strokeWidth={3.2} /> : "◆"}
                </span>
              ) : null}
            </>
          ) : null}
          {(veil ? [] : names).map((n) => (
            <span key={n.key} className={styles.place} style={{ left: n.at.x, top: n.at.y }} aria-hidden>
              <span>{n.text}</span>
            </span>
          ))}
          {people.filter((p) => !veil || p.x >= WORLD_BOUNDS.x0).map((p, i) => (
            <div key={i} className={styles.sheep} style={{ left: p.x, top: p.y }} data-reduced={reduced ? "1" : undefined} aria-hidden>
              <span className={styles.sheepScale}>
                <span className={styles.sheepOne}>
                  <SkinPreview skinId={p.skin} size={34} />
                </span>
              </span>
            </div>
          ))}
          {sheepAt && !people.length ? (
            <div ref={sheepRef} className={styles.sheep} style={{ left: sheepAt.x, top: sheepAt.y }} aria-hidden data-reduced={reduced ? "1" : undefined}>
              <span className={styles.sheepScale}>
                {sheepSet.map((sk, i) => (
                  <span key={i} className={styles.sheepOne} style={{ animationDelay: `${i * 0.35}s` }}>
                    <SkinPreview skinId={sk} size={34} />
                  </span>
                ))}
              </span>
            </div>
          ) : null}
        </div>
        {scene ? (
          <>
            <button type="button" className={styles.sceneBack} onClick={() => changeScene(null)}>
              <ArrowLeft size={18} aria-hidden /> {t("chapters.map.back")}
            </button>
            <span className={styles.sceneTitle}>{t(`chapters.map.scene.${scene}`)}</span>
          </>
        ) : null}
        {revealed && !scene && !veil ? (
          <div className={styles.parts}>
            <button type="button" onClick={() => goPart("new")}>
              {t("chapters.map.partNew")}
            </button>
            <button type="button" onClick={() => goPart("home")}>
              {t("chapters.map.partHome")}
            </button>
          </div>
        ) : null}
        {banner ? (
          <p className={styles.newLands} role="status">
            {t("chapters.map.newLands")}
          </p>
        ) : null}
        <div className={styles.fade} data-on={fade ? "1" : undefined} aria-hidden />
      </div>

      <div className={styles.bottom}>
        {!scene ? (
          <>
            <button type="button" className={styles.locate} onClick={goOverview} data-pad-map-btn="overview" aria-label={t("chapters.map.overview")} title={t("chapters.map.overview")}>
              <MapIcon size={20} aria-hidden />
            </button>
            <button type="button" className={styles.locate} onClick={goHome} data-pad-map-btn="home" aria-label={t("chapters.map.recenter")} title={t("chapters.map.recenter")}>
              <Navigation size={20} aria-hidden />
            </button>
          </>
        ) : null}
        {secretSel && secretSt !== "hidden" && !scene ? (
          <section className={`${styles.sheet} ${open ? styles.sheetOpen : ""}`} aria-label={t("secret.mapNode")}>
            <button type="button" className={styles.sheetHead} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              <span className={styles.sheetNum}>◆</span>
              <span className={styles.sheetTitle}>
                <b>{t("secret.mapNode")}</b>
                <small>{secretSt === "done" ? t("secret.mapNodeDone") : secretSt === "open" ? t("secret.mapNodeOpen") : t("secret.mapNodeKeys", { n: secretKeyCount(snapshot?.sx) })}</small>
              </span>
              {open ? <ChevronDown size={20} aria-hidden /> : <ChevronUp size={20} aria-hidden />}
            </button>
            {open ? (
              <div className={styles.sheetBody}>
                <p className={styles.desc}>{secretSt === "gate" ? t("secret.firstText") : secretSt === "open" ? t("secret.mapNodeOpen") : t("secret.mapNodeDone")}</p>
                <p className={styles.hint}>{t("secret.mapNodeKeys", { n: secretKeyCount(snapshot?.sx) })}</p>
              </div>
            ) : null}
          </section>
        ) : null}
        {sel !== null && !scene ? (
          <section ref={panelRef} className={`${styles.sheet} ${open ? styles.sheetOpen : ""}`} data-state={selState ?? undefined} aria-label={sheetTitle}>
            <button type="button" className={styles.sheetHead} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? t("chapters.map.collapse") : t("chapters.map.expand")}>
              <span className={styles.sheetNum}>{sel}</span>
              <span className={styles.sheetTitle}>
                <b>{sheetTitle}</b>
                <small className={styles[`st_${selState}`]}>{statusLabel}</small>
              </span>
              {open ? <ChevronDown size={20} aria-hidden /> : <ChevronUp size={20} aria-hidden />}
            </button>
            {open && selArc ? arcPanel(selArc) : null}
            {hasMore && selArc && selArc.to === MAP_NODES.length ? <p className={styles.hint}>{t("chapters.map.frontier")}</p> : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
