"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Gift, Undo2, Users, Volume2, VolumeX, X } from "lucide-react";
import s from "./BethlehemScreen.module.scss";
import { ITEM_KINDS, STAR_ICON_PATH, drawItem, type ItemKind } from "./bethlehemArt";
import { MIN_GAP, angelAt, canPlace, drawScene2, extentFor, makeCam2, screenToWorld, type PlacedView } from "./bethlehemScene";
import { connectBethlehem, type BSock, type GiftTuple, type InitMsg, type MineTuple, type PlaceRes } from "./bethlehemNet";
import { createMusic, type Music } from "./bethlehemMusic";

const MUSIC_KEY = "bethlehemMusicOff";
const TRUMPET_EVERY_MS = 6000;
const NOTE_MAX = 140;
const MAX_GIFTS = 3;
const FRAME_MS = 1000 / 30;

function Thumb({ kind }: { kind: ItemKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    const d = 2;
    cv.width = 96 * d;
    cv.height = 96 * d;
    g.scale(d, d);
    drawItem(g, kind, 48, 80, 1.1, 0, 0.5, 0.28);
  }, [kind]);
  return <canvas ref={ref} aria-hidden />;
}

interface Gift extends PlacedView {
  id: number;
}
const toGift = (t: GiftTuple, born?: number): Gift => ({ id: t[0], kind: ITEM_KINDS[t[1]] ?? "gift", x: t[2], y: t[3], ph: (t[0] * 2.399) % 6.28, born });

type Mode = "idle" | "catalog" | "place" | "mine" | "edit";
interface Tip {
  x: number;
  y: number;
  name: string;
  note: string | null;
}

