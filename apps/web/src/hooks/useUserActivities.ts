"use client";

import { useEffect, useState } from "react";
import type createSocket from "socket.io-client";
import { parseUserActivities, parseUserActivity, type UserActivity } from "@/lib/userActivity";

type ActivitySocket = ReturnType<typeof createSocket>;

/** Кто сейчас чем занят в приложении: снимок приходит вместе с `onlineUsers`, изменения - событием `userActivityChanged`. */
export function useUserActivities(socket: ActivitySocket | null | undefined) {
  const [activities, setActivities] = useState<Map<string, UserActivity>>(() => new Map());

  useEffect(() => {
    if (!socket) return;
    const onOnline = (payload: { activities?: unknown }) => {
      if (payload && "activities" in payload) setActivities(parseUserActivities(payload.activities));
    };
    const onChanged = (payload: { userId?: string; activity?: unknown }) => {
      const userId = payload?.userId;
      if (!userId) return;
      const next = parseUserActivity(payload.activity);
      setActivities((prev) => {
        const out = new Map(prev);
        if (next) out.set(userId, next);
        else out.delete(userId);
        return out;
      });
    };
    socket.on("onlineUsers", onOnline);
    socket.on("userActivityChanged", onChanged);
    // снимок приходит при подключении; экран мог открыться позже - просим актуальный
    if (socket.connected) socket.emit("getOnlineUsers");
    return () => {
      socket.off("onlineUsers", onOnline);
      socket.off("userActivityChanged", onChanged);
    };
  }, [socket]);

  return activities;
}
