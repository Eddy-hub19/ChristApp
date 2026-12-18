"use client";

import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { fluriOptions, snowAllowedOnPath, useSnowEnabled } from "@/lib/snow";

const Fluri = dynamic(() => import("@fluritheme/fluri-react").then((m) => m.Fluri), { ssr: false });

/** Снегопад поверх всего приложения (@fluritheme/fluri). Выключается в «Настройках» и при «уменьшить движение»; на экранах входа и в играх (/games) его нет: компонент размонтируется, Fluri останавливает анимацию. */
export default function SnowEffect() {
  const enabled = useSnowEnabled();
  const allowed = snowAllowedOnPath(usePathname());
  if (!enabled || !allowed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return <Fluri options={fluriOptions({ width: window.innerWidth, cores: nav.hardwareConcurrency || 4, memory: nav.deviceMemory || 8 })} />;
}
