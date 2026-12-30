"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { parseKingdomCode } from "@/components/KingdomGame/kingdomApi";
import { useAdminAccess } from "@/lib/queries/adminAccess";

const KingdomObserver = dynamic(() => import("@/components/KingdomGame/KingdomObserver"), { ssr: false });

/** `/admin/observe/КОД`: наблюдение за королевством. Права проверяет сервер при выдаче билета; здесь только не показываем экран посторонним. */
export default function ObservePage() {
  const router = useRouter();
  const code = parseKingdomCode(String(useParams().code ?? ""));
  const access = useAdminAccess();
  const allowed = access.loading ? null : access.can("games.manage");

  useEffect(() => {
    if (allowed === false || !code) router.replace("/admin?tab=kingdoms");
  }, [allowed, code, router]);

  if (!allowed || !code) return null;
  return <KingdomObserver code={code} />;
}
