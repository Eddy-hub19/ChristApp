"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { useDecor } from "@/lib/useDecor";
import { useIsVip, useLiveEffects } from "@/lib/liveEffects";
import { fluriOptions, snowAllowedOnPath, useSnowEnabled } from "@/lib/snow";

const Fluri = dynamic(() => import("@fluritheme/fluri-react").then((m) => m.Fluri), { ssr: false });

/** Снегопад поверх всего приложения (@fluritheme/fluri). Выключается в «Настройках» и при «уменьшить движение»; на экранах входа и в играх (/games) его нет: компонент размонтируется, Fluri останавливает анимацию. */
export default function SnowEffect() {
  const enabled = useSnowEnabled();
  const decor = useDecor();
  /* Живой «Снегопад» (VIP) заменяет обычный снег, чтобы не идти двумя слоями сразу. */
  const liveSnow = useLiveEffects().snow.on;
  const vip = useIsVip();
  // гирлянды нарисованы стилями в нескольких местах: выключаются одним атрибутом на странице
  useEffect(() => {
    document.documentElement.dataset.garland = decor.garland ? "on" : "off";
  }, [decor.garland]);
  const allowed = snowAllowedOnPath(usePathname());
  if ((vip && liveSnow) || !decor.snow || !enabled || !allowed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return <Fluri options={fluriOptions({ width: window.innerWidth, cores: nav.hardwareConcurrency || 4, memory: nav.deviceMemory || 8 })} />;
}
