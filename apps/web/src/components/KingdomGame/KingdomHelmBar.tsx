"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Anchor, ArrowLeftRight, ArrowDownToLine, ArrowUpFromLine, ChevronDown, ChevronUp, LogOut, MapPinCheck, Sailboat, ShipWheel, Square, Unlink, X } from "lucide-react";
import type { ShipControls } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

type T = ((key: string, values?: Record<string, string | number>) => string) & { has?: (key: string) => boolean };

interface Props {
  ship: ShipControls;
  t: T;
  onShip: (op: string, arg?: number) => void;
  onPass?: () => void;
  /** Идёт обучение управлению: у кнопок видны подписи. */
  labels?: boolean;
}

/** Сколько держать кнопку, чтобы вместо действия показать подпись. */
export const HELM_HOLD_MS = 450;
const ICON = 22;

/**
 * Управление кораблём в HUD: столбик значков у правого края. У штурвала - «взяться», у рулевого - якорь, паруса, трап/швартовы/причал,
 * передать и отпустить; показываются только доступные сейчас действия. Подпись - в обучении или по долгому нажатию (действие тогда не выполняется).
 */
export default function KingdomHelmBar({ ship, t, onShip, onPass, labels = false }: Props) {
  const [tip, setTip] = useState("");
  const hold = useRef({ timer: 0, key: "", long: false });
  const release = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.key = "";
    setTip("");
  };
  useEffect(() => () => window.clearTimeout(hold.current.timer), []);

  const btn = (key: string, icon: ReactNode, label: string, op: string, arg?: number, extra = "", pressed?: boolean) => {
    const act = () => {
      onShip(op, arg);
      if (op === "pass") onPass?.();
    };
    return (
      <span key={key} className={styles.helmItem}>
        {labels || tip === key ? <span className={styles.helmTip} aria-hidden>{label}</span> : null}
        <button
          type="button"
          className={`${styles.act} ${styles.helmBtn} ${extra}`}
          aria-label={label}
          aria-pressed={pressed}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.stopPropagation();
            window.clearTimeout(hold.current.timer);
            hold.current = { key, long: false, timer: window.setTimeout(() => { hold.current.long = true; setTip(key); }, HELM_HOLD_MS) };
          }}
          onPointerUp={() => {
            const fire = hold.current.key === key && !hold.current.long;
            release();
            if (fire) act();
          }}
          onPointerLeave={release}
          onPointerCancel={release}
          // клавиатура и скринридер: у таких нажатий нет указателя
          onClick={(e) => { if (e.detail === 0) act(); }}
        >
          {icon}
        </button>
      </span>
    );
  };
  const moving = !ship.moored && !ship.docking;
  return (
    <div className={styles.helmCol} data-tut="helm">
      {!ship.helming && ship.helmName ? (
        <span className={`${styles.act} ${styles.actInfo}`}>
          <ShipWheel size={16} aria-hidden />
          <span>{t("ship.helmBy", { name: ship.helmName })}</span>
        </span>
      ) : null}
      {!ship.helming && ship.nearHelm && !ship.helmName ? btn("helm", <ShipWheel size={ICON} />, t("ship.helm"), "helm") : null}
      {ship.helming ? (
        <>
          {/* подпись - действие, подсветка - состояние: якорь отдан / паруса стоят */}
          {moving ? btn("anchor", <Anchor size={ICON} />, t(ship.anchor ? "ship.anchorUp" : "ship.anchorDown"), "anchor", ship.anchor ? 0 : 1, ship.anchor ? styles.actOn : "", ship.anchor) : null}
          {moving ? btn("sail", <><Sailboat size={ICON} />{ship.sail ? null : <i className={styles.helmOff} />}</>, t(ship.sail ? "ship.sailDown" : "ship.sailUp"), "sail", ship.sail ? 0 : 1, ship.sail ? styles.actOn : "", ship.sail) : null}
          {ship.rowing ? (
            <span className={styles.thrustGroup} role="group" aria-label={t("ship.thrust.title")}>
              {btn("thrBack", <ChevronDown size={ICON} />, t("ship.thrust.back"), "thr", -1, ship.thrust < 0 ? styles.actOn : "", ship.thrust < 0)}
              {btn("thrStop", <Square size={16} />, t("ship.thrust.stop"), "thr", 0, ship.thrust === 0 ? styles.actOn : "", ship.thrust === 0)}
              {btn("thrFwd", <ChevronUp size={ICON} />, t("ship.thrust.fwd"), "thr", 1, ship.thrust > 0 ? styles.actOn : "", ship.thrust > 0)}
            </span>
          ) : null}
          {ship.docking || (ship.moored && ship.phase === 3)
            ? btn("cdock", <X size={ICON} />, t(ship.moored || ship.phase === 3 ? "ship.cancelCast" : "ship.cancelDock"), "cdock")
            : ship.moored
              ? [btn("cast", <Unlink size={ICON} />, t("ship.cast"), "cast", undefined, styles.actPrimary), btn(ship.gw ? "gwUp" : "gwDown", ship.gw ? <ArrowUpFromLine size={ICON} /> : <ArrowDownToLine size={ICON} />, t(ship.gw ? "ship.gwUp" : "ship.gwDown"), "gw", ship.gw ? 0 : 1)]
              : ship.canDock
                ? btn("dock", <MapPinCheck size={ICON} />, t("ship.dock"), "dock", undefined, styles.actPrimary)
                : null}
          {ship.partner ? btn("pass", <ArrowLeftRight size={ICON} />, t("ship.pass"), "pass") : null}
          {btn("unhelm", <LogOut size={ICON} />, t("ship.leave"), "unhelm")}
        </>
      ) : ship.moored && !ship.docking && (ship.nearRamp || ship.nearHelm) ? (
        btn("gw", ship.gw ? <ArrowUpFromLine size={ICON} /> : <ArrowDownToLine size={ICON} />, t(ship.gw ? "ship.gwUp" : "ship.gwDown"), "gw", ship.gw ? 0 : 1)
      ) : null}
    </div>
  );
}
