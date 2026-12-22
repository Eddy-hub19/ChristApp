"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePresenceOnline } from "@/hooks/usePresenceOnline";
import { laterIso } from "@/lib/memberActivity";
import { usersDirectoryQueryOptions } from "@/lib/queries/usersQueries";
import { useEnsureUsers } from "@/hooks/useEnsureUsers";

/** userId → lastSeenAt: довідник (з відновленням по повідомленнях/входах) + живі виходи з мережі. */
export function useDirectoryLastSeen(memberIds: ReadonlyArray<string> = []): Map<string, string> {
  const directory = useQuery({
    ...usersDirectoryQueryOptions(),
    staleTime: 60_000,
  });
  // участники зала могут быть за пределами первой страницы каталога
  useEnsureUsers(memberIds);
  const { lastSeenById } = usePresenceOnline();
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const row of directory.data ?? []) {
      const seen = laterIso(row.lastSeenAt as string | null | undefined, lastSeenById.get(row.id));
      if (seen) map.set(row.id, seen);
    }
    return map;
  }, [directory.data, lastSeenById]);
}
