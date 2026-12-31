"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#ffd873", "#ff6b7d", "#7fd4ff", "#b8ff9e", "#e2a6ff", "#ffffff"];
const DURATION_MS = 45_000;
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };

/** Салют на одном холсте: ограниченный бюджет искр, стоит при свёрнутом приложении, сам заканчивается. */
export default function Fireworks({ className }: { className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    let sparks: Spark[] = [];
    let frame = 0;
    let last = performance.now();
    let elapsed = 0;
    let next = 0;

    const burst = () => {
      const x = canvas.width * (0.12 + Math.random() * 0.76);
      const y = canvas.height * (0.1 + Math.random() * 0.35);
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (let i = 0; i < 56; i++) {
        const angle = (i / 56) * Math.PI * 2;
        const speed = (60 + Math.random() * 120) * dpr;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.3 + Math.random() * 0.5, color });
      }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt * 1000;
      next -= dt;
      if (next <= 0 && elapsed < DURATION_MS && sparks.length < 340) {
        burst();
        next = 0.35 + Math.random() * 0.6;
      }
      g.clearRect(0, 0, canvas.width, canvas.height);
      sparks = sparks.filter((s) => (s.life -= dt) > 0);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.97;
        s.vy = s.vy * 0.97 + 60 * dpr * dt;
        g.globalAlpha = Math.min(1, s.life);
        g.fillStyle = s.color;
        g.fillRect(s.x, s.y, 3 * dpr, 3 * dpr);
      }
      if (elapsed < DURATION_MS || sparks.length) frame = requestAnimationFrame(tick);
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}
