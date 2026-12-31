"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { hubFetch } from "@/lib/queries/adminHubQueries";

export type AdminRole = "super_admin" | "admin" | "moderator" | "game_master" | "support" | "developer" | "analyst" | "tester";

/** Список разрешений задаёт сервер (admin/access/permissions.ts); здесь он нужен только чтобы прятать недоступное. */
export type Permission =
  | "panel.access" | "dashboard.view" | "analytics.view" | "users.view" | "users.moderate" | "users.premium" | "users.delete"
  | "economy.view" | "economy.manage" | "roles.view" | "roles.manage" | "promo.view" | "promo.manage"
  | "notifications.view" | "notifications.send" | "content.manage" | "chat.moderate" | "games.view" | "games.manage"
  | "system.view" | "system.manage" | "audit.view" | "settings.manage" | "feedback.view" | "feedback.manage";

type Me = { role: AdminRole | null; permissions: Permission[] };

/** Роль и разрешения текущего пользователя. `loading` - пока неизвестно (админское не рисуем). */
export function useAdminAccess() {
  const { user, loading: authLoading } = useAuth();
  const q = useQuery({
    queryKey: ["admin-access", user?.username ?? ""],
    queryFn: () => hubFetch<Me>("/admin-access/me"),
    enabled: !authLoading && !!user,
    staleTime: 5 * 60_000,
    retry: 1,
    // временный сбой не должен выглядеть как «нет роли»: пробуем снова, пока сервер не ответит
    refetchInterval: (query) => (query.state.status === "error" ? 5_000 : false),
  });
  const permissions = q.data?.permissions;
  const can = useCallback((p: Permission) => permissions?.includes(p) ?? false, [permissions]);
  // не `isLoading`: пока восстанавливается сохранённый кэш, запрос ещё не идёт, а ответа уже нет
  return { loading: authLoading || (!!user && !q.data), role: q.data?.role ?? null, can };
}
