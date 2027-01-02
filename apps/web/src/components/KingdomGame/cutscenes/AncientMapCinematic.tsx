"use client";

import type { Lang } from "../tutorial/types";
import { drawAncientMapScene, MAP_SCENE_S } from "./ancientMapScene";
import KingdomCutscene, { type SceneCue } from "./KingdomCutscene";

/** Моменты звуков, секунды: корона поднимается, лист выходит, на карте появляются берега. */
const CUES: readonly SceneCue[] = [[0.8, "rescue"], [4.3, "drop"], [8, "chapter"]];

/** Катсцена обнаружения Древней карты: идёт перед диалогом финала подглавы 30. Своих реплик нет; подпись - уже существующий список находок. */
export default function AncientMapCinematic(props: { lang: Lang; caption: string; next: string; onDone: () => void }) {
  return <KingdomCutscene draw={drawAncientMapScene} seconds={MAP_SCENE_S} cues={CUES} {...props} />;
}
