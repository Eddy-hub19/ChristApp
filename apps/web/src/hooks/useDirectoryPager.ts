"use client";

import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { loadMoreDirectoryUsers } from "@/lib/queries/usersQueries";

/** Ленивая подгрузка каталога постранично (панель участников общего чата): без загрузки всего списка разом. */
export function useDirectoryPager() {
  const queryClient = useQueryClient();
  const cursor = useQuery<string | null>({
    queryKey: queryKeys.user.directoryCursor(),
    queryFn: () => Promise.reject(new Error("cursor is set by the directory query")),
    enabled: false,
    staleTime: Infinity,
  }).data;
  const [loading, setLoading] = useState(false);
  const loadMore = useCallback(() => {
    setLoading(true);
    loadMoreDirectoryUsers(queryClient)
      .catch(() => undefined) // курсор остаётся прежним — следующая прокрутка повторит
      .finally(() => setLoading(false));
  }, [queryClient]);
  return { hasMore: typeof cursor === "string" && cursor.length > 0, loading, loadMore };
}
