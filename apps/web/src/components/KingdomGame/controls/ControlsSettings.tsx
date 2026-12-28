"use client";

/** Настройки клавиатуры: переназначение, конфликты, подсказки, выбор устройства и быстрые слоты. */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KEY_ACTIONS, SLOT_ITEMS, conflicts, codeLabel, keyLabels, setCapturing, setControlPrefs, type DevicePref, type KeyAction, type SlotItem } from "./config";
import { useControlPrefs } from "./useControls";
import s from "../KingdomSettings.module.scss";

export default function ControlsSettings() {
  const t = useTranslations("kingdom.controls");
  const prefs = useControlPrefs();
  const [wait, setWait] = useState<KeyAction | null>(null);
  const clashes = conflicts();

  useEffect(() => {
    if (!wait) return;
    // пока ждём клавишу, игра и окна её не получают
    setCapturing(true);
    const take = (e: KeyboardEvent) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== "Escape") setControlPrefs({ bindings: { ...prefs.bindings, [wait]: [e.code] } });
      setWait(null);
    };
    window.addEventListener("keydown", take, true);
    return () => {
      window.removeEventListener("keydown", take, true);
      // после отпускания: тот же keydown не должен дойти до игры
      window.setTimeout(() => setCapturing(false), 0);
    };
  }, [wait, prefs.bindings]);

  return (
    <>
      <label className={s.field}>
        <span>{t("device")}</span>
        <select value={prefs.device} onChange={(e) => setControlPrefs({ device: e.target.value as DevicePref })}>
          {(["auto", "keys", "pad", "touch"] as const).map((d) => (
            <option key={d} value={d}>{t(`devices.${d}`)}</option>
          ))}
        </select>
      </label>
      <button type="button" className={s.row} role="switch" aria-checked={prefs.hints} onClick={() => setControlPrefs({ hints: !prefs.hints })}>
        <span>{t("hints")}</span>
        <b>{prefs.hints ? t("on") : t("off")}</b>
      </button>
      {prefs.slots.map((item, n) => (
        <label key={n} className={s.field}>
          <span>{t("slotN", { n: n + 1 })}</span>
          <select value={item} onChange={(e) => setControlPrefs({ slots: prefs.slots.map((v, i) => (i === n ? (e.target.value as SlotItem) : v)) })}>
            <option value="">{t("slot.empty")}</option>
            {SLOT_ITEMS.map((v) => (
              <option key={v} value={v}>{t(`slot.${v}`)}</option>
            ))}
          </select>
        </label>
      ))}
      <b>{t("keys")}</b>
      {clashes.length ? (
        <small role="alert">
          {clashes.map((c) => t("conflict", { key: codeLabel(c.code), actions: c.actions.map((a) => t(`action.${a}`)).join(", ") })).join(" ")}
        </small>
      ) : null}
      {KEY_ACTIONS.filter((a) => a !== "back").map((a) => (
        <button key={a} type="button" className={s.row} onClick={() => setWait(a)}>
          <span>{t(`action.${a}`)}</span>
          <b>{wait === a ? t("press") : keyLabels(a)}</b>
        </button>
      ))}
      <button type="button" className={s.row} onClick={() => setControlPrefs({ bindings: {} })}>
        <span>{t("reset")}</span>
      </button>
    </>
  );
}
