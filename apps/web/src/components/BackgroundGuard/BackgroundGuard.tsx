"use client";

import { useEffect } from "react";
import { backgroundOrDefault } from "@/lib/backgroundAccess";
import { getDesignBackground, setDesignBackground } from "@/lib/designBackground";
import { useBackgroundsState } from "@/lib/queries/backgroundsQueries";

/**
 * Фон хранится в браузере, а платные спецфоны покупаются: когда сервер ответил, а сохранённый фон - платный и не куплен
 * (и это не админ), возвращаем фон по умолчанию. Ничего не рисует и не задерживает первый кадр: проверка идёт после загрузки списка покупок.
 */
export default function BackgroundGuard() {
  const { data } = useBackgroundsState();
  useEffect(() => {
    if (!data) return;
    const fallback = backgroundOrDefault(getDesignBackground(), data.owned, data.admin);
    if (fallback) setDesignBackground(fallback);
  }, [data]);
  return null;
}
