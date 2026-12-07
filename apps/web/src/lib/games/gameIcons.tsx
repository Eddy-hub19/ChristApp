import type { ComponentType } from "react";
import { DoodleIcon, FlockIcon, GuessIcon, PuzzleIcon, type ColorIconProps } from "@/components/icons/game";
import QuizIcon from "@/components/BibleQuiz/QuizIcon";
import type { GameId } from "./gameRegistry";

const QuizGameIcon = ({ size }: ColorIconProps) => <QuizIcon size={typeof size === "number" ? size : 18} />;

const GAME_ICONS: Record<GameId, ComponentType<ColorIconProps>> = {
  doodle: DoodleIcon,
  guess: GuessIcon,
  puzzle: PuzzleIcon,
  quiz: QuizGameIcon,
  flock: FlockIcon,
};

type GameIconProps = ColorIconProps & { game: GameId };

/** Єдина кольорова іконка гри для меню, карток, статусу «грає…». Колір не залежить від currentColor; `muted` — для неактивного стану. */
export default function GameIcon({ game, size = 18, ...rest }: GameIconProps) {
  const Icon = GAME_ICONS[game];
  return <Icon size={size} {...rest} />;
}
