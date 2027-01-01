"use client";

import { useEffect, useRef } from "react";
import type { DiveAction } from "./kingdomDive";
import styles from "./KingdomGame.module.scss";

export type SeaAction = DiveAction | "plunge" | "winch";

const ICON: Record<SeaAction, string> = { dive: "🤿", grab: "🤝", tie: "🪢", climb: "🪜", shoot: "🔱", struggle: "💪", surface: "⬆️", hook: "🪝", plunge: "🤿", winch: "⚙️" };
/** Лебёдку держат: команда повторяется, пока кнопка нажата, мс. */
const HOLD_MS = 300;

/** Кнопки моря: нырнуть, подхватить, привязать, выстрелить, вырваться, крюк и лебёдка. Только доступные сейчас. */
export default function KingdomDiveBar({ actions, winch, spears, t, onAct }: { actions: readonly SeaAction[]; winch: number; spears: number; t: (key: string) => string; onAct: (op: string) => void }) {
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
          <span>{t(`ship.${a}`)}{a === "winch" && winch > 0 ? ` ${winch}%` : a === "shoot" ? ` ${spears}` : ""}</span>
        </button>
      ))}
    </div>
  );
}
