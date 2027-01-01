"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, Minus, PanelRight, Plus, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getDirectApiOrigin } from "@/lib/apiBase";
import { suspendAppBackground } from "@/lib/appBackgroundStore";
import { getAuthToken } from "@/lib/auth";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { KingdomClient } from "./kingdomClient";
import { ISO_X, ISO_Y, SITES, interiorAt } from "./kingdomMap";
import { KingdomRenderer } from "./kingdomRender";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { QUALITY } from "./kingdomGraphics";
import { RES_EMOJI } from "./KingdomPanel";
import s from "./KingdomObserver.module.scss";

type Problem = "ended" | "denied" | "notfound" | "busy" | "error";

interface Info {
  name: string;
  chapter: number;
  mode: "solo" | "coop";
  population: number;
  players: { slot: number; name: string; online: boolean; hp: number; carry: number; inside: boolean }[];
  store: [string, number][];
  buildings: { type: string; level: number; count: number }[];
}

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.8;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
const project = (x: number, y: number) => ({ sx: (x - y) * ISO_X, sy: (x + y) * ISO_Y });

function infoOf(w: KingdomWorld): Info {
  const buildings = new Map<string, { type: string; level: number; count: number }>();
  w.sites.forEach((st, i) => {
    const def = SITES[i];
    if (!def || !st.built) return;
    const key = `${def.type}:${st.level}`;
    const row = buildings.get(key) ?? { type: def.type, level: st.level, count: 0 };
    row.count++;
    buildings.set(key, row);
  });
  return {
    name: w.name,
    chapter: w.chapter,
    mode: w.mode,
    population: w.population,
    players: w.players.filter(Boolean).map((p) => ({ slot: p.slot, name: p.name, online: p.online, hp: p.hp, carry: p.carry.length, inside: interiorAt(p.x, p.y) >= 0 })),
    store: Object.entries(w.store).filter(([, n]) => n > 0),
    buildings: [...buildings.values()].sort((a, b) => a.type.localeCompare(b.type) || a.level - b.level),
  };
}

/**
 * Административное наблюдение за королевством: только картинка, свободная камера и сводка. Здесь намеренно нет ни
 * управления, ни чата, ни голоса - на сервер не уходит ничего, кроме билета наблюдателя.
 */
