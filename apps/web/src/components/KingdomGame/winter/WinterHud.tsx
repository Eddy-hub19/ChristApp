"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useHintDevice } from "../controls/useControls";
import styles from "../KingdomGame.module.scss";
import { CtxGroup, CtxMenu, useCtxMenu } from "../KingdomCtxMenu";
import type { KingdomClient } from "../kingdomClient";
import type { KingdomWorld } from "../kingdomWorld";
import { WinterAmbience, snowBrake, sleighBells, snowStep, winterSound } from "./audio";
import FestiveActions from "./FestiveActions";
import { DECOR_ITEM, STALLS } from "./fairConfig";
import { RESORT, SKI_HUB, SNOWMAN_PARTS, TREE, VALLEY } from "./config";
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

export const saveSnow = (on: boolean) => {
  try {
    localStorage.setItem(SNOW_KEY, on ? "1" : "0");
  } catch { /* storage unavailable */ }
};

const SHAPES = ["●", "★", "🔔", "♥"];
const DECOR = ["garland", "wreath", "fir", "gifts", "lantern", "toy", "star"] as const;
const anyVariant = () => Math.floor(Math.random() * 6);
const replayShow = (w: KingdomWorld | null) => {
  if (w) w.winter.showAt = performance.now();
};
const time = (ms: number) => (ms / 1000).toFixed(1);
/** Значки трасс: цвет различим и по форме. */
const ROUTE_MARKS = ["🟢", "🟦", "🔶"] as const;

interface Props {
  client: RefObject<KingdomClient | null>;
  world: RefObject<KingdomWorld | null>;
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
  fair: ReturnType<KingdomWorld["winter"]["festive"]["actions"]> | null;
  open: boolean;
  flags: number;
  rideMs: number;
  lastMs: number;
  show: number;
  run: { route: number; ms: number } | null;
  skiDone: { route: number; ms: number; best: number } | null;
}

