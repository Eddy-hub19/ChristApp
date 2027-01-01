import type { OnboardingScreen } from "./OnboardingVisualProps";

type TourStep = {
  id: Exclude<OnboardingScreen, "welcome">;
  paths: readonly (keyof typeof DESTINATIONS)[];
};

export const TOUR_STEPS: readonly TourStep[] = [
  { id: "word", paths: ["/bible"] },
  { id: "chat", paths: ["/chat", "/chat?tab=channels"] },
  { id: "kingdom", paths: ["/games/kingdom"] },
  { id: "flock", paths: ["/games/flock", "/games"] },
  { id: "fun", paths: ["/cinema", "/music"] },
  { id: "finish", paths: ["/profile"] },
];

export const DESTINATIONS = {
  "/bible": "bible",
  "/chat": "chat",
  "/chat?tab=channels": "channels",
  "/games/kingdom": "kingdom",
  "/games/flock": "flock",
  "/games": "games",
  "/cinema": "cinema",
  "/music": "music",
  "/profile": "profile",
} as const;

/** Карточки подсказок: `anchor` - значение data-onboard элемента на экране (нет элемента - карточка без подсветки). */
export type HintStep = { anchor?: string };

export const HINT_STEPS: Record<string, readonly HintStep[]> = {
  "chat.list": [{ anchor: "chat-new" }, {}],
  "chat.room": [{ anchor: "chat-sticker" }, {}],
  bible: [{}, { anchor: "bible-search" }, {}],
  "bible.memorize": [{}],
  cinema: [{ anchor: "cinema-create" }, {}],
  music: [{}, {}, {}],
  games: [{ anchor: "games-flock" }, {}],
  kingdom: [{}, {}, {}],
  "chat.channels": [{}, {}],
  "bible.study": [{}, {}],
  profile: [{ anchor: "profile-settings" }, {}],
  "flock.lobby": [{ anchor: "flock-play" }, { anchor: "flock-info" }, { anchor: "flock-quests" }, { anchor: "flock-balances" }],
  "flock.play": [{}, {}, {}],
  "flock.mode.castles": [{}, {}],
  "flock.mode.snow": [{}, {}],
  "flock.mode.maze": [{}, {}],
};

/** Ключ текстов подсказки: `chat.list` -> `chat_list`. */
export const hintKey = (id: string) => id.replace(/\./g, "_");
