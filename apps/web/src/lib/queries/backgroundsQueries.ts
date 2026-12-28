import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { getAuthToken } from "@/lib/auth";
import { buyBackgroundRequest, fetchBackgroundsState, type BackgroundsState } from "@/lib/backgrounds";
import { writeWalletRubies } from "@/hooks/useWallet";
import { queryKeys } from "@/lib/queryKeys";
import { STALE } from "@/lib/queryPolicy";

/** Платные фоны текущего игрока: смарагды, цена, купленное (у админа - всё). */
export function useBackgroundsState() {
  const { user } = useAuth();
  const userId = user?.id;
  return useQuery<BackgroundsState>({
    queryKey: queryKeys.backgrounds.state(userId),
    queryFn: fetchBackgroundsState,
    enabled: Boolean(userId) && Boolean(getAuthToken()),
    staleTime: STALE.slow,
  });
}

/** Покупка фона; ответ сразу кладём в кэш (баланс и список купленного). */
export function useBuyBackground() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => buyBackgroundRequest(id),
    onSuccess: (state) => {
      queryClient.setQueryData(queryKeys.backgrounds.state(user?.id), state);
      writeWalletRubies(queryClient, state.rubies);
    },
  });
}
