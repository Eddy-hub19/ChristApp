"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { usePresenceOnline } from "@/hooks/usePresenceOnline";
import { useUserActivities } from "@/hooks/useUserActivities";
import { formatLastSeenRelative } from "@/lib/chatLastSeenFormat";
import { userActivityKey } from "@/lib/userActivity";

/**
 * Сеть и статус друзей одной строкой: «играет в «Отару»» / «в сети» / «был(а) в сети 5 мин назад».
 * Данные приходят только про друзей (сервер никому больше их не шлёт), так что для чужого человека строка пустая.
 * Хуки подписываются на сокет один раз - вызывайте в родителе списка, а не в каждой строке.
 */
export function useFriendPresence() {
  const t = useTranslations("chat");
  const { socket } = usePresenceSocket();
  const { onlineIds, lastSeenById } = usePresenceOnline(true);
  const activities = useUserActivities(socket);

  const isOnline = useCallback((id: string) => onlineIds.has(id), [onlineIds]);

  const statusLine = useCallback(
    (id: string, fallbackLastSeen?: string | null): string => {
      if (onlineIds.has(id)) {
        const activity = activities.get(id);
        return activity ? t(`userActivity.${userActivityKey(activity)}`) : t("onlineShort");
      }
      const iso = lastSeenById.get(id) ?? fallbackLastSeen;
      if (!iso) return "";
      return formatLastSeenRelative(iso, Date.now(), {
        justNow: () => t("lastSeenJustNow"),
        minutes: (count) => t("lastSeenMinutes", { count }),
        hours: (count) => t("lastSeenHours", { count }),
        days: (count) => t("lastSeenDays", { count }),
      });
    },
    [activities, lastSeenById, onlineIds, t],
  );

  return { isOnline, statusLine };
}
