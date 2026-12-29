"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { blockFor, type AppStatus } from "@/lib/appStatus";
import { getAuthToken } from "@/lib/auth";
import s from "./AppStatusGate.module.scss";

async function fetchStatus(): Promise<AppStatus> {
  const token = getAuthToken();
  const res = await apiFetch(`${getHttpApiBase()}/app-status`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, timeoutMs: 5000 });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as AppStatus;
}

/** Экран обслуживания или «раздел недоступен» вместо страницы. Пока ответа нет, приложение работает как обычно. */
export default function AppStatusGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const t = useTranslations("appStatus");
  const locale = useLocale() as "ru" | "ua" | "en";
  const q = useQuery({ queryKey: ["app-status"], queryFn: fetchStatus, refetchInterval: 60_000, staleTime: 30_000, retry: false });
  const block = blockFor(path, q.data, Boolean(q.data) && Boolean(getAuthToken()));
  if (!block) return children;
  const maintenance = block === "maintenance";
  return (
    <div className={s.screen} role="status">
      <h1 className={s.title}>{t(maintenance ? "maintenanceTitle" : "closedTitle")}</h1>
      <p className={s.text}>{(maintenance && q.data?.maintenance.message[locale]) || t(maintenance ? "maintenanceText" : "closedText")}</p>
      {maintenance ? (
        <button type="button" className={s.btn} onClick={() => void q.refetch()}>
          {t("retry")}
        </button>
      ) : (
        <Link href="/chat" className={s.btn}>
          {t("home")}
        </Link>
      )}
    </div>
  );
}
