"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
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

/** Положение островов на морской карте (viewBox 300x170) и корабля у причала. */
const ISLES: readonly (readonly [number, number])[] = [
  [64, 44],
  [150, 118],
  [244, 40],
];
const HOME: readonly [number, number] = [52, 142];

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
export default function KingdomExpedition({ getWorld, onAct, onClose, onRestart }: Props) {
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
        <b>🧭 {t("expedition.title")}</b>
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
          <svg viewBox="0 0 300 170" role="img" aria-label={t("expedition.chart")}>
            <defs>
              <pattern id="exWaves" width="26" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 6 q6.5 -6 13 0 t13 0" fill="none" stroke="rgba(120,160,190,.35)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="300" height="170" rx="10" fill="#d9c79a" />
            <rect x="5" y="5" width="290" height="160" rx="7" fill="#9cc3cf" stroke="#7a5b2e" strokeWidth="2" />
            <rect x="5" y="5" width="290" height="160" rx="7" fill="url(#exWaves)" />
            <g stroke="rgba(60,90,110,.25)" strokeWidth=".6">
              {[60, 120, 180, 240].map((x) => <line key={x} x1={x} y1="5" x2={x} y2="165" />)}
              {[45, 85, 125].map((y) => <line key={y} x1="5" y1={y} x2="295" y2={y} />)}
            </g>
            {route ? (() => {
              const [ix, iy] = ISLES[target!];
              const ex1 = Math.max(12, ix - 24);
              const ey1 = iy + 4;
              const cx = (HOME[0] + ex1) / 2;
              const cy = Math.min(HOME[1], ey1) - 18;
              return <path d={`M${HOME[0] + 8} ${HOME[1] - 4} Q ${cx} ${cy} ${ex1} ${ey1}`} fill="none" stroke="#7a2e1d" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />;
            })() : null}
            {PORT_SHORES.map((i) => {
              const known = ((found >> i) & 1) === 1 || world.hasMs(MS.mentions);
              const [x, y] = ISLES[i];
              const on = target === i;
              return known ? (
                <g key={i} transform={`translate(${x} ${y})`}>
                  <ellipse cx="0" cy="7" rx="23" ry="9" fill="rgba(255,255,255,.35)" />
                  <path d="M-19 6 q4 -16 17 -16 q6 -9 15 -3 q9 2 8 13 q2 6 -5 8 h-32 z" fill={on ? "#6e9a45" : "#8aa05a"} stroke="#4a5b2c" strokeWidth="1.4" />
                  <path d="M-4 -9 l3 -9 l3 9z" fill="#4f7a3a" />
                  {on ? <circle cx="0" cy="-2" r="26" fill="none" stroke="#7a2e1d" strokeWidth="1.6" strokeDasharray="3 3" /> : null}
                  <text y="26" textAnchor="middle" fontSize="8.5" fill="#34301f" fontWeight="700">{t(`expedition.dest.${i}.name`)}</text>
                </g>
              ) : (
                <g key={i} transform={`translate(${x} ${y})`}>
                  <ellipse cx="0" cy="4" rx="20" ry="11" fill="rgba(255,255,255,.28)" />
                  <text y="9" textAnchor="middle" fontSize="22" fill="rgba(52,48,31,.55)" fontWeight="700">?</text>
                </g>
              );
            })}
            <g transform={`translate(${HOME[0]} ${HOME[1]})`}>
              <path d="M-11 0 h22 l-5 8 h-12 z" fill="#8b5a2b" stroke="#4a2f14" strokeWidth="1.2" />
              <path d="M0 0 V-17 l10 12 h-10" fill="#f4efe0" stroke="#4a2f14" strokeWidth="1" />
            </g>
            <g transform="translate(272 144)" fill="#34301f" stroke="#34301f">
              <circle r="13" fill="none" strokeWidth="1" />
              <path d="M0 -12 l3 12 h-6z" />
              <text y="-15" textAnchor="middle" fontSize="7" stroke="none">N</text>
            </g>
          </svg>
        </div>
      ) : (
        <p className={ex.chartLocked}>🔒 {t("expedition.chartLocked")}</p>
      )}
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
          <button type="button" className={ex.restartBtn} onClick={() => onRestart("c")}>↻ {t("restart.chapter")}</button>
          <button type="button" className={ex.restartBtn} onClick={() => onRestart("b")}>↻ {t("restart.block")}</button>
        </span>
      ) : null}
    </div>
  );
}
