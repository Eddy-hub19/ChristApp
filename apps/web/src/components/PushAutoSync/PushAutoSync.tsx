"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { getUserIdFromJwt } from "@/lib/jwtUser";
import {
  getLocalPushEndpoint,
  isPushSupportedInBrowser,
  syncBrowserPushSubscription,
} from "@/lib/push";
import { fetchPushStatusForQuery, pushStatusQueryKey } from "@/lib/queries/pushQueries";

const AUTO_SYNC_INTERVAL_MS = 120_000;
const MIN_ATTEMPT_INTERVAL_MS = 15_000;
/** Один общий запрос статуса на всё приложение: тот же ключ и кэш, что у профиля и PushNotificationCenter. */
const PUSH_STATUS_STALE_MS = 120_000;

export default function PushAutoSync() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const isSyncInFlightRef = useRef(false);
  const lastAttemptAtRef = useRef(0);

  const syncIfNeeded = useCallback(async () => {
    if (!token || !isPushSupportedInBrowser()) {
      return;
    }

    if (Notification.permission !== "granted") {
      return;
    }

    if (isSyncInFlightRef.current) {
      return;
    }

    const now = Date.now();
    if (now - lastAttemptAtRef.current < MIN_ATTEMPT_INTERVAL_MS) {
      return;
    }

    isSyncInFlightRef.current = true;
    lastAttemptAtRef.current = now;

    try {
      // Підписки зберігаються окремо для кожного пристрою: «у користувача є підписка» (напр., на ноутбуці)
      // ще не означає, що вона є на ЦЬОМУ телефоні. Звіряємо саме endpoint цього пристрою.
      const endpoint = await getLocalPushEndpoint();
      const userId = getUserIdFromJwt(token);
      const pushStatus = await queryClient.fetchQuery({
        queryKey: pushStatusQueryKey(userId),
        queryFn: fetchPushStatusForQuery,
        staleTime: PUSH_STATUS_STALE_MS,
      });
      if (!pushStatus?.enabled) {
        return;
      }
      if (endpoint && pushStatus.thisDeviceRegistered) {
        return;
      }

      await syncBrowserPushSubscription(token);
      // Подписка изменилась: статус в кэше устарел.
      void queryClient.invalidateQueries({ queryKey: pushStatusQueryKey(userId) });
    } finally {
      isSyncInFlightRef.current = false;
    }
  }, [token, queryClient]);

  useEffect(() => {
    setToken(getAuthToken());
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncToken = () => setToken(getAuthToken());

    window.addEventListener("focus", syncToken);
    window.addEventListener("storage", syncToken);
    window.addEventListener(AUTH_CHANGED_EVENT, syncToken);
    document.addEventListener("visibilitychange", syncToken);

    return () => {
      window.removeEventListener("focus", syncToken);
      window.removeEventListener("storage", syncToken);
      window.removeEventListener(AUTH_CHANGED_EVENT, syncToken);
      document.removeEventListener("visibilitychange", syncToken);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      return;
    }

    void syncIfNeeded();

    const intervalId = window.setInterval(() => {
      void syncIfNeeded();
    }, AUTO_SYNC_INTERVAL_MS);

    const onFocus = () => {
      void syncIfNeeded();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void syncIfNeeded();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [syncIfNeeded, token]);

  return null;
}
