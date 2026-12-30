"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { HELPER_BAG, HELPER_HP, HELPER_ORDERS, type HelperOrder, type HelperView } from "./kingdomHelper";
import s from "./KingdomHelperPanel.module.scss";

const AMOUNTS = [0, 10, 25, 50, 100, 250, 500];
/** Поручения, у которых есть «сколько». */
const COUNTED: readonly HelperOrder[] = ["wood", "stone", "food", "iron", "haul"];

/** Панель помощника: что делает, что несёт и что поручить. */
export default function KingdomHelper({ helper, forge, onOrder }: { helper: HelperView; forge: boolean; onOrder: (order: HelperOrder, amount: number) => void }) {
  const t = useTranslations("kingdom");
  const [amount, setAmount] = useState(0);
  const items = new Map<string, number>();
  for (const code of helper.bag) items.set(code, (items.get(code) ?? 0) + 1);
  return (
    <div className={s.helper}>
      <p className={s.line}>
        <b>{t("helper.name")}</b>
        <span>❤ {helper.hp}/{HELPER_HP}</span>
      </p>
      <dl>
        <dt>{t("helper.task")}</dt>
        <dd>{t(`helper.order.${helper.order}`)}</dd>
        <dt>{t("helper.state")}</dt>
        <dd>{t(`helper.status.${helper.status}`)}</dd>
        {COUNTED.includes(helper.order) || helper.order === "build" ? (
          <>
            <dt>{t("helper.progress")}</dt>
            <dd>{helper.amount ? `${helper.done} / ${helper.amount}` : helper.done}</dd>
          </>
        ) : null}
        <dt>
          {t("helper.bag")} {helper.bag.length}/{HELPER_BAG}
        </dt>
        <dd>{items.size ? [...items].map(([code, n]) => `${t(`res.${code}`)} ×${n}`).join(", ") : t("helper.empty")}</dd>
      </dl>
      <p className={s.caption}>{t("helper.howMuch")}</p>
      <div className={s.chips}>
        {AMOUNTS.map((n) => (
          <button key={n} type="button" aria-pressed={n === amount} onClick={() => setAmount(n)}>
            {n || "∞"}
          </button>
        ))}
      </div>
      <div className={s.orders}>
        {HELPER_ORDERS.map((order) => (
          <button key={order} type="button" aria-pressed={order === helper.order} disabled={order === "iron" && !forge} onClick={() => onOrder(order, COUNTED.includes(order) ? amount : 0)}>
            {t(`helper.order.${order}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
