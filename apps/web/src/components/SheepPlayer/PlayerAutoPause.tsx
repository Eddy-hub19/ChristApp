"use client";

import { useEffect } from "react";
import { useCinema } from "@/components/Cinema/CinemaProvider";
import { usePathname } from "@/i18n/navigation";
import { isFullscreenPath } from "@/lib/fullscreenRoutes";
import { usePlayer } from "@/providers/playerContext";

/**
 * Ставит плеер на паузу, когда звук нужен другому: игра на весь экран
 * («Отара» и др.), «Киношка» и фильмы. Возобновляется только вручную. Живёт под CinemaProvider,
 * поэтому PlayerProvider (он выше по дереву) сам этих состояний не видит.
 */
export default function PlayerAutoPause() {
  const { pause } = usePlayer();
  const { activeRoomId } = useCinema();
  const pathname = usePathname();

  const path = (pathname ?? "").replace(/\/+$/, "");
  const inMedia = isFullscreenPath(path) || path.startsWith("/cinema") || path.startsWith("/movie") || Boolean(activeRoomId);
  const busy = inMedia;

  useEffect(() => {
    if (busy) pause();
  }, [busy, pause]);

  return null;
}
