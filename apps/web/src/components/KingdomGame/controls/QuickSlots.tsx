"use client";

/** Четыре быстрых слота (клавиши 1-4). Что в слоте, выбирается в настройках управления. */
import { useTranslations } from "next-intl";
import { keyLabel, type SlotItem } from "./config";
import { useControlPrefs, useHintDevice } from "./useControls";
import s from "./Controls.module.scss";

export const SLOT_ICON: Record<Exclude<SlotItem, "">, string> = {
  food: "🍎", sword: "⚔️", bow: "🏹", fish: "🎣", wings: "🪽", bell: "🔔", torch: "🪔", shield: "🛡️", tool1: "⛏️", tool2: "🌱", tool3: "💧", tool4: "🧺",
};

export interface SlotState {
  count?: number;
  active?: boolean;
  /** Секунды перезарядки. */
  cooldown?: number;
  off?: boolean;
}

export default function QuickSlots({ state, onUse }: { state: (item: Exclude<SlotItem, "">) => SlotState; onUse: (n: number) => void }) {
  const t = useTranslations("kingdom.controls");
  const { slots } = useControlPrefs();
  if (useHintDevice() !== "keys") return null;
  return (
    <div className={s.slots}>
      {slots.map((item, n) => {
        const st = item ? state(item) : { off: true };
        return (
          <button key={n} type="button" data-pad-skip className={s.slot} data-on={st.active || undefined} data-off={st.off || undefined} title={item ? t(`slot.${item}`) : t("slot.empty")} aria-label={item ? t(`slot.${item}`) : t("slot.empty")} onPointerDown={(e) => e.stopPropagation()} onClick={() => onUse(n)}>
            <kbd>{keyLabel(`slot${n + 1}` as "slot1")}</kbd>
            <span aria-hidden>{item ? SLOT_ICON[item] : ""}</span>
            {st.count !== undefined ? <small>{st.count}</small> : null}
            {st.cooldown ? <i>{st.cooldown}</i> : null}
          </button>
        );
      })}
    </div>
  );
}
