"use client";

import { useEffect, useRef } from "react";
import { ISO_X, ISO_Y, SITES, TERRITORIES, type NodeKind, type Rect } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";
import { STALLS } from "./winter/fairConfig";
import { PLAZA_R, RESORT, ROUTE_COLORS, SKI_LINES, SLED_BASES, TRACK_POINTS, TREE, VALLEY } from "./winter/config";
import * as scene from "./winter/scene";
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

/** Как переводить мир в точки карты: считается вместе с неподвижным слоем. */
type At = (x: number, y: number) => readonly [number, number];

/** Неподвижный слой: море, острова, ресурсы, здания и зимние достопримечательности. */
function drawStatic(c: CanvasRenderingContext2D, w: KingdomWorld): { at: At; u: number } | null {
  c.clearRect(0, 0, W, H);
  const open = TERRITORIES.filter((t) => w.territoryOpen(t.id));
  const winter = w.winter.on("look");
  const valley = w.winter.on("valley");
  const all = open.flatMap((t) => corners(t.rect));
  if (valley) all.push(...corners(VALLEY.rect));
  if (!all.length) return null;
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
  sea.addColorStop(0, winter ? "#2c5a80" : "#1f4d68");
  sea.addColorStop(1, winter ? "#16304d" : "#122f45");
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
  // зимой берег в наледи, а земля под снегом
  if (winter) for (const t of open) poly(t.rect, "#dff1ff66", 3, 40);
  for (const t of open) poly(t.rect, winter ? "#7f97b0" : "#9b7648", 5);
  for (const t of open) poly(t.rect, winter ? "#c4dcef" : "#ecd9a0", 1);
  for (const t of open) poly(t.rect, winter ? "#e8f2fc" : "#8fcb6b", 0, -45);
  for (const t of open) poly(t.rect, winter ? "#f8fcff" : "#9ed479", 0, -(t.rect.x1 - t.rect.x0) * 0.27);
  if (valley) {
    const r = VALLEY.rect;
    poly(VALLEY.bridge, "#c99a62");
    poly(r, "#7f97b0", 5);
    poly(r, "#dcebf8");
    poly(r, "#f4f9ff", 0, -90);
    const line = (color: string, width: number, pts: readonly (readonly [number, number])[]) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(...at(x, y)) : c.moveTo(...at(x, y))));
      c.stroke();
    };
    const [lx, ly] = at(scene.LAKE.x, scene.LAKE.y);
    c.fillStyle = "#a9d4ee";
    c.beginPath();
    c.ellipse(lx, ly, scene.LAKE.r * ISO_X * k, scene.LAKE.r * ISO_Y * k, 0, 0, TAU);
    c.fill();
    line("#8fb6da", 2.5, TRACK_POINTS);
    SKI_LINES.forEach((route, r) => line(ROUTE_COLORS[r], 1.4, route.map((q) => [q.x, q.y] as const)));
  }

  // дальние значки первыми: ближние перекрывают их, как в игре
  const marks: { y: number; paint: () => void }[] = [];
  const add = (x: number, y: number, paint: (X: number, Y: number) => void) => {
    const [X, Y] = at(x, y);
    marks.push({ y: Y, paint: () => paint(X, Y) });
  };
  for (const n of w.map.nodes) {
    if (n.cleared || !w.territoryOpen(n.t)) continue;
    add(n.x, n.y, (X, Y) => {
      const crown = winter && TREES[n.kind] ? "#2f6450" : TREES[n.kind];
      if (crown) {
        const r = (n.kind === "bush" || n.kind === "berry" ? 2 : 2.7) * u;
        circle(X + 1, Y + 1, r * 0.9, "#00000030");
        circle(X, Y - r * 0.7, r, crown);
        circle(X - r * 0.3, Y - r, r * (winter ? 0.7 : 0.45), winter ? "#ffffff" : "#ffffff40");
        if (!winter && FRUIT[n.kind]) circle(X + r * 0.35, Y - r * 0.5, r * 0.38, FRUIT[n.kind]!);
      } else {
        const r = 2.8 * u;
        shape(n.kind === "ore" ? "#b8763c" : "#8b949e", X - r, Y + 1, X - r * 0.5, Y - r, X + r * 0.4, Y - r * 1.1, X + r, Y + 1);
        shape(winter ? "#ffffff" : n.kind === "ore" ? "#f0b060" : "#c3cad1", X - r * 0.5, Y - r, X + r * 0.4, Y - r * 1.1, X, Y - r * 0.2);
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
      if (winter) shape("#ffffff", X - r * 0.8, Y - r * 0.95, X, Y - r * 1.75, X + r * 0.8, Y - r * 0.95);
      c.fillStyle = "#6e4a2a";
      c.fillRect(X - r * 0.2, Y - r * 0.05, r * 0.4, r * 0.65);
    });
  }
  if (w.winter.on("fair")) STALLS.forEach(([x, y], i) => add(x, y, (X, Y) => {
    shape("#a9764a", X - 3, Y, X - 3, Y - 4, X + 3, Y - 4, X + 3, Y);
    shape(["#c9433c", "#2f7a55", "#3b63a8", "#8a5a9e"][i], X - 5, Y - 3.5, X, Y - 9, X + 5, Y - 3.5);
  }));
  if (w.winter.on("tree")) add(TREE.x, TREE.y, (X, Y) => {
    circle(X, Y, PLAZA_R * ISO_X * k, "#b8865a");
    if (w.winter.tree.stage < 2) return;
    shape("#1f6b45", X - 6 * u, Y + 2 * u, X, Y - 13 * u, X + 6 * u, Y + 2 * u);
    circle(X, Y - 13 * u, 2 * u, "#ffd54a");
  });
  if (valley) {
    scene.PROPS.forEach((p, i) => {
      // из большого леса на карте каждое пятое дерево
      if ((p.kind === "tree" && p.v !== 1) || (p.kind === "fir" && i % 5 === 0)) add(p.x, p.y, (X, Y) => {
        circle(X, Y - 2 * u, 2.4 * u, "#2f6450");
        circle(X, Y - 3.4 * u, 1.3 * u, "#ffffff");
      });
    });
    for (const at2 of [scene.CABIN, RESORT]) add(at2.x, at2.y, (X, Y) => {
      shape("#8a5f3b", X - 5, Y, X - 5, Y - 5, X + 5, Y - 5, X + 5, Y);
      shape("#ffffff", X - 7, Y - 4, X, Y - 11, X + 7, Y - 4);
    });
    if (w.winter.on("rides")) for (const [x, y] of SLED_BASES) add(x, y, (X, Y) => shape("#d4483f", X - 3, Y, X + 3, Y - 2, X + 4, Y + 1, X - 2, Y + 3));
  }
  marks.sort((a, b) => a.y - b.y).forEach((m) => m.paint());
  return { at, u };
}

