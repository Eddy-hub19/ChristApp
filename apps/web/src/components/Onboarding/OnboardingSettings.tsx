"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import {
  BookOpen, Castle, Clapperboard, Gamepad2, GraduationCap, Hash, List, MessageCircle, Music, Play, RotateCcw,
  Brain, User, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import PrefsScreen from "@/components/ChatPrefs/PrefsScreen";
import { fetchOnboarding, onboardingKey, useOnboardingUserId } from "./onboardingApi";
import { hintKey } from "./onboardingData";
import { requestOnboardingHint, requestOnboardingReplay } from "./onboardingBus";
import styles from "./OnboardingSettings.module.scss";

/** Разделы на экране настроек: значок и куда перейти, чтобы увидеть подсказку. */
const SECTIONS: readonly { id: string; path: string; icon: LucideIcon; color: string }[] = [
  { id: "chat.list", path: "/chat", icon: MessageCircle, color: "#5ec2a1" },
  { id: "chat.channels", path: "/chat?tab=channels", icon: Hash, color: "#5ec2a1" },
  { id: "bible", path: "/bible", icon: BookOpen, color: "#e8b04a" },
  { id: "bible.study", path: "/bible?tab=study", icon: GraduationCap, color: "#e8b04a" },
  { id: "bible.memorize", path: "/bible", icon: Brain, color: "#e8b04a" },
  { id: "kingdom", path: "/games/kingdom", icon: Castle, color: "#7ccf8e" },
  { id: "flock.lobby", path: "/games/flock", icon: Gamepad2, color: "#7aa8f0" },
  { id: "games", path: "/games", icon: List, color: "#7aa8f0" },
  { id: "cinema", path: "/cinema", icon: Clapperboard, color: "#b497f0" },
  { id: "music", path: "/music", icon: Music, color: "#b497f0" },
  { id: "profile", path: "/profile", icon: User, color: "#ef7f9a" },
];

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

  return (
    <PrefsScreen title={t("settings.title")} backLabel={t("settings.close")} onClose={onClose}>
      <div className={styles.intro}>
        <p className={styles.hint}>{t("settings.hint")}</p>
        <button type="button" className={styles.replay} onClick={replay}>
          <Play size={17} strokeWidth={2.6} aria-hidden />
          {t("settings.replay")}
        </button>
      </div>
      <h3 className={styles.sub}>{t("settings.sections")}</h3>
      <ul className={styles.list}>
        {SECTIONS.map(({ id, path, icon: Icon, color }) => {
          const name = t(`settings.names.${hintKey(id)}`);
          return (
            <li key={id}>
              <button type="button" className={styles.item} style={{ ["--tone" as string]: color }} onClick={() => show(id, path)} aria-label={`${t("settings.show")}: ${name}`}>
                <span className={styles.icon} aria-hidden>
                  <Icon size={18} strokeWidth={2.2} />
                </span>
                <span className={styles.name}>{name}</span>
                {seen.includes(id) ? null : <i className={styles.dot} aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.reset} onClick={() => void import("./onboardingApi").then((m) => m.sendOnboarding({ type: "hints_reset" })).then(() => q.refetch())}>
        <RotateCcw size={16} aria-hidden />
        {t("settings.resetHints")}
      </button>
    </PrefsScreen>
  );
}
