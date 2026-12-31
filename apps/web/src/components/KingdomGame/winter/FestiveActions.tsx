"use client";

import { useTranslations } from "next-intl";
import styles from "../KingdomGame.module.scss";
import { CtxGroup, CtxMenu } from "../KingdomCtxMenu";
import type { Festive } from "./festive";
import own from "./WinterHud.module.scss";

interface Props {
  a: ReturnType<Festive["actions"]>;
  /** Открыты ли лавки по игровым часам. */
  open: boolean;
  send: (op: string, arg: number | string) => void;
}

/** Контекстные кнопки у лавок, саней, напарника и снеговика: появляются только рядом. */
export default function FestiveActions({ a, open, send }: Props) {
  const t = useTranslations("kingdom.winter");
  const btn = (label: string, run: () => void, key: string) => (
    <button key={key} type="button" className={styles.act} onPointerDown={(e) => e.stopPropagation()} onClick={run}>
      {label}
    </button>
  );
  const price = (cost: Readonly<Record<string, number>>) => Object.entries(cost).map(([code, n]) => `${t(`res.${code}`)} ${n}`).join(", ");
  const s = a.sleigh;
  return (
    <>
      {a.stall >= 0 ? (
        open ? (
          <CtxMenu id="fair" icon="🎪" label={t(`fair.stall.${a.stall}`)}>
            {a.goods.map((g) => btn(`${t(`fair.item.${g.id}`)} · ${price(g.cost)}`, () => send("buy", g.id), `buy${g.id}`))}
          </CtxMenu>
        ) : (
          <span className={own.status} role="status">
            🌙 {t("fair.closed")}
          </span>
        )
      ) : null}
      <CtxGroup id="gift" icon="🎁" label={t(a.alone ? "fair.openGift" : "fair.gift")}>
        {a.gifts.map(([color, n]) => btn(`🎁 ${t(a.alone ? "fair.openGift" : "fair.gift")}: ${t(`fair.item.${9 + color}`)} · ${n}`, () => send("gift", color), `gift${color}`))}
      </CtxGroup>
      <CtxGroup id="dress" icon="🎩" label={t("fair.dress")}>
        {a.dress.map((id) => btn(`${t("fair.dress")}: ${t(`fair.item.${id}`)}`, () => send("dress", id), `dress${id}`))}
      </CtxGroup>
      {s ? (
        <CtxGroup id="sleigh" icon="🛷" label={t("sleigh.title")}>
          {s.rope ? btn(t("sleigh.rope"), () => send("sleigh", "rope"), "rope") : null}
          {s.sit ? btn(t("sleigh.sit"), () => send("sleigh", "sit"), "sit") : null}
          {s.drop ? btn(t("sleigh.drop"), () => send("sleigh", "off"), "drop") : null}
          {s.off ? btn(t("sleigh.off"), () => send("sleigh", "off"), "off") : null}
          {s.swap ? btn(t("sleigh.swap"), () => send("sleigh", "swap"), "swap") : null}
          {s.load ? btn(t("sleigh.load"), () => send("sleigh", "load"), "load") : null}
          {s.unload ? btn(t("sleigh.unload", { n: s.cargo }), () => send("sleigh", "unload"), "unload") : null}
        </CtxGroup>
      ) : null}
    </>
  );
}
