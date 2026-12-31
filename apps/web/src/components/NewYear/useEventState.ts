import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { fetchEventState, newYearKeys } from "@/lib/newYear";

/** Один запрос на приложение: по нему живут и сцена, и кнопка на главном экране. */
export function useEventState() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...newYearKeys.state, user?.id ?? null],
    queryFn: fetchEventState,
    enabled: Boolean(user),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  }).data;
}