/** Страница «Вифлеем»: общая сцена, каталог, размещение дара, подсказки, музыка. `connect` подменяется в тестовом стенде. */
export default function BethlehemScreen({ connect = connectBethlehem }: { connect?: () => Promise<BSock | null> }) {
  const t = useTranslations("bethlehem");
  const cv = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [sel, setSel] = useState<ItemKind>("lantern");
  const [note, setNote] = useState("");
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [extent, setExtent] = useState(extentFor(0));
  const [stats, setStats] = useState({ gifts: 0, users: 0 });
  const [left, setLeft] = useState(MAX_GIFTS);
  /** Свои дары: id -> записка. */
  const [mine, setMine] = useState<Map<number, string | null>>(new Map());
  const [editId, setEditId] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  const [online, setOnline] = useState(false);
  const [greet, setGreet] = useState(true);
  const [tip, setTip] = useState<Tip | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const sockRef = useRef<BSock | null>(null);
  const musicRef = useRef<Music | null>(null);
  const musicWanted = useRef(true);

  // состояние для цикла рисования читается из ref: цикл не пересоздаётся на каждое изменение
  const live = useRef({ gifts, extent, mode, ghost, sel, mine, editId });
  useEffect(() => {
    live.current = { gifts, extent, mode, ghost, sel, mine, editId };
  });
  const view = useRef({ zoom: 1, panX: 0, panY: 0 });
  const camRef = useRef({ W: 1, H: 1, S: 1, ox: 0, oy: 0 });

  const showToast = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2600);
  }, []);

  // ---------------------------------------------------------------- сеть
  useEffect(() => {
    let dead = false;
    let sock: BSock | null = null;
    void connect().then((sk) => {
      if (dead || !sk) {
        sk?.disconnect();
        return;
      }
      sock = sk;
      sockRef.current = sk;
      sk.on("connect", (() => setOnline(true)) as never);
      sk.on("disconnect", (() => setOnline(false)) as never);
      sk.on("init", ((m: InitMsg) => {
        setOnline(true);
        setOpen(m.open);
        setExtent(m.extent);
        setStats(m.stats);
        setLeft(m.left);
        setMine(new Map(m.mine ?? []));
        setGifts(m.gifts.map((g) => toGift(g)));
      }) as never);
      sk.on("gift", ((g: GiftTuple) => setGifts((cur) => (cur.some((x) => x.id === g[0]) ? cur : [...cur, toGift(g, performance.now())]))) as never);
      sk.on("rm", ((id: number) => setGifts((cur) => cur.filter((x) => x.id !== id))) as never);
      sk.on("stats", ((m: { gifts: number; users: number; extent: number }) => {
        setStats({ gifts: m.gifts, users: m.users });
        setExtent(m.extent);
      }) as never);
      sk.on("mine", ((m: { left: number; mine: MineTuple[] }) => {
        setLeft(m.left);
        setMine(new Map(m.mine));
      }) as never);
    });
    return () => {
      dead = true;
      sock?.disconnect();
      sockRef.current = null;
    };
  }, [connect]);

  // ---------------------------------------------------------------- музыка
  useEffect(() => {
    musicRef.current = createMusic();
    try {
      musicWanted.current = localStorage.getItem(MUSIC_KEY) !== "1";
    } catch {
      /* без хранилища: по умолчанию включена */
    }
    return () => musicRef.current?.stop();
  }, []);
  const toggleMusic = () => {
    const m = musicRef.current;
    if (!m) return;
    if (m.playing) {
      m.stop();
      setMusicOn(false);
      musicWanted.current = false;
      try { localStorage.setItem(MUSIC_KEY, "1"); } catch { /* ignore */ }
    } else {
      m.start();
      setMusicOn(true);
      musicWanted.current = true;
      try { localStorage.removeItem(MUSIC_KEY); } catch { /* ignore */ }
    }
  };
  /** Первый жест пользователя запускает музыку (iOS не даёт звук без жеста), если её не выключали. */
  const firstGesture = (e: { target: EventTarget | null }) => {
    if ((e.target as HTMLElement | null)?.closest?.("[data-music]")) return;
    const m = musicRef.current;
    if (m && !m.playing && musicWanted.current) {
      m.start();
      setMusicOn(true);
      musicWanted.current = true;
    }
    setGreet(false);
  };
  useEffect(() => {
    const onVis = () => {
      const m = musicRef.current;
      if (document.hidden) m?.stop();
      else if (m && musicWanted.current && musicOn) m.start();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [musicOn]);

  useEffect(() => {
    const id = setTimeout(() => setGreet(false), 6500);
    return () => clearTimeout(id);
  }, []);

  // ---------------------------------------------------------------- рисование (30 к/с, стоит на паузе при скрытой вкладке)
  useEffect(() => {
    const el = cv.current!;
    const g = el.getContext("2d")!;
    let raf = 0;
    let last = 0;
    let trumpeted = -Infinity;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - last < FRAME_MS) return;
      last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) {
        el.width = Math.round(W * dpr);
        el.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = live.current;
      const mobile = W < 640;
      const placing = L.mode === "place";
      const v = view.current;
      const cam = makeCam2(W, H, { extent: L.extent, zoom: v.zoom, panX: v.panX, panY: v.panY, top: mobile ? 118 : 90, bottom: placing ? (mobile ? 270 : 230) : mobile ? 150 : 130, margin: mobile ? 6 : 40 });
      camRef.current = { W, H, ...cam };
      const list: PlacedView[] = L.mode === "edit" ? L.gifts.map((it) => (it.id === L.editId ? { ...it, sel: true } : it)) : L.gifts;
      const all = L.ghost && placing ? [...list, { kind: L.sel, x: L.ghost.x, y: L.ghost.y, ph: 1, ghost: true, bad: !spotOk(L.ghost.x, L.ghost.y, L.extent, list) }] : list;
      drawScene2(g, W, H, now, cam, all, { extent: L.extent });
      // ангелы трубят, пока висят над вертепом
      if (now - trumpeted > TRUMPET_EVERY_MS && angelAt(0, now).playing && musicRef.current?.fanfare()) trumpeted = now;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  function openEdit(id: number) {
    setTip(null);
    setEditId(id);
    setNote(live.current.mine.get(id) ?? "");
    setMode("edit");
  }

  // ---------------------------------------------------------------- жесты: перетаскивание, щипок, тап
  const tapRef = useRef<(x: number, y: number) => void>(() => {});
  const onTap = (x: number, y: number) => {
    const L = live.current;
    const c = camRef.current;
    if (L.mode === "place") {
      const [wx, wy] = screenToWorld(c, x, y);
      setGhost({ x: wx, y: wy });
      return;
    }
    // тап по дару: ближайший к точке касания (спрайт стоит над точкой земли)
    let best: Gift | null = null;
    let bd = 30 * c.S + 8;
    for (const it of L.gifts) {
      const sx = c.ox + (it.x - it.y) * c.S, sy = c.oy + (it.x + it.y) * 0.5 * c.S - 18 * c.S;
      const d = Math.hypot(sx - x, sy - y);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) {
      setTip(null);
      return;
    }
    if (L.mine.has(best.id)) {
      openEdit(best.id);
      return;
    }
    const sx = c.ox + (best.x - best.y) * c.S, sy = c.oy + (best.x + best.y) * 0.5 * c.S - 46 * c.S;
    sockRef.current?.emit("info", { id: best.id }, (r: { name: string; note: string | null } | null) => {
      if (r) setTip({ x: Math.min(c.W - 124, Math.max(124, sx)), y: Math.max(70, sy), name: r.name, note: r.note });
    });
  };
  useEffect(() => {
    tapRef.current = onTap;
  });
  useEffect(() => {
    const el = cv.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let t0 = 0;
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = 0; t0 = performance.now(); }
      else moved = 99;
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const v = view.current;
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...pts.values()];
        const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 0) v.zoom = Math.min(3, Math.max(1, v.zoom * (d1 / d0)));
      } else {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 10) {
          v.panX += dx;
          v.panY += dy;
          setTip(null);
        }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      // не уводим сцену за экран
      const lim = (v.zoom - 1) * 0.5;
      v.panX = Math.max(-lim * el.clientWidth - 40, Math.min(lim * el.clientWidth + 40, v.panX));
      v.panY = Math.max(-lim * el.clientHeight - 40, Math.min(lim * el.clientHeight + 40, v.panY));
      if (v.zoom <= 1.001) { v.panX *= 0.85; v.panY *= 0.85; }
    };
    const up = (e: PointerEvent) => {
      const had = pts.size === 1 && pts.has(e.pointerId);
      pts.delete(e.pointerId);
      if (had && moved <= 10 && performance.now() - t0 < 600) {
        const r = el.getBoundingClientRect();
        tapRef.current(e.clientX - r.left, e.clientY - r.top);
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = view.current;
      v.zoom = Math.min(3, Math.max(1, v.zoom * Math.exp(-e.deltaY * 0.0012)));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", (e) => pts.delete(e.pointerId));
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  // ---------------------------------------------------------------- действия
  const startPlace = () => {
    setMode("place");
    setGhost(null);
    setTip(null);
  };
  const cancel = () => {
    setMode("idle");
    setGhost(null);
    setNote("");
    setEditId(null);
  };
  /** Сохранить записку или забрать свой дар; список своих даров сервер пришлёт событием `mine`. */
  const own = (ev: "note" | "take") => {
    if (editId === null || busy) return;
    const sk = sockRef.current;
    if (!sk) { showToast(t("offline")); return; }
    setBusy(true);
    sk.emit(ev, { id: editId, note }, (r: { ok: boolean }) => {
      setBusy(false);
      if (!r?.ok) { showToast(t("errBad")); return; }
      if (ev === "take") setGifts((cur) => cur.filter((x) => x.id !== editId));
      showToast(t(ev === "take" ? "taken" : "saved"));
      cancel();
    });
  };
  const errText = (code: string) => {
    const k = { limit: "errLimit", zone: "errZone", busy: "errBusy", closed: "errClosed", bad: "errBad" }[code] ?? "errError";
    return t(k);
  };
  const confirm = () => {
    if (!ghost || busy) return;
    const sk = sockRef.current;
    if (!sk) { showToast(t("offline")); return; }
    setBusy(true);
    sk.emit("place", { kind: sel, x: ghost.x, y: ghost.y, note }, (r: PlaceRes) => {
      setBusy(false);
      if (r?.ok) {
        setGifts((cur) => (cur.some((x) => x.id === r.gift[0]) ? cur : [...cur, toGift(r.gift, performance.now())]));
        setLeft(r.left);
        cancel();
      } else {
        showToast(errText(r?.ok === false ? r.error : "error"));
      }
    });
  };

  const ghostOk = ghost ? spotOk(ghost.x, ghost.y, extent, gifts) : false;
  const names = useMemo(() => Object.fromEntries(ITEM_KINDS.map((k) => [k, t(`kinds.${k}`)])) as Record<ItemKind, string>, [t]);
  const sheet = mode !== "idle";
  const myGifts = gifts.filter((g) => mine.has(g.id));
  // забрали дар на другом устройстве: редактор закрываем
  const editing = mode === "edit" ? myGifts.find((g) => g.id === editId) : undefined;

  return (
    <div className={s.root} onClickCapture={firstGesture} onTouchEndCapture={firstGesture}>
      <canvas ref={cv} className={s.canvas} />
      {greet ? (
        <button type="button" className={s.greet} onClick={() => setGreet(false)} aria-label={t("close")}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden><path d={STAR_ICON_PATH} stroke="#ffe3a0" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
          <span>{t("greeting")}</span>
        </button>
      ) : null}
      <div className={s.top}>
        <div className={s.head}>
          <h1 className={s.title}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden><path d={STAR_ICON_PATH} stroke="#ffe3a0" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
            {t("title")}
          </h1>
          <p className={s.verse}>
            {t("verse")}
            <cite>{t("verseRef")}</cite>
          </p>
        </div>
        <div className={s.side}>
          <button type="button" data-music className={`${s.btn} ${s.icon}`} aria-label={t("music")} aria-pressed={musicOn} onClick={toggleMusic}>
            {musicOn ? <Volume2 size={20} strokeWidth={1.8} /> : <VolumeX size={20} strokeWidth={1.8} />}
          </button>
          <div className={s.stats} aria-label={`${t("participants")}, ${t("gifts")}`}>
            <span title={t("participants")}><Users size={16} strokeWidth={1.8} />{stats.users}</span>
            <span title={t("gifts")}><Gift size={16} strokeWidth={1.8} />{stats.gifts}</span>
          </div>
        </div>
      </div>

      {tip ? (
        <div className={s.tip} style={{ left: tip.x, top: tip.y }} onClick={() => setTip(null)}>
          <b>{tip.name}</b>
          <p className={tip.note ? undefined : s.tipNote}>{tip.note ?? t("noNote")}</p>
        </div>
      ) : null}
      {toast ? <div className={s.toast} role="status">{toast}</div> : null}
      {!online ? <div className={s.toast} style={{ top: "18%" }}>{t("offline")}</div> : null}

      {!sheet ? (
        <div className={s.bottom}>
          {open ? (
            <>
              <button type="button" className={`${s.btn} ${s.give}`} disabled={left <= 0} onClick={() => setMode("catalog")}>
                <Gift size={18} strokeWidth={1.8} /> {left > 0 ? t("give") : t("gaveAll")}
                <span className={s.pips}>
                  <svg width="38" height="10" viewBox="0 0 38 10" aria-hidden>
                    {[0, 1, 2].map((i) => (
                      <circle key={i} cx={5 + i * 14} cy="5" r="4" fill="#ffe3a0" opacity={i < left ? 1 : 0.25} />
                    ))}
                  </svg>
                  {left}/{MAX_GIFTS}
                </span>
              </button>
              {myGifts.length ? (
                <button type="button" className={`${s.btn} ${s.mine}`} onClick={() => { setTip(null); setMode("mine"); }}>
                  {t("myGifts")} · {myGifts.length}
                </button>
              ) : null}
            </>
          ) : (
            <div className={s.toast} style={{ position: "static", transform: "none" }}>{t("closed")}</div>
          )}
        </div>
      ) : mode === "mine" || mode === "edit" ? (
        <div className={s.sheet}>
          <div className={s.sheetHead}>
            {editing ? names[editing.kind] : t("myGifts")}
            <small>{t("left", { n: left })}</small>
          </div>
          {editing ? (
            <input className={s.note} value={note} maxLength={NOTE_MAX} placeholder={t("notePh")} onChange={(e) => setNote(e.target.value)} enterKeyHint="done" />
          ) : (
            <div className={s.grid}>
              {myGifts.map((g) => (
                <button type="button" key={g.id} className={s.cell} onClick={() => openEdit(g.id)}>
                  <Thumb kind={g.kind} />
                  {names[g.kind]}
                </button>
              ))}
            </div>
          )}
          <div className={s.actions}>
            <button type="button" className={s.btn} onClick={cancel}><X size={18} strokeWidth={1.8} /> {t("close")}</button>
            {editing ? (
              <>
                <button type="button" className={s.btn} disabled={busy} onClick={() => own("take")}><Undo2 size={18} strokeWidth={1.8} /> {t("take")}</button>
                <button type="button" className={`${s.btn} ${s.on}`} disabled={busy} onClick={() => own("note")}><Check size={18} strokeWidth={1.8} /> {t("save")}</button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={s.sheet}>
          <div className={s.sheetHead}>
            {mode === "place" ? t("placeTitle") : t("chooseTitle")}
            <small>{t("left", { n: left })}</small>
          </div>
          {mode === "catalog" ? (
            <div className={s.grid}>
              {ITEM_KINDS.map((k) => (
                <button type="button" key={k} className={`${s.cell} ${sel === k ? s.sel : ""}`} onClick={() => setSel(k)} aria-pressed={sel === k}>
                  <Thumb kind={k} />
                  {names[k]}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className={`${s.status} ${ghost && !ghostOk ? s.bad : ""}`}>{ghost ? (ghostOk ? `${names[sel]}` : t("invalid")) : t("placeHint")}</div>
              <input className={s.note} value={note} maxLength={NOTE_MAX} placeholder={t("notePh")} onChange={(e) => setNote(e.target.value)} enterKeyHint="done" />
            </>
          )}
          <div className={s.actions}>
            <button type="button" className={s.btn} onClick={cancel}><X size={18} strokeWidth={1.8} /> {t("cancel")}</button>
            {mode === "catalog" ? (
              <button type="button" className={`${s.btn} ${s.on}`} onClick={startPlace}><Check size={18} strokeWidth={1.8} /> {t("pickSpot")}</button>
            ) : (
              <button type="button" className={`${s.btn} ${s.on}`} disabled={!ghost || !ghostOk || busy} onClick={confirm}><Check size={18} strokeWidth={1.8} /> {t("place")}</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function spotOk(x: number, y: number, extent: number, gifts: readonly PlacedView[]): boolean {
  return canPlace(x, y, extent) && !gifts.some((g) => Math.hypot(g.x - x, g.y - y) < MIN_GAP);
}
