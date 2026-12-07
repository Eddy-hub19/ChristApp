"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchUserStats } from "@/lib/userStatsApi";
import { queryKeys } from "@/lib/queryKeys";

/** Сводка профиля человека (прогресс чтения, серия, стихи, «Отара»); грузится, пока открыт его профиль. */
export function useUserStats(userId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.userStats.byId(userId ?? ""),
    queryFn: () => fetchUserStats(userId as string),
    enabled: Boolean(userId),
    staleTime: 60_000,
    retry: false,
  });
}
