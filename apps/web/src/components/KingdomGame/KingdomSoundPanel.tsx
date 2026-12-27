"use client";

import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import KingdomVolume from "./KingdomVolume";
import type { SoundSettings } from "./kingdomSound";
import s from "./KingdomSettings.module.scss";

/** Быстрая панель звука внутри игры: только три громкости, остальные настройки живут в лобби. */
export default function KingdomSoundPanel({ mix, onChange, onClose }: { mix: SoundSettings; onChange: (change: Partial<SoundSettings>) => void; onClose: () => void }) {
  const t = useTranslations("kingdom");
  return (
    <div className={s.panel} role="dialog" aria-label={t("sound.title")} onPointerDown={(e) => e.stopPropagation()}>
      <header className={s.head}>
        <b>{t("sound.title")}</b>
        <button type="button" className={s.close} onClick={onClose} aria-label={t("close")}>
          <X size={14} aria-hidden />
        </button>
      </header>
      <KingdomVolume mix={mix} onChange={onChange} />
    </div>
  );
}
