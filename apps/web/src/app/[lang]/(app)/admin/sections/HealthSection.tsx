"use client";

import { useTranslations } from "next-intl";
import AdminOverview from "../AdminOverview";
import s from "../hub/hub.module.scss";

/** «Состояние сервисов»: вердикт, сервер, БД, пуши, ошибки, копии (существующая панель, только чтение). */
export default function HealthSection() {
  const t = useTranslations("adminHub");
  return (
    <>
      <p className={s.muted} style={{ margin: 0 }}>{t("scope.note")}</p>
      <AdminOverview active />
    </>
  );
}
