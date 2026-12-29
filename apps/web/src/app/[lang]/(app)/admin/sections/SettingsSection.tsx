"use client";

import AdminTabBarSettings from "../AdminTabBarSettings";
import AdminPromoCards from "../AdminPromoCards";
import s from "../hub/hub.module.scss";

export default function SettingsSection() {
  return (
    <>
      <div className={s.cols2}>
        <div className={s.grid}>
          <AdminTabBarSettings />
        </div>
        <div className={s.grid}>
          <AdminPromoCards />
        </div>
      </div>
    </>
  );
}
