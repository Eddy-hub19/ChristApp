"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAppStatus } from "@/lib/appStatus";

/** Сезонное оформление, заданное админом. Пока ответа нет - всё включено, как раньше. */
export function useDecor(): { snow: boolean; garland: boolean } {
  const q = useQuery({ queryKey: ["app-status"], queryFn: fetchAppStatus, refetchInterval: 60_000, staleTime: 30_000, retry: false });
  return q.data?.decor ?? { snow: true, garland: true };
}
