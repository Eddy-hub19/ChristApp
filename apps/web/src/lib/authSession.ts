"use client";

import { getHttpApiBase } from "@/lib/apiBase";
import { clearUserCaches } from "@/lib/clearUserCaches";
import {
  clearAuthToken,
  getAuthToken,
  hasPersistedAccessTokenInWebStorage,
  readStoredAccessToken,
  setAuthToken,
} from "@/lib/auth";

export type AuthUser = {
  id: string;
  email: string;
  username: string;
  nickname?: string;
  createdAt: string;
  lastSeenAt?: string | null;
  isActive: boolean;
  avatarUrl?: string | null;
  themeForegroundHex?: string | null;
  themeBackgroundHex?: string | null;
  themeFontKey?: string | null;
  /** Короткий опис у профілі. */
  bio?: string | null;
  /** Стиль пузырей сообщений (id из lib/bubbleStyles.ts). */
  bubbleStyle?: string | null;
  /** Личные фоны чата (только владельцу): lib/chatBackgrounds.ts. */
  chatBackgrounds?: unknown;
  /** Личные шрифты (только владельцу): lib/chatFonts.ts. */
  fontPrefs?: unknown;
  /** false у нового Google-користувача, доки він не обрав @username. */
  usernameChosen?: boolean;
  /** Игрок уже заходил в «Отару» (получил разовый бонус за первый вход): промо в списке чатов не обещает 20 рубинов. */
  flockEntered?: boolean;
  /** Активный VIP (User.isVip на сервере): только индикатор, права проверяет сервер. */
  isVip?: boolean;
  /** Плашка «Создатель Christ App» в профиле. */
  isCreator?: boolean;
};

export type AuthSessionPayload = {
  access_token: string;
  user?: AuthUser;
};

type AuthSnapshot = {
  initialized: boolean;
  user: AuthUser | null;
};

type FailedQueueEntry = {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
};

const AUTH_UNAUTHORIZED_ERROR_NAME = "AuthUnauthorizedError";

const API_URL = getHttpApiBase();

// Cookie-sensitive auth operations go through our same-origin Next.js proxy so
// that Safari PWA (which blocks cross-site cookies) can still authenticate.
// The proxy is at /api/auth/[...path] and re-issues Set-Cookie on the frontend domain.
const AUTH_PROXY_URL = "/api/auth";

let authSnapshot: AuthSnapshot = {
  initialized: false,
  user: null,
};

let initializePromise: Promise<void> | null = null;
let logoutPromise: Promise<void> | null = null;
let isRefreshing = false;
let failedQueue: FailedQueueEntry[] = [];
const listeners = new Set<() => void>();

function emitAuthState() {
  listeners.forEach((listener) => listener());
}

function setAuthSnapshot(patch: Partial<AuthSnapshot>) {
  authSnapshot = { ...authSnapshot, ...patch };
  emitAuthState();
}

function rejectQueue(error: Error) {
  const queue = failedQueue;
  failedQueue = [];
  queue.forEach(({ reject }) => reject(error));
}

function resolveQueue(token: string) {
  const queue = failedQueue;
  failedQueue = [];
  queue.forEach(({ resolve }) => resolve(token));
}

function createUnauthorizedError(message = "Unauthorized") {
  const error = new Error(message);
  error.name = AUTH_UNAUTHORIZED_ERROR_NAME;
  return error;
}

export function isUnauthorizedAuthError(error: unknown): boolean {
  return error instanceof Error && error.name === AUTH_UNAUTHORIZED_ERROR_NAME;
}

