"use client";

/** Связка геймпада с игрой: переводит действия в те же вызовы, что делают клавиатура, джойстик и кнопки HUD. */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { KingdomRenderer } from "../kingdomRender";
import type { KingdomWorld } from "../kingdomWorld";
import { glyphKind, glyphText, padPrefs, profileFor, subscribePrefs, type PadAction, type PadPrefs } from "./config";
import { activate, closeButton, focusEl, focused, itemsOf, move, scroll, switchTab, topScope, type Dir } from "./focus";
import { activePad, inputMode, padStatus, rumble, startPad, subscribePad, type PadFrame, type Rumble } from "./manager";

export type PadContext = "game" | "sea" | "ui" | "map" | "hud";

export interface PadApi {
  playing: boolean;
  screen: string;
  world: () => KingdomWorld | null;
  renderer: () => KingdomRenderer | null;
  move: (dx: number, dy: number, power: number) => void;
  steer: (s: number, held: boolean, back: boolean) => void;
  helm: boolean;
  wheel: boolean;
  rowing: boolean;
  ship: (op: "sail" | "anchor" | "dock" | "gw" | "leave") => void;
  /** Закрыть открытое окно игры; false - закрывать нечего. */
  closeWindow: () => boolean;
  cancelPlacement: () => boolean;
  attack: () => void;
  alt: () => void;
  gather: () => void;
  bag: () => void;
  menu: () => void;
  map: () => void;
  rest: () => void;
  farm: (on: boolean) => boolean;
  cycleTool: () => void;
  fishBite: boolean;
}

const DIRS: Dir[] = ["up", "down", "left", "right"];
const LOOK_PX = 240;

export function usePadStatus() {
  return useSyncExternalStore(subscribePad, padStatus, padStatus);
}
export function useInputMode() {
  return useSyncExternalStore(subscribePad, inputMode, inputMode);
}
export function usePadPrefs(): PadPrefs {
  return useSyncExternalStore(subscribePrefs, padPrefs, padPrefs);
}

/** Подпись кнопки действия на подключённом контроллере. */
export function padLabel(action: PadAction): string {
  const pad = activePad();
  return pad ? glyphText(glyphKind(pad.id), action, profileFor(pad)) : "";
}

