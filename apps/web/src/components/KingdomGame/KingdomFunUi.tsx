"use client";

/** Развлечения в игре: пункты меню «Привал» и кнопки внизу (качели, музыка и танец, ковёр-самолёт). */
import type { RefObject } from "react";
import { useTranslations } from "next-intl";
import { ACT, MUSIC, SWING, hasFun } from "./kingdomFun";
import type { KingdomClient } from "./kingdomClient";
import type { KingdomWorld } from "./kingdomWorld";
import styles from "./KingdomGame.module.scss";

export function funHud(w: KingdomWorld, now: number, solo: boolean) {
  const me = w.me;
  const c = w.carpet;
  const mine = !!c && (c.owner === w.you || c.guest === w.you);
  // свободное второе место: кнопка «сесть», пока ковёр стоит рядом
  const free = !!c && !mine && c.phase === 1 && c.guest < 0 && !!me && Math.hypot(me.x - c.x, me.y - c.y) <= 170;
  return {
    own: me?.own ?? 0,
    act: me?.act?.k ?? 0,
    tune: me?.act?.tune ?? 0,
    swing: w.swingActions(),
    premium: !!me?.premium,
    cd: Math.max(0, Math.ceil((w.carpetReadyAt - now) / 1000)),
    carpetBusy: !!c,
    carpet: c && (mine || free)
      ? {
          phase: c.phase,
          free,
          second: c.guest >= 0 && !solo,
          pilot: c.pilot === w.you,
          ask: c.ask,
          left: Math.max(0, Math.ceil((c.left - (c.phase === 4 || c.phase === 5 ? 0 : now - c.at)) / 1000)),
        }
      : null,
  };
}
export type FunHud = ReturnType<typeof funHud>;

export const hasFunItems = (f: FunHud) => f.premium || !!f.swing?.owned || hasFun(f.own, "dance") || hasFun(f.own, "guitar") || hasFun(f.own, "flute");

interface Props {
  fun: FunHud;
  client: RefObject<KingdomClient | null>;
  world: RefObject<KingdomWorld | null>;
  /** Отметить, что действие наше: ответ-отказ сервера показать своим текстом. */
  mark: () => void;
}

export function FunMenu({ fun, client, world, mark, close }: Props & { close: () => void }) {
  const t = useTranslations("kingdom.fun");
  const item = (icon: string, label: string, run: () => void, disabled = false) => (
    <button type="button" role="menuitem" disabled={disabled} onClick={() => { close(); mark(); run(); }}>
      <span aria-hidden>{icon}</span>
      {label}
    </button>
  );
  const act = (kind: number) => () => client.current?.funAct(fun.act === kind ? 0 : kind, fun.tune);
  return (
    <>
      {fun.swing?.owned && !fun.swing.seated && !fun.swing.placement
        ? item("🪢", t("swingBuild", { n: SWING.cost }), () => { if (world.current) world.current.swingPlacement = { id: 0, rotation: 0 }; }, !fun.swing.build)
        : null}
      {hasFun(fun.own, "dance") ? item("💃", t(fun.act === ACT.dance ? "danceStop" : "dance"), act(ACT.dance)) : null}
      {hasFun(fun.own, "guitar") ? item("🎸", t(fun.act === ACT.guitar ? "stop" : "guitar"), act(ACT.guitar)) : null}
      {hasFun(fun.own, "flute") ? item("🎶", t(fun.act === ACT.flute ? "stop" : "flute"), act(ACT.flute)) : null}
      {fun.premium && !fun.carpetBusy ? item("🧞", fun.cd ? t("carpetWait", { n: fun.cd }) : t("carpet"), () => client.current?.carpet("call"), fun.cd > 0) : null}
    </>
  );
}

export function FunActions({ fun, client, world, mark }: Props) {
  const t = useTranslations("kingdom.fun");
  const btn = (label: string, run: () => void) => (
    <button type="button" className={styles.act} onPointerDown={(e) => e.stopPropagation()} onClick={() => { mark(); run(); }}>
      {label}
    </button>
  );
  const s = fun.swing;
  const c = fun.carpet;
  const camp = (op: string, id?: number, arg?: number) => client.current?.camp(op, id, arg);
  return (
    <>
      {c ? (
        c.free ? (
          btn(t("join"), () => client.current?.carpet("join"))
        ) : c.phase === 1 ? (
          <>
            {c.pilot ? btn(t("takeoff"), () => client.current?.carpet("takeoff")) : <span className={styles.act} role="status">{t("waiting")}</span>}
            {c.second ? btn(t("swap"), () => client.current?.carpet("swap")) : null}
            {btn(t("off"), () => client.current?.carpet("off"))}
          </>
        ) : (
          <>
            <span className={styles.act} role="status">
              🧞 {c.phase >= 4 ? t("landing") : c.left <= 10 ? t("soon", { n: c.left }) : t("left", { n: c.left })}
            </span>
            {c.phase < 4 ? btn(t("land"), () => client.current?.carpet("land")) : null}
            {c.phase === 3 && c.pilot && !c.ask && c.second ? btn(t("pass"), () => client.current?.carpet("pass")) : null}
            {c.phase === 3 && c.ask && !c.pilot ? (
              <>
                {btn(t("take"), () => client.current?.carpet("accept"))}
                {btn(t("decline"), () => client.current?.carpet("deny"))}
              </>
            ) : null}
          </>
        )
      ) : null}
      {fun.act ? (
        <>
          {fun.act !== ACT.dance ? btn(t("melody", { n: fun.tune + 1 }), () => client.current?.funAct(fun.act, (fun.tune + 1) % MUSIC.tunes)) : null}
          {btn(t(fun.act === ACT.dance ? "danceStop" : "stop"), () => client.current?.funAct(0, 0))}
        </>
      ) : null}
      {s?.placement ? (
        <>
          {btn(t("rotate"), () => { const p = world.current?.swingPlacement; if (world.current && p) world.current.swingPlacement = { ...p, rotation: 1 - p.rotation }; })}
          {btn(s.placement.id ? t("put") : t("putCost", { n: SWING.cost }), () => camp(s.placement!.id ? "swingMove" : "swingBuild", s.placement!.id, s.placement!.rotation))}
          {btn(t("cancel"), () => { if (world.current) world.current.swingPlacement = null; })}
        </>
      ) : s?.seated ? (
        <>
          {btn(t("harder"), () => camp("swingAmp", 1))}
          {btn(t("softer"), () => camp("swingAmp", -1))}
          {btn(t("getOff"), () => camp("swingStand"))}
        </>
      ) : s?.near ? (
        <>
          {btn(t("swing"), () => camp("swingSit", s.near))}
          {s.free ? (
            <>
              {btn(t("move"), () => { if (world.current) world.current.swingPlacement = { id: s.near, rotation: world.current.swings.find((q) => q.id === s.near)?.rotation ?? 0 }; })}
              {btn(t("remove"), () => camp("swingRemove", s.near))}
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
