"use client";

import { useTranslations } from "next-intl";
import { MessageCircleMore } from "lucide-react";
import { openFeedback } from "@/lib/feedback";
import s from "./Feedback.module.scss";

/** Кнопка в шапке главного экрана: золотое облачко, тонкая черта, «Отзывы». */
export default function FeedbackButton({ className }: { className: string }) {
  const t = useTranslations("feedback");
  return (
    <button type="button" className={`${className} ${s.headerButton}`} onClick={() => openFeedback()} aria-label={t("button")} title={t("button")}>
      <MessageCircleMore size={19} strokeWidth={2} aria-hidden />
      <span>{t("button")}</span>
    </button>
  );
}
