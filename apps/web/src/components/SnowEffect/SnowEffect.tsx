"use client";

import { Fluri } from "@fluritheme/fluri-react";
import { useSnowEnabled } from "@/lib/snow";

/** Снегопад поверх всего приложения (@fluritheme/fluri). Выключается в «Настройках» и при «уменьшить движение». */
export default function SnowEffect() {
  const enabled = useSnowEnabled();
  if (!enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return <Fluri options={{ preset: "gentle-snow" }} />;
}
