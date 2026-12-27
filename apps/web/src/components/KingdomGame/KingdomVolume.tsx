"use client";

import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { playSfx, type SoundSettings } from "./kingdomSound";
import s from "./KingdomSettings.module.scss";

export function Slider({ label, value, onChange, onDone, disabled }: { label: string; value: number; onChange: (v: number) => void; onDone?: () => void; disabled?: boolean }) {
  const percent = Math.round(value * 100);
  return (
    <label className={s.slider}>
      <span>
        {label}
        <b>{percent}%</b>
      </span>
      <input type="range" min={0} max={100} value={percent} disabled={disabled} style={{ "--v": `${percent}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={onDone} />
    </label>
  );
}

/** Три громкости игры: общие для лобби и панели в игре. Выключенный звук показан как 0% общей; движение ползунка включает его. */
export default function KingdomVolume({ mix, onChange }: { mix: SoundSettings; onChange: (change: Partial<SoundSettings>) => void }) {
  const t = useTranslations("kingdom");
  return (
    <>
      {(["master", "ambient", "effects"] as const).map((k) => (
        <Slider key={k} label={t(`sound.${k}`)} value={k === "master" && mix.muted ? 0 : mix[k]} onChange={(v) => onChange({ [k]: v, muted: false })} onDone={k === "effects" ? () => playSfx("fruit") : undefined} />
      ))}
    </>
  );
}
