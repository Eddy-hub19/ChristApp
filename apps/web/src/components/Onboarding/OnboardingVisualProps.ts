import type { Ref } from "react";

export type OnboardingScreen = "welcome" | "word" | "chat" | "kingdom" | "flock" | "fun" | "finish";

/** Контракт feat/onboarding-visual. OnboardingVisual.tsx — default export.
 * Контроллер оборачивает компонент в полноэкранный dialog, обрабатывает
 * клавиатуру, свайпы и Tab. Визуальный слой выводит прогресс и кнопки.
 * primaryRef передать основной кнопке. При busy блокировать действия.
 * offer — отдельное приглашение, без прогресса. Для updates показывать
 * только переданные экраны, без приветствия и награды.
 */
export type OnboardingVisualProps = {
  mode: "full" | "updates" | "offer";
  screen: OnboardingScreen;
  direction: "forward" | "back";
  current: number;
  total: number;
  progressLabel: string;
  title: string;
  text: string;
  reward: string | null;
  error: string | null;
  busy: boolean;
  primaryRef: Ref<HTMLButtonElement>;
  primaryLabel: string;
  backLabel: string | null;
  skipLabel: string | null;
  destinations: readonly { path: string; label: string }[];
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onOpen: (path: string) => void;
};
