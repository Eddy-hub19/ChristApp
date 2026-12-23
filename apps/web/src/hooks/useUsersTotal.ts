"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";

/** Общее число участников (без тестовых аккаунтов). Значение кладёт загрузка первой страницы каталога. */
export function useUsersTotal(): number | undefined {
  return useQuery<number>({
    queryKey: queryKeys.user.directoryTotal(),
    queryFn: () => Promise.reject(new Error("users total is set by the directory query")),
    enabled: false,
    staleTime: Infinity,
  }).data;
}
