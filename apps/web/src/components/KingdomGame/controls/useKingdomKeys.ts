"use client";

/**
 * Клавиатура: те же действия игры, что у геймпада и кнопок HUD. Контекстное взаимодействие берётся из кнопок действий
 * на экране, меню удержания - то же радиальное меню, что у геймпада. Своих циклов и запросов нет.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { activate, focusEl, focused, itemsOf, move, switchTab, topScope, type Dir } from "../gamepad/focus";
import { goBack, type PadApi, type RadialItem } from "../gamepad/useKingdomPad";
import { actionOf, isCapturing, type KeyAction } from "./config";

export interface KeysApi {
  pad: PadApi;
  /** Направление движения: -1..1 по осям экрана, (0,0) - стоять. */
  walk: (dx: number, dy: number) => void;
  /** Инструмент: пока держат. */
  tool: (on: boolean) => void;
  shield: () => void;
  special: () => void;
  heal: () => void;
  camp: () => void;
  shop: () => void;
  chat: () => void;
  swordOnOff: () => void;
  repair: () => void;
  slot: (n: number, digit: boolean) => void;
  emotes: RadialItem[];
  /** Ручная добыча рядом, если доступна: отдельное действие для меню взаимодействия. */
  gather: RadialItem | null;
}

/** Сколько держать клавишу взаимодействия, чтобы открылось меню. */
export const HOLD_MS = 350;
const MAX_ITEMS = 8;
const DIR: Partial<Record<KeyAction, [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Кнопки действий рядом с игроком (без оружия, инструментов и наставника - у них свои клавиши). */
export function contextButtons(): HTMLElement[] {
  const all = [...document.querySelectorAll("[data-kg-root] [data-pad-ctx]")].flatMap(itemsOf).filter((el) => !el.closest("[data-key-skip]"));
  // подтверждающее действие (поставить скамейку и т.п.) идёт первым
  return all.sort((a, b) => Number(b.hasAttribute("data-key-confirm")) - Number(a.hasAttribute("data-key-confirm")));
}
export const labelOf = (el: HTMLElement) => (el.getAttribute("aria-label") || el.textContent || "").trim();

function contextItems(api: KeysApi): RadialItem[] {
  const items: RadialItem[] = contextButtons().map((el, i) => ({ id: `ctx${i}`, label: labelOf(el), reason: "", run: () => el.isConnected && activate(el) }));
  if (api.gather) items.push(api.gather);
  return items.slice(0, MAX_ITEMS);
}

export interface KeyWheel {
  items: RadialItem[];
  at: number;
}

export function useKingdomKeys(api: RefObject<KeysApi>): KeyWheel | null {
  const [wheel, setWheel] = useState<KeyWheel | null>(null);
  const wheelRef = useRef<KeyWheel & { by: "interact" | "emotes" } | null>(null);
  const show = useCallback((next: (KeyWheel & { by: "interact" | "emotes" }) | null) => {
    wheelRef.current = next;
    setWheel(next && { items: next.items, at: next.at });
  }, []);

  useEffect(() => {
    const held = new Set<KeyAction>();
    let holdTimer = 0;
    let interactDown = false;

    const walk = () => {
      let dx = 0;
      let dy = 0;
      for (const a of held) {
        dx += DIR[a]![0];
        dy += DIR[a]![1];
      }
      api.current.walk(dx, dy);
    };
    const stopWalk = () => {
      if (!held.size) return;
      held.clear();
      walk();
    };
    const endInteract = () => {
      window.clearTimeout(holdTimer);
      interactDown = false;
    };
    const releaseAll = () => {
      endInteract();
      stopWalk();
      api.current?.tool(false);
      if (wheelRef.current) show(null);
    };

    const nav = (scope: HTMLElement, dir: Dir) => {
      move(scope, dir);
      const el = focused();
      const map = scope.querySelector<HTMLElement>("[data-pad-map]");
      if (map && el) map.dispatchEvent(new CustomEvent("kg-pad-show", { detail: el }));
    };

    /** Открыто окно (или лобби): клавиши ходят по нему и игру не трогают. */
    const ui = (e: KeyboardEvent, action: KeyAction | null, scope: HTMLElement) => {
      const a = api.current.pad;
      if (action && DIR[action]) {
        e.preventDefault();
        return nav(scope, action as Dir);
      }
      const map = scope.querySelector<HTMLElement>("[data-pad-map]");
      if (map && (e.key === "+" || e.key === "=" || e.key === "-")) {
        e.preventDefault();
        map.dispatchEvent(new CustomEvent("kg-pad-pan", { detail: { dx: 0, dy: 0, zoom: e.key === "-" ? 0.8 : 1.25 } }));
        return;
      }
      if (action === "confirm" || e.code === "Space") {
        e.preventDefault();
        if (e.repeat) return;
        // выбранное стрелками, а если нет - кнопка, до которой дошли клавишей Tab
        const tabbed = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
        const el = focused() ?? tabbed;
        if (el && scope.contains(el)) return activate(el);
        const items = itemsOf(scope);
        return focusEl(items.find((i) => i.getAttribute("aria-selected") === "true" || i.classList.contains("primary")) ?? items[0] ?? null);
      }
      if ((action === "shield" || action === "interact") && scope.querySelector('[role="tab"]')) {
        e.preventDefault();
        if (!e.repeat) switchTab(scope, action === "shield" ? -1 : 1);
        return;
      }
      if (action === "back") {
        e.preventDefault();
        if (!e.repeat) goBack(scope, a);
        return;
      }
      // клавиша открытия того же окна его и закрывает
      const toggles = (action === "bag" && scope.hasAttribute("data-pad-bag")) || (action === "map" && a.screen === "chapters") || (action === "shop" && scope.hasAttribute("data-key-shop"));
      if (toggles) {
        e.preventDefault();
        if (!e.repeat) goBack(scope, a);
      }
    };

    const down = (e: KeyboardEvent) => {
      if (!e.isTrusted || e.metaKey || e.ctrlKey || e.altKey || !api.current || isCapturing()) return;
      const action = actionOf(e.code);
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || el.tagName === "TEXTAREA" || (el instanceof HTMLInputElement && !["range", "checkbox", "radio", "button", "submit"].includes(el.type)));
      if (typing) {
        // поле ввода: Esc выходит из него, стрелки вверх/вниз - к соседним элементам, остальное печатается
        if (e.code === "Escape") {
          el.blur();
          return;
        }
        if (el!.tagName !== "INPUT" || (e.code !== "ArrowUp" && e.code !== "ArrowDown")) return;
        el!.blur();
      }
      const w = wheelRef.current;
      if (w) {
        e.preventDefault();
        const n = Math.max(w.items.length, 1);
        const step = action === "right" || action === "down" ? 1 : action === "left" || action === "up" ? -1 : 0;
        if (step) return show({ ...w, at: (w.at + step + n) % n });
        if (action === "back") {
          endInteract();
          return show(null);
        }
        if (w.by === "emotes" && !e.repeat && (action === "confirm" || action === "emotes" || e.code === "Space")) {
          show(null);
          w.items[w.at]?.run();
        }
        return;
      }
      const scope = topScope();
      if (scope) {
        stopWalk();
        return ui(e, action, scope);
      }
      const a = api.current.pad;
      // чужое модальное окно приложения поверх игры
      if (!a.playing || !action || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      if (DIR[action]) {
        held.add(action);
        return walk();
      }
      if (e.repeat) return;
      if (action === "back") {
        if (!a.cancelPlacement() && !a.closeWindow()) a.menu();
        return;
      }
      if (action === "bag") return a.bag();
      if (action === "map") return a.map();
      if (action === "shop") return api.current.shop();
      if (action === "chat") return api.current.chat();
      if (action === "camp") return api.current.camp();
      if (action === "heal") return api.current.heal();
      if (action === "emotes") return show({ items: api.current.emotes, at: 0, by: "emotes" });
      if (action.startsWith("slot")) return api.current.slot(Number(action.slice(4)) - 1, e.code.startsWith("Digit"));
      // у штурвала те же клавиши управляют кораблём
      if (a.helm) {
        if (action === "interact") a.ship("leave");
        else if (action === "attack") a.ship("sail");
        else if (action === "shield") a.ship("anchor");
        else if (action === "weapon") a.ship("dock");
        else if (action === "tool") api.current.repair();
        return;
      }
      if (action === "attack") return a.attack();
      if (action === "weapon") return api.current.swordOnOff();
      if (action === "shield") return api.current.shield();
      if (action === "special") return api.current.special();
      if (action === "tool") return api.current.tool(true);
      if (action === "confirm") {
        // Enter: «Далее» у наставника, иначе основное действие
        const first = document.querySelector<HTMLElement>("[data-kg-root] [data-key-next]") ?? contextButtons()[0];
        if (first) activate(first);
        return;
      }
      if (action === "interact") {
        interactDown = true;
        holdTimer = window.setTimeout(() => {
          const items = contextItems(api.current);
          if (!items.length || topScope()) return;
          stopWalk();
          show({ items, at: 0, by: "interact" });
        }, HOLD_MS);
      }
    };

    const up = (e: KeyboardEvent) => {
      if (!api.current) return;
      const action = actionOf(e.code);
      if (!action) return;
      if (DIR[action]) {
        if (held.delete(action)) walk();
        return;
      }
      if (action === "tool") return api.current.tool(false);
      if (action !== "interact" || !interactDown) return;
      endInteract();
      const w = wheelRef.current;
      if (w) {
        // меню открывали удержанием: отпускание подтверждает выбор, основное действие не выполняется
        show(null);
        w.items[w.at]?.run();
      } else if (!topScope()) contextItems(api.current)[0]?.run();
    };

    const hidden = () => releaseAll();
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", hidden);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", hidden);
      document.removeEventListener("visibilitychange", hidden);
      releaseAll();
    };
  }, [api, show]);

  return wheel;
}
