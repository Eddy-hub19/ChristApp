"use client";

import { useTranslations } from "next-intl";
import { HelpCircle } from "lucide-react";
import { RowChevron } from "@/components/ChatPrefs/PrefsScreen";
import base from "@/components/BubbleStyleSettings/BubbleStyleSettings.module.scss";

/** Строка «Как это работает» в настройках профиля. Сам экран грузится лениво (OnboardingSettings). */
export default function OnboardingSettingsRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("onboarding");
  return (
    <button type="button" className={base.row} onClick={onOpen} aria-haspopup="dialog">
      <span className={base.rowIcon} aria-hidden>
        <HelpCircle size={22} strokeWidth={1.8} />
      </span>
      <span className={base.rowTitle}>{t("settings.title")}</span>
      <RowChevron />
    </button>
  );
}