export function useKingdomPad(api: RefObject<PadApi>): PadContext {
  const [context, setContext] = useState<PadContext>("ui");
  const st = useRef({
    moving: false, steering: false, steerAt: 0, hud: false, holding: false, sel: 0,
    stack: [] as { scope: HTMLElement; back: HTMLElement | null }[],
    nav: { dir: null as Dir | null, at: 0 }, ctxAt: 0, context: "ui" as PadContext, bite: false, bump: 0, lightning: 0, crash: 0,
  });

  useEffect(() => {
    const s = st.current;

    const stopGame = () => {
      const a = api.current;
      if (!a) return;
      if (s.moving) a.move(0, 0, 0);
      if (s.steering) a.steer(0, false, false);
      if (s.holding) a.farm(false);
      s.moving = s.steering = s.holding = false;
      const r = a.renderer();
      if (r) r.padLook.x = r.padLook.y = 0;
    };

    /** Кнопки действий внизу (и наставника): выбранная помечается значком «подтвердить». */
    const contextItems = () => [...document.querySelectorAll("[data-kg-root] [data-pad-ctx]")].flatMap(itemsOf);
    const select = (items: HTMLElement[]) => {
      let el = focused();
      if (!el || !items.includes(el)) {
        el = items[Math.min(s.sel, items.length - 1)] ?? null;
        focusEl(el);
      }
      if (el) {
        s.sel = items.indexOf(el);
        el.setAttribute("data-pad-glyph", padLabel("confirm"));
      }
      return el;
    };

    // удержание направления повторяет шаг
    const navDir = (f: PadFrame): Dir | null => {
      let dir: Dir | null = DIRS.find((d) => f.held.has(d)) ?? null;
      if (!dir && Math.hypot(f.lx, f.ly) > 0.55) dir = Math.abs(f.lx) > Math.abs(f.ly) ? (f.lx > 0 ? "right" : "left") : f.ly > 0 ? "down" : "up";
      if (!dir) {
        s.nav.dir = null;
        return null;
      }
      if (dir !== s.nav.dir) {
        s.nav = { dir, at: f.now + 350 };
        return dir;
      }
      if (f.now < s.nav.at) return null;
      s.nav.at = f.now + 130;
      return dir;
    };

    const back = (scope: HTMLElement | null) => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el.blur();
      if (api.current.closeWindow()) return;
      const map = scope?.querySelector("[data-pad-map]");
      if (map && !map.dispatchEvent(new CustomEvent("kg-pad-back", { cancelable: true }))) return;
      const close = scope ? closeButton(scope) : null;
      if (close) return activate(close);
      if (s.hud) {
        s.hud = false;
        focusEl(null);
        return;
      }
      (el ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
    };

    const uiFrame = (f: PadFrame, scope: HTMLElement) => {
      const top = s.stack.at(-1);
      if (top?.scope !== scope) {
        const known = s.stack.findIndex((e) => e.scope === scope);
        if (known >= 0) {
          // окно закрылось: фокус возвращается туда, откуда его открывали
          const restore = s.stack[known + 1]?.back ?? null;
          s.stack.length = known + 1;
          if (restore?.isConnected) focusEl(restore);
        } else s.stack.push({ scope, back: focused() });
      }
      const cur = focused();
      if (!cur || !scope.contains(cur)) {
        const items = itemsOf(scope);
        focusEl(items.find((el) => el.getAttribute("aria-selected") === "true" || el.classList.contains("primary")) ?? items[0] ?? null);
      }
      const map = scope.querySelector<HTMLElement>("[data-pad-map]");
      if (map) {
        const zoom = (f.held.has("hold") ? 1 : 0) - (f.held.has("hold2") ? 1 : 0);
        if (f.lx || f.ly || zoom) map.dispatchEvent(new CustomEvent("kg-pad-pan", { detail: { dx: -f.lx * 14, dy: -f.ly * 14, zoom: 1 + zoom * 0.025 } }));
        if (f.pressed.has("center")) scope.querySelector<HTMLElement>('[data-pad-map-btn="home"]')?.click();
        if (f.pressed.has("alt")) scope.querySelector<HTMLElement>('[data-pad-map-btn="home"]')?.click();
        if (f.pressed.has("attack")) {
          const node = scope.querySelector<HTMLElement>('[data-pad-arc="11"]');
          if (node) {
            focusEl(node);
            map.dispatchEvent(new CustomEvent("kg-pad-show", { detail: node }));
          } else scope.querySelector<HTMLElement>('[data-pad-map-btn="overview"]')?.click();
        }
        // стик двигает карту, маркеры выбираются крестовиной
        const dir = DIRS.find((d) => f.pressed.has(d));
        if (dir) {
          move(scope, dir);
          const el = focused();
          if (el) map.dispatchEvent(new CustomEvent("kg-pad-show", { detail: el }));
        }
      } else {
        const dir = navDir(f);
        if (dir) move(scope, dir);
        if (f.pressed.has("alt")) switchTab(scope, -1);
        if (f.pressed.has("attack")) switchTab(scope, 1);
        if (f.ry) scroll(scope, f.ry * 16);
      }
      if (f.pressed.has("confirm")) {
        const el = focused();
        if (el && scope.contains(el)) activate(el);
      }
      if (f.pressed.has("back")) back(scope);
      if (f.pressed.has("menu")) back(scope);
      if (f.pressed.has("bag") && scope.querySelector("[data-pad-bag]")) api.current.bag();
      if (f.pressed.has("map") && api.current.screen === "chapters") back(scope);
    };

    /** Крестовина влево/вправо - выбор среди кнопок действий на экране. */
    const pick = (f: PadFrame) => {
      const side = f.pressed.has("right") ? 1 : f.pressed.has("left") ? -1 : 0;
      const items = side ? contextItems() : [];
      if (!items.length) return;
      s.sel = (s.sel + side + items.length) % items.length;
      focusEl(items[s.sel]);
      items[s.sel].setAttribute("data-pad-glyph", padLabel("confirm"));
    };

    const seaFrame = (f: PadFrame) => {
      const a = api.current;
      const rt = f.held.has("hold");
      const lt = f.held.has("hold2");
      const rudder = f.lx;
      const steering = a.wheel && (a.rowing ? rt || lt : Math.abs(rudder) > 0.02);
      // курс зависит от текущего курса корабля, поэтому ввод обновляется и при неподвижном стике
      if (steering && f.now - s.steerAt > 60) {
        s.steerAt = f.now;
        a.steer(rudder, true, a.rowing && lt && !rt);
        s.steering = true;
      } else if (!steering && s.steering) {
        a.steer(0, false, false);
        s.steering = false;
      }
      if (f.pressed.has("confirm")) a.ship("sail");
      if (f.pressed.has("gather")) a.ship("anchor");
      if (f.pressed.has("bag")) a.ship("dock");
      if (f.pressed.has("attack")) a.ship("gw");
      if (f.pressed.has("back")) a.ship("leave");
      // остальные кнопки экрана (наставник, рыбалка, крылья) - крестовиной и левым бампером
      pick(f);
      if (f.pressed.has("alt")) {
        const el = focused();
        if (el && contextItems().includes(el)) activate(el);
      }
      if (f.pressed.has("down")) s.hud = true;
    };

    const gameFrame = (f: PadFrame) => {
      const a = api.current;
      const power = Math.min(1, Math.hypot(f.lx, f.ly));
      if (power > 0) {
        a.move(f.lx / power, f.ly / power, power);
        s.moving = true;
      } else if (s.moving) {
        a.move(0, 0, 0);
        s.moving = false;
      }
      if (f.now - s.ctxAt > 150 || f.pressed.size) {
        s.ctxAt = f.now;
        select(contextItems());
      }
      pick(f);
      if (f.pressed.has("up")) a.rest();
      if (f.pressed.has("down")) s.hud = true;
      if (f.pressed.has("confirm")) {
        const el = select(contextItems());
        if (el) activate(el);
      }
      if (f.pressed.has("back")) {
        if (!a.cancelPlacement()) a.closeWindow();
      }
      if (f.pressed.has("attack")) a.attack();
      if (f.pressed.has("alt")) a.alt();
      if (f.pressed.has("gather")) a.gather();
      if (f.pressed.has("bag")) a.bag();
      if (f.pressed.has("hold")) {
        // с инструментом в руках - работа на грядке, иначе выбранное действие
        s.holding = a.farm(true);
        if (!s.holding) {
          const el = select(contextItems());
          if (el) activate(el);
        }
      }
      if (f.released.has("hold") && s.holding) {
        a.farm(false);
        s.holding = false;
      }
      if (f.pressed.has("hold2")) a.cycleTool();
    };

    const onFrame = (f: PadFrame) => {
      const a = api.current;
      if (!a) return;
      const pad = inputMode() === "pad";
      const scope = topScope();
      const map = !!scope?.querySelector("[data-pad-map]");
      // нижние окна и лобби - это «интерфейс», пустой игровой экран - игра
      const next: PadContext = map ? "map" : scope ? "ui" : s.hud ? "hud" : a.helm ? "sea" : "game";
      if (next !== s.context) {
        if (next !== "game" && next !== "sea") stopGame();
        s.context = next;
        s.nav.dir = next === "ui" || next === "map" ? DIRS.find((d) => f.held.has(d)) ?? null : null;
        setContext(next);
        document.documentElement.toggleAttribute("data-kg-sea", next === "sea");
      }
      if (!pad) return stopGame();

      const r = a.renderer();
      if (r) {
        const { invertX, invertY } = padPrefs();
        const look = next === "game" || next === "sea";
        r.padLook.x = look ? f.rx * LOOK_PX * (invertX ? -1 : 1) : 0;
        r.padLook.y = look ? f.ry * LOOK_PX * 0.7 * (invertY ? -1 : 1) : 0;
      }

      if (scope) uiFrame(f, scope);
      else {
        s.stack.length = 0;
        if (!a.playing) return;
        if (f.pressed.has("menu")) return a.menu();
        if (f.pressed.has("map")) return a.map();
        const hudEl = s.hud ? document.querySelector<HTMLElement>("[data-kg-root] [data-pad-hud]") : null;
        if (hudEl) {
          if (!focused() || !hudEl.contains(focused())) focusEl(itemsOf(hudEl)[0] ?? null);
          const dir = navDir(f);
          if (dir) move(hudEl, dir);
          if (f.pressed.has("confirm")) {
            const el = focused();
            if (el) activate(el);
          }
          if (f.pressed.has("back")) {
            s.hud = false;
            focusEl(null);
          }
        } else if (a.helm) {
          if (s.moving) {
            a.move(0, 0, 0);
            s.moving = false;
          }
          seaFrame(f);
        } else gameFrame(f);
      }

      // отдача по событиям мира
      const w = a.world();
      if (w) {
        const hit = (kind: Rumble, value: number, key: "bump" | "lightning" | "crash") => {
          if (value !== s[key]) {
            if (s[key] && value) rumble(kind);
            s[key] = value;
          }
        };
        hit("bump", w.shipBumpAt, "bump");
        hit("thunder", w.lightningAt, "lightning");
        hit("wreck", w.storm?.crash ?? 0, "crash");
        if (a.fishBite && !s.bite) rumble("bite");
        s.bite = a.fishBite;
      }
    };

    const stop = startPad(onFrame);
    return () => {
      stopGame();
      stop();
      focusEl(null);
      document.documentElement.removeAttribute("data-kg-sea");
    };
  }, [api]);

  return context;
}
