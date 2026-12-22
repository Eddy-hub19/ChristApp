"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ensureUsers } from "@/lib/queries/usersQueries";

/**
 * Догружает профили по id, которых нет в каталоге: отправители сообщений, собеседники личных чатов, участники зала.
 * Каталог теперь содержит только первую страницу, остальных людей добираем пакетом `GET /users?ids=`.
 */
export function useEnsureUsers(ids: ReadonlyArray<string | null | undefined>, enabled = true) {
  const queryClient = useQueryClient();
  // стабильный ключ: массив id пересоздаётся на каждый рендер
  const key = enabled ? [...new Set(ids.filter(Boolean) as string[])].sort().join(",") : "";
  useEffect(() => {
    if (!key) return;
    ensureUsers(queryClient, key.split(","));
  }, [queryClient, key]);
}
