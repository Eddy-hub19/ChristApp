"use client";

import { useEffect, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import { snowAllowedOnPath, useSnowEnabled } from "@/lib/snow";
import { startSnowfall } from "@/lib/snowfall";

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Снегопад только на страницах из белого списка (`SNOW_ROUTES` в lib/snow.ts). Выключается в «Настройках» и при «уменьшить движение».
 * Вне списка и при выключении: ни холста, ни слушателей, ни rAF (эффект снимает всё при уходе со страницы).
 */
export default function SnowEffect() {
  const enabled = useSnowEnabled();
  const allowed = snowAllowedOnPath(usePathname());
  const [reduced, setReduced] = useState(true); // до эффекта считаем «уменьшить движение»: на сервере и при гидрации снега нет

  useEffect(() => {
    const mq = window.matchMedia(REDUCED);
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const on = enabled && allowed && !reduced;
  useEffect(() => {
    if (!on) return;
    const snow = startSnowfall();
    return () => snow.stop();
  }, [on]);

  return null;
}
