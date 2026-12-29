"use client";

/** Подсказка возле объекта: конкретная клавиша (или кнопка контроллера) и действие. На сенсорном экране не показывается. */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { padLabel } from "../gamepad/useKingdomPad";
import type { ShipControls, VoyageControls } from "../kingdomWorld";
import { keyLabel } from "./config";
import { useControlPrefs, useHintDevice } from "./useControls";
import { contextButtons, labelOf } from "./useKingdomKeys";
import s from "./Controls.module.scss";

/** `tick` - что угодно, меняющееся вместе с HUD: кнопки действий читаются после отрисовки. */
export default function KeyPrompt({ tick, ship, voyage }: { tick: object; ship: ShipControls | null; voyage: VoyageControls | null }) {
  const t = useTranslations("kingdom");
  const device = useHintDevice();
  const { hints } = useControlPrefs();
  const [near, setNear] = useState({ label: "", more: false });
  const on = hints && device !== "touch";

  useEffect(() => {
    const items = on ? contextButtons() : [];
    const label = items[0] ? labelOf(items[0]) : "";
    const more = items.length > 1;
    setNear((v) => (v.label === label && v.more === more ? v : { label, more }));
  }, [tick, on]);

  if (!on) return null;
  const keys = device === "keys";
  const rows: [string, string][] = [];
  if (ship?.helming) {
    const moving = !ship.moored && !ship.docking;
    const k = (key: "interact" | "attack" | "shield" | "weapon" | "tool", pad: "back" | "confirm" | "gather" | "bag") => (keys ? keyLabel(key) : padLabel(pad));
    rows.push([k("interact", "back"), t("ship.leave")]);
    if (moving) rows.push([k("attack", "confirm"), t(ship.sail ? "ship.sailDown" : "ship.sailUp")], [k("shield", "gather"), t(ship.anchor ? "ship.anchorUp" : "ship.anchorDown")]);
    else if (ship.moored && !ship.docking) rows.push([k("attack", "confirm"), t("ship.cast")]);
    if (moving && ship.canDock) rows.push([k("weapon", "bag"), t("ship.dock")]);
    if (keys && voyage?.fix) rows.push([keyLabel("tool"), t("ship.fix")]);
  } else if (near.label) {
    rows.push([keys ? keyLabel("interact") : padLabel("confirm"), near.label]);
  }
  if (!rows.length) return null;
  return (
    <div className={s.prompt} aria-live="polite">
      {rows.map(([key, label]) => (
        <span key={label}>
          <kbd>{key}</kbd> {label}
        </span>
      ))}
      {keys && !ship?.helming && near.more ? <small>{t("controls.holdMore", { key: keyLabel("interact") })}</small> : null}
    </div>
  );
}
