"use client";

/** Инструкция по управлению: клавиатура, геймпад, сенсор. Клавиши берутся из действующей раскладки. */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { STANDARD_PROFILE, glyphKind, glyphText, type PadAction } from "../gamepad/config";
import { activePad } from "../gamepad/manager";
import { keyLabel, keyLabels, moveLabel, type KeyAction } from "./config";
import { useControlPrefs, useHintDevice } from "./useControls";
import s from "./Controls.module.scss";

type Row = [string, string];
const SECTIONS: [string, (KeyAction | "move")[]][] = [
  ["move", ["move"]],
  ["interact", ["interact", "camp", "emotes"]],
  ["combat", ["weapon", "attack", "shield", "special", "heal"]],
  ["gather", ["interact", "tool"]],
  ["farm", ["slot1", "tool"]],
  ["fish", ["interact"]],
  ["slots", ["slot1", "slot2", "slot3", "slot4"]],
  ["sail", ["move", "interact", "attack", "shield", "weapon", "tool"]],
  ["map", ["map"]],
  ["chat", ["chat", "confirm", "back"]],
  ["menus", ["move", "confirm", "back", "shield", "interact", "bag", "shop"]],
];
const SCHEME: KeyAction[][] = [["back", "slot1", "slot2", "slot3", "slot4"], ["bag", "shield", "up", "interact", "tool", "chat"], ["left", "down", "right", "weapon", "shop", "confirm"], ["special", "heal", "camp", "emotes", "map"], ["attack"]];
const PAD: [PadAction, string][] = [["confirm", "act"], ["back", "back"], ["gather", "gather"], ["bag", "bag"], ["radial", "radial"], ["sword", "sword"], ["attack", "attack"], ["guard", "shield"], ["map", "map"], ["menu", "pause"]];

export default function ControlsGuide() {
  const t = useTranslations("kingdom.controls");
  const device = useHintDevice();
  useControlPrefs(); // перерисоваться после переназначения
  const [tab, setTab] = useState(device);
  const kind = glyphKind(activePad()?.id ?? "xbox");

  const keyRows = (section: string, actions: (KeyAction | "move")[]): Row[] =>
    actions.map((a) => [a === "move" ? moveLabel() : keyLabels(a), t.has(`guide.${section}.${a}`) ? t(`guide.${section}.${a}`) : a === "move" ? t("guide.walk") : t(`action.${a}`)]);

  return (
    <div className={s.guide}>
      <div className={s.tabs} role="tablist">
        {(["keys", "pad", "touch"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(`devices.${k}`)}</button>
        ))}
      </div>
      {tab === "keys" ? (
        <>
          <div className={s.scheme} aria-hidden>
            {SCHEME.map((row, i) => (
              <div key={i}>
                {row.map((a) => (
                  <span key={a} data-wide={a === "attack" || undefined}>
                    <kbd>{keyLabel(a)}</kbd>
                    <small>{t(`short.${a}`)}</small>
                  </span>
                ))}
              </div>
            ))}
          </div>
          {SECTIONS.map(([section, actions]) => (
            <section key={section}>
              <h4>{t(`section.${section}`)}</h4>
              <dl>
                {keyRows(section, actions).map(([key, text]) => (
                  <div key={key + text}>
                    <dt><kbd>{key}</kbd></dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </>
      ) : tab === "pad" ? (
        <dl>
          {PAD.map(([action, key]) => (
            <div key={action}>
              <dt><kbd>{glyphText(kind, action, STANDARD_PROFILE)}</kbd></dt>
              <dd>{t(`padHelp.${key}`)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ul>
          {(["walk", "act", "fight", "bag", "ship"] as const).map((k) => (
            <li key={k}>{t(`touchHelp.${k}`)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
