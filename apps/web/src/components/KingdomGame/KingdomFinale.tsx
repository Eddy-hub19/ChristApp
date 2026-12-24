"use client";

import { useEffect, useRef } from "react";
import { FINALE_MS } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

type T = (key: string, values?: Record<string, string | number>) => string;

interface Props {
  getWorld: () => KingdomWorld | null;
  t: T;
}

/** Время появления подписей, доли сцены. */
export const FINALE_LINES = [
  { key: "voyage.l1", from: 0.1, to: 0.34 },
  { key: "voyage.l2", from: 0.38, to: 0.62 },
  { key: "voyage.l3", from: 0.66, to: 0.86 },
] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Прозрачность подписи в момент `p` (0..1 сцены). */
export function lineAlpha(from: number, to: number, p: number): number {
  const fade = 0.04;
  return smooth(from, from + fade, p) * (1 - smooth(to - fade, to, p));
}

/** Сцена отплытия за горизонт: свой холст и свой цикл кадров, живут только пока сцена на экране. Время берётся у сервера, поэтому после переподключения сцена продолжается с того же места. */
export default function KingdomFinale({ getWorld, t }: Props) {
  const cv = useRef<HTMLCanvasElement>(null);
  const titles = useRef<(HTMLParagraphElement | null)[]>([]);
  const endRef = useRef<HTMLHeadingElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = getWorld();
      const ms = w?.finaleElapsed(performance.now()) ?? 0;
      const p = clamp01(ms / FINALE_MS);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hz = H * 0.56;
      // небо: от заката к ночи
      const sky = ctx.createLinearGradient(0, 0, 0, hz);
      const mix = (a: number, b: number) => Math.round(a + (b - a) * p);
      sky.addColorStop(0, `rgb(${mix(40, 10)},${mix(46, 16)},${mix(88, 40)})`);
      sky.addColorStop(1, `rgb(${mix(232, 70)},${mix(150, 60)},${mix(110, 100)})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, hz);
      // звёзды
      ctx.fillStyle = `rgba(255,248,230,${0.85 * smooth(0.2, 0.7, p)})`;
      for (let i = 0; i < 46; i++) {
        const sx = ((i * 97.3) % 1) * W + ((i * 37) % W);
        const x = sx % W;
        const y = ((i * 53.7) % (hz * 0.85));
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      // солнце уходит за горизонт
      const sunY = hz - 20 + p * 90;
      const sunG = ctx.createRadialGradient(W * 0.72, sunY, 4, W * 0.72, sunY, 90);
      sunG.addColorStop(0, `rgba(255,214,140,${0.9 * (1 - p)})`);
      sunG.addColorStop(1, "rgba(255,170,90,0)");
      ctx.fillStyle = sunG;
      ctx.fillRect(0, 0, W, hz + 20);
      // море
      const sea = ctx.createLinearGradient(0, hz, 0, H);
      sea.addColorStop(0, `rgb(${mix(90, 18)},${mix(104, 34)},${mix(142, 66)})`);
      sea.addColorStop(1, `rgb(${mix(30, 6)},${mix(60, 16)},${mix(96, 38)})`);
      ctx.fillStyle = sea;
      ctx.fillRect(0, hz, W, H - hz);
      // волны, бегущие навстречу ходу
      ctx.strokeStyle = `rgba(220,236,255,${0.22 - 0.1 * p})`;
      ctx.lineWidth = 1.2;
      for (let r = 0; r < 9; r++) {
        const yy = hz + 8 + (r * r * 5.2 + r * 10) * (H / 700);
        ctx.beginPath();
        for (let x = 0; x <= W; x += 14) {
          const y = yy + Math.sin(x / (46 + r * 10) + ms / (500 - r * 20) + r) * (1 + r * 0.5);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // остров с огнями гавани: уходит влево и тонет
      const iw = (200 - p * 130) * (W / 900);
      const ix = W * (0.2 - p * 0.28);
      ctx.fillStyle = `rgba(14,22,36,${0.95 - 0.5 * p})`;
      ctx.beginPath();
      ctx.moveTo(ix - iw, hz + 2);
      ctx.quadraticCurveTo(ix - iw * 0.5, hz - 36 * (1 - p * 0.7), ix, hz - 44 * (1 - p * 0.7));
      ctx.quadraticCurveTo(ix + iw * 0.5, hz - 30 * (1 - p * 0.7), ix + iw, hz + 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const lx = ix - iw * 0.6 + i * iw * 0.24;
        ctx.fillStyle = `rgba(255,206,120,${0.9 * (1 - smooth(0.5, 0.9, p)) * (0.7 + 0.3 * Math.sin(ms / 300 + i))})`;
        ctx.beginPath();
        ctx.arc(lx, hz - 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // корабль: идёт к центру и затем к горизонту, чуть качается
      const sx = W * (0.5 + 0.06 * Math.sin(p * 2));
      const sy = H * (0.82 - 0.2 * smooth(0.08, 0.95, p)) + Math.sin(ms / 700) * 3;
      const sc = (1.5 - 0.9 * smooth(0.08, 0.95, p)) * (H / 700);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(sc, sc);
      ctx.rotate(Math.sin(ms / 900) * 0.025);
      ctx.fillStyle = "#1b1812";
      ctx.beginPath();
      ctx.moveTo(-110, -6);
      ctx.lineTo(120, -12);
      ctx.quadraticCurveTo(70, 20, -80, 16);
      ctx.quadraticCurveTo(-110, 8, -110, -6);
      ctx.fill();
      for (const [mx, mh, sw] of [[-50, 120, 52], [10, 150, 62]] as const) {
        ctx.strokeStyle = "#1b1812";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mx, -8);
        ctx.lineTo(mx, -mh);
        ctx.stroke();
        ctx.fillStyle = `rgba(${mix(240, 150)},${mix(224, 150)},${mix(190, 170)},0.95)`;
        ctx.beginPath();
        ctx.moveTo(mx + 2, -mh + 8);
        ctx.quadraticCurveTo(mx + sw + 8, -mh * 0.55, mx + 2, -mh * 0.2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(255,200,110,${0.9 * smooth(0.1, 0.5, p)})`;
      ctx.beginPath();
      ctx.arc(112, -16, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-104, -10, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // след на воде
      ctx.strokeStyle = "rgba(240,250,255,0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 120 * sc, sy + 12 * sc);
      ctx.lineTo(sx - 300 * sc, sy + 20 * sc);
      ctx.moveTo(sx - 110 * sc, sy + 16 * sc);
      ctx.lineTo(sx - 260 * sc, sy + 34 * sc);
      ctx.stroke();
      // подписи
      FINALE_LINES.forEach((l, i) => {
        const el = titles.current[i];
        if (el) el.style.opacity = String(lineAlpha(l.from, l.to, p).toFixed(3));
      });
      if (endRef.current) endRef.current.style.opacity = String(smooth(0.88, 0.95, p).toFixed(3));
      // вход из игры и выход из сцены - плавно через чёрный
      if (fadeRef.current) fadeRef.current.style.opacity = String(Math.max(1 - smooth(0, 0.05, p), smooth(0.96, 1, p)).toFixed(3));
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [getWorld]);

  return (
    <div role="status" aria-live="polite" aria-label={t("voyage.title")} style={{ position: "fixed", inset: 0, zIndex: 60, background: "#050912", pointerEvents: "auto" }}>
      <canvas ref={cv} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: "16%", textAlign: "center", color: "#f6efe0", textShadow: "0 2px 10px rgba(0,0,0,.6)", padding: "0 24px" }}>
        {FINALE_LINES.map((l, i) => (
          <p key={l.key} ref={(el) => { titles.current[i] = el; }} style={{ position: "absolute", left: 0, right: 0, margin: 0, fontSize: "clamp(18px,3.2vw,30px)", opacity: 0 }}>
            {t(l.key)}
          </p>
        ))}
        <h2 ref={endRef} style={{ position: "absolute", left: 0, right: 0, margin: 0, fontSize: "clamp(24px,5vw,48px)", letterSpacing: ".06em", opacity: 0 }}>
          {t("voyage.end")}
        </h2>
      </div>
      <div ref={fadeRef} aria-hidden style={{ position: "absolute", inset: 0, background: "#000", pointerEvents: "none" }} />
    </div>
  );
}
