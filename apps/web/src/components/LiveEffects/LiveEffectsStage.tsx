"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { activeEffects, useGlobalStageHeld, useIsVip, useLiveEffects, type ActiveEffect } from "@/lib/liveEffects";
import { snowAllowedOnPath } from "@/lib/snow";
import { createEngine, type Engine } from "./engine";
import styles from "./LiveEffectsStage.module.scss";

/** Холст эффектов: лежит над фоном и под интерфейсом, нажатия не перехватывает. */
export function LiveEffectsStage({ effects, scope, className }: { effects: ActiveEffect[]; scope: "global" | "screen"; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const key = JSON.stringify(effects);

  useEffect(() => {
    if (!canvas.current) return;
    engine.current = createEngine(canvas.current);
    return () => {
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => engine.current?.set(JSON.parse(key) as ActiveEffect[]), [key]);

  return <canvas ref={canvas} className={className ?? styles.stage} data-live-fx={scope} aria-hidden />;
}

/** Общий слой приложения: только для VIP; в играх, админке и на экранах входа не рисуется. Настройки при окончании VIP сохраняются. */
export default function LiveEffectsLayer() {
  const vip = useIsVip();
  const state = useLiveEffects();
  const held = useGlobalStageHeld();
  const allowed = snowAllowedOnPath(usePathname());
  const effects = activeEffects(state);
  if (!vip || !allowed || held || !effects.length) return null;
  return <LiveEffectsStage effects={effects} scope="global" />;
}
