"use client";

import { Suspense, useEffect } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import { parseKingdomCode } from "@/components/KingdomGame/kingdomApi";
import { forgetPostLoginPath, rememberPostLoginPath } from "@/lib/postLoginRedirect";

// Игра грузится только когда её открыли (как и остальные).
const KingdomGame = dynamic(() => import("@/components/KingdomGame/KingdomGame"), { ssr: false });

function KingdomRouteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const code = parseKingdomCode(params.get("room"));
  const { user, loading } = useAuth({ redirectIfUnauthenticated: "/" });

  // Не залогинен: после входа вернёмся в то же королевство по ссылке-приглашению.
  useEffect(() => {
    rememberPostLoginPath(code ? `/games/kingdom?room=${code}` : "/games/kingdom");
  }, [code]);
  useEffect(() => {
    if (user) forgetPostLoginPath();
  }, [user]);

  if (loading || !user) return null;
  return <KingdomGame inviteCode={code} onClose={() => router.replace("/games")} />;
}

export default function KingdomRoute() {
  return (
    <Suspense fallback={null}>
      <KingdomRouteInner />
    </Suspense>
  );
}
