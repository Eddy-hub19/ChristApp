"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import createSocket from "socket.io-client";
import { getDirectApiOrigin, getSocketPath } from "@/lib/apiBase";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { ensureAccessToken, refreshToken } from "@/lib/authSession";
import { attachPresenceReporter } from "@/lib/presenceReporter";
import { attachPresenceStore, resetPresenceStore } from "@/lib/presenceStore";
import { attachBubbleStyleListener } from "@/lib/bubbleStyles";
import { attachFriendsListener } from "@/lib/friendsSocket";
import { installIncomingSoundUnlock } from "@/lib/chatIncomingSound";
import { track } from "@/lib/analytics";
import { secondsSince } from "@/lib/analyticsEvents";

const WS_URL = getDirectApiOrigin();
type PresenceSocket = ReturnType<typeof createSocket>;

type PresenceSocketContextValue = {
  socket: PresenceSocket | null;
  isConnected: boolean;
};

const PresenceSocketContext = createContext<PresenceSocketContextValue>({
  socket: null,
  isConnected: false,
});

export function usePresenceSocket() {
  return useContext(PresenceSocketContext);
}

type PresenceSocketProviderProps = {
  children: ReactNode;
};

const PresenceSocketProvider = ({ children }: PresenceSocketProviderProps) => {
  const queryClient = useQueryClient();
  const socketRef = useRef<PresenceSocket | null>(null);
  const currentTokenRef = useRef<string | null>(null);
  const detachPresenceRef = useRef<(() => void) | null>(null);
  const detachBubbleRef = useRef<(() => void) | null>(null);
  const detachFriendsRef = useRef<(() => void) | null>(null);
  const detachStoreRef = useRef<(() => void) | null>(null);
  const [socket, setSocket] = useState<PresenceSocket | null>(null);
  // Звук входящих: контекст разблокируется первым жестом пользователя.
  useEffect(() => {
    installIncomingSoundUnlock();
  }, []);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const detachPresence = () => {
      detachPresenceRef.current?.();
      detachPresenceRef.current = null;
      detachBubbleRef.current?.();
      detachBubbleRef.current = null;
      detachFriendsRef.current?.();
      detachFriendsRef.current = null;
      detachStoreRef.current?.();
      detachStoreRef.current = null;
    };
    // эффект снят, пока ждали токен, - второй сокет создавать нельзя
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const disconnectSocket = () => {
      detachPresence();
      currentTokenRef.current = null;
      setIsConnected(false);
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
    };

    const syncPresenceSocket = async () => {
      let token = getAuthToken();
      if (!token) {
        try {
          token = await ensureAccessToken();
        } catch {
          token = null;
        }
      }

      if (cancelled) return;
      if (!token) {
        disconnectSocket();
        resetPresenceStore();
        return;
      }

      const hasTokenChanged = currentTokenRef.current !== token;
      if (socketRef.current && !hasTokenChanged) {
        if (!socketRef.current.connected) {
          socketRef.current.connect();
        }
        return;
      }

      if (socketRef.current) {
        detachPresence();
        socketRef.current.disconnect();
      }

      const nextSocket = createSocket(WS_URL, {
        path: getSocketPath(),
        // onlineDeltas: сервер шлёт изменения списка «кто в сети», а не полный список каждые 2 с.
        // функция: при переподключении уходит свежий токен, а не тот, с которым сокет создавали
        auth: (cb: (data: object) => void) => cb({ token: getAuthToken() ?? token, onlineDeltas: true }),
        transports: ["websocket"],
        // те же параметры переподключения, что у сокета комнаты: в split-режиме страница чата использует этот сокет
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 400,
        reconnectionDelayMax: 4000,
        randomizationFactor: 0.35,
      });
      // Аналитика: долгий обрыв связи (≥30 с) фиксируется при восстановлении, только длительность.
      let lostAt: number | null = null;
      nextSocket.on("connect", () => {
        setIsConnected(true);
        if (lostAt !== null && Date.now() - lostAt >= 30_000) {
          track("socket_disconnect_long", { duration_s: secondsSince(lostAt) });
        }
        lostAt = null;
      });
      let rejected = 0;
      nextSocket.on("disconnect", (reason: string) => {
        setIsConnected(false);
        lostAt = Date.now();
        // Сервер сам разорвал связь (просроченный токен): socket.io не переподключается - обновляем токен и пробуем снова.
        if (reason !== "io server disconnect" || rejected >= 3) return;
        rejected += 1;
        retryTimer = setTimeout(() => {
          void refreshToken()
            .then(() => {
              if (!cancelled) nextSocket.connect();
            })
            .catch(() => undefined);
        }, 2000 * rejected);
      });
      // снимок присутствия приходит только принятому сокету - счётчик отказов начинаем заново
      nextSocket.on("globalOnlineIds", () => {
        rejected = 0;
      });
      detachStoreRef.current = attachPresenceStore(nextSocket);
      // «Онлайн» = застосунок видно, а не «сокет підключений» — див. presenceReporter.
      detachPresenceRef.current = attachPresenceReporter(nextSocket);
      detachBubbleRef.current = attachBubbleStyleListener(nextSocket, queryClient);
      detachFriendsRef.current = attachFriendsListener(nextSocket, queryClient);

      socketRef.current = nextSocket;
      setSocket(nextSocket);
      setIsConnected(nextSocket.connected);
      currentTokenRef.current = token;
    };

    void syncPresenceSocket();

    const onAuthChanged = () => {
      void syncPresenceSocket();
    };

    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    window.addEventListener("focus", onAuthChanged);
    document.addEventListener("visibilitychange", onAuthChanged);

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
      window.removeEventListener("focus", onAuthChanged);
      document.removeEventListener("visibilitychange", onAuthChanged);
      disconnectSocket();
    };
  }, [queryClient]);

  const contextValue = useMemo(
    () => ({
      socket,
      isConnected,
    }),
    [isConnected, socket],
  );

  return (
    <PresenceSocketContext.Provider value={contextValue}>
      {children}
    </PresenceSocketContext.Provider>
  );
};

export default PresenceSocketProvider;
