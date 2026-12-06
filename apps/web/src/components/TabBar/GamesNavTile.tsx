import { useId, type ReactNode } from "react";
import type { GameId } from "@/lib/games/gameRegistry";

/**
 * Плитки игр для навбара страницы игр: в одном стиле с артом «Отары» (тёмно-зелёная полянка, золотые искры,
 * мягкие объёмные формы), у каждой игры свой предмет - лупа с вопросом, пазлы, пружина на платформе.
 */
function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }): ReactNode {
  return <path d="M0-4.6C.6-1.6 1.6-.6 4.6 0 1.6.6.6 1.6 0 4.6-.6 1.6-1.6.6-4.6 0-1.6-.6-.6-1.6 0-4.6z" transform={`translate(${x} ${y}) scale(${s})`} fill="#ffd45a" />;
}

export default function GamesNavTile({ game, size = 40 }: { game: Exclude<GameId, "flock"> | "quiz"; size?: number }): ReactNode {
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
            <Sparkle x={9} y={10} s={0.9} />
            <Sparkle x={41} y={9} />
            <circle cx="21" cy="21" r="13" fill="#d6ecff" fillOpacity="0.28" stroke="#f0c25a" strokeWidth="4" />
            <circle cx="21" cy="21" r="13" fill="none" stroke="#b98a2a" strokeWidth="0.8" />
            <path d="M31 31l10 10.5" stroke="#f0c25a" strokeWidth="6" strokeLinecap="round" />
            <path d="M31 31l10 10.5" stroke="#b98a2a" strokeWidth="1" strokeLinecap="round" />
            <path d="M14.5 14.5a9 9 0 0 1 6-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.85" />
            <text x="21" y="28" textAnchor="middle" fontSize="21" fontWeight="800" fontFamily="system-ui, sans-serif" fill="#fff4cf">?</text>
          </>
        ) : game === "puzzle" ? (
          <>
            <Sparkle x={8} y={9} s={0.9} />
            <Sparkle x={41} y={10} s={0.8} />
            <path d="M6 14h9a3.2 3.2 0 1 1 6.4 0H30v8.6a3.2 3.2 0 1 0 0 6.4V37H6z" transform="translate(0 -2)" fill="#f08a3c" stroke="#a9511c" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M24 24h8.6a3.2 3.2 0 1 1 6.4 0H43v9.6a3.2 3.2 0 1 0 0 6.4V43H24z" transform="translate(-2 -1)" fill="#f2c24e" stroke="#9e7414" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M9 14.5h7" stroke="#ffc58a" strokeWidth="1.4" strokeLinecap="round" />
          </>
        ) : game === "quiz" ? (
          <>
            <Sparkle x={9} y={9} s={0.9} />
            <Sparkle x={41} y={10} s={0.8} />
            <path d="M5 15c6-2.600 12-2 19 1.500V41c-7-3.500-13-4-19-1.500z" fill="#8d63e0" stroke="#4c2f94" strokeWidth="1" strokeLinejoin="round" />
            <path d="M43 15c-6-2.600-12-2-19 1.500V41c7-3.500 13-4 19-1.500z" fill="#fff0cf" stroke="#b79a5a" strokeWidth="1" strokeLinejoin="round" />
            <path d="M29 23h9M29 28h9M29 33h6" stroke="#a89260" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M24 3.500l2 4.200 4.600.6-3.300 3.200.8 4.600-4.100-2.200-4.100 2.200.8-4.600-3.300-3.200 4.600-.6z" fill="#ffd45a" stroke="#b98a2a" strokeWidth="0.9" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <Sparkle x={9} y={9} s={0.9} />
            <Sparkle x={40} y={14} s={0.8} />
            <path d="M24 5l-6.5 8h4v5h5v-5h4z" fill="#ffe27a" stroke="#c99a1e" strokeWidth="1" strokeLinejoin="round" />
            <path d="M24 21l-6 3 12 3-12 3 12 3-6 3" stroke="#dfe6ee" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <rect x="9" y="38" width="30" height="5.5" rx="2.75" fill="#f0c25a" stroke="#b98a2a" strokeWidth="0.9" />
          </>
        )}
      </g>
    </svg>
  );
}