async function refreshRequest(): Promise<AuthSessionPayload> {
  const response = await fetch(`${AUTH_PROXY_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw createUnauthorizedError(
        `Refresh failed with status ${response.status}`,
      );
    }
    throw new Error(`Refresh request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as AuthSessionPayload;
  if (!payload?.access_token) {
    throw createUnauthorizedError(
      "Refresh response does not contain access token",
    );
  }

  return payload;
}

async function fetchMeWithToken(token: string): Promise<AuthUser> {
  const meResponse = await fetch(`${API_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!meResponse.ok) {
    if (meResponse.status === 401 || meResponse.status === 403) {
      throw createUnauthorizedError(
        `/auth/me failed with status ${meResponse.status}`,
      );
    }
    throw new Error(`/auth/me request failed with status ${meResponse.status}`);
  }

  return (await meResponse.json()) as AuthUser;
}

export function subscribeAuthSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthSessionSnapshot(): AuthSnapshot {
  return authSnapshot;
}

export function setAuthenticatedUser(user: AuthUser | null) {
  setAuthSnapshot({ user });
}

export function patchAuthenticatedUser(patch: Partial<AuthUser>) {
  if (!authSnapshot.user) {
    return;
  }
  setAuthSnapshot({
    user: {
      ...authSnapshot.user,
      ...patch,
    },
  });
}

export function markAuthInitialized() {
  if (!authSnapshot.initialized) {
    setAuthSnapshot({ initialized: true });
  }
}

export function resetClientAuthState() {
  clearAuthToken();
  setAuthSnapshot({
    user: null,
  });
}

export async function refreshToken(): Promise<string> {
  if (typeof window === "undefined") {
    throw createUnauthorizedError("Refresh is available only in browser");
  }

  if (isRefreshing) {
    return new Promise<string>((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    });
  }

  isRefreshing = true;

  try {
    const payload = await refreshRequest();
    setAuthToken(payload.access_token);
    if (payload.user) {
      setAuthenticatedUser(payload.user);
    }
    resolveQueue(payload.access_token);
    return payload.access_token;
  } catch (error) {
    const authError =
      error instanceof Error ? error : new Error("Refresh request failed");
    rejectQueue(authError);
    if (isUnauthorizedAuthError(authError)) {
      resetClientAuthState();
    }
    throw authError;
  } finally {
    isRefreshing = false;
  }
}

export async function ensureAccessToken(): Promise<string> {
  const memoryToken = getAuthToken();
  if (memoryToken) {
    return memoryToken;
  }

  const persistedToken = readStoredAccessToken();
  if (persistedToken) {
    setAuthToken(persistedToken);
    return persistedToken;
  }

  return refreshToken();
}

export async function initializeApp(): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }

  if (initializePromise) {
    return initializePromise;
  }

  // Сесія вже підтверджена в цій вкладці: перехід між сторінками не повторює GET /auth/me (повний reload — повторює).
  if (authSnapshot.initialized && authSnapshot.user) {
    return;
  }

  initializePromise = (async () => {
    const persistedToken = readStoredAccessToken();
    try {
      const existingToken = getAuthToken() ?? persistedToken;
      if (existingToken) {
        setAuthToken(existingToken);
        try {
          const user = await fetchMeWithToken(existingToken);
          setAuthenticatedUser(user);
          return;
        } catch (error) {
          if (!isUnauthorizedAuthError(error)) {
            throw error;
          }

          const freshToken = await refreshToken();
          const user = await fetchMeWithToken(freshToken);
          setAuthenticatedUser(user);
          return;
        }
      }

      const freshToken = await refreshToken();
      const user = await fetchMeWithToken(freshToken);
      setAuthenticatedUser(user);
    } catch (error) {
      if (
        isUnauthorizedAuthError(error) &&
        (persistedToken || hasPersistedAccessTokenInWebStorage())
      ) {
        resetClientAuthState();
      } else {
        if (!persistedToken && !hasPersistedAccessTokenInWebStorage()) {
          clearAuthToken();
          setAuthenticatedUser(null);
        }
      }
    } finally {
      setAuthSnapshot({ initialized: true });
      initializePromise = null;
    }
  })();

  return initializePromise;
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthSessionPayload> {
  const response = await fetch(`${AUTH_PROXY_URL}/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(text || "Login failed");
  }

  const payload = JSON.parse(text) as AuthSessionPayload;
  if (!payload?.access_token) {
    throw new Error("Login response does not contain access token");
  }

  setAuthToken(payload.access_token);
  if (payload.user) {
    setAuthenticatedUser(payload.user);
  }
  markAuthInitialized();
  return payload;
}

/**
 * Реєстрація йде тим самим шляхом, що й логін: через same-origin проксі `/api/auth`,
 * який перевидає HttpOnly refresh-cookie на домені фронтенду. Через прямий виклик бекенда
 * cookie не закріплювалася (Safari PWA блокує cross-site), і сесія після реєстрації жила
 * лише до протухання access-токена.
 */
export async function registerWithPassword(input: {
  email: string;
  username: string;
  password: string;
}): Promise<AuthSessionPayload> {
  const response = await fetch(`${AUTH_PROXY_URL}/register`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(text || "Register failed");
  }

  const payload = JSON.parse(text) as AuthSessionPayload;
  if (!payload?.access_token) {
    throw new Error("Register response does not contain access token");
  }

  setAuthToken(payload.access_token);
  if (payload.user) {
    setAuthenticatedUser(payload.user);
  }
  markAuthInitialized();
  return payload;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const token = await ensureAccessToken();
  const response = await fetch(`${API_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`/auth/me failed with status ${response.status}`);
  }

  const user = (await response.json()) as AuthUser;
  setAuthenticatedUser(user);
  return user;
}

export async function logout(options?: {
  redirectTo?: string;
  callBackend?: boolean;
}) {
  if (logoutPromise) {
    return logoutPromise;
  }

  logoutPromise = (async () => {
    const redirectTo = options?.redirectTo ?? "/";
    const callBackend = options?.callBackend ?? true;

    if (callBackend) {
      try {
        await fetch(`${AUTH_PROXY_URL}/auth/logout`, {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // ignore backend logout errors during client teardown
      }
    }

    rejectQueue(createUnauthorizedError("Logged out"));
    isRefreshing = false;
    // Плеер и прочие клиентские подсистемы останавливаются по этому событию (звук не должен пережить сессию).
    if (typeof window !== "undefined") window.dispatchEvent(new Event("app:logout"));
    resetClientAuthState();
    // Єдине місце для всіх виходів (кнопка, 401, синхронізація вкладок): локальні кеші не переживають сесію.
    await clearUserCaches();
    setAuthSnapshot({
      initialized: true,
      user: null,
    });

    if (typeof window !== "undefined") {
      window.location.assign(redirectTo);
    }
  })().finally(() => {
    logoutPromise = null;
  });

  return logoutPromise;
}
