"use client";

import type { DinghyAction } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

const LOOK: Record<DinghyAction, { icon: string; label: string }> = {
  lower: { icon: "🛶", label: "ship.dinghyLower" },
  board: { icon: "⬇️", label: "ship.dinghyBoard" },
  ladder: { icon: "🪜", label: "ship.dinghyLadder" },
  hoist: { icon: "⬆️", label: "ship.dinghyHoist" },
};

/** Кнопки шлюпки: спустить, сесть, подняться по трапу, поднять на борт. Показываются только там, где действие возможно. */
export default function KingdomDinghyBar({ actions, t, onAct }: { actions: readonly DinghyAction[]; t: (key: string) => string; onAct: (op: string, arg: string) => void }) {
  return (
    <div className={styles.helmBar} data-tut="dinghy">
      {actions.map((a) => (
        <button key={a} type="button" className={styles.act} onPointerDown={(e) => { e.stopPropagation(); onAct("dinghy", a); }}>
          <span aria-hidden>{LOOK[a].icon}</span>
          <span>{t(LOOK[a].label)}</span>
        </button>
      ))}
    </div>
  );
}
