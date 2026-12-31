"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useHintDevice } from "../controls/useControls";
import styles from "../KingdomGame.module.scss";
import type { KingdomClient } from "../kingdomClient";
import type { KingdomWorld } from "../kingdomWorld";
import { WinterAmbience, snowStep, winterSound } from "./audio";
import { TREE, VALLEY, winterBit } from "./config";
import { ornamentColor } from "./scene";
import { TREE_STEPS, type WinterActions } from "./state";
import { LIGHT_UP_MS, SHOW_MS } from "./view";
import own from "./WinterHud.module.scss";

const SNOW_KEY = "kingdom.winter.snow";
/** Местная настройка: снегопад и тяжёлые эффекты можно выключить на своём устройстве. */
export function snowfallOn() {
  try {
    return localStorage.getItem(SNOW_KEY) !== "0";
  } catch {
    return true;
  }
}

const saveSnow = (on: boolean) => {
  try {
    localStorage.setItem(SNOW_KEY, on ? "1" : "0");
  } catch { /* storage unavailable */ }
};

const SHAPES = ["●", "★", "🔔", "♥"];
const DECOR = ["garland", "wreath", "fir", "gifts", "lantern"] as const;
const anyVariant = () => Math.floor(Math.random() * 6);
const replayShow = (w: KingdomWorld | null) => {
  if (w) w.winter.showAt = performance.now();
};
const time = (ms: number) => (ms / 1000).toFixed(1);

interface Props {
  client: RefObject<KingdomClient | null>;
  world: RefObject<KingdomWorld | null>;
  onSnow: (on: boolean) => void;
  /** Место кнопки меню в правой колонке. */
  side: HTMLElement | null;
  /** Место контекстных кнопок (нет, пока открыт чат). */
  ctx: HTMLElement | null;
}

/** Ёлочка со звездой для кнопки меню. */
const TreeIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M12 4 7.5 10h2.2L5.5 15.5h3L4.5 20h15l-4-4.5h3L14.3 10h2.2Z" fill="#35a86b" stroke="#d9ffe9" strokeWidth="1" strokeLinejoin="round" />
    <path d="M10.5 20h3v2.6h-3z" fill="#a9764a" />
    <path d="m12 .8 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3Z" fill="#ffd54a" />
    <circle cx="10" cy="13" r="1.1" fill="#ff6b5e" />
    <circle cx="14.4" cy="16.6" r="1.1" fill="#6bb6ff" />
  </svg>
);

interface Hud {
  a: WinterActions | null;
  flags: number;
  rideMs: number;
  lastMs: number;
  show: number;
}

