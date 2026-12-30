import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { frequentQueryKey } from "@/lib/frequentChats";

/** Копия на устройстве: скрытые чаты не должны мелькать в списке, пока отвечает сервер. */
const storageKey = (userId: string) => `christapp:chats:hidden:${userId}`;

function readLocal(userId: string): string[] | undefined {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? "null");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : undefined;
  } catch {
    return undefined;
  }
}

async function request(userId: string, body?: { ids: string[]; hidden: boolean }): Promise<string[]> {
  const res = await apiFetch(`${getHttpApiBase()}/users/me/hidden-chats`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error("hidden_chats_failed");
  const { ids } = (await res.json()) as { ids: string[] };
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(ids));
  } catch {
    /* без копии список просто придёт с сервера */
  }
  return ids;
}

/** Скрытые переписки аккаунта. Изменение видно сразу и откатывается, если сервер его не принял. */
export function useHiddenChats(userId: string | undefined) {
  const queryClient = useQueryClient();
  const key = useMemo(() => ["chat", "hidden", userId ?? ""] as const, [userId]);
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => request(userId!),
    enabled: Boolean(userId),
    placeholderData: () => (userId && typeof window !== "undefined" ? readLocal(userId) : undefined),
    refetchOnWindowFocus: true,
  });
  const change = useMutation({
    mutationFn: (body: { ids: string[]; hidden: boolean }) => request(userId!, body),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<string[]>(key) ?? data ?? [];
      const next = body.hidden ? [...new Set([...previous, ...body.ids])] : previous.filter((id) => !body.ids.includes(id));
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (_error, _body, context) => queryClient.setQueryData(key, context?.previous),
    onSuccess: (ids) => {
      queryClient.setQueryData(key, ids);
      void queryClient.invalidateQueries({ queryKey: frequentQueryKey(userId) });
    },
  });
  const hidden = useMemo(() => new Set(data ?? []), [data]);
  const { mutate } = change;
  const setHidden = useCallback((ids: string[], value: boolean) => mutate({ ids, hidden: value }), [mutate]);
  return { hidden, setHidden, failed: change.isError };
}
