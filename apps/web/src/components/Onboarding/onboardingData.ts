import type { LucideIcon } from "lucide-react";
import { BookOpen, Film, Gamepad2, Gem, MessageCircle, Settings } from "lucide-react";
import type { MascotMood } from "./Mascot";

/** Экраны тура (по порядку). Число совпадает с ONBOARDING_CONFIG.tourSteps сервера (проверяет тест). Тексты: onboarding.tour.steps.<id>. */
export const TOUR_STEPS: readonly { id: string; icon: LucideIcon; mood: MascotMood; color: string }[] = [
  { id: "chat", icon: MessageCircle, mood: "joy", color: "#5ec2a1" },
  { id: "word", icon: BookOpen, mood: "wink", color: "#e8b04a" },
  { id: "flock", icon: Gamepad2, mood: "wow", color: "#7aa8f0" },
  { id: "rewards", icon: Gem, mood: "joy", color: "#ef7f9a" },
  { id: "fun", icon: Film, mood: "wink", color: "#b497f0" },
  { id: "profile", icon: Settings, mood: "joy", color: "#7ccf8e" },
];

/** Чипы плашки: каждый - реальный раздел приложения (вкладки Библия/Чат/Киношка/Профиль, страница игр, «Отара», радио). Подписи: onboarding.welcome.chips.<id>. */
export const WELCOME_CHIPS: readonly { id: string; icon: LucideIcon; color: string }[] = [
  { id: "chat", icon: MessageCircle, color: "#5ec2a1" },
  { id: "bible", icon: BookOpen, color: "#e8b04a" },
  { id: "flock", icon: Gamepad2, color: "#7aa8f0" },
  { id: "games", icon: Gem, color: "#ef7f9a" },
  { id: "media", icon: Film, color: "#b497f0" },
];

/** Карточки подсказок: `anchor` - значение data-onboard элемента на экране (нет элемента - карточка без подсветки). */
export type HintStep = { anchor?: string };

export const HINT_STEPS: Record<string, readonly HintStep[]> = {
  "chat.list": [{ anchor: "chat-new" }, {}],
  "chat.room": [{ anchor: "chat-sticker" }, {}],
  bible: [{}, { anchor: "bible-search" }, {}],
  "bible.memorize": [{}],
  cinema: [{ anchor: "cinema-create" }, {}],
  music: [{}, {}],
  games: [{ anchor: "games-flock" }, { anchor: "games-quiz" }, {}],
  profile: [{ anchor: "profile-settings" }, {}],
  "flock.lobby": [{ anchor: "flock-play" }, { anchor: "flock-info" }, { anchor: "flock-quests" }, { anchor: "flock-balances" }],
  "flock.play": [{}, {}, {}],
  "flock.mode.castles": [{}, {}],
  "flock.mode.snow": [{}, {}],
  "flock.mode.maze": [{}, {}],
};

/** Ключ текстов подсказки: `chat.list` -> `chat_list`. */
export const hintKey = (id: string) => id.replace(/\./g, "_");
