"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { fetchWallet, type Wallet } from "@/lib/walletApi";

/** Единый источник баланса рубинов для всего приложения: профиль, игры, шапки. Игры после покупок/наград пишут сюда новое значение. */
export function useWallet(enabled = true) {
  return useQuery({
    queryKey: queryKeys.wallet.me(),
    queryFn: fetchWallet,
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

/** Записать актуальный баланс (из ответа сервера) в общий кэш без запроса. */
export function writeWalletRubies(queryClient: QueryClient, rubies: number): void {
  const value = Math.max(0, Math.floor(rubies));
  queryClient.setQueryData<Wallet>(queryKeys.wallet.me(), (prev) => ({ emeralds: prev?.emeralds ?? 0, giftedToday: prev?.giftedToday ?? false, giftedTo: prev?.giftedTo ?? [], rubies: value }));
}

/** То же, но хук-обёртка со стабильной ссылкой - удобно вызывать из эффектов игр. */
export function useSetWalletRubies() {
  const queryClient = useQueryClient();
  return useCallback((rubies: number) => writeWalletRubies(queryClient, rubies), [queryClient]);
}

/** Баланс изменился на сервере по событию, о котором клиент знает только факт (награда): перезапросить. */
export function useRefreshWallet() {
  const queryClient = useQueryClient();
  return useCallback(() => void queryClient.invalidateQueries({ queryKey: queryKeys.wallet.me() }), [queryClient]);
}
