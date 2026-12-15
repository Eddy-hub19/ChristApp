import Image from "next/image";
import type { ReactNode } from "react";
import GamesNavTile from "@/components/TabBar/GamesNavTile";
import type { GameId } from "./gameRegistry";

/** Иконка игры для выпадающих меню: те же плитки, что в нижней панели страницы /games (арт «Отары», лупа, пазлы, пружина). */
export default function GameMenuIcon({ game, className, size = 28 }: { game: GameId | "kingdom"; className?: string; size?: number }): ReactNode {
  return (
    <span className={className} style={{ width: size, height: size, flex: `0 0 ${size}px`, display: "block" }} aria-hidden>
      {game === "flock" ? (
        <Image
          src="/flock/invite-sheep.png"
          alt=""
          width={size}
          height={size}
          unoptimized
          style={{ display: "block", width: size, height: size, borderRadius: 8, objectFit: "cover", boxShadow: "0 2px 8px rgba(0,0,0,0.35)" }}
        />
      ) : game === "kingdom" ? (
        <Image
          src="/flock/invite-kingdom.svg"
          alt=""
          width={size}
          height={size}
          unoptimized
          style={{ display: "block", width: size, height: size, borderRadius: 8, objectFit: "cover", boxShadow: "0 2px 8px rgba(0,0,0,0.35)" }}
        />
      ) : (
        <GamesNavTile game={game} size={size} />
      )}
    </span>
  );
}
