"use client";

import type { ShipControls } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

type T = ((key: string, values?: Record<string, string | number>) => string) & { has?: (key: string) => boolean };

interface Props {
  ship: ShipControls;
  t: T;
  onShip: (op: string, arg?: number) => void;
  onPass?: () => void;
}

/**
 * Управление кораблём в HUD: у штурвала - «взяться», у рулевого - якорь, паруса, трап/швартовы/причал, передать и отпустить.
 * Рулит рулевой джойстиком (корабль поворачивает к направлению ввода), поэтому лишних кнопок движения нет; всё в стиле остальных кнопок действий.
 */
export default function KingdomHelmBar({ ship, t, onShip, onPass }: Props) {
  const btn = (key: string, icon: string, label: string, op: string, arg?: number, extra = "", pressed?: boolean) => (
    <button key={key} type="button" className={`${styles.act} ${extra}`} aria-pressed={pressed} onPointerDown={(e) => { e.stopPropagation(); onShip(op, arg); if (op === "pass") onPass?.(); }}>
      <span aria-hidden>{icon}</span>
      <span>{label}</span>
    </button>
  );
  return (
    <div className={styles.helmBar}>
      {!ship.helming && ship.helmName ? (
        <span className={`${styles.act} ${styles.actInfo}`}>
          <span aria-hidden>☸</span>
          <span>{t("ship.helmBy", { name: ship.helmName })}</span>
        </span>
      ) : null}
      {!ship.helming && ship.nearHelm && !ship.helmName ? btn("helm", "☸", t("ship.helm"), "helm") : null}
      {ship.helming ? (
        <>
          {!ship.moored && !ship.docking ? btn("anchor", "⚓", t(ship.anchor ? "ship.anchorUp" : "ship.anchorDown"), "anchor", ship.anchor ? 0 : 1, ship.anchor ? styles.actOn : "", ship.anchor) : null}
          {!ship.docking ? btn("sail", "⛵", t(ship.sail ? "ship.sailDown" : "ship.sailUp"), "sail", ship.sail ? 0 : 1) : null}
          {ship.moored
            ? ship.gw
              ? btn("gwUp", "🪜", t("ship.gwUp"), "gw", 0)
              : [btn("cast", "🪢", t("ship.cast"), "cast"), btn("gwDown", "🪜", t("ship.gwDown"), "gw", 1)]
            : ship.canDock
              ? btn("dock", "🧭", t("ship.dock"), "dock")
              : null}
          {ship.partner ? btn("pass", "🤝", t("ship.pass"), "pass") : null}
          {btn("unhelm", "✋", t("ship.leave"), "unhelm")}
        </>
      ) : ship.moored && !ship.docking && (ship.nearRamp || ship.nearHelm) ? (
        btn("gw", "🪜", t(ship.gw ? "ship.gwUp" : "ship.gwDown"), "gw", ship.gw ? 0 : 1)
      ) : null}
    </div>
  );
}