export default function KingdomObserver({ code }: { code: string }) {
  const t = useTranslations("kingdomObserver");
  const tg = useTranslations("kingdom");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<KingdomWorld | null>(null);
  const camRef = useRef({ sx: 0, sy: 0, zoom: 0.8 });
  const rendererRef = useRef<KingdomRenderer | null>(null);
  const namesRef = useRef<Record<string, string>>({});
  const followRef = useRef<number | null>(null);
  const [follow, setFollow] = useState<number | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [link, setLink] = useState(true);
  const [panel, setPanel] = useState(() => typeof window !== "undefined" && window.innerWidth >= 900);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    namesRef.current = Object.fromEntries([...new Set(SITES.map((d) => d.type))].map((type) => [type, tg(`buildings.${type}`)]));
  }, [tg]);

  const track = useCallback((slot: number | null) => {
    followRef.current = slot;
    setFollow(slot);
  }, []);
  const zoomBy = useCallback((k: number) => {
    camRef.current.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camRef.current.zoom * k));
  }, []);
  const pan = useCallback((dx: number, dy: number) => {
    const scale = rendererRef.current?.scale || 1;
    track(null);
    camRef.current.sx += dx / scale;
    camRef.current.sy += dy / scale;
  }, [track]);

  useEffect(() => {
    let client: KingdomClient | null = null;
    let dead = false;
    let centred = false;
    void hubFetch<{ ticket: string }>(`/admin/games/kingdom/rooms/${code}/observe`, { method: "POST" })
      .then(({ ticket }) => {
        const token = getAuthToken();
        if (dead || !token) return;
        client = new KingdomClient({
          url: `${getDirectApiOrigin()}/kingdom`,
          token,
          onWelcome: (w: WelcomeMsg) => {
            const world = new KingdomWorld(w, performance.now());
            worldRef.current = world;
            if (!centred) {
              centred = true;
              const first = world.players.find((p) => p?.online) ?? world.players.find(Boolean);
              const at = project(first?.x ?? SITES[0].x, first?.y ?? SITES[0].y);
              camRef.current = { ...camRef.current, ...at };
              if (first) track(first.slot);
            }
            setProblem(null);
            setInfo(infoOf(world));
          },
          onSnapshot: (m) => worldRef.current?.applySnapshot(m, performance.now()),
          onPartner: (m) => worldRef.current?.applyPartner(m),
          onExpedition: (m) => worldRef.current?.applyEx(m, performance.now()),
          onReward: () => {},
          onError: (e) => {
            if (e !== "connect") setProblem(e === "notfound" ? "notfound" : e === "busy" ? "busy" : "error");
          },
          onLink: setLink,
          onClosed: (reason) => {
            worldRef.current = null;
            setProblem(reason === "revoked" ? "ended" : "notfound");
          },
        });
        client.observe(ticket);
      })
      .catch((e: { status?: number }) => {
        if (!dead) setProblem(e?.status === 403 || e?.status === 401 ? "denied" : e?.status === 404 ? "notfound" : "error");
      });
    return () => {
      dead = true;
      client?.dispose();
      worldRef.current = null;
    };
  }, [code, attempt, track]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const renderer = new KingdomRenderer(cv);
    rendererRef.current = renderer;
    const release = suspendAppBackground();
    const fit = () => renderer.resize(window.innerWidth, window.innerHeight, Math.min(QUALITY.balanced.dpr, window.devicePixelRatio || 1));
    fit();
    window.addEventListener("resize", fit);
    const held = new Set<string>();
    const onKey = (e: KeyboardEvent) => {
      if (!KEYS[e.code]) return;
      e.preventDefault();
      if (e.type === "keydown") held.add(e.code);
      else held.delete(e.code);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    let raf = 0;
    let last = performance.now();
    let lastInfo = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // не чаще 60 кадров в секунду: на экранах 120 Гц наблюдение рисовало бы вдвое больше без видимой пользы
      if (now - last < 1000 / QUALITY.high.fps - 2) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      for (const k of held) pan(KEYS[k][0] * 600 * dt, KEYS[k][1] * 600 * dt);
      const w = worldRef.current;
      if (!w) return;
      w.update(now);
      const p = followRef.current === null ? null : w.players[followRef.current];
      if (p) {
        const at = project(p.x, p.y);
        const k = 1 - Math.pow(0.002, dt);
        camRef.current.sx += (at.sx - camRef.current.sx) * k;
        camRef.current.sy += (at.sy - camRef.current.sy) * k;
      }
      renderer.freeCam = camRef.current;
      renderer.draw(w, now, { hint: false, dark: false, names: namesRef.current, useHint: "", quality: QUALITY.balanced, flashes: false });
      renderer.parrots(w, now);
      if (now - lastInfo >= 1000) {
        lastInfo = now;
        setInfo(infoOf(w));
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      renderer.dispose();
      rendererRef.current = null;
      release();
    };
  }, [pan]);

  // перетаскивание одним пальцем/мышью и щипок двумя
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      if (before > 0) zoomBy(Math.hypot(next.x - other.x, next.y - other.y) / before);
    } else pan(prev.x - next.x, prev.y - next.y);
    pointers.current.set(e.pointerId, next);
  };
  const onPointerUp = (e: React.PointerEvent) => void pointers.current.delete(e.pointerId);

  return (
    <div className={s.root}>
      <canvas
        ref={canvasRef}
        className={s.canvas}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)}
      />

      <header className={s.banner}>
        <span className={s.mode}>
          <Eye size={18} aria-hidden />
          {t("banner")}
        </span>
        <span className={s.title}>{info?.name || code}</span>
        <Link className={s.back} href="/admin?tab=kingdoms">
          <X size={16} aria-hidden />
          {t("back")}
        </Link>
      </header>

      <div className={s.tools}>
        <button type="button" onClick={() => zoomBy(1.2)} aria-label={t("zoomIn")}><Plus size={18} aria-hidden /></button>
        <button type="button" onClick={() => zoomBy(1 / 1.2)} aria-label={t("zoomOut")}><Minus size={18} aria-hidden /></button>
        <button type="button" onClick={() => setPanel((v) => !v)} aria-label={t("info")} aria-pressed={panel}><PanelRight size={18} aria-hidden /></button>
      </div>

      {panel && info ? (
        <aside className={s.panel}>
          <p className={s.line}>
            {t("chapter", { n: info.chapter })} · {t(info.mode === "solo" ? "solo" : "coop")} · {t("population", { n: info.population })}
          </p>
          <h2>{t("players")}</h2>
          {info.players.map((p) => (
            <button type="button" key={p.slot} className={s.player} data-on={follow === p.slot} onClick={() => track(follow === p.slot ? null : p.slot)}>
              <span className={s.dot} data-online={p.online} />
              <b>{p.name}</b>
              <small>
                {p.online ? t("online") : t("offline")} · ❤ {p.hp} · 🎒 {p.carry}
                {p.inside ? ` · ${t("inside")}` : ""}
              </small>
            </button>
          ))}
          <p className={s.hint}>{t("followHint")}</p>
          <h2>{t("resources")}</h2>
          {info.store.length ? (
            <ul className={s.chips}>
              {info.store.map(([c, n]) => (
                <li key={c} title={tg(`res.${c}`)}>
                  <span aria-hidden>{RES_EMOJI[c]}</span> {tg(`res.${c}`)} <b>{n}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.hint}>{t("empty")}</p>
          )}
          <h2>{t("buildings")}</h2>
          {info.buildings.length ? (
            <ul className={s.chips}>
              {info.buildings.map((b) => (
                <li key={`${b.type}:${b.level}`}>
                  {tg(`buildings.${b.type}`)} · {t("level", { n: b.level })}
                  {b.count > 1 ? <b> ×{b.count}</b> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.hint}>{t("empty")}</p>
          )}
        </aside>
      ) : null}

      {problem || !info || !link ? (
        <div className={s.status} role="status">
          <p>{problem ? t(`problem.${problem}`) : !info ? t("loading") : t("reconnecting")}</p>
          {problem === "ended" || problem === "error" || problem === "busy" ? (
            <button type="button" onClick={() => { setProblem(null); setAttempt((n) => n + 1); }}>{t("retry")}</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
