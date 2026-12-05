"use client";

import { Fluri } from "@fluritheme/fluri-react";
import { usePathname } from "@/i18n/navigation";
import { useSnowEnabled } from "@/lib/snow";

/** Экраны входа и регистрации: снега там нет. */
const NO_SNOW_PATHS = new Set(["/", "/register", "/choose-nickname", "/offline"]);

/** Снегопад поверх всего приложения (@fluritheme/fluri). Выключается в «Настройках» и при «уменьшить движение». */
export default function SnowEffect() {
  const enabled = useSnowEnabled();
  const pathname = usePathname();
  if (!enabled || NO_SNOW_PATHS.has(pathname) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return <Fluri options={{ preset: "gentle-snow", snow: { gravity: 85, particleCount: 150, intensity: 0.25 } }} />;
}
