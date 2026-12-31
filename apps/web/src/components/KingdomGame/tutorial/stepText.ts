import { fillKeys } from "../controls/config";
import { PAD_ACTIONS, type PadAction } from "../gamepad/config";
import type { InputMode } from "../gamepad/manager";
import { padLabel } from "../gamepad/useKingdomPad";
import type { Lang, Step } from "./types";

/** {confirm}, {attack}, ... - значки кнопок подключённого контроллера. */
const fillPad = (text: string) => text.replace(/\{(\w+)\}/g, (all, a: string) => ((PAD_ACTIONS as readonly string[]).includes(a) ? padLabel(a as PadAction) : all));

/** Реплика для активного управления; без своего варианта - общий текст. */
export function stepText(step: Pick<Step, "text" | "touchText" | "keysText" | "padText">, device: InputMode, lang: Lang): string {
  if (device === "keys") return step.keysText ? fillKeys(step.keysText[lang]) : step.text[lang];
  if (device === "pad") return fillPad((step.padText ?? step.text)[lang]);
  return (step.touchText ?? step.text)[lang];
}
