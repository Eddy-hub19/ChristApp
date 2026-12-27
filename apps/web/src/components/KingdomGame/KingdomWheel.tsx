"use client";

import { useEffect, useRef } from "react";
import styles from "./KingdomWheel.module.scss";

/** Палец подтянут к оси на столько, px, - на вёслах задний ход (поворот ведёт палец по дуге и этого не задевает). */
const PULL_BACK_PX = 36;
/** Полный ход штурвала от нейтрали, градусов: столько нужно прокрутить, чтобы руль встал «до упора». */
export const WHEEL_MAX_DEG = 105;
const SPOKES = 6;
const TAU_DEG = 360;
const wrapDeg = (d: number) => ((((d + 180) % TAU_DEG) + TAU_DEG) % TAU_DEG) - 180;

interface Props {
  /** Руль -1..1: влево/вправо; `held` - палец на штурвале, `back` - палец подтянут к оси. Вызывается пока палец на штурвале и при возврате в нейтраль; в конце всегда приходит 0. */
  onSteer: (s: number, held: boolean, back: boolean) => void;
  label: string;
  /** Стрелки-подсказка над штурвалом: только пока идёт урок управления. */
  arrows?: boolean;
  /** Подпись над штурвалом: как грести, пока паруса убраны. */
  hint?: string | null;
}

/**
 * Деревянный штурвал с латунным ободом (низ экрана слева, видна верхняя половина). Палец крутит штурвал, штурвал плавно
 * идёт за ним; чем дальше от нейтрали, тем круче руль. Отпустили - он сам возвращается. Цикла отрисовки нет: кадры идут только
 * пока палец на штурвале (пересылка руля) и пока он возвращается в нейтраль.
 */
