"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronLeft, ChevronUp, Crown, Lock, Navigation, Trophy } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import SkinPreview from "../kingdomSkins";
import { CHAPTERS, SITES, territoriesOfChapter, type GoalDef } from "../kingdomMap";
import { centerOn, lruTouch, rectsOverlap, START_ZOOM, visibleRect, type Camera, type View } from "./campaignCamera";
import { artUrl, FRONTIER, lastMapChapter, MAP_BLEED_RECT, MAP_NODES, MAP_SEGMENTS, nodeOf, objectUrl, placeholderCount, ROUTE_END, TERRITORIES, TILE, tileRect, WORLD_BOUNDS, type MapObjectDef, type MapTerritory } from "./campaignConfig";
import { BUILD_KINDS, campaignFinished, completedCount, hasBoss, nodeState, normChapter, progressPercent, segmentGold, totalChapters, WIN_KINDS, type NodeState } from "./campaignProgress";
import CampaignFogLayer from "./CampaignFogLayer";
import { useCampaignCamera } from "./useCampaignCamera";
import styles from "./KingdomCampaignMap.module.scss";

const TILE_CACHE = 8;
const BW = WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0;
const BH = WORLD_BOUNDS.y1 - WORLD_BOUNDS.y0;
const FULL_W = TILE.w + TILE.bleed * 2;
const FULL_H = TILE.h + TILE.bleed * 2;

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

/** Куда смотрит камера: на точку текущей главы, а если её территория ещё не нарисована, на конец готового маршрута. */
const focusOf = (chapter: number) => (chapter <= lastMapChapter ? (nodeOf(chapter) ?? ROUTE_END) : ROUTE_END);

/** Условный номер панели «Дорога продолжается» (маркер за краем готовой карты). */
const FRONTIER_SEL = 0;

const ObjectView = memo(function ObjectView({ o, origin, hidden }: { o: MapObjectDef; origin: { x: number; y: number }; hidden?: boolean }) {
  if (hidden) return null;
  const url = objectUrl(o);
  const style: CSSProperties = { left: o.x - o.w / 2 - origin.x, top: o.y - o.h - origin.y, width: o.w, height: o.h };
  if (url) return <Image className={styles.obj} style={style} src={url} alt="" width={o.w} height={o.h} unoptimized loading="eager" draggable={false} />;
  return (
    <span className={`${styles.obj} ${styles.objPh} ${styles[`role_${o.role}`]}`} style={style}>
      <i>{o.label}</i>
    </span>
  );
});

const TerritoryView = memo(function TerritoryView({ terr, state }: { terr: MapTerritory; state: NodeState }) {
  const url = artUrl(terr);
  const r = MAP_BLEED_RECT(terr);
  return (
    <div className={styles.terr} data-theme={terr.theme} data-state={state} style={{ left: r.x0, top: r.y0, width: FULL_W, height: FULL_H }}>
      {url ? (
        <Image className={styles.terrArt} src={url} alt="" width={FULL_W} height={FULL_H} unoptimized loading="eager" draggable={false} />
      ) : (
        <span className={styles.terrPh}>
          <i>
            {terr.id} · {terr.artFile}
          </i>
        </span>
      )}
      {terr.objects.map((o) => (
        <ObjectView key={o.id} o={o} origin={{ x: r.x0, y: r.y0 }} hidden={o.role === "boss" && state !== "done"} />
      ))}
    </div>
  );
});