/** Кнопки и подписи сезона, звуки и сценка зажжения ели. Состояние читается из мира несколько раз в секунду. */
export default function WinterHud({ client, world, onSnow, side, ctx }: Props) {
  const t = useTranslations("kingdom.winter");
  const device = useHintDevice();
  const [hud, setHud] = useState<Hud>({ a: null, flags: 0, rideMs: 0, lastMs: 0, show: 0 });
  const [picking, setPicking] = useState(0);
  const [menu, setMenu] = useState<"closed" | "main" | "tree">("closed");
  /** Выбранное в меню занятие, для которого нужны кнопки действий. */
  const [mode, setMode] = useState<"" | "decor" | "man">("");
  const [snow, setSnow] = useState(snowfallOn);
  const hooked = useRef<KingdomWorld | null>(null);

  useEffect(() => {
    const ambience = new WinterAmbience();
    let last = { x: 0, y: 0, step: 0 };
    let prev = "";
    const tick = () => {
      const w = world.current;
      const me = w?.me;
      if (!w || !me) return ambience.stop();
      if (hooked.current !== w) {
        hooked.current = w;
        w.onWinter = winterSound;
      }
      const winter = w.winter;
      const now = performance.now();
      const on = winter.flags !== 0 && w.myZone < 0;
      const sledding = winter.sledOf(me.slot) >= 0 && me.moving;
      const moved = Math.hypot(me.x - last.x, me.y - last.y);
      if (on && winter.on("look") && moved > 6 && !sledding && !winter.ski(me.slot) && !me.boat && !me.flying && now - last.step > 280) {
        snowStep();
        last.step = now;
      }
      last = { x: me.x, y: me.y, step: last.step };
      const atTree = winter.on("festive") && winter.tree.stage >= 10 && Math.hypot(me.x - TREE.x, me.y - TREE.y) < 520;
      ambience.update({
        wind: on && winter.on("look"),
        slide: sledding || (winter.ski(me.slot) && me.moving) ? 1 : 0,
        music: winter.showAt ? 1 : on && atTree ? 0.5 : 0,
      });
      const other = w.players.find((p) => p && p.slot !== me.slot && p.online) ?? null;
      const a = on ? winter.actions(me, other) : null;
      const next: Hud = {
        a,
        flags: winter.flags,
        rideMs: a && a.sledPhase === 3 ? Math.round((now - a.sledTime) / 100) * 100 : 0,
        lastMs: winter.lastRun && winter.lastRun.slot === me.slot && now - winter.lastRun.at < 6000 ? winter.lastRun.ms : 0,
        show: winter.showAt,
      };
      const key = JSON.stringify(next);
      if (key !== prev) {
        prev = key;
        setHud(next);
      }
    };
    const id = window.setInterval(tick, 100);
    return () => {
      window.clearInterval(id);
      ambience.stop();
      if (hooked.current) hooked.current.onWinter = undefined;
      hooked.current = null;
    };
  }, [world]);

  useEffect(() => {
    if (menu === "closed") return;
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setMenu("closed");
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [menu]);

  const { a } = hud;
  const send = (op: string, arg = 0) => client.current?.winter(op, arg);
  const btn = (label: string, run: () => void, key = label) => (
    <button key={key} type="button" className={styles.act} onPointerDown={(e) => e.stopPropagation()} onClick={run}>
      {label}
    </button>
  );
  const stopShow = () => {
    if (world.current) world.current.winter.showAt = 0;
    setHud((h) => ({ ...h, show: 0 }));
  };

  if (hud.show) return <TreeShow key={hud.show} at={hud.show} onDone={stopShow} />;
  if (!a) return null;

  const active = mode === "decor" && a.decorOn ? "decor" : mode === "man" && a.snowOn ? "man" : "";
  const close = () => setMenu("closed");
  const pick = (run: () => void) => () => {
    close();
    run();
  };
  const showOnMap = (x: number, y: number) =>
    pick(() => {
      if (world.current) world.current.winter.nav = { x, y, born: performance.now() };
    });
  const item = (label: string, run: () => void, disabled = false) => (
    <button type="button" className={own.item} disabled={disabled} onClick={run}>
      {label}
    </button>
  );
  const card = a.card;

  const actions = (
    <>
      {a.build ? (
        <>
          <span className={own.status} role="status">
            🎄 {t(`stage.${a.stage}`)} · {a.build.map(([code, have, need]) => `${t(`res.${code}`)} ${have}/${need}`).join(" · ")}
          </span>
          {btn(t("give"), () => send("give"))}
        </>
      ) : null}
      {!a.build && a.stage >= 4 && a.stage < 10 && (a.take || a.held || a.down) ? (
        <span className={own.status} role="status">
          🎄 {t(`stage.${a.stage}`)}
        </span>
      ) : null}
      {a.take && a.stage < 7 ? (
        picking ? (
          <div className={own.swatches} role="group" aria-label={t("take")}>
            {Array.from({ length: a.ornaments }, (_, i) => (
              <button key={i} type="button" className={own.swatch} style={{ background: ornamentColor(i) }} aria-label={t("ornament", { n: i + 1 })} onPointerDown={(e) => e.stopPropagation()} onClick={() => { send("take", i); setPicking(0); }}>
                {SHAPES[i % 4]}
              </button>
            ))}
          </div>
        ) : (
          btn(t("take"), () => setPicking(1))
        )
      ) : a.take ? (
        btn(t(a.stage === 7 ? "takeGarland" : a.stage === 8 ? "takeGift" : "takeStar"), () => send("take", anyVariant()))
      ) : null}
      {a.slots.map((i) => btn(t(a.held === 3 ? "putGift" : "hang", { n: i + 1 }), () => send("put", i), `put${i}`))}
      {a.garland ? btn(t("hangGarland"), () => send("put")) : null}
      {a.star ? btn(t("setStar"), () => send("put")) : null}
      {a.held ? btn(t("drop"), () => send("drop")) : null}
      {a.hand ? btn(t("hand"), () => send("hand")) : null}
      {a.up ? btn(t("up"), () => send("climb", 1)) : null}
      {a.down ? btn(t("down"), () => send("climb", -1)) : null}
      {a.replay ? btn(t("replay"), () => { replayShow(world.current); }) : null}

      {a.sledNear >= 0 ? btn(t("sit"), () => send("sled", a.sledNear)) : null}
      {a.sledPhase === 0 ? btn(t("haul"), () => send("haul")) : null}
      {a.sledPhase === 2 ? btn(t("go"), () => send("go")) : null}
      {a.sledPhase >= 0 ? btn(t("getOff"), () => send("off")) : null}
      {a.sledPhase === 3 ? (
        <span className={own.status} role="status">
          ⏱ {time(hud.rideMs)} · {t(`steer.${device}`)}
        </span>
      ) : null}
      {hud.lastMs ? (
        <span className={own.status} role="status">
          🏁 {t("result", { s: time(hud.lastMs), best: time(a.best) })}
        </span>
      ) : a.sledPhase >= 0 && a.sledPhase < 3 && a.best ? (
        <span className={own.status}>🏆 {t("best", { s: time(a.best) })}</span>
      ) : null}

      {a.ball ? btn(t("throw"), () => send("ball")) : null}
      {active === "man" ? (
        <>
          {a.snow < a.snowMax ? btn(`${t("snow")} ${a.snow}/${a.snowMax}`, () => send("snow"), "snow") : null}
          {/* на первые три кома нужен снег, дальше только детали */}
          {a.snow || a.manPart >= 3 ? btn(t(a.manPart ? "manNext" : "manStart"), () => send("man", anyVariant()), "man") : null}
          {btn(t("menu.done"), () => setMode(""), "done")}
        </>
      ) : null}
      {active === "decor" ? (
        <>
          {DECOR.map((id, i) => btn(t("place", { name: t(`decor.${id}`), n: a.decorCost[i] }), () => send("deco", i), id))}
          {btn(t("remove"), () => send("undeco"))}
          {btn(t("menu.done"), () => setMode(""), "done")}
        </>
      ) : null}
    </>
  );

  return (
    <>
      {side
        ? createPortal(
            <button type="button" className={`${styles.hudBtn} ${own.toggle}`} title={t("menu.title")} data-label={t("menu.button")} aria-label={t("menu.title")} aria-expanded={menu !== "closed"} onPointerDown={(e) => e.stopPropagation()} onClick={() => setMenu((m) => (m === "closed" ? "main" : "closed"))}>
              <TreeIcon />
            </button>,
            side,
          )
        : null}
      {ctx ? createPortal(actions, ctx) : null}
      {menu !== "closed" ? (
        <div className={own.menu} role="dialog" aria-label={t("menu.title")} onPointerDown={(e) => e.stopPropagation()}>
          <div className={own.head}>
            <b>{menu === "tree" ? t("menu.tree") : t("menu.title")}</b>
            <button type="button" className={own.close} data-pad-back aria-label={t("close")} onClick={close}>
              ✕
            </button>
          </div>
          {menu === "tree" && card ? (
            <>
              <p className={own.text}>
                {t("menu.step", { n: card.step, total: TREE_STEPS })}
                <br />
                <b>{t(`menu.steps.${card.step}`)}</b>
              </p>
              <span className={own.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={card.percent}>
                <i style={{ width: `${card.percent}%` }} />
              </span>
              <p className={own.text}>{t("menu.percent", { n: card.percent })}</p>
              {card.needs.length ? (
                <ul className={own.needs}>
                  {card.needs.map(([code, have, need]) => (
                    <li key={code} data-done={have >= need}>
                      <span>{card.stage < 4 ? t(`res.${code}`) : t(`menu.need.${code}`)}</span>
                      <b>
                        {have}/{need}
                      </b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={own.text}>{t("menu.ready")}</p>
              )}
              {item(t("menu.show"), showOnMap(TREE.x, TREE.y))}
              {item(t("menu.back"), () => setMenu("main"))}
            </>
          ) : (
            <>
              {a.ridesFeature ? item(t(a.ski ? "skiOff" : "skiOn"), pick(() => send("ski")), !a.ski && !a.canSki) : null}
              {a.snowFeature ? item(`${t("snow")} ${a.snow}/${a.snowMax}`, pick(() => send("snow")), !a.snowOn || a.snow >= a.snowMax) : null}
              {a.snowFeature ? item(t("manStart"), pick(() => setMode("man")), !a.snowOn) : null}
              {a.decorFeature ? item(t("menu.decorate"), pick(() => setMode("decor")), !a.decorOn) : null}
              {card ? item(`🎄 ${t("menu.tree")} · ${card.percent}%`, () => setMenu("tree")) : null}
              {a.valleyFeature ? item(t("menu.valley"), showOnMap(VALLEY.bridge.x1, (VALLEY.bridge.y0 + VALLEY.bridge.y1) / 2)) : null}
              {/* местная настройка этого устройства */}
              {hud.flags & winterBit("snowfall")
                ? item(t(snow ? "snowfallOff" : "snowfallOn"), pick(() => {
                    saveSnow(!snow);
                    setSnow(!snow);
                    onSnow(!snow);
                  }))
                : null}
            </>
          )}
        </div>
      ) : null}
    </>
  );
}

/** Торжественное зажжение: камеру и огни ведёт рендерер, здесь поля кадра и поздравление. */
function TreeShow({ at, onDone }: { at: number; onDone: () => void }) {
  const t = useTranslations("kingdom.winter.show");
  const [line, setLine] = useState(0);
  useEffect(() => {
    const age = performance.now() - at;
    const ids = [3500, LIGHT_UP_MS, LIGHT_UP_MS + 5000].map((ms, i) => window.setTimeout(() => setLine(i + 1), Math.max(0, ms - age)));
    const end = window.setTimeout(onDone, Math.max(0, SHOW_MS - age));
    const escape = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onDone());
    window.addEventListener("keydown", escape, true);
    return () => {
      ids.forEach(window.clearTimeout);
      window.clearTimeout(end);
      window.removeEventListener("keydown", escape, true);
    };
    // onDone пересоздаётся каждым кадром родителя; сценка привязана только к моменту начала
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  return (
    <div className={own.show} data-pad-scope>
      <p key={line} className={own.line} aria-live="polite">
        {t(`${line}`)}
      </p>
      <button type="button" className={own.skip} data-pad-back onClick={onDone}>
        {t("skip")}
      </button>
    </div>
  );
}
