"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  DOODLE_THEMES,
  DoodleBackground,
  THEME_TOAST_MS,
} from "./doodleBackground";
import {
  DOODLE_WIN_SCORE,
  LevelGen,
  WORLD_W,
  levelIndexForScore,
  platformX,
  seedFromString,
  type GenPlatform,
} from "./doodleLevel";
import styles from "./DoodleMiniGame.module.scss";
import { useGameAnalytics } from "@/hooks/useGameAnalytics";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import DesignBackdrop from "@/components/DesignBackdrop/DesignBackdrop";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { ChatBackgroundLayer, useResolvedChatBackground } from "@/components/ChatBackground/ChatBackground";
import { getActiveChatBackgroundKey, subscribeActiveChatBackgroundKey } from "@/lib/appBackgroundStore";

/** Платформа в игре: данные генератора + изменяемое состояние (трещины, разлом, анимации). */
type Platform = GenPlatform & {
  /** Текущий левый край (у движущейся меняется). */
  curX: number;
  /** Сколько раз на хрупкую платформу уже приземлились: 1 — треснула, 2 — сломана. */
  hits: number;
  broken: boolean;
  fallSpeed: number;
  /** Кадры покачивания после первого приземления (затухает до 0). */
  wobble: number;
  /** Кадры с момента разлома — для анимации разлетающихся половинок. */
  breakT: number;
  /** Кадр последнего засчитанного приземления — защита от двойного срабатывания. */
  lastHitFrame: number;
  /** Кадры сжатия пружины после отскока (затухает до 0). */
  springT: number;
  rubyTaken: boolean;
};

export type DoodleRuntimeState = {
  x: number;
  /** Координаты в «пространстве уровня» (стартовая платформа y = 0): одинаковы у обоих игроков партии. */
  y: number;
  cameraY: number;
  score: number;
  alive: boolean;
  /** Сколько рубинов собрано в этом забеге (сервер проверяет и выдаёт). */
  rubies?: number;
  emittedAt?: number;
};

export type DoodleRewardInfo = { key: number; rubies: number; emeralds: number };

type DoodleMiniGameProps = {
  open: boolean;
  myScore: number;
  peerScore: number;
  peerName: string;
  peerState: DoodleRuntimeState | null;
  /** Общий seed карты партии (от сервера): у обоих игроков одна и та же карта. null — одиночная карта. */
  seed?: number | null;
  /** Последняя награда с сервера (рубины за сбор, изумруды за 50 000). */
  reward?: DoodleRewardInfo | null;
  /** Реальный RTT до сервера, мс; null — ещё не измерен. */
  pingMs?: number | null;
  onClose: () => void;
  onScoreChange: (score: number) => void;
  onStateChange?: (state: DoodleRuntimeState) => void;
};

/** Высота мира подбирается под экран (игра на весь экран), ширина логическая — WORLD_W. */
const DEFAULT_WORLD_H = 480;
const MIN_WORLD_H = 420;
const MAX_WORLD_H = 900;
/** Игровая колонка на широких экранах: не шире этого значения (px). */
const MAX_COLUMN_PX = 480;
/** На ПК (мышь, экран от 1024 px) колонка шире; то же значение в DoodleMiniGame.module.scss (.card). */
const MAX_COLUMN_DESKTOP_PX = 640;

function maxColumnPx(): number {
  return window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches ? MAX_COLUMN_DESKTOP_PX : MAX_COLUMN_PX;
}

function computeWorld(): { w: number; h: number } {
  if (typeof window === "undefined") return { w: WORLD_W, h: DEFAULT_WORLD_H };
  const colW = Math.min(window.innerWidth, maxColumnPx());
  const h = Math.round((WORLD_W * window.innerHeight) / Math.max(1, colW));
  return { w: WORLD_W, h: Math.max(MIN_WORLD_H, Math.min(MAX_WORLD_H, h)) };
}
const PLAYER_W = 24;
const PLAYER_H = 24;

