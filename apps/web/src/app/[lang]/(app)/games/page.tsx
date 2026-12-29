import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";
import GamesScreen from "./GamesScreen";

const PLAY_CARDS = { doodle: "game-doodle", puzzle: "game-puzzle", guess: "game-guess", quiz: "game-quiz" } as const;

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ play?: string }> };

/** `/games?play=<игра>` открывает одиночную игру - у каждой своя карточка. */
export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ lang }, { play }] = await Promise.all([params, searchParams]);
  const kind = play && Object.hasOwn(PLAY_CARDS, play) ? PLAY_CARDS[play as keyof typeof PLAY_CARDS] : null;
  return kind ? shareMetadata(lang, { kind }, `/games?play=${play}`) : shareMetadata(lang, { kind: "games" }, "/games");
}

export default function GamesPage() {
  return <GamesScreen />;
}