function Thumb({ chapter }: { chapter: number }) {
  const terr = TERRITORIES.find((x) => x.chapter === chapter);
  const url = terr ? artUrl(terr) : null;
  const rect = terr ? tileRect(terr) : null;
  const pos = terr && rect ? `${Math.round(((terr.node.x - rect.x0 + TILE.bleed) / FULL_W) * 100)}% ${Math.round(((terr.node.y - rect.y0 + TILE.bleed) / FULL_H) * 100)}%` : "50% 50%";
  return (
    <span className={styles.thumb} data-theme={terr?.theme ?? "valley"} style={url ? { backgroundImage: `url(${url})`, backgroundSize: "260%", backgroundPosition: pos } : undefined} aria-hidden>
      {!url ? <Crown size={20} /> : null}
    </span>
  );
}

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

  const [loaded, setLoaded] = useState<string[]>([]);
  const [sel, setSel] = useState<number | null>(initialSel ?? null);
  const [open, setOpen] = useState(true);

  const onSettle = useCallback((c: Camera, v: View) => {
    if (v.w <= 0) return;
    const vr = visibleRect(c, v, 320);
    const vis = TERRITORIES.filter((tt) => rectsOverlap(vr, MAP_BLEED_RECT(tt))).map((tt) => tt.id);
    setLoaded((prev) => {
      const next = lruTouch(prev, vis, TILE_CACHE);
      return next.length === prev.length && next.every((id, i) => id === prev[i]) ? prev : next;
    });
  }, []);
  const initialCamera = useCallback((v: View) => {
    const f = focusOf(initial);
    return centerOn(v, f.x, f.y, START_ZOOM, 0.46);
  }, [initial]);
  const { viewportRef, worldRef, flyToPoint, needsLift, wasDragging } = useCampaignCamera({ bounds: WORLD_BOUNDS, reducedMotion: reduced, onSettle, initialCamera });

  // перелёт к новой текущей точке, когда этап сменился при открытой карте
  const lastShown = useRef(shown);
  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    flyToPoint(focusOf(shown), { yFrac: 0.46, ms: 900 });
  }, [shown, flyToPoint]);

  const goHome = useCallback(() => flyToPoint(focusOf(shown), { z: START_ZOOM, yFrac: 0.42, ms: 650 }), [shown, flyToPoint]);

  const choose = useCallback(
    (chapter: number, at: { x: number; y: number }) => {
      if (wasDragging()) return;
      setSel(chapter);
      setOpen(true);
      // точка не должна оказаться под нижней панелью
      if (needsLift(at)) flyToPoint(at, { yFrac: 0.3, ms: 450 });
    },
    [flyToPoint, needsLift, wasDragging],
  );

  const done = completedCount(shown);
  const total = totalChapters();
  const pct = progressPercent(shown);
  const beyondMap = shown > lastMapChapter;
  const sheepAt = !finished && !beyondMap ? nodeOf(shown) : undefined;
  const devPlaceholders = process.env.NODE_ENV !== "production" ? placeholderCount() : 0;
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
          <Thumb chapter={chapter} />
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
        <div className={styles.world} ref={worldRef} data-reduced={reduced ? "1" : undefined}>
          {TERRITORIES.filter((tt) => loaded.includes(tt.id)).map((tt) => (
            <TerritoryView key={tt.id} terr={tt} state={nodeState(tt.chapter, shown)} />
          ))}
          <CampaignFogLayer current={shown} reduced={reduced} />
          <svg className={styles.roads} style={{ left: WORLD_BOUNDS.x0, top: WORLD_BOUNDS.y0, width: BW, height: BH }} viewBox={`${WORLD_BOUNDS.x0} ${WORLD_BOUNDS.y0} ${BW} ${BH}`} aria-hidden>
            {/* слои: сначала все основания, затем свечение и золото, чтобы на общих участках (развилки) золото не перекрывалось серым */}
            {(["edge", "bed", "glow", "gold"] as const).map((layer) => (
              <g key={layer}>
                {MAP_SEGMENTS.map((seg) => {
                  const gold = segmentGold(seg, shown);
                  const cls = `${styles[layer]} ${gold ? styles.isGold : styles.isGrey}`;
                  const norm = layer === "glow" || layer === "gold" ? 1 : undefined;
                  return (
                    <g key={seg.id}>
                      <path className={cls} d={seg.d} pathLength={norm} />
                      {seg.seaD ? <path className={`${cls} ${styles.sea}`} d={seg.seaD} pathLength={norm} /> : null}
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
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

      {devPlaceholders > 0 ? <p className={styles.devBadge}>placeholders: {devPlaceholders}</p> : null}

      <div className={styles.bottom}>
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
