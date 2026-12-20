"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronLeft, ChevronUp, Crown, Lock, Map as MapIcon, Navigation, Trophy } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import SkinPreview from "../kingdomSkins";
import { CHAPTERS, SITES, territoriesOfChapter, type GoalDef } from "../kingdomMap";
import { centerOn, startZoomFor, type Camera, type View } from "./campaignCamera";
import { DETAIL_ZOOM, focusOf, FRONTIER, lastMapChapter, MAP_NODES, WORLD_BOUNDS, type Pt } from "./campaignConfig";
import { BUILD_KINDS, campaignFinished, completedCount, hasBoss, nodeState, normChapter, progressPercent, totalChapters, WIN_KINDS, type NodeState } from "./campaignProgress";
import { seedOf } from "./campaignScene";
import { CampaignWorldRenderer } from "./campaignWorldRenderer";
import { useCampaignCamera } from "./useCampaignCamera";
import styles from "./KingdomCampaignMap.module.scss";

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
  mode: "solo" | "coop";
  partnerName: string | null;
  mySkin: number;
  /** null: облик напарника неизвестен (например, из лобби) - рисуем стандартную овечку. */
  partnerSkin: number | null;
  /** Живой прогресс заданий текущей главы; есть только внутри игры. */
  goalProgress?: readonly { have: number; need: number; done: boolean }[] | null;
  goalLabel: (g: GoalDef) => string;
  /** Ключ localStorage для анимации «глава пройдена → дорога золотится, туман рассеивается». */
  seenKey?: string;
  /** Список королевств для компактного выбора (из лобби, если их несколько). */
  rooms?: readonly CampaignRoom[];
  roomCode?: string;
  onSelectRoom?: (code: string) => void;
  /** Глава, панель которой открыта сразу (глубокая ссылка, стенд). */
  initialSel?: number;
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

/** Условный номер панели «Дорога продолжается» (маркер за краем готовой карты). */
const FRONTIER_SEL = 0;

