import { useId, type ReactNode } from "react";
import type { GameId } from "@/lib/games/gameRegistry";

/**
 * Плитки игр для навбара страницы игр: в одном стиле с артом «Отары» (овечка на тёмно-зелёной полянке,
 * золотые искры), у каждой игры свой реквизит - лупа, пазл, пружинка-платформа.
 */
function Sheep({ y = 0 }: { y?: number }): ReactNode {
  return (
    <g transform={`translate(0 ${y})`}>
      <ellipse cx="11.5" cy="27" rx="3.2" ry="5" fill="#6b4a36" transform="rotate(18 11.5 27)" />
      <ellipse cx="36.5" cy="27" rx="3.2" ry="5" fill="#6b4a36" transform="rotate(-18 36.5 27)" />
      <g fill="#fff8ee" stroke="#d9c3a3" strokeWidth="0.7">
        <circle cx="15" cy="17" r="6.5" />
        <circle cx="24" cy="13" r="7" />
        <circle cx="33" cy="17" r="6.5" />
        <circle cx="13" cy="24" r="5" />
        <circle cx="35" cy="24" r="5" />
      </g>
      <ellipse cx="24" cy="27.5" rx="11.5" ry="10.5" fill="#fff3e2" stroke="#d9c3a3" strokeWidth="0.7" />
      <path d="M16.6 25.4c1.4-1.4 3.2-1.4 4.6 0" stroke="#4a3328" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M26.8 25.4c1.4-1.4 3.2-1.4 4.6 0" stroke="#4a3328" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <circle cx="15.8" cy="30" r="2.2" fill="#ffb5bd" opacity="0.7" />
      <circle cx="32.2" cy="30" r="2.2" fill="#ffb5bd" opacity="0.7" />
      <ellipse cx="24" cy="29.6" rx="1.7" ry="1.2" fill="#e58a96" />
      <path d="M22.4 31.6c.8.9 2.4.9 3.2 0" stroke="#4a3328" strokeWidth="1" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }): ReactNode {
  return <path d="M0-4.6C.6-1.6 1.6-.6 4.6 0 1.6.6.6 1.6 0 4.6-.6 1.6-1.6.6-4.6 0-1.6-.6-.6-1.6 0-4.6z" transform={`translate(${x} ${y}) scale(${s})`} fill="#ffd45a" />;
}

export default function GamesNavTile({ game, size = 40 }: { game: Exclude<GameId, "flock">; size?: number }): ReactNode {
  const uid = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ display: "block", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.35)" }}>
      <defs>
        <linearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b6a44" />
          <stop offset="1" stopColor="#173222" />
        </linearGradient>
        <clipPath id={`${uid}c`}>
          <rect width="48" height="48" rx="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}c)`}>
        <rect width="48" height="48" fill={`url(#${uid}b)`} />
        <path d="M0 44l3-5 2 4 3-6 2 7 3-5 2 6 3-4 2 5 3-6 3 6 3-5 2 5 3-4 3 6 3-5 2 4 3-6 2 8H0z" fill="#4f9a4b" />
        {game === "guess" ? (
          <>
            <Sheep y={-2} />
            <Sparkle x={8} y={9} s={0.9} />
            <Sparkle x={41} y={8} />
            <circle cx="36" cy="34" r="7" fill="#cfe8ff" fillOpacity="0.55" stroke="#e9b84e" strokeWidth="2.6" />
            <path d="M41 39.5l5 5.5" stroke="#e9b84e" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M32.6 31.5a4.6 4.6 0 0 1 3.4-1.7" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          </>
        ) : game === "puzzle" ? (
          <>
            <Sheep y={-3} />
            <Sparkle x={9} y={9} />
            <Sparkle x={40} y={7} s={0.8} />
            <path d="M30 31h4a2.2 2.2 0 1 1 4 0h5v5a2.2 2.2 0 1 0 0 4v5H30v-5a2.2 2.2 0 1 0 0-4z" fill="#f08a3c" stroke="#a9511c" strokeWidth="1" strokeLinejoin="round" />
            <path d="M32 33.5h3" stroke="#ffc58a" strokeWidth="1.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Sheep y={-4} />
            <Sparkle x={8} y={8} s={0.9} />
            <Sparkle x={41} y={12} s={0.8} />
            <path d="M24 35l-3 1.4 6 1.4-6 1.4 6 1.4-3 1.4" stroke="#cfd6df" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <rect x="12" y="43" width="24" height="4" rx="2" fill="#e9b84e" />
          </>
        )}
      </g>
    </svg>
  );
}
