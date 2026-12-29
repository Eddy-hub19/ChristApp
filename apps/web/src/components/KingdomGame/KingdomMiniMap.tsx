"use client";

import { useEffect, useRef } from "react";
import { ISO_X, ISO_Y, SITES, TERRITORIES, type NodeKind, type Rect } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

const W = 220;
const H = 160;
const PAD = 8;
const REDRAW_MS = 250;
const DOTS: Record<NodeKind, string> = { tree: "#2f7a4f", rock: "#9aa3ad", bush: "#4f9a45", ore: "#e08a3c", apple: "#c8463c", pear: "#b9b23c", berry: "#8a4fb0" };

const iso = (x: number, y: number) => [(x - y) * ISO_X, (x + y) * ISO_Y] as const;
const corners = (r: Rect) => [iso(r.x0, r.y0), iso(r.x1, r.y0), iso(r.x1, r.y1), iso(r.x0, r.y1)];

function draw(c: CanvasRenderingContext2D, w: KingdomWorld) {
  c.clearRect(0, 0, W, H);
  const open = TERRITORIES.filter((t) => w.territoryOpen(t.id));
  const all = open.flatMap((t) => corners(t.rect));
  if (!all.length) return;
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const spanX = Math.max(...xs) - x0;
  const spanY = Math.max(...ys) - y0;
  // та же изометрия, что и в игре: «вправо на карте» = «вправо на экране»
  const k = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY);
  const ox = (W - spanX * k) / 2 - x0 * k;
  const oy = (H - spanY * k) / 2 - y0 * k;
  const at = (x: number, y: number) => {
    const [sx, sy] = iso(x, y);
    return [sx * k + ox, sy * k + oy] as const;
  };
  const poly = (r: Rect, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    for (const [x, y] of corners(r)) c.lineTo(x * k + ox, y * k + oy);
    c.closePath();
    c.fill();
  };
  const dot = (x: number, y: number, r: number, fill: string, edge?: string) => {
    const [X, Y] = at(x, y);
    c.beginPath();
    c.arc(X, Y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.lineWidth = 1.5;
      c.strokeStyle = edge;
      c.stroke();
    }
  };

  for (const t of open) {
    if (t.bridge) poly(t.bridge.rect, "#b88a55");
    poly(t.rect, "#86c46a");
  }
  for (const n of w.map.nodes) {
    if (n.cleared || !w.territoryOpen(n.t)) continue;
    dot(n.x, n.y, 1.4, DOTS[n.kind]);
  }
  for (const s of SITES) {
    if (s.chapter > w.chapter || !w.territoryOpen(s.territory)) continue;
    const [X, Y] = at(s.x, s.y);
    if (w.sites[s.id]?.built) {
      c.fillStyle = "#a4503a";
      c.fillRect(X - 2.5, Y - 2.5, 5, 5);
    } else {
      c.lineWidth = 1;
      c.strokeStyle = "#fff";
      c.strokeRect(X - 2.5, Y - 2.5, 5, 5);
    }
  }
  for (const wolf of w.wolves.values()) dot(wolf.x, wolf.y, wolf.boss ? 4 : 2.5, "#e5484d");
  for (const p of w.players) {
    if (!p?.online) continue;
    const mine = p.slot === w.you;
    dot(p.x, p.y, mine ? 4 : 3.5, mine ? "#ffd54a" : "#5aa9ff", "#1d2327");
  }
}

/** Маленькая карта открытых земель. Только на компьютере: на телефоне скрыта стилями и не рисуется. */
export default function KingdomMiniMap({ getWorld, label }: { getWorld: () => KingdomWorld | null; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const paint = () => {
      const w = getWorld();
      // скрыта (телефон) или внутри помещения - рисовать нечего
      if (!cv.offsetParent && getComputedStyle(cv).display === "none") return;
      cv.style.visibility = w && w.myZone < 0 ? "visible" : "hidden";
      if (!w || w.myZone >= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== W * dpr) {
        cv.width = W * dpr;
        cv.height = H * dpr;
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(c, w);
    };
    paint();
    const timer = setInterval(paint, REDRAW_MS);
    return () => clearInterval(timer);
  }, [getWorld]);
  return <canvas ref={ref} className={styles.miniMap} role="img" aria-label={label} />;
}
