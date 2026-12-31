"use client";

import { useEffect, useRef } from "react";
import { ISO_X, ISO_Y, SITES, TERRITORIES, type NodeKind, type Rect } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import { TREE } from "./winter/config";
import styles from "./KingdomGame.module.scss";

const W = 248;
const H = 176;
const PAD = 9;
const REDRAW_MS = 100;
const TAU = Math.PI * 2;
const TREES: Partial<Record<NodeKind, string>> = { tree: "#2f7d4c", apple: "#3f8f45", pear: "#5a9a3a", bush: "#4a9a48", berry: "#4a9a48" };
const FRUIT: Partial<Record<NodeKind, string>> = { apple: "#e0493d", pear: "#e8d34a", berry: "#9a57c4" };

const iso = (x: number, y: number) => [(x - y) * ISO_X, (x + y) * ISO_Y] as const;
const corners = (r: Rect) => [iso(r.x0, r.y0), iso(r.x1, r.y0), iso(r.x1, r.y1), iso(r.x0, r.y1)];

function draw(c: CanvasRenderingContext2D, w: KingdomWorld, now: number) {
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
  /** Остров ромбом; `dy` сдвигает слой вниз (берег и обрыв), `grow` расширяет его во все стороны. */
  const poly = (r: Rect, fill: string, dy = 0, grow = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    for (const [x, y] of corners({ x0: r.x0 - grow, y0: r.y0 - grow, x1: r.x1 + grow, y1: r.y1 + grow })) c.lineTo(x * k + ox, y * k + oy + dy);
    c.closePath();
    c.fill();
  };
  const circle = (X: number, Y: number, r: number, fill: string) => {
    c.beginPath();
    c.arc(X, Y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  };
  const shape = (fill: string, ...points: number[]) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  // значки растут вместе с островом, но остаются читаемыми, когда земель много
  const u = Math.max(0.65, Math.min(1.25, k / 0.085));

  const sea = c.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, "#1f4d68");
  sea.addColorStop(1, "#122f45");
  c.fillStyle = sea;
  c.fillRect(0, 0, W, H);
  // пена, обрыв, песок, трава - слоями по всем островам, чтобы соседние не перекрывали друг друга
  for (const t of open) poly(t.rect, "#ffffff33", 4, 70);
  for (const t of open) {
    if (t.bridge) {
      poly(t.bridge.rect, "#6e4a2a", 2);
      poly(t.bridge.rect, "#c99a62");
    }
  }
  for (const t of open) poly(t.rect, "#9b7648", 5);
  for (const t of open) poly(t.rect, "#ecd9a0", 1);
  for (const t of open) poly(t.rect, "#8fcb6b", 0, -45);
  for (const t of open) poly(t.rect, "#9ed479", 0, -(t.rect.x1 - t.rect.x0) * 0.27);

  // дальние значки первыми: ближние перекрывают их, как в игре
  const marks: { y: number; paint: () => void }[] = [];
  const add = (x: number, y: number, paint: (X: number, Y: number) => void) => {
    const [X, Y] = at(x, y);
    marks.push({ y: Y, paint: () => paint(X, Y) });
  };
  for (const n of w.map.nodes) {
    if (n.cleared || !w.territoryOpen(n.t)) continue;
    add(n.x, n.y, (X, Y) => {
      const crown = TREES[n.kind];
      if (crown) {
        const r = (n.kind === "bush" || n.kind === "berry" ? 2 : 2.7) * u;
        circle(X + 1, Y + 1, r * 0.9, "#00000030");
        circle(X, Y - r * 0.7, r, crown);
        circle(X - r * 0.3, Y - r, r * 0.45, "#ffffff40");
        if (FRUIT[n.kind]) circle(X + r * 0.35, Y - r * 0.5, r * 0.38, FRUIT[n.kind]!);
      } else {
        const r = 2.8 * u;
        shape(n.kind === "ore" ? "#b8763c" : "#8b949e", X - r, Y + 1, X - r * 0.5, Y - r, X + r * 0.4, Y - r * 1.1, X + r, Y + 1);
        shape(n.kind === "ore" ? "#f0b060" : "#c3cad1", X - r * 0.5, Y - r, X + r * 0.4, Y - r * 1.1, X, Y - r * 0.2);
      }
    });
  }
  for (const site of SITES) {
    if (site.chapter > w.chapter || !w.territoryOpen(site.territory)) continue;
    add(site.x, site.y, (X, Y) => {
      const r = 4.2 * u;
      if (!w.sites[site.id]?.built) {
        c.setLineDash([2, 1.5]);
        c.lineWidth = 1.2;
        c.strokeStyle = "#fff";
        c.beginPath();
        c.moveTo(X, Y - r * 0.7);
        c.lineTo(X + r * 1.2, Y);
        c.lineTo(X, Y + r * 0.7);
        c.lineTo(X - r * 1.2, Y);
        c.closePath();
        c.stroke();
        c.setLineDash([]);
        return;
      }
      circle(X + 1.5, Y + 1.5, r * 0.9, "#00000033");
      c.fillStyle = "#f0d3a0";
      c.fillRect(X - r * 0.8, Y - r * 0.7, r * 1.6, r * 1.3);
      shape("#c4503c", X - r * 1.15, Y - r * 0.6, X, Y - r * 1.7, X + r * 1.15, Y - r * 0.6);
      c.fillStyle = "#6e4a2a";
      c.fillRect(X - r * 0.2, Y - r * 0.05, r * 0.4, r * 0.65);
    });
  }
  if (w.winter.on("tree")) add(TREE.x, TREE.y, (X, Y) => {
    circle(X, Y, 6 * u, "#f4f9ff");
    shape("#1f6b45", X - 5 * u, Y + 2 * u, X, Y - 10 * u, X + 5 * u, Y + 2 * u);
    circle(X, Y - 10 * u, 2 * u, "#ffd54a");
  });
  marks.sort((a, b) => a.y - b.y).forEach((m) => m.paint());
  const nav = w.winter.nav;
  if (nav) {
    const [X, Y] = at(nav.x, nav.y);
    const pulse = (now % 900) / 900;
    c.beginPath();
    c.arc(X, Y, 6 + pulse * 11, 0, TAU);
    c.lineWidth = 2.5;
    c.strokeStyle = `rgba(255, 214, 74, ${1 - pulse})`;
    c.stroke();
    circle(X, Y, 2.5, "#ffd54a");
  }

  for (const wolf of w.wolves.values()) {
    const [X, Y] = at(wolf.x, wolf.y);
    const r = wolf.boss ? 5 : 3.4;
    shape("#e5484d", X - r, Y - r * 1.2, X - r * 0.3, Y - r * 0.5, X + r * 0.3, Y - r * 0.5, X + r, Y - r * 1.2, X + r * 0.8, Y + r * 0.3, X, Y + r, X - r * 0.8, Y + r * 0.3);
  }
  // овечки поверх всего; вокруг своей расходится кольцо, чтобы сразу найти себя
  for (const p of w.players) {
    if (!p?.online) continue;
    const mine = p.slot === w.you;
    const [X, Y] = at(p.x, p.y);
    if (mine) {
      const pulse = (now % 1500) / 1500;
      c.beginPath();
      c.arc(X, Y, 5 + pulse * 8, 0, TAU);
      c.lineWidth = 1.5;
      c.strokeStyle = `rgba(255, 224, 110, ${1 - pulse})`;
      c.stroke();
    }
    circle(X, Y, 4.6, "#1d2327");
    circle(X, Y, 3.4, mine ? "#ffd54a" : "#6bb6ff");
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
      draw(c, w, performance.now());
    };
    paint();
    const timer = setInterval(paint, REDRAW_MS);
    return () => clearInterval(timer);
  }, [getWorld]);
  return <canvas ref={ref} className={styles.miniMap} role="img" aria-label={label} />;
}
