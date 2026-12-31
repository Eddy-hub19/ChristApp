"use client";

import { useTranslations } from "next-intl";
import { TreePine } from "lucide-react";
import { setEventOpen } from "@/lib/newYear";
import { useEventState } from "./useEventState";
import s from "./NewYear.module.scss";

/** Временная праздничная кнопка «Ёлка 2027»: видна, пока идёт событие. */
export default function NewYearButton() {
  const t = useTranslations("newYear");
  if (useEventState()?.phase !== "live") return null;
  return (
    <button type="button" className={s.homeButton} onClick={() => setEventOpen(true)}>
      <TreePine aria-hidden />
      {t("open")}
    </button>
  );
}
