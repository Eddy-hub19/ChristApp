"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import PrefsScreen from "@/components/ChatPrefs/PrefsScreen";
import base from "@/components/BubbleStyleSettings/BubbleStyleSettings.module.scss";
import { fetchOnboarding, onboardingKey, useOnboardingUserId } from "./onboardingApi";
import { HINTS } from "./hintIds";
import { hintKey } from "./onboardingData";
import { requestOnboardingHint, requestOnboardingReplay } from "./onboardingBus";
import styles from "./OnboardingSettings.module.scss";

/** «Как это работает»: пройти знакомство заново, список обучений по разделам (показать подсказку раздела) и сброс закрытых подсказок. */
export default function OnboardingSettings({ onClose, closeSettings }: { onClose: () => void; closeSettings: () => void }) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const userId = useOnboardingUserId();
  const q = useQuery({ queryKey: onboardingKey(userId), enabled: Boolean(userId), queryFn: fetchOnboarding, staleTime: Infinity, retry: false });
  const seen = q.data?.state.hintsSeen ?? [];

  const replay = useCallback(() => {
    onClose();
    closeSettings();
    requestOnboardingReplay();
  }, [onClose, closeSettings]);

  const show = useCallback(
    (id: string, route: string) => {
      onClose();
      closeSettings();
      router.push(route);
      // карточка ищет свой элемент несколько раз, так что небольшой паузы после перехода достаточно
      window.setTimeout(() => requestOnboardingHint(id, true), 600);
    },
    [onClose, closeSettings, router],
  );

  const sectionHints = HINTS.filter((h) => h.route && h.id !== "chat.room");

  return (
    <PrefsScreen title={t("settings.title")} backLabel={t("settings.close")} onClose={onClose}>
      <p className={styles.hint}>{t("settings.hint")}</p>
      <button type="button" className={styles.replay} onClick={replay}>
        {t("settings.replay")}
      </button>
      <h3 className={styles.sub}>{t("settings.sections")}</h3>
      <ul className={styles.list}>
        {sectionHints.map((h) => (
          <li key={h.id} className={styles.item}>
            <span className={styles.name}>
              {t(`settings.names.${hintKey(h.id)}`)}
              {seen.includes(h.id) ? null : <i className={styles.dot} aria-hidden />}
            </span>
            <button type="button" className={styles.show} onClick={() => show(h.id, (h.route as string).replace(/\/$/, ""))}>
              {t("settings.show")}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={base.row} onClick={() => void import("./onboardingApi").then((m) => m.sendOnboarding({ type: "hints_reset" })).then(() => q.refetch())}>
        <span className={base.rowTitle}>{t("settings.resetHints")}</span>
      </button>
    </PrefsScreen>
  );
}
