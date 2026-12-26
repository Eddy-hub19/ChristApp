"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { arcBig, arcKey, arcOf, ARCS, subLabel } from "./campaign/campaignArcs";
import styles from "./KingdomTester.module.scss";

export type ScenarioChoice = { chapter: number; event?: string };

/** Глава, в которой идёт сцена (как SCENARIO_EVENTS на сервере): чтобы списки главы не расходились с выбранной сценой. */
const SCENE_CHAPTER: Record<string, number> = { shipPrep: 37, openSea: 38, departure: 41, storm: 41, awakening: 41, wreck: 41, partner: 42, jungle: 43, raft: 50 };

/** Выбор главы, подглавы или отдельной сцены. */
export default function TesterScenarioPicker({ last, events, value, onChange, labeled }: { labeled?: boolean; last: number; events: string[]; value: ScenarioChoice; onChange: (v: ScenarioChoice) => void }) {
  const t = useTranslations("kingdom");
  const arc = arcOf(value.chapter) ?? ARCS[0];
  const arcs = ARCS.filter((a) => a.from <= last);
  /** В лобби над списком видна подпись; в узкой панели внутри игры её нет. */
  const field = (label: string, select: ReactNode) =>
    labeled ? (
      <label className={styles.field}>
        <span>{label}</span>
        {select}
      </label>
    ) : (
      select
    );
  return (
    <>
      <div className={styles.row}>
        {field(
          t("tester.chapter"),
          <select value={arc.from} aria-label={t("tester.chapter")} onChange={(e) => onChange({ chapter: Number(e.target.value) })}>
            {arcs.map((a) => (
              <option key={a.from} value={a.from}>
                {t("tester.arc", { n: arcBig(a), title: t(`chapters.arcs.${arcKey(a)}.title`) })}
              </option>
            ))}
          </select>
        )}
        {field(
          t("tester.subchapter"),
          <select value={value.chapter} aria-label={t("tester.subchapter")} onChange={(e) => onChange({ chapter: Number(e.target.value) })}>
            {Array.from({ length: Math.min(arc.to, last) - arc.from + 1 }, (_, i) => arc.from + i).map((n) => (
              <option key={n} value={n}>
                {subLabel(n)} · {t(`chapters.list.${n}.title`)}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className={styles.row}>
        {field(
          t("tester.scene"),
          <select value={value.event ?? ""} aria-label={t("tester.scene")} onChange={(e) => onChange({ chapter: SCENE_CHAPTER[e.target.value] ?? value.chapter, event: e.target.value || undefined })}>
            <option value="">{t("tester.noScene")}</option>
            {events.map((id) => (
              <option key={id} value={id}>{t(`tester.scenes.${id}`)}</option>
            ))}
          </select>
        )}
      </div>
    </>
  );
}
