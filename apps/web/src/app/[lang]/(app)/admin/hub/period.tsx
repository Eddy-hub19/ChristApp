"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import s from "./hub.module.scss";

export type Preset = "today" | "yesterday" | "7" | "30" | "90" | "custom";
const PRESETS: Preset[] = ["today", "yesterday", "7", "30", "90", "custom"];
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export function rangeOf(p: Preset, from: string, to: string): Record<string, string> {
  const now = new Date();
  if (p === "today") return { from: ymd(now), to: ymd(now) };
  if (p === "yesterday") {
    const y = new Date(now.getTime() - 86_400_000);
    return { from: ymd(y), to: ymd(y) };
  }
  if (p === "custom") return from && to ? { from, to } : { days: "30" };
  return { days: p };
}

/** Переключатель периода: сегодня, вчера, 7/30/90 дней или свои даты. Возвращает параметры запроса аналитики. */
export function usePeriod(initial: Preset = "30") {
  const t = useTranslations("adminHub");
  const [preset, setPreset] = useState<Preset>(initial);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState({ from: "", to: "" });
  const params = rangeOf(preset, applied.from, applied.to);
  const picker = (
    <div className={s.toolbar}>
      <div className={s.chips} role="group" aria-label={t("an.title")}>
        {PRESETS.map((p) => (
          <button key={p} type="button" className={s.chip} aria-pressed={preset === p} onClick={() => setPreset(p)}>
            {t(`an.p.${p}`)}
          </button>
        ))}
      </div>
      {preset === "custom" ? (
        <>
          <input className={s.input} type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label={t("c.from")} />
          <input className={s.input} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label={t("c.to")} />
          <button type="button" className={s.btnPrimary} disabled={!from || !to || to < from} onClick={() => setApplied({ from, to })}>
            {t("an.apply")}
          </button>
        </>
      ) : null}
    </div>
  );
  return { params, picker };
}
