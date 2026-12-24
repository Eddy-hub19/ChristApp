"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import type { KingdomWorld } from "./kingdomWorld";
import { MS } from "./campaign/block2";
import styles from "./KingdomPanel.module.scss";

interface Props {
  /** Текущий мир (ref игры): читается при показе. */
  getWorld: () => KingdomWorld | null;
  /** Действие главы 10: все проверки на сервере, ответ приходит событием `ex` или отказом. */
  onAct: (op: string, arg?: number) => void;
  onClose: () => void;
}

/** Три берега, найденные на карте неизведанных земель (сервер принимает под порт только бухту, номер 1). */
export const PORT_SHORES = [0, 1, 2] as const;

/** Какое действие предлагает панель сейчас (по вехам, которые прислал сервер). Чистая функция: проверяется тестом. */
export type ExStep = "none" | "give" | "study" | "mark" | "site" | "plan" | "done";
export function expeditionStep(world: Pick<KingdomWorld, "chapter" | "hasMs">): ExStep {
  if (world.chapter < 31) return "none";
  if (world.hasMs(MS.mapFound) && !world.hasMs(MS.mapGiven)) return "give";
  if (world.chapter < 32) return world.hasMs(MS.mapGiven) ? "done" : "none";
  if (!world.hasMs(MS.studied)) return world.hasMs(MS.mapGiven) ? "study" : "none";
  if (!world.hasMs(MS.mentions)) return "mark";
  if (!world.hasMs(MS.site)) return "site";
  if (!world.hasMs(MS.plan)) return "plan";
  return "done";
}

/** Панель экспедиции (глава 10): карта неизведанных земель. Состояние читаем из мира, пока открыта (4 раза в секунду). */
export default function KingdomExpedition({ getWorld, onAct, onClose }: Props) {
  const world = getWorld();
  const t = useTranslations("kingdom");
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 250);
    return () => clearInterval(id);
  }, []);
  if (!world) return null;
  const step = expeditionStep(world);
  const found = world.ex.m;
  return (
    <div className={styles.panel} role="dialog" aria-label={t("expedition.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>🧭 {t("expedition.title")}</b>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      <small className={styles.toolHint}>{t(`expedition.step.${step}`)}</small>
      {step === "give" || step === "study" || step === "plan" ? (
        <button type="button" className={styles.upgrade} onClick={() => onAct(step)}>
          {t(`expedition.act.${step}`)}
        </button>
      ) : null}
      {step === "mark" ? (
        <ul className={styles.rows}>
          {PORT_SHORES.map((i) => {
            const on = ((found >> i) & 1) === 1;
            return (
              <li key={i} className={styles.row}>
                <span className={styles.rowName}>{on ? "✔" : "◻"} {t(`expedition.mention.${i}`)}</span>
                {on ? null : (
                  <button type="button" className={styles.upgrade} onClick={() => onAct("mark", i)}>
                    {t("expedition.act.mark")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {step === "site" ? (
        <ul className={styles.rows}>
          {PORT_SHORES.map((i) => (
            <li key={i} className={styles.row}>
              <span className={styles.rowName}>🏝 {t(`expedition.shore.${i}`)}</span>
              <button type="button" className={styles.upgrade} onClick={() => onAct("site", i)}>
                {t("expedition.act.site")}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
