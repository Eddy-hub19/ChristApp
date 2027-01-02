"use client";

import { useEffect, useRef } from "react";
import type { BogAction } from "./kingdomBog";
import type { OathAction } from "./kingdomOath";
import type { DeepAction } from "./kingdomDeep";
import type { DiveAction } from "./kingdomDive";
import { scaled } from "./kingdomMap";
import type { CafeAction } from "./kingdomCafeOps";
import { DISHES } from "./kingdomCafeArt";
import type { CampAction } from "./kingdomIsland";
import type { WarrenAction } from "./kingdomMaze";
import type { TrialAction } from "./kingdomTrials";
import type { PirateAction, TrophyAction } from "./kingdomRaiders";
import styles from "./KingdomGame.module.scss";

export type SeaAction = DiveAction | PirateAction | "plunge" | "winch" | `t-${TrophyAction}` | `p-${CampAction}` | `w-${WarrenAction | TrialAction}` | `c-${CafeAction}` | `b-${BogAction}` | `o-${OathAction}` | `d-${DeepAction}`;

const ICON: Record<string, string> = { dive: "🤿", grab: "🤝", tie: "🪢", climb: "🪜", shoot: "🔱", struggle: "💪", surface: "⬆️", hook: "🪝", plunge: "🤿", winch: "⚙️", patch: "🔨", flame: "🔥", raid: "🏴‍☠️", retreat: "↩️", strike: "⚔️", "t-man": "🏴", "t-leave": "↩️", "t-helm": "☸️", "t-unhelm": "✋", "t-sail": "⛵", "t-anchor": "⚓", "t-tow": "🪢", "t-untow": "✂️", "p-key": "🗝️", "p-free": "🔓", "p-gear": "🎒", "p-rope0": "🔪", "p-rope1": "🔪", "p-winch": "⚓", "p-lever": "🕹️", "p-wedge": "🪵", "p-pebble": "🪨", "p-sail": "⛵", "w-gear": "⚙️", "w-drop": "✋", "w-wedge": "🪵", "w-lever": "🕹️", "w-install": "🔧", "w-crank": "🎡", "w-enter": "🕳️", "w-leave": "↩️", "w-rot": "📦", "w-compost": "🍂", "w-valve": "🔧", "w-fan": "🌀", "w-race": "🏁", "w-moon": "🌙", "w-mirror": "🪞", "w-torch": "🔥", "w-mount": "🕯️", "w-suspect": "🐰", "w-evidence": "🔍", "c-enter": "🥕", "c-leave": "↩️", "c-gather": "🧺", "c-store": "📥", "c-drop": "✋", "c-build": "🔨", "c-buy": "⛵", "c-cook": "🍳", "c-put": "➡️", "c-collect": "🍽️", "c-tray": "🛎️", "c-serve": "🤲", "c-clean": "🧽", "c-sail": "⛵", "c-visit": "🥕", "b-pull": "💪", "b-help": "🤝", "b-pluck": "🩹", "b-antidote": "🧪", "b-regen": "🍵", "b-key": "🗝️", "b-insert": "🔑", "b-stir": "🥄", "b-repair": "🔧", "b-sluice": "🕹️", "b-rope": "🪢", "b-pick": "🌿", "b-brew": "🫕", "b-turn": "🪞", "b-craft": "🧵", "o-mask": "🤿", "o-armor": "🛡️", "o-dive": "🤿", "o-surface": "⬆️", "o-channel": "💧", "o-sluice": "🕹️", "o-mirror": "🪞", "o-torch": "🔥", "o-open": "⚙️", "o-align": "🔆", "d-mask": "🤿", "d-armor": "🛡️", "d-bell": "🔔", "d-take": "🫳", "d-place": "🦪", "d-wheel": "☸️", "d-light": "🔥", "d-song": "🐚" };

/** Подпись кнопки кафе: у готовки и раздачи - название блюда. */
function cafeLabel(a: string, t: (key: string) => string): string {
  const [name, arg] = a.slice(2).split(":");
  return arg === undefined ? t(`cafe.op.${name}`) : `${t(`cafe.op.${name}`)}: ${t(`cafe.dish.${DISHES[Number(arg)]}`)}`;
}

/** Подпись кнопки норы: номер колена/зеркала дописывается, подозреваемый и улика берутся из своих групп. */
function warrenLabel(a: string, t: (key: string) => string): string {
  const [name, arg] = a.slice(2).split(":");
  if (name === "suspect" || name === "evidence") return t(`warren.${name}.${arg}`);
  return arg === undefined ? t(`warren.${name}`) : `${t(`warren.${name}`)} ${Number(arg) + 1}`;
}
/** Цена заказов травницы - копия `HERBALIST` из kingdom.swamp.gear.ts. */
const HERBALIST_COST = { boots: [["wool", 8], ["wood", 6]], regen: [["food", 10], ["wool", 2]] } as const;

