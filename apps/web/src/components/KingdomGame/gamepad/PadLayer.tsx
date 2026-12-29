"use client";

/** Стили режима геймпада, строка подсказок и уведомления о подключении. */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { PadAction } from "./config";
import { focusEl } from "./focus";
import { padLabel, useConsole, useInputMode, usePadPrefs, usePadStatus, type PadContext } from "./useKingdomPad";

const CSS = `
html:is([data-kg-pad], [data-kg-keys]) [data-pad-focus] { outline: 3px solid #ffd36a !important; outline-offset: 2px; }
html[data-kg-touchless] [data-pad-touch] { display: none !important; }
html[data-kg-touchless][data-kg-sea] [data-pad-sea] { display: none !important; }
html[data-kg-console] [data-pad-side] { display: flex !important; }
html[data-kg-console] [data-pad-side] > button:not([data-tut="bag"]), html[data-kg-console] [data-pad-side] > div > button, html[data-kg-console] [data-pad-dup] { display: none !important; }
html[data-kg-pad] [data-pad-ctx] button[data-pad-focus], html[data-kg-pad] [data-pad-ctx] button[data-pad-key] { position: relative; }
html[data-kg-pad] [data-pad-ctx] :is([data-pad-focus], [data-pad-key])::before { content: attr(data-pad-glyph); position: absolute; top: -9px; left: -7px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; border: 1px solid #ffd36a; background: #223036; color: #ffd36a; font: 700 10px/16px system-ui, sans-serif; text-align: center; white-space: nowrap; pointer-events: none; }
html[data-kg-pad] [data-pad-focus] { background-color: #46545a; }
html[data-kg-ui] [data-kg-zoom], html[data-kg-ui] [data-kg-root] [role="dialog"]:not([aria-modal]):not([data-pad-passive]):not([data-kg-zoom] *), html[data-kg-ui] [data-kg-root] [aria-modal="true"]:not([data-kg-own-zoom]) > * { zoom: var(--kg-ui); }
html[data-kg-tv]:not([data-kg-mac]) [data-pad-hud] { top: max(3.5vh, env(safe-area-inset-top, 0px)); left: max(3.5vw, env(safe-area-inset-left, 0px)); right: max(3.5vw, env(safe-area-inset-right, 0px)); }
html[data-kg-tv]:not([data-kg-mac]) [data-pad-dock] { right: max(3.5vw, env(safe-area-inset-right, 0px)); bottom: calc(max(3.5vh, env(safe-area-inset-bottom, 0px)) + 34px); }
html[data-kg-tv][data-kg-pad] [data-pad-focus] { outline-width: 5px !important; outline-offset: 4px; }
.kg-hints { position: fixed; left: max(10px, env(safe-area-inset-left, 0px)); bottom: max(10px, env(safe-area-inset-bottom, 0px)); z-index: 40; display: flex; flex-wrap: wrap; gap: 5px; max-width: min(60vw, 560px); pointer-events: none; }
.kg-hints span { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px 3px 4px; border-radius: 999px; background: #223036; color: #fff; font: 500 11px/1.4 system-ui, sans-serif; }
.kg-hints b { min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; border: 1px solid #ffd36a; color: #ffd36a; font-size: 10px; line-height: 16px; text-align: center; }
html[data-kg-ui] .kg-hints { zoom: var(--kg-ui); }
html[data-kg-tv]:not([data-kg-mac]) .kg-hints { left: 3.5vw; bottom: 3.5vh; }
`;

const HINTS: Record<PadContext, [PadAction, string][]> = {
  game: [["confirm", "act"], ["radial", "radial"], ["bag", "bag"], ["map", "map"], ["menu", "pause"]],
  sea: [["confirm", "sail"], ["gather", "anchor"], ["bag", "dock"], ["sword", "gangway"], ["attack", "rowF"], ["guard", "rowB"], ["back", "leave"], ["up", "pass"], ["down", "ok"], ["radial", "radial"]],
  ui: [["left", "choose"], ["confirm", "ok"], ["back", "back"], ["radial", "prevTab"], ["sword", "nextTab"]],
  hud: [["confirm", "ok"], ["back", "back"]],
  map: [["left", "choose"], ["confirm", "ok"], ["back", "back"], ["attack", "zoomIn"], ["guard", "zoomOut"], ["radial", "home"], ["sword", "newLands"]],
  radial: [["confirm", "ok"], ["back", "back"]],
};

export default function PadLayer({ context, say }: { context: PadContext; say: (text: string) => void }) {
  const t = useTranslations("kingdom.pad");
  const status = usePadStatus();
  const mode = useInputMode();
  const prefs = usePadPrefs();
  const pad = mode === "pad" && status.connected;
  const tty = useConsole();
  const was = useRef({ connected: false, pad: false });

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-kg-pad", pad);
    root.toggleAttribute("data-kg-keys", mode === "keys");
    root.toggleAttribute("data-kg-console", tty);
    root.toggleAttribute("data-kg-touchless", (pad || tty) && prefs.hideTouch);
    // отступы и крупный вид TV нужны только за телевизором: с мышью и клавиатурой кнопки остаются у краёв
    const tv = prefs.tv && pad;
    root.toggleAttribute("data-kg-tv", tv);
    // экран Мака картинку не обрезает: поля от краёв там не нужны (iPad тоже называет себя Mac, но у него есть касания)
    root.toggleAttribute("data-kg-mac", /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2);
    // телевизор и так смотрят издалека: к выбранному масштабу добавляется ещё немного
    const scale = prefs.uiScale * (tv ? 1.15 : 1);
    root.toggleAttribute("data-kg-ui", scale !== 1);
    root.style.setProperty("--kg-ui", String(scale));
    if (mode === "touch") {
      // коснулись экрана: выделение кнопки больше не нужно
      const el = document.querySelector<HTMLElement>("[data-pad-focus]");
      focusEl(null);
      el?.blur();
    }
    return () => {
      for (const a of ["data-kg-pad", "data-kg-keys", "data-kg-console", "data-kg-touchless", "data-kg-tv", "data-kg-mac", "data-kg-ui"]) root.removeAttribute(a);
      root.style.removeProperty("--kg-ui");
    };
  }, [pad, mode, tty, prefs.hideTouch, prefs.tv, prefs.uiScale]);

  useEffect(() => {
    const prev = was.current;
    if (status.connected !== prev.connected) say(t(status.connected ? (status.standard || status.calibrated ? "connected" : "connectedRaw") : "disconnected"));
    else if (pad && !prev.pad) say(t("active"));
    was.current = { connected: status.connected, pad };
  }, [status.connected, status.standard, status.calibrated, pad, say, t]);

  return (
    <>
      <style>{CSS}</style>
      {pad || tty ? (
        <div className="kg-hints" aria-hidden>
          {HINTS[context].map(([action, key]) => (
            <span key={key}>
              <b>{action === "left" ? "✛" : padLabel(action)}</b>
              {t(`hint.${key}`)}
            </span>
          ))}
        </div>
      ) : null}
    </>
  );
}
