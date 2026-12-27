"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Lock, Map as MapIcon, RotateCcw, X } from "lucide-react";
import { ISLE } from "./kingdomMap";
import KingdomSeaChart from "./campaign/KingdomSeaChart";
import type { KingdomWorld } from "./kingdomWorld";
import { MS } from "./campaign/block2";
import styles from "./KingdomPanel.module.scss";
import ex from "./KingdomExpedition.module.scss";

interface Props {
  /** Текущий мир (ref игры): читается при показе. */
  getWorld: () => KingdomWorld | null;
  /** Действие главы 10: все проверки на сервере, ответ приходит событием `ex` или отказом. */
  onAct: (op: string, arg?: number) => void;
  onClose: () => void;
  /** Открыть карту мира. */
  onOpenMap?: () => void;
  /** Начать этап заново (подтверждение и запрос партнёру показывает игра). */
  onRestart?: (scope: "c" | "b") => void;
}

/** Три берега, найденные на морской карте. Направление выбирает игрок; шторм в начале следующей главы приводит к одному и тому же острову. */
export const PORT_SHORES = [0, 1, 2] as const;

/** Главу, с которой открывается морская карта (выбор направления): вечер перед отплытием. */
export const CHART_CHAPTER = 39;

/** Какое действие предлагает панель сейчас (по вехам, которые прислал сервер). Чистая функция: проверяется тестом. */
export type ExStep = "none" | "give" | "study" | "wait" | "mark" | "site" | "plan" | "done";
export function expeditionStep(world: Pick<KingdomWorld, "chapter" | "hasMs">): ExStep {
  if (world.chapter < 31) return "none";
  if (world.hasMs(MS.mapFound) && !world.hasMs(MS.mapGiven)) return "give";
  if (world.chapter < 32) return world.hasMs(MS.mapGiven) ? "done" : "none";
  if (!world.hasMs(MS.studied)) return world.hasMs(MS.mapGiven) ? "study" : "none";
  if (world.hasMs(MS.plan)) return "done";
  // карта изучена, пока строится корабль, выбирать нечего: морская карта открывается перед отплытием
  if (world.chapter < CHART_CHAPTER) return "wait";
  if (!world.hasMs(MS.mentions)) return "mark";
  if (!world.hasMs(MS.site)) return "site";
  return "plan";
}

/** Этапы журнала: отметка «сделано» по вехам, а не по номеру главы. */
function stages(world: KingdomWorld) {
  const ch = world.chapter;
  return [
    { id: "found", done: world.hasMs(MS.mapGiven), now: ch === 31 },
    { id: "study", done: world.hasMs(MS.studied), now: ch === 32 },
    { id: "ship", done: world.hasMs(MS.back) || ch > 38, now: ch >= 33 && ch <= 38 },
    { id: "chart", done: world.hasMs(MS.plan), now: ch >= CHART_CHAPTER && !world.hasMs(MS.plan) },
    { id: "sail", done: world.hasMs(MS.voyage), now: world.hasMs(MS.plan) && !world.hasMs(MS.voyage) },
  ];
}

/** Панель экспедиции (глава 10): журнал этапов и морская карта. Состояние читаем из мира, пока открыта (4 раза в секунду). */
export default function KingdomExpedition({ getWorld, onAct, onClose, onOpenMap, onRestart }: Props) {
  const world = getWorld();
  const t = useTranslations("kingdom");
  const [, setTick] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 250);
    return () => clearInterval(id);
  }, []);
  if (!world) return null;
  const step = expeditionStep(world);
  const found = world.ex.m;
  const dest = world.ex.d ?? -1;
  const chart = world.chapter >= CHART_CHAPTER || world.hasMs(MS.plan);
  const target = step === "site" ? pick : dest >= 0 ? dest : null;
  const route = target !== null && (step === "plan" || step === "done" || (step === "site" && pick !== null));
  return (
    <div className={`${styles.panel} ${ex.panel}`} role="dialog" aria-label={t("expedition.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.head}>
        <b>
          <Compass size={14} aria-hidden /> {t("expedition.title")}
        </b>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      <ol className={ex.stages} aria-label={t("expedition.stages.title")}>
        {stages(world).map((s) => (
          <li key={s.id} className={`${ex.stage} ${s.done ? ex.stageDone : s.now ? ex.stageNow : ""}`}>
            <span className={ex.stageMark} aria-hidden>{s.done ? "✔" : s.now ? "●" : "○"}</span>
            {t(`expedition.stages.${s.id}`)}
          </li>
        ))}
      </ol>
      <small className={styles.toolHint}>{t(`expedition.step.${step}`)}</small>
      {step === "give" || step === "study" ? (
        <button type="button" className={ex.act} onClick={() => onAct(step)}>
          {t(`expedition.act.${step}`)}
        </button>
      ) : null}
      {chart ? (
        <div className={ex.chart}>
          <KingdomSeaChart
            world={world}
            known={PORT_SHORES.map((i) => ((found >> i) & 1) === 1 || world.hasMs(MS.mentions))}
            target={target}
            route={route}
            nameOf={(i) => t(`expedition.dest.${i}.name`)}
            wreckName={world.chapter > ISLE.first ? t("chapters.map.wreckIsle") : null}
            label={t("expedition.chart")}
          />
        </div>
      ) : (
        <p className={ex.chartLocked}>
          <Lock size={13} aria-hidden /> {t("expedition.chartLocked")}
        </p>
      )}
      {onOpenMap ? (
        <button type="button" className={ex.act} onClick={onOpenMap}>
          <MapIcon size={13} aria-hidden /> {t("chapters.map.overview")}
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
                  <button type="button" className={ex.act} onClick={() => onAct("mark", i)}>
                    {t("expedition.act.mark")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {step === "site" ? (
        <ul className={ex.dests}>
          {PORT_SHORES.map((i) => (
            <li key={i}>
              <button type="button" className={`${ex.dest} ${pick === i ? ex.destOn : ""}`} onClick={() => setPick(i)} aria-pressed={pick === i}>
                <b>{t(`expedition.dest.${i}.name`)}</b>
                <span>{t(`expedition.dest.${i}.note`)}</span>
                <small>{t(`expedition.dest.${i}.way`)}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {step === "site" ? (
        <button type="button" className={ex.act} disabled={pick === null} onClick={() => pick !== null && onAct("site", pick)}>
          {t("expedition.act.site")}
        </button>
      ) : null}
      {step === "plan" ? (
        <>
          {dest >= 0 ? <p className={ex.course}>{t("expedition.course", { name: t(`expedition.dest.${dest}.name`) })}</p> : null}
          <button type="button" className={ex.act} onClick={() => onAct("plan")}>
            {t("expedition.act.plan")}
          </button>
        </>
      ) : null}
      {step === "done" && dest >= 0 ? <p className={ex.course}>{t("expedition.course", { name: t(`expedition.dest.${dest}.name`) })}</p> : null}
      {onRestart && world.chapter >= 31 ? (
        <span className={ex.restartRow}>
          <button type="button" className={ex.restartBtn} onClick={() => onRestart("c")}>
            <RotateCcw size={12} aria-hidden /> {t("restart.chapter")}
          </button>
          <button type="button" className={ex.restartBtn} onClick={() => onRestart("b")}>
            <RotateCcw size={12} aria-hidden /> {t("restart.block")}
          </button>
        </span>
      ) : null}
    </div>
  );
}