/** Кнопки и подписи сезона, звуки и сценка зажжения ели. Состояние читается из мира несколько раз в секунду. */
export default function WinterHud({ client, world, side, ctx }: Props) {
  const t = useTranslations("kingdom.winter");
  const device = useHintDevice();
  const [hud, setHud] = useState<Hud>({ a: null, fair: null, open: true, flags: 0, rideMs: 0, lastMs: 0, show: 0, run: null, skiDone: null });
  const [menuOpen, setMenuOpen] = useCtxMenu("holiday");
  const [treeView, setTreeView] = useState(false);
  /** Выбранное в меню занятие, для которого нужны кнопки действий. */
  const [mode, setMode] = useState<"" | "decor" | "man">("");
  const hooked = useRef<KingdomWorld | null>(null);

  useEffect(() => {
    const ambience = new WinterAmbience();
    let last = { x: 0, y: 0, step: 0 };
    let braked = 0;
    let bells = 0;
    let count = 0;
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
      if (on && now - winter.brakeAt < 200 && now - braked > 600) {
        braked = now;
        snowBrake();
      }
      const run = on ? winter.run(me.slot, now) : null;
      const left = run && run.ms < 0 ? Math.ceil(-run.ms / 1000) : 0;
      // щелчок на каждую секунду отсчёта и на старт
      if (left !== count) {
        if (left || run) winterSound("stage");
        count = left;
      }
      const sleigh = on && winter.on("sleigh") ? winter.festive.sleigh : null;
      const hauling = !!sleigh?.moving && Math.hypot(me.x - sleigh.x, me.y - sleigh.y) < 260;
      if (hauling && now - bells > 650) {
        bells = now;
        sleighBells();
      }
      const open = w.marketOpen(now);
      const atFair = winter.on("fair") && open && STALLS.some(([x, y]) => Math.hypot(me.x - x, me.y - y) < 240);
      const atTree = winter.on("festive") && winter.tree.stage >= 10 && Math.hypot(me.x - TREE.x, me.y - TREE.y) < 520;
      ambience.update({
        wind: on && winter.on("look"),
        // скорость по пути за такт: тихий шаг - тихое скольжение
        slide: sledding || hauling ? 1 : winter.ski(me.slot) && me.moving ? Math.max(0.25, Math.min(1, moved / 28)) : 0,
        music: winter.showAt ? 1 : on && atTree ? 0.5 : on && atFair ? 0.45 : 0,
      });
      const other = w.players.find((p) => p && p.slot !== me.slot && p.online) ?? null;
      const a = on ? winter.actions(me, other) : null;
      const ski = winter.lastSki;
      const free = !me.boat && !me.cart && !me.flying && me.hp > 0 && !me.sit;
      const next: Hud = {
        a,
        fair: on ? winter.festive.actions(me, other, winter.men, (f) => winter.on(f), free) : null,
        open,
        run: run ? { route: run.route, ms: Math.round(run.ms / 100) * 100 } : null,
        skiDone: ski && ski.slot === me.slot && now - ski.at < 7000 ? { route: ski.route, ms: ski.ms, best: ski.best } : null,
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

  const { a } = hud;
  const placing = mode === "man" && !!a?.snowOn && a.building < 0 && !a.join;
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.winter.placing = placing;
    return () => {
      w.winter.placing = false;
    };
  }, [placing, world]);
  // ушла от ели с игрушкой в копытцах - кладёт её обратно
  const strayed = !!a && !a.atTree && a.held > 0;
  useEffect(() => {
    if (strayed) client.current?.winter("drop");
  }, [strayed, client]);
  const send = (op: string, arg: number | string = 0) => client.current?.winter(op, arg);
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

  const close = () => setMenuOpen(false);
  const pick = (run: () => void) => () => {
    close();
    run();
  };
  const showOnMap = (x: number, y: number) =>
    pick(() => {
      if (world.current) world.current.winter.nav = { x, y, born: performance.now() };
    });
  const item = (label: string, run: () => void, key = label) => (
    <button key={key} type="button" className={own.item} onClick={run}>
      {label}
    </button>
  );
  const card = a.card;
  const building = a.building >= 0;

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
      {a.take && a.stage <= 6 ? (
        <CtxMenu id="ornaments" icon="🎄" label={t("decorate")} grid>
          {Array.from({ length: a.ornaments }, (_, i) => (
            <button key={i} type="button" className={own.swatch} style={{ background: ornamentColor(i) }} aria-label={t("ornament", { n: i + 1 })} onClick={() => send("take", i)}>
              {SHAPES[i % 4]}
            </button>
          ))}
        </CtxMenu>
      ) : a.take ? (
        btn(t(a.stage === 7 ? "takeGarland" : a.stage === 8 ? "takeGift" : "takeStar"), () => send("take", anyVariant()))
      ) : null}
      <CtxGroup id="hang" icon="🎄" label={t("decorate")}>
        {a.slots.map((i) => btn(t(a.held === 3 ? "putGift" : "hang", { n: i + 1 }), () => send("put", i), `put${i}`))}
      </CtxGroup>
      {a.garland ? btn(t("hangGarland"), () => send("put")) : null}
      {a.star ? btn(t("setStar"), () => send("put")) : null}
      <CtxGroup id="ladder" icon="🪜" label={t("menu.ladder")}>
        {a.up ? btn(t("up"), () => send("climb", 1)) : null}
        {a.down ? btn(t("down"), () => send("climb", -1)) : null}
        {a.hand ? btn(t("hand"), () => send("hand")) : null}
        {a.held && a.atTree ? btn(t("drop"), () => send("drop")) : null}
      </CtxGroup>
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

      {a.raceRoute >= 0 && !hud.run ? btn(`${ROUTE_MARKS[a.raceRoute]} ${t("race")}`, () => send("race", a.raceRoute), "race") : null}
      {hud.run ? (
        <span className={own.status} role="status">
          {ROUTE_MARKS[hud.run.route]} {hud.run.ms < 0 ? t("countdown", { n: Math.ceil(-hud.run.ms / 1000) }) : `⏱ ${time(hud.run.ms)}${a.skiBest[hud.run.route] ? ` · 🏆 ${time(a.skiBest[hud.run.route])}` : ""}`}
        </span>
      ) : hud.skiDone ? (
        <span className={own.status} role="status">
          🏁 {ROUTE_MARKS[hud.skiDone.route]} {t("routeResult", { s: time(hud.skiDone.ms), best: time(hud.skiDone.best) })}
        </span>
      ) : null}
      {/* снежок в копытцах бросает главная кнопка действия, здесь - только взять и убрать */}
      {a.holding ? btn(t("menu.stow"), () => send("hold", 0), "stow") : a.snow && a.snowOn && !a.held ? btn(`❄ ${t("menu.hold")} · ${a.snow}`, () => send("hold", 1), "hold") : null}
      {building ? (
        <span className={own.status} role="status">
          ⛄ {t("menu.building", { n: a.building, total: SNOWMAN_PARTS })}
        </span>
      ) : null}
      {a.join ? btn(t("manNext"), () => { send("man", anyVariant()); setMode(""); }, "join") : null}
      {placing ? (
        <>
          <button type="button" data-key-confirm className={styles.act} onPointerDown={(e) => e.stopPropagation()} onClick={() => { send("man", anyVariant()); setMode(""); }}>
            ⛄ {t("menu.here")}
          </button>
          {btn(t("menu.cancel"), () => setMode(""), "cancel")}
        </>
      ) : null}
      {hud.fair ? <FestiveActions a={hud.fair} open={hud.open} send={(op, arg) => client.current?.winter(op, arg)} /> : null}
      {mode === "decor" && a.decorOn ? (
        <CtxMenu id="decor" icon="🎀" label={t("menu.decorate")}>
          {DECOR.map((id, i) => {
            // купленное на ярмарке ставится из котомки; игрушка и звезда бывают только оттуда
            const owned = a.fairFeature && DECOR_ITEM[i] !== undefined ? (a.bag[DECOR_ITEM[i]] ?? 0) : 0;
            if (owned) return btn(t("placeOwned", { name: t(`decor.${id}`), n: owned }), () => send("deco", i), id);
            return i < a.decorCost.length ? btn(t("place", { name: t(`decor.${id}`), n: a.decorCost[i] }), () => send("deco", i), id) : null;
          })}
          {btn(t("remove"), () => send("undeco"))}
          {btn(t("menu.done"), () => setMode(""), "done")}
        </CtxMenu>
      ) : null}
    </>
  );

  return (
    <>
      {side
        ? createPortal(
            <button type="button" className={`${styles.hudBtn} ${own.toggle}`} title={t("menu.title")} data-label={t("menu.button")} aria-label={t("menu.title")} aria-expanded={menuOpen} onPointerDown={(e) => e.stopPropagation()} onClick={() => { setTreeView(false); setMenuOpen(!menuOpen); }}>
              <TreeIcon />
            </button>,
            side,
          )
        : null}
      {ctx ? createPortal(actions, ctx) : null}
      {menuOpen ? (
        <div className={own.menu} role="dialog" aria-label={t("menu.title")} onPointerDown={(e) => e.stopPropagation()}>
          <div className={own.head}>
            <b>{treeView ? t("menu.tree") : t("menu.title")}</b>
            <button type="button" className={own.close} data-pad-back aria-label={t("close")} onClick={close}>
              ✕
            </button>
          </div>
          {treeView && card ? (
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
              {item(t("menu.back"), () => setTreeView(false))}
            </>
          ) : (
            <>
              {a.ski || a.canSki ? item(t(a.ski ? "skiOff" : "skiOn"), pick(() => send("ski")), "ski") : null}
              {a.snowOn && a.snow < a.snowMax ? item(`${t("snow")} ${a.snow}/${a.snowMax}`, pick(() => send("snow")), "snow") : null}
              {a.snowOn && !building ? item(t("manStart"), pick(() => setMode("man")), "man") : null}
              {a.decorOn ? item(t("menu.decorate"), pick(() => setMode("decor"))) : null}
              {card ? item(`🎄 ${t("menu.tree")} · ${card.percent}%`, () => setTreeView(true), "tree") : null}
              {a.fairFeature ? item(t("menu.fair"), showOnMap(STALLS[1][0], STALLS[1][1])) : null}
              {a.sleighAt ? item(t("menu.sleigh"), showOnMap(a.sleighAt[0], a.sleighAt[1])) : null}
              {a.valleyFeature ? item(t("menu.valley"), showOnMap(VALLEY.bridge.x1, (VALLEY.bridge.y0 + VALLEY.bridge.y1) / 2)) : null}
              {a.valleyFeature && a.canSki ? item(t("menu.routes"), showOnMap(SKI_HUB[0], SKI_HUB[1])) : null}
              {a.valleyFeature ? item(t("menu.lodge"), showOnMap(RESORT.x, RESORT.y)) : null}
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
