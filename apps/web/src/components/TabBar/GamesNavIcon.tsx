import { useId, type ReactNode } from "react";
import { Puzzle, UserSearch, ChevronsUp } from "lucide-react";
import type { GameId } from "@/lib/games/gameRegistry";

/**
 * Иконки игр для навбара страницы игр: строгий линейный стиль с серебристым градиентом
 * вместо цветных «игровых» иллюстраций.
 */
export default function GamesNavIcon({ game, size = 26 }: { game: Exclude<GameId, "flock">; size?: number }): ReactNode {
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
      ) : (
        <ChevronsUp {...common} />
      )}
    </span>
  );
}