export default function KingdomCampaignMap(props: CampaignMapProps) {
  const { current, mode, partnerName, mySkin, partnerSkin, goalProgress, goalLabel, seenKey, rooms, roomCode, onSelectRoom, initialSel, onContinue, onClose } = props;
  const t = useTranslations("kingdom");
  const reduced = usePrefersReducedMotion();
  const cur = normChapter(current);
  const finished = campaignFinished(cur);

  // Показываемый этап: если с прошлого открытия глава завершилась, сначала рисуем старое состояние, затем «открываем» новое.
  const [initial] = useState(() => {
    const seen = readSeen(seenKey);
    return seen >= 1 && seen < cur ? seen : cur;
  });
  const [shown, setShown] = useState(initial);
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

  const [sel, setSel] = useState<number | null>(initialSel ?? null);
  const [open, setOpen] = useState(true);

  // Состояние цели «построить» у текущей главы: из живых заданий (внутри игры). Из лобби их нет: здание текущей главы не считаем построенным.
  const goalDone = useMemo(() => {
    if (!goalProgress) return undefined;
    const goals = CHAPTERS[cur - 1]?.goals ?? [];
    return (siteId: number) => goals.some((g, i) => g.kind === "build" && g.site === siteId && !!goalProgress[i]?.done);
  }, [goalProgress, cur]);
  const seed = useMemo(() => seedOf(roomCode ?? seenKey), [roomCode, seenKey]);

  // Мир: один canvas, свой цикл кадров. Кадры идут только пока карта открыта и видна; при закрытии всё освобождается.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CampaignWorldRenderer | null>(null);
  const dirty = useRef(true);
  const camState = useRef<() => { cam: Camera; view: View }>(() => ({ cam: { x: 0, y: 0, z: 1 }, view: { w: 0, h: 0 } }));
  const reducedRef = useRef(reduced);
  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const onCamera = useCallback(() => {
    dirty.current = true;
  }, []);
  const initialCamera = useCallback(
    (v: View) => {
      // обзор: между первой точкой и текущей, чтобы в кадре был весь пройденный путь
      const f = focusOf(initial);
      const o = focusOf(1);
      return centerOn(v, (f.x + o.x) / 2, (f.y + o.y) / 2, startZoomFor(v, WORLD_BOUNDS), 0.46);
    },
    [initial],
  );
  const { viewportRef, worldRef, flyToPoint, needsLift, wasDragging, state: cameraState } = useCampaignCamera({ bounds: WORLD_BOUNDS, reducedMotion: reduced, onSettle: () => {}, initialCamera, onCamera });
  useEffect(() => {
    camState.current = cameraState;
  }, [cameraState]);

  useEffect(() => {
    const cv = canvasRef.current;
    const vp = viewportRef.current;
    if (!cv || !vp) return;
    const r = new CampaignWorldRenderer(cv);
    rendererRef.current = r;
    const resize = () => {
      const b = vp.getBoundingClientRect();
      r.resize(b.width, b.height, Math.min(2, window.devicePixelRatio || 1));
      dirty.current = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(vp);
    resize();
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const idle = !reducedRef.current && now - last >= 33;
      if (!dirty.current && !r.animating && !idle) return;
      last = now;
      dirty.current = false;
      const { cam, view } = camState.current();
      if (view.w > 0) r.draw(cam, now);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      r.dispose();
      rendererRef.current = null;
    };
  }, [viewportRef]);

  useEffect(() => {
    rendererRef.current?.setState({ seed, cur: shown, goalDone, reduced });
    dirty.current = true;
  }, [seed, shown, goalDone, reduced]);

  // перелёт к новой текущей точке, когда этап сменился при открытой карте
  const lastShown = useRef(shown);
  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    flyToPoint(focusOf(shown), { yFrac: 0.46, ms: 900 });
  }, [shown, flyToPoint]);

  const goHome = useCallback(() => flyToPoint(focusOf(shown), { z: DETAIL_ZOOM, yFrac: 0.4, ms: 700 }), [shown, flyToPoint]);
  const goOverview = useCallback(() => {
    const { view } = camState.current();
    flyToPoint(focusOf(shown), { z: startZoomFor(view, WORLD_BOUNDS), yFrac: 0.46, ms: 800 });
  }, [shown, flyToPoint]);

  const choose = useCallback(
    (chapter: number, at: Pt) => {
      if (wasDragging()) return;
      setSel(chapter);
      setOpen(true);
      // территория открыта: камера плавно приближается к ней (над панелью); закрытая: только подъём из-под панели
      if (chapter >= 1 && nodeState(chapter, shown) !== "locked") flyToPoint(at, { z: DETAIL_ZOOM, yFrac: 0.32, ms: 800 });
      else if (needsLift(at)) flyToPoint(at, { yFrac: 0.3, ms: 450 });
    },
    [flyToPoint, needsLift, shown, wasDragging],
  );

  const done = completedCount(shown);
  const total = totalChapters();
  const pct = progressPercent(shown);
  const beyondMap = shown > lastMapChapter;
  const sheepAt = !finished && !beyondMap ? MAP_NODES.find((n) => n.chapter === shown) : undefined;
  const partnerLine = mode === "solo" ? t("chapters.map.solo") : partnerName ? t("chapters.map.withPartner", { name: partnerName }) : t("chapters.map.alone");
  const sheepSet = useMemo(() => (mode === "coop" ? [mySkin, partnerSkin ?? 0] : [mySkin]), [mode, mySkin, partnerSkin]);

  const panel = (chapter: number) => {
    if (chapter === FRONTIER_SEL) {
      return (
        <div className={styles.sheetBody}>
          <p className={styles.desc}>{finished ? t("chapters.map.finishedText") : t("chapters.map.frontierText", { n: shown, name: t(`chapters.list.${shown}.title`) })}</p>
        </div>
      );
    }
    const def = CHAPTERS[chapter - 1];
    const st = nodeState(chapter, shown);
    if (!def) return null;
    if (st === "locked") {
      return (
        <div className={styles.sheetBody}>
          <p className={styles.lockedLine}>
            <Lock size={15} aria-hidden /> {t("chapters.map.unlock", { n: chapter - 1 })}
          </p>
        </div>
      );
    }
    const wins = def.goals.filter((g) => WIN_KINDS.has(g.kind));
    const built = def.goals.filter((g) => BUILD_KINDS.has(g.kind));
    const lands = st === "done" ? territoriesOfChapter(chapter) : [];
    return (
      <div className={styles.sheetBody}>
        <div className={styles.sheetTop}>
          <p className={styles.desc}>{t(`chapters.list.${chapter}.goal`)}</p>
        </div>
        <h4>{t("chapters.map.tasks")}</h4>
        <ul className={styles.goals}>
          {def.goals.map((g, i) => {
            const pr = st === "current" ? goalProgress?.[i] : undefined;
            const ok = st === "done" || !!pr?.done;
            return (
              <li key={i} className={ok ? styles.ok : ""}>
                {ok ? <Check size={13} aria-hidden /> : <span className={styles.dot} aria-hidden />}
                <span>{goalLabel(g)}</span>
                {pr ? (
                  <em>
                    {pr.have}/{pr.need}
                  </em>
                ) : null}
              </li>
            );
          })}
        </ul>
        {st === "done" && wins.length ? (
          <>
            <h4>{t("chapters.map.wins")}</h4>
            <ul className={styles.tags}>
              {[...new Set(wins.map(goalLabel))].map((l) => (
                <li key={l}>
                  <Trophy size={12} aria-hidden /> {l}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {st === "done" && built.length ? (
          <>
            <h4>{t("chapters.map.built")}</h4>
            <ul className={styles.tags}>
              {[...new Set(built.map((g) => (g.kind === "build" ? t(`buildings.${SITES[g.site].type}`) : goalLabel(g))))].map((l) => (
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
          <span className={styles.reward}>
            {t("chapters.map.reward")}: <RubyIcon size="1em" />+{def.rubies}
          </span>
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

  const selState: NodeState | null = sel === null || sel === FRONTIER_SEL ? null : nodeState(sel, shown);
  const sheetTitle = sel === null ? "" : sel === FRONTIER_SEL ? (finished ? t("chapters.map.finishedTitle") : t("chapters.map.frontier")) : selState === "locked" ? t("chapters.map.chapterN", { n: sel }) : t(`chapters.list.${sel}.title`);
  const statusLabel = sel === FRONTIER_SEL ? "" : selState === "done" ? t("chapters.map.status.done") : selState === "current" ? t("chapters.map.status.current") : t("chapters.map.status.closed");

  return (
    <div className={styles.root}>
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
          <b>{t("chapters.map.chaptersDone", { done, total })}</b>
          <span className={styles.bar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("chapters.title")}>
            <span style={{ width: `${pct}%` }} />
          </span>
        </div>
      </header>

      <div className={styles.viewport} ref={viewportRef} tabIndex={0} role="application" aria-label={t("chapters.map.aria")}>
        <canvas ref={canvasRef} className={styles.worldCanvas} aria-hidden />
        <div className={styles.world} ref={worldRef} data-reduced={reduced ? "1" : undefined}>
          {MAP_NODES.map((n) => {
            const st = nodeState(n.chapter, shown);
            return (
              <button
                key={n.chapter}
                type="button"
                className={`${styles.node} ${styles[st]} ${sel === n.chapter ? styles.sel : ""}`}
                style={{ left: n.x, top: n.y }}
                onClick={() => choose(n.chapter, n)}
                aria-label={st === "locked" ? `${t("chapters.map.chapterN", { n: n.chapter })} · ${t("chapters.map.status.closed")}` : `${t("chapters.map.chapterN", { n: n.chapter })} · ${t(`chapters.list.${n.chapter}.title`)}`}
              >
                <span className={styles.nodeScale}>
                  <span className={styles.medal}>
                    <b>{n.chapter}</b>
                    {st === "done" ? (
                      <span className={styles.tick}>
                        <Check size={11} strokeWidth={3.2} aria-hidden />
                      </span>
                    ) : null}
                    {st === "locked" ? (
                      <span className={styles.lock}>
                        <Lock size={11} aria-hidden />
                      </span>
                    ) : null}
                    {st === "done" && hasBoss(n.chapter) ? (
                      <span className={styles.win}>
                        <Trophy size={11} aria-hidden />
                      </span>
                    ) : null}
                  </span>
                  {st !== "locked" ? <span className={styles.cap}>{t(`chapters.list.${n.chapter}.title`)}</span> : null}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            className={`${styles.node} ${styles.frontier} ${styles.locked} ${sel === FRONTIER_SEL ? styles.sel : ""}`}
            style={{ left: FRONTIER.x, top: FRONTIER.y }}
            onClick={() => choose(beyondMap || finished ? FRONTIER_SEL : lastMapChapter + 1, FRONTIER)}
            aria-label={t("chapters.map.frontier")}
          >
            <span className={styles.nodeScale}>
              <span className={styles.medal}>{finished ? <Crown size={20} aria-hidden /> : <b>…</b>}</span>
              <span className={styles.cap}>{t("chapters.map.frontier")}</span>
            </span>
          </button>
          {sheepAt ? (
            <div className={styles.sheep} style={{ left: sheepAt.x, top: sheepAt.y }} aria-hidden data-reduced={reduced ? "1" : undefined}>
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
      </div>

      <div className={styles.bottom}>
        <button type="button" className={styles.locate} onClick={goOverview} aria-label={t("chapters.map.overview")} title={t("chapters.map.overview")}>
          <MapIcon size={20} aria-hidden />
        </button>
        <button type="button" className={styles.locate} onClick={goHome} aria-label={t("chapters.map.recenter")} title={t("chapters.map.recenter")}>
          <Navigation size={20} aria-hidden />
        </button>
        {sel !== null ? (
          <section className={`${styles.sheet} ${open ? styles.sheetOpen : ""}`} data-state={selState ?? undefined} aria-label={sheetTitle}>
            <button type="button" className={styles.sheetHead} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? t("chapters.map.collapse") : t("chapters.map.expand")}>
              <span className={styles.sheetNum}>{sel === FRONTIER_SEL ? finished ? <Crown size={16} aria-hidden /> : <Navigation size={15} aria-hidden /> : sel}</span>
              <span className={styles.sheetTitle}>
                <b>{sheetTitle}</b>
                <small className={styles[`st_${selState}`]}>{statusLabel}</small>
              </span>
              {open ? <ChevronDown size={20} aria-hidden /> : <ChevronUp size={20} aria-hidden />}
            </button>
            {open ? panel(sel) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