/** Всё, что меняет неподвижный слой: сезон, открытые земли, здания, ель и расположение ресурсов. */
function staticKey(w: KingdomWorld) {
  let nodes = 0;
  for (const n of w.map.nodes) if (!n.cleared) nodes = (nodes * 31 + n.x * 7 + n.y) % 1_000_000_007;
  return `${w.chapter}|${w.winter.flags}|${w.winter.tree.stage >= 2}|${TERRITORIES.filter((t) => w.territoryOpen(t.id)).length}|${SITES.map((s) => (w.sites[s.id]?.built ? 1 : 0)).join("")}|${nodes}`;
}

/** То, что движется: волки, овечки и метка навигации. */
function drawLive(c: CanvasRenderingContext2D, w: KingdomWorld, now: number, at: At) {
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
    // неподвижный слой перерисовывается только при смене сезона или мира
    const base = document.createElement("canvas");
    let key = "";
    let view: ReturnType<typeof drawStatic> = null;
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
      const next = `${dpr}|${staticKey(w)}`;
      if (next !== key) {
        key = next;
        base.width = W * dpr;
        base.height = H * dpr;
        const g = base.getContext("2d")!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        view = drawStatic(g, w);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(base, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (view) drawLive(c, w, performance.now(), view.at);
    };
    paint();
    const timer = setInterval(paint, REDRAW_MS);
    return () => clearInterval(timer);
  }, [getWorld]);
  return <canvas ref={ref} className={styles.miniMap} role="img" aria-label={label} />;
}
