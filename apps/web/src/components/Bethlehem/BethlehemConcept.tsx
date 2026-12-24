"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Gift, Users, Volume2, X } from "lucide-react";
import s from "./BethlehemConcept.module.scss";
import { ITEM_KINDS, STAR_ICON_PATH, drawItem, type ItemKind } from "./bethlehemArt";
import { canPlace, drawScene2, makeCam2, type PlacedView } from "./bethlehemScene";

const NAMES: Record<ItemKind, string> = { gold: "Золото", frankincense: "Ладан", myrrh: "Смирна", gift: "Подарок", candle: "Свечи", lantern: "Фонарь", flowers: "Цветы", wreath: "Венок", star: "Звезда", basket: "Корзина", lamb: "Овечка", heart: "Сердце" };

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

const EXT_DESKTOP = 0.78, EXT_MOBILE = 0.66;

/** Демо-дары вокруг хлева на естественной земле. */
function sample(EXTENT: number, n: number): PlacedView[] {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out: PlacedView[] = [];
  let guard = 0;
  while (out.length < n && guard++ < 6000) {
    const x = -140 + rnd() * 560, y = -60 + rnd() * 420;
    if (!canPlace(x, y, EXTENT)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 44)) continue;
    out.push({ kind: ITEM_KINDS[Math.floor(rnd() * ITEM_KINDS.length)], x, y, ph: rnd() * 6 });
  }
  return out;
}

export default function BethlehemConcept() {
  const q = useSearchParams();
  const view = q.get("view") ?? "scene";
  const zoom = Number(q.get("zoom") ?? "1");
  const cv = useRef<HTMLCanvasElement>(null);
  const [sel, setSel] = useState<ItemKind>("lantern");
  const [greet, setGreet] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setGreet(false), 6500);
    return () => clearTimeout(id);
  }, []);
  const [mob, setMob] = useState(false);
  useEffect(() => setMob(window.innerWidth < 640), []);
  const EXTENT = mob ? EXT_MOBILE : EXT_DESKTOP;
  const items = useMemo(() => sample(EXTENT, mob ? 22 : 30), [EXTENT, mob]);
  const camRef = useRef({ W: 0, H: 0, S: 1, ox: 0, oy: 0 });
  const view3 = useRef({ zoom: 1, panX: 0, panY: 0 });

  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
  }, []);

  useEffect(() => {
    const el = cv.current!;
    const g = el.getContext("2d")!;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = el.clientWidth, H = el.clientHeight;
      if (el.width !== Math.round(W * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobile = W < 640;
      const v = view3.current;
      const cam = makeCam2(W, H, { extent: EXTENT, zoom: zoom * v.zoom, panX: v.panX, panY: v.panY, top: mobile ? 118 : 90, bottom: mobile ? 150 : 130, margin: mobile ? 6 : 40 });
      camRef.current = { W, H, ...cam };
      const list: PlacedView[] = items.map((it) => ({ ...it }));
      if (view === "place") list.push({ kind: sel, x: 270, y: 250, ph: 1, ghost: true });
      if (view === "tip") list[3].sel = true;
      drawScene2(g, W, H, 4000 + (now - t0) * 0.6, cam, list, { extent: EXTENT });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [items, sel, view, zoom, EXTENT]);

  // щипок и перетаскивание
  useEffect(() => {
    const el = cv.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let last = 0;
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = 0; };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const v = view3.current;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...pts.values()];
        const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 0) v.zoom = Math.min(3, Math.max(1, v.zoom * (d1 / d0)));
      } else {
        v.panX += e.clientX - p.x;
        v.panY += e.clientY - p.y;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (v.zoom <= 1.001) { v.panX *= 0.8; v.panY *= 0.8; }
      void last;
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = view3.current;
      v.zoom = Math.min(3, Math.max(1, v.zoom * Math.exp(-e.deltaY * 0.0012)));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  // подсказка над предметом
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (view !== "tip") return;
    const id = setTimeout(() => {
      const c = camRef.current;
      const it = items[3];
      setTip({ x: Math.min(c.W - 124, Math.max(124, c.ox + (it.x - it.y) * c.S)), y: c.oy + (it.x + it.y) * 0.5 * c.S - 58 * c.S * 0.78 });
    }, 400);
    return () => clearTimeout(id);
  }, [view, items]);

  const open = view === "catalog" || view === "place";
  return (
    <div className={s.root}>
      <canvas ref={cv} className={s.canvas} />
      {greet ? (
        <button type="button" className={s.greet} onClick={() => setGreet(false)} aria-label="Закрыть">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden><path d={STAR_ICON_PATH} stroke="#ffe3a0" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
          <span>С Рождеством Христовым!</span>
        </button>
      ) : null}
      <div className={s.top}>
        <div className={s.head}>
          <h1 className={s.title}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none"><path d={STAR_ICON_PATH} stroke="#ffe3a0" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
            Вифлеем
          </h1>
          <p className={s.verse}>
            «Ибо ныне родился вам в городе Давидовом Спаситель, Который есть Христос Господь»
            <cite>Евангелие от Луки 2:11</cite>
          </p>
        </div>
        <div className={s.side}>
          <button className={`${s.btn} ${s.icon}`} aria-label="Музыка"><Volume2 size={20} strokeWidth={1.8} /></button>
          <div className={s.stats}>
            <span><Users size={16} strokeWidth={1.8} />128</span>
            <span><Gift size={16} strokeWidth={1.8} />211</span>
          </div>
        </div>
      </div>

      {view === "tip" && tip ? (
        <div className={s.tip} style={{ left: tip.x, top: tip.y }}>
          <b>Анна</b>
          <p>Пусть этот свет согреет каждого, кто сегодня один.</p>
        </div>
      ) : null}


      {!open ? (
        <div className={s.bottom}>
          <button className={`${s.btn} ${s.give}`}>
            <Gift size={18} strokeWidth={1.8} /> Принести дар
            <span className={s.pips}>
              <svg width="30" height="10" viewBox="0 0 30 10"><circle cx="5" cy="5" r="4" fill="#ffe3a0" /><circle cx="19" cy="5" r="4" fill="#ffe3a0" opacity=".25" stroke="#ffe3a0" strokeWidth="1" /></svg>
              1/2
            </span>
          </button>
        </div>
      ) : (
        <div className={s.sheet}>
          <div className={s.sheetHead}>
            {view === "place" ? "Подтвердить место" : "Что принести?"}
            <small>осталось 2/2</small>
          </div>
          {view === "catalog" ? (
            <div className={s.grid}>
              {ITEM_KINDS.map((k) => (
                <button key={k} className={`${s.cell} ${sel === k ? s.sel : ""}`} onClick={() => setSel(k)}>
                  <Thumb kind={k} />
                  {NAMES[k]}
                </button>
              ))}
            </div>
          ) : null}
          <div className={s.actions}>
            <button className={s.btn}><X size={18} strokeWidth={1.8} /> Отмена</button>
            <button className={`${s.btn} ${s.on}`}><Check size={18} strokeWidth={1.8} /> {view === "place" ? "Поставить" : "Выбрать место"}</button>
          </div>
        </div>
      )}

    </div>
  );
}