/** Овечка-игрок: кудрявая шерсть, тёмная мордочка с глазками, ушки и копытца. Рисуется один раз в спрайт 4x. */
function makeSheepSprite(wool: string, woolShade: string, skin: string): HTMLCanvasElement {
  const S = 4;
  const c = document.createElement("canvas");
  c.width = PLAYER_W * S;
  c.height = PLAYER_H * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  const outline = "rgba(40, 30, 15, 0.9)";
  g.lineWidth = 0.9;
  g.strokeStyle = outline;
  // копытца
  g.fillStyle = skin;
  for (const x of [7.5, 13.5]) {
    g.beginPath();
    g.roundRect(x, 19.5, 3, 4, 1);
    g.fill();
    g.stroke();
  }
  // ушки
  g.fillStyle = skin;
  for (const [x, rot] of [[4.2, -0.5], [19.8, 0.5]] as const) {
    g.save();
    g.translate(x, 14.5);
    g.rotate(rot);
    g.beginPath();
    g.ellipse(0, 0, 3, 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  // шерсть: облако из кружков
  const puffs: [number, number, number][] = [[12, 9, 6.2], [6.5, 11, 4.6], [17.5, 11, 4.6], [8.5, 6, 4.2], [15.5, 6, 4.2], [12, 14.5, 5.2], [5.5, 15.5, 3.4], [18.5, 15.5, 3.4]];
  g.fillStyle = wool;
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // закрасить внутренние контуры, оставив внешний
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x, y, Math.max(0, r - 0.5), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = woolShade;
  g.beginPath();
  g.ellipse(12, 5.6, 3.6, 1.6, 0, 0, Math.PI * 2);
  g.fill();
  // мордочка
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(12, 15, 4.6, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // глазки и носик
  g.fillStyle = "#fff";
  for (const x of [10.2, 13.8]) {
    g.beginPath();
    g.arc(x, 13.6, 1.35, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#1c1410";
  for (const x of [10.2, 13.8]) {
    g.beginPath();
    g.arc(x, 13.8, 0.7, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(12, 16.8, 1.1, 0.75, 0, 0, Math.PI * 2);
  g.fill();
  return c;
}
const MOBILE_GRAVITY = 0.28;
const MOBILE_JUMP_VELOCITY = -8.2;
const DESKTOP_GRAVITY = 0.22;
const DESKTOP_JUMP_VELOCITY = -6.9;
/** Пружина подбрасывает во столько раз сильнее обычного прыжка. */
const SPRING_BOOST = 1.85;
const SPRING_HALF_W = 10;
const RUBY_R = 13;
const MOVE_SPEED = 3.8;
/** С какого приземления хрупкая платформа ломается. */
const BREAKABLE_HITS_TO_BREAK = 2;
const CRACK_WOBBLE_FRAMES = 18;
/** Минимум кадров между двумя засчитанными приземлениями на одну платформу. */
const HIT_COOLDOWN_FRAMES = 8;
/** Физика считается фиксированными шагами по 1/60 с — константы выше заданы «на шаг». */
const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;
/** Не чаще ~15 раз/с отправляем счёт и состояние наружу (или при приросте счёта >= 5). */
const EMIT_INTERVAL_MS = 66;
const EMIT_SCORE_DELTA = 5;
const MAX_DPR = 2;
const BEST_KEY = "christapp:doodle:best";
/** Запас генерации платформ над верхом экрана. */
const GEN_AHEAD = 160;

function readBest(): number {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function writeBest(value: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // приватный режим / переполненное хранилище — рекорд просто не сохранится
  }
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function DoodleMiniGame({
  open,
  myScore,
  peerScore,
  peerName,
  peerState,
  seed,
  reward,
  pingMs,
  onClose,
  onScoreChange,
  onStateChange,
}: DoodleMiniGameProps) {
  useGameAnalytics("doodle", open);
  useFullscreenMode(open);
  const bgKey = useSyncExternalStore(subscribeActiveChatBackgroundKey, getActiveChatBackgroundKey, () => null);
  const appBg = useResolvedChatBackground(bgKey);
  // Размер мира фиксируется при открытии игры: смена ориентации посреди партии её не ломает.
  const world = useMemo(() => (open ? computeWorld() : { w: WORLD_W, h: DEFAULT_WORLD_H }), [open]);
  const t = useTranslations("doodle");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const keyLeftRef = useRef(false);
  const keyRightRef = useRef(false);
  const touchXRef = useRef<number | null>(null);
  const [finalScore, setFinalScore] = useState(0);
  const peerStateRef = useRef<DoodleRuntimeState | null>(peerState);
  const peerNameRef = useRef(peerName);
  const seedRef = useRef<number | null>(seed ?? null);
  const tRef = useRef(t);
  const onScoreChangeRef = useRef(onScoreChange);
  const onStateChangeRef = useRef(onStateChange);
  tRef.current = t;
  onScoreChangeRef.current = onScoreChange;
  onStateChangeRef.current = onStateChange;
  seedRef.current = seed ?? null;

  const [bestScore, setBestScore] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [rubies, setRubies] = useState(0);
  const [level, setLevel] = useState(1);
  /** Короткая подпись при достижении порога фона / уровня; key перезапускает CSS-анимацию. */
  const [themeToast, setThemeToast] = useState<{ key: number; label: string } | null>(null);
  const [rewardBanner, setRewardBanner] = useState<DoodleRewardInfo | null>(null);

  const setMoveDirection = (direction: "left" | "right" | null) => {
    keyLeftRef.current = direction === "left";
    keyRightRef.current = direction === "right";
  };

  const isMyWinner = useMemo(() => myScore > peerScore, [myScore, peerScore]);
  const isPeerWinner = useMemo(() => peerScore > myScore, [myScore, peerScore]);
  const isDesktop = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches;
  }, []);
  const gravity = isDesktop ? DESKTOP_GRAVITY : MOBILE_GRAVITY;
  const jumpVelocity = isDesktop ? DESKTOP_JUMP_VELOCITY : MOBILE_JUMP_VELOCITY;

  useEffect(() => {
    setBestScore(readBest());
  }, []);

  useEffect(() => {
    peerStateRef.current = peerState;
  }, [peerState]);

  useEffect(() => {
    peerNameRef.current = peerName;
  }, [peerName]);

  useEffect(() => {
    if (!reward) return;
    setRewardBanner(reward);
    const id = window.setTimeout(() => setRewardBanner(null), 4200);
    return () => window.clearTimeout(id);
  }, [reward]);

  useEffect(() => {
    if (!open) {
      setIsStarted(false);
      setIsGameOver(false);
      setMoveDirection(null);
      return;
    }
    setIsStarted(false);
    setIsGameOver(false);
  }, [open]);

  useEffect(() => {
    if (!open || !isStarted) {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const bgCanvas = bgCanvasRef.current;
    const bgCtx = bgCanvas?.getContext("2d");
    if (!canvas || !ctx || !bgCanvas || !bgCtx) {
      return;
    }

    const WORLD_H = world.h;
    const dpr = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(WORLD_W * dpr);
    canvas.height = Math.round(WORLD_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Фон — на весь экран (шире игровой колонки): тот же масштаб, что у игры, но по ширине окна; рисуется в dpr 1 — он мягкий.
    const colW = Math.min(window.innerWidth, maxColumnPx());
    const bgScale = colW / WORLD_W;
    const bgW = Math.ceil(window.innerWidth / bgScale);
    const bgH = Math.ceil(window.innerHeight / bgScale);
    bgCanvas.width = Math.round(window.innerWidth);
    bgCanvas.height = Math.round(window.innerHeight);
    bgCtx.setTransform(bgScale, 0, 0, bgScale, 0, 0);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Фон у каждого игрока свой — по его собственному счёту; новая игра пересоздаёт его с начальной темы.
    const background = new DoodleBackground(bgW, bgH, reducedMotion);
    let lastTs: number | null = null;
    let accumulator = 0;
    let lastEmitTs = -Infinity;
    let lastEmittedScore = 0;
    let toastTimer: number | null = null;
    setThemeToast(null);
    setRubies(0);
    setLevel(1);

    let alive = true;
    // Пространство уровня: стартовая платформа на y = 0, камера стартует так, чтобы она была у низа экрана.
    const cameraStart = -(WORLD_H - 42);
    let cameraY = cameraStart;
    let score = 0;
    let frame = 0;
    let collected = 0;
    let curLevel = 0;
    let winShown = false;
    let simT = Date.now() / 1000;

    const player = {
      x: WORLD_W / 2 - PLAYER_W / 2,
      y: -(PLAYER_H + 4),
      vx: 0,
      vy: 0,
    };

    const mySheep = makeSheepSprite("#f7f0e0", "#e4d8bd", "#5a4636");
    const peerSheep = makeSheepSprite("#bfe4ff", "#98cdf2", "#34556e");
    const ghost = {
      x: 0,
      y: 0,
      alive: false,
      initialized: false,
    };

    const gen = new LevelGen(seedRef.current ?? seedFromString(`solo:${Math.random()}`));
    const wrap = (p: GenPlatform): Platform => ({
      ...p,
      curX: p.x,
      hits: 0,
      broken: false,
      fallSpeed: 0,
      wobble: 0,
      breakT: 0,
      lastHitFrame: -Infinity,
      springT: 0,
      rubyTaken: false,
    });
    const platforms: Platform[] = [
      wrap({
        id: -1,
        x: Math.max(0, Math.min(WORLD_W - 86, player.x - 28)),
        y: 0,
        w: 86,
        kind: "solid",
        amp: 0,
        speed: 0,
        phase: 0,
        spring: -1,
        ruby: -1,
      }),
    ];
    let topY = 0;
    const fill = () => {
      while (topY > cameraY - GEN_AHEAD) {
        const p = gen.next();
        platforms.push(wrap(p));
        topY = p.y;
      }
    };
    fill();

    const drawSpring = (x: number, y: number, squash: number) => {
      // y — верх платформы; пружина стоит на ней: катушка + шляпка (squash 0..1 — сжатие)
      const h = 12 - squash * 6;
      ctx.strokeStyle = "#8a8f99";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 2);
      for (let i = 0; i < 4; i += 1) {
        const yy = y + 2 - (h * (i + 1)) / 4;
        ctx.lineTo(i % 2 === 0 ? x + 6 : x - 6, yy);
      }
      ctx.stroke();
      ctx.fillStyle = "#ef4444";
      roundedRectPath(ctx, x - SPRING_HALF_W, y + 2 - h - 4, SPRING_HALF_W * 2, 5, 2.5);
      ctx.fill();
    };

    const drawRuby = (x: number, y: number, time: number) => {
      const bob = Math.sin(time * 3 + x) * 2;
      const cy = y + bob;
      ctx.fillStyle = "#e11d48";
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, cy - RUBY_R * 0.8);
      ctx.lineTo(x + RUBY_R * 0.7, cy - RUBY_R * 0.15);
      ctx.lineTo(x, cy + RUBY_R * 0.8);
      ctx.lineTo(x - RUBY_R * 0.7, cy - RUBY_R * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.moveTo(x - 3, cy - 4);
      ctx.lineTo(x, cy - RUBY_R * 0.55);
      ctx.lineTo(x + 2, cy - 3);
      ctx.closePath();
      ctx.fill();
    };

    const draw = () => {
      ctx.clearRect(0, 0, WORLD_W, WORLD_H);

      bgCtx.clearRect(0, 0, bgW, bgH);
      background.draw(bgCtx, cameraY - cameraStart);
      const contrast = background.contrast;
      const timeSec = simT;

      for (const platform of platforms) {
        const py = platform.y - cameraY;
        if (py < -30 || py > WORLD_H + 20) continue;
        const px = platform.curX;

        if (platform.broken) {
          // Две половинки разлетаются в стороны, вращаются и тускнеют, падая вниз.
          const bt = platform.breakT;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - bt / 60);
          ctx.fillStyle = "#ba9550";
          ctx.save();
          ctx.translate(px + platform.w * 0.3 - bt * 0.7, py + 5);
          ctx.rotate(-0.22 - bt * 0.035);
          ctx.fillRect(-platform.w * 0.26, -3, platform.w * 0.5, 6);
          ctx.restore();

          ctx.save();
          ctx.translate(px + platform.w * 0.72 + bt * 0.7, py + 7);
          ctx.rotate(0.28 + bt * 0.04);
          ctx.fillRect(-platform.w * 0.22, -3, platform.w * 0.46, 6);
          ctx.restore();
          ctx.restore();
          continue;
        }

        // Треснувшая платформа коротко покачивается после первого приземления.
        const cracked = platform.kind === "breakable" && platform.hits > 0;
        const moving = platform.kind === "moving";
        const wobbleX = platform.wobble > 0 ? Math.sin(platform.wobble * 1.3) * platform.wobble * 0.12 : 0;
        ctx.save();
        ctx.translate(wobbleX, 0);

        // Платформа-овечка: ушки + мягкая "шерстяная" подушка.
        ctx.fillStyle = moving ? "#9cc9ec" : "#d9b889";
        ctx.beginPath();
        ctx.ellipse(px + 8, py + 7, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(px + platform.w - 8, py + 7, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (contrast > 0.05) {
          // Мягкая тень под платформой: отделяет её от светлого неба.
          roundedRectPath(ctx, px, py + 4, platform.w, 10, 5);
          ctx.fillStyle = `rgba(20, 24, 48, ${0.28 * contrast})`;
          ctx.fill();
        }

        roundedRectPath(ctx, px, py + 2, platform.w, 10, 5);
        ctx.fillStyle = cracked ? "#dcae6c" : moving ? "#dcefff" : platform.kind === "breakable" ? "#f0c98b" : "#f3ecd9";
        ctx.fill();

        ctx.strokeStyle = cracked ? "#9e5f2e" : moving ? "#4f86b8" : platform.kind === "breakable" ? "#c7864f" : contrast > 0.5 ? "#8a6a2c" : "#d4b159";
        ctx.lineWidth = 1 + contrast * 0.8;
        ctx.stroke();

        // Мордочка овечки
        const cx = px + platform.w / 2;
        ctx.fillStyle = "rgba(110, 80, 44, 0.82)";
        ctx.beginPath();
        ctx.arc(cx - 5, py + 7, 1.2, 0, Math.PI * 2);
        ctx.arc(cx + 5, py + 7, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(110, 80, 44, 0.82)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, py + 9, 2.4, 0.1, Math.PI - 0.1);
        ctx.stroke();

        if (platform.kind === "breakable") {
          // Трещины на ломающихся платформах.
          ctx.strokeStyle = "rgba(120, 72, 34, 0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + platform.w * 0.42, py + 3);
          ctx.lineTo(px + platform.w * 0.52, py + 11);
          ctx.lineTo(px + platform.w * 0.61, py + 5);
          ctx.stroke();
        }

        if (cracked) {
          // После первого приземления: глубокая трещина через всю платформу — второй раз не выдержит.
          ctx.strokeStyle = "rgba(92, 48, 18, 0.9)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px + platform.w * 0.5, py + 2);
          ctx.lineTo(px + platform.w * 0.45, py + 6);
          ctx.lineTo(px + platform.w * 0.55, py + 8);
          ctx.lineTo(px + platform.w * 0.48, py + 12);
          ctx.moveTo(px + platform.w * 0.45, py + 6);
          ctx.lineTo(px + platform.w * 0.3, py + 4);
          ctx.moveTo(px + platform.w * 0.55, py + 8);
          ctx.lineTo(px + platform.w * 0.72, py + 10);
          ctx.stroke();
        }
        ctx.restore();

        if (platform.spring >= 0) drawSpring(px + platform.spring, py + 2, platform.springT / 12);
        if (platform.ruby >= 0 && !platform.rubyTaken) drawRuby(px + platform.ruby, py - 22, timeSec);
      }

      const peerY = ghost.initialized ? ghost.y - cameraY : null;
      const canDrawPeer =
        ghost.initialized && ghost.alive && peerY != null && peerY > -PLAYER_H - 8 && peerY < WORLD_H + PLAYER_H + 8;

      if (canDrawPeer && peerY != null) {
        ctx.globalAlpha = 0.9;
        ctx.drawImage(peerSheep, ghost.x, peerY, PLAYER_W, PLAYER_H);
        ctx.globalAlpha = 1;
      }

      ctx.drawImage(mySheep, player.x, player.y - cameraY, PLAYER_W, PLAYER_H);

      if (canDrawPeer && peerY != null) {
        ctx.fillStyle = "rgba(163, 222, 255, 0.95)";
        ctx.font = "600 10px Inter, sans-serif";
        ctx.fillText(peerNameRef.current, Math.max(4, ghost.x - 2), Math.max(10, peerY - 6));
      }
    };

    const step = () => {
      frame += 1;

      const targetPeer = peerStateRef.current;
      if (targetPeer) {
        if (!ghost.initialized) {
          ghost.x = targetPeer.x;
          ghost.y = targetPeer.y;
          ghost.alive = targetPeer.alive;
          ghost.initialized = true;
        } else {
          ghost.x += (targetPeer.x - ghost.x) * 0.18;
          ghost.y += (targetPeer.y - ghost.y) * 0.18;
          ghost.alive = targetPeer.alive;
        }
      } else {
        ghost.initialized = false;
      }

      // Положение движущихся платформ — по общим часам: у обоих игроков одна картина.
      for (const p of platforms) p.curX = p.kind === "moving" ? platformX(p, simT) : p.x;

      if (keyLeftRef.current) player.vx = -MOVE_SPEED;
      else if (keyRightRef.current) player.vx = MOVE_SPEED;
      else player.vx *= 0.84;

      player.x += player.vx;
      if (player.x < -PLAYER_W) player.x = WORLD_W;
      if (player.x > WORLD_W) player.x = -PLAYER_W;

      player.vy += gravity;
      const prevY = player.y;
      player.y += player.vy;

      if (player.vy > 0) {
        const playerBottomPrev = prevY + PLAYER_H;
        const playerBottomNext = player.y + PLAYER_H;
        for (const p of platforms) {
          if (p.broken) continue;
          const intersectsX = player.x + PLAYER_W > p.curX && player.x < p.curX + p.w;
          const crossedTop = playerBottomPrev <= p.y && playerBottomNext >= p.y;
          if (intersectsX && crossedTop) {
            // Одно приземление засчитывается один раз: повторное касание в пределах нескольких кадров игнорируем.
            if (frame - p.lastHitFrame < HIT_COOLDOWN_FRAMES) continue;
            p.lastHitFrame = frame;

            const isFragile = p.kind === "breakable";
            if (isFragile) p.hits += 1;

            if (isFragile && p.hits >= BREAKABLE_HITS_TO_BREAK) {
              // Второе приземление: платформа ломается, игрок проваливается сквозь неё.
              p.broken = true;
              p.fallSpeed = 2.2;
              p.breakT = 0;
            } else {
              if (isFragile) p.wobble = CRACK_WOBBLE_FRAMES;
              player.y = p.y - PLAYER_H;
              // Пружина: попал на неё центром тела — летишь намного выше.
              const onSpring =
                p.spring >= 0 && Math.abs(player.x + PLAYER_W / 2 - (p.curX + p.spring)) <= SPRING_HALF_W + PLAYER_W * 0.3;
              if (onSpring) {
                player.vy = jumpVelocity * SPRING_BOOST;
                p.springT = 12;
              } else {
                player.vy = jumpVelocity;
              }
            }
            break;
          }
        }
      }

      // Рубины над платформами: касание корпусом
      for (const p of platforms) {
        if (p.wobble > 0) p.wobble -= 1;
        if (p.springT > 0) p.springT -= 1;
        if (p.broken) {
          p.y += p.fallSpeed;
          p.fallSpeed += 0.22;
          p.breakT += 1;
          continue;
        }
        if (p.ruby >= 0 && !p.rubyTaken) {
          const rx = p.curX + p.ruby;
          const ry = p.y - 22;
          if (
            player.x + PLAYER_W > rx - RUBY_R &&
            player.x < rx + RUBY_R &&
            player.y + PLAYER_H > ry - RUBY_R &&
            player.y < ry + RUBY_R
          ) {
            p.rubyTaken = true;
            collected += 1;
            setRubies(collected);
            lastEmitTs = -Infinity;
          }
        }
      }

      if (player.y - cameraY < WORLD_H * 0.35) {
        cameraY = player.y - WORLD_H * 0.35;
      }

      // Новые платформы сверху, старые снизу убираем (на месте, без аллокаций).
      fill();
      let w = 0;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (p.y - cameraY > WORLD_H + 60) continue;
        platforms[w++] = p;
      }
      platforms.length = w;

      const nextScore = Math.max(0, Math.floor(cameraStart - cameraY));
      if (nextScore !== score) {
        score = nextScore;
        const lv = levelIndexForScore(score);
        if (lv !== curLevel) {
          curLevel = lv;
          setLevel(lv + 1);
          if (lv > 0) {
            setThemeToast({ key: 1000 + lv, label: tRef.current("level", { n: lv + 1 }) });
            if (toastTimer !== null) window.clearTimeout(toastTimer);
            toastTimer = window.setTimeout(() => setThemeToast(null), THEME_TOAST_MS);
          }
        }
        if (background.setScore(score)) {
          const labelKey = DOODLE_THEMES[background.themeIndex].labelKey;
          if (labelKey) {
            setThemeToast({ key: background.themeIndex, label: tRef.current(labelKey) });
            if (toastTimer !== null) window.clearTimeout(toastTimer);
            toastTimer = window.setTimeout(() => setThemeToast(null), THEME_TOAST_MS);
          }
        }
        if (!winShown && score >= DOODLE_WIN_SCORE) {
          winShown = true;
          setThemeToast({ key: 5000, label: tRef.current("winToast") });
          if (toastTimer !== null) window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => setThemeToast(null), 2600);
        }
      }

      if (player.y - cameraY > WORLD_H + 40) {
        alive = false;
      }
    };

    const emit = (ts: number, force: boolean) => {
      if (!force && ts - lastEmitTs < EMIT_INTERVAL_MS && Math.abs(score - lastEmittedScore) < EMIT_SCORE_DELTA) {
        return;
      }
      lastEmitTs = ts;
      if (score !== lastEmittedScore || force) {
        lastEmittedScore = score;
        onScoreChangeRef.current(score);
      }
      onStateChangeRef.current?.({
        x: player.x,
        y: player.y,
        cameraY,
        score,
        alive,
        rubies: collected,
      });
    };

    const update = (ts: number = performance.now()) => {
      if (!alive) return;
      const dtMs = lastTs === null ? 0 : ts - lastTs;
      lastTs = ts;
      simT = Date.now() / 1000;
      background.update(dtMs / 1000);

      // Фиксированный шаг: на 90/120/144 Гц скорость игры такая же, как на 60 Гц.
      accumulator = Math.min(accumulator + dtMs, STEP_MS * MAX_STEPS_PER_FRAME);
      while (accumulator >= STEP_MS && alive) {
        step();
        accumulator -= STEP_MS;
      }

      draw();

      if (!alive) {
        emit(ts, true);
        setBestScore((prev) => {
          if (score > prev) {
            writeBest(score);
            return score;
          }
          return prev;
        });
        setFinalScore(score);
        setIsGameOver(true);
        setIsStarted(false);
        return;
      }

      emit(ts, false);
      frameRef.current = requestAnimationFrame(update);
    };

    frameRef.current = requestAnimationFrame(update);

    return () => {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [gravity, isStarted, jumpVelocity, open, world.h]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "ArrowLeft" || event.code === "KeyA") {
        keyLeftRef.current = true;
      }
      if (event.code === "ArrowRight" || event.code === "KeyD") {
        keyRightRef.current = true;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "ArrowLeft" || event.code === "KeyA") {
        keyLeftRef.current = false;
      }
      if (event.code === "ArrowRight" || event.code === "KeyD") {
        keyRightRef.current = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      keyLeftRef.current = false;
      keyRightRef.current = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <DesignBackdrop />
      <ChatBackgroundLayer id={appBg.id} dim={appBg.dim} fixed />
      {/* Небо игры — на всю ширину экрана, а игровая колонка (canvas ниже) остаётся по центру */}
      <canvas ref={bgCanvasRef} className={styles.bgCanvas} aria-hidden />
      <div
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-label={t("title")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            width={WORLD_W}
            height={world.h}
            onTouchStart={(e) => {
              touchXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchMove={(e) => {
              const start = touchXRef.current;
              const now = e.touches[0]?.clientX;
              if (start == null || now == null) return;
              const delta = now - start;
              setMoveDirection(
                delta < -8 ? "left" : delta > 8 ? "right" : null,
              );
            }}
            onTouchEnd={() => {
              setMoveDirection(null);
              touchXRef.current = null;
            }}
          />
          <div className={styles.hud} onClick={(e) => e.stopPropagation()}>
            <div className={styles.hudText}>
              <p className={styles.title}>{t("title")}</p>
              <p className={styles.scoreLine}>
                {t("me")}: {myScore} {isMyWinner ? "👑" : ""} · <RubyIcon size={13} /> {rubies} · {t("levelShort", { n: level })}
                {peerName ? <> · {peerName}: {peerScore} {isPeerWinner ? "👑" : ""}</> : null}
              </p>
              <p className={styles.bestLine}>
                {t("best", { score: bestScore })}
                {pingMs != null ? <> · {t("ping")}: {t("pingValue", { ms: pingMs })}</> : null}
              </p>
            </div>
            <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
              ×
            </button>
          </div>
          {hintDismissed ? null : <p className={styles.hintFloat}>{t("hint")}</p>}
          {rewardBanner ? (
            <div key={rewardBanner.key} className={styles.rewardBanner} role="status">
              {rewardBanner.emeralds > 0 ? t("rewardEmeralds", { n: rewardBanner.emeralds }) : t("rewardRubies", { n: rewardBanner.rubies })}
            </div>
          ) : null}
          {themeToast ? (
            <div key={themeToast.key} className={styles.themeToast} aria-live="polite">
              {themeToast.label}
            </div>
          ) : null}
          {!isStarted ? (
            <div className={styles.startOverlay}>
              {isGameOver ? (
                <div className={styles.result} role="status">
                  <p className={styles.resultTitle}>{t("gameOver")}</p>
                  <p className={styles.resultScore}>{finalScore}</p>
                  <p className={styles.resultBest}>
                    {finalScore >= bestScore && finalScore > 0 ? t("newBest") : t("best", { score: bestScore })}
                  </p>
                </div>
              ) : null}
              <button
                type="button"
                className={styles.startButton}
                onClick={() => {
                  onScoreChange(0);
                  setIsGameOver(false);
                  setHintDismissed(true);
                  setIsStarted(true);
                }}
              >
                {isGameOver ? t("restart") : t("start")}
              </button>
            </div>
          ) : null}
          <div className={styles.mobileControls} data-touch-controls>
            <button
            type="button"
            className={styles.controlButton}
            aria-label={t("moveLeft")}
            onTouchStart={() => setMoveDirection("left")}
            onTouchEnd={() => setMoveDirection(null)}
            onTouchCancel={() => setMoveDirection(null)}
            onMouseDown={() => setMoveDirection("left")}
            onMouseUp={() => setMoveDirection(null)}
            onMouseLeave={() => setMoveDirection(null)}
          >
            ←
          </button>
            <button
            type="button"
            className={styles.controlButton}
            aria-label={t("moveRight")}
            onTouchStart={() => setMoveDirection("right")}
            onTouchEnd={() => setMoveDirection(null)}
            onTouchCancel={() => setMoveDirection(null)}
            onMouseDown={() => setMoveDirection("right")}
            onMouseUp={() => setMoveDirection(null)}
            onMouseLeave={() => setMoveDirection(null)}
          >
            →
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
