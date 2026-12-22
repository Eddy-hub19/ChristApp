"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import createSocket from "socket.io-client";
import { getDirectApiOrigin, getSocketPath } from "@/lib/apiBase";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { attachPresenceReporter } from "@/lib/presenceReporter";
import { attachBubbleStyleListener } from "@/lib/bubbleStyles";
import { attachFriendsListener } from "@/lib/friendsSocket";
import { usePathname } from "@/i18n/navigation";
import { useChatSplit } from "@/hooks/useChatSplit";
import { installIncomingSoundUnlock } from "@/lib/chatIncomingSound";
import { getCinemaSessionActive, subscribeCinemaSession } from "@/lib/cinemaSessionStore";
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
  const pathname = usePathname();
  // Активна сесія «Кіношки» (зала або мініплеєр) тримає сокет і на /chat/<id>, інакше синхронізація обірветься.
  const cinemaSessionActive = useSyncExternalStore(
    subscribeCinemaSession,
    getCinemaSessionActive,
    () => false,
  );
  // Двухколоночный чат на ПК: список слева живёт и при открытой переписке, ему нужен свой сокет (сокет комнаты в списке не участвует).
  const chatSplit = useChatSplit();
  const shouldUsePresenceSocket =
    cinemaSessionActive || pathname === "/chat" || !pathname?.startsWith("/chat/") || chatSplit;
  const socketRef = useRef<PresenceSocket | null>(null);
  const currentTokenRef = useRef<string | null>(null);
  const detachPresenceRef = useRef<(() => void) | null>(null);
  const detachBubbleRef = useRef<(() => void) | null>(null);
  const detachFriendsRef = useRef<(() => void) | null>(null);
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
    };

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
      if (!shouldUsePresenceSocket) {
        disconnectSocket();
        return;
      }

      let token = getAuthToken();
      if (!token) {
        try {
          token = await ensureAccessToken();
        } catch {
          token = null;
        }
      }

      if (!token) {
        disconnectSocket();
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
        auth: { token, onlineDeltas: true },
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
      nextSocket.on("disconnect", () => {
        setIsConnected(false);
        lostAt = Date.now();
      });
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
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
      window.removeEventListener("focus", onAuthChanged);
      document.removeEventListener("visibilitychange", onAuthChanged);
      disconnectSocket();
    };
  }, [shouldUsePresenceSocket, queryClient]);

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
