"use client";

/** Связка геймпада с игрой: переводит действия в те же вызовы, что делают клавиатура, джойстик и кнопки HUD. */
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { KingdomRenderer } from "../kingdomRender";
import type { KingdomWorld } from "../kingdomWorld";
import { glyphKind, glyphText, padPrefs, profileFor, subscribePrefs, type PadAction, type PadPrefs } from "./config";
import { activate, closeButton, focusEl, focused, itemsOf, move, scroll, switchTab, topScope, type Dir } from "./focus";
import { activePad, inputMode, padStatus, rumble, startPad, subscribePad, type PadFrame, type Rumble } from "./manager";

export type PadContext = "game" | "sea" | "ui" | "map" | "hud" | "radial";

export type RadialId = "bag" | "map" | "build" | "shop" | "settings" | "chat" | "rest" | "quests";
export interface RadialItem {
  /** Для пунктов геймпада - RadialId (по нему значок); у контекстных и эмоций - свой ключ. */
  id: string;
  /** Значок-эмодзи, если нет своей иконки. */
  icon?: string;
  label: string;
  /** Почему пункт сейчас недоступен; пусто - доступен. */
  reason: string;
  run: () => void;
}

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
  sword: () => void;
  /** Поднять или опустить щит; без щита ничего не делает. */
  guard: (on: boolean) => void;
  /** Квадрат: ручная добыча, пока держат (true), иначе переключает автодобычу. */
  gather: (on: boolean) => boolean;
  bag: () => void;
  menu: () => void;
  map: () => void;
  pass: () => void;
  radial: RadialItem[];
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

/** Консольный интерфейс: подключённого, но не тронутого контроллера в автоматическом режиме недостаточно. */
export function useConsole(): boolean {
  const { connected } = usePadStatus();
  const mode = useInputMode();
  const { consoleMode } = usePadPrefs();
  return connected && (consoleMode === "on" || (consoleMode === "auto" && mode === "pad"));
}

const consoleNow = () => padPrefs().consoleMode === "on" || (padPrefs().consoleMode === "auto" && inputMode() === "pad");

/** «Назад» в окне - общее для геймпада и клавиатуры; false - закрывать нечего. */
export function goBack(scope: HTMLElement | null, api: PadApi): boolean {
  const marked = scope?.querySelector<HTMLElement>("[data-pad-back]");
  if (marked) return activate(marked), true;
  if (api.closeWindow()) return true;
  const map = scope?.querySelector("[data-pad-map]");
  if (map && !map.dispatchEvent(new CustomEvent("kg-pad-back", { cancelable: true }))) return true;
  const close = scope ? closeButton(scope) : null;
  if (close) return activate(close), true;
  return false;
}

/** Подпись кнопки действия на подключённом контроллере. */
export function padLabel(action: PadAction): string {
  const pad = activePad();
  return pad ? glyphText(glyphKind(pad.id), action, profileFor(pad)) : "";
}

