import { useId, type ReactNode } from "react";
import { Puzzle, UserSearch, ChevronsUp } from "lucide-react";
import type { GameId } from "@/lib/games/gameRegistry";

/** Овца контуром: тот же язык линий (24px, 1.7px), что и у остальных иконок навбара. */
function SheepGlyph(): ReactNode {
  return (
    <>
      <path d="M6.6 14.2a2.6 2.6 0 0 1-.4-4.9 3.2 3.2 0 0 1 5.3-2.2 3.2 3.2 0 0 1 5.1 2.4 2.5 2.5 0 0 1 .5 4.7z" />
      <path d="M15.6 10.6l1.8-.4a1.9 1.9 0 0 1 2.4 1.2c.2.7-.1 1.4-.7 1.8l-1.5.9" />
      <path d="M8.4 14.3v3.4M13.8 14.3v3.4" />
    </>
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
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${uid})`} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <SheepGlyph />
        </svg>
      )}
    </span>
  );
}
