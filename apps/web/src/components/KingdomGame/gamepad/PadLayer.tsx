"use client";

/** Стили режима геймпада, строка подсказок и уведомления о подключении. */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { PadAction } from "./config";
import { focusEl } from "./focus";
import { padLabel, useInputMode, usePadPrefs, usePadStatus, type PadContext } from "./useKingdomPad";

const CSS = `
html[data-kg-pad] [data-pad-focus] { outline: 3px solid #ffd36a !important; outline-offset: 2px; }
html[data-kg-touchless] [data-pad-touch] { display: none !important; }
html[data-kg-touchless][data-kg-sea] [data-pad-sea] { display: none !important; }
html[data-kg-pad] [data-pad-ctx] [data-pad-focus]::before { content: attr(data-pad-glyph); position: absolute; top: -9px; left: -7px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; border: 1px solid #ffd36a; background: #223036; color: #ffd36a; font: 700 10px/16px system-ui, sans-serif; text-align: center; white-space: nowrap; pointer-events: none; }
html[data-kg-tv] [data-pad-hud] button, html[data-kg-tv] [data-pad-ctx] button { zoom: 1.3; }
html[data-kg-tv] [data-kg-root] { font-size: 118%; }
html[data-kg-tv][data-kg-pad] [data-pad-focus] { outline-width: 5px !important; outline-offset: 4px; }
.kg-hints { position: fixed; left: max(10px, env(safe-area-inset-left, 0px)); bottom: max(10px, env(safe-area-inset-bottom, 0px)); z-index: 40; display: flex; flex-wrap: wrap; gap: 5px; max-width: min(60vw, 560px); pointer-events: none; }
.kg-hints span { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px 3px 4px; border-radius: 999px; background: #223036; color: #fff; font: 500 11px/1.4 system-ui, sans-serif; }
.kg-hints b { min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; border: 1px solid #ffd36a; color: #ffd36a; font-size: 10px; line-height: 16px; text-align: center; }
html[data-kg-tv] .kg-hints { zoom: 1.4; }
`;

const HINTS: Record<PadContext, [PadAction, string][]> = {
  game: [["confirm", "act"], ["left", "pick"], ["attack", "attack"], ["alt", "alt"], ["gather", "gather"], ["bag", "bag"], ["down", "hud"], ["up", "rest"], ["menu", "menu"], ["map", "map"]],
  sea: [["confirm", "sail"], ["gather", "anchor"], ["bag", "dock"], ["attack", "gangway"], ["hold", "rowF"], ["hold2", "rowB"], ["back", "leave"], ["left", "pick"], ["alt", "ok"], ["down", "hud"]],
  ui: [["confirm", "ok"], ["back", "back"], ["alt", "prevTab"], ["attack", "nextTab"]],
  hud: [["confirm", "ok"], ["back", "back"]],
  map: [["confirm", "ok"], ["back", "back"], ["hold", "zoomIn"], ["hold2", "zoomOut"], ["alt", "home"], ["attack", "newLands"], ["center", "center"]],
};

export default function PadLayer({ context, say }: { context: PadContext; say: (text: string) => void }) {
  const t = useTranslations("kingdom.pad");
  const status = usePadStatus();
  const mode = useInputMode();
  const prefs = usePadPrefs();
  const pad = mode === "pad" && status.connected;
  const was = useRef({ connected: false, pad: false });

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-kg-pad", pad);
    root.toggleAttribute("data-kg-touchless", pad && prefs.hideTouch);
    root.toggleAttribute("data-kg-tv", prefs.tv);
    if (!pad) {
      // клавиатурный пробел не должен нажимать кнопку, выбранную геймпадом
      const el = document.querySelector<HTMLElement>("[data-pad-focus]");
      focusEl(null);
      el?.blur();
    }
    return () => {
      for (const a of ["data-kg-pad", "data-kg-touchless", "data-kg-tv"]) root.removeAttribute(a);
    };
  }, [pad, prefs.hideTouch, prefs.tv]);

  useEffect(() => {
    const prev = was.current;
    if (status.connected !== prev.connected) say(t(status.connected ? (status.standard || status.calibrated ? "connected" : "connectedRaw") : "disconnected"));
    else if (pad && !prev.pad) say(t("active"));
    was.current = { connected: status.connected, pad };
  }, [status.connected, status.standard, status.calibrated, pad, say, t]);

  return (
    <>
      <style>{CSS}</style>
      {pad ? (
        <div className="kg-hints" aria-hidden>
          {HINTS[context].map(([action, key]) => (
            <span key={key}>
              <b>{action === "left" ? "← →" : padLabel(action)}</b>
              {t(`hint.${key}`)}
            </span>
          ))}
        </div>
      ) : null}
    </>
  );
}
