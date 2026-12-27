"use client";

import { useEffect, useState } from "react";
import { fetchKingdomRewards } from "./kingdomApi";

/** Действующие награды за подглавы с сервера (клиент их не хранит). null - ещё не пришли или сервер недоступен. */
export function useKingdomRewards(): Record<number, number> | null {
  const [rewards, setRewards] = useState<Record<number, number> | null>(null);
  useEffect(() => {
    let alive = true;
    fetchKingdomRewards()
      .then((r) => alive && setRewards(r.rewards))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return rewards;
}
