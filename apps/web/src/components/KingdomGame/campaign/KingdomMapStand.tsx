"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useGoalLabel } from "../kingdomGoalLabel";
import KingdomCampaignMap from "./KingdomCampaignMap";

/** Стенд для скриншотов карты кампании (только при NEXT_PUBLIC_KINGDOM_BENCH=1): карта с заданным прогрессом без сервера. */
export default function KingdomMapStand({ cur, sel, mode }: { cur: number; sel?: number; mode: "solo" | "coop" }) {
  const t = useTranslations("kingdom");
  const goalLabel = useGoalLabel(t);
  const [open, setOpen] = useState(true);
  if (!open) return <button data-testid="reopen" style={{ position: "fixed", top: 8, left: 8, zIndex: 1000 }} onClick={() => setOpen(true)}>open</button>;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000 }}>
      <KingdomCampaignMap
        current={cur}
        mode={mode}
        partnerName={mode === "coop" ? "Mila" : null}
        mySkin={0}
        partnerSkin={mode === "coop" ? 1 : null}
        goalLabel={goalLabel}
        initialSel={sel}
        onContinue={() => {}}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
