"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { crewCues, readMs, SCRIPTS, type CrewScene, type Speaker } from "./kingdomCrew";
import styles from "./KingdomIsleHud.module.scss";

const FACES: Record<Speaker, string> = { bosun: "🧔", boy: "🧒", cook: "👨‍🍳", parrot: "🦜" };

interface Line {
  id: string;
  i: number;
  who: Speaker;
}

/** Реплики команды субтитрами: не останавливают игру, меняются сами, нажатие пропускает. Попугай говорит своим пузырём. */
export default function KingdomCrewTalk({ scene, parrot, onParrot }: { scene: CrewScene; parrot: boolean; onParrot: (text: string) => void }) {
  const t = useTranslations("kingdom");
  const [queue, setQueue] = useState<Line[]>([]);
  const seen = useRef(new Set<string>());
  const line = queue[0];
  const { sea, storm, point } = scene;

  useEffect(() => {
    const lines = crewCues({ sea, storm, point }, seen.current).flatMap((id) => SCRIPTS[id].map((who, i) => ({ id, i, who })).filter((l) => parrot || l.who !== "parrot"));
    // в очереди не копится старое: при спешке остаются последние реплики
    if (lines.length) setQueue((q) => [...q, ...lines].slice(-6));
  }, [sea, storm, point, parrot]);

  const key = line ? `${line.id}.${line.i}` : "";
  const talk = useRef({ t, onParrot });
  useEffect(() => {
    talk.current = { t, onParrot };
  });
  useEffect(() => {
    if (!key) return;
    const [id, i] = key.split(".");
    const text = talk.current.t(`crew.lines.${id}.${i}`);
    if (SCRIPTS[id][Number(i)] === "parrot") talk.current.onParrot(text);
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), readMs(text));
    return () => clearTimeout(timer);
  }, [key]);

  if (!line) return null;
  return (
    <button type="button" className={styles.crew} onPointerDown={(e) => { e.stopPropagation(); setQueue((q) => q.slice(1)); }}>
      <span aria-hidden>{FACES[line.who]}</span>
      <span>
        <b>{t(`crew.who.${line.who}`)}</b>
        {t(`crew.lines.${line.id}.${line.i}`)}
      </span>
    </button>
  );
}
