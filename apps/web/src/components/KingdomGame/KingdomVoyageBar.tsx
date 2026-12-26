"use client";

import type { VoyageControls } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

type T = (key: string, values?: Record<string, string | number>) => string;

interface Props {
  voyage: VoyageControls;
  t: T;
  onAct: (op: string) => void;
}

/** Сборы в дорогу (главы 37-39): погрузить припасы, починить корабль, отметиться на вечер прощания. */
export default function KingdomVoyageBar({ voyage, t, onAct }: Props) {
  const btn = (key: string, icon: string, label: string, op: string, on = false) => (
    <button key={key} type="button" className={`${styles.act} ${on ? styles.actOn : ""}`} aria-pressed={on || undefined} onPointerDown={(e) => { e.stopPropagation(); onAct(op); }}>
      <span aria-hidden>{icon}</span>
      <span>{label}</span>
    </button>
  );
  return (
    <div className={styles.helmBar} data-tut="voyage">
      {voyage.load ? btn("load", "📦", t("ship.load"), "load") : null}
      {voyage.fix ? btn("fix", "🔧", t("ship.fix"), "fix") : null}
      {voyage.ready
        ? voyage.meReady
          ? (
            <span className={`${styles.act} ${styles.actInfo}`}>
              <span aria-hidden>🏮</span>
              <span>{t("ship.readyWait", { n: voyage.readyN, total: voyage.readyTotal })}</span>
            </span>
          )
          : btn("ready", "🏮", t("ship.ready"), "ready")
        : null}
    </div>
  );
}