/** Подпись кнопки болота: у трав - название, у шлюзов и зеркал - номер. */
function bogLabel(a: string, t: (key: string) => string, solo: boolean): string {
  const [name, arg] = a.slice(2).split(":");
  if (name === "craft") {
    const price = HERBALIST_COST[arg as keyof typeof HERBALIST_COST].map(([res, n]) => `${scaled(n, solo)} ${t(`bog.res.${res}`)}`);
    return `${t(`bog.craft_${arg}`)} (${price.join(", ")})`;
  }
  if (name === "pick" || name === "brew") return `${t(`bog.${name}`)}: ${t(`bog.herb${arg}`)}`;
  return name === "sluice" || name === "turn" ? `${t(`bog.${name}`)} ${Number(arg) + 1}` : t(`bog.${name}`);
}

/** Цена огнестойких доспехов - копия `FIRE_ARMOR` из kingdom.swamp.gear.ts. */
const FIRE_ARMOR_COST = [["iron", 12], ["wool", 6]] as const;

/** Подпись кнопки храма: у зеркал, факелов и механизмов - номер по месту слева направо. */
function oathLabel(a: string, t: (key: string) => string, solo: boolean): string {
  const [name, arg] = a.slice(2).split(":");
  if (name === "armor") return `${t("oath.armor")} (${FIRE_ARMOR_COST.map(([res, n]) => `${scaled(n, solo)} ${t(`bog.res.${res}`)}`).join(", ")})`;
  if (name === "mirror") return `${t("oath.mirror")} ${Number(arg) - 14}`;
  if (name === "torch") return `${t("oath.torch")} ${Number(arg) - 17}`;
  return name === "open" || name === "align" ? `${t(`oath.${name}`)} ${Number(arg) + 1}` : t(`oath.${name}`);
}

/** Подпись кнопки глубин. Без номеров: свитки называют колокола, огни и раковины по месту на экране. */
function deepLabel(a: string, t: (key: string, values?: Record<string, number>) => string): string {
  const [name, arg] = a.slice(2).split(":");
  if (name === "armor") return t("deep.armor", { iron: DEEP_ARMOR_COST.iron, wool: DEEP_ARMOR_COST.wool });
  if (name === "take") return t(`deep.take${arg}`);
  if (name === "wheel") return t(`deep.wheel${arg}`);
  return t(`deep.${name}`);
}

/** Цена коралловых доспехов на двоих; соло сервер уменьшает. */
const DEEP_ARMOR_COST = { iron: 14, wool: 8 };

/** Лебёдку держат: команда повторяется, пока кнопка нажата, мс. */
const HOLD_MS = 300;

/** Кнопки моря: нырнуть, подхватить, привязать, выстрелить, вырваться, крюк и лебёдка. Только доступные сейчас. */
export default function KingdomDiveBar({ actions, winch, spears, flames, solo, t, onAct }: { actions: readonly SeaAction[]; winch: number; spears: number; flames: number; solo: boolean; t: (key: string) => string; onAct: (op: string) => void }) {
  const hold = useRef<ReturnType<typeof setInterval> | null>(null);
  const release = () => {
    if (hold.current) clearInterval(hold.current);
    hold.current = null;
  };
  useEffect(() => release, []);
  return (
    <div className={styles.helmBar} data-tut="dive">
      {actions.map((a) => (
        <button
          key={a}
          type="button"
          className={styles.act}
          onPointerDown={(e) => {
            e.stopPropagation();
            onAct(a);
            if (a === "winch") {
              release();
              hold.current = setInterval(() => onAct(a), HOLD_MS);
            }
          }}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
        >
          <span aria-hidden>{ICON[a.split(":")[0]]}</span>
          <span>{a.startsWith("d-") ? deepLabel(a, t) : a.startsWith("o-") ? oathLabel(a, t, solo) : a.startsWith("b-") ? bogLabel(a, t, solo) : a.startsWith("c-") ? cafeLabel(a, t) : a.startsWith("w-") ? warrenLabel(a, t) : t(`ship.${a.replace("t-", "trophy.").replace("p-", "prison.").replace(/rope[01]/, "rope")}`)}{a === "winch" && winch > 0 ? ` ${winch}%` : a === "shoot" ? ` ${spears}` : a === "flame" ? ` ${flames}` : ""}</span>
        </button>
      ))}
    </div>
  );
}