export function useKingdomPad(api: RefObject<PadApi>): { context: PadContext; radial: { open: boolean; at: number } } {
  const [context, setContext] = useState<PadContext>("ui");
  const [radial, setRadial] = useState({ open: false, at: 0 });
  const st = useRef({
    moving: false, steering: false, steerAt: 0, hud: false, holding: false, guarding: false, gathering: false, radial: false, at: 0, sel: 0,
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
      if (s.guarding) a.guard(false);
      if (s.gathering) a.gather(false);
      s.moving = s.steering = s.holding = s.guarding = s.gathering = false;
      const r = a.renderer();
      if (r) r.padLook.x = r.padLook.y = 0;
    };

    /** Кнопки действий внизу (и наставника): выбранная помечается значком «подтвердить». */
    const contextItems = () => [...document.querySelectorAll("[data-kg-root] [data-pad-ctx]")].flatMap(itemsOf);
    const select = (items: HTMLElement[]) => {
      // у кнопок со своей кнопкой геймпада (добыча) подсказка видна всегда
      for (const el of document.querySelectorAll<HTMLElement>("[data-kg-root] [data-pad-key]")) el.setAttribute("data-pad-glyph", padLabel(el.dataset.padKey as PadAction));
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
      if (goBack(scope, api.current)) return;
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
        const zoom = (f.held.has("attack") ? 1 : 0) - (f.held.has("guard") ? 1 : 0);
        if (f.lx || f.ly || zoom) map.dispatchEvent(new CustomEvent("kg-pad-pan", { detail: { dx: -f.lx * 14, dy: -f.ly * 14, zoom: 1 + zoom * 0.025 } }));
        if (f.pressed.has("center")) scope.querySelector<HTMLElement>('[data-pad-map-btn="home"]')?.click();
        if (f.pressed.has("radial")) scope.querySelector<HTMLElement>('[data-pad-map-btn="home"]')?.click();
        if (f.pressed.has("sword")) {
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
        if (f.pressed.has("radial")) switchTab(scope, -1);
        if (f.pressed.has("sword")) switchTab(scope, 1);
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
      const rt = f.held.has("attack");
      const lt = f.held.has("guard");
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
      if (f.pressed.has("sword")) a.ship("gw");
      if (f.pressed.has("back")) a.ship("leave");
      if (f.pressed.has("up")) a.pass();
      // остальные кнопки экрана (задачи шторма, рыбалка, крылья): выбор влево/вправо, выполнить - вниз
      pick(f);
      if (f.pressed.has("down")) {
        const el = select(contextItems());
        if (el) activate(el);
      }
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
      if (f.pressed.has("up")) a.cycleTool();
      // вне консольного режима верхние кнопки видны и открываются крестовиной вниз
      if (f.pressed.has("down") && !consoleNow()) s.hud = true;
      if (f.pressed.has("confirm")) {
        // с инструментом у грядки - работа, пока держат, иначе выбранное действие
        s.holding = a.farm(true);
        if (!s.holding) {
          const el = select(contextItems());
          if (el) activate(el);
        }
      }
      if (f.released.has("confirm") && s.holding) {
        a.farm(false);
        s.holding = false;
      }
      if (f.pressed.has("back")) {
        if (!a.cancelPlacement()) a.closeWindow();
      }
      if (f.pressed.has("attack")) a.attack();
      if (f.pressed.has("sword")) a.sword();
      if (f.pressed.has("guard")) {
        a.guard(true);
        s.guarding = true;
      }
      if (f.released.has("guard") && s.guarding) {
        a.guard(false);
        s.guarding = false;
      }
      if (f.pressed.has("gather")) s.gathering = a.gather(true);
      if (f.released.has("gather") && s.gathering) {
        a.gather(false);
        s.gathering = false;
      }
      if (f.pressed.has("bag")) a.bag();
    };

    const showRadial = (open: boolean) => {
      s.radial = open;
      setRadial({ open, at: s.at });
    };

    /** Стик показывает на сектор, крестовина шагает по кругу. React обновляется только при смене сектора. */
    const radialFrame = (f: PadFrame) => {
      const items = api.current.radial;
      let at = s.at;
      if (Math.hypot(f.lx, f.ly) > 0.5) at = (Math.round(Math.atan2(f.lx, -f.ly) / (Math.PI / 4)) + 8) % 8;
      else if (f.pressed.has("right") || f.pressed.has("down")) at = (at + 1) % 8;
      else if (f.pressed.has("left") || f.pressed.has("up")) at = (at + 7) % 8;
      if (at !== s.at) {
        s.at = at;
        setRadial({ open: true, at });
      }
      if (f.pressed.has("confirm")) {
        const item = items[s.at];
        if (item && !item.reason) {
          showRadial(false);
          item.run();
        }
      } else if (f.pressed.has("back") || f.pressed.has("radial") || f.pressed.has("menu")) showRadial(false);
    };

    const onFrame = (f: PadFrame) => {
      const a = api.current;
      if (!a) return;
      const pad = inputMode() === "pad";
      const scope = topScope();
      const map = !!scope?.querySelector("[data-pad-map]");
      // нижние окна и лобби - это «интерфейс», пустой игровой экран - игра
      // радиальное меню открывается только на игровом экране и уступает любому появившемуся окну
      if (s.radial && (scope || !pad || !a.playing)) showRadial(false);
      else if (!s.radial && pad && !scope && a.playing && f.pressed.has("radial")) {
        stopGame();
        s.hud = false;
        focusEl(null);
        showRadial(true);
        f = { ...f, pressed: new Set() };
      }
      const next: PadContext = s.radial ? "radial" : map ? "map" : scope ? "ui" : s.hud ? "hud" : a.helm ? "sea" : "game";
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

      if (s.radial) radialFrame(f);
      else if (scope) uiFrame(f, scope);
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

  return { context, radial };
}
