"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { filterTesterUsers } from "@/lib/testerUsers";
import { queryKeys } from "@/lib/queryKeys";
import { fetchUsersPage, rememberUsers, type DirectoryUser } from "@/lib/queries/usersQueries";

export const USER_SEARCH_DEBOUNCE_MS = 250;

/**
 * Серверный поиск людей (ник/логин). Пустая строка — запроса нет: тогда показывается каталог.
 * Найденные люди попадают в общий каталог, чтобы имена и аватары были доступны остальным экранам.
 */
export function useUserSearch(rawQuery: string, enabled = true) {
  const queryClient = useQueryClient();
  const trimmed = rawQuery.trim().replace(/^@/, "");
  const [debounced, setDebounced] = useState(trimmed);
  useEffect(() => {
    if (!trimmed) {
      setDebounced("");
      return;
    }
    const timer = setTimeout(() => setDebounced(trimmed), USER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const active = enabled && debounced.length > 0;
  const query = useQuery({
    queryKey: queryKeys.user.search(debounced.toLowerCase()),
    queryFn: async () => {
      const page = await fetchUsersPage({ q: debounced, limit: 50 });
      rememberUsers(queryClient, page.items);
      return page.items;
    },
    enabled: active,
    staleTime: 30_000,
  });
  const results: DirectoryUser[] =
    active && debounced === trimmed ? filterTesterUsers((query.data ?? []) as Array<DirectoryUser & { username?: string }>) : [];
  return {
    results,
    /** Запрос набран, но ответ ещё не пришёл. */
    isSearching: trimmed.length > 0 && (debounced !== trimmed || query.isFetching),
    hasQuery: trimmed.length > 0,
  };
}