export default function KingdomWheel({ onSteer, label, arrows = false, hint = null }: Props) {
  const clipRef = useRef<HTMLDivElement | null>(null);
  const discRef = useRef<HTMLDivElement | null>(null);
  const st = useRef({ rot: 0, id: -1, last: 0, timer: 0, raf: 0, r0: 0, back: false });
  const steer = useRef(onSteer);
  steer.current = onSteer;

  const paint = () => {
    const s = st.current;
    if (discRef.current) discRef.current.style.transform = `rotate(${s.rot.toFixed(2)}deg)`;
    const clip = clipRef.current;
    if (clip) clip.dataset.dir = s.rot < -6 ? "l" : s.rot > 6 ? "r" : "";
  };
  const send = () => steer.current(Math.max(-1, Math.min(1, st.current.rot / WHEEL_MAX_DEG)), st.current.id !== -1, st.current.back);
  const stopTimer = () => {
    window.clearInterval(st.current.timer);
    st.current.timer = 0;
  };
  const stopReturn = () => {
    cancelAnimationFrame(st.current.raf);
    st.current.raf = 0;
  };
  const springBack = () => {
    const s = st.current;
    let t0 = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      s.rot *= Math.exp(-dt * 7);
      if (Math.abs(s.rot) < 0.4) {
        s.rot = 0;
        paint();
        s.raf = 0;
        steer.current(0, false, false);
        return;
      }
      paint();
      send();
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };
  /** Угол (градусы) и расстояние пальца от оси штурвала. */
  const polar = (e: React.PointerEvent) => {
    const r = clipRef.current!.getBoundingClientRect();
    // центр штурвала лежит на полширины ниже верхнего края (видна его верхняя половина)
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.width / 2);
    return { a: (Math.atan2(y, x) * 180) / Math.PI, r: Math.hypot(x, y) };
  };

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.id !== -1) return;
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* синтетические события */ }
    s.id = e.pointerId;
    const p = polar(e);
    s.last = p.a;
    s.r0 = p.r;
    s.back = false;
    stopReturn();
    stopTimer();
    // курс рулевого зависит от текущего курса корабля, поэтому ввод обновляем и пока палец стоит на месте
    s.timer = window.setInterval(send, 60);
    send();
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (e.pointerId !== s.id) return;
    const p = polar(e);
    s.back = s.r0 - p.r > PULL_BACK_PX;
    // у оси угол прыгает: пока тянут назад, руль не крутим
    if (!s.back) s.rot = Math.max(-WHEEL_MAX_DEG, Math.min(WHEEL_MAX_DEG, s.rot + wrapDeg(p.a - s.last)));
    s.last = p.a;
    paint();
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (e.pointerId !== s.id) return;
    s.id = -1;
    s.back = false;
    stopTimer();
    send();
    springBack();
  };

  useEffect(() => {
    const s = st.current;
    return () => {
      stopTimer();
      stopReturn();
      s.id = -1;
      steer.current(0, false, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.root} onPointerDown={(e) => e.stopPropagation()}>
      {arrows ? (
        <svg className={styles.arrows} viewBox="0 0 320 70" aria-hidden>
          <g className={styles.arrowL}>
            <path d="M118 18 Q64 8 26 52" />
            <path d="M14 50 L24 62 L38 50" />
          </g>
          <g className={styles.arrowR}>
            <path d="M202 18 Q256 8 294 52" />
            <path d="M306 50 L296 62 L282 50" />
          </g>
        </svg>
      ) : null}
      {hint ? <div className={styles.hint}>{hint}</div> : null}
      <div ref={clipRef} className={styles.clip} role="slider" aria-label={label} aria-valuemin={-1} aria-valuemax={1} aria-valuenow={0} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div ref={discRef} className={styles.disc}>
          <Wheel />
        </div>
      </div>
    </div>
  );
}

function Wheel() {
  const spokes = Array.from({ length: SPOKES }, (_, k) => k * (TAU_DEG / SPOKES));
  return (
    <svg viewBox="-160 -160 320 320" width="100%" height="100%" aria-hidden>
      <defs>
        <radialGradient id="kwBrassRing" cx="0" cy="0" r="118" gradientUnits="userSpaceOnUse">
          <stop offset="0.79" stopColor="#a8741a" />
          <stop offset="0.86" stopColor="#f6d160" />
          <stop offset="0.93" stopColor="#ffe9a0" />
          <stop offset="0.97" stopColor="#d9a02e" />
          <stop offset="1" stopColor="#8e5e10" />
        </radialGradient>
        <radialGradient id="kwRim" cx="0" cy="0" r="120" gradientUnits="userSpaceOnUse">
          <stop offset="0.76" stopColor="#4a2610" />
          <stop offset="0.86" stopColor="#8a5028" />
          <stop offset="0.93" stopColor="#a8693a" />
          <stop offset="1" stopColor="#5e3318" />
        </radialGradient>
        <linearGradient id="kwSpoke" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#4a2610" />
          <stop offset="0.45" stopColor="#b3733f" />
          <stop offset="1" stopColor="#5a3014" />
        </linearGradient>
        <linearGradient id="kwBrass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="0.35" stopColor="#f0c14b" />
          <stop offset="0.7" stopColor="#b9801a" />
          <stop offset="1" stopColor="#f3cf6a" />
        </linearGradient>
        <radialGradient id="kwHub" cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.45" stopColor="#e8b93e" />
          <stop offset="1" stopColor="#8e5e10" />
        </radialGradient>
        <radialGradient id="kwKnob" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#c98a50" />
          <stop offset="0.6" stopColor="#8a5028" />
          <stop offset="1" stopColor="#4a2610" />
        </radialGradient>
      </defs>
      {/* рукояти: толстые груши с латунным кольцом у обода */}
      {spokes.map((a) => (
        <g key={`h${a}`} transform={`rotate(${a})`}>
          <path d="M-7 -118 L-6 -134 Q-15 -139 -15.5 -149 Q-14 -160 0 -161 Q14 -160 15.5 -149 Q15 -139 6 -134 L7 -118 Z" fill="url(#kwKnob)" stroke="#2c1608" strokeWidth="1.1" />
          <path d="M-10 -151 Q-10.5 -156 -4 -158" stroke="rgba(255,225,180,0.55)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M-11 -125 L11 -125 L10.2 -135 L-10.2 -135 Z" fill="url(#kwBrass)" stroke="#6e4a10" strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M-9.4 -128 L9.4 -128" stroke="rgba(90,50,0,0.5)" strokeWidth="0.8" />
        </g>
      ))}
      {/* внешний деревянный кант */}
      <circle r="121" fill="none" stroke="url(#kwRim)" strokeWidth="7" />
      <circle r="124.6" fill="none" stroke="#2c1608" strokeWidth="0.9" />
      {/* широкий латунный обод */}
      <path fillRule="evenodd" d="M-117.5 0 A117.5 117.5 0 1 0 117.5 0 A117.5 117.5 0 1 0 -117.5 0 Z M-93.5 0 A93.5 93.5 0 1 1 93.5 0 A93.5 93.5 0 1 1 -93.5 0 Z" fill="url(#kwBrassRing)" stroke="#6e4a10" strokeWidth="1" />
      <circle r="113.8" fill="none" stroke="rgba(255,248,200,0.55)" strokeWidth="1.2" />
      <circle r="97.4" fill="none" stroke="rgba(110,70,10,0.55)" strokeWidth="1.4" />
      <circle r="105.5" fill="none" stroke="rgba(120,78,12,0.35)" strokeWidth="0.8" strokeDasharray="3 4" />
      {/* внутренний деревянный венец */}
      <circle r="90" fill="none" stroke="url(#kwRim)" strokeWidth="6.5" />
      <circle r="86.6" fill="none" stroke="#2c1608" strokeWidth="0.8" />
      {/* спицы */}
      {spokes.map((a) => (
        <g key={`s${a}`} transform={`rotate(${a})`}>
          <path d="M-5.6 -88 L-7 -68 Q-10.5 -59 -7 -50 L-5.4 -33 L5.4 -33 L7 -50 Q10.5 -59 7 -68 L5.6 -88 Z" fill="url(#kwSpoke)" stroke="#2c1608" strokeWidth="1" />
          <path d="M-2 -86 L-2 -38" stroke="rgba(255,225,180,0.34)" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="-8" y="-64" width="16" height="4" rx="1.4" fill="url(#kwBrass)" stroke="#6e4a10" strokeWidth="0.7" />
          <rect x="-7" y="-92" width="14" height="5" rx="1.6" fill="url(#kwBrass)" stroke="#6e4a10" strokeWidth="0.7" />
        </g>
      ))}
      {/* заклёпки по ободу: большие на стыках, мелкие между ними */}
      {spokes.map((a) => (
        <g key={`b${a}`} transform={`rotate(${a})`}>
          <g transform="translate(0 -105.5)">
            <circle r="6.4" fill="#5a3a08" />
            <circle r="5.2" fill="url(#kwHub)" stroke="#6e4a10" strokeWidth="0.7" />
            <circle cx="-1.5" cy="-1.7" r="1.6" fill="rgba(255,255,235,0.9)" />
          </g>
          <g transform={`rotate(30) translate(0 -105.5)`}>
            <circle r="3" fill="#5a3a08" />
            <circle r="2.3" fill="url(#kwHub)" />
          </g>
        </g>
      ))}
      {/* ступица */}
      <circle cx="2" cy="4" r="40" fill="rgba(0,0,0,0.3)" />
      <circle r="39" fill="url(#kwHub)" stroke="#6e4a10" strokeWidth="1.4" />
      <circle r="31" fill="none" stroke="rgba(90,50,0,0.6)" strokeWidth="1.2" />
      <circle r="26" fill="url(#kwBrass)" stroke="#8e5e10" strokeWidth="1" />
      {[45, 135, 225, 315].map((a) => (
        <g key={a} transform={`rotate(${a}) translate(0 -19)`}>
          <circle r="3.6" fill="#7a4e0c" />
          <circle r="2.8" fill="url(#kwHub)" />
        </g>
      ))}
      <circle r="11" fill="#7a4e0c" />
      <circle r="9" fill="url(#kwHub)" stroke="#6e4a10" strokeWidth="0.8" />
      <path d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" fill="#fff6c8" opacity="0.8" />
    </svg>
  );
}
