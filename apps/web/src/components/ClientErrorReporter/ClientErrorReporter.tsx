"use client";

import { useEffect } from "react";
import { getHttpApiBase } from "@/lib/apiBase";
import { createClientErrorReporter } from "@/lib/clientErrors";

/** Перехватывает необработанные ошибки страницы (в т.ч. ошибки рендера React) и отправляет их в журнал. */
export default function ClientErrorReporter() {
  useEffect(() => {
    const report = createClientErrorReporter((body) => {
      void fetch(`${getHttpApiBase()}/client-errors`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    });
    const onError = (e: ErrorEvent) => report(e.error, e.message);
    const onRejection = (e: PromiseRejectionEvent) => report(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
