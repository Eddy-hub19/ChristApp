import { useId, type ReactNode } from "react";
import { Puzzle, UserSearch, ChevronsUp } from "lucide-react";
import type { GameId } from "@/lib/games/gameRegistry";

/** Овца из «Отары» (те же формы: шерсть из кругов, мордочка, ушки), но в стиле стекла: прозрачные заливки, светлая кромка, блик. */
function GlassSheep({ size, uid }: { size: number; uid: string }): ReactNode {
  const circles = [
    [6.6, 12, 3.6],
    [10, 9.3, 3.7],
    [11.4, 13.4, 3.5],
    [6.6, 15.4, 2.9],
  ] as const;
  const edge = "rgba(255,255,255,0.78)";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <defs>
        <linearGradient id={`${uid}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#c9d4ea" stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#aeb9d6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#4a5578" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path d="M7.4 16.5v4.2M11.6 16.5v4.2" stroke={edge} strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
      <path d="M14.6 9.2L11.9 7.4c-.9 1.4-.2 3 1.2 3.6zM20.6 9.2l2.4-1.4c.7 1.3 0 2.9-1.4 3.4z" fill={`url(#${uid}f)`} stroke={edge} strokeWidth="0.8" strokeLinejoin="round" />
      <g fill={`url(#${uid}w)`} stroke={edge} strokeWidth="0.8">
        {circles.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <ellipse cx="17.7" cy="12.6" rx="4.5" ry="5.4" fill={`url(#${uid}f)`} stroke={edge} strokeWidth="0.9" />
      <circle cx="16.2" cy="11.2" r="1.05" fill="#ffffff" fillOpacity="0.95" />
      <circle cx="19.3" cy="11.2" r="1.05" fill="#ffffff" fillOpacity="0.95" />
      <ellipse cx="17.7" cy="15.2" rx="1.9" ry="1.2" fill="#ffffff" fillOpacity="0.28" stroke={edge} strokeWidth="0.6" />
      <path d="M4.3 10.5c.5-1.3 1.6-2 2.9-2M9 7.3c.7-.6 1.5-.8 2.3-.7" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

/**
 * Иконки игр для навбара страницы игр: строгий линейный стиль с серебристым градиентом
 * вместо цветных «игровых» иллюстраций.
 */
export default function GamesNavIcon({ game, size = 26 }: { game: GameId; size?: number }): ReactNode {
  const uid = useId().replace(/:/g, "");
  const common = { size, strokeWidth: 1.7, stroke: `url(#${uid})`, "aria-hidden": true } as const;
  return (
    <span style={{ display: "inline-flex", filter: "drop-shadow(0 1px 6px rgba(255,255,255,0.18))" }}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#aab3c7" />
          </linearGradient>
        </defs>
      </svg>
      {game === "guess" ? (
        <UserSearch {...common} />
      ) : game === "puzzle" ? (
        <Puzzle {...common} />
      ) : game === "doodle" ? (
        <ChevronsUp {...common} />
      ) : (
        <GlassSheep size={size} uid={uid} />
      )}
    </span>
  );
}
