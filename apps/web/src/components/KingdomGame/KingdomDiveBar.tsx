"use client";

import { useEffect, useRef } from "react";
import type { DiveAction } from "./kingdomDive";
import type { CampAction } from "./kingdomIsland";
import type { WarrenAction } from "./kingdomMaze";
import type { PirateAction, TrophyAction } from "./kingdomRaiders";
import styles from "./KingdomGame.module.scss";

export type SeaAction = DiveAction | PirateAction | "plunge" | "winch" | `t-${TrophyAction}` | `p-${CampAction}` | `w-${WarrenAction}`;

const ICON: Record<SeaAction, string> = { dive: "🤿", grab: "🤝", tie: "🪢", climb: "🪜", shoot: "🔱", struggle: "💪", surface: "⬆️", hook: "🪝", plunge: "🤿", winch: "⚙️", patch: "🔨", flame: "🔥", raid: "🏴‍☠️", retreat: "↩️", strike: "⚔️", "t-man": "🏴", "t-leave": "↩️", "t-helm": "☸️", "t-unhelm": "✋", "t-sail": "⛵", "t-anchor": "⚓", "t-tow": "🪢", "t-untow": "✂️", "p-key": "🗝️", "p-free": "🔓", "p-gear": "🎒", "p-rope0": "🔪", "p-rope1": "🔪", "p-winch": "⚓", "p-lever": "🕹️", "p-wedge": "🪵", "p-pebble": "🪨", "p-sail": "⛵", "w-gear": "⚙️", "w-drop": "✋", "w-wedge": "🪵", "w-lever": "🕹️", "w-install": "🔧", "w-crank": "🎡", "w-enter": "🕳️", "w-leave": "↩️" };
/** Лебёдку держат: команда повторяется, пока кнопка нажата, мс. */
const HOLD_MS = 300;

/** Кнопки моря: нырнуть, подхватить, привязать, выстрелить, вырваться, крюк и лебёдка. Только доступные сейчас. */
export default function KingdomDiveBar({ actions, winch, spears, flames, t, onAct }: { actions: readonly SeaAction[]; winch: number; spears: number; flames: number; t: (key: string) => string; onAct: (op: string) => void }) {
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
          <span aria-hidden>{ICON[a]}</span>
          <span>{t(a.startsWith("w-") ? `warren.${a.slice(2)}` : `ship.${a.replace("t-", "trophy.").replace("p-", "prison.").replace(/rope[01]/, "rope")}`)}{a === "winch" && winch > 0 ? ` ${winch}%` : a === "shoot" ? ` ${spears}` : a === "flame" ? ` ${flames}` : ""}</span>
        </button>
      ))}
    </div>
  );
}
